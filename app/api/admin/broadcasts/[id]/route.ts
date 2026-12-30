import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
export const dynamic = "force-dynamic";

// DELETE - cancel a scheduled broadcast that hasn't gone out yet. A
// broadcast that already sent (sentAt is set) can't be un-sent, so this
// only removes the pending scheduled record.
export async function DELETE(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const broadcast = await prisma.broadcast.findUnique({ where: { id: params.id } });
  if (!broadcast) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (broadcast.sentAt) {
    return NextResponse.json({ error: "This broadcast already sent and can't be cancelled." }, { status: 409 });
  }

  await prisma.broadcast.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
