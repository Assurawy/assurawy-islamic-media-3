import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Schedule all lessons in curriculum order; availability changes automatically by timestamp. */
export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const course = await prisma.course.findUnique({
    where: { id },
    select: { id: true, modules: { orderBy: { order: "asc" }, select: { lessons: { orderBy: { order: "asc" }, select: { id: true } } } } },
  });
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const startAt = typeof body.startAt === "string" ? new Date(body.startAt) : null;
  const intervalDays = Number(body.intervalDays);
  if (!startAt || !Number.isFinite(startAt.getTime())) return NextResponse.json({ error: "Choose a valid first release date and time." }, { status: 400 });
  if (!Number.isInteger(intervalDays) || intervalDays < 0 || intervalDays > 365) return NextResponse.json({ error: "Days between lessons must be a whole number from 0 to 365." }, { status: 400 });
  const ids = course.modules.flatMap((module) => module.lessons.map((lesson) => lesson.id));
  if (!ids.length) return NextResponse.json({ error: "This course has no lessons to schedule." }, { status: 400 });
  await prisma.$transaction(ids.map((lessonId, index) => prisma.lesson.update({
    where: { id: lessonId },
    data: { releaseAt: new Date(startAt.getTime() + index * intervalDays * 86_400_000) },
  })));
  return NextResponse.json({ ok: true, scheduledCount: ids.length });
}
