/**
 * Single entry point for creating a notification. Every future feature
 * (new lesson published, quiz reminder, live class starting, certificate
 * issued, etc.) should call `notify()` rather than writing to the
 * Notification table directly — that's what keeps the in-app bell, push,
 * and per-category preferences all in sync from one call site.
 */
import { prisma } from "@/lib/prisma";
import { sendPushToUser, sendPushToUsers, type PushPayload } from "@/lib/push";

export type NotificationCategory =
  | "LESSON"
  | "QUIZ"
  | "COURSE"
  | "LIVE_CLASS"
  | "ASSIGNMENT"
  | "ACHIEVEMENT"
  | "PAYMENT"
  | "INFO";

// Maps a category to the NotificationPreference column that gates it.
// "INFO" and "PAYMENT" have no opt-out — account/payment notices always send.
const CATEGORY_PREFERENCE_FIELD: Partial<Record<NotificationCategory, string>> = {
  LESSON: "lessonReminders",
  QUIZ: "quizReminders",
  COURSE: "courseAnnouncements",
  LIVE_CLASS: "liveClassReminders",
  ASSIGNMENT: "assignmentReminders",
  ACHIEVEMENT: "achievementAlerts",
};

async function getPreference(userId: string) {
  // Lazily created with defaults — no backfill migration needed for
  // existing users, and a user who never visited settings still gets
  // sensible defaults (everything on).
  return prisma.notificationPreference.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
}

function isWithinQuietHours(pref: { quietHoursStart: number | null; quietHoursEnd: number | null }) {
  if (pref.quietHoursStart == null || pref.quietHoursEnd == null) return false;
  const hour = new Date().getUTCHours(); // see note in schema — simple UTC-hour window
  const { quietHoursStart: start, quietHoursEnd: end } = pref;
  return start <= end ? hour >= start && hour < end : hour >= start || hour < end;
}

export async function notify(
  userId: string,
  category: NotificationCategory,
  title: string,
  message: string,
  opts?: { link?: string }
) {
  // The in-app notification (bell/notification center) always gets written —
  // preferences only gate the push channel, so disabling push never hides
  // something from a student who's actively looking at their dashboard.
  const created = await prisma.notification.create({
    data: { userId, title, message, type: category, link: opts?.link },
  });

  const pref = await getPreference(userId);
  const prefField = CATEGORY_PREFERENCE_FIELD[category];
  const categoryAllowed = prefField ? (pref as any)[prefField] !== false : true;

  if (pref.pushEnabled && categoryAllowed && !isWithinQuietHours(pref)) {
    const payload: PushPayload = { title, body: message, link: opts?.link, tag: category };
    await sendPushToUser(userId, payload).catch(() => {});
  }

  return created;
}

/** Fan-out version for announcements to many students at once (new course, new lesson). */
export async function notifyMany(
  userIds: string[],
  category: NotificationCategory,
  title: string,
  message: string,
  opts?: { link?: string; broadcastId?: string }
) {
  if (userIds.length === 0) return;

  // Broadcast retries may occur after notification rows were committed but
  // before sentAt was recorded. Filter existing recipients first so retrying
  // does not create duplicate in-app notices or send duplicate push alerts.
  let recipientsToNotify = userIds;
  if (opts?.broadcastId) {
    const existing = await prisma.notification.findMany({
      where: { broadcastId: opts.broadcastId, userId: { in: userIds } },
      select: { userId: true },
    });
    const alreadyNotified = new Set(existing.map((item) => item.userId));
    recipientsToNotify = userIds.filter((id) => !alreadyNotified.has(id));
  }
  if (recipientsToNotify.length === 0) return;

  await prisma.notification.createMany({
    skipDuplicates: Boolean(opts?.broadcastId),
    data: recipientsToNotify.map((userId) => ({
      userId,
      title,
      message,
      type: category,
      link: opts?.link,
      broadcastId: opts?.broadcastId,
    })),
  });

  // Filter to users who actually want push for this category before fanning
  // out — cheaper than calling sendPushToUser per-user and letting it no-op.
  const prefs = await prisma.notificationPreference.findMany({
    where: { userId: { in: recipientsToNotify } },
  });
  const prefField = CATEGORY_PREFERENCE_FIELD[category];
  const prefByUser = new Map(prefs.map((p) => [p.userId, p]));

  const eligible = recipientsToNotify.filter((id) => {
    const pref = prefByUser.get(id);
    if (!pref) return true; // no row yet = defaults = allowed
    const categoryAllowed = prefField ? (pref as any)[prefField] !== false : true;
    return pref.pushEnabled && categoryAllowed && !isWithinQuietHours(pref);
  });

  await sendPushToUsers(eligible, { title, body: message, link: opts?.link, tag: category }).catch(() => {});
}
