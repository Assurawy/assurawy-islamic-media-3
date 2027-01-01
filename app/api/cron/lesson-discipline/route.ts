import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/cron-auth";
import { applyLessonDiscipline } from "@/lib/lesson-discipline";

export const dynamic = "force-dynamic";

async function handle(req: NextRequest) {
  if (!isAuthorizedCronRequest(req)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const result = await applyLessonDiscipline();
  return NextResponse.json({ ...result, ranAt: new Date().toISOString() });
}

export async function GET(req: NextRequest) { return handle(req); }
export async function POST(req: NextRequest) { return handle(req); }
