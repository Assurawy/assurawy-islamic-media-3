import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { awardPoints, recordLearningActivity, checkAndAwardBadges, POINTS } from "@/lib/gamification";
import { notify } from "@/lib/notifications";
import { notifyCertificateIssued } from "@/lib/whatsapp";
import { emailCertificateIssued } from "@/lib/notify-email";
export const dynamic = 'force-dynamic';
export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: params.id },
    include: {
      module: {
        include: {
          course: {
            include: { modules: { include: { lessons: true } } },
          },
        },
      },
    },
  });
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      studentId_courseId: { studentId: session.sub, courseId: lesson.module.course.id },
    },
  });
  if (!enrollment) {
    return NextResponse.json({ error: "You are not enrolled in this course." }, { status: 403 });
  }

  const alreadyCompleted = await prisma.lessonProgress.findUnique({
    where: { studentId_lessonId: { studentId: session.sub, lessonId: lesson.id } },
  });
  let created = !alreadyCompleted;
  if (created) {
    try {
      await prisma.lessonProgress.create({ data: { studentId: session.sub, lessonId: lesson.id } });
    } catch (err: any) {
      if (err?.code === "P2002") {
        created = false; // lost a race with a concurrent request — already completed, not an error
      } else {
        throw err;
      }
    }
  }

  let currentStreak = 0;
  if (created) {
    await awardPoints(session.sub, POINTS.LESSON_COMPLETE);
    const result = await recordLearningActivity(session.sub);
    currentStreak = result.currentStreak;
    await checkAndAwardBadges(session.sub);
    // Lesson is done — no more point sending the "still in progress" nudge
    // for it. Safe no-op if no reminder was ever sent for this lesson.
    await prisma.reminderLog
      .deleteMany({ where: { userId: session.sub, kind: "LESSON_INPROGRESS", refId: lesson.id } })
      .catch(() => {});
  }

  // Check whether every lesson in the course is now complete.
  const allLessons = lesson.module.course.modules.flatMap((m) => m.lessons);
  const completedCount = await prisma.lessonProgress.count({
    where: { studentId: session.sub, lessonId: { in: allLessons.map((l) => l.id) } },
  });

  let certificateIssued = false;
  if (
    completedCount === allLessons.length &&
    allLessons.length > 0 &&
    lesson.module.course.certificatesEnabled
  ) {
    // Dedup by courseId when available (added by the Academic Programs
    // migration) so a course rename after certification can't cause a
    // second certificate to be issued; falls back to the legacy
    // courseTitle match for certificates issued before that column existed.
    const existingCert = await prisma.certificate.findFirst({
      where: {
        studentId: session.sub,
        OR: [{ courseId: lesson.module.course.id }, { courseTitle: lesson.module.course.title }],
      },
    });
    if (!existingCert) {
      // Retry on a rare certificateNo collision (the suffix has ~9000 possible
      // values per year) instead of letting the unhandled P2002 error crash
      // the request after points have already been awarded above.
      let certificateNo = "";
      const maxAttempts = 5;
      let created = false;
      for (let attempt = 0; attempt < maxAttempts && !created; attempt++) {
        certificateNo = `AIM-CERT-${new Date().getFullYear()}-${Math.floor(
          1000 + Math.random() * 9000
        )}`;
        try {
          await prisma.certificate.create({
            data: {
              certificateNo,
              studentId: session.sub,
              courseTitle: lesson.module.course.title,
              type: "COURSE",
              courseId: lesson.module.course.id,
            },
          });
          created = true;
        } catch (err: any) {
          if (err?.code === "P2002" && attempt < maxAttempts - 1) continue;
          throw err;
        }
      }
      certificateIssued = true;

      await awardPoints(session.sub, POINTS.COURSE_COMPLETE);
      await checkAndAwardBadges(session.sub);

      const student = await prisma.user.findUnique({ where: { id: session.sub } });
      if (student) {
        if (student.phone) {
          await notifyCertificateIssued(
            student.phone,
            student.name,
            lesson.module.course.title,
            certificateNo
          );
        }
        await emailCertificateIssued(
          student.email,
          student.name,
          lesson.module.course.title,
          certificateNo
        );
        await notify(
          student.id,
          "ACHIEVEMENT",
          "🏆 Congratulations!",
          `You've completed ${lesson.module.course.title} and earned your certificate.`,
          { link: "/dashboard/profile" }
        ).catch(() => {});
      }
    }
  }

  // Independent of the certificatesEnabled toggle above (that only gates
  // the standalone course certificate) — if this course belongs to any
  // Academic Program level, its progress needs recalculating whenever the
  // course itself becomes fully complete. See lib/academic.ts.
  if (completedCount === allLessons.length && allLessons.length > 0) {
    const { recalculateLevelProgressForCourse } = await import("@/lib/academic");
    await recalculateLevelProgressForCourse(session.sub, lesson.module.course.id).catch((err) => {
      console.error("recalculateLevelProgressForCourse failed:", err);
    });
  }

  const user = await prisma.user.findUnique({ where: { id: session.sub }, select: { points: true } });
  const pointsAwarded =
    (created ? POINTS.LESSON_COMPLETE : 0) + (certificateIssued ? POINTS.COURSE_COMPLETE : 0);

  return NextResponse.json({
    ok: true,
    certificateIssued,
    gamification:
      pointsAwarded > 0 ? { pointsAwarded, points: user?.points ?? 0, currentStreak } : null,
  });
}
