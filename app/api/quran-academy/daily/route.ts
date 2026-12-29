import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

function dayKey(value: unknown): Date {
  const raw = typeof value === "string" ? value : new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return new Date("invalid");
  return new Date(raw + "T00:00:00.000Z");
}

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const logs = await prisma.quranDailyLog.findMany({
    where: { userId: session.sub },
    orderBy: { day: "desc" },
    take: 60,
  });
  let currentStreak = 0;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const latestDay = logs[0]?.day.getTime();
  const expectedLatestDay = today.getTime();
  const latestIsTodayOrYesterday = latestDay === expectedLatestDay || latestDay === expectedLatestDay - 86400000;
  if (latestIsTodayOrYesterday) {
    for (let index = 0; index < logs.length; index += 1) {
      const log = logs[index];
      if (log.completedAyahs < log.targetAyahs) break;
      if (index > 0 && logs[index - 1].day.getTime() - log.day.getTime() !== 86400000) break;
      currentStreak += 1;
    }
  }
  return NextResponse.json({ logs, currentStreak });
}

export async function PUT(req: NextRequest) {
  const session = await requireRole(["STUDENT"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const day = dayKey(body.day);
  const targetAyahs = Number(body.targetAyahs);
  const completedAyahs = Number(body.completedAyahs);
  if (Number.isNaN(day.getTime()) || !Number.isInteger(targetAyahs) || targetAyahs < 1 || targetAyahs > 500 ||
      !Number.isInteger(completedAyahs) || completedAyahs < 0 || completedAyahs > 1000) {
    return NextResponse.json({ error: "Invalid daily target or completion values." }, { status: 400 });
  }
  const log = await prisma.quranDailyLog.upsert({
    where: { userId_day: { userId: session.sub, day } },
    update: { targetAyahs, completedAyahs },
    create: { userId: session.sub, day, targetAyahs, completedAyahs },
  });
  return NextResponse.json({ log });
}
