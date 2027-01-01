import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

type LeaderboardRow = { id: string; name: string; image: string | null; points: number };

export async function GET(req: NextRequest) {
  const session = await requireRole(["ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const courseId = req.nextUrl.searchParams.get("courseId");
  const programId = req.nextUrl.searchParams.get("programId");

  if (programId) {
    const program = await prisma.program.findUnique({
      where: { id: programId },
      select: {
        id: true,
        name: true,
        levels: { select: { programCourses: { select: { id: true, courseId: true } } } },
        enrollments: {
          where: { status: { not: "WITHDRAWN" }, student: { role: "STUDENT", isActive: true } },
          select: { student: { select: { id: true, name: true, image: true } } },
        },
      },
    });
    if (!program) return NextResponse.json({ error: "Program not found" }, { status: 404 });

    const placements = program.levels.flatMap((level) => level.programCourses);
    const placementIds = placements.map((placement) => placement.id);
    const courseIds = [...new Set(placements.map((placement) => placement.courseId))];
    const totals = new Map<string, LeaderboardRow>();
    // Include every enrolled student, even before they earn their first point.
    for (const enrollment of program.enrollments) {
      const student = enrollment.student;
      totals.set(student.id, { id: student.id, name: student.name, image: student.image, points: 0 });
    }
    const events = await prisma.pointEvent.findMany({
      where: {
        user: { role: "STUDENT", isActive: true },
        OR: [
          ...(placementIds.length ? [{ scopeType: "PROGRAM_COURSE", scopeId: { in: placementIds } }] : []),
          // Discipline penalties are course-scoped because one lesson may be
          // shared by standalone and program learners. Attribute those signed
          // deductions to each program that contains the affected course.
          ...(courseIds.length ? [{ scopeType: "COURSE", scopeId: { in: courseIds }, amount: { lt: 0 } }] : []),
        ],
      },
      select: { userId: true, amount: true },
    });
    for (const event of events) {
      const row = totals.get(event.userId);
      if (!row) continue; // Ignore stale scores from students no longer enrolled.
      row.points += event.amount;
    }
    return NextResponse.json({
      scope: "PROGRAM",
      program: { id: program.id, name: program.name },
      historicalBalancesIncluded: false,
      leaderboard: [...totals.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)),
    });
  }

  if (!courseId) {
    const leaderboard = await prisma.user.findMany({
      where: { role: "STUDENT", isActive: true },
      select: { id: true, name: true, image: true, points: true },
      orderBy: [{ points: "desc" }, { name: "asc" }],
    });
    return NextResponse.json({ scope: "GLOBAL", historicalBalancesIncluded: true, leaderboard });
  }

  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true, title: true } });
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

  const [placements, standaloneEnrollments] = await Promise.all([
    prisma.programCourse.findMany({
      where: { courseId },
      select: {
        id: true,
        programLevelId: true,
        level: {
          select: {
            program: {
              select: {
                enrollments: {
                  where: { status: { not: "WITHDRAWN" }, student: { role: "STUDENT", isActive: true } },
                  select: { currentLevelId: true, student: { select: { id: true, name: true, image: true } } },
                },
              },
            },
          },
        },
      },
    }),
    prisma.enrollment.findMany({
      where: { courseId, student: { role: "STUDENT", isActive: true } },
      select: { student: { select: { id: true, name: true, image: true } } },
    }),
  ]);

  const placementIds = placements.map((placement) => placement.id);
  const totals = new Map<string, LeaderboardRow>();
  const programStudentIds = new Set<string>();
  for (const enrollment of standaloneEnrollments) {
    const student = enrollment.student;
    totals.set(student.id, { id: student.id, name: student.name, image: student.image, points: 0 });
  }
  for (const placement of placements) {
    for (const enrollment of placement.level.program.enrollments) {
      const student = enrollment.student;
      programStudentIds.add(student.id);
      // A student remains eligible for this course leaderboard after advancing
      // beyond the level containing the course. Historical placement points
      // must remain visible until the student withdraws from the program.
      if (!totals.has(student.id)) {
        totals.set(student.id, { id: student.id, name: student.name, image: student.image, points: 0 });
      }
    }
  }

  // Include direct-course points and program-placement points for this course.
  const events = await prisma.pointEvent.findMany({
    where: {
      user: { role: "STUDENT", isActive: true },
      OR: [
        { scopeType: "COURSE", scopeId: courseId },
        ...(placementIds.length ? [{ scopeType: "PROGRAM_COURSE", scopeId: { in: placementIds } }] : []),
      ],
    },
    select: { userId: true, amount: true, user: { select: { name: true, image: true } } },
  });
  for (const event of events) {
    let row = totals.get(event.userId);
    if (!row && programStudentIds.has(event.userId)) {
      row = { id: event.userId, name: event.user.name, image: event.user.image, points: 0 };
      totals.set(event.userId, row);
    }
    if (row) row.points += event.amount;
  }

  return NextResponse.json({
    scope: "COURSE",
    course,
    historicalBalancesIncluded: false,
    leaderboard: [...totals.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)),
  });
}
