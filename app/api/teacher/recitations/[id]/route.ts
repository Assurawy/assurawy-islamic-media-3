import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const feedback = typeof body.feedback === "string" ? body.feedback.trim() : "";
  if (!feedback || feedback.length > 2000) {
    return NextResponse.json({ error: "Feedback must contain between 1 and 2000 characters." }, { status: 400 });
  }

  const existing = await prisma.recitation.findUnique({ where: { id: params.id }, select: { id: true } });
  if (!existing) return NextResponse.json({ error: "Recitation not found." }, { status: 404 });
  const seconds = body.audioSecond === undefined || body.audioSecond === null || body.audioSecond === "" ? null : Number(body.audioSecond);
  if (seconds !== null && (!Number.isInteger(seconds) || seconds < 0 || seconds > 7200)) {
    return NextResponse.json({ error: "audioSecond must be between 0 and 7200." }, { status: 400 });
  }
  const decision = body.decision === undefined ? "REVIEWED" : body.decision;
  if (decision !== "REVIEWED" && decision !== "NEEDS_REVISION") {
    return NextResponse.json({ error: "Decision must be REVIEWED or NEEDS_REVISION." }, { status: 400 });
  }
  const [recitation] = await prisma.$transaction([
    prisma.recitation.update({
      where: { id: params.id },
      data: { feedback, reviewedBy: session.sub, reviewStatus: decision },
    }),
    prisma.recitationNote.create({
      data: { recitationId: params.id, authorId: session.sub, body: feedback, audioSecond: seconds },
    }),
  ]);
  return NextResponse.json({ recitation });
}
