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

/**
 * Claims a broadcast with a short lease before fan-out. The conditional
 * update is atomic, so concurrent cron invocations cannot both send it.
 * Notification's partial unique index plus createMany(skipDuplicates)
 * makes a retry safe if a worker crashes after inserting notifications.
 */
export async function dispatchBroadcast(broadcastId: string) {
  const now = new Date();
  const staleLease = new Date(now.getTime() - 10 * 60 * 1000);
  const claim = await prisma.broadcast.updateMany({
    where: {
      id: broadcastId,
      sentAt: null,
      OR: [{ dispatchingAt: null }, { dispatchingAt: { lt: staleLease } }],
    },
    data: { dispatchingAt: now },
  });

  if (claim.count !== 1) {
    return prisma.broadcast.findUnique({ where: { id: broadcastId } });
  }

  try {
    const broadcast = await prisma.broadcast.findUnique({ where: { id: broadcastId } });
    if (!broadcast || broadcast.sentAt) {
      await prisma.broadcast.updateMany({
        where: { id: broadcastId, sentAt: null },
        data: { dispatchingAt: null },
      });
      return broadcast;
    }

    const recipients = await resolveAudience(broadcast.targetType, broadcast.targetId);
    await notifyMany(recipients, "INFO", broadcast.title, broadcast.message, {
      link: broadcast.link ?? undefined,
      broadcastId: broadcast.id,
    });

    return await prisma.broadcast.update({
      where: { id: broadcastId },
      data: {
        sentAt: new Date(),
        recipientCount: recipients.length,
        dispatchingAt: null,
      },
    });
  } catch (error) {
    // Release the lease so the scheduler can retry. Existing notification
    // rows are protected by the unique (broadcastId, userId) index.
    await prisma.broadcast.updateMany({
      where: { id: broadcastId, sentAt: null },
      data: { dispatchingAt: null },
    }).catch(() => {});
    throw error;
  }
}
