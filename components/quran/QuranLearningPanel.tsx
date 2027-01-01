"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, BookmarkCheck, Clock3, Mic, Save } from "lucide-react";
import T from "@/components/dashboard/T";

type JuzProgress = { juzNumber: number; percentage: number };
type Goals = { dailyMinutes: number; weeklyRevisionJuz: number };

export default function QuranLearningPanel({ darkMode = false }: { darkMode?: boolean }) {
  const [goals, setGoals] = useState<Goals>({ dailyMinutes: 20, weeklyRevisionJuz: 3 });
  const [progress, setProgress] = useState<JuzProgress[]>([]);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [goalResponse, progressResponse] = await Promise.all([
          fetch("/api/user/quran-goals", { cache: "no-store" }),
          fetch("/api/memorization", { cache: "no-store" }),
        ]);
        if (!active) return;
        if (goalResponse.status === 401 || goalResponse.status === 403) {
          setAuthorized(false);
          return;
        }
        if (!goalResponse.ok) throw new Error("Could not load your learning goals.");
        const goalData = await goalResponse.json();
        setGoals({ dailyMinutes: goalData.dailyMinutes, weeklyRevisionJuz: goalData.weeklyRevisionJuz });
        if (progressResponse.ok) {
          const progressData = await progressResponse.json();
          setProgress(Array.isArray(progressData.juz) ? progressData.juz : []);
        }
        setAuthorized(true);
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "Could not load your Qur'an learning space.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  async function saveGoals() {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/user/quran-goals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(goals),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save your goals.");
      setGoals({ dailyMinutes: data.dailyMinutes, weeklyRevisionJuz: data.weeklyRevisionJuz });
      setMessage("Your Qur'an learning goals have been saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save your goals.");
    } finally {
      setSaving(false);
    }
  }

  const completedJuz = progress.filter((item) => item.percentage >= 100).length;
  const overall = progress.length ? Math.round(progress.reduce((sum, item) => sum + item.percentage, 0) / progress.length) : 0;
  const surface = darkMode ? "border-slate-700 bg-slate-800 text-slate-100" : "border-[#E7E5E0] bg-white text-[#1C1917]";

  if (loading) {
    return <div className={`rounded-2xl border p-6 ${surface}`} role="status"><T k="Loading your Qur'an learning space…" /></div>;
  }

  if (authorized === false) {
    return (
      <div className={`rounded-2xl border p-6 shadow-sm ${surface}`}>
        <p className="text-xs font-bold uppercase tracking-widest text-[#C59B3B]"><T k="Your personal learning space" /></p>
        <h2 className="mt-2 font-display text-xl font-bold"><T k="Set a Qur'an goal and track your Hifdh" /></h2>
        <p className="mt-2 text-sm opacity-70"><T k="Sign in with a student account to save daily recitation targets and view your memorisation progress." /></p>
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[#114B36] px-4 py-2 text-sm font-semibold text-white"><T k="Student sign in" /></Link>
      </div>
    );
  }

  return (
    <section className={`rounded-2xl border p-5 shadow-sm sm:p-6 ${surface}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#C59B3B]"><T k="Student Qur'an workspace" /></p>
          <h2 className="mt-1 font-display text-2xl font-bold"><T k="Build a consistent Hifdh routine" /></h2>
          <p className="mt-1 text-sm opacity-65"><T k="Your goals are saved to your student account and shared across your devices." /></p>
        </div>
        <span className="rounded-full bg-[#114B36]/10 px-3 py-1.5 text-xs font-bold text-[#114B36]">{overall}% <T k="memorised progress" /></span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-[#114B36]/5 p-4">
          <BookOpen className="h-5 w-5 text-[#114B36]" />
          <p className="mt-2 text-2xl font-bold">{completedJuz}/30</p>
          <p className="text-xs opacity-65"><T k="Juz fully memorised" /></p>
        </div>
        <div className="rounded-xl bg-[#114B36]/5 p-4">
          <Clock3 className="h-5 w-5 text-[#114B36]" />
          <p className="mt-2 text-2xl font-bold">{goals.dailyMinutes} min</p>
          <p className="text-xs opacity-65"><T k="Daily recitation target" /></p>
        </div>
        <div className="rounded-xl bg-[#114B36]/5 p-4">
          <BookmarkCheck className="h-5 w-5 text-[#114B36]" />
          <p className="mt-2 text-2xl font-bold">{goals.weeklyRevisionJuz} Juz</p>
          <p className="text-xs opacity-65"><T k="Weekly revision target" /></p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <label className="block text-sm font-semibold">
          <T k="Daily Qur'an time (minutes)" />
          <input type="number" min={5} max={180} step={5} value={goals.dailyMinutes} onChange={(event) => setGoals((value) => ({ ...value, dailyMinutes: Number(event.target.value) }))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm" />
        </label>
        <label className="block text-sm font-semibold">
          <T k="Juz to revise each week" />
          <input type="number" min={1} max={30} value={goals.weeklyRevisionJuz} onChange={(event) => setGoals((value) => ({ ...value, weeklyRevisionJuz: Number(event.target.value) }))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm" />
        </label>
        <button type="button" onClick={saveGoals} disabled={saving || goals.dailyMinutes < 5 || goals.dailyMinutes > 180 || goals.weeklyRevisionJuz < 1 || goals.weeklyRevisionJuz > 30} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#114B36] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
          <Save className="h-4 w-4" />{saving ? <T k="Saving…" /> : <T k="Save goals" />}
        </button>
      </div>

      {message && <p className="mt-3 text-sm" role="status"><T k={message} /></p>}

      <div className="mt-5 flex flex-wrap gap-3 border-t border-current/10 pt-4">
        <Link href="/quran-academy/memorization" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-current/15 px-4 py-2 text-sm font-semibold"><BookOpen className="h-4 w-4" /><T k="Open memorisation tracker" /></Link>
        <Link href="/quran-academy/recitation" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-current/15 px-4 py-2 text-sm font-semibold"><Mic className="h-4 w-4" /><T k="Submit recitation" /></Link>
      </div>
    </section>
  );
}
