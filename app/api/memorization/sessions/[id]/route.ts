import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const reviewer = await requireRole(["TEACHER", "ADMIN"]);
  if (!reviewer) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const status = body.status;
  if (!["VERIFIED", "NEEDS_REVISION"].includes(status)) {
    return NextResponse.json({ error: "Invalid review status." }, { status: 400 });
  }
  const existing = await prisma.memorizationSession.findUnique({ where: { id: params.id } });
  if (!existing) return NextResponse.json({ error: "Session not found." }, { status: 404 });
  if (reviewer.role !== "ADMIN") {
    const assignment = await prisma.halaqahMembership.findFirst({
      where: { studentId: existing.studentId, halaqah: { is: { teacherId: reviewer.sub } } },
      select: { id: true },
    });
    if (!assignment) return NextResponse.json({ error: "Not assigned to this student Halaqah." }, { status: 403 });
  }
  const updated = await prisma.memorizationSession.update({
    where: { id: params.id },
    data: { status, reviewedById: reviewer.sub, reviewedAt: new Date() },
  });
  return NextResponse.json({ session: updated });
}
