"use client";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useState } from "react";
export const dynamic = "force-dynamic";

type Recitation = {
  id: string;
  audioUrl: string;
  surah: string;
  ayahRange: string;
  feedback: string | null;
  riwayah: string;
  reviewStatus: string;
  notes: { id: string; body: string; audioSecond: number | null; createdAt: string; author?: { name: string } }[];
  submittedAt: string;
  student: { id: string; name: string; email: string };
};

export default function TeacherRecitationsPage() {
  const { lang } = useLanguage();
  const [recitations, setRecitations] = useState<Recitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"pending" | "reviewed" | "all">("pending");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [audioSecond, setAudioSecond] = useState<Record<string, string>>({});
  const [decisions, setDecisions] = useState<Record<string, "REVIEWED" | "NEEDS_REVISION">>({});
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/teacher/recitations");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load recitations.");
      setRecitations(Array.isArray(data.recitations) ? data.recitations : []);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load recitations.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function submitFeedback(id: string) {
    const feedback = (drafts[id] || "").trim();
    if (!feedback) return;
    setSavingId(id);
    setError("");
    try {
      const rawSecond = audioSecond[id]?.trim();
      const response = await fetch(`/api/teacher/recitations/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback, audioSecond: rawSecond ? Number(rawSecond) : null, decision: decisions[id] || "REVIEWED" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save feedback.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save feedback.");
    } finally { setSavingId(null); }
  }

  const filtered = recitations.filter((r) => {
    if (filter === "pending") return !r.reviewStatus || r.reviewStatus === "PENDING";
    if (filter === "reviewed") return r.reviewStatus === "REVIEWED" || r.reviewStatus === "NEEDS_REVISION";
    return true;
  });

  return (
    <div className="lux-page max-w-4xl">
      <p className="text-xs font-semibold uppercase tracking-wide text-gold">Qur'an Academy</p>
      <h1 className="mt-1 font-display text-3xl font-semibold text-deep"><T k="Recitation Review" /></h1>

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

      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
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
                    r.reviewStatus === "REVIEWED" ? "bg-emerald/10 text-emerald" : r.reviewStatus === "NEEDS_REVISION" ? "bg-amber-100 text-amber-800" : "bg-gold/10 text-gold"
                  }`}
                >
                  {r.reviewStatus === "NEEDS_REVISION" ? "Needs revision" : r.reviewStatus === "REVIEWED" ? "Reviewed" : "Pending review"}
                </span>
              </div>

              <p className="mt-1 text-xs text-ink/50">Riwayah: {r.riwayah || "Hafs an Asim"}</p>
              <audio src={r.audioUrl} controls className="mt-3 w-full" preload="metadata" />

              {r.notes?.length > 0 && <div className="mt-3 space-y-2">{r.notes.map((note) => <div key={note.id} className="rounded-lg border border-deep/10 px-3 py-2 text-sm"><p className="font-semibold text-emerald">{note.author?.name || "Teacher"}{note.audioSecond !== null ? " · " + Math.floor(note.audioSecond / 60) + ":" + String(note.audioSecond % 60).padStart(2, "0") : ""}</p><p className="mt-1 text-ink/75">{note.body}</p></div>)}</div>}
              {r.feedback && (
                <p className="mt-3 rounded-lg bg-emerald/5 px-3 py-2 text-sm text-ink/80">
                  <span className="font-semibold text-emerald">Latest feedback: </span>
                  {r.feedback}
                </p>
              )}
              <div className="mt-3 space-y-2 rounded-xl border border-deep/10 bg-cream/40 p-3">
                <p className="text-xs font-semibold text-deep">{r.reviewStatus === "PENDING" ? "Write your review" : "Add another timestamped note"}</p>
                <label className="block text-xs font-semibold text-deep">Review decision
                  <select value={decisions[r.id] ?? (r.reviewStatus === "NEEDS_REVISION" ? "NEEDS_REVISION" : "REVIEWED")} onChange={(e) => setDecisions((previous) => ({ ...previous, [r.id]: e.target.value as "REVIEWED" | "NEEDS_REVISION" }))} className="mt-1 min-h-10 w-full rounded-lg border border-deep/15 bg-white px-3 text-sm">
                    <option value="REVIEWED">Reviewed — satisfactory</option>
                    <option value="NEEDS_REVISION">Needs revision — student should practise again</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold text-deep">Audio timestamp in seconds (optional)<input type="number" min="0" max="7200" value={audioSecond[r.id] ?? ""} onChange={(e) => setAudioSecond((previous) => ({ ...previous, [r.id]: e.target.value }))} placeholder={translateT("e.g. 42", lang)} className="mt-1 min-h-10 w-full rounded-lg border border-deep/15 px-3 text-sm" /></label>
                <textarea
                  value={drafts[r.id] ?? ""}
                  onChange={(e) => setDrafts({ ...drafts, [r.id]: e.target.value })}
                  placeholder={translateT("Write tajweed feedback…", lang)}
                  rows={2}
                  className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2 text-sm"
                />
                <button
                  onClick={() => submitFeedback(r.id)}
                  disabled={savingId === r.id || !(drafts[r.id] || "").trim()}
                  className="focus-ring rounded-full bg-emerald px-5 py-2 text-xs font-semibold text-white hover:bg-deep disabled:opacity-60"
                >
                  {savingId === r.id ? "Saving…" : "Save teacher note"}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
