import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

const DEFAULTS = { dailyMinutes: 20, weeklyRevisionJuz: 3 };

function readGoals(settings: Prisma.JsonValue | null) {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return DEFAULTS;
  const raw = (settings as Record<string, Prisma.JsonValue>).quranGoals;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return DEFAULTS;
  const values = raw as Record<string, Prisma.JsonValue>;
  return {
    dailyMinutes: typeof values.dailyMinutes === "number" && Number.isInteger(values.dailyMinutes) && values.dailyMinutes >= 5 && values.dailyMinutes <= 180
      ? values.dailyMinutes : DEFAULTS.dailyMinutes,
    weeklyRevisionJuz: typeof values.weeklyRevisionJuz === "number" && Number.isInteger(values.weeklyRevisionJuz) && values.weeklyRevisionJuz >= 1 && values.weeklyRevisionJuz <= 30
      ? values.weeklyRevisionJuz : DEFAULTS.weeklyRevisionJuz,
  };
}

export async function GET() {
  const session = await requireRole(["STUDENT"]).catch(() => null);
  if (!session) return NextResponse.json({ error: "Student account required." }, { status: 403 });

  const user = await prisma.user.findUnique({ where: { id: session.sub }, select: { settings: true } });
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  return NextResponse.json(readGoals(user.settings));
}

export async function PATCH(request: NextRequest) {
  const session = await requireRole(["STUDENT"]).catch(() => null);
  if (!session) return NextResponse.json({ error: "Student account required." }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  const dailyMinutes = Number(body?.dailyMinutes);
  const weeklyRevisionJuz = Number(body?.weeklyRevisionJuz);
  if (!Number.isInteger(dailyMinutes) || dailyMinutes < 5 || dailyMinutes > 180) {
    return NextResponse.json({ error: "Daily Qur'an target must be between 5 and 180 minutes." }, { status: 400 });
  }
  if (!Number.isInteger(weeklyRevisionJuz) || weeklyRevisionJuz < 1 || weeklyRevisionJuz > 30) {
    return NextResponse.json({ error: "Weekly revision target must be between 1 and 30 Juz." }, { status: 400 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: session.sub }, select: { settings: true } });
      if (!user) throw new Error("ACCOUNT_NOT_FOUND");
      const current = user.settings && typeof user.settings === "object" && !Array.isArray(user.settings)
        ? user.settings as Record<string, Prisma.JsonValue> : {};
      const existingGoals = current.quranGoals && typeof current.quranGoals === "object" && !Array.isArray(current.quranGoals)
        ? current.quranGoals as Record<string, Prisma.JsonValue> : {};
      await tx.user.update({
        where: { id: session.sub },
        data: {
          settings: {
            ...current,
            quranGoals: { ...existingGoals, dailyMinutes, weeklyRevisionJuz },
          } as Prisma.InputJsonValue,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return NextResponse.json({ dailyMinutes, weeklyRevisionJuz });
  } catch (error) {
    console.error("Qur'an learning goal update failed:", error);
    return NextResponse.json({ error: "Unable to save your Qur'an learning goals." }, { status: 500 });
  }
}
