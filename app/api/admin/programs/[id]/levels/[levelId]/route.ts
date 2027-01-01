import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { unlockNextLevel } from "@/lib/academic";

export const dynamic = "force-dynamic";

const ALLOWED_FIELDS = [
  "name",
  "code",
  "description",
  "durationValue",
  "durationUnit",
  "startDate",
  "endDate",
  "requireAllRequiredCourses",
  "minimumCompletionPercentage",
  "certificatesEnabled",
  "status",
  "order",
] as const;

// PATCH /api/admin/programs/:id/levels/:levelId — edit fields, publish,
// change completion rule, or move up/down (send { order: <swap target> }
// together with the level currently at that order — simplest is the UI
// sending two PATCH calls to swap two adjacent levels' order values).
export async function PATCH(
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
    const data: Record<string, unknown> = {};
    for (const key of ALLOWED_FIELDS) {
      if (key in body) data[key] = body[key];
    }
    if ("durationValue" in data && data.durationValue !== null) data.durationValue = Number(data.durationValue);
    if ("order" in data) data.order = Number(data.order);
    if ("minimumCompletionPercentage" in data) data.minimumCompletionPercentage = Number(data.minimumCompletionPercentage);
    if ("startDate" in data) data.startDate = data.startDate ? new Date(data.startDate as string) : null;
    if ("endDate" in data) data.endDate = data.endDate ? new Date(data.endDate as string) : null;

    const level = await prisma.programLevel.update({
      where: { id: params.levelId },
      data,
    });

    // Backfill: a student can enroll in a program before any of its
    // levels are published (enrollProgram only creates the Level 1
    // progress row if a published level exists at that moment). If so,
    // they're stuck showing everything locked forever unless something
    // retries that step later. Publishing a level is exactly that later
    // moment — for every existing enrollment in this program,
    // unlockNextLevel(studentId, programId, 0) finds whichever published
    // level has the lowest order and creates its progress row, but only
    // if one doesn't already exist — so this is a safe no-op for
    // students who are already past Level 1.
    if (data.status === "PUBLISHED") {
      const enrollments = await prisma.programEnrollment.findMany({
        where: { programId: level.programId },
        select: { studentId: true },
      });
      for (const e of enrollments) {
        await unlockNextLevel(e.studentId, level.programId, 0);
      }
    }

    return NextResponse.json({ level });
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json({ error: "Another level already has that order in this program." }, { status: 409 });
    }
    if (error?.code === "P2025") {
      return NextResponse.json({ error: "Level not found." }, { status: 404 });
    }
    console.error("ADMIN LEVEL UPDATE ERROR:", error);
    return NextResponse.json({ error: "Failed to update level." }, { status: 500 });
  }
}

// DELETE /api/admin/programs/:id/levels/:levelId — blocked if any student
// has progress recorded in this level (matches the DB-level FK guard on
// StudentLevelProgress.programLevelId — see the schema comment there).
export async function DELETE(
  _req: NextRequest,
  props: { params: Promise<{ id: string; levelId: string }> }
) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const progressCount = await prisma.studentLevelProgress.count({ where: { programLevelId: params.levelId } });
    if (progressCount > 0) {
      return NextResponse.json(
        { error: "Students have progress recorded in this level. Archive the program instead." },
        { status: 409 }
      );
    }

    await prisma.programLevel.delete({ where: { id: params.levelId } });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    if (error?.code === "P2025") {
      return NextResponse.json({ error: "Level not found." }, { status: 404 });
    }
    console.error("ADMIN LEVEL DELETE ERROR:", error);
    return NextResponse.json({ error: "Failed to delete level." }, { status: 500 });
  }
}
