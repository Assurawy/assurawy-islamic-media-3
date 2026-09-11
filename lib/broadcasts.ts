import { prisma } from "@/lib/prisma";
import { notifyMany } from "@/lib/notifications";

export type BroadcastTargetType = "ALL" | "COURSE" | "LIVE_CLASS" | "USER";

/** Resolves a broadcast's target into a concrete list of recipient user ids. */
export async function resolveAudience(targetType: string, targetId: string | null): Promise<string[]> {
  switch (targetType) {
    case "ALL": {
      const students = await prisma.user.findMany({ where: { role: "STUDENT" }, select: { id: true } });
      return students.map((s) => s.id);
    }
    case "COURSE": {
      if (!targetId) return [];
      const enrollments = await prisma.enrollment.findMany({
        where: { courseId: targetId },
        select: { studentId: true },
      });
      return enrollments.map((e) => e.studentId);
    }
    case "LIVE_CLASS": {
      if (!targetId) return [];
      const liveClass = await prisma.liveClass.findUnique({ where: { id: targetId }, select: { courseId: true } });
      if (!liveClass) return [];
      // Same audience rule used when the class was first announced: course-
      // scoped classes reach that course's students, unscoped classes reach
      // everyone (see app/api/live-classes/route.ts).
      if (liveClass.courseId) return resolveAudience("COURSE", liveClass.courseId);
      return resolveAudience("ALL", null);
    }
    case "USER": {
      return targetId ? [targetId] : [];
    }
    default:
      return [];
  }
}

/** Sends a broadcast now and records sentAt + recipientCount. No-op if already sent. */
export async function dispatchBroadcast(broadcastId: string) {
  const broadcast = await prisma.broadcast.findUnique({ where: { id: broadcastId } });
  if (!broadcast || broadcast.sentAt) return broadcast;

  const recipients = await resolveAudience(broadcast.targetType, broadcast.targetId);

  await notifyMany(recipients, "INFO", broadcast.title, broadcast.message, {
    link: broadcast.link ?? undefined,
    broadcastId: broadcast.id,
  });

  return prisma.broadcast.update({
    where: { id: broadcastId },
    data: { sentAt: new Date(), recipientCount: recipients.length },
  });
}
