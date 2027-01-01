import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

// POST /api/admin/programs/:id/levels/:levelId/courses — assign an
// existing standalone Course into this level. This never touches the
// Course row itself (spec: existing courses must keep working whether or
// not they're assigned into a program) — it only creates the join.
export async function POST(
  req: NextRequest,
  props: { params: Promise<{ id: string; levelId: string }> }
) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { courseId, required = true, order } = body;

    if (!courseId) {
      return NextResponse.json({ error: "courseId is required." }, { status: 400 });
    }

    const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true } });
    if (!course) {
      return NextResponse.json({ error: "Course not found." }, { status: 404 });
    }

    let courseOrder = order;
    if (courseOrder == null) {
      const highest = await prisma.programCourse.findFirst({
        where: { programLevelId: params.levelId },
        orderBy: { order: "desc" },
        select: { order: true },
      });
      courseOrder = (highest?.order ?? -1) + 1;
    }

    const programCourse = await prisma.programCourse.create({
      data: {
        programLevelId: params.levelId,
        courseId,
        required: Boolean(required),
        order: Number(courseOrder),
      },
      include: { course: { select: { id: true, title: true, slug: true } } },
    });

    return NextResponse.json({ programCourse }, { status: 201 });
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json({ error: "This course is already assigned to this level." }, { status: 409 });
    }
    console.error("ADMIN PROGRAM COURSE ASSIGN ERROR:", error);
    return NextResponse.json({ error: "Failed to assign course." }, { status: 500 });
  }
}
