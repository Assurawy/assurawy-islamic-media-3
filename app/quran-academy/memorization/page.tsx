"use client";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useState } from "react";
export const dynamic = "force-dynamic";

type JuzEntry = { juzNumber: number; percentage: number; updatedAt: string | null };
type MemorizationSession = { id: string; juzNumber: number; surah: string; ayahStart: number; ayahEnd: number; track: string; status: string; dueAt: string | null; createdAt: string };
type DailyLog = { day: string; targetAyahs: number; completedAyahs: number };
type MutashabihatEntry = { id: string; surah: string; ayahRange: string; note: string | null; weaknessLevel: number; reviewedAt: string | null };

const today = () => { const date = new Date(); return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-"); };

export default function MemorizationTrackerPage() {
  const { lang } = useLanguage();
  const [juz, setJuz] = useState<JuzEntry[]>([]);
  const [overall, setOverall] = useState(0);
  const [sessions, setSessions] = useState<MemorizationSession[]>([]);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [streak, setStreak] = useState(0);
  const [mutashabihat, setMutashabihat] = useState<MutashabihatEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingJuz, setSavingJuz] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [targetAyahs, setTargetAyahs] = useState(5);
  const [completedAyahs, setCompletedAyahs] = useState(0);
  const [sessionForm, setSessionForm] = useState({ juzNumber: "1", surah: "", ayahStart: "1", ayahEnd: "5", track: "SABAQ", dueAt: "" });
  const [mutashabihatForm, setMutashabihatForm] = useState({ surah: "", ayahRange: "", note: "", weaknessLevel: "3" });
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.all([
        fetch("/api/memorization", { cache: "no-store" }),
        fetch("/api/memorization/sessions", { cache: "no-store" }),
        fetch("/api/quran-academy/daily", { cache: "no-store" }),
        fetch("/api/quran-academy/mutashabihat", { cache: "no-store" }),
      ]);
      const payloads = await Promise.all(results.map((response) => response.json().catch(() => ({}))));
      if (!results[0].ok) throw new Error(payloads[0].error || "Could not load your memorization progress.");
      setJuz(payloads[0].juz || []);
      setOverall(payloads[0].overallPercentage || 0);
      if (results[1].ok) setSessions(payloads[1].sessions || []);
      if (results[2].ok) {
        setLogs(payloads[2].logs || []);
        setStreak(payloads[2].currentStreak || 0);
        const current = (payloads[2].logs || []).find((entry: DailyLog) => entry.day.slice(0, 10) === today());
        if (current) {
          setTargetAyahs(current.targetAyahs);
          setCompletedAyahs(current.completedAyahs);
        }
      }
      if (results[3].ok) setMutashabihat(payloads[3].entries || []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load your Qur'an workspace.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function updatePercentage(juzNumber: number, percentage: number) {
    setJuz((previous) => previous.map((entry) => entry.juzNumber === juzNumber ? { ...entry, percentage } : entry));
  }

  async function commitPercentage(juzNumber: number, percentage: number) {
    setSavingJuz(juzNumber);
    setError(null);
    try {
      const response = await fetch("/api/memorization", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ juzNumber, percentage }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save this Juz.");
      const next = juz.map((entry) => entry.juzNumber === juzNumber ? { ...entry, percentage } : entry);
      setOverall(Math.round(next.reduce((sum, entry) => sum + entry.percentage, 0) / 30));
      setNotice("Juz progress saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this Juz.");
      void load();
    } finally {
      setSavingJuz(null);
    }
  }

  async function saveDailyLog(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice("");
    try {
      const response = await fetch("/api/quran-academy/daily", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day: today(), targetAyahs, completedAyahs }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save today's target.");
      setNotice("Today's Qur'an target has been saved.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save today's target.");
    } finally {
      setSaving(false);
    }
  }

  async function submitSession(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice("");
    try {
      const response = await fetch("/api/memorization/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          juzNumber: Number(sessionForm.juzNumber), surah: sessionForm.surah,
          ayahStart: Number(sessionForm.ayahStart), ayahEnd: Number(sessionForm.ayahEnd),
          track: sessionForm.track, dueAt: sessionForm.dueAt || null,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not submit your memorization session.");
      setSessionForm({ juzNumber: "1", surah: "", ayahStart: "1", ayahEnd: "5", track: "SABAQ", dueAt: "" });
      setNotice("Your memorization session has been sent to your teacher for review.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not submit your session.");
    } finally {
      setSaving(false);
    }
  }

  async function submitMutashabihat(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice("");
    try {
      const response = await fetch("/api/quran-academy/mutashabihat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...mutashabihatForm, weaknessLevel: Number(mutashabihatForm.weaknessLevel) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save this revision note.");
      setMutashabihat((previous) => [data.entry, ...previous]);
      setMutashabihatForm({ surah: "", ayahRange: "", note: "", weaknessLevel: "3" });
      setNotice("Your revision note has been saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this revision note.");
    } finally {
      setSaving(false);
    }
  }

  async function setMutashabihatReview(entry: MutashabihatEntry) {
    setSaving(true);
    setError(null);
    setNotice("");
    try {
      const response = await fetch("/api/quran-academy/mutashabihat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: entry.id, action: entry.reviewedAt ? "reopen" : "reviewed" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not update this revision note.");
      setMutashabihat((previous) => previous.map((item) => item.id === entry.id ? data.entry : item));
      setNotice(entry.reviewedAt ? "Revision note reopened." : "Revision review recorded.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this revision note.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass = "mt-1 min-h-11 w-full rounded-xl border border-deep/15 bg-white px-3 py-2 text-sm text-deep";
  const cardClass = "rounded-2xl border border-deep/10 bg-white p-5 shadow-card";

  return (
    <section className="lux-page mx-auto max-w-5xl px-5 py-10 md:px-8">
      <p className="text-xs font-semibold uppercase tracking-wide text-gold">Qur'an Academy · Student workspace</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-deep"><T k="Memorisation & Revision" /></h1>
      <p className="mt-2 max-w-2xl text-sm text-ink/60">Keep your Hifdh progress, daily targets, new memorisation and revision notes together.</p>

      {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-5 rounded-xl border border-emerald/20 bg-emerald/5 px-4 py-3 text-sm text-emerald">{notice}</p>}

      <div className="mt-7 grid gap-3 sm:grid-cols-3">
        <div className={cardClass}><p className="text-xs font-semibold uppercase tracking-wide text-ink/50">Overall memorised</p><p className="mt-2 font-display text-3xl font-semibold text-deep">{overall}%</p></div>
        <div className={cardClass}><p className="text-xs font-semibold uppercase tracking-wide text-ink/50">Daily consistency</p><p className="mt-2 font-display text-3xl font-semibold text-deep">{streak} days</p></div>
        <div className={cardClass}><p className="text-xs font-semibold uppercase tracking-wide text-ink/50">Sessions awaiting / reviewed</p><p className="mt-2 font-display text-3xl font-semibold text-deep">{sessions.length}</p></div>
      </div>

      <div className="mt-8">
        <h2 className="font-display text-xl font-semibold text-deep">30 Juz progress</h2>
        <p className="mt-1 text-sm text-ink/55">Adjust each slider and release it to save. Your existing Juz records remain unchanged unless you update them.</p>
        {loading ? <p className="mt-5 text-sm text-ink/50">Loading your progress…</p> : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {juz.map((entry) => (
              <div key={entry.juzNumber} className={cardClass}>
                <div className="flex items-center justify-between"><p className="font-semibold text-deep">Juz {entry.juzNumber}</p><span className="text-sm font-semibold text-emerald">{entry.percentage}%{savingJuz === entry.juzNumber ? " · saving" : ""}</span></div>
                <input aria-label={"Juz " + entry.juzNumber + " memorized percentage"} type="range" min={0} max={100} step={5} value={entry.percentage} onChange={(event) => updatePercentage(entry.juzNumber, Number(event.target.value))} onMouseUp={(event) => void commitPercentage(entry.juzNumber, Number((event.target as HTMLInputElement).value))} onTouchEnd={(event) => void commitPercentage(entry.juzNumber, Number((event.target as HTMLInputElement).value))} className="mt-3 w-full accent-emerald" />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        <form onSubmit={saveDailyLog} className={cardClass + " space-y-4"}>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-gold">Daily habit</p><h2 className="mt-1 font-display text-xl font-semibold text-deep">Today's Qur'an target</h2><p className="mt-1 text-sm text-ink/55">Record how many ayahs you completed today.</p></div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-semibold text-deep">Target ayahs<input className={inputClass} type="number" min="1" max="500" value={targetAyahs} onChange={(event) => setTargetAyahs(Number(event.target.value))} /></label>
            <label className="text-xs font-semibold text-deep">Completed ayahs<input className={inputClass} type="number" min="0" max="1000" value={completedAyahs} onChange={(event) => setCompletedAyahs(Number(event.target.value))} /></label>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-deep/10"><div className="h-full rounded-full bg-emerald" style={{ width: Math.min(100, targetAyahs > 0 ? completedAyahs / targetAyahs * 100 : 0) + "%" }} /></div>
          <button disabled={saving || targetAyahs < 1 || completedAyahs < 0} className="min-h-11 rounded-xl bg-emerald px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save today's progress"}</button>
          <p className="text-xs text-ink/45">Recent log days: {logs.length}</p>
        </form>

        <form onSubmit={submitSession} className={cardClass + " space-y-3"}>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-gold">Teacher assessment</p><h2 className="mt-1 font-display text-xl font-semibold text-deep">Submit memorisation</h2><p className="mt-1 text-sm text-ink/55">Send a new lesson or revision portion for teacher verification.</p></div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-semibold text-deep">Juz<select className={inputClass} value={sessionForm.juzNumber} onChange={(event) => setSessionForm({ ...sessionForm, juzNumber: event.target.value })}>{Array.from({ length: 30 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></label>
            <label className="text-xs font-semibold text-deep">Track<select className={inputClass} value={sessionForm.track} onChange={(event) => setSessionForm({ ...sessionForm, track: event.target.value })}><option value="SABAQ">Sabaq · New</option><option value="SABQI">Sabqi · Recent revision</option><option value="MANZIL">Manzil · Older revision</option></select></label>
          </div>
          <label className="block text-xs font-semibold text-deep"><T k="Surah" /><input required className={inputClass} value={sessionForm.surah} onChange={(event) => setSessionForm({ ...sessionForm, surah: event.target.value })} placeholder={translateT("e.g. Al-Baqarah", lang)} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-semibold text-deep">Ayah from<input required type="number" min="1" className={inputClass} value={sessionForm.ayahStart} onChange={(event) => setSessionForm({ ...sessionForm, ayahStart: event.target.value })} /></label>
            <label className="text-xs font-semibold text-deep">Ayah to<input required type="number" min="1" className={inputClass} value={sessionForm.ayahEnd} onChange={(event) => setSessionForm({ ...sessionForm, ayahEnd: event.target.value })} /></label>
          </div>
          <label className="block text-xs font-semibold text-deep">Requested review date (optional)<input type="date" className={inputClass} value={sessionForm.dueAt} onChange={(event) => setSessionForm({ ...sessionForm, dueAt: event.target.value })} /></label>
          <button disabled={saving || !sessionForm.surah.trim()} className="min-h-11 rounded-xl bg-emerald px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Submitting…" : "Send to teacher"}</button>
        </form>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <div className={cardClass}>
          <h2 className="font-display text-xl font-semibold text-deep">My memorisation sessions</h2>
          <div className="mt-4 space-y-3">
            {sessions.length === 0 ? <p className="text-sm text-ink/50">No sessions submitted yet.</p> : sessions.map((entry) => (
              <div key={entry.id} className="rounded-xl border border-deep/10 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-deep">{entry.surah} · {entry.ayahStart}–{entry.ayahEnd}</p><span className="rounded-full bg-gold/10 px-2.5 py-1 text-xs font-semibold text-gold">{entry.status.replace("_", " ")}</span></div>
                <p className="mt-1 text-xs text-ink/55">Juz {entry.juzNumber} · {entry.track} · {entry.dueAt ? "Due " + new Date(entry.dueAt).toLocaleDateString() : "No due date"}</p>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={submitMutashabihat} className={cardClass + " space-y-3"}>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-gold">Revision focus</p><h2 className="mt-1 font-display text-xl font-semibold text-deep">Mutashabihat notes</h2><p className="mt-1 text-sm text-ink/55">Save similar ayahs or passages that need extra attention.</p></div>
          <label className="block text-xs font-semibold text-deep">Surah<input required className={inputClass} value={mutashabihatForm.surah} onChange={(event) => setMutashabihatForm({ ...mutashabihatForm, surah: event.target.value })} /></label>
          <label className="block text-xs font-semibold text-deep"><T k="Ayah range" /><input required className={inputClass} value={mutashabihatForm.ayahRange} onChange={(event) => setMutashabihatForm({ ...mutashabihatForm, ayahRange: event.target.value })} placeholder={translateT("e.g. 12–16", lang)} /></label>
          <label className="block text-xs font-semibold text-deep">What should you remember?<textarea rows={2} className={inputClass} value={mutashabihatForm.note} onChange={(event) => setMutashabihatForm({ ...mutashabihatForm, note: event.target.value })} /></label>
          <label className="block text-xs font-semibold text-deep">Difficulty<select className={inputClass} value={mutashabihatForm.weaknessLevel} onChange={(event) => setMutashabihatForm({ ...mutashabihatForm, weaknessLevel: event.target.value })}><option value="1">1 · Easy</option><option value="2">2 · Mild</option><option value="3">3 · Moderate</option><option value="4">4 · Difficult</option><option value="5">5 · Needs focus</option></select></label>
          <button disabled={saving || !mutashabihatForm.surah.trim() || !mutashabihatForm.ayahRange.trim()} className="min-h-11 rounded-xl bg-emerald px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save revision note"}</button>
          <div className="border-t border-deep/10 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-deep">Your revision queue</h3>
              <span className="text-xs text-ink/50">{mutashabihat.filter((entry) => !entry.reviewedAt).length} to review · {mutashabihat.filter((entry) => entry.reviewedAt).length} reviewed</span>
            </div>
            <div className="mt-2 space-y-2">
              {mutashabihat.map((entry) => (
                <div key={entry.id} className="rounded-xl border border-deep/10 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-deep">{entry.surah} · {entry.ayahRange}</p>
                      <p className="mt-1 text-xs text-ink/55">Difficulty {entry.weaknessLevel}/5 · {entry.reviewedAt ? "Reviewed " + new Date(entry.reviewedAt).toLocaleDateString() : "Awaiting your review"}</p>
                      {entry.note && <p className="mt-2 whitespace-pre-wrap text-sm text-ink/70">{entry.note}</p>}
                    </div>
                    <button type="button" disabled={saving} onClick={() => void setMutashabihatReview(entry)} className="min-h-9 shrink-0 rounded-lg border border-emerald/30 px-3 text-xs font-semibold text-emerald disabled:opacity-50">{entry.reviewedAt ? "Review again" : "Mark reviewed"}</button>
                  </div>
                </div>
              ))}
              {mutashabihat.length === 0 && <p className="text-xs text-ink/45">Your saved revision notes will appear here.</p>}
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
