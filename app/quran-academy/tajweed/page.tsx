"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { TAJWEED_CATEGORY_LABELS, type TajweedCategory } from "@/lib/tajweed-assessment";

type Assessment = { id: string; totalScore: number; maxScore: number; grade: string; percentage: number; comments: string | null; assessedAt: string; assessor: { name: string }; recitation: { surah: string; ayahRange: string } | null; scores: { category: string; score: number; maxScore: number; comments: string | null }[] };

export default function StudentTajweedHistoryPage() {
  const [items, setItems] = useState<Assessment[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch("/api/quran-academy/tajweed").then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load assessments.");
      setItems(data.assessments || []);
    }).catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load assessments.")).finally(() => setLoading(false));
  }, []);
  return <section className="lux-page mx-auto max-w-4xl px-4 py-8 sm:px-6">
    <Link href="/quran-academy/recitation" className="text-sm font-semibold text-emerald">← Recitation</Link>
    <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-gold">Qur'an Academy</p>
    <h1 className="mt-1 font-display text-3xl font-semibold text-deep">My Tajweed Assessments</h1>
    <p className="mt-2 text-sm text-ink/60">Review your teacher's scores, comments and progress over time.</p>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {loading ? <p className="mt-6 text-sm text-ink/60">Loading assessments…</p> : items.length === 0 ? <p className="mt-6 rounded-xl border border-dashed border-deep/20 bg-white p-6 text-sm text-ink/60">No Tajweed assessments yet. Your teacher's assessments will appear here.</p> :
      <div className="mt-6 space-y-4">{items.map((item) => <article key={item.id} className="rounded-2xl border border-deep/10 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-deep">{new Date(item.assessedAt).toLocaleDateString()} · {item.assessor.name}</p>{item.recitation && <p className="mt-1 text-xs text-ink/50">Recitation: {item.recitation.surah} {item.recitation.ayahRange}</p>}</div><div className="text-right"><p className="text-2xl font-bold text-emerald">{item.grade}</p><p className="text-xs text-ink/60">{item.totalScore}/{item.maxScore} ({item.percentage}%)</p></div></div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">{item.scores.map((score) => <div key={score.category} className="rounded-xl bg-cream/70 p-3"><p className="text-sm font-semibold text-deep">{TAJWEED_CATEGORY_LABELS[score.category as TajweedCategory] || score.category}</p><p className="mt-1 text-sm text-emerald">{score.score}/{score.maxScore}</p>{score.comments && <p className="mt-1 text-xs text-ink/60">{score.comments}</p>}</div>)}</div>
        {item.comments && <p className="mt-4 rounded-lg bg-emerald/5 p-3 text-sm text-ink/80">{item.comments}</p>}
      </article>)}</div>}
  </section>;
}
