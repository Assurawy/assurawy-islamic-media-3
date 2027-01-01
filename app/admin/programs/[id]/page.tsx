"use client";

import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import { Badge, StatCard } from "@/components/dashboard/UI";
export const dynamic = "force-dynamic";

type Course = {
  id: string;
  title: string;
  slug: string;
  published: boolean;
  priceKobo: number;
};

type ProgramCourse = {
  id: string;
  courseId: string;
  required: boolean;
  order: number;
  course: Course;
  prerequisites: { id: string; prerequisite: { id: string; course: { title: string } } }[];
};

type Level = {
  id: string;
  name: string;
  order: number;
  description: string | null;
  durationValue: number | null;
  durationUnit: string | null;
  startDate: string | null;
  endDate: string | null;
  requireAllRequiredCourses: boolean;
  minimumCompletionPercentage: number;
  certificatesEnabled: boolean;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  programCourses: ProgramCourse[];
  _count: { levelProgress: number };
};

type ProgramDetail = {
  id: string;
  name: string;
  shortDescription: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  durationValue: number | null;
  durationUnit: string | null;
  levels: Level[];
  _count: { enrollments: number };
};

const STATUS_TONE: Record<string, "gold" | "emerald" | "neutral"> = {
  DRAFT: "gold",
  PUBLISHED: "emerald",
  ARCHIVED: "neutral",
};

export default function ProgramBuilderPage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const { lang } = useLanguage();
  const programId = params.id;
  const [program, setProgram] = useState<ProgramDetail | null>(null);
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [busy, setBusy] = useState(false);
  const [newLevelName, setNewLevelName] = useState("");
  const [assignFor, setAssignFor] = useState<string | null>(null); // levelId currently showing the "assign course" row
  const [assignCourseId, setAssignCourseId] = useState("");
  const [assignRequired, setAssignRequired] = useState(true);
  const [prereqEditorFor, setPrereqEditorFor] = useState<string | null>(null); // programCourseId

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/programs/${programId}`);
    const data = await res.json();
    setProgram(data.program ?? null);
  }, [programId]);

  useEffect(() => {
    load();
    fetch("/api/admin/courses")
      .then((r) => r.json())
      .then((d) => setAllCourses((d.courses ?? []).map((c: any) => ({ id: c.id, title: c.title, slug: c.slug, published: c.published, priceKobo: c.priceKobo ?? 0 }))));
  }, [load]);

  async function patchProgram(data: Record<string, unknown>) {
    setBusy(true);
    await fetch(`/api/admin/programs/${programId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    await load();
    setBusy(false);
  }

  async function addLevel(e: React.FormEvent) {
    e.preventDefault();
    if (!newLevelName.trim()) return;
    setBusy(true);
    await fetch(`/api/admin/programs/${programId}/levels`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newLevelName }),
    });
    setNewLevelName("");
    await load();
    setBusy(false);
  }

  async function patchLevel(levelId: string, data: Record<string, unknown>) {
    setBusy(true);
    await fetch(`/api/admin/programs/${programId}/levels/${levelId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    await load();
    setBusy(false);
  }

  async function deleteLevel(levelId: string) {
    if (!confirm("Delete this level? This only works if no student has reached it yet.")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/programs/${programId}/levels/${levelId}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) alert(data.error || "Could not delete level.");
    await load();
    setBusy(false);
  }

  async function moveLevel(level: Level, direction: -1 | 1) {
    if (!program) return;
    const sorted = [...program.levels].sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((l) => l.id === level.id);
    const swapWith = sorted[idx + direction];
    if (!swapWith) return;
    setBusy(true);
    // Swap orders via two PATCH calls. Route through a temporary order to
    // dodge the @@unique([programId, order]) constraint on the middle step.
    await fetch(`/api/admin/programs/${programId}/levels/${level.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order: -1 }),
    });
    await fetch(`/api/admin/programs/${programId}/levels/${swapWith.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order: level.order }),
    });
    await fetch(`/api/admin/programs/${programId}/levels/${level.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order: swapWith.order }),
    });
    await load();
    setBusy(false);
  }

  async function assignCourse(levelId: string) {
    if (!assignCourseId) return;
    setBusy(true);
    const res = await fetch(`/api/admin/programs/${programId}/levels/${levelId}/courses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId: assignCourseId, required: assignRequired }),
    });
    const data = await res.json();
    if (!res.ok) alert(data.error || "Could not assign course.");
    setAssignFor(null);
    setAssignCourseId("");
    setAssignRequired(true);
    await load();
    setBusy(false);
  }

  async function removeCourse(levelId: string, programCourseId: string) {
    if (!confirm("Remove this course from the level? The course itself is not deleted.")) return;
    setBusy(true);
    await fetch(`/api/admin/programs/${programId}/levels/${levelId}/courses/${programCourseId}`, {
      method: "DELETE",
    });
    await load();
    setBusy(false);
  }

  async function toggleRequired(levelId: string, pc: ProgramCourse) {
    setBusy(true);
    await fetch(`/api/admin/programs/${programId}/levels/${levelId}/courses/${pc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ required: !pc.required }),
    });
    await load();
    setBusy(false);
  }

  async function savePrerequisites(levelId: string, programCourseId: string, ids: string[]) {
    setBusy(true);
    await fetch(`/api/admin/programs/${programId}/levels/${levelId}/courses/${programCourseId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prerequisiteProgramCourseIds: ids }),
    });
    setPrereqEditorFor(null);
    await load();
    setBusy(false);
  }

  if (!program) return <p className="text-sm text-ink/50"><T k="Loading…" /></p>;

  const sortedLevels = [...program.levels].sort((a, b) => a.order - b.order);
  const allProgramCourses = sortedLevels.flatMap((l) => l.programCourses.map((pc) => ({ ...pc, levelName: l.name })));

  return (
    <div className="lux-page">
      <Link href="/admin/programs" className="text-sm font-semibold text-emerald hover:underline">
        ← All Programs
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-3xl font-semibold text-deep">{program.name}</h1>
            <Badge tone={STATUS_TONE[program.status]}>{program.status}</Badge>
          </div>
          {program.shortDescription && <p className="mt-2 max-w-2xl text-sm text-ink/60">{program.shortDescription}</p>}
        </div>
        <div className="flex gap-2">
          <Link
            href={`/admin/programs/${programId}/enrollments`}
            className="focus-ring rounded-full border border-deep/15 px-5 py-2.5 text-sm font-semibold text-deep hover:bg-sand"
          >
            View Students
          </Link>
          {program.status !== "PUBLISHED" && (
            <button
              disabled={busy}
              onClick={() => patchProgram({ status: "PUBLISHED" })}
              className="focus-ring rounded-full bg-gold px-5 py-2.5 text-sm font-semibold text-deep hover:bg-goldLight disabled:opacity-60"
            >
              Publish
            </button>
          )}
          {program.status === "PUBLISHED" && (
            <button
              disabled={busy}
              onClick={() => patchProgram({ status: "ARCHIVED" })}
              className="focus-ring rounded-full border border-deep/15 px-5 py-2.5 text-sm font-semibold text-deep hover:bg-sand"
            >
              Archive
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatCard label="Levels" value={program.levels.length} />
        <StatCard label="Enrolled Students" value={program._count.enrollments} />
        <StatCard
          label="Duration"
          value={program.durationValue ? `${program.durationValue} ${program.durationUnit?.toLowerCase()}` : "—"}
        />
      </div>

      {/* Add level */}
      <form onSubmit={addLevel} className="mt-8 flex gap-2">
        <input
          value={newLevelName}
          onChange={(e) => setNewLevelName(e.target.value)}
          placeholder={translateT("e.g. Level 1, or Foundation", lang)}
          className="focus-ring w-full max-w-xs rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
        />
        <button
          disabled={busy}
          className="focus-ring shrink-0 rounded-full bg-emerald px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald/90 disabled:opacity-60"
        >
          + Add Level
        </button>
      </form>

      <div className="mt-6 space-y-5">
        {sortedLevels.length === 0 && (
          <p className="rounded-xl2 border border-dashed border-deep/15 bg-white p-8 text-center text-sm text-ink/50">
            No levels yet. Add Level 1 above to start building the roadmap.
          </p>
        )}

        {sortedLevels.map((level, i) => (
          <div key={level.id} className="rounded-xl2 border border-deep/10 bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="flex flex-col">
                  <button
                    disabled={i === 0 || busy}
                    onClick={() => moveLevel(level, -1)}
                    className="focus-ring text-ink/40 hover:text-deep disabled:opacity-20"
                    aria-label="Move level up"
                  >
                    ▲
                  </button>
                  <button
                    disabled={i === sortedLevels.length - 1 || busy}
                    onClick={() => moveLevel(level, 1)}
                    className="focus-ring text-ink/40 hover:text-deep disabled:opacity-20"
                    aria-label="Move level down"
                  >
                    ▼
                  </button>
                </div>
                <input
                  defaultValue={level.name}
                  onBlur={(e) => e.target.value !== level.name && patchLevel(level.id, { name: e.target.value })}
                  className="focus-ring rounded-lg border border-transparent px-2 py-1 font-display text-lg font-semibold text-deep hover:border-deep/15"
                />
                <Badge tone={STATUS_TONE[level.status]}>{level.status}</Badge>
              </div>
              <div className="flex gap-2">
                <button
                  disabled={busy}
                  onClick={() => patchLevel(level.id, { certificatesEnabled: !level.certificatesEnabled })}
                  aria-label={level.certificatesEnabled ? "Pause level certificates" : "Resume level certificates"}
                  className={`focus-ring rounded-full border px-3 py-1.5 text-xs font-semibold ${level.certificatesEnabled ? "border-emerald/30 text-emerald hover:bg-emerald/5" : "border-gold/40 text-deep hover:bg-gold/10"}`}
                >
                  {level.certificatesEnabled ? "Pause certificates" : "Resume certificates"}
                </button>
                {level.status !== "PUBLISHED" && (
                  <button
                    disabled={busy}
                    onClick={() => patchLevel(level.id, { status: "PUBLISHED" })}
                    className="focus-ring rounded-full border border-emerald/30 px-3 py-1.5 text-xs font-semibold text-emerald hover:bg-emerald/5"
                  >
                    Publish
                  </button>
                )}
                <button
                  disabled={busy}
                  onClick={() => deleteLevel(level.id)}
                  className="focus-ring rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
              <p className="mt-2 text-xs text-ink/55">
                Level certificates: <strong>{level.certificatesEnabled ? "Enabled" : "Paused"}</strong>.
                Pausing affects new level certificates only; student learning and progress continue.
              </p>
            </div>

            {/* Level scheduling + completion rule */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-ink/40">
                  Duration
                </label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    defaultValue={level.durationValue ?? ""}
                    onBlur={(e) => patchLevel(level.id, { durationValue: e.target.value || null })}
                    className="focus-ring w-16 rounded-lg border border-deep/15 px-2 py-1.5 text-xs"
                  />
                  <select
                    defaultValue={level.durationUnit ?? "MONTHS"}
                    onChange={(e) => patchLevel(level.id, { durationUnit: e.target.value })}
                    className="focus-ring rounded-lg border border-deep/15 px-1 py-1.5 text-xs"
                  >
                    <option value="MONTHS">mo</option>
                    <option value="WEEKS">wk</option>
                    <option value="YEARS">yr</option>
                    <option value="DAYS">d</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-ink/40">
                  Start date
                </label>
                <input
                  type="date"
                  defaultValue={level.startDate?.slice(0, 10) ?? ""}
                  onBlur={(e) => patchLevel(level.id, { startDate: e.target.value || null })}
                  className="focus-ring w-full rounded-lg border border-deep/15 px-2 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-ink/40">
                  End date
                </label>
                <input
                  type="date"
                  defaultValue={level.endDate?.slice(0, 10) ?? ""}
                  onBlur={(e) => patchLevel(level.id, { endDate: e.target.value || null })}
                  className="focus-ring w-full rounded-lg border border-deep/15 px-2 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-ink/40">
                  Completion rule
                </label>
                <select
                  defaultValue={level.requireAllRequiredCourses ? "ALL" : "PERCENT"}
                  onChange={(e) => patchLevel(level.id, { requireAllRequiredCourses: e.target.value === "ALL" })}
                  className="focus-ring w-full rounded-lg border border-deep/15 px-2 py-1.5 text-xs"
                >
                  <option value="ALL">All required courses</option>
                  <option value="PERCENT">Min. % of required</option>
                </select>
              </div>
            </div>
            {!level.requireAllRequiredCourses && (
              <div className="mt-2 max-w-[220px]">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-ink/40">
                  Minimum % required
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={level.minimumCompletionPercentage}
                  onBlur={(e) => patchLevel(level.id, { minimumCompletionPercentage: e.target.value })}
                  className="focus-ring w-full rounded-lg border border-deep/15 px-2 py-1.5 text-xs"
                />
              </div>
            )}

            {/* Courses in this level */}
            <div className="mt-5 space-y-2">
              {level.programCourses.length === 0 && (
                <p className="text-xs text-ink/45"><T k="No courses assigned yet." /></p>
              )}
              {level.programCourses
                .sort((a, b) => a.order - b.order)
                .map((pc) => (
                  <div key={pc.id} className="rounded-lg border border-deep/10 bg-sand/40 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-deep">{pc.course.title}</span>
                        <Badge tone={pc.required ? "emerald" : "neutral"}>
                          {pc.required ? "Required" : "Elective"}
                        </Badge>
                        {pc.course.priceKobo > 0 && <Badge tone="gold">Paid</Badge>}
                        {pc.prerequisites.length > 0 && (
                          <Badge tone="neutral">
                            🔒 needs {pc.prerequisites.map((p) => p.prerequisite.course.title).join(", ")}
                          </Badge>
                        )}
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => toggleRequired(level.id, pc)}
                          className="focus-ring rounded-full border border-deep/15 px-2.5 py-1 text-[11px] font-semibold text-deep hover:bg-white"
                        >
                          Mark {pc.required ? "Elective" : "Required"}
                        </button>
                        <button
                          onClick={() => setPrereqEditorFor(prereqEditorFor === pc.id ? null : pc.id)}
                          className="focus-ring rounded-full border border-deep/15 px-2.5 py-1 text-[11px] font-semibold text-deep hover:bg-white"
                        >
                          Prerequisites
                        </button>
                        <button
                          onClick={() => removeCourse(level.id, pc.id)}
                          className="focus-ring rounded-full border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    {prereqEditorFor === pc.id && (
                      <PrerequisiteEditor
                        options={allProgramCourses.filter((c) => c.id !== pc.id)}
                        selected={pc.prerequisites.map((p) => p.prerequisite.id)}
                        onSave={(ids) => savePrerequisites(level.id, pc.id, ids)}
                        onCancel={() => setPrereqEditorFor(null)}
                      />
                    )}
                  </div>
                ))}
            </div>

            {/* Assign a course */}
            {assignFor === level.id ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-emerald/20 bg-emerald/5 p-3">
                <select
                  value={assignCourseId}
                  onChange={(e) => setAssignCourseId(e.target.value)}
                  className="focus-ring rounded-lg border border-deep/15 px-3 py-2 text-sm"
                >
                  <option value="">Select a course…</option>
                  {allCourses
                    .filter((c) => !level.programCourses.some((pc) => pc.courseId === c.id))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                </select>
                <label className="flex items-center gap-1.5 text-xs font-medium text-deep">
                  <input
                    type="checkbox"
                    checked={assignRequired}
                    onChange={(e) => setAssignRequired(e.target.checked)}
                  />
                  Required
                </label>
                <button
                  disabled={busy || !assignCourseId}
                  onClick={() => assignCourse(level.id)}
                  className="focus-ring rounded-full bg-emerald px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald/90 disabled:opacity-50"
                >
                  Add
                </button>
                <button
                  onClick={() => setAssignFor(null)}
                  className="focus-ring text-xs font-medium text-ink/50 hover:text-ink"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAssignFor(level.id)}
                className="focus-ring mt-3 text-sm font-semibold text-emerald hover:underline"
              >
                + Assign a course to this level
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function PrerequisiteEditor({
  options,
  selected,
  onSave,
  onCancel,
}: {
  options: { id: string; course: { title: string }; levelName: string }[];
  selected: string[];
  onSave: (ids: string[]) => void;
  onCancel: () => void;
}) {
  const [picked, setPicked] = useState<string[]>(selected);
  return (
    <div className="lux-page mt-3 rounded-lg border border-deep/10 bg-white p-3">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink/40">
        Must complete before this course:
      </p>
      {options.length === 0 && <p className="text-xs text-ink/45"><T k="No other courses in this program yet." /></p>}
      <div className="max-h-40 space-y-1 overflow-y-auto">
        {options.map((o) => (
          <label key={o.id} className="flex items-center gap-2 text-xs text-deep">
            <input
              type="checkbox"
              checked={picked.includes(o.id)}
              onChange={(e) =>
                setPicked((prev) => (e.target.checked ? [...prev, o.id] : prev.filter((id) => id !== o.id)))
              }
            />
            {o.course.title} <span className="text-ink/40">({o.levelName})</span>
          </label>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <button
          onClick={() => onSave(picked)}
          className="focus-ring rounded-full bg-emerald px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald/90"
        >
          Save
        </button>
        <button onClick={onCancel} className="focus-ring text-[11px] font-medium text-ink/50 hover:text-ink">
          Cancel
        </button>
      </div>
    </div>
  );
}
