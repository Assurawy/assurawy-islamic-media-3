import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

const ALLOWED_FIELDS = [
  "title",
  "description",
  "type",
  "startDateTime",
  "endDateTime",
  "programId",
  "programLevelId",
  "courseId",
  "lessonId",
  "liveClassId",
  "location",
  "meetingUrl",
  "status",
] as const;

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};
    for (const key of ALLOWED_FIELDS) {
      if (key in body) data[key] = body[key];
    }
    if ("startDateTime" in data && data.startDateTime) data.startDateTime = new Date(data.startDateTime as string);
    if ("endDateTime" in data) data.endDateTime = data.endDateTime ? new Date(data.endDateTime as string) : null;

    const schedule = await prisma.schedule.update({ where: { id: params.id }, data });
    return NextResponse.json({ schedule });
  } catch (error: any) {
    if (error?.code === "P2025") {
      return NextResponse.json({ error: "Schedule entry not found." }, { status: 404 });
    }
    console.error("ADMIN SCHEDULE UPDATE ERROR:", error);
    return NextResponse.json({ error: "Failed to update schedule entry." }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    await prisma.schedule.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    if (error?.code === "P2025") {
      return NextResponse.json({ error: "Schedule entry not found." }, { status: 404 });
    }
    console.error("ADMIN SCHEDULE DELETE ERROR:", error);
    return NextResponse.json({ error: "Failed to delete schedule entry." }, { status: 500 });
  }
}
