import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic = 'force-dynamic';
// GET - Samo sanarwar mai amfani (Notifications)
// Previously read `userId` straight from the query string with NO auth
// check — anyone who knew or guessed another user's id could read their
// private notification feed. Now always scoped to the caller's own session.
//
// Supports the notification center's filters via query params:
//   ?unreadOnly=true          only unread rows
//   ?category=LESSON          matches the `type` column (LESSON/QUIZ/COURSE/...)
//   ?take=20&skip=0           pagination
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const unreadOnly = searchParams.get("unreadOnly") === "true";
  const category = searchParams.get("category");
  const take = Math.min(Number(searchParams.get("take")) || 20, 100);
  const skip = Number(searchParams.get("skip")) || 0;

  try {
    const where = {
      userId: session.sub,
      ...(unreadOnly ? { isRead: false } : {}),
      ...(category ? { type: category } : {}),
    };

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take,
        skip,
      }),
      prisma.notification.count({ where: { userId: session.sub, isRead: false } }),
    ]);

    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    console.error("Kuskure wajen zakulo notifications:", error);
    return NextResponse.json(
      { error: "Failed to fetch notifications" },
      { status: 500 }
    );
  }
}

// PATCH - mark all of the caller's notifications as read (used by the
// notification bell's "mark all as read" action). For a single notification,
// use PATCH /api/notifications/[id] instead.
export async function PATCH() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  await prisma.notification.updateMany({
    where: { userId: session.sub, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });

  return NextResponse.json({ ok: true });
}