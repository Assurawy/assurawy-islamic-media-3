"use client";
import T from "@/components/dashboard/T";

import React, { useEffect, useState } from 'react';
import { Bell, User, Settings, X } from 'lucide-react';
export const dynamic = 'force-dynamic';

type Notification = {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
};

function timeAgo(dateStr: string) {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? "" : "s"} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export default function HeroHeader() {
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  // Real logged-in admin's first name — was previously hard-coded to
  // "Abu Abdullah" regardless of who was actually signed in.
  const [firstName, setFirstName] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const name: string | undefined = data?.user?.name;
        if (name) setFirstName(name.split(" ")[0]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/notifications")
      .then((r) => r.json())
      .then((data) => {
        // API now returns { notifications, unreadCount } instead of a bare
        // array. Handled defensively so this keeps working even if an older
        // cached response shape ever comes back through a proxy/CDN.
        if (Array.isArray(data)) {
          setNotifications(data);
          setUnreadCount(data.filter((n: Notification) => !n.isRead).length);
        } else {
          setNotifications(data?.notifications ?? []);
          setUnreadCount(data?.unreadCount ?? 0);
        }
      })
      .catch(() => {});
  }, []);

  // Ranar yau
  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <header className="relative rounded-xl2 border border-deep/10 bg-white p-6 shadow-card">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">

        {/* Bangaren Hagu */}
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 font-display text-2xl font-semibold text-deep">
            <span>👋</span> <T k="Assalamu Alaikum" />{firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="text-sm font-medium text-ink/60">
            <T k="Welcome back to Assurawy Islamic Media" />
          </p>
          <p className="text-xs font-semibold text-emerald">
            <T k="Today is" /> {today}
          </p>
        </div>

        {/* Bangaren Dama (Buttons) */}
        <div className="relative flex items-center gap-3">

          {/* Notifications Button */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              title="Notifications"
              className="focus-ring relative rounded-xl border border-deep/10 p-2.5 text-deep transition hover:bg-cream"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 animate-pulse rounded-full bg-gold"></span>
              )}
            </button>

            {/* Notifications Dropdown Menu */}
            {showNotifications && (
              <div className="fixed inset-x-4 top-24 z-50 rounded-xl2 border border-deep/10 bg-white p-4 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-3 sm:w-80">
                <div className="mb-3 flex items-center justify-between border-b border-deep/10 pb-3">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-deep">
                    <Bell className="h-4 w-4 text-emerald" /> Notifications
                  </h3>
                  <button
                    onClick={() => setShowNotifications(false)}
                    className="text-ink/40 hover:text-ink/70"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="max-h-80 space-y-3 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-ink/40">No notifications yet.</p>
                  ) : (
                    notifications.map((item) => (
                      <div key={item.id} className="rounded-xl bg-cream/60 p-2.5">
                        <div className="flex items-center justify-between text-xs font-semibold text-deep">
                          <span>{item.title}</span>
                          <span className="ml-2 shrink-0 text-[10px] font-normal text-ink/40">
                            {timeAgo(item.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-ink/60">{item.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Admin Profile Button */}
          <a
            href="/admin/settings"
            className="focus-ring flex items-center gap-2 rounded-xl bg-cream px-3 py-2 text-ink/70 transition hover:bg-cream/70"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald text-xs font-bold text-white">
              <User className="h-4 w-4" />
            </div>
            <span className="hidden text-xs font-semibold sm:inline">Admin Profile</span>
          </a>

          {/* Settings Button */}
          <a
            href="/admin/settings"
            title="Settings"
            className="focus-ring rounded-xl border border-deep/10 p-2.5 text-deep transition hover:bg-cream"
          >
            <Settings className="h-5 w-5" />
          </a>

        </div>

      </div>
    </header>
  );
}