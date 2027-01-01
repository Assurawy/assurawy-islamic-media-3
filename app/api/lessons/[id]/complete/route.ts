import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { completeLessonForStudent, completeProgramLessonForStudent } from "@/lib/lesson-complete";
import { isLessonLocked, isProgramLessonLocked } from "@/lib/lesson-lock";
import { isLessonAvailableToStudent } from "@/lib/lesson-release";
export const dynamic = 'force-dynamic';

export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const url = new URL(_req.url);
  const programCourseId = url.searchParams.get("programCourseId");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: params.id },
    include: {
      quiz: { select: { id: true } },
      releaseAt: true,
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
  if (!enrollment && !programCourseId) {
    return NextResponse.json({ error: "You are not enrolled in this course." }, { status: 403 });
  }
  if (programCourseId) {
    const placement = await prisma.programCourse.findUnique({ where: { id: programCourseId }, select: { courseId: true, level: { select: { programId: true } } } });
    if (!placement || placement.courseId !== courseId) return NextResponse.json({ error: "Invalid program course placement." }, { status: 400 });
    const programEnrollment = await prisma.programEnrollment.findUnique({ where: { studentId_programId: { studentId: session.sub, programId: placement.level.programId } }, select: { id: true } });
    if (!programEnrollment) return NextResponse.json({ error: "You are not enrolled in this program." }, { status: 403 });
  }

  if (!(await isLessonAvailableToStudent(session.sub, lesson.id, lesson.releaseAt, programCourseId))) return NextResponse.json({ error: "This lesson has not been released yet.", locked: true }, { status: 403 });

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { sequentialUnlockEnabled: true },
  });
  if (course?.sequentialUnlockEnabled) {
    const locked = programCourseId
      ? await isProgramLessonLocked(session.sub, courseId, lesson.id, programCourseId)
      : await isLessonLocked(session.sub, courseId, lesson.id);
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
    const passed = programCourseId
      ? await prisma.programQuizAttempt.findFirst({ where: { studentId: session.sub, programCourseId, quizId: lesson.quiz.id, passed: true }, select: { id: true } })
      : await prisma.quizAttempt.findFirst({ where: { studentId: session.sub, quizId: lesson.quiz.id, passed: true }, select: { id: true } });
    if (!passed) {
      return NextResponse.json(
        { error: "Pass this lesson's quiz to mark it complete." },
        { status: 400 }
      );
    }
  }

  const result = programCourseId
    ? await completeProgramLessonForStudent(session.sub, lesson.id, programCourseId)
    : await completeLessonForStudent(session.sub, lesson.id);

  return NextResponse.json({
    ok: true,
    certificateIssued: result.certificateIssued,
    gamification:
      result.pointsAwarded > 0
        ? { pointsAwarded: result.pointsAwarded, points: result.totalPoints, currentStreak: result.currentStreak }
        : null,
  });
}
