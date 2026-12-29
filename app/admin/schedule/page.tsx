"use client";
import T from "@/components/dashboard/T";

import { useEffect, useState } from "react";
import { Badge } from "@/components/dashboard/UI";
export const dynamic = "force-dynamic";

type ScheduleEntry = {
  id: string;
  title: string;
  type: string;
  startDateTime: string;
  endDateTime: string | null;
  program: { name: string } | null;
  programLevel: { name: string } | null;
  course: { title: string } | null;
};

type Program = { id: string; name: string };

const TYPE_OPTIONS = [
  "COURSE_START",
  "COURSE_END",
  "LEVEL_START",
  "LEVEL_END",
  "LIVE_CLASS",
  "EXAM",
  "QUIZ",
  "LESSON_RELEASE",
  "DEADLINE",
  "ORIENTATION",
  "REVISION",
  "EVENT",
];

export default function AdminSchedulePage() {
  const [entries, setEntries] = useState<ScheduleEntry[] | null>(null);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [type, setType] = useState("EVENT");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [programId, setProgramId] = useState("");
  const [description, setDescription] = useState("");

  async function load() {
    const res = await fetch("/api/admin/schedule");
    const data = await res.json();
    setEntries(data.schedules ?? []);
  }

  useEffect(() => {
    load();
    fetch("/api/admin/programs")
      .then((r) => r.json())
      .then((d) => setPrograms((d.programs ?? []).map((p: any) => ({ id: p.id, name: p.name }))));
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await fetch("/api/admin/schedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        type,
        startDateTime: start,
        endDateTime: end || undefined,
        programId: programId || undefined,
        description: description || undefined,
      }),
    });
    setSaving(false);
    setShowForm(false);
    setTitle("");
    setStart("");
    setEnd("");
    setProgramId("");
    setDescription("");
    await load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this schedule entry?")) return;
    await fetch(`/api/admin/schedule/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="lux-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gold">Admin</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-deep"><T k="Scheduling" /></h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/60">
            Dated entries — course windows, level windows, live classes, deadlines, events. Not a weekly
            timetable.
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="focus-ring rounded-full bg-gold px-6 py-3 text-sm font-semibold text-deep hover:bg-goldLight"
        >
          {showForm ? "Cancel" : "+ New Entry"}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={create}
          className="mt-6 max-w-2xl space-y-5 rounded-xl2 border border-deep/10 bg-white p-6 shadow-card"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Level 1 Orientation"
              className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
              >
                {TYPE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">Program</label>
              <select
                value={programId}
                onChange={(e) => setProgramId(e.target.value)}
                className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
              >
                <option value="">None</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">Starts</label>
              <input
                type="datetime-local"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                required
                className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
                Ends (optional)
              </label>
              <input
                type="datetime-local"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            />
          </div>
          <button
            disabled={saving}
            className="focus-ring rounded-full bg-gold px-6 py-3 text-sm font-semibold text-deep hover:bg-goldLight disabled:opacity-60"
          >
            {saving ? "Saving…" : "Create Entry"}
          </button>
        </form>
      )}

      <div className="mt-8 space-y-2">
        {entries === null && <p className="text-sm text-ink/50">Loading…</p>}
        {entries?.length === 0 && (
          <p className="rounded-xl2 border border-dashed border-deep/15 bg-white p-8 text-center text-sm text-ink/50">
            Nothing scheduled yet.
          </p>
        )}
        {entries?.map((e) => (
          <div
            key={e.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl2 border border-deep/10 bg-white p-4 shadow-card"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-medium text-deep">{e.title}</span>
                <Badge tone="neutral">{e.type.replaceAll("_", " ")}</Badge>
              </div>
              <p className="mt-1 text-xs text-ink/50">
                {new Date(e.startDateTime).toLocaleString()}
                {e.program ? ` · ${e.program.name}` : ""}
                {e.programLevel ? ` · ${e.programLevel.name}` : ""}
                {e.course ? ` · ${e.course.title}` : ""}
              </p>
            </div>
            <button
              onClick={() => remove(e.id)}
              className="focus-ring rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
