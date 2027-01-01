import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const admin = await requireRole(["ADMIN"]).catch(() => null);
  if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const body = await request.json().catch(() => null);
  if (body?.confirm !== true || body?.typedConfirmation !== "REVOKE") {
    return NextResponse.json({ error: "Type REVOKE to confirm this security action." }, { status: 400 });
  }

  const result = await prisma.user.updateMany({
    where: { id: { not: admin.sub } },
    data: { sessionVersion: { increment: 1 } },
  });

  return NextResponse.json({ success: true, revokedCount: result.count });
}
