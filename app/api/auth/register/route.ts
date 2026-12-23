import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, signSession, SESSION_COOKIE } from "@/lib/auth";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { sendNotificationEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char] ?? char);
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(`register:${clientIp(req)}`, { limit: 5, windowMs: 60_000 });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again in a minute." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";

  if (!name || !email || !password) {
    return NextResponse.json(
      { error: "Name, email and password are required." },
      { status: 400 }
    );
  }
  if (name.length > 120 || email.length > 254 || password.length < 8 || password.length > 256) {
    return NextResponse.json(
      { error: "Please check the name, email and password length." },
      { status: 400 }
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (phone && !/^\+?[1-9]\d{7,14}$/.test(phone)) {
    return NextResponse.json(
      { error: "Phone number should be in international format, e.g. +2348012345678." },
      { status: 400 }
    );
  }

  const settings = await prisma.siteSettings.findUnique({
    where: { id: "default" },
    select: { allowRegistration: true, maintenanceMode: true },
  });
  if (settings?.maintenanceMode) {
    return NextResponse.json({ error: "Registration is temporarily unavailable during maintenance." }, { status: 503 });
  }
  if (settings && !settings.allowRegistration) {
    return NextResponse.json({ error: "New registrations are currently closed." }, { status: 403 });
  }

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  try {
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: { name, email, phone: phone || null, passwordHash, role: "STUDENT" },
      select: { id: true, name: true, email: true, role: true },
    });

    try {
      await sendNotificationEmail({
        to: user.email,
        subject: "Barka da Zuwa Shafin Assurawy Islamic Media!",
        html: `
          <div style="font-family: sans-serif; line-height: 1.6; color: #333;">
            <h2>Barka da zuwa, ${escapeHtml(user.name)}! 👋</h2>
            <p>Mun gode da yin rijista a shafinmu na karatu.</p>
            <p>Yanzu za ka iya shiga ka fara duba darussan da muke da su tare da yin enrollment.</p>
            <br>
            <p>Buri na gari,<br><b>Assurawy Islamic Media Team</b></p>
          </div>
        `,
      });
    } catch (emailError) {
      console.error("Kuskure wajen tura email din rijista:", emailError);
    }

    const token = await signSession({
      sub: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });

    const res = NextResponse.json({ user });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }
    console.error("Registration failed:", error);
    return NextResponse.json({ error: "Registration failed. Please try again." }, { status: 500 });
  }
}
