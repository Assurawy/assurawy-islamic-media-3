/**
 * The three scheduled reminder checks described in the notification spec's
 * "Smart Student Learning Reminders" / "Lesson Completion Reminders" /
 * "Quiz Reminder System" sections. Each is idempotent and safe to run on
 * any schedule (e.g. hourly) — dedup is handled by ReminderLog, so calling
 * these twice in a row sends nothing the second time.
 *
 * Intended to be invoked from app/api/cron/reminders/route.ts, which an
 * external scheduler (system crontab, a small cron container, etc.) hits
 * on an interval — this repo has no built-in scheduler since it isn't
 * deployed on a platform with one (see DEPLOYMENT.md).
 */
import { prisma } from "@/lib/prisma";
import { notify, notifyMany } from "@/lib/notifications";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Records a reminder as sent; returns false (and sends nothing) if it was already sent. */
async function claimReminder(userId: string, kind: string, refId = ""): Promise<boolean> {
  try {
    await prisma.reminderLog.create({ data: { userId, kind, refId } });
    return true;
  } catch (err: any) {
    if (err?.code === "P2002") return false; // already sent — dedup hit
    throw err;
  }
}

/**
 * 1/3/7-day inactivity nudges. Tiers are independent dedup keys, so a
 * student who's been gone 8 days gets tier-7 even though tier-1 and tier-3
 * already fired earlier in that same absence — but each tier fires at most
 * once per absence. recordLearningActivity() clears all three the moment
 * the student comes back, so the cycle restarts on their next absence.
 */
export async function runInactivityReminders() {
  const students = await prisma.user.findMany({
    where: { role: "STUDENT" },
    select: { id: true, name: true, lastActivityAt: true, createdAt: true },
  });

  let sent = 0;
  for (const student of students) {
    const reference = student.lastActivityAt ?? student.createdAt;
    const daysSince = Math.floor((Date.now() - reference.getTime()) / DAY_MS);

    let tier: 1 | 3 | 7 | 0 = 0;
    if (daysSince >= 7) tier = 7;
    else if (daysSince >= 3) tier = 3;
    else if (daysSince >= 1) tier = 1;
    if (tier === 0) continue;

    const messages: Record<1 | 3 | 7, { title: string; body: string }> = {
      1: {
        title: "Your lesson is waiting",
        body: `Assalamu Alaikum ${student.name}, your learning journey is waiting — continue today's lesson.`,
      },
      3: {
        title: "We miss you!",
        body: `We miss you, ${student.name}! Continue your course and reach your learning goal.`,
      },
      7: {
        title: "Come back and continue learning",
        body: `${student.name}, your knowledge journey needs your attention. Come back and continue learning.`,
      },
    };

    const claimed = await claimReminder(student.id, `INACTIVITY_${tier}D`);
    if (!claimed) continue;

    await notify(student.id, "LESSON", messages[tier].title, messages[tier].body, {
      link: "/dashboard",
    }).catch(() => {});
    sent++;
  }
  return { checked: students.length, sent };
}

/**
 * Nudges students who started a lesson (LessonView) but haven't completed
 * it (LessonProgress) after HOURS_IDLE hours of no further viewing. One-shot
 * per lesson — cleared by the /complete route so a re-attempt later can
 * still get nudged if it also stalls out.
 */
export async function runLessonProgressReminders() {
  const HOURS_IDLE = 20;
  const idleBefore = new Date(Date.now() - HOURS_IDLE * 60 * 60 * 1000);

  const stalled = await prisma.lessonView.findMany({
    where: {
    viewedAt: { lte: idleBefore },
    },
    include: {
      lesson: { select: { id: true, title: true, module: { select: { course: { select: { id: true, title: true } } } } } },
      user: { select: { id: true, name: true } },
    },
  });

  let sent = 0;
  for (const view of stalled) {
    const alreadyCompleted = await prisma.lessonProgress.findUnique({
      where: { studentId_lessonId: { studentId: view.userId, lessonId: view.lessonId } },
    });
    if (alreadyCompleted) continue;

    const claimed = await claimReminder(view.userId, "LESSON_INPROGRESS", view.lessonId);
    if (!claimed) continue;

    const course = view.lesson.module.course;
    await notify(
      view.userId,
      "LESSON",
      `You started "${view.lesson.title}" — come back and finish it.`,
      `${view.user.name}, continue "${view.lesson.title}" in ${course.title} — you're almost there.`,
      { link: `/courses/${course.id}/lessons/${view.lessonId}` }
    ).catch(() => {});
    sent++;
  }
  return { checked: stalled.length, sent };
}

/**
 * Nudges students who completed a lesson that has a quiz but never
 * attempted it, HOURS_IDLE hours after completing the lesson. One-shot per
 * quiz — cleared the moment they submit an attempt (any score).
 */
export async function runQuizReminders() {
  const HOURS_IDLE = 20;
  const idleBefore = new Date(Date.now() - HOURS_IDLE * 60 * 60 * 1000);

  const candidates = await prisma.lessonProgress.findMany({
    where: {
      completedAt: { lte: idleBefore },
      lesson: { quiz: { isNot: null } },
    },
    include: {
      lesson: {
        select: {
          title: true,
          quiz: { select: { id: true } },
          module: { select: { course: { select: { id: true, title: true } } } },
        },
      },
      student: { select: { id: true, name: true } },
    },
  });

  let sent = 0;
  for (const progress of candidates) {
    const quizId = progress.lesson.quiz?.id;
    if (!quizId) continue;

    const attempted = await prisma.quizAttempt.findFirst({
      where: { studentId: progress.studentId, quizId },
    });
    if (attempted) continue;

    const claimed = await claimReminder(progress.studentId, "QUIZ_PENDING", quizId);
    if (!claimed) continue;

    const course = progress.lesson.module.course;
    await notify(
      progress.studentId,
      "QUIZ",
      "Your quiz is waiting",
      `${progress.student.name}, test your knowledge on "${progress.lesson.title}" and earn your points.`,
      { link: `/courses/${course.id}/lessons/${progress.lessonId}` }
    ).catch(() => {});
    sent++;
  }
  return { checked: candidates.length, sent };
}

/**
 * Live class reminders: 24h / 1h / 15min before, plus flips a class from
 * UPCOMING to LIVE (and notifies) the moment its scheduled time passes.
 * Each tier is an independent dedup key, so run this as often as you like
 * (every 5 minutes is reasonable for the 15-minute tier to be accurate) —
 * a class that's been due for a while when the cron catches up will fire
 * every tier it's crossed, once each, rather than getting stuck on one.
 */
export async function runLiveClassReminders() {
  const horizon = new Date(Date.now() + 25 * 60 * 60 * 1000); // only look at classes within the next 25h
  const classes = await prisma.liveClass.findMany({
    where: { status: "UPCOMING", scheduledAt: { lte: horizon } },
    select: { id: true, title: true, scheduledAt: true, courseId: true },
  });

  let sent = 0;
  for (const liveClass of classes) {
    const minutesUntil = (liveClass.scheduledAt.getTime() - Date.now()) / 60000;
    if (minutesUntil < -15) continue; // well past start — leave status changes to the teacher from here

    const audience = liveClass.courseId
      ? (await prisma.enrollment.findMany({ where: { courseId: liveClass.courseId }, select: { studentId: true } })).map(
          (e) => e.studentId
        )
      : (await prisma.user.findMany({ where: { role: "STUDENT" }, select: { id: true } })).map((s) => s.id);

    const whenText = liveClass.scheduledAt.toLocaleString();
    const tiers: Array<{ kind: string; active: boolean; title: string; body: string }> = [
      {
        kind: "LIVECLASS_24H",
        active: minutesUntil <= 1440,
        title: "🎥 Live class tomorrow",
        body: `"${liveClass.title}" is scheduled for ${whenText}.`,
      },
      {
        kind: "LIVECLASS_1H",
        active: minutesUntil <= 60,
        title: "Live class in 1 hour",
        body: `"${liveClass.title}" starts in about an hour.`,
      },
      {
        kind: "LIVECLASS_15M",
        active: minutesUntil <= 15,
        title: "Live class starting soon",
        body: `Prepare yourself — "${liveClass.title}" starts in about 15 minutes.`,
      },
      {
        kind: "LIVECLASS_LIVE",
        active: minutesUntil <= 0,
        title: "🔴 Class is now live",
        body: `"${liveClass.title}" has started. Join now.`,
      },
    ];

    for (const tier of tiers) {
      if (!tier.active) continue;
      const newlyClaimed: string[] = [];
      for (const studentId of audience) {
        if (await claimReminder(studentId, tier.kind, liveClass.id)) newlyClaimed.push(studentId);
      }
      if (newlyClaimed.length === 0) continue;
      await notifyMany(newlyClaimed, "LIVE_CLASS", tier.title, tier.body, {
        link: `/live-classes`,
      }).catch(() => {});
      sent += newlyClaimed.length;
    }

    if (minutesUntil <= 0) {
      await prisma.liveClass.update({ where: { id: liveClass.id }, data: { status: "LIVE" } }).catch(() => {});
    }
  }

  return { checked: classes.length, sent };
}

/**
 * Notifies the class's original audience that a recording is now available.
 * Called from app/api/live-classes/[id]/route.ts when recordingUrl is set
 * for the first time — not on a schedule, so it lives here for reuse but
 * isn't part of the cron sweep above.
 */
export async function notifyLiveClassRecordingAvailable(liveClassId: string) {
  const liveClass = await prisma.liveClass.findUnique({
    where: { id: liveClassId },
    select: { id: true, title: true, courseId: true },
  });
  if (!liveClass) return;

  const audience = liveClass.courseId
    ? (await prisma.enrollment.findMany({ where: { courseId: liveClass.courseId }, select: { studentId: true } })).map(
        (e) => e.studentId
      )
    : (await prisma.user.findMany({ where: { role: "STUDENT" }, select: { id: true } })).map((s) => s.id);

  await notifyMany(
    audience,
    "LIVE_CLASS",
    "🎬 Recording available",
    `The recording for "${liveClass.title}" is now available.`,
    { link: "/live-classes" }
  ).catch(() => {});
}
