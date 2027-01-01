import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

type Params = { id: string; levelId: string; programCourseId: string };

// PATCH — update required/order, and/or replace the prerequisite list.
// Body: { required?, order?, prerequisiteProgramCourseIds?: string[] }
// Sending prerequisiteProgramCourseIds replaces the full set (same
// replace-all pattern the lesson content editor uses) — easiest for a
// checkbox-list UI to reason about rather than diffing add/remove.
export async function PATCH(req: NextRequest, props: { params: Promise<Params> }) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if ("required" in body) data.required = Boolean(body.required);
    if ("order" in body) data.order = Number(body.order);

    if (Object.keys(data).length > 0) {
      await prisma.programCourse.update({ where: { id: params.programCourseId }, data });
    }

    if (Array.isArray(body.prerequisiteProgramCourseIds)) {
      const ids: string[] = body.prerequisiteProgramCourseIds.filter(
        (pid: string) => pid && pid !== params.programCourseId
      );
      await prisma.$transaction([
        prisma.programCoursePrerequisite.deleteMany({ where: { programCourseId: params.programCourseId } }),
        ...(ids.length
          ? [
              prisma.programCoursePrerequisite.createMany({
                data: ids.map((prerequisiteId) => ({ programCourseId: params.programCourseId, prerequisiteId })),
                skipDuplicates: true,
              }),
            ]
          : []),
      ]);
    }

    const programCourse = await prisma.programCourse.findUnique({
      where: { id: params.programCourseId },
      include: {
        course: { select: { id: true, title: true } },
        prerequisites: { include: { prerequisite: { include: { course: { select: { title: true } } } } } },
      },
    });

    return NextResponse.json({ programCourse });
  } catch (error: any) {
    if (error?.code === "P2025") {
      return NextResponse.json({ error: "Course assignment not found." }, { status: 404 });
    }
    console.error("ADMIN PROGRAM COURSE UPDATE ERROR:", error);
    return NextResponse.json({ error: "Failed to update course assignment." }, { status: 500 });
  }
}

// DELETE — remove a course from this level. Never deletes the underlying
// Course itself.
export async function DELETE(_req: NextRequest, props: { params: Promise<Params> }) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    await prisma.programCourse.delete({ where: { id: params.programCourseId } });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    if (error?.code === "P2025") {
      return NextResponse.json({ error: "Course assignment not found." }, { status: 404 });
    }
    console.error("ADMIN PROGRAM COURSE REMOVE ERROR:", error);
    return NextResponse.json({ error: "Failed to remove course from level." }, { status: 500 });
  }
}
