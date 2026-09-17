import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await requireRole(["ADMIN"]).catch(() => null);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const { id } = params;

  const target = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  if (!target) {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }
  if (target.role !== "STUDENT") {
    return NextResponse.json({ error: "This account is not a student." }, { status: 400 });
  }

  // A plain user.delete() would fail with a foreign key error — students
  // have enrollments, quiz attempts, certificates, etc. Clean those up first.
  await prisma.$transaction([
    prisma.liveAttendance.deleteMany({ where: { studentId: id } }),
    prisma.quizAttempt.deleteMany({ where: { studentId: id } }),
    prisma.assignmentSubmission.deleteMany({ where: { studentId: id } }),
    prisma.lessonProgress.deleteMany({ where: { studentId: id } }),
    prisma.certificate.deleteMany({ where: { studentId: id } }),
    prisma.memorizationEntry.deleteMany({ where: { studentId: id } }),
    prisma.recitation.deleteMany({ where: { studentId: id } }),
    prisma.courseReview.deleteMany({ where: { studentId: id } }),
    prisma.forumComment.deleteMany({ where: { authorId: id } }),
    prisma.forumPost.deleteMany({ where: { authorId: id } }),
    prisma.payment.deleteMany({ where: { studentId: id } }),
    prisma.enrollment.deleteMany({ where: { studentId: id } }),
    prisma.userBadge.deleteMany({ where: { userId: id } }),
    prisma.notification.deleteMany({ where: { userId: id } }),
    prisma.message.deleteMany({ where: { OR: [{ senderId: id }, { receiverId: id }] } }),
    prisma.activityLog.deleteMany({ where: { userId: id } }),
    prisma.user.delete({ where: { id } }),
  ]);

  return NextResponse.json({ success: true });
}
