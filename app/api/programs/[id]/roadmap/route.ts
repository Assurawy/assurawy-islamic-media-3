import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getProgramRoadmap } from "@/lib/academic";

export const dynamic = "force-dynamic";

// GET /api/programs/:id/roadmap — powers the "My Academic Journey" page.
// Admin can view any program's roadmap (read-only, for support/QA);
// a student can only ever see their own.
export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  try {
    const roadmap = await getProgramRoadmap(session.sub, params.id);
    if (!roadmap) {
      return NextResponse.json({ error: "Program not found." }, { status: 404 });
    }
    if (!roadmap.enrollment && session.role === "STUDENT") {
      return NextResponse.json({ error: "You are not enrolled in this program." }, { status: 403 });
    }
    return NextResponse.json(roadmap);
  } catch (error) {
    console.error("PROGRAM ROADMAP ERROR:", error);
    return NextResponse.json({ error: "Failed to load roadmap." }, { status: 500 });
  }
}
