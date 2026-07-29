import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic = 'force-dynamic';
// GET - Samo sanarwar mai amfani (Notifications)
// Previously read `userId` straight from the query string with NO auth
// check — anyone who knew or guessed another user's id could read their
// private notification feed. Now always scoped to the caller's own session.
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: session.sub },
      orderBy: { createdAt: "desc" },
      take: 20, // Samo sanarwa 20 na baya-bayan nan
    });

    return NextResponse.json(notifications);
  } catch (error) {
    console.error("Kuskure wajen zakulo notifications:", error);
    return NextResponse.json(
      { error: "Failed to fetch notifications" },
      { status: 500 }
    );
  }
}