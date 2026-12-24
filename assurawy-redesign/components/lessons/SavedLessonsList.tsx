"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bookmark, BookOpen, Trash2 } from "lucide-react";

type SavedLesson = { lessonId: string; courseId: string; title: string; savedAt: string; note: string };

export default function SavedLessonsList() {
  const [items, setItems] = useState<SavedLesson[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/user/bookmarks", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load your saved lessons.");
        return response.json();
      })
      .then((data) => {
        const saved: SavedLesson[] = data.bookmarks ?? [];
        setItems(saved);
        setDrafts(Object.fromEntries(saved.map((item) => [item.lessonId, item.note || ""])));
      })
      .catch(() => { setItems([]); setMessage("Saved lessons could not be loaded. Please refresh."); });
  }, []);

  async function update(action: "note" | "remove", item: SavedLesson) {
    setBusyId(item.lessonId);
    setMessage("");
    try {
      const response = await fetch("/api/user/bookmarks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, lessonId: item.lessonId, note: drafts[item.lessonId] ?? "" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Unable to update saved lesson.");
      if (action === "remove") {
        setItems((current) => (current ?? []).filter((saved) => saved.lessonId !== item.lessonId));
      } else {
        setItems((current) => (current ?? []).map((saved) => saved.lessonId === item.lessonId ? { ...saved, note: drafts[item.lessonId] ?? "" } : saved));
        setMessage("Your note has been saved.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update saved lesson.");
    } finally {
      setBusyId(null);
    }
  }

  if (items === null) {
    return <div className="space-y-3" aria-busy="true">{[1,2,3].map((item) => <div key={item} className="premium-card p-5"><div className="luxury-skeleton h-4 w-1/2" /><div className="luxury-skeleton mt-3 h-3 w-1/3" /></div>)}</div>;
  }

  if (items.length === 0) {
    return <div className="premium-card px-6 py-12 text-center"><Bookmark className="mx-auto h-8 w-8 text-gold" /><h2 className="mt-3 font-display text-xl font-semibold text-deep">No saved lessons yet</h2><p className="mt-2 text-sm text-ink/55">Use the Save lesson button while studying to keep important lessons close.</p><Link href="/courses" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-deep px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald"><BookOpen className="h-4 w-4" /> Browse courses</Link></div>;
  }

  return (
    <div className="space-y-4">
      {items.map((item) => (
        <article key={item.lessonId} className="premium-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-gold">Saved lesson</p>
              <h2 className="mt-1 font-display text-lg font-semibold text-deep">{item.title}</h2>
              <p className="mt-1 text-xs text-ink/45">Saved {new Date(item.savedAt).toLocaleDateString()}</p>
            </div>
            <div className="flex items-center gap-2">
              <Link href={`/courses/${item.courseId}/lessons/${item.lessonId}`} className="rounded-lg border border-emerald/20 px-3 py-2 text-xs font-semibold text-emerald hover:bg-emerald/5">Open lesson</Link>
              <button type="button" onClick={() => update("remove", item)} disabled={busyId === item.lessonId} aria-label={`Remove ${item.title} from saved lessons`} className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
          <label className="mt-4 block text-xs font-semibold text-ink/65">Private study note</label>
          <textarea value={drafts[item.lessonId] ?? ""} onChange={(event) => setDrafts((current) => ({ ...current, [item.lessonId]: event.target.value }))} maxLength={1000} rows={2} placeholder="Write a reminder or a point you want to revisit…" className="mt-2 w-full rounded-xl border border-deep/10 bg-cream/50 p-3 text-sm text-deep focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/15" />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[10px] text-ink/40">{(drafts[item.lessonId] ?? "").length}/1000</span>
            <button type="button" onClick={() => update("note", item)} disabled={busyId === item.lessonId || (drafts[item.lessonId] ?? "") === item.note} className="rounded-lg bg-deep px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald disabled:opacity-45">{busyId === item.lessonId ? "Saving…" : "Save note"}</button>
          </div>
        </article>
      ))}
      {message && <p role="status" className="text-sm text-emerald">{message}</p>}
    </div>
  );
}
