import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic";

// POST - Record that the CURRENT enrolled student joined this live class.
// Attendance must never be writable by teachers/admins or by another
// student's browser-supplied ID.
export async function POST(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please log in to join." }, { status: 401 });
  }
  if (session.role !== "STUDENT") {
    return NextResponse.json({ error: "Only students can join a class as an attendee." }, { status: 403 });
  }

  try {
    const liveClass = await prisma.liveClass.findUnique({
      where: { id: params.id },
      select: { id: true, courseId: true, meetingUrl: true },
    });
    if (!liveClass) {
      return NextResponse.json({ error: "Aji ba sa samu ba" }, { status: 404 });
    }

    // Course-linked classes are restricted to enrolled students. A class
    // without a course remains open to authenticated student accounts.
    if (liveClass.courseId) {
      const enrollment = await prisma.enrollment.findUnique({
        where: {
          studentId_courseId: {
            studentId: session.sub,
            courseId: liveClass.courseId,
          },
        },
        select: { id: true },
      });
      if (!enrollment) {
        return NextResponse.json({ error: "You are not enrolled in this course." }, { status: 403 });
      }
    }

    const attendance = await prisma.liveAttendance.upsert({
      where: {
        liveClassId_studentId: {
          liveClassId: params.id,
          studentId: session.sub,
        },
      },
      // Keep the first join timestamp on repeated requests; resetting it
      // would make attendance duration/history inaccurate.
      update: {},
      create: {
        liveClassId: params.id,
        studentId: session.sub,
      },
      select: {
        id: true,
        liveClassId: true,
        joinedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      attendance,
      meetingUrl: liveClass.meetingUrl,
    });
  } catch (error) {
    console.error("Kuskure wajen yi ma ɗalibi attendance:", error);
    return NextResponse.json(
      { error: "Rijistar halarta ta gaza" },
      { status: 500 }
    );
  }
}
