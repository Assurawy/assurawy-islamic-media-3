import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { enrollStudentInProgram } from "@/lib/academic";

export const dynamic = "force-dynamic";

// POST /api/programs/:id/enroll — enroll the logged-in student into a
// program (creates Level 1 progress automatically). Program enrollment
// itself is free; any paid Course inside the program still goes through
// the existing per-course payment flow (/api/payments/initialize) exactly
// as it does today for standalone courses.
export async function POST(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please log in to enroll." }, { status: 401 });
  }
  if (session.role !== "STUDENT") {
    return NextResponse.json({ error: "Only students can enroll in a program." }, { status: 403 });
  }

  try {
    const { enrollment, created } = await enrollStudentInProgram(session.sub, params.id);
    return NextResponse.json({ enrollment }, { status: created ? 201 : 200 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to enroll." }, { status: 400 });
  }
}
