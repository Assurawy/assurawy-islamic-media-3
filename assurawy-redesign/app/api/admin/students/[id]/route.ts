import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await requireRole(["ADMIN"]).catch(() => null);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const { id } = params;
  const target = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      role: true,
      _count: {
        select: {
          activityLogs: true,
          announcements: true,
          articles: true,
          assignmentSubmissions: true,
          certificates: true,
          coursesTaught: true,
          courseReviews: true,
          enrollments: true,
          forumComments: true,
          forumPosts: true,
          lessonProgress: true,
          liveAttendances: true,
          liveClasses: true,
          memorization: true,
          messagesReceived: true,
          messagesSent: true,
          notifications: true,
          payments: true,
          quizAttempts: true,
          recitations: true,
          badges: true,
          pushSubscriptions: true,
          lessonViews: true,
          reminderLogs: true,
          createdBroadcasts: true,
          programEnrollments: true,
          levelProgress: true,
          createdSchedules: true,
        },
      },
    },
  });

  if (!target) {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }
  if (target.role !== "STUDENT") {
    return NextResponse.json({ error: "This account is not a student." }, { status: 400 });
  }

  const retainedRecords = Object.values(target._count).reduce((sum, count) => sum + count, 0);
  if (retainedRecords > 0) {
    return NextResponse.json({
      error: "This student has learning, payment, communication or activity history. Permanent deletion is blocked to protect those records. Use an account deactivation feature instead; it is not yet available.",
      retainedRecords,
    }, { status: 409 });
  }

  // Only an account with no linked records can be removed. Historical records
  // are never deleted as a side effect of removing a student account.
  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
