import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic = 'force-dynamic';

// POST - Record that the CURRENT logged-in student joined this live class.
// Previously this took `studentId` straight from the request body with no
// authentication check whatsoever — anyone could mark any other student as
// having attended any class, forging attendance records at will. It now
// always uses the caller's own session id.
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please log in to join." }, { status: 401 });
  }

  try {
    const liveClass = await prisma.liveClass.findUnique({ where: { id: params.id } });
    if (!liveClass) {
      return NextResponse.json({ error: "Aji ba sa samu ba" }, { status: 404 });
    }

    const attendance = await prisma.liveAttendance.upsert({
      where: {
        liveClassId_studentId: {
          liveClassId: params.id,
          studentId: session.sub,
        },
      },
      update: {
        joinedAt: new Date(),
      },
      create: {
        liveClassId: params.id,
        studentId: session.sub,
      },
    });

    return NextResponse.json({ success: true, attendance, meetingUrl: liveClass.meetingUrl });
  } catch (error) {
    console.error("Kuskure wajen yi ma ɗalibi attendance:", error);
    return NextResponse.json(
      { error: "Rijistar halarta ta gaza" },
      { status: 500 }
    );
  }
}
