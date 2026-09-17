import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { dispatchBroadcast, resolveAudience, type BroadcastTargetType } from "@/lib/broadcasts";
export const dynamic = "force-dynamic";

const VALID_TARGETS: BroadcastTargetType[] = ["ALL", "COURSE", "LIVE_CLASS", "USER"];

// GET - list broadcasts with delivery/open analytics for the admin dashboard.
export async function GET() {
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const broadcasts = await prisma.broadcast.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      createdBy: { select: { name: true } },
      _count: { select: { notifications: true } },
    },
  });

  // Opened count needs a separate aggregate — Prisma's _count can't filter
  // by isRead within the same include.
  const openedCounts = await prisma.notification.groupBy({
    by: ["broadcastId"],
    where: { broadcastId: { in: broadcasts.map((b) => b.id) }, isRead: true },
    _count: { _all: true },
  });
  const openedByBroadcast = new Map(openedCounts.map((o) => [o.broadcastId, o._count._all]));

  const withAnalytics = broadcasts.map((b) => {
    const delivered = b._count.notifications;
    const opened = openedByBroadcast.get(b.id) ?? 0;
    return {
      id: b.id,
      title: b.title,
      message: b.message,
      link: b.link,
      targetType: b.targetType,
      targetId: b.targetId,
      scheduledAt: b.scheduledAt,
      sentAt: b.sentAt,
      recipientCount: b.recipientCount,
      createdByName: b.createdBy.name,
      createdAt: b.createdAt,
      delivered,
      opened,
      engagementRate: delivered > 0 ? Math.round((opened / delivered) * 100) : 0,
    };
  });

  return NextResponse.json({ broadcasts: withAnalytics });
}

// POST - compose a broadcast. Sends immediately unless scheduledAt is a
// future timestamp, in which case the cron endpoint dispatches it later.
export async function POST(req: NextRequest) {
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  let body: {
    title?: string;
    message?: string;
    link?: string;
    targetType?: string;
    targetId?: string;
    scheduledAt?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { title, message, link, targetType, targetId, scheduledAt } = body;
  if (!title || !message || !targetType || !VALID_TARGETS.includes(targetType as BroadcastTargetType)) {
    return NextResponse.json({ error: "title, message, and a valid targetType are required." }, { status: 400 });
  }
  if (targetType !== "ALL" && !targetId) {
    return NextResponse.json({ error: `targetId is required for targetType "${targetType}".` }, { status: 400 });
  }

  const scheduled = scheduledAt ? new Date(scheduledAt) : null;
  const isFuture = scheduled && scheduled.getTime() > Date.now();

  const broadcast = await prisma.broadcast.create({
    data: {
      title,
      message,
      link: link || null,
      targetType,
      targetId: targetId || null,
      scheduledAt: isFuture ? scheduled : null,
      createdById: session.sub,
    },
  });

  if (!isFuture) {
    const sent = await dispatchBroadcast(broadcast.id);
    return NextResponse.json({ broadcast: sent });
  }

  // Scheduled for later — resolve the audience now just to show the admin
  // an expected recipient count; the cron job re-resolves it fresh at send
  // time (enrollment could change between now and then).
  const previewAudience = await resolveAudience(targetType, targetId || null);
  return NextResponse.json({ broadcast, expectedRecipients: previewAudience.length });
}
