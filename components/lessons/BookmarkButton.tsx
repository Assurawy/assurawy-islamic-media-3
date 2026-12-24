"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";

export default function BookmarkButton({ lessonId, courseId, title }: { lessonId: string; courseId: string; title: string }) {
  const [saved, setSaved] = useState(false);
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/user/bookmarks", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null;
        return response.json();
      })
      .then((data) => {
        if (!active || !data) return;
        setAvailable(true);
        setSaved((data.bookmarks ?? []).some((item: { lessonId: string }) => item.lessonId === lessonId));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [lessonId]);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/user/bookmarks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: saved ? "remove" : "add", lessonId, courseId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Unable to update bookmark.");
      setSaved(!saved);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to update bookmark.");
    } finally {
      setBusy(false);
    }
  }

  if (!available) return null;
  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={saved}
      className={`focus-ring inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${saved ? "border-gold/40 bg-gold/10 text-[#8b6b32]" : "border-deep/10 bg-white text-deep hover:border-gold/50"} disabled:opacity-50`}
      title={saved ? "Remove from saved lessons" : "Save this lesson"}>
      {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
      {busy ? "Saving…" : saved ? "Saved" : "Save lesson"}
    </button>
  );
}
