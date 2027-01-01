import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { computeStudentStatus } from "@/lib/academic";

export const dynamic = "force-dynamic";

// GET /api/admin/programs/:id/enrollments — every enrolled student with
// their current level and computed ON_TRACK/AT_RISK/BEHIND/COMPLETED
// status, plus simple program-wide stats (spec #26 Admin Analytics).
export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const enrollments = await prisma.programEnrollment.findMany({
      where: { programId: params.id },
      orderBy: { startDate: "desc" },
      include: {
        student: { select: { id: true, name: true, email: true, avatarUrl: true } },
        currentLevel: { select: { id: true, name: true, order: true } },
      },
    });

    const rows = enrollments.map((e) => ({
      ...e,
      computedStatus: computeStudentStatus({
        status: e.status,
        startDate: e.startDate,
        expectedEndDate: e.expectedCompletionDate,
        completionPercentage: e.progressPercentage,
      }),
    }));

    const stats = {
      total: rows.length,
      active: rows.filter((r) => r.status === "ACTIVE").length,
      completed: rows.filter((r) => r.status === "COMPLETED").length,
      behind: rows.filter((r) => r.computedStatus === "BEHIND").length,
      atRisk: rows.filter((r) => r.computedStatus === "AT_RISK").length,
      averageProgress: rows.length
        ? Math.round(rows.reduce((sum, r) => sum + r.progressPercentage, 0) / rows.length)
        : 0,
    };

    return NextResponse.json({ enrollments: rows, stats });
  } catch (error) {
    console.error("ADMIN PROGRAM ENROLLMENTS ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch enrollments." }, { status: 500 });
  }
}
