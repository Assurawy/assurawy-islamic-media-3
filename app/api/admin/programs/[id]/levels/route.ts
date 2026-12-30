import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

// POST /api/admin/programs/:id/levels — append a new level. `order`
// defaults to "one after the current highest" so levels normally don't
// need manual renumbering; pass an explicit order to insert mid-sequence.
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { name, code, description, durationValue, durationUnit, startDate, endDate, order } = body;

    if (!name) {
      return NextResponse.json({ error: "Level name is required." }, { status: 400 });
    }

    let levelOrder = order;
    if (levelOrder == null) {
      const highest = await prisma.programLevel.findFirst({
        where: { programId: params.id },
        orderBy: { order: "desc" },
        select: { order: true },
      });
      levelOrder = (highest?.order ?? 0) + 1;
    }

    const level = await prisma.programLevel.create({
      data: {
        programId: params.id,
        name,
        code: code || null,
        description: description || null,
        durationValue: durationValue ? Number(durationValue) : null,
        durationUnit: durationUnit || null,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        order: Number(levelOrder),
      },
    });

    return NextResponse.json({ level }, { status: 201 });
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json({ error: "A level with that order already exists in this program." }, { status: 409 });
    }
    console.error("ADMIN LEVEL CREATE ERROR:", error);
    return NextResponse.json({ error: "Failed to create level." }, { status: 500 });
  }
}
