"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export default function CourseForm({ redirectPrefix }: { redirectPrefix: string }) {
  const router = useRouter();
  const { lang } = useLanguage();
  const [title, setTitle] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState("Foundational");
  const [priceNaira, setPriceNaira] = useState("0");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const priceKobo = Math.max(0, Math.round(Number(priceNaira || 0) * 100));

    const res = await fetch("/api/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, slug, description, level, priceKobo }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setError(data.error || "Could not create the course.");
      setSubmitting(false);
      return;
    }

    router.push(`${redirectPrefix}/${data.course.id}`);
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6 rounded-3xl border border-gold/20 bg-white p-5 shadow-xl shadow-deep/5 sm:p-8">
      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><T k={error} /></p>}

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep"><T k="Course Title" /></label>
        <input
          required
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
          placeholder={translateT("e.g. Introduction to Tafseer", lang)}
          className="focus-ring min-h-12 w-full rounded-xl border border-deep/10 bg-cream/50 px-4 py-3 text-sm transition focus:border-gold focus:bg-white"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
          <T k="URL Slug" />
        </label>
        <input
          required
          value={slug}
          onChange={(e) => {
            setSlug(slugify(e.target.value));
            setSlugTouched(true);
          }}
          className="focus-ring min-h-12 w-full rounded-xl border border-deep/10 bg-cream/50 px-4 py-3 font-mono text-sm transition focus:border-gold focus:bg-white"
        />
        <p className="mt-1 text-xs text-ink/45"><T k="Used in the course URL — must be unique." /></p>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep"><T k="Level" /></label>
        <select
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="focus-ring min-h-12 w-full rounded-xl border border-deep/10 bg-cream/50 px-4 py-3 text-sm transition focus:border-gold focus:bg-white"
        >
          <option>Foundational</option>
          <option>Intermediate</option>
          <option>Advanced</option>
          <option>All Levels</option>
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
          <T k="Price (₦ Naira — leave as 0 for a free course)" />
        </label>
        <input
          type="number"
          min={0}
          step="100"
          value={priceNaira}
          onChange={(e) => setPriceNaira(e.target.value)}
          className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
        />
        <p className="mt-1 text-xs text-ink/45">
          <T k="Paid courses are charged via Paystack at checkout." />
        </p>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep"><T k="Description" /></label>
        <textarea
          required
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="focus-ring inline-flex min-h-12 items-center justify-center rounded-xl bg-gradient-to-r from-deep to-emerald px-7 py-3 text-sm font-bold text-white shadow-lg shadow-deep/15 transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? <T k="Creating…" /> : <T k="Create Course" />}
      </button>
      <p className="text-xs text-ink/45">
        <T k="New courses start unpublished — you can add modules and lessons before making it live." />
      </p>
    </form>
  );
}
