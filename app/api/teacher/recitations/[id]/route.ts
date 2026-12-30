import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const { feedback, audioSecond } = await req.json().catch(() => ({}));
  if (typeof feedback !== "string" || !feedback.trim()) {
    return NextResponse.json({ error: "Feedback text is required." }, { status: 400 });
  }

  const existing = await prisma.recitation.findUnique({ where: { id: params.id }, select: { id: true } });
  if (!existing) return NextResponse.json({ error: "Recitation not found." }, { status: 404 });
  const seconds = audioSecond === undefined || audioSecond === null || audioSecond === "" ? null : Number(audioSecond);
  if (seconds !== null && (!Number.isInteger(seconds) || seconds < 0 || seconds > 7200)) {
    return NextResponse.json({ error: "audioSecond must be between 0 and 7200." }, { status: 400 });
  }
  const [recitation] = await prisma.$transaction([
    prisma.recitation.update({
      where: { id: params.id },
      data: { feedback: feedback.trim(), reviewedBy: session.sub, reviewStatus: "REVIEWED" },
    }),
    prisma.recitationNote.create({
      data: { recitationId: params.id, authorId: session.sub, body: feedback.trim().slice(0, 2000), audioSecond: seconds },
    }),
  ]);
  return NextResponse.json({ recitation });
}
