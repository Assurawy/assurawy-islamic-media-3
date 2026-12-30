import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]).catch(() => null);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const { feedback } = await req.json().catch(() => ({}));
  if (!feedback || !feedback.trim()) {
    return NextResponse.json({ error: "Feedback text is required." }, { status: 400 });
  }

  const recitation = await prisma.recitation.update({
    where: { id: params.id },
    data: { feedback, reviewedBy: session.sub },
  });

  return NextResponse.json({ recitation });
}
