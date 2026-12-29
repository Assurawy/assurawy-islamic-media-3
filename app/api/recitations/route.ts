import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, getSession } from "@/lib/session";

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

  const { audioUrl, surah, ayahRange, riwayah } = await req.json().catch(() => ({}));
  if (!audioUrl || !surah || !ayahRange) {
    return NextResponse.json(
      { error: "audioUrl, surah, and ayahRange are all required." },
      { status: 400 }
    );
  }

  const recitation = await prisma.recitation.create({
    data: { studentId: session.sub, audioUrl, surah, ayahRange, riwayah: typeof riwayah === "string" && riwayah.trim() ? riwayah.trim().slice(0, 80) : "Hafs an Asim" },
  });

  return NextResponse.json({ recitation }, { status: 201 });
}
