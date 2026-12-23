import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/cron-auth";
import { runInactivityReminders, runLessonProgressReminders, runQuizReminders } from "@/lib/reminders";
export const dynamic = "force-dynamic";

/**
 * Trigger on a schedule (hourly is reasonable) from outside the app, e.g.
 * a host crontab entry:
 *
 *   0 * * * * curl -fsS -X POST -H "x-cron-secret: $CRON_SECRET" \
 *     https://your-domain.example/api/cron/reminders
 *
 * Runs all three reminder checks sequentially and returns counts for
 * observability. Every check is independently dedup'd (ReminderLog), so
 * this is safe to call more often than intended, or to retry on failure.
 */
async function handleCron(req: NextRequest) {
  if (!isAuthorizedCronRequest(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const [inactivity, lessonProgress, quiz] = await Promise.all([
    runInactivityReminders().catch((err) => ({ error: String(err) })),
    runLessonProgressReminders().catch((err) => ({ error: String(err) })),
    runQuizReminders().catch((err) => ({ error: String(err) })),
  ]);

  return NextResponse.json({ inactivity, lessonProgress, quiz, ranAt: new Date().toISOString() });
}

// Vercel Cron invokes GET; POST remains available for external schedulers.
export async function GET(req: NextRequest) { return handleCron(req); }
export async function POST(req: NextRequest) { return handleCron(req); }
