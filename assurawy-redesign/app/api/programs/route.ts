import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// GET /api/programs — public catalog of published programs, mirroring
// how /api/courses (implicitly, via the courses page) stays public.
export async function GET() {
  try {
    const programs = await prisma.program.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { levels: true, enrollments: true } },
        levels: {
          where: { status: "PUBLISHED" },
          orderBy: { order: "asc" },
          select: { id: true, name: true, order: true, _count: { select: { programCourses: true } } },
        },
      },
    });
    return NextResponse.json({ programs });
  } catch (error) {
    console.error("PROGRAMS LIST ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch programs." }, { status: 500 });
  }
}
