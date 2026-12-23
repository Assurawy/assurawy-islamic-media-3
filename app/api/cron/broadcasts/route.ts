import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAuthorizedCronRequest } from "@/lib/cron-auth";
import { dispatchBroadcast } from "@/lib/broadcasts";
export const dynamic = "force-dynamic";

/**
 * Dispatches any scheduled broadcast whose time has come.
 *   Runs every 5 minutes via crontab; example: curl -fsS -X POST -H "x-cron-secret: $CRON_SECRET" \
 *     https://your-domain.example/api/cron/broadcasts
 */
async function handleCron(req: NextRequest) {
  if (!isAuthorizedCronRequest(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const due = await prisma.broadcast.findMany({
    where: { sentAt: null, scheduledAt: { lte: new Date() } },
    select: { id: true },
  });

  let sent = 0;
  for (const b of due) {
    const result = await dispatchBroadcast(b.id).catch((error) => {\n      console.error("Scheduled broadcast dispatch failed:", b.id, error);\n      return null;\n    });\n    if (result?.sentAt) sent++;
  }

  return NextResponse.json({ checked: due.length, sent, ranAt: new Date().toISOString() });
}

// Vercel Cron invokes GET; POST remains available for external schedulers.
export async function GET(req: NextRequest) { return handleCron(req); }
export async function POST(req: NextRequest) { return handleCron(req); }
