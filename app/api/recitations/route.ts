import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, getSession } from "@/lib/session";
import { isValidQuranAyahRange } from "@/lib/quran-reference";

export const dynamic = "force-dynamic";

// A student's own recitation submissions and their review status.
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });

  const recitations = await prisma.recitation.findMany({
    where: { studentId: session.sub },
    orderBy: { submittedAt: "desc" },
    include: { notes: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true } } } } },
  });

  return NextResponse.json({ recitations });
}

export async function POST(req: NextRequest) {
  const session = await requireRole(["STUDENT"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const audioUrl = typeof body.audioUrl === "string" ? body.audioUrl.trim() : "";
  const surah = typeof body.surah === "string" ? body.surah.trim().slice(0, 80) : "";
  const ayahRange = typeof body.ayahRange === "string" ? body.ayahRange.trim().slice(0, 40) : "";
  const riwayah = typeof body.riwayah === "string" && body.riwayah.trim() ? body.riwayah.trim().slice(0, 80) : "Hafs an Asim";
  if (!audioUrl || audioUrl.length > 2048 || !/^https:\/\//i.test(audioUrl) || !isValidQuranAyahRange(surah, ayahRange)) {
    return NextResponse.json({ error: "Provide a valid HTTPS audio URL, Surah name or number, and Ayah range." }, { status: 400 });
  }

  const recitation = await prisma.recitation.create({
    data: { studentId: session.sub, audioUrl, surah, ayahRange, riwayah },
  });

  return NextResponse.json({ recitation }, { status: 201 });
}
