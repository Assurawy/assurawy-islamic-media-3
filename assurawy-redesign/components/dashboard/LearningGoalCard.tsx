"use client";

import { useEffect, useState } from "react";
import { Target, CheckCircle2, Sparkles } from "lucide-react";

type GoalData = {
  weeklyLessonTarget: number;
  completedThisWeek: number;
};

export default function LearningGoalCard() {
  const [data, setData] = useState<GoalData | null>(null);
  const [target, setTarget] = useState(5);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/user/learning-goals", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load your weekly goal.");
        return response.json();
      })
      .then((value: GoalData) => {
        if (!active) return;
        setData(value);
        setTarget(value.weeklyLessonTarget);
      })
      .catch(() => { if (active) setError("Your weekly goal is temporarily unavailable."); });
    return () => { active = false; };
  }, []);

  async function saveGoal() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/user/learning-goals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weeklyLessonTarget: target }),
      });
      const value = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(value.error || "Unable to save your goal.");
      setData(value);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save your goal.");
    } finally {
      setSaving(false);
    }
  }

  const completed = data?.completedThisWeek ?? 0;
  const percentage = data ? Math.min(100, Math.round((completed / Math.max(1, data.weeklyLessonTarget)) * 100)) : 0;

  return (
    <section className="premium-card rise-in mt-6 overflow-hidden p-5 sm:p-6" aria-label="Weekly learning goal">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold/25 bg-gold/10 text-[#9a7537]">
            <Target className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#9a7537]">Your weekly intention</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-deep">Learning goal</h2>
            <p className="mt-1 text-xs text-ink/55">Build a steady habit, one lesson at a time.</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald/10 px-3 py-1.5 text-xs font-semibold text-emerald">
          <Sparkles className="h-3.5 w-3.5" /> Weekly progress
        </span>
      </div>

      {data ? (
        <>
          <div className="mt-5 flex items-end justify-between gap-3">
            <p className="text-sm font-medium text-deep"><span className="font-display text-3xl font-semibold">{completed}</span> <span className="text-ink/50">of {data.weeklyLessonTarget} lessons completed</span></p>
            {percentage >= 100 && <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald"><CheckCircle2 className="h-4 w-4" /> Goal reached</span>}
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-sand">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald to-gold transition-[width] duration-700 ease-out" style={{ width: percentage + "%" }} />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-ink/60">
              Weekly target
              <select value={target} onChange={(event) => setTarget(Number(event.target.value))} className="rounded-lg border border-deep/15 bg-white px-3 py-2 text-sm text-deep focus:border-gold focus:outline-none">
                {[3,5,7,10,14,20,25,30].map((value) => <option key={value} value={value}>{value} lessons</option>)}
              </select>
            </label>
            <button type="button" onClick={saveGoal} disabled={saving || target === data.weeklyLessonTarget} className="rounded-lg bg-deep px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald disabled:cursor-not-allowed disabled:opacity-45">
              {saving ? "Saving…" : "Save goal"}
            </button>
          </div>
        </>
      ) : (
        <div className="mt-5 space-y-3" aria-busy="true">
          <div className="luxury-skeleton h-7 w-44" />
          <div className="luxury-skeleton h-2.5 w-full rounded-full" />
          <div className="luxury-skeleton h-9 w-32" />
        </div>
      )}
      {error && <p role="status" className="mt-3 text-xs text-red-700">{error}</p>}
    </section>
  );
}
