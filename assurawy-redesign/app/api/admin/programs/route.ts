import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/admin/programs — list every program with level/enrollment counts
export async function GET() {
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const programs = await prisma.program.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { levels: true, enrollments: true } },
      },
    });
    return NextResponse.json({ programs });
  } catch (error) {
    console.error("ADMIN PROGRAMS LIST ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch programs." }, { status: 500 });
  }
}

// POST /api/admin/programs — create a new (DRAFT) program
export async function POST(req: NextRequest) {
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { name, slug, code, description, shortDescription, durationValue, durationUnit } = body;

    if (!name || !slug) {
      return NextResponse.json({ error: "Name and slug are required." }, { status: 400 });
    }

    const program = await prisma.program.create({
      data: {
        name,
        slug,
        code: code || null,
        description: description || null,
        shortDescription: shortDescription || null,
        durationValue: durationValue ? Number(durationValue) : null,
        durationUnit: durationUnit || null,
      },
    });

    return NextResponse.json({ program }, { status: 201 });
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json({ error: "A program with that slug or code already exists." }, { status: 409 });
    }
    console.error("ADMIN PROGRAM CREATE ERROR:", error);
    return NextResponse.json({ error: "Failed to create program." }, { status: 500 });
  }
}
