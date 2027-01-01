import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

// Teachers and admins see every student's recitation queue — Recitation
// has no separate teacherId (any qualified teacher can review any
// submission), so this isn't scoped to "my students" the way course
// content is scoped to "my courses".
export async function GET() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const recitations = await prisma.recitation.findMany({
    orderBy: { submittedAt: "desc" },
    include: { student: { select: { id: true, name: true, email: true } }, notes: { orderBy: { createdAt: "asc" }, include: { author: { select: { id: true, name: true } } } } },
  });

  return NextResponse.json({ recitations });
}
