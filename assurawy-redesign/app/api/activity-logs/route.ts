import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET — previously took an arbitrary `userId` query param with no auth at
// all, letting anyone read any other user's activity history. Students see
// only their own; admins may pass ?userId= to inspect any account.
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const requestedUserId = searchParams.get("userId");
    const userId = session.role === "ADMIN" && requestedUserId ? requestedUserId : session.sub;

    const logs = await prisma.activityLog.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 15,
    });

    return NextResponse.json(
      logs.map((log) => ({ ...log, details: log.description }))
    );
  } catch (error) {
    console.error("Kuskure wajen samo activity logs:", error);
    return NextResponse.json(
      { error: "Failed to fetch activity logs" },
      { status: 500 }
    );
  }
}

// POST — previously accepted an arbitrary `userId` in the body with no auth
// at all, letting anyone forge activity-log entries under any account. Now
// always logs against the authenticated caller.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  try {
    const { action, details, description } = await req.json();

    if (!action) {
      return NextResponse.json({ error: "Action yana da buƙata" }, { status: 400 });
    }

    const newLog = await prisma.activityLog.create({
      data: {
        userId: session.sub,
        action,
        description: description ?? details ?? undefined,
      },
    });

    return NextResponse.json(newLog);
  } catch (error) {
    console.error("Kuskure wajen adana activity log:", error);
    return NextResponse.json(
      { error: "Failed to create activity log" },
      { status: 500 }
    );
  }
}