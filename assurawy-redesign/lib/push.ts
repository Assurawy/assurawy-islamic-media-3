/**
 * Web Push notifications via the standard Push API (VAPID auth) — no
 * Firebase dependency needed. Works on Android Chrome/Firefox/Edge and
 * desktop browsers today; iOS Safari supports it too, but only for a PWA
 * the student has added to their home screen (Settings > Add to Home
 * Screen), which is an Apple platform restriction, not something any push
 * provider can work around.
 *
 * Requires VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT
 * (a "mailto:you@yourdomain.com" contact) in the environment. Generate a
 * keypair once with:
 *
 *   npx web-push generate-vapid-keys
 *
 * All functions here fail soft, matching lib/whatsapp.ts: a push failure
 * should never break enrollment, certificate issuance, or lesson publishing.
 * A 410/404 from the push service means the browser subscription is dead
 * (uninstalled, permissions revoked, storage cleared) — we prune those rows
 * automatically so the subscription table doesn't accumulate dead endpoints.
 */
import webpush from "web-push";
import { prisma } from "@/lib/prisma";

export function isPushConfigured() {
  return Boolean(
    process.env.VAPID_PUBLIC_KEY &&
      process.env.VAPID_PRIVATE_KEY &&
      process.env.VAPID_SUBJECT
  );
}

let configured = false;
function ensureConfigured() {
  if (configured || !isPushConfigured()) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT!,
    process.env.VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );
  configured = true;
}

export type PushPayload = {
  title: string;
  body: string;
  /** Path to open when the notification is clicked, e.g. "/courses/tafsir". */
  link?: string;
  /** Small icon shown in the notification — defaults to the app icon. */
  icon?: string;
  tag?: string;
};

/** Sends to every device the user has subscribed on. Prunes dead subscriptions. */
export async function sendPushToUser(userId: string, payload: PushPayload) {
  if (!isPushConfigured()) {
    console.warn("[push] VAPID not configured — skipping push.", payload.title);
    return;
  }
  ensureConfigured();

  const subs = await prisma.pushSubscription.findMany({ where: { userId } });
  if (subs.length === 0) return;

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    link: payload.link ?? "/dashboard",
    icon: payload.icon ?? "/icons/icon-192.png",
    tag: payload.tag,
  });

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          body
        );
      } catch (err: any) {
        // 404/410 = the browser dropped this subscription permanently.
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
        } else {
          console.error("[push] send failed", sub.endpoint, err?.statusCode ?? err);
        }
      }
    })
  );
}

/** Fan-out helper for announcements (new course, new lesson, etc). */
export async function sendPushToUsers(userIds: string[], payload: PushPayload) {
  if (!isPushConfigured() || userIds.length === 0) return;
  // Sequential batches, not Promise.all across the whole list — a course
  // announcement can target hundreds of students and we don't want to open
  // hundreds of concurrent connections to the push service at once.
  const BATCH = 25;
  for (let i = 0; i < userIds.length; i += BATCH) {
    const batch = userIds.slice(i, i + BATCH);
    await Promise.all(batch.map((id) => sendPushToUser(id, payload)));
  }
}
