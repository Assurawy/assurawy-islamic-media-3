import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { getUpcomingSchedule } from "@/lib/academic";

export const dynamic = "force-dynamic";

// GET /api/schedule/upcoming — "Upcoming Schedule" widget data (spec
// #23/#28). A student sees entries for programs/courses they're enrolled
// in; a teacher sees entries for courses they teach. Deliberately just a
// flat, dated list — never a Monday/Tuesday timetable grid.
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  try {
    if (session.role === "TEACHER") {
      const courses = await prisma.course.findMany({ where: { teacherId: session.sub }, select: { id: true } });
      const schedule = await getUpcomingSchedule({ courseIds: courses.map((c) => c.id) });
      return NextResponse.json({ schedule });
    }

    // STUDENT (and ADMIN, for a general view) — everything tied to a
    // course they're enrolled in or a program they're enrolled in.
    const [enrollments, programEnrollments] = await Promise.all([
      prisma.enrollment.findMany({ where: { studentId: session.sub }, select: { courseId: true } }),
      prisma.programEnrollment.findMany({ where: { studentId: session.sub }, select: { programId: true } }),
    ]);

    const schedule = await getUpcomingSchedule({
      courseIds: enrollments.map((e) => e.courseId),
      programIds: programEnrollments.map((e) => e.programId),
    });
    return NextResponse.json({ schedule });
  } catch (error) {
    console.error("UPCOMING SCHEDULE ERROR:", error);
    return NextResponse.json({ error: "Failed to load schedule." }, { status: 500 });
  }
}
