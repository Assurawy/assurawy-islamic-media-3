import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireRole } from "@/lib/session";
import { isValidQuranPassage } from "@/lib/quran-reference";

export const dynamic = "force-dynamic";
const TRACKS = ["SABAQ", "SABQI", "MANZIL"] as const;

export async function GET() {
  const reviewer = await requireRole(["TEACHER", "ADMIN"]);
  if (reviewer) {
    const studentIds = reviewer.role === "ADMIN" ? undefined : (await prisma.halaqahMembership.findMany({
      where: { halaqah: { is: { teacherId: reviewer.sub } } },
      select: { studentId: true },
    })).map((membership) => membership.studentId);
    const sessions = await prisma.memorizationSession.findMany({
      where: studentIds ? { studentId: { in: studentIds } } : undefined,
      orderBy: [{ status: "asc" }, { dueAt: "asc" }, { createdAt: "desc" }],
      include: { student: { select: { id: true, name: true, email: true } } },
    });
    return NextResponse.json({ sessions });
  }

  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  if (session.role !== "STUDENT") return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const sessions = await prisma.memorizationSession.findMany({
    where: { studentId: session.sub },
    orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ sessions });
}

export async function POST(req: NextRequest) {
  const session = await requireRole(["STUDENT"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const juzNumber = Number(body.juzNumber);
  const ayahStart = Number(body.ayahStart);
  const ayahEnd = Number(body.ayahEnd);
  const surah = typeof body.surah === "string" ? body.surah.trim().slice(0, 80) : "";
  const track = typeof body.track === "string" && TRACKS.includes(body.track as typeof TRACKS[number]) ? body.track : "SABAQ";
  const dueAt = body.dueAt ? new Date(body.dueAt) : null;
  if (!Number.isInteger(juzNumber) || juzNumber < 1 || juzNumber > 30 ||
      !isValidQuranPassage(surah, ayahStart, ayahEnd) ||
      (dueAt && Number.isNaN(dueAt.getTime()))) {
    return NextResponse.json({ error: "Provide a valid Juz, Surah name or number, Ayah range and due date." }, { status: 400 });
  }
  const entry = await prisma.memorizationSession.create({
    data: { studentId: session.sub, juzNumber, surah, ayahStart, ayahEnd, track, dueAt, status: "PENDING_REVIEW" },
  });
  return NextResponse.json({ session: entry }, { status: 201 });
}
