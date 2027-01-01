"use client";
import T from "@/components/dashboard/T";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/dashboard/UI";
export const dynamic = "force-dynamic";

type Program = {
  id: string;
  name: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  durationValue: number | null;
  durationUnit: string | null;
  _count: { levels: number; enrollments: number };
};

const STATUS_TONE: Record<Program["status"], "gold" | "emerald" | "neutral"> = {
  DRAFT: "gold",
  PUBLISHED: "emerald",
  ARCHIVED: "neutral",
};

function slugify(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function AdminProgramsPage() {
  const [programs, setPrograms] = useState<Program[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [durationValue, setDurationValue] = useState("");
  const [durationUnit, setDurationUnit] = useState("MONTHS");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/programs");
    const data = await res.json();
    setPrograms(data.programs ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function removeProgram(program: Program) {
    if (!confirm(`Force delete "${program.name}"? This permanently removes its enrollments and program-level progress. Students' separate course enrollments remain. This cannot be undone.`)) return;
    if (prompt(`Type DELETE to permanently remove "${program.name}":`) !== "DELETE") return;
    setDeletingId(program.id);
    setError("");
    try {
      const res = await fetch(`/api/admin/programs/${program.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmPermanent: true, typedConfirmation: "DELETE" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not delete program.");
        return;
      }
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not connect to server.");
    } finally {
      setDeletingId(null);
    }
  }

  async function createProgram(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await fetch("/api/admin/programs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        slug: slugify(name),
        shortDescription: shortDescription || undefined,
        durationValue: durationValue ? Number(durationValue) : undefined,
        durationUnit: durationValue ? durationUnit : undefined,
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(data.error || "Failed to create program.");
      return;
    }
    setShowForm(false);
    setName("");
    setShortDescription("");
    setDurationValue("");
    await load();
  }

  return (
    <div className="lux-page">
      {error && !showForm && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"><T k={error} /></p>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gold">Admin</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-deep"><T k="Academic Programs" /></h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/60">
            Build structured programs — Diploma, Hifdh, Qur'an &amp; Sunnah — each made up of ordered
            Levels containing your existing courses.
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="focus-ring rounded-full bg-gold px-6 py-3 text-sm font-semibold text-deep hover:bg-goldLight"
        >
          {showForm ? "Cancel" : "+ New Program"}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={createProgram}
          className="mt-6 max-w-2xl space-y-5 rounded-xl2 border border-deep/10 bg-white p-6 shadow-card"
        >
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              Program Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Diploma in Islamic Studies"
              className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              Short Description
            </label>
            <input
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="A structured path through Aqeedah, Fiqh, Hadith, Tafsir and Arabic."
              className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
                Duration
              </label>
              <input
                type="number"
                min={1}
                value={durationValue}
                onChange={(e) => setDurationValue(e.target.value)}
                placeholder="18"
                className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">Unit</label>
              <select
                value={durationUnit}
                onChange={(e) => setDurationUnit(e.target.value)}
                className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
              >
                <option value="MONTHS">Months</option>
                <option value="WEEKS">Weeks</option>
                <option value="YEARS">Years</option>
                <option value="DAYS">Days</option>
              </select>
            </div>
          </div>
          <button
            disabled={saving}
            className="focus-ring rounded-full bg-gold px-6 py-3 text-sm font-semibold text-deep hover:bg-goldLight disabled:opacity-60"
          >
            {saving ? "Creating…" : "Create Program"}
          </button>
        </form>
      )}

      <div className="mt-8 space-y-3">
        {programs === null && <p className="text-sm text-ink/50">Loading…</p>}
        {!error && programs?.length === 0 && (
          <p className="rounded-xl2 border border-dashed border-deep/15 bg-white p-8 text-center text-sm text-ink/50">
            No programs yet. Create your first one above.
          </p>
        )}
        {programs?.map((p) => (
          <article
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl2 border border-deep/10 bg-white p-5 shadow-card transition hover:border-emerald/30"
          >
            <Link href={`/admin/programs/${p.id}`} className="focus-ring min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-semibold text-deep">{p.name}</h2>
                <Badge tone={STATUS_TONE[p.status]}>{p.status}</Badge>
              </div>
              <p className="mt-1 text-xs text-ink/50">
                {p._count.levels} level{p._count.levels === 1 ? "" : "s"} · {p._count.enrollments} enrolled
                {p.durationValue ? ` · ${p.durationValue} ${p.durationUnit?.toLowerCase()}` : ""}
              </p>
              <span className="mt-2 inline-block text-sm font-semibold text-emerald">Open Builder →</span>
            </Link>
            <button
              type="button"
              onClick={() => removeProgram(p)}
              disabled={deletingId === p.id}
              className="focus-ring min-h-10 rounded-full border border-red-300 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              {deletingId === p.id ? "Deleting…" : "Force delete"}
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
