"use client";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useState } from "react";
export const dynamic = "force-dynamic";

type Article = {
  id: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  readTimeMinutes: number;
  published: boolean;
  createdAt: string;
};

const emptyForm = { title: "", category: "", excerpt: "", content: "", readTimeMinutes: 5 };

export default function AdminArticlesPage() {
  const { lang } = useLanguage();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/articles");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load articles.");
      setArticles(data.articles ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load articles.");
      setArticles([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/articles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not create article.");
      setForm(emptyForm);
      setShowForm(false);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create article.");
    } finally {
      setSubmitting(false);
    }
  }

  async function togglePublished(a: Article) {
    setError(null);
    try {
      const res = await fetch(`/api/admin/articles/${a.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: !a.published }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not update article.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update article.");
    }
  }

  async function handleDelete(a: Article) {
    if (!confirm(translateT("Delete article {title}? This cannot be undone.", lang).replace("{title}", a.title))) return;
    setError(null);
    try {
      const res = await fetch(`/api/admin/articles/${a.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not delete article.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete article.");
    }
  }

  return (
    <div className="lux-page max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gold"><T k="Content" /></p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-deep"><T k="Articles" /></h1>
        </div>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="focus-ring rounded-full bg-emerald px-5 py-2.5 text-sm font-semibold text-white hover:bg-deep"
        >
          {showForm ? <T k="Cancel" /> : <>+ <T k="New Article" /></>}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="mt-6 space-y-4 rounded-xl2 border border-deep/10 bg-white p-6 shadow-card"
        >
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"><T k={error} /></p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              placeholder={translateT("Title", lang)}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="focus-ring rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            />
            <input
              required
              placeholder={translateT("Category (e.g. Fiqh, Seerah, Tarbiyyah)", lang)}
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="focus-ring rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            />
          </div>
          <textarea
            required
            placeholder={translateT("Short excerpt (shown on cards)", lang)}
            value={form.excerpt}
            onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
            rows={2}
            className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
          />
          <textarea
            required
            placeholder={translateT("Full article content", lang)}
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            rows={8}
            className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
          />
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              <T k="Read time (minutes)" />
            </label>
            <input
              type="number"
              min={1}
              value={form.readTimeMinutes}
              onChange={(e) => setForm({ ...form, readTimeMinutes: Number(e.target.value) })}
              className="focus-ring w-32 rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="focus-ring rounded-full bg-emerald px-6 py-2.5 text-sm font-semibold text-white hover:bg-deep disabled:opacity-60"
          >
            {submitting ? <T k="Publishing…" /> : <T k="Publish Article" />}
          </button>
        </form>
      )}

      <div className="mt-8 space-y-3">
        {loading ? (
          <p className="text-sm text-ink/50"><T k="Loading…" /></p>
        ) : articles.length === 0 ? (
          <p className="text-sm text-ink/50"><T k="No articles yet." /></p>
        ) : (
          articles.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between gap-4 rounded-xl2 border border-deep/10 bg-white p-4 shadow-card"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-deep">{a.title}</p>
                <p className="text-xs text-ink/50">
                  {a.category} · {a.readTimeMinutes} min · <T k={a.published ? "Published" : "Draft"} />
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  onClick={() => togglePublished(a)}
                  className="focus-ring rounded-full border border-deep/15 px-3 py-1.5 text-xs font-semibold text-deep hover:border-emerald"
                >
                  {a.published ? <T k="Unpublish" /> : <T k="Publish" />}
                </button>
                <button
                  onClick={() => handleDelete(a)}
                  className="focus-ring rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <T k="Delete" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
