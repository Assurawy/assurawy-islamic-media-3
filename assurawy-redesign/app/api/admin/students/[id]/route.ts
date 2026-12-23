import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requireRole(["ADMIN"]).catch(() => null);
  if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (typeof body?.isActive !== "boolean") {
    return NextResponse.json({ error: "isActive must be true or false." }, { status: 400 });
  }

  const student = await prisma.user.findUnique({
    where: { id: params.id },
    select: { id: true, role: true, isActive: true },
  });
  if (!student || student.role !== "STUDENT") {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }

  const updated = await prisma.user.update({
    where: { id: params.id },
    data: {
      isActive: body.isActive,
      sessionVersion: { increment: 1 },
    },
    select: { id: true, isActive: true },
  });
  return NextResponse.json({ student: updated });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requireRole(["ADMIN"]).catch(() => null);
  if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (body?.confirmPermanent !== true) {
    return NextResponse.json({ error: "Explicit permanent-deletion confirmation is required." }, { status: 400 });
  }

  const target = await prisma.user.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      role: true,
      _count: {
        select: {
          activityLogs: true, announcements: true, articles: true,
          assignmentSubmissions: true, certificates: true, coursesTaught: true,
          courseReviews: true, enrollments: true, forumComments: true,
          forumPosts: true, lessonProgress: true, liveAttendances: true,
          liveClasses: true, memorization: true, messagesReceived: true,
          messagesSent: true, notifications: true, payments: true,
          quizAttempts: true, recitations: true, badges: true,
          pushSubscriptions: true, lessonViews: true, reminderLogs: true,
          createdBroadcasts: true, programEnrollments: true,
          levelProgress: true, createdSchedules: true,
        },
      },
    },
  });
  if (!target || target.role !== "STUDENT") {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }

  const linkedRecords = Object.values(target._count).reduce((sum, count) => sum + count, 0);
  if (linkedRecords > 0) {
    return NextResponse.json({
      error: "Permanent deletion is blocked because this student has linked records. Deactivate the account to preserve its history.",
      linkedRecords,
    }, { status: 409 });
  }

  await prisma.user.delete({ where: { id: params.id } });
  return NextResponse.json({ success: true });
}
