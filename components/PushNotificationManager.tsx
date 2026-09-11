"use client";

import { useEffect } from "react";

/** VAPID keys arrive base64url-encoded; PushManager.subscribe needs a Uint8Array. */
function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from(rawData, (char) => char.charCodeAt(0));
}

/**
 * Silently subscribes a logged-in student to Web Push on their first visit
 * after login, using the browser's native permission prompt (no custom UI
 * needed — this fires the standard "assurawy.example wants to send
 * notifications" prompt). Does nothing for logged-out visitors, and does
 * nothing if the student has already dismissed/denied the browser prompt —
 * we never re-prompt someone who said no.
 *
 * Mount once in the root layout, alongside ServiceWorkerRegister.
 */
export default function PushNotificationManager() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    // Respect an explicit prior "block" — only re-prompt if the student has
    // never been asked ("default") or already said yes ("granted").
    if (Notification.permission === "denied") return;

    let cancelled = false;

    async function subscribe() {
      try {
        const meRes = await fetch("/api/auth/me");
        if (!meRes.ok) return; // not logged in — nothing to subscribe
        const me = await meRes.json();
        if (!(me?.user || me?.id || me?.email)) return;

        const keyRes = await fetch("/api/push/vapid-public-key");
        if (!keyRes.ok) return; // push not configured on this deployment
        const { publicKey } = await keyRes.json();

        const registration = await navigator.serviceWorker.ready;
        let subscription = await registration.pushManager.getSubscription();

        if (!subscription) {
          // This triggers the browser's native permission prompt if the
          // student hasn't answered yet.
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey),
          });
        }

        if (cancelled) return;

        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(subscription.toJSON()),
        });
      } catch {
        // Fail soft — a student who declines the permission prompt, or
        // whose browser doesn't support push, should never see an error;
        // they simply won't get push notifications and can still use
        // in-app notifications and email/WhatsApp instead.
      }
    }

    subscribe();
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
