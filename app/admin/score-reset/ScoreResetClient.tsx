"use client";
import { useState } from "react";
type Course = { id: string; title: string };
type Program = { id: string; name: string };
export default function ScoreResetClient({ courses, programs }: { courses: Course[]; programs: Program[] }) {
  const [scope, setScope] = useState<"GLOBAL" | "COURSE" | "PROGRAM">("GLOBAL");
  const [scopeId, setScopeId] = useState("");
  const [reason, setReason] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function reset() {
    if (confirmation !== "RESET" || !reason.trim() || (scope !== "GLOBAL" && !scopeId)) return;
    if (!window.confirm("This permanently clears the selected learning scores and progress, and revokes matching certificates. Continue?")) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/scores/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scope, scopeId: scope === "GLOBAL" ? undefined : scopeId, reason, confirmation }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Reset failed.");
      setMessage(`Reset completed. ${data.lessonProgressDeleted} lesson records, ${data.levelProgressDeleted ?? 0} level progress records, ${data.quizAttemptsDeleted} quiz attempts and ${data.certificatesRevoked} certificates were affected.`);
      setConfirmation("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Reset failed."); }
    finally { setBusy(false); }
  }
  return <div className="space-y-5 rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
    <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-900"><strong>Destructive action.</strong> Resets cannot be undone. Accounts, enrollments, payments, Live Classes and Qur’an Academy records are not part of these reset operations.</div>
    <label className="block text-sm font-semibold text-stone-800">Reset scope<select className="mt-2 block w-full rounded-lg border border-stone-300 p-3" value={scope} onChange={e => { setScope(e.target.value as typeof scope); setScopeId(""); }}><option value="GLOBAL">Whole school</option><option value="COURSE">One standalone course</option><option value="PROGRAM">One program</option></select></label>
    {scope === "PROGRAM" && <label className="block text-sm font-semibold text-stone-800">Program<select className="mt-2 block w-full rounded-lg border border-stone-300 p-3" value={scopeId} onChange={e => setScopeId(e.target.value)}><option value="">Choose program</option>{programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
    {scope === "COURSE" && <label className="block text-sm font-semibold text-stone-800">Course<select className="mt-2 block w-full rounded-lg border border-stone-300 p-3" value={scopeId} onChange={e => setScopeId(e.target.value)}><option value="">Choose course</option>{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>}
    <label className="block text-sm font-semibold text-stone-800">Reason for audit log<textarea className="mt-2 block w-full rounded-lg border border-stone-300 p-3" rows={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="Explain why this reset is necessary." /></label>
    <label className="block text-sm font-semibold text-stone-800">Type RESET to confirm<input className="mt-2 block w-full rounded-lg border border-stone-300 p-3" value={confirmation} onChange={e => setConfirmation(e.target.value)} autoComplete="off" /></label>
    <button type="button" onClick={reset} disabled={busy || confirmation !== "RESET" || !reason.trim() || (scope !== "GLOBAL" && !scopeId)} className="rounded-lg bg-rose-700 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">{busy ? "Resetting…" : "Reset selected scores and progress"}</button>
    {message && <p role="status" className="rounded-lg bg-stone-100 p-3 text-sm text-stone-800">{message}</p>}
  </div>;
}
