import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/cron-auth";
import { runLiveClassReminders } from "@/lib/reminders";
export const dynamic = "force-dynamic";

/**
 * Separate from /api/cron/reminders so it can be scheduled more tightly —
 * the 15-minute-before tier needs a run at least every ~10-15 minutes to
 * be meaningfully accurate. Every 5 minutes is a reasonable crontab entry:
 *
 *   /5 * * * * curl -fsS -X POST -H "x-cron-secret: $CRON_SECRET" \
 *     https://your-domain.example/api/cron/live-class-reminders
 */
async function handleCron(req: NextRequest) {
  if (!isAuthorizedCronRequest(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const result = await runLiveClassReminders();
  return NextResponse.json({ ...result, ranAt: new Date().toISOString() });
}

// Vercel Cron invokes GET; POST remains available for external schedulers.
export async function GET(req: NextRequest) { return handleCron(req); }
export async function POST(req: NextRequest) { return handleCron(req); }
