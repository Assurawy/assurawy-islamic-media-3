import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const admin = await requireRole(["ADMIN"]).catch(() => null);
  if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (body?.confirmPermanent !== true || body?.typedConfirmation !== "DELETE") {
    return NextResponse.json({ error: "Type DELETE to confirm permanent removal." }, { status: 400 });
  }

  const target = await prisma.user.findUnique({
    where: { id: params.id },
    select: { id: true, role: true },
  });
  if (!target || target.role !== "TEACHER") {
    return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Keep the academy's courses and scheduled teaching intact by moving
      // ownership to the administrator performing this deletion.
      await tx.course.updateMany({ where: { teacherId: params.id }, data: { teacherId: admin.sub } });
      await tx.liveClass.updateMany({ where: { teacherId: params.id }, data: { teacherId: admin.sub } });
      await tx.announcement.updateMany({ where: { authorId: params.id }, data: { authorId: admin.sub } });
      await tx.article.updateMany({ where: { authorId: params.id }, data: { authorId: admin.sub } });
      await tx.broadcast.updateMany({ where: { createdById: params.id }, data: { createdById: admin.sub } });
      await tx.schedule.updateMany({ where: { createdById: params.id }, data: { createdById: admin.sub } });

      const posts = await tx.forumPost.findMany({ where: { authorId: params.id }, select: { id: true } });
      const postIds = posts.map((post) => post.id);
      if (postIds.length) {
        await tx.forumComment.deleteMany({ where: { postId: { in: postIds } } });
      }
      await tx.forumComment.deleteMany({ where: { authorId: params.id } });
      await tx.forumPost.deleteMany({ where: { authorId: params.id } });
      await tx.message.deleteMany({ where: { OR: [{ senderId: params.id }, { receiverId: params.id }] } });
      await tx.activityLog.updateMany({ where: { userId: params.id }, data: { userId: null } });
      await tx.passwordResetToken.deleteMany({ where: { userId: params.id } });
      await tx.notificationPreference.deleteMany({ where: { userId: params.id } });
      await tx.pushSubscription.deleteMany({ where: { userId: params.id } });
      await tx.notification.deleteMany({ where: { userId: params.id } });
      await tx.liveAttendance.deleteMany({ where: { studentId: params.id } });
      await tx.quizAttempt.deleteMany({ where: { studentId: params.id } });
      await tx.assignmentSubmission.deleteMany({ where: { studentId: params.id } });
      await tx.lessonProgress.deleteMany({ where: { studentId: params.id } });
      await tx.lessonView.deleteMany({ where: { userId: params.id } });
      await tx.certificate.deleteMany({ where: { studentId: params.id } });
      await tx.memorizationEntry.deleteMany({ where: { studentId: params.id } });
      await tx.recitation.deleteMany({ where: { studentId: params.id } });
      await tx.courseReview.deleteMany({ where: { studentId: params.id } });
      await tx.payment.deleteMany({ where: { studentId: params.id } });
      await tx.enrollment.deleteMany({ where: { studentId: params.id } });
      await tx.userBadge.deleteMany({ where: { userId: params.id } });
      await tx.reminderLog.deleteMany({ where: { userId: params.id } });
      await tx.programEnrollment.deleteMany({ where: { studentId: params.id } });
      await tx.studentLevelProgress.deleteMany({ where: { studentId: params.id } });
      await tx.user.delete({ where: { id: params.id } });
    });

    return NextResponse.json({ success: true, permanent: true, coursesPreserved: true });
  } catch (error) {
    console.error("FORCE DELETE TEACHER ERROR:", error);
    return NextResponse.json({ error: "Could not safely remove this teacher. No partial changes were saved." }, { status: 500 });
  }
}
