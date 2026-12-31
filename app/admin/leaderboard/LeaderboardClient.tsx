"use client";
import { useEffect, useState } from "react";
type Course = { id: string; title: string };
type Program = { id: string; name: string };
type Row = { id: string; name: string; image: string | null; points: number };
export default function LeaderboardClient({ courses, programs }: { courses: Course[]; programs: Program[] }) {
  const [scope,setScope] = useState(""); const [rows,setRows] = useState<Row[]>([]);
  const [note,setNote] = useState(""); const [loading,setLoading] = useState(true);
  useEffect(() => { let active=true; setLoading(true);
    fetch("/api/admin/leaderboard" + (scope.startsWith("course:") ? "?courseId="+encodeURIComponent(scope.slice(7)) : scope.startsWith("program:") ? "?programId="+encodeURIComponent(scope.slice(8)) : "")).then(async r => { const d=await r.json(); if(!r.ok) throw new Error(d.error || "Unable to load"); return d; })
    .then(d => { if(active) { setRows(d.leaderboard); setNote(scope.startsWith("course:") ? "Course points count awards recorded from score-ledger activation; earlier global balances are not guessed or reassigned." : scope.startsWith("program:") ? "Program totals include awards earned in its individual course placements since scoped scoring was enabled." : "Whole-school totals include existing student balances."); } })
    .catch(e => { if(active) setNote(e.message); }).finally(() => { if(active) setLoading(false); });
    return () => { active=false; };
  },[scope]);
  return <section className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm sm:p-6">
    <label className="mb-2 block text-sm font-semibold text-stone-700">Leaderboard scope</label>
    <select value={scope} onChange={e=>setScope(e.target.value)} className="w-full max-w-md rounded-xl border border-stone-300 bg-white p-3 text-sm">
      <option value="">All students — whole school</option><optgroup label="Programs">{programs.map(p=><option key={p.id} value={`program:${p.id}`}>{p.name}</option>)}</optgroup><optgroup label="Standalone courses">{courses.map(c=><option key={c.id} value={`course:${c.id}`}>{c.title}</option>)}</optgroup>
    </select><p className="mt-3 text-xs text-stone-500">{note}</p>
    {loading ? <p className="py-10 text-center text-stone-500">Loading leaderboard…</p> : <div className="mt-5 divide-y divide-stone-100">
      {rows.map((r,i)=><div key={r.id} className="flex items-center gap-3 py-3"><span className="w-8 text-center font-bold text-emerald-800">{i+1}</span><p className="min-w-0 flex-1 truncate font-semibold text-stone-800">{r.name}</p><span className="font-bold tabular-nums text-amber-700">{r.points.toLocaleString()} pts</span></div>)}
      {!rows.length && <p className="py-10 text-center text-stone-500">No scores recorded in this scope yet.</p>}
    </div>}
  </section>;
}
