"use client";

import { useEffect, useState } from "react";
export const dynamic = "force-dynamic";

type JuzEntry = { juzNumber: number; percentage: number; updatedAt: string | null };

export default function MemorizationTrackerPage() {
  const [juz, setJuz] = useState<JuzEntry[]>([]);
  const [overall, setOverall] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingJuz, setSavingJuz] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/memorization");
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setJuz(data.juz ?? []);
      setOverall(data.overallPercentage ?? 0);
    } else {
      setError(data.error || "Could not load your memorization progress.");
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function updatePercentage(juzNumber: number, percentage: number) {
    setJuz((prev) =>
      prev.map((j) => (j.juzNumber === juzNumber ? { ...j, percentage } : j))
    );
  }

  async function commitPercentage(juzNumber: number, percentage: number) {
    setSavingJuz(juzNumber);
    const res = await fetch("/api/memorization", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ juzNumber, percentage }),
    });
    setSavingJuz(null);
    if (res.ok) {
      const next = juz.map((j) => (j.juzNumber === juzNumber ? { ...j, percentage } : j));
      setOverall(Math.round(next.reduce((s, j) => s + j.percentage, 0) / 30));
    }
  }

  return (
    <section className="lux-page mx-auto max-w-5xl px-5 py-14 md:px-8">
      <p className="text-xs font-semibold uppercase tracking-wide text-gold">Qur'an Academy</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-deep">Memorization Tracker</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink/60">
        Track your Hifz progress across all 30 Ajza'. Drag each slider to reflect how much of that
        Juz you've memorized — it saves automatically.
      </p>

      <div className="mt-8 rounded-xl2 border border-deep/10 bg-white p-6 shadow-card">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">Overall Progress</p>
        <div className="mt-2 flex items-center gap-4">
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-deep/10">
            <div
              className="h-full rounded-full bg-emerald transition-all"
              style={{ width: `${overall}%` }}
            />
          </div>
          <span className="font-display text-2xl font-semibold text-deep">{overall}%</span>
        </div>
      </div>

      {error && <p className="mt-6 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {loading ? (
        <p className="mt-8 text-sm text-ink/50">Loading…</p>
      ) : (
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {juz.map((j) => (
            <div
              key={j.juzNumber}
              className="rounded-xl2 border border-deep/10 bg-white p-4 shadow-card"
            >
              <div className="flex items-center justify-between">
                <p className="font-semibold text-deep">Juz {j.juzNumber}</p>
                <span className="text-sm font-semibold text-emerald">
                  {j.percentage}%{savingJuz === j.juzNumber && " · saving…"}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={j.percentage}
                onChange={(e) => updatePercentage(j.juzNumber, Number(e.target.value))}
                onMouseUp={(e) => commitPercentage(j.juzNumber, Number((e.target as HTMLInputElement).value))}
                onTouchEnd={(e) => commitPercentage(j.juzNumber, Number((e.target as HTMLInputElement).value))}
                className="mt-3 w-full accent-emerald"
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
