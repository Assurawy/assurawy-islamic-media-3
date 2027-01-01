import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(`password-reset-complete:${clientIp(req)}`, { limit: 8, windowMs: 15 * 60_000 });
  if (!rate.allowed) return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429 });

  const body = await req.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!/^[a-f0-9]{64}$/i.test(token) || password.length < 8 || password.length > 256) {
    return NextResponse.json({ error: "A valid reset link and a password of at least 8 characters are required." }, { status: 400 });
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const passwordHash = await hashPassword(password);
  try {
    await prisma.$transaction(async (tx) => {
      const reset = await tx.passwordResetToken.findFirst({
        where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
        select: { id: true, userId: true, user: { select: { isActive: true } } },
      });
      if (!reset || !reset.user.isActive) throw new Error("INVALID_RESET_TOKEN");

      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: reset.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (claimed.count !== 1) throw new Error("INVALID_RESET_TOKEN");

      await tx.user.update({
        where: { id: reset.userId },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      });
      await tx.passwordResetToken.updateMany({
        where: { userId: reset.userId, usedAt: null },
        data: { usedAt: new Date() },
      });
    });
    return NextResponse.json({ message: "Your password has been reset. Please sign in again." });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_RESET_TOKEN") {
      return NextResponse.json({ error: "This reset link is invalid, expired, or already used." }, { status: 400 });
    }
    console.error("Password reset failed:", error);
    return NextResponse.json({ error: "Unable to reset password right now. Please try again." }, { status: 500 });
  }
}
