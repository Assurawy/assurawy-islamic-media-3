"use client";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useState } from "react";
export const dynamic = "force-dynamic";

type Person = { id: string; name: string; email: string };
type Halaqah = { id: string; name: string; teacher: Person; members: { id: string; student: Person; placedAt: string }[]; _count: { members: number } };
type HalaqahReport = {
  halaqah: { id: string; name: string; teacher: { id: string; name: string } };
  summary: { students: number; memorizationVerified: number; memorizationPending: number; recitationsReviewed: number; recitationsPending: number };
  students: { id: string; name: string; placedAt: string; memorization: { total: number; verified: number; pending: number; needsRevision: number }; recitation: { total: number; reviewed: number; pending: number; needsRevision: number } }[];
};

export default function AdminHalaqahsPage() {
  const { lang } = useLanguage();
  const [halaqahs, setHalaqahs] = useState<Halaqah[]>([]);
  const [teachers, setTeachers] = useState<Person[]>([]);
  const [students, setStudents] = useState<Person[]>([]);
  const [name, setName] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [activeHalaqah, setActiveHalaqah] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [report, setReport] = useState<HalaqahReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportReload, setReportReload] = useState(0);

  async function load() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/halaqahs", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load Halaqahs.");
      setHalaqahs(data.halaqahs || []); setTeachers(data.teachers || []); setStudents(data.students || []);
      if (!teacherId && data.teachers?.[0]) setTeacherId(data.teachers[0].id);
      if (!activeHalaqah && data.halaqahs?.[0]) setActiveHalaqah(data.halaqahs[0].id);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load Halaqahs."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function createHalaqah(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/halaqahs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, teacherId }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not create Halaqah.");
      setName(""); setNotice("Halaqah created."); await load(); setActiveHalaqah(data.halaqah.id);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create Halaqah."); }
    finally { setBusy(false); }
  }

  async function updateTeacher(id: string, nextTeacherId: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/halaqahs/" + id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ teacherId: nextTeacherId }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not update teacher.");
      setNotice("Halaqah teacher updated."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update teacher."); }
    finally { setBusy(false); }
  }

  async function assignStudents(event: React.FormEvent) {
    event.preventDefault(); if (!activeHalaqah || !selectedStudents.length) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/halaqahs/" + activeHalaqah + "/members", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ studentIds: selectedStudents }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not place students.");
      setNotice(data.added + " student(s) placed."); setSelectedStudents([]); await load(); setReportReload((value) => value + 1);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not place students."); }
    finally { setBusy(false); }
  }

  async function removeStudent(studentId: string) {
    if (!confirm("Remove this student from the selected Halaqah? Their memorisation and recitation history will be preserved.")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/halaqahs/" + activeHalaqah + "/members", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ studentId }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not remove student.");
      setNotice("Student removed from this Halaqah."); await load(); setReportReload((value) => value + 1);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not remove student."); }
    finally { setBusy(false); }
  }

  const current = halaqahs.find((item) => item.id === activeHalaqah);
  const availableStudents = students.filter((student) => !current?.members.some((member) => member.student.id === student.id));

  return (
    <div className="lux-page mx-auto max-w-6xl space-y-6">
      <header><p className="text-xs font-semibold uppercase tracking-widest text-gold">Qur'an Academy · Administration</p><h1 className="mt-1 font-display text-3xl font-semibold text-deep"><T k="Halaqah Management" /></h1><p className="mt-2 max-w-2xl text-sm text-ink/60">Create learning circles, assign teachers and place students. Removing a placement never deletes a student's learning history.</p></header>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-emerald/5 px-4 py-3 text-sm text-emerald">{notice}</p>}
      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <form onSubmit={createHalaqah} className="rounded-2xl border border-deep/10 bg-white p-5 shadow-card">
          <h2 className="font-display text-lg font-semibold text-deep">Create a Halaqah</h2>
          <label className="mt-4 block text-xs font-semibold text-deep">Halaqah name<input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder={translateT("e.g. Morning Hifdh Circle", lang)} className="mt-1 min-h-11 w-full rounded-xl border border-deep/15 px-3 text-sm" /></label>
          <label className="mt-3 block text-xs font-semibold text-deep">Teacher<select required value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-deep/15 px-3 text-sm"><option value="">Select teacher</option>{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name} · {teacher.email}</option>)}</select></label>
          <button disabled={busy || !name.trim() || !teacherId} className="mt-4 min-h-11 rounded-xl bg-deep px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Create Halaqah"}</button>
        </form>
        <section className="rounded-2xl border border-deep/10 bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold text-deep">Learning circles</h2><span className="text-xs text-ink/50">{halaqahs.length} Halaqah(s)</span></div>
          {loading ? <p className="mt-4 text-sm text-ink/50">Loading…</p> : halaqahs.length === 0 ? <p className="mt-4 text-sm text-ink/50">No Halaqah created yet.</p> : <div className="mt-4 space-y-2">{halaqahs.map((item) => <button key={item.id} onClick={() => setActiveHalaqah(item.id)} className={"w-full rounded-xl border p-3 text-left " + (activeHalaqah === item.id ? "border-gold bg-cream" : "border-deep/10")}><span className="block font-semibold text-deep">{item.name}</span><span className="mt-1 block text-xs text-ink/55">{item.teacher.name} · {item._count.members} student(s)</span></button>)}</div>}
        </section>
      </div>
      {current && <section className="rounded-2xl border border-deep/10 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-widest text-gold">Selected Halaqah</p><h2 className="mt-1 font-display text-xl font-semibold text-deep">{current.name}</h2></div><label className="text-xs font-semibold text-deep">Assigned teacher<select disabled={busy} value={current.teacher.id} onChange={(e) => void updateTeacher(current.id, e.target.value)} className="mt-1 min-h-10 rounded-xl border border-deep/15 px-3 text-sm">{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</select></label></div>
        <form onSubmit={assignStudents} className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"><label className="text-xs font-semibold text-deep">Add students (multi-select)<select multiple value={selectedStudents} onChange={(e) => setSelectedStudents(Array.from(e.target.selectedOptions, (option) => option.value))} className="mt-1 min-h-32 w-full rounded-xl border border-deep/15 px-3 py-2 text-sm">{availableStudents.map((student) => <option key={student.id} value={student.id}>{student.name} · {student.email}</option>)}</select></label><button disabled={busy || !selectedStudents.length} className="min-h-11 rounded-xl bg-emerald px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">Place selected</button></form>
        <div className="mt-5"><h3 className="font-semibold text-deep">Current students ({current.members.length})</h3>{current.members.length ? <div className="mt-2 divide-y divide-deep/10">{current.members.map((member) => <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold text-deep">{member.student.name}</p><p className="text-xs text-ink/50">{member.student.email}</p></div><button disabled={busy} onClick={() => void removeStudent(member.student.id)} className="min-h-9 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 disabled:opacity-50">Remove placement</button></div>)}</div> : <p className="mt-2 text-sm text-ink/50">No students placed in this Halaqah yet.</p>}</div>
      </section>}
      <p className="text-xs text-ink/45">A student can be enrolled in more than one Halaqah. Teacher review access follows the assigned Halaqah memberships.</p>
    </div>
  );
}
