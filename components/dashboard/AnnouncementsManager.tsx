"use client";

import { useCallback, useEffect, useState } from "react";

type Announcement = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  author: { name: string; role: string };
};

export default function AnnouncementsManager({ roleLabel }: { roleLabel: string }) {
  const [items, setItems] = useState<Announcement[] | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/announcements", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load announcements.");
      setItems(Array.isArray(data.announcements) ? data.announcements : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load announcements.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (posting) return;
    setPosting(true);
    setError(null);
    try {
      const res = await fetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), body: body.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not post the announcement.");
      setTitle("");
      setBody("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post the announcement.");
    } finally {
      setPosting(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-5xl">
      <div className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">{roleLabel} workspace</p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-deep">Announcements</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/60">
          Share important academy updates with students and colleagues.
        </p>
      </div>

      {error && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="font-semibold underline underline-offset-2">Try again</button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="premium-card max-w-2xl space-y-4 p-5 sm:p-7">
        <div>
          <label htmlFor="announcement-title" className="mb-1.5 block text-sm font-semibold text-deep">Title</label>
          <input id="announcement-title" required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)}
            className="focus-ring w-full rounded-xl border border-deep/15 bg-white px-4 py-3 text-sm" placeholder="A clear, concise headline" />
        </div>
        <div>
          <label htmlFor="announcement-body" className="mb-1.5 block text-sm font-semibold text-deep">Message</label>
          <textarea id="announcement-body" required maxLength={10000} rows={5} value={body} onChange={(e) => setBody(e.target.value)}
            className="focus-ring w-full rounded-xl border border-deep/15 bg-white px-4 py-3 text-sm leading-6" placeholder="Write your announcement..." />
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={posting || !title.trim() || !body.trim()}
            className="focus-ring rounded-xl bg-emerald-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-55">
            {posting ? "Publishing..." : "Publish announcement"}
          </button>
        </div>
      </form>

      <div className="mt-9">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold text-deep">Recent announcements</h2>
          {!loading && items && <span className="rounded-full bg-emerald-900/5 px-3 py-1 text-xs font-semibold text-emerald-900">{items.length} updates</span>}
        </div>
        {loading ? (
          <div aria-label="Loading announcements" aria-busy="true" className="space-y-3">
            {[1, 2, 3].map((item) => <div key={item} className="premium-card space-y-3 p-5"><div className="luxury-skeleton h-4 w-2/5 rounded" /><div className="luxury-skeleton h-3 w-1/4 rounded" /><div className="luxury-skeleton h-3 w-full rounded" /><div className="luxury-skeleton h-3 w-4/5 rounded" /></div>)}
          </div>
        ) : items?.length ? (
          <div className="space-y-3">
            {items.map((announcement) => (
              <article key={announcement.id} className="premium-card p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h3 className="font-display text-lg font-semibold text-deep">{announcement.title}</h3>
                  <time dateTime={announcement.createdAt} className="text-xs text-ink/50">
                    {new Date(announcement.createdAt).toLocaleDateString()}
                  </time>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-ink/70">{announcement.body}</p>
                <p className="mt-4 text-xs font-medium text-ink/45">Posted by {announcement.author?.name || "Academy team"}</p>
              </article>
            ))}
          </div>
        ) : (
          <div className="premium-card flex flex-col items-center px-6 py-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-900/5 text-xl text-emerald-900">✦</div>
            <h3 className="font-semibold text-deep">No announcements yet</h3>
            <p className="mt-1 max-w-sm text-sm text-ink/55">Published updates will appear here for your team and students.</p>
          </div>
        )}
      </div>
    </section>
  );
}
