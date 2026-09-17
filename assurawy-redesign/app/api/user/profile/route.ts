import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

// 1. KARBO PROFILE, CERTIFICATES DA QUIZ SCORES (GET)
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      select: {
        id: true,
        name: true,
        email: true,
        bio: true,
        image: true,
        avatarUrl: true,
        settings: true,
        language: true,
        certificates: true,
        quizAttempts: {
          orderBy: { submittedAt: "desc" },
          take: 10,
          select: {
            id: true,
            percentage: true,
            passed: true,
            submittedAt: true,
            quiz: { select: { title: true } },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { quizAttempts, ...rest } = user;
    return NextResponse.json({
      ...rest,
      quizScores: quizAttempts.map((a) => ({
        id: a.id,
        title: a.quiz.title,
        percentage: a.percentage,
        passed: a.passed,
        submittedAt: a.submittedAt,
      })),
    });
  } catch (error) {
    console.error("GET Profile Error:", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}

// 2. SABUNTA PROFILE (PUT)
export async function PUT(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));

    // --- Password change is handled separately and strictly: it requires
    // the current password (bcrypt-verified) before allowing a new one.
    // The DB column is `passwordHash`, not `password` — writing `password`
    // directly used to throw a Prisma validation error on every attempt,
    // silently reported to the user as success by the frontend's generic
    // catch handling. This also closes a real gap: previously there was no
    // current-password check at all, so a hijacked/left-open session could
    // lock the real owner out by changing the password blind.
    if (typeof body.password === "string") {
      if (typeof body.currentPassword !== "string" || !body.currentPassword) {
        return NextResponse.json(
          { error: "Current password is required to set a new password." },
          { status: 400 }
        );
      }
      if (body.password.length < 8) {
        return NextResponse.json(
          { error: "New password must be at least 8 characters." },
          { status: 400 }
        );
      }

      const account = await prisma.user.findUnique({
        where: { id: session.sub },
        select: { passwordHash: true },
      });
      const valid = account && (await verifyPassword(body.currentPassword, account.passwordHash));
      if (!valid) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
      }

      await prisma.user.update({
        where: { id: session.sub },
        data: { passwordHash: await hashPassword(body.password) },
      });

      return NextResponse.json({ ok: true, passwordChanged: true });
    }

    // --- Regular profile / settings fields — only ever write known columns.
    const updateData: Record<string, unknown> = {};
    if (typeof body.name === "string") updateData.name = body.name;
    if (typeof body.bio === "string") updateData.bio = body.bio;
    if (typeof body.avatarUrl === "string") updateData.image = body.avatarUrl;
    else if (typeof body.image === "string") updateData.image = body.image;
    if (body.settings !== undefined) updateData.settings = body.settings;
    if (typeof body.language === "string") updateData.language = body.language;

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "No valid fields to update." }, { status: 400 });
    }

    const updatedUser = await prisma.user.update({
      where: { id: session.sub },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        bio: true,
        image: true,
        avatarUrl: true,
        settings: true,
        language: true,
      },
    });

    return NextResponse.json(updatedUser);
  } catch (error) {
    console.error("PUT Profile Error:", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}
