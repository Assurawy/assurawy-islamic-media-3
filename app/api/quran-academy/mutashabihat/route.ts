import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const entries = await prisma.mutashabihatEntry.findMany({
    where: { studentId: session.sub },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({ entries });
}

export async function POST(req: NextRequest) {
  const session = await requireRole(["STUDENT"]).catch(() => null);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const surah = typeof body.surah === "string" ? body.surah.trim().slice(0, 80) : "";
  const ayahRange = typeof body.ayahRange === "string" ? body.ayahRange.trim().slice(0, 40) : "";
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 1000) : null;
  const weaknessLevel = Number(body.weaknessLevel ?? 1);
  if (!surah || !ayahRange || !Number.isInteger(weaknessLevel) || weaknessLevel < 1 || weaknessLevel > 5) {
    return NextResponse.json({ error: "Provide Surah, Ayah range and a weakness level from 1 to 5." }, { status: 400 });
  }
  const entry = await prisma.mutashabihatEntry.create({
    data: { studentId: session.sub, surah, ayahRange, note, weaknessLevel },
  });
  return NextResponse.json({ entry }, { status: 201 });
}
