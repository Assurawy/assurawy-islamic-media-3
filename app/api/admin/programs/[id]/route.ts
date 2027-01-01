import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/admin/programs/:id — full builder detail: levels, courses in
// order, prerequisites, enrollment count per level.
export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const program = await prisma.program.findUnique({
      where: { id: params.id },
      include: {
        levels: {
          orderBy: { order: "asc" },
          include: {
            programCourses: {
              orderBy: { order: "asc" },
              include: {
                course: { select: { id: true, title: true, slug: true, published: true, priceKobo: true } },
                prerequisites: {
                  include: { prerequisite: { select: { id: true, course: { select: { title: true } } } } },
                },
              },
            },
            _count: { select: { levelProgress: true } },
          },
        },
        _count: { select: { enrollments: true } },
      },
    });

    if (!program) {
      return NextResponse.json({ error: "Program not found." }, { status: 404 });
    }

    return NextResponse.json({ program });
  } catch (error) {
    console.error("ADMIN PROGRAM DETAIL ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch program." }, { status: 500 });
  }
}

// PATCH /api/admin/programs/:id — edit fields, publish/archive
export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const allowed = [
      "name",
      "slug",
      "code",
      "description",
      "shortDescription",
      "durationValue",
      "durationUnit",
      "status",
      "thumbnailUrl",
      "coverImageUrl",
      "completionRequirements",
    ] as const;

    const data: Record<string, unknown> = {};
    for (const key of allowed) {
      if (key in body) data[key] = body[key];
    }
    if ("durationValue" in data && data.durationValue !== null) {
      data.durationValue = Number(data.durationValue);
    }

    const program = await prisma.program.update({ where: { id: params.id }, data });
    return NextResponse.json({ program });
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json({ error: "A program with that slug or code already exists." }, { status: 409 });
    }
    if (error?.code === "P2025") {
      return NextResponse.json({ error: "Program not found." }, { status: 404 });
    }
    console.error("ADMIN PROGRAM UPDATE ERROR:", error);
    return NextResponse.json({ error: "Failed to update program." }, { status: 500 });
  }
}

// DELETE /api/admin/programs/:id — explicit force delete, including enrolled
// students' program/level progress. Their separate course enrollments remain.
export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) return NextResponse.json({ error: "Not authorized." }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (body?.confirmPermanent !== true || body?.typedConfirmation !== "DELETE") {
    return NextResponse.json({ error: "Type DELETE to confirm permanent program removal." }, { status: 400 });
  }

  try {
    const deleted = await prisma.$transaction(async (tx) => {
      const program = await tx.program.findUnique({
        where: { id: params.id },
        select: { id: true, levels: { select: { id: true } } },
      });
      if (!program) return false;

      const levelIds = program.levels.map((level) => level.id);
      if (levelIds.length) {
        await tx.studentLevelProgress.deleteMany({ where: { programLevelId: { in: levelIds } } });
      }
      await tx.programEnrollment.deleteMany({ where: { programId: params.id } });
      await tx.schedule.updateMany({ where: { programId: params.id }, data: { programId: null } });
      if (levelIds.length) {
        await tx.schedule.updateMany({ where: { programLevelId: { in: levelIds } }, data: { programLevelId: null } });
        await tx.certificate.updateMany({
          where: { programLevelId: { in: levelIds } },
          data: { programLevelId: null },
        });
      }
      await tx.certificate.updateMany({ where: { programId: params.id }, data: { programId: null } });
      await tx.program.delete({ where: { id: params.id } });
      return true;
    });

    if (!deleted) return NextResponse.json({ error: "Program not found." }, { status: 404 });
    return NextResponse.json({ ok: true, permanent: true });
  } catch (error) {
    console.error("FORCE DELETE PROGRAM ERROR:", error);
    return NextResponse.json({ error: "Could not safely remove this program. No partial changes were saved." }, { status: 500 });
  }
}
