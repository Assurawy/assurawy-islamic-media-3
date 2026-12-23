import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/email";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
const GENERIC = "If an active account matches that email, password-reset instructions will be sent.";

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(`password-reset:${clientIp(req)}`, { limit: 5, windowMs: 15 * 60_000 });
  if (!rate.allowed) return NextResponse.json({ message: GENERIC }, { status: 200 });

  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ message: GENERIC }, { status: 200 });
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, isActive: true },
  });
  if (!user || !user.isActive) return NextResponse.json({ message: GENERIC });

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 30 * 60_000) },
  });

  try {
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
    const resetUrl = new URL("/reset-password", baseUrl);
    resetUrl.searchParams.set("token", rawToken);
    await sendPasswordResetEmail(user.email, resetUrl.toString());
  } catch (error) {
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id, tokenHash } });
    console.error("Password reset email delivery failed:", error);
  }

  return NextResponse.json({ message: GENERIC });
}
