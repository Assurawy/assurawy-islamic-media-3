import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const session = await requireRole(["ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const { id } = await props.params;
  const body = await req.json().catch(() => null);
  const points = Number(body?.disciplinePoints);
  if (!Number.isInteger(points) || points < 0 || points > 1000) {
    return NextResponse.json({ error: "disciplinePoints must be a whole number from 0 to 1000." }, { status: 400 });
  }
  const lesson = await prisma.lesson.update({
    where: { id },
    data: { disciplinePoints: points },
    select: { id: true, disciplinePoints: true, publishedAt: true },
  }).catch(() => null);
  if (!lesson) return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  return NextResponse.json({ lesson });
}
