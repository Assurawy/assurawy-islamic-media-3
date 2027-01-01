import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { verifyPassword, signSession, SESSION_COOKIE } from "@/lib/auth";
import { checkRateLimit, clientIp, isRateLimited, resetRateLimit } from "@/lib/rate-limit";
export const dynamic = 'force-dynamic';
export async function POST(req: NextRequest) {
  const rate = checkRateLimit(`login:ip:${clientIp(req)}`, { limit: 10, windowMs: 60_000 });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please try again in a minute." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 }
    );
  }

  if (email.length > 254 || password.length > 256) {
    return NextResponse.json({ error: "Email or password is too long." }, { status: 400 });
  }

  // A second, account-scoped limit slows password guessing across changing IPs.
  // The in-memory store is best-effort on serverless; a shared store needs owner approval.
  const accountKey = createHash("sha256").update(email.toLowerCase()).digest("hex");
  const accountRateKey = `login:account:${accountKey}`;
  if (isRateLimited(accountRateKey, 5)) {
    return NextResponse.json(
      { error: "Too many login attempts. Please try again later." },
      { status: 429 }
    );
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    checkRateLimit(accountRateKey, { limit: 5, windowMs: 15 * 60_000 });
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  if (!user.isActive) {
    return NextResponse.json({ error: "This account has been deactivated. Contact an administrator." }, { status: 403 });
  }

  if (user.role !== "ADMIN") {
    const settings = await prisma.siteSettings.findUnique({
      where: { id: "default" },
      select: { maintenanceMode: true },
    });
    if (settings?.maintenanceMode) {
      return NextResponse.json({ error: "The academy is under maintenance. Please try again later." }, { status: 503 });
    }
  }

  resetRateLimit(accountRateKey);

  const token = await signSession({
    sub: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    sessionVersion: user.sessionVersion,
  });

  const res = NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    // Unticked "Remember this device": the cookie ends with the browser session.
    ...(body?.remember === false ? {} : { maxAge: 60 * 60 * 24 * 7 }),
  });
  return res;
}
