import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { awardPoints, recordLearningActivity, checkAndAwardBadges, POINTS } from "@/lib/gamification";
import { notify } from "@/lib/notifications";
import { notifyQuizResult } from "@/lib/whatsapp";
import { completeLessonForStudent, completeProgramLessonForStudent } from "@/lib/lesson-complete";
import { isLessonLocked, isProgramLessonLocked } from "@/lib/lesson-lock";
import { isLessonAvailableToStudent } from "@/lib/lesson-release";
export const dynamic = 'force-dynamic';
type Answers = Record<string, string>;

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["STUDENT"]);
  if (!session) {
    return NextResponse.json({ error: "Only authenticated students can submit quizzes." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const rawAnswers = body?.answers;
  if (!rawAnswers || typeof rawAnswers !== "object" || Array.isArray(rawAnswers)) {
    return NextResponse.json({ error: "A valid answers object is required." }, { status: 400 });
  }
  const answers: Answers = rawAnswers;
  const timeTakenSeconds: number | undefined =
    typeof body?.timeTakenSeconds === "number" ? Math.max(0, Math.round(body.timeTakenSeconds)) : undefined;
  const autoSubmitted: boolean = Boolean(body?.autoSubmitted);
  const programCourseId = typeof body?.programCourseId === "string" ? body.programCourseId : null;

  const quiz = await prisma.quiz.findUnique({
    where: { id: params.id },
    include: { questions: true, lesson: { include: { module: true } } },
  });
  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  }

  const courseId = quiz.lesson.module.courseId;
  if (!(await isLessonAvailableToStudent(session.sub, quiz.lessonId, quiz.lesson.releaseAt, programCourseId))) return NextResponse.json({ error: "This lesson has not been released yet.", locked: true }, { status: 403 });

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      studentId_courseId: { studentId: session.sub, courseId },
    },
  });
  if (!enrollment && !programCourseId) {
    return NextResponse.json({ error: "You are not enrolled in this course." }, { status: 403 });
  }
  if (programCourseId) {
    const placement = await prisma.programCourse.findUnique({ where: { id: programCourseId }, select: { courseId: true, level: { select: { programId: true } } } });
    if (!placement || placement.courseId !== courseId) return NextResponse.json({ error: "Invalid program course placement." }, { status: 400 });
    const programEnrollment = await prisma.programEnrollment.findUnique({ where: { studentId_programId: { studentId: session.sub, programId: placement.level.programId } }, select: { id: true } });
    if (!programEnrollment) return NextResponse.json({ error: "You are not enrolled in this program." }, { status: 403 });
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { sequentialUnlockEnabled: true },
  });
  if (course?.sequentialUnlockEnabled) {
    const locked = programCourseId
      ? await isProgramLessonLocked(session.sub, courseId, quiz.lessonId, programCourseId)
      : await isLessonLocked(session.sub, courseId, quiz.lessonId);
    if (locked) {
      return NextResponse.json(
        { error: "Complete the previous lesson first to unlock this quiz." },
        { status: 403 }
      );
    }
  }

  const validQuestionIds = new Set(quiz.questions.map((q) => q.id));
  const normalizedAnswers: Answers = {};
  for (const [questionId, answer] of Object.entries(answers)) {
    if (validQuestionIds.has(questionId) && typeof answer === "string") {
      normalizedAnswers[questionId] = answer.slice(0, 5000);
    }
  }

  let score = 0;
  const maxScore = quiz.questions.reduce((sum, q) => sum + q.points, 0);

  for (const q of quiz.questions) {
    const given = (normalizedAnswers[q.id] ?? "").trim().toLowerCase();
    const correct = q.correctAnswer.trim().toLowerCase();
    if (given && given === correct) score += q.points;
  }

  const percentage = maxScore === 0 ? 0 : Math.round((score / maxScore) * 100);
  const passed = percentage >= quiz.passingScore;

  // Quiz pass points are awarded only for the first successful attempt.
  // Students may still retry and every attempt remains recorded.
  const hadPreviousPass = passed
    ? Boolean(programCourseId
      ? await prisma.programQuizAttempt.findFirst({ where: { studentId: session.sub, programCourseId, quizId: quiz.id, passed: true }, select: { id: true } })
      : await prisma.quizAttempt.findFirst({ where: { studentId: session.sub, quizId: quiz.id, passed: true }, select: { id: true } }))
    : false;

  const attempt = programCourseId
    ? await prisma.programQuizAttempt.create({ data: { studentId: session.sub, programCourseId, quizId: quiz.id, answers: normalizedAnswers, score, maxScore, percentage, passed, timeTakenSeconds, autoSubmitted } })
    : await prisma.quizAttempt.create({ data: { studentId: session.sub, quizId: quiz.id, answers: normalizedAnswers, score, maxScore, percentage, passed, timeTakenSeconds, autoSubmitted } });

  let gamification: { points: number; currentStreak: number } | null = null;
  let certificateIssued = false;
  if (passed) {
    if (!hadPreviousPass) {
      await awardPoints(session.sub, percentage === 100 ? POINTS.QUIZ_PERFECT : POINTS.QUIZ_PASS, programCourseId
        ? { scopeType: "PROGRAM_COURSE", scopeId: programCourseId, reason: "Program quiz passed", sourceKey: `program-quiz:${session.sub}:${programCourseId}:${quiz.id}` }
        : { scopeType: "COURSE", scopeId: courseId, reason: "Quiz passed" });
    }
    const { currentStreak } = hadPreviousPass
      ? { currentStreak: (await prisma.user.findUnique({ where: { id: session.sub }, select: { currentStreak: true } }))?.currentStreak ?? 0 }
      : await recordLearningActivity(session.sub);
    await checkAndAwardBadges(session.sub);

    // A lesson with a quiz is only ever completed by passing it (see
    // app/api/lessons/[id]/complete/route.ts, which rejects a manual
    // "mark complete" when a quiz exists) — so a pass completes the
    // lesson right here, through the same shared path that awards
    // lesson/course points and issues certificates.
    const completion = programCourseId
      ? await completeProgramLessonForStudent(session.sub, quiz.lessonId, programCourseId)
      : await completeLessonForStudent(session.sub, quiz.lessonId);
    certificateIssued = completion.certificateIssued;

    const user = await prisma.user.findUnique({ where: { id: session.sub }, select: { points: true } });
    gamification = { points: user?.points ?? 0, currentStreak };
  }

  // The reminder (if one was ever sent) has done its job either way — a
  // failed attempt still means the student engaged with the quiz.
  await prisma.reminderLog
    .deleteMany({ where: { userId: session.sub, kind: "QUIZ_PENDING", refId: quiz.id } })
    .catch(() => {});

  if (passed) {
    await notify(
      session.sub,
      "QUIZ",
      "Congratulations! 🎉",
      `You completed "${quiz.title}" with ${percentage}%.`,
      { link: `/courses/${quiz.lesson.module.courseId}/lessons/${quiz.lessonId}` }
    ).catch(() => {});
  }

  // Fire-and-forget — never blocks or fails the response.
  prisma.user
    .findUnique({ where: { id: session.sub }, select: { name: true, phone: true, whatsappOptIn: true } })
    .then((student) => {
      if (student?.phone && student.whatsappOptIn) {
        notifyQuizResult(student.phone, student.name, quiz.title, percentage, passed).catch(() => {});
      }
    })
    .catch(() => {});

  return NextResponse.json({
    attempt: {
      id: attempt.id,
      score,
      maxScore,
      percentage,
      passed,
      timeTakenSeconds,
      autoSubmitted,
    },
    certificateIssued,
    gamification,
  });
}
