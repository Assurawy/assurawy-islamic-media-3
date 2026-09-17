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

  const target = await prisma.user.findUnique({
    where: { id },
    select: { role: true, _count: { select: { coursesTaught: true } } },
  });
  if (!target) {
    return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
  }
  if (target.role !== "TEACHER") {
    return NextResponse.json({ error: "This account is not a teacher." }, { status: 400 });
  }

  // A teacher with courses still assigned to them can't be safely deleted —
  // Course.teacherId is required, so their courses would either block the
  // delete (foreign key error) or need to be silently reassigned/deleted,
  // both of which are decisions an admin should make explicitly rather than
  // this endpoint making for them. Reassign or delete their courses first.
  if (target._count.coursesTaught > 0) {
    return NextResponse.json(
      {
        error: `This teacher still has ${target._count.coursesTaught} course(s) assigned to them. Reassign or delete those courses first, then delete the teacher.`,
      },
      { status: 409 }
    );
  }

  await prisma.$transaction([
    prisma.liveClass.deleteMany({ where: { teacherId: id } }), // cascades LiveAttendance
    prisma.announcement.deleteMany({ where: { authorId: id } }),
    prisma.article.deleteMany({ where: { authorId: id } }),
    prisma.forumComment.deleteMany({ where: { authorId: id } }),
    prisma.forumPost.deleteMany({ where: { authorId: id } }),
    prisma.userBadge.deleteMany({ where: { userId: id } }),
    prisma.notification.deleteMany({ where: { userId: id } }),
    prisma.message.deleteMany({ where: { OR: [{ senderId: id }, { receiverId: id }] } }),
    prisma.activityLog.deleteMany({ where: { userId: id } }),
    prisma.user.delete({ where: { id } }),
  ]);

  return NextResponse.json({ success: true });
}
