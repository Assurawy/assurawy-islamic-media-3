"use client";
import { useEffect, useMemo, useState } from "react";
import { TAJWEED_CATEGORIES, TAJWEED_CATEGORY_LABELS, type TajweedCategory } from "@/lib/tajweed-assessment";

type Student = { id: string; name: string; email: string };
type Recitation = { id: string; studentId: string; surah: string; ayahRange: string };
type Assessment = { id: string; totalScore: number; maxScore: number; grade: string; comments: string | null; assessedAt: string; student: Student; scores: { category: string; score: number; maxScore: number; comments: string | null }[] };

export default function TeacherTajweedPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [recitations, setRecitations] = useState<Recitation[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [studentId, setStudentId] = useState("");
  const [recitationId, setRecitationId] = useState("");
  const [scores, setScores] = useState<Record<string, { score: string; comments: string }>>({});
  const [comments, setComments] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  async function load() {
    const response = await fetch("/api/quran-academy/tajweed");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load Tajweed assessments.");
    setStudents(data.students || []); setRecitations(data.recitations || []); setAssessments(data.assessments || []);
    if (!studentId && data.students?.[0]) setStudentId(data.students[0].id);
  }
  useEffect(() => { load().catch((reason) => setError(reason.message)).finally(() => setLoading(false)); }, []);
  const linkedRecitations = useMemo(() => recitations.filter((item) => item.studentId === studentId), [recitations, studentId]);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const response = await fetch("/api/quran-academy/tajweed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        studentId, recitationId: recitationId || null, comments,
        scores: TAJWEED_CATEGORIES.map((category) => ({ category, score: Number(scores[category]?.score ?? 0), maxScore: 10, comments: scores[category]?.comments ?? "" })),
      }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save assessment.");
      setScores({}); setComments(""); setRecitationId(""); await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save assessment."); }
    finally { setSaving(false); }
  }
  return <section className="lux-page mx-auto max-w-5xl">
    <p className="text-xs font-semibold uppercase tracking-wide text-gold">Qur'an Academy</p>
    <h1 className="mt-1 font-display text-3xl font-semibold text-deep">Structured Tajweed Assessment</h1>
    <p className="mt-2 text-sm text-ink/60">Record a six-part assessment. Each assessment is preserved in the student's history.</p>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <form onSubmit={submit} className="mt-6 space-y-5 rounded-2xl border border-deep/10 bg-white p-5 shadow-card">
      <label className="block text-sm font-semibold text-deep">Student<select required value={studentId} onChange={(event) => { setStudentId(event.target.value); setRecitationId(""); }} className="mt-1 min-h-11 w-full rounded-lg border border-deep/15 bg-white px-3"><option value="">Select student</option>{students.map((student) => <option key={student.id} value={student.id}>{student.name} · {student.email}</option>)}</select></label>
      <label className="block text-sm font-semibold text-deep">Approved recitation (optional)<select value={recitationId} onChange={(event) => setRecitationId(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-deep/15 bg-white px-3"><option value="">Not linked</option>{linkedRecitations.map((item) => <option key={item.id} value={item.id}>{item.surah} · {item.ayahRange}</option>)}</select></label>
      <div className="grid gap-3 sm:grid-cols-2">{TAJWEED_CATEGORIES.map((category) => <div key={category} className="rounded-xl border border-deep/10 bg-cream/40 p-3">
        <p className="text-sm font-semibold text-deep">{TAJWEED_CATEGORY_LABELS[category as TajweedCategory]}</p>
        <label className="mt-2 block text-xs text-ink/70">Score (out of 10)<input type="number" min="0" max="10" step="1" required value={scores[category]?.score ?? ""} onChange={(event) => setScores((previous) => ({ ...previous, [category]: { ...previous[category], score: event.target.value, comments: previous[category]?.comments ?? "" } }))} className="mt-1 min-h-10 w-full rounded-lg border border-deep/15 bg-white px-3" /></label>
        <label className="mt-2 block text-xs text-ink/70">Category comment (optional)<input value={scores[category]?.comments ?? ""} maxLength={1000} onChange={(event) => setScores((previous) => ({ ...previous, [category]: { score: previous[category]?.score ?? "", comments: event.target.value } }))} className="mt-1 min-h-10 w-full rounded-lg border border-deep/15 bg-white px-3" /></label>
      </div>)}</div>
      <label className="block text-sm font-semibold text-deep">Overall teacher comments<textarea value={comments} maxLength={3000} onChange={(event) => setComments(event.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-deep/15 bg-white p-3 text-sm" /></label>
      <button disabled={saving || !studentId} className="min-h-11 rounded-full bg-emerald px-6 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save assessment"}</button>
    </form>
    <h2 className="mt-10 font-display text-xl font-semibold text-deep">Assessment history</h2>
    {loading ? <p className="mt-3 text-sm text-ink/60">Loading…</p> : assessments.length === 0 ? <p className="mt-3 text-sm text-ink/60">No assessments recorded yet.</p> : <div className="mt-4 space-y-3">{assessments.map((item) => <article key={item.id} className="rounded-xl border border-deep/10 bg-white p-4"><div className="flex justify-between gap-3"><div><p className="font-semibold text-deep">{item.student.name}</p><p className="text-xs text-ink/50">{new Date(item.assessedAt).toLocaleDateString()}</p></div><p className="font-bold text-emerald">{item.grade} · {item.totalScore}/{item.maxScore}</p></div>{item.comments && <p className="mt-2 text-sm text-ink/70">{item.comments}</p>}</article>)}</div>}
  </section>;
}
