import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getSession();
  if (session) {
    await prisma.user.updateMany({
      where: { id: session.sub, sessionVersion: session.sessionVersion ?? 0 },
      data: { sessionVersion: { increment: 1 } },
    }).catch((error) => {
      console.error("Unable to revoke server-side session during logout:", error);
    });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  return res;
}
