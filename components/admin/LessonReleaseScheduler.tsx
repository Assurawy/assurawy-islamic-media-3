"use client";

import { useState } from "react";

export default function LessonReleaseScheduler({ courseId, lessonCount }: { courseId: string; lessonCount: number }) {
  const [startAt, setStartAt] = useState("");
  const [intervalDays, setIntervalDays] = useState("1");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!startAt) { setError("Choose when the first lesson should be released."); return; }
    if (!window.confirm("This will replace the release schedule for every lesson in this course. Continue?")) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      const res = await fetch(`/api/courses/${courseId}/lesson-release-schedule`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startAt: new Date(startAt).toISOString(), intervalDays: Number(intervalDays) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not schedule lesson releases.");
      setMessage(`Schedule saved for ${data.scheduledCount} lessons. They will unlock automatically at their release times.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save schedule.");
    } finally { setBusy(false); }
  }

  return (
    <section className="mt-6 rounded-xl2 border border-gold/35 bg-gold/5 p-4 sm:p-5">
      <p className="text-sm font-semibold text-deep">🗓️ Schedule lesson releases</p>
      <p className="mt-1 text-xs leading-relaxed text-ink/65">Schedule all {lessonCount} lessons in curriculum order. The first opens on the selected date; each following lesson opens after the chosen number of days. No daily admin action or cron job is needed.</p>
      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
        <label className="block text-xs font-medium text-deep">First lesson release
          <input type="datetime-local" required value={startAt} onChange={(e) => setStartAt(e.target.value)} className="focus-ring mt-1 block w-full rounded-lg border border-deep/15 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="block text-xs font-medium text-deep">Days between lessons
          <input type="number" min="0" max="365" step="1" required value={intervalDays} onChange={(e) => setIntervalDays(e.target.value)} className="focus-ring mt-1 block w-full rounded-lg border border-deep/15 bg-white px-3 py-2 text-sm" />
        </label>
        <button type="submit" disabled={busy || lessonCount === 0} className="focus-ring rounded-full bg-deep px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald disabled:opacity-50">{busy ? "Saving…" : "Schedule all lessons"}</button>
      </form>
      {message && <p role="status" className="mt-3 text-xs text-emerald">{message}</p>}
      {error && <p role="alert" className="mt-3 text-xs text-red-600">{error}</p>}
    </section>
  );
}
