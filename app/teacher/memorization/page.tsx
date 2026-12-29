"use client";
import T from "@/components/dashboard/T";

import { useEffect, useState } from "react";
export const dynamic = "force-dynamic";

type Session = {
  id: string; juzNumber: number; surah: string; ayahStart: number; ayahEnd: number;
  track: string; status: string; dueAt: string | null; createdAt: string;
  student: { id: string; name: string; email: string };
};

export default function TeacherMemorizationPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [filter, setFilter] = useState("PENDING_REVIEW");
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/memorization/sessions", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load memorisation submissions.");
      setSessions(data.sessions || []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load submissions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function review(id: string, status: "VERIFIED" | "NEEDS_REVISION") {
    setSavingId(id);
    setError("");
    try {
      const response = await fetch("/api/memorization/sessions/" + id, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not update this submission.");
      setSessions((previous) => previous.map((entry) => entry.id === id ? { ...entry, status: data.session.status } : entry));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this submission.");
    } finally {
      setSavingId(null);
    }
  }

  const filtered = sessions.filter((entry) => filter === "ALL" || entry.status === filter);
  const pending = sessions.filter((entry) => entry.status === "PENDING_REVIEW").length;

  return (
    <div className="lux-page max-w-5xl">
      <p className="text-xs font-semibold uppercase tracking-wide text-gold">Qur'an Academy · Teacher tools</p>
      <h1 className="mt-1 font-display text-3xl font-semibold text-deep"><T k="Memorisation Review" /></h1>
      <p className="mt-2 text-sm text-ink/55">Review student Sabaq, Sabqi and Manzil submissions and record the assessment outcome.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl2 border border-deep/10 bg-white p-4"><p className="text-xs text-ink/50"><T k="Total submissions" /></p><p className="mt-1 text-2xl font-semibold text-deep">{sessions.length}</p></div>
        <div className="rounded-xl2 border border-deep/10 bg-white p-4"><p className="text-xs text-ink/50"><T k="Awaiting review" /></p><p className="mt-1 text-2xl font-semibold text-gold">{pending}</p></div>
        <div className="rounded-xl2 border border-deep/10 bg-white p-4"><p className="text-xs text-ink/50"><T k="Verified" /></p><p className="mt-1 text-2xl font-semibold text-emerald">{sessions.filter((entry) => entry.status === "VERIFIED").length}</p></div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {["PENDING_REVIEW", "VERIFIED", "NEEDS_REVISION", "ALL"].map((value) => <button key={value} onClick={() => setFilter(value)} className={"rounded-full px-4 py-2 text-xs font-semibold " + (filter === value ? "bg-emerald text-white" : "border border-deep/15 text-deep")}>{value.replace("_", " ")}</button>)}
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"><T k={error} /></p>}
      <div className="mt-5 space-y-3">
        {loading ? <p className="text-sm text-ink/50"><T k="Loading submissions…" /></p> : filtered.length === 0 ? <p className="rounded-xl2 border border-deep/10 bg-white p-6 text-sm text-ink/50"><T k="No submissions in this filter." /></p> : filtered.map((entry) => (
          <article key={entry.id} className="rounded-xl2 border border-deep/10 bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="font-semibold text-deep">{entry.student.name}</h2><p className="text-xs text-ink/50">{entry.student.email}</p><p className="mt-2 font-semibold text-deep">{entry.surah} · {entry.ayahStart}–{entry.ayahEnd}</p><p className="mt-1 text-xs text-ink/55">Juz {entry.juzNumber} · {entry.track} · <T k="Submitted" /> {new Date(entry.createdAt).toLocaleDateString()}</p></div>
              <span className="rounded-full bg-gold/10 px-3 py-1 text-xs font-semibold text-gold">{entry.status.replace("_", " ")}</span>
            </div>
            {entry.status === "PENDING_REVIEW" && <div className="mt-4 flex flex-wrap gap-2"><button disabled={savingId === entry.id} onClick={() => void review(entry.id, "VERIFIED")} className="rounded-xl bg-emerald px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{savingId === entry.id ? "<T k="Saving…" />" : "<T k="Verify session" />"}</button><button disabled={savingId === entry.id} onClick={() => void review(entry.id, "NEEDS_REVISION")} className="rounded-xl border border-amber-300 px-4 py-2 text-xs font-semibold text-amber-800 disabled:opacity-50"><T k="Needs revision" /></button></div>}
          </article>
        ))}
      </div>
    </div>
  );
}
