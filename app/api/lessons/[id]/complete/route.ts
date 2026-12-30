import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { completeLessonForStudent } from "@/lib/lesson-complete";
import { isLessonLocked } from "@/lib/lesson-lock";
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
      quiz: { select: { id: true } },
      module: { select: { courseId: true } },
    },
  });
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  const courseId = lesson.module.courseId;

  const enrollment = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: session.sub, courseId } },
  });
  if (!enrollment) {
    return NextResponse.json({ error: "You are not enrolled in this course." }, { status: 403 });
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { sequentialUnlockEnabled: true },
  });
  if (course?.sequentialUnlockEnabled) {
    const locked = await isLessonLocked(session.sub, courseId, lesson.id);
    if (locked) {
      return NextResponse.json(
        { error: "Complete the previous lesson first to unlock this one." },
        { status: 403 }
      );
    }
  }

  // A lesson with a quiz can only be completed by passing that quiz —
  // submitting a passing attempt completes the lesson automatically
  // (see app/api/quizzes/[id]/submit/route.ts). A manual "mark
  // complete" call against a quiz-gated lesson is rejected here so the
  // two paths can't disagree about what "done" means.
  if (lesson.quiz) {
    const passed = await prisma.quizAttempt.findFirst({
      where: { studentId: session.sub, quizId: lesson.quiz.id, passed: true },
      select: { id: true },
    });
    if (!passed) {
      return NextResponse.json(
        { error: "Pass this lesson's quiz to mark it complete." },
        { status: 400 }
      );
    }
  }

  const result = await completeLessonForStudent(session.sub, lesson.id);

  return NextResponse.json({
    ok: true,
    certificateIssued: result.certificateIssued,
    gamification:
      result.pointsAwarded > 0
        ? { pointsAwarded: result.pointsAwarded, points: result.totalPoints, currentStreak: result.currentStreak }
        : null,
  });
}
