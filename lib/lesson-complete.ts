/**
 * Shared "mark this lesson done for this student" logic — the same
 * points/streak/badges/certificate/academic-progress side effects
 * regardless of WHAT satisfied the lesson (a manual "Mark Complete"
 * click, or passing the lesson's quiz). Extracted from
 * app/api/lessons/[id]/complete/route.ts so
 * app/api/quizzes/[id]/submit/route.ts can call the exact same path
 * when a quiz-gated lesson is passed, instead of drifting out of sync
 * with a second copy of the certificate/points logic.
 *
 * This function does NOT check locking or "is a quiz required first" —
 * callers are expected to have already confirmed the lesson is
 * unlocked and (if it has a quiz) that the quiz was passed. See
 * lib/lesson-lock.ts and the two route handlers above.
 */
import { prisma } from "@/lib/prisma";
import { awardPoints, recordLearningActivity, checkAndAwardBadges, POINTS } from "@/lib/gamification";
import { notify } from "@/lib/notifications";
import { notifyCertificateIssued } from "@/lib/whatsapp";
import { emailCertificateIssued } from "@/lib/notify-email";
import { recalculateLevelProgressForCourse } from "@/lib/academic";

export type CompleteLessonResult = {
  created: boolean;
  certificateIssued: boolean;
  pointsAwarded: number;
  currentStreak: number;
  totalPoints: number;
};

export async function completeLessonForStudent(
  studentId: string,
  lessonId: string
): Promise<CompleteLessonResult> {
  const lesson = await prisma.lesson.findUniqueOrThrow({
    where: { id: lessonId },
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

  const alreadyCompleted = await prisma.lessonProgress.findUnique({
    where: { studentId_lessonId: { studentId, lessonId: lesson.id } },
  });
  let created = !alreadyCompleted;
  if (created) {
    try {
      await prisma.lessonProgress.create({ data: { studentId, lessonId: lesson.id } });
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
    await awardPoints(studentId, POINTS.LESSON_COMPLETE);
    const result = await recordLearningActivity(studentId);
    currentStreak = result.currentStreak;
    await checkAndAwardBadges(studentId);
    // Lesson is done — no more point sending the "still in progress" nudge
    // for it. Safe no-op if no reminder was ever sent for this lesson.
    await prisma.reminderLog
      .deleteMany({ where: { userId: studentId, kind: "LESSON_INPROGRESS", refId: lesson.id } })
      .catch(() => {});
  }

  // Check whether every lesson in the course is now complete.
  const allLessons = lesson.module.course.modules.flatMap((m) => m.lessons);
  const completedCount = await prisma.lessonProgress.count({
    where: { studentId, lessonId: { in: allLessons.map((l) => l.id) } },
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
        studentId,
        OR: [{ courseId: lesson.module.course.id }, { courseTitle: lesson.module.course.title }],
      },
    });
    if (!existingCert) {
      // Retry on a rare certificateNo collision (the suffix has ~9000 possible
      // values per year) instead of letting the unhandled P2002 error crash
      // the request after points have already been awarded above.
      let certificateNo = "";
      const maxAttempts = 5;
      let createdCert = false;
      for (let attempt = 0; attempt < maxAttempts && !createdCert; attempt++) {
        certificateNo = `AIM-CERT-${new Date().getFullYear()}-${Math.floor(
          1000 + Math.random() * 9000
        )}`;
        try {
          await prisma.certificate.create({
            data: {
              certificateNo,
              studentId,
              courseTitle: lesson.module.course.title,
              type: "COURSE",
              courseId: lesson.module.course.id,
            },
          });
          createdCert = true;
        } catch (err: any) {
          if (err?.code === "P2002" && attempt < maxAttempts - 1) continue;
          throw err;
        }
      }
      certificateIssued = true;

      await awardPoints(studentId, POINTS.COURSE_COMPLETE);
      await checkAndAwardBadges(studentId);

      const student = await prisma.user.findUnique({ where: { id: studentId } });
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
    await recalculateLevelProgressForCourse(studentId, lesson.module.course.id).catch((err) => {
      console.error("recalculateLevelProgressForCourse failed:", err);
    });
  }

  const user = await prisma.user.findUnique({ where: { id: studentId }, select: { points: true } });
  const pointsAwarded =
    (created ? POINTS.LESSON_COMPLETE : 0) + (certificateIssued ? POINTS.COURSE_COMPLETE : 0);

  return {
    created,
    certificateIssued,
    pointsAwarded,
    currentStreak,
    totalPoints: user?.points ?? 0,
  };
}
