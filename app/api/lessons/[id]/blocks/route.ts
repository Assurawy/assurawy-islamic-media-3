import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireRole } from "@/lib/session";
import { getOwnedCourseByLesson } from "@/lib/course-access";
import { validateBlockContent } from "@/lib/lesson-blocks";
import { isLessonAvailableToStudent } from "@/lib/lesson-release";
export const dynamic = "force-dynamic";

// GET - list a lesson's content blocks, ordered.
// Students only ever see published blocks, and only if they're actually
// enrolled in the parent course (or are the owning teacher/an admin) — this
// mirrors the access check in app/api/lessons/[id]/route.ts. Before this
// fix, this route had no auth check at all for the published-only path, so
// any anonymous visitor could read a lesson's published block content
// regardless of enrollment or whether the course was even published.
// The owning teacher or an admin can pass ?preview=1 to see every block,
// draft included — that's what the editor's Preview tab uses.
export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const wantsPreview = searchParams.get("preview") === "1";

  const owned =
    session.role === "ADMIN" || session.role === "TEACHER"
      ? await getOwnedCourseByLesson(params.id, session)
      : null;

  if (!owned) {
    // Not the owning teacher/an admin — must be an enrolled student.
    const lesson = await prisma.lesson.findUnique({
      where: { id: params.id },
      select: { releaseAt: true, module: { select: { courseId: true } } },
    });
    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
    }
    const programCourseId = new URL(req.url).searchParams.get("programCourseId");
    if (programCourseId) {
      const placement = await prisma.programCourse.findUnique({
        where: { id: programCourseId },
        select: { courseId: true, level: { select: { programId: true } } },
      });
      if (!placement || placement.courseId !== lesson.module.courseId) return NextResponse.json({ error: "Invalid program course placement." }, { status: 400 });
      const programEnrollment = await prisma.programEnrollment.findUnique({
        where: { studentId_programId: { studentId: session.sub, programId: placement.level.programId } },
        select: { id: true },
      });
      if (!programEnrollment) return NextResponse.json({ error: "You are not enrolled in this program." }, { status: 403 });
    } else {
      const enrollment = await prisma.enrollment.findUnique({
        where: { studentId_courseId: { studentId: session.sub, courseId: lesson.module.courseId } },
      });
      if (!enrollment) return NextResponse.json({ error: "You are not enrolled in this course." }, { status: 403 });
    }
    if (!(await isLessonAvailableToStudent(session.sub, params.id, lesson.releaseAt, programCourseId))) return NextResponse.json({ error: "This lesson has not been released yet.", locked: true }, { status: 403 });
  }

  const includeDrafts = wantsPreview && Boolean(owned);

  const blocks = await prisma.lessonContentBlock.findMany({
    where: { lessonId: params.id, ...(includeDrafts ? {} : { published: true }) },
    orderBy: { order: "asc" },
  });

  return NextResponse.json({ blocks });
}

// POST - add a new block. New blocks always start as drafts (published: false)
// so a lesson mid-edit never flashes half-written content at students —
// see the Publish endpoint for how an admin makes them visible.
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const owned = await getOwnedCourseByLesson(params.id, session);
  if (!owned) {
    return NextResponse.json({ error: "Lesson not found or not yours." }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const { type, content } = body;

  const validated = validateBlockContent(type, content);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  // New block goes at the end by default.
  const last = await prisma.lessonContentBlock.findFirst({
    where: { lessonId: params.id },
    orderBy: { order: "desc" },
    select: { order: true },
  });

  const block = await prisma.lessonContentBlock.create({
    data: {
      lessonId: params.id,
      type,
      content: validated.content as Prisma.InputJsonValue,
      order: (last?.order ?? -1) + 1,
    },
  });

  return NextResponse.json({ block }, { status: 201 });
}
