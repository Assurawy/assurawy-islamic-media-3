import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic";

/**
 * Called periodically by the lesson player (video/audio timeupdate,
 * throttled) to record how far a student has gotten. Purely additive
 * engagement data — never touches LessonProgress/certificate logic.
 */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const incoming = Math.round(Number(body?.progressPercent));
  if (!Number.isFinite(incoming)) {
    return NextResponse.json({ error: "progressPercent must be a number." }, { status: 400 });
  }
  const progressPercent = Math.max(0, Math.min(100, incoming));

  const lesson = await prisma.lesson.findUnique({
    where: { id: params.id },
    select: { module: { select: { courseId: true } } },
  });
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: session.sub, courseId: lesson.module.courseId } },
  });
  if (!enrollment) {
    return NextResponse.json({ error: "You are not enrolled in this course." }, { status: 403 });
  }

  const existing = await prisma.lessonView.findUnique({
    where: { userId_lessonId: { userId: session.sub, lessonId: params.id } },
  });

  // Never let progress regress from a student scrubbing backward — the
  // reminder should reflect the furthest point they've reached.
  const nextPercent = Math.max((existing as any)?.progressPercent ?? 0, progressPercent);

  await prisma.lessonView.upsert({
    where: { userId_lessonId: { userId: session.sub, lessonId: params.id } },
    update: { progressPercent: nextPercent } as any,
    create: { userId: session.sub, lessonId: params.id, progressPercent: nextPercent } as any,
  });

  return NextResponse.json({ ok: true });
}
