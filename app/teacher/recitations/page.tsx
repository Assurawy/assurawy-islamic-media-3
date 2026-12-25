"use client";

import { useEffect, useState } from "react";
export const dynamic = "force-dynamic";

type Recitation = {
  id: string;
  audioUrl: string;
  surah: string;
  ayahRange: string;
  feedback: string | null;
  submittedAt: string;
  student: { id: string; name: string; email: string };
};

export default function TeacherRecitationsPage() {
  const [recitations, setRecitations] = useState<Recitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"pending" | "reviewed" | "all">("pending");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/teacher/recitations");
    const data = await res.json().catch(() => ({}));
    setRecitations(data.recitations ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function submitFeedback(id: string) {
    const feedback = (drafts[id] || "").trim();
    if (!feedback) return;
    setSavingId(id);
    await fetch(`/api/teacher/recitations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feedback }),
    });
    setSavingId(null);
    load();
  }

  const filtered = recitations.filter((r) => {
    if (filter === "pending") return !r.feedback;
    if (filter === "reviewed") return !!r.feedback;
    return true;
  });

  return (
    <div className="lux-page max-w-4xl">
      <p className="text-xs font-semibold uppercase tracking-wide text-gold">Qur'an Academy</p>
      <h1 className="mt-1 font-display text-3xl font-semibold text-deep">Recitation Review</h1>

      <div className="mt-5 flex gap-2">
        {(["pending", "reviewed", "all"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`focus-ring rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${
              filter === f ? "bg-emerald text-white" : "border border-deep/15 text-deep hover:border-emerald"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {loading ? (
          <p className="text-sm text-ink/50">Loading…</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-ink/50">Nothing here.</p>
        ) : (
          filtered.map((r) => (
            <div key={r.id} className="rounded-xl2 border border-deep/10 bg-white p-5 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-deep">
                    {r.surah} · {r.ayahRange}
                  </p>
                  <p className="text-xs text-ink/50">
                    {r.student.name} ({r.student.email}) ·{" "}
                    {new Date(r.submittedAt).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    r.feedback ? "bg-emerald/10 text-emerald" : "bg-gold/10 text-gold"
                  }`}
                >
                  {r.feedback ? "Reviewed" : "Pending review"}
                </span>
              </div>

              <audio src={r.audioUrl} controls className="mt-3 w-full" preload="metadata" />

              {r.feedback ? (
                <p className="mt-3 rounded-lg bg-emerald/5 px-3 py-2 text-sm text-ink/80">
                  <span className="font-semibold text-emerald">Your feedback: </span>
                  {r.feedback}
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  <textarea
                    value={drafts[r.id] ?? ""}
                    onChange={(e) => setDrafts({ ...drafts, [r.id]: e.target.value })}
                    placeholder="Write tajweed feedback…"
                    rows={2}
                    className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2 text-sm"
                  />
                  <button
                    onClick={() => submitFeedback(r.id)}
                    disabled={savingId === r.id || !(drafts[r.id] || "").trim()}
                    className="focus-ring rounded-full bg-emerald px-5 py-2 text-xs font-semibold text-white hover:bg-deep disabled:opacity-60"
                  >
                    {savingId === r.id ? "Saving…" : "Submit Feedback"}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
