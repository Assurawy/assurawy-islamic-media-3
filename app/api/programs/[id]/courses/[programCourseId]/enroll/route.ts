import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { getCourseCompletionForStudent } from "@/lib/academic";

export const dynamic = "force-dynamic";

type Params = { id: string; programCourseId: string };

// POST /api/programs/:id/courses/:programCourseId/enroll — the
// program-aware version of /api/courses/:id/enroll. Same free-course
// rule as the standalone route (paid courses still go through
// /api/payments/initialize), plus prerequisite enforcement (spec #9):
// a student cannot enroll here until every prerequisite ProgramCourse is
// complete, unless an admin has removed the prerequisite link entirely
// (the spec's "unless Admin explicitly overrides it").
export async function POST(_req: NextRequest, props: { params: Promise<Params> }) {
  const params = await props.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please log in to enroll." }, { status: 401 });
  }

  try {
    const programCourse = await prisma.programCourse.findUnique({
      where: { id: params.programCourseId },
      include: {
        course: true,
        prerequisites: { include: { prerequisite: { select: { courseId: true, course: { select: { title: true } } } } } },
      },
    });
    if (!programCourse) {
      return NextResponse.json({ error: "Course assignment not found." }, { status: 404 });
    }

    const level = await prisma.programLevel.findUnique({ where: { id: programCourse.programLevelId } });
    if (!level || level.programId !== params.id) {
      return NextResponse.json({ error: "Course assignment not found in this program." }, { status: 404 });
    }

    if (programCourse.course.priceKobo > 0) {
      return NextResponse.json(
        { error: "This is a paid course. Use /api/payments/initialize instead." },
        { status: 400 }
      );
    }

    const unmet: string[] = [];
    for (const pr of programCourse.prerequisites) {
      const completion = await getCourseCompletionForStudent(session.sub, pr.prerequisite.courseId);
      if (!completion.completed) unmet.push(pr.prerequisite.course.title);
    }
    if (unmet.length > 0) {
      return NextResponse.json(
        { error: `Complete the prerequisite course(s) first: ${unmet.join(", ")}.` },
        { status: 409 }
      );
    }

    const existing = await prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId: session.sub, courseId: programCourse.courseId } },
    });
    if (existing) {
      return NextResponse.json({ enrollment: existing });
    }

    const enrollment = await prisma.enrollment.create({
      data: { studentId: session.sub, courseId: programCourse.courseId },
    });

    return NextResponse.json({ enrollment }, { status: 201 });
  } catch (error) {
    console.error("PROGRAM COURSE ENROLL ERROR:", error);
    return NextResponse.json({ error: "Failed to enroll in course." }, { status: 500 });
  }
}
