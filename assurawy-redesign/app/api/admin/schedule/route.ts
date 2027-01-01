import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/admin/schedule?programId=&type=&from=&to= — the admin
// "Scheduling" list (spec #19-22). Never a day/period timetable grid —
// just dated entries, optionally filtered.
export async function GET(req: NextRequest) {
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const programId = searchParams.get("programId");
    const type = searchParams.get("type");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const schedules = await prisma.schedule.findMany({
      where: {
        ...(programId ? { programId } : {}),
        ...(type ? { type: type as any } : {}),
        ...(from || to
          ? {
              startDateTime: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(to) } : {}),
              },
            }
          : {}),
      },
      orderBy: { startDateTime: "asc" },
      include: {
        program: { select: { name: true } },
        programLevel: { select: { name: true } },
        course: { select: { title: true } },
        lesson: { select: { title: true } },
        liveClass: { select: { title: true } },
        createdBy: { select: { name: true } },
      },
    });

    return NextResponse.json({ schedules });
  } catch (error) {
    console.error("ADMIN SCHEDULE LIST ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch schedule." }, { status: 500 });
  }
}

// POST /api/admin/schedule — create a schedule entry.
export async function POST(req: NextRequest) {
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const {
      title,
      description,
      type,
      startDateTime,
      endDateTime,
      programId,
      programLevelId,
      courseId,
      lessonId,
      liveClassId,
      location,
      meetingUrl,
    } = body;

    if (!title || !type || !startDateTime) {
      return NextResponse.json({ error: "title, type, and startDateTime are required." }, { status: 400 });
    }

    const schedule = await prisma.schedule.create({
      data: {
        title,
        description: description || null,
        type,
        startDateTime: new Date(startDateTime),
        endDateTime: endDateTime ? new Date(endDateTime) : null,
        programId: programId || null,
        programLevelId: programLevelId || null,
        courseId: courseId || null,
        lessonId: lessonId || null,
        liveClassId: liveClassId || null,
        location: location || null,
        meetingUrl: meetingUrl || null,
        createdById: session.sub,
      },
    });

    return NextResponse.json({ schedule }, { status: 201 });
  } catch (error) {
    console.error("ADMIN SCHEDULE CREATE ERROR:", error);
    return NextResponse.json({ error: "Failed to create schedule entry." }, { status: 500 });
  }
}
