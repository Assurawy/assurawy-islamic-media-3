"use client";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useState, useCallback } from "react";
import { Send, Clock, Users, X, Loader2 } from "lucide-react";

type Broadcast = {
  id: string;
  title: string;
  message: string;
  link: string | null;
  targetType: string;
  targetId: string | null;
  scheduledAt: string | null;
  sentAt: string | null;
  recipientCount: number;
  createdByName: string;
  createdAt: string;
  delivered: number;
  opened: number;
  engagementRate: number;
};

type Course = { id: string; title: string };
type Student = { id: string; name: string; email: string };

const TARGET_LABELS: Record<string, string> = {
  ALL: "All students",
  COURSE: "Specific course",
  LIVE_CLASS: "Specific live class",
  USER: "Individual student",
};

export default function AdminNotificationsPage() {
  const { lang } = useLanguage();
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");
  const [targetType, setTargetType] = useState("ALL");
  const [targetId, setTargetId] = useState("");
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadBroadcasts = useCallback(() => {
    setLoading(true);
    fetch("/api/admin/broadcasts")
      .then((r) => r.json())
      .then((data) => setBroadcasts(data.broadcasts ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadBroadcasts();
    fetch("/api/admin/courses")
      .then((r) => r.json())
      .then((data) => setCourses(data.courses ?? data ?? []))
      .catch(() => {});
    fetch("/api/admin/students")
      .then((r) => r.json())
      .then((data) => setStudents(data.students ?? data ?? []))
      .catch(() => {});
  }, [loadBroadcasts]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !message.trim()) {
      setError("Title and message are required.");
      return;
    }
    if (targetType !== "ALL" && !targetId) {
      setError("Choose a target for this audience type.");
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/admin/broadcasts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          message,
          link: link || undefined,
          targetType,
          targetId: targetType === "ALL" ? undefined : targetId,
          scheduledAt: scheduleEnabled && scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to send.");
        return;
      }
      setTitle("");
      setMessage("");
      setLink("");
      setTargetType("ALL");
      setTargetId("");
      setScheduleEnabled(false);
      setScheduledAt("");
      loadBroadcasts();
    } finally {
      setSending(false);
    }
  }

  async function cancelBroadcast(id: string) {
    if (!confirm(translateT("Cancel this scheduled broadcast?", lang))) return;
    await fetch(`/api/admin/broadcasts/${id}`, { method: "DELETE" }).catch(() => {});
    loadBroadcasts();
  }

  return (
    <div className="lux-page max-w-3xl">
      <h1 className="mb-1 font-display text-2xl font-bold text-deep"><T k="Notifications" /></h1>
      <p className="mb-6 text-sm text-ink/50"><T k="Send or schedule a notification to students — in-app and push." /></p>

      <form onSubmit={handleSend} className="mb-8 space-y-4 rounded-xl2 border border-deep/10 bg-white p-5 shadow-card">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/50"><T k="Title" /></label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none"
            placeholder={translateT("e.g. New Ramadan course now open", lang)}
            maxLength={120}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/50"><T k="Message" /></label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none"
            placeholder={translateT("What should students see?", lang)}
            maxLength={500}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/50">
            Link (optional)
          </label>
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none"
            placeholder="/courses/..."
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/50">
              <Users className="mr-1 inline h-3.5 w-3.5" /> Audience
            </label>
            <select
              value={targetType}
              onChange={(e) => {
                setTargetType(e.target.value);
                setTargetId("");
              }}
              className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none"
            >
              {Object.entries(TARGET_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  <T k={label} />
                </option>
              ))}
            </select>
          </div>

          {targetType === "COURSE" && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/50"><T k="Course" /></label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none"
              >
                <option value="">{translateT("Select a course...", lang)}</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {targetType === "USER" && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/50"><T k="Student" /></label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none"
              >
                <option value="">{translateT("Select a student...", lang)}</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          {targetType === "LIVE_CLASS" && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/50">
                <T k="Live class ID" />
              </label>
              <input
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none"
                placeholder={translateT("Paste the live class ID", lang)}
              />
            </div>
          )}
        </div>

        <label className="flex items-center gap-2 text-sm text-ink/70">
          <input
            type="checkbox"
            checked={scheduleEnabled}
            onChange={(e) => setScheduleEnabled(e.target.checked)}
            className="h-4 w-4 accent-emerald rounded"
          />
          <Clock className="h-4 w-4" /> <T k="Schedule for later" />
        </label>
        {scheduleEnabled && (
          <input
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
            className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none sm:w-64"
          />
        )}

        {error && <p className="text-sm text-red-600"><T k={error} /></p>}

        <button
          type="submit"
          disabled={sending}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald/90 disabled:opacity-60"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {scheduleEnabled ? <T k="Schedule" /> : <T k="Send now" />}
        </button>
      </form>

      <h2 className="mb-3 font-display text-lg font-bold text-deep"><T k="History" /></h2>
      {loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-emerald" />
        </div>
      ) : broadcasts.length === 0 ? (
        <p className="text-sm text-ink/50"><T k="No broadcasts sent yet." /></p>
      ) : (
        <div className="space-y-2">
          {broadcasts.map((b) => (
            <div key={b.id} className="rounded-xl2 border border-deep/10 bg-white p-4 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-deep">{b.title}</p>
                  <p className="mt-0.5 truncate text-sm text-ink/60">{b.message}</p>
                  <p className="mt-1 text-[11px] text-ink/40">
                    <T k={TARGET_LABELS[b.targetType] ?? b.targetType} /> · {translateT("by", lang)} {b.createdByName} ·{" "}
                    {b.sentAt
                      ? `${translateT("sent", lang)} ${new Date(b.sentAt).toLocaleString(lang)}`
                      : `${translateT("scheduled for", lang)} ${b.scheduledAt ? new Date(b.scheduledAt).toLocaleString(lang) : "?"}`}
                  </p>
                </div>
                {!b.sentAt && (
                  <button
                    onClick={() => cancelBroadcast(b.id)}
                    title={translateT("Cancel", lang)}
                    className="shrink-0 rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              {b.sentAt && (
                <div className="mt-2 flex gap-4 text-xs text-ink/50">
                  <span>
                    <T k="Delivered" /> <strong className="text-deep">{b.delivered}</strong>
                  </span>
                  <span>
                    <T k="Opened" /> <strong className="text-deep">{b.opened}</strong>
                  </span>
                  <span>
                    <T k="Engagement" /> <strong className="text-deep">{b.engagementRate}%</strong>
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
