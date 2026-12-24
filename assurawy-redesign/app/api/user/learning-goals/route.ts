import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

const DEFAULT_WEEKLY_TARGET = 5;
const MIN_TARGET = 1;
const MAX_TARGET = 30;

function getWeekStart(now = new Date()) {
  const dayFromMonday = (now.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - dayFromMonday));
}

function readTarget(settings: Prisma.JsonValue | null): number {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return DEFAULT_WEEKLY_TARGET;
  const goals = (settings as Record<string, Prisma.JsonValue>).learningGoals;
  if (!goals || typeof goals !== "object" || Array.isArray(goals)) return DEFAULT_WEEKLY_TARGET;
  const value = (goals as Record<string, Prisma.JsonValue>).weeklyLessonTarget;
  return typeof value === "number" && Number.isInteger(value) && value >= MIN_TARGET && value <= MAX_TARGET
    ? value
    : DEFAULT_WEEKLY_TARGET;
}

async function getProgress(studentId: string) {
  return prisma.lessonProgress.count({
    where: { studentId, completedAt: { gte: getWeekStart() } },
  });
}

export async function GET() {
  const session = await requireRole(["STUDENT"]);
  if (!session) return NextResponse.json({ error: "Student account required." }, { status: 403 });

  try {
    const [user, completedThisWeek] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.sub }, select: { settings: true } }),
      getProgress(session.sub),
    ]);
    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });

    return NextResponse.json({
      weeklyLessonTarget: readTarget(user.settings),
      completedThisWeek,
      weekStartsAt: getWeekStart().toISOString(),
    });
  } catch (error) {
    console.error("Learning goal read failed:", error);
    return NextResponse.json({ error: "Unable to load your learning goal." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const session = await requireRole(["STUDENT"]);
  if (!session) return NextResponse.json({ error: "Student account required." }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  const target = body?.weeklyLessonTarget;
  if (!Number.isInteger(target) || target < MIN_TARGET || target > MAX_TARGET) {
    return NextResponse.json({ error: "Choose a weekly target between 1 and 30 lessons." }, { status: 400 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: session.sub },
        select: { settings: true },
      });
      if (!user) throw new Error("ACCOUNT_NOT_FOUND");

      const current = user.settings && typeof user.settings === "object" && !Array.isArray(user.settings)
        ? user.settings as Record<string, Prisma.JsonValue>
        : {};
      const currentGoals = current.learningGoals && typeof current.learningGoals === "object" && !Array.isArray(current.learningGoals)
        ? current.learningGoals as Record<string, Prisma.JsonValue>
        : {};

      await tx.user.update({
        where: { id: session.sub },
        data: {
          settings: {
            ...current,
            learningGoals: { ...currentGoals, weeklyLessonTarget: target },
          } as Prisma.InputJsonValue,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const completedThisWeek = await getProgress(session.sub);
    return NextResponse.json({
      weeklyLessonTarget: target,
      completedThisWeek,
      weekStartsAt: getWeekStart().toISOString(),
    });
  } catch (error) {
    console.error("Learning goal update failed:", error);
    return NextResponse.json({ error: "Unable to save your learning goal. Please try again." }, { status: 500 });
  }
}
