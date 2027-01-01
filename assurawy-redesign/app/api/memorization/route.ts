import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// The Qur'an has 30 Juz. We always return all 30, filling in 0% for any
// the student hasn't recorded progress on yet, so the UI never has to
// special-case missing rows.
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });

  const entries = await prisma.memorizationEntry.findMany({
    where: { studentId: session.sub },
  });
  const byJuz = new Map(entries.map((e) => [e.juzNumber, e]));

  const juz = Array.from({ length: 30 }, (_, i) => {
    const n = i + 1;
    const entry = byJuz.get(n);
    return {
      juzNumber: n,
      percentage: entry?.percentage ?? 0,
      updatedAt: entry?.updatedAt ?? null,
    };
  });

  const overallPercentage = Math.round(juz.reduce((s, j) => s + j.percentage, 0) / 30);

  return NextResponse.json({ juz, overallPercentage });
}

export async function PATCH(req: NextRequest) {
  const session = await requireRole(["STUDENT"]).catch(() => null);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const { juzNumber, percentage } = await req.json().catch(() => ({}));
  const n = Number(juzNumber);
  const p = Number(percentage);

  if (!Number.isInteger(n) || n < 1 || n > 30) {
    return NextResponse.json({ error: "juzNumber must be between 1 and 30." }, { status: 400 });
  }
  if (!Number.isFinite(p) || p < 0 || p > 100) {
    return NextResponse.json({ error: "percentage must be between 0 and 100." }, { status: 400 });
  }

  const entry = await prisma.memorizationEntry.upsert({
    where: { studentId_juzNumber: { studentId: session.sub, juzNumber: n } },
    update: { percentage: p },
    create: { studentId: session.sub, juzNumber: n, percentage: p },
  });

  return NextResponse.json({ entry });
}
