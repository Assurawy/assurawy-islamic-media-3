import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
export const dynamic = "force-dynamic";
export async function GET() {
  const session = await requireRole(["ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const lessons = await prisma.lesson.findMany({
    where: { publishedAt: { not: null } },
    select: { id: true, title: true, publishedAt: true, disciplinePoints: true,
      module: { select: { title: true, course: { select: { id: true, title: true } } } } },
    orderBy: [{ publishedAt: "desc" }, { title: "asc" }],
  });
  return NextResponse.json({ lessons });
}
