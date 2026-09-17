import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic";

const EDITABLE_FIELDS = [
  "pushEnabled",
  "emailEnabled",
  "lessonReminders",
  "quizReminders",
  "courseAnnouncements",
  "liveClassReminders",
  "assignmentReminders",
  "achievementAlerts",
  "quietHoursStart",
  "quietHoursEnd",
] as const;

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  // Lazily create with defaults so first-time visitors to the settings
  // page see sensible pre-filled toggles instead of a missing row.
  const pref = await prisma.notificationPreference.upsert({
    where: { userId: session.sub },
    update: {},
    create: { userId: session.sub },
  });

  return NextResponse.json(pref);
}

export async function PUT(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Whitelist fields so a client can never write arbitrary columns
  // (e.g. userId) through this endpoint.
  const data: Record<string, unknown> = {};
  for (const field of EDITABLE_FIELDS) {
    if (field in body) data[field] = body[field];
  }

  try {
    const pref = await prisma.notificationPreference.upsert({
      where: { userId: session.sub },
      update: data,
      create: { userId: session.sub, ...data },
    });
    return NextResponse.json(pref);
  } catch (error) {
    console.error("Failed to update notification preferences:", error);
    return NextResponse.json({ error: "Failed to update preferences." }, { status: 500 });
  }
}
