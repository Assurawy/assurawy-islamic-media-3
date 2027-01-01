import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/programs/:id — program overview page data (spec #25):
// name, description, duration, levels, courses, completion requirements,
// and — if the visitor is a logged-in student — their own enrollment
// status so the page can show "Enroll" vs "Continue your journey".
export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const program = await prisma.program.findUnique({
      where: { id: params.id },
      include: {
        levels: {
          where: { status: "PUBLISHED" },
          orderBy: { order: "asc" },
          include: {
            programCourses: {
              orderBy: { order: "asc" },
              include: { course: { select: { id: true, title: true, slug: true, thumbnailUrl: true, priceKobo: true } } },
            },
          },
        },
      },
    });

    if (!program || program.status !== "PUBLISHED") {
      return NextResponse.json({ error: "Program not found." }, { status: 404 });
    }

    const session = await getSession();
    let myEnrollment = null;
    if (session) {
      myEnrollment = await prisma.programEnrollment.findUnique({
        where: { studentId_programId: { studentId: session.sub, programId: params.id } },
      });
    }

    return NextResponse.json({ program, myEnrollment });
  } catch (error) {
    console.error("PROGRAM DETAIL ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch program." }, { status: 500 });
  }
}
