import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, props: { params: Promise<{ id: string }> }) {
  const admin = await requireRole(["ADMIN"]).catch(() => null);
  if (!admin) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const { id } = await props.params;
  if (!id || id.length > 100) return NextResponse.json({ error: "Invalid Halaqah." }, { status: 400 });

  const halaqah = await prisma.halaqah.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      teacher: { select: { id: true, name: true } },
      members: {
        orderBy: { placedAt: "asc" },
        select: { placedAt: true, student: { select: { id: true, name: true } } },
      },
    },
  });
  if (!halaqah) return NextResponse.json({ error: "Halaqah not found." }, { status: 404 });

  const studentIds = halaqah.members.map(({ student }) => student.id);
  const [memorizationGroups, recitationGroups] = studentIds.length
    ? await Promise.all([
        prisma.memorizationSession.groupBy({
          by: ["studentId", "status"],
          where: { studentId: { in: studentIds } },
          _count: { _all: true },
        }),
        prisma.recitation.groupBy({
          by: ["studentId", "reviewStatus"],
          where: { studentId: { in: studentIds } },
          _count: { _all: true },
        }),
      ])
    : [[], []];

  const students = halaqah.members.map(({ placedAt, student }) => {
    const memorization = memorizationGroups.filter((item) => item.studentId === student.id);
    const recitations = recitationGroups.filter((item) => item.studentId === student.id);
    const countStatus = (items: { status?: string; reviewStatus?: string; _count: { _all: number } }[], key: "status" | "reviewStatus", value: string) =>
      items.find((item) => item[key] === value)?._count._all ?? 0;
    const verified = countStatus(memorization, "status", "VERIFIED");
    const pending = countStatus(memorization, "status", "PENDING_REVIEW");
    const needsRevision = countStatus(memorization, "status", "NEEDS_REVISION");
    const reviewed = countStatus(recitations, "reviewStatus", "REVIEWED");
    const recitationPending = countStatus(recitations, "reviewStatus", "PENDING");
    const recitationNeedsRevision = countStatus(recitations, "reviewStatus", "NEEDS_REVISION");
    return {
      id: student.id,
      name: student.name,
      placedAt,
      memorization: { total: verified + pending + needsRevision, verified, pending, needsRevision },
      recitation: { total: reviewed + recitationPending + recitationNeedsRevision, reviewed, pending: recitationPending, needsRevision: recitationNeedsRevision },
    };
  });

  return NextResponse.json({
    halaqah: { id: halaqah.id, name: halaqah.name, teacher: halaqah.teacher },
    summary: {
      students: students.length,
      memorizationVerified: students.reduce((sum, item) => sum + item.memorization.verified, 0),
      memorizationPending: students.reduce((sum, item) => sum + item.memorization.pending, 0),
      recitationsReviewed: students.reduce((sum, item) => sum + item.recitation.reviewed, 0),
      recitationsPending: students.reduce((sum, item) => sum + item.recitation.pending, 0),
    },
    students,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
