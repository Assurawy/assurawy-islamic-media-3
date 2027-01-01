import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, getSession } from "@/lib/session";
import { getOwnedCourseByLesson } from "@/lib/course-access";
import { isLessonLocked, isProgramLessonLocked } from "@/lib/lesson-lock";
import { isLessonAvailableToStudent, isLessonReleased } from "@/lib/lesson-release";
export const dynamic = 'force-dynamic';
type Params = { params: Promise<{ id: string }> };

/**
 * Returns full lesson content — video, text, attachments, and the quiz
 * (without correctAnswer, which stays server-side) — to the owning teacher,
 * an admin, or a student enrolled in the parent course. This is the route
 * the student lesson-player page calls; before this fix it didn't exist,
 * so an enrolled student had no way to actually view a lesson's content.
 */
export async function GET(_req: NextRequest, props: Params) {
  const params = await props.params;
  const programCourseId = _req.nextUrl.searchParams.get("programCourseId");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: params.id },
    include: {
      attachments: true,
      quiz: { include: { questions: { orderBy: { order: "asc" } } } },
      module: {
        include: {
          course: { select: { id: true, title: true, teacherId: true, sequentialUnlockEnabled: true } },
        },
      },
    },
  });
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  const course = lesson.module.course;
  const isOwnerOrAdmin =
    session.role === "ADMIN" || (session.role === "TEACHER" && session.sub === course.teacherId);

  if (!isOwnerOrAdmin) {
    if (programCourseId) {
      const placement = await prisma.programCourse.findUnique({ where: { id: programCourseId }, select: { courseId: true, level: { select: { programId: true } } } });
      if (!placement || placement.courseId !== course.id) return NextResponse.json({ error: "Invalid program course placement." }, { status: 400 });
      const programEnrollment = await prisma.programEnrollment.findUnique({ where: { studentId_programId: { studentId: session.sub, programId: placement.level.programId } }, select: { id: true } });
      if (!programEnrollment) return NextResponse.json({ error: "You are not enrolled in this program." }, { status: 403 });
    } else {
      const enrollment = await prisma.enrollment.findUnique({ where: { studentId_courseId: { studentId: session.sub, courseId: course.id } } });
      if (!enrollment) return NextResponse.json({ error: "You are not enrolled in this course." }, { status: 403 });
    }
    if (!(await isLessonAvailableToStudent(session.sub, lesson.id, lesson.releaseAt, programCourseId))) return NextResponse.json({ error: "This lesson has not been released yet.", locked: true, releaseAt: lesson.releaseAt }, { status: 403 });
    if (course.sequentialUnlockEnabled) {
      const locked = programCourseId
        ? await isProgramLessonLocked(session.sub, course.id, lesson.id, programCourseId)
        : await isLessonLocked(session.sub, course.id, lesson.id);
      if (locked) {
        return NextResponse.json(
          { error: "Complete the previous lesson first to unlock this one.", locked: true },
          { status: 403 }
        );
      }
    }
  }

  const quiz = lesson.quiz
    ? {
        id: lesson.quiz.id,
        title: lesson.quiz.title,
        passingScore: lesson.quiz.passingScore,
        timeLimitMinutes: lesson.quiz.timeLimitMinutes,
        questions: lesson.quiz.questions.map((q) => ({
          id: q.id,
          type: q.type,
          prompt: q.prompt,
          options: q.options,
          points: q.points,
        })),
      }
    : null;

  // A successful student lesson open is the event used by the seven-day
  // engagement rule. Upsert preserves the first viewedAt timestamp.
  if (session.role === "STUDENT") {
    await prisma.lessonView.upsert({
      where: { userId_lessonId: { userId: session.sub, lessonId: lesson.id } },
      update: {},
      create: { userId: session.sub, lessonId: lesson.id },
    });
  }

  const completed = session.role === "STUDENT"
    ? programCourseId
      ? await prisma.programLessonProgress.findUnique({ where: { studentId_programCourseId_lessonId: { studentId: session.sub, programCourseId, lessonId: lesson.id } } })
      : await prisma.lessonProgress.findUnique({ where: { studentId_lessonId: { studentId: session.sub, lessonId: lesson.id } } })
    : null;

  // Flatten every lesson across every module in this course, in order, so
  // "Next Lesson" can move forward even across a module boundary.
  const courseWithLessons = await prisma.course.findUnique({
    where: { id: course.id },
    include: {
      modules: {
        orderBy: { order: "asc" },
        include: { lessons: { orderBy: { order: "asc" }, select: { id: true, title: true, releaseAt: true } } },
      },
    },
  });
  const flatLessons = (courseWithLessons?.modules ?? []).flatMap((m) => m.lessons);
  const currentIndex = flatLessons.findIndex((l) => l.id === lesson.id);
  const nextLessonRaw = currentIndex >= 0 ? flatLessons[currentIndex + 1] ?? null : null;
  const previousLesson = currentIndex > 0 ? flatLessons[currentIndex - 1] ?? null : null;

  // Whether the NEXT lesson is locked, so the UI can show a lock icon
  // on the "Next Lesson" link instead of the student hitting a 403
  // after clicking through.
  let nextLessonLocked = Boolean(nextLessonRaw && !isLessonReleased(nextLessonRaw.releaseAt));
  if (nextLessonRaw && session.role === "STUDENT" && course.sequentialUnlockEnabled) {
    const sequentiallyLocked = programCourseId
      ? await isProgramLessonLocked(session.sub, course.id, nextLessonRaw.id, programCourseId)
      : await isLessonLocked(session.sub, course.id, nextLessonRaw.id);
    nextLessonLocked = nextLessonLocked || sequentiallyLocked;
  }
  const nextLesson = nextLessonRaw ? { ...nextLessonRaw, locked: nextLessonLocked } : null;

  return NextResponse.json({
    lesson: {
      id: lesson.id,
      title: lesson.title,
      videoUrl: lesson.videoUrl,
      audioUrl: lesson.audioUrl,
      content: lesson.content,
      attachments: lesson.attachments,
      quiz,
    },
    course: { id: course.id, title: course.title },
    completed: Boolean(completed),
    nextLesson,
    previousLesson,
  });
}

export async function PATCH(req: NextRequest, props: Params) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const owned = await getOwnedCourseByLesson(params.id, session);
  if (!owned) return NextResponse.json({ error: "Lesson not found or not yours." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { title, videoUrl, audioUrl, content, order } = body;
  let releaseAt: Date | null | undefined;
  if (Object.prototype.hasOwnProperty.call(body, "releaseAt")) {
    if (session.role !== "ADMIN") return NextResponse.json({ error: "Only admins can change lesson release dates." }, { status: 403 });
    if (body.releaseAt === null || body.releaseAt === "") releaseAt = null;
    else {
      releaseAt = new Date(body.releaseAt);
      if (!Number.isFinite(releaseAt.getTime())) return NextResponse.json({ error: "Invalid lesson release date." }, { status: 400 });
    }
  }
  const updated = await prisma.lesson.update({
    where: { id: params.id },
    data: { title, videoUrl, audioUrl, content, order, ...(releaseAt !== undefined ? { releaseAt } : {}) },
  });

  return NextResponse.json({ lesson: updated });
}

/**
 * Deleting a lesson that students have already completed used to fail
 * silently: `LessonProgress` rows reference the lesson without an
 * `onDelete` rule (unlike Attachment/Quiz/LessonContentBlock/LessonView,
 * which all cascade), so Postgres rejected the delete with a foreign-key
 * violation, the route threw an unhandled 500, and the teacher UI — which
 * never checked the response — just sat there doing nothing.
 *
 * Fix: check for existing progress first.
 *  - None found -> delete normally, exactly as before.
 *  - Some found, no ?force=1 -> 409 with the count, so the UI can show a
 *    real error instead of silently no-op'ing.
 *  - Some found, ?force=1 -> only ADMIN may use this (checked server-side,
 *    never trusted from the client). Wipes the LessonProgress rows for
 *    this lesson and deletes the lesson in one transaction. A teacher who
 *    owns the course still can't force it — only an admin can choose to
 *    discard student completion history this way.
 */
export async function DELETE(req: NextRequest, props: Params) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const owned = await getOwnedCourseByLesson(params.id, session);
  if (!owned) return NextResponse.json({ error: "Lesson not found or not yours." }, { status: 404 });

  const force = req.nextUrl.searchParams.get("force") === "1";
  const progressCount = await prisma.lessonProgress.count({ where: { lessonId: params.id } });

  if (progressCount > 0 && !force) {
    return NextResponse.json(
      {
        error: `${progressCount} student${progressCount === 1 ? " has" : "s have"} already completed this lesson. Deleting it will erase their completion record for it.`,
        progressCount,
        requiresForce: true,
      },
      { status: 409 }
    );
  }

  if (progressCount > 0 && force) {
    if (session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only an admin can force-delete a lesson with recorded student progress." },
        { status: 403 }
      );
    }
    await prisma.$transaction([
      prisma.lessonProgress.deleteMany({ where: { lessonId: params.id } }),
      prisma.lesson.delete({ where: { id: params.id } }),
    ]);
    return NextResponse.json({ ok: true, forced: true, progressCleared: progressCount });
  }

  await prisma.lesson.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
