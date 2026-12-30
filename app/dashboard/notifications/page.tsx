"use client";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck, Trash2, Loader2 } from "lucide-react";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
};

const CATEGORY_FILTERS: Array<{ value: string | null; label: string }> = [
  { value: null, label: "All" },
  { value: "LESSON", label: "Lessons" },
  { value: "QUIZ", label: "Quizzes" },
  { value: "COURSE", label: "Courses" },
  { value: "LIVE_CLASS", label: "Live classes" },
  { value: "ACHIEVEMENT", label: "Achievements" },
];

const CATEGORY_ICON: Record<string, string> = {
  LESSON: "📚",
  QUIZ: "📝",
  COURSE: "🌟",
  LIVE_CLASS: "🔴",
  ASSIGNMENT: "📌",
  ACHIEVEMENT: "🏆",
  PAYMENT: "💳",
  INFO: "🔔",
};

export default function NotificationCenterPage() {
  const { lang } = useLanguage();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [category, setCategory] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ take: "50" });
    if (unreadOnly) params.set("unreadOnly", "true");
    if (category) params.set("category", category);

    fetch(`/api/notifications?${params}`)
      .then((r) => r.json())
      .then((data) => {
        setNotifications(data.notifications ?? []);
        setUnreadCount(data.unreadCount ?? 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [unreadOnly, category]);

  useEffect(() => {
    load();
  }, [load]);

  async function markRead(id: string) {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    await fetch(`/api/notifications/${id}`, { method: "PATCH" }).catch(() => {});
  }

  async function remove(id: string) {
    const wasUnread = notifications.find((n) => n.id === id)?.isRead === false;
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
    await fetch(`/api/notifications/${id}`, { method: "DELETE" }).catch(() => {});
  }

  async function markAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await fetch("/api/notifications", { method: "PATCH" }).catch(() => {});
  }

  return (
    <div className="lux-page mx-auto max-w-2xl">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-6 w-6 text-emerald" />
          <h1 className="font-display text-2xl font-bold text-deep"><T k="Notifications" /></h1>
          {unreadCount > 0 && (
            <span className="rounded-full bg-gold/20 px-2 py-0.5 text-xs font-semibold text-gold">
              {unreadCount} unread
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="flex items-center gap-1.5 rounded-lg border border-emerald/20 px-3 py-1.5 text-xs font-semibold text-emerald hover:bg-emerald/5"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        )}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {CATEGORY_FILTERS.map((f) => (
          <button
            key={f.label}
            onClick={() => setCategory(f.value)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              category === f.value ? "bg-emerald text-white" : "bg-white text-ink/60 border border-deep/10"
            }`}
          >
            {f.label}
          </button>
        ))}
        <button
          onClick={() => setUnreadOnly((v) => !v)}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            unreadOnly ? "bg-gold text-white" : "bg-white text-ink/60 border border-deep/10"
          }`}
        >
          Unread only
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-emerald" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="rounded-xl2 border border-deep/10 bg-white py-16 text-center shadow-card">
          <Bell className="mx-auto mb-3 h-10 w-10 text-deep/20" />
          <p className="text-sm text-ink/50">No notifications here yet.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {notifications.map((n) => {
            const content = (
              <div
                className={`flex items-start gap-3 rounded-xl2 border p-4 shadow-card transition ${
                  n.isRead ? "border-deep/10 bg-white" : "border-emerald/30 bg-emerald/5"
                }`}
              >
                <span className="text-xl leading-none">{CATEGORY_ICON[n.type] ?? "🔔"}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-deep">{n.title}</p>
                  <p className="mt-0.5 text-sm text-ink/60">{n.message}</p>
                  <p className="mt-1 text-[11px] text-ink/35">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  {!n.isRead && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        markRead(n.id);
                      }}
                      title={translateT("Mark as read", lang)}
                      className="rounded-lg p-1.5 text-emerald hover:bg-emerald/10"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      remove(n.id);
                    }}
                    title={translateT("Delete", lang)}
                    className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );

            return (
              <li key={n.id}>
                {n.link ? (
                  <Link href={n.link} onClick={() => !n.isRead && markRead(n.id)}>
                    {content}
                  </Link>
                ) : (
                  content
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
