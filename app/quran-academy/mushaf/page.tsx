"use client";

import { useEffect, useState } from "react";

type Chapter = { id: number; name_arabic: string; name_simple: string; verses_count: number; translated_name?: { name: string } };
type Verse = { id: number; verse_number: number; verse_key: string; text_uthmani: string; page_number: number; juz_number: number };
type PageData = { verses?: Verse[]; pagination?: { current_page: number; total_pages: number; next_page: number | null; previous_page: number | null } };

export const dynamic = "force-dynamic";

export default function MushafReaderPage() {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapter, setChapter] = useState(1);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PageData>({});
  const [loadingChapters, setLoadingChapters] = useState(true);
  const [loadingVerses, setLoadingVerses] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/quran/mushaf?resource=chapters", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Could not load Surah list.");
        if (active) setChapters(result.chapters || []);
      })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load the Mushaf."); })
      .finally(() => { if (active) setLoadingChapters(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!chapters.length) return;
    let active = true;
    setLoadingVerses(true);
    setError("");
    fetch("/api/quran/mushaf?resource=verses&chapter=" + chapter + "&page=" + page, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Could not load this Surah.");
        if (active) setData(result);
      })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load verses."); })
      .finally(() => { if (active) setLoadingVerses(false); });
    return () => { active = false; };
  }, [chapters, chapter, page]);

  const selected = chapters.find((item) => item.id === chapter);
  const pagination = data.pagination;

  return (
    <main className="lux-page mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="rounded-3xl bg-[#114B36] px-5 py-7 text-white sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E7C98D]">Qur'an Academy</p>
        <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Al-Mushaf</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/75">Read the Qur'an in Uthmani script. Choose a Surah and move through its pages.</p>
      </header>

      {error && <div role="alert" className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p>{error}</p>{error.includes("not configured") && <p className="mt-2 text-xs">The administrator must add the Quran Foundation production credentials to Vercel server environment variables. Never place the secret in browser code.</p>}</div>}

      <section className="mt-5 flex flex-wrap items-end gap-3 rounded-2xl border border-deep/10 bg-white p-4 shadow-card">
        <label className="min-w-[220px] flex-1 text-xs font-semibold text-deep">Surah
          <select disabled={loadingChapters || !chapters.length} value={chapter} onChange={(event) => { setChapter(Number(event.target.value)); setPage(1); }} className="mt-1 min-h-11 w-full rounded-xl border border-deep/15 bg-white px-3 text-sm">
            {loadingChapters ? <option>Loading Surahs…</option> : chapters.map((item) => <option key={item.id} value={item.id}>{item.id}. {item.name_simple} — {item.translated_name?.name || item.name_arabic}</option>)}
          </select>
        </label>
        <div className="text-xs text-ink/55">{selected ? selected.verses_count + " ayahs" : "Select a Surah"}</div>
      </section>

      <section className="mt-5 overflow-hidden rounded-3xl border border-[#D9CDAF] bg-[#FBF7EB] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9CDAF] px-5 py-3 text-xs text-[#725D34]">
          <span>{selected?.name_arabic || "المصحف الشريف"}</span>
          <span>{pagination ? "Page " + pagination.current_page + " of " + pagination.total_pages : "Uthmani script"}</span>
        </div>
        {loadingVerses ? <div className="p-10 text-center text-sm text-ink/55">Loading Qur'an text…</div> : (
          <div className="min-h-[420px] px-5 py-8 sm:px-10 sm:py-12">
            {chapter !== 1 && chapter !== 9 && page === 1 && <p dir="rtl" className="mb-7 text-center font-serif text-3xl leading-loose text-[#174B37]">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p>}
            <div dir="rtl" lang="ar" className="text-right font-serif text-[1.7rem] leading-[2.3] text-[#173E31] sm:text-3xl sm:leading-[2.4]">
              {data.verses?.map((verse) => <span key={verse.id} className="mx-1">{verse.text_uthmani}<span className="mx-1 inline-flex h-8 min-w-8 items-center justify-center rounded-full border border-[#B79A60] px-1 align-middle text-xs text-[#8A6D36]">{verse.verse_number}</span></span>)}
            </div>
            {!data.verses?.length && !error && <p className="text-center text-sm text-ink/55">No verses returned for this page.</p>}
          </div>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-[#D9CDAF] px-4 py-4">
          <button type="button" disabled={loadingVerses || !pagination?.previous_page} onClick={() => setPage(pagination?.previous_page || 1)} className="min-h-10 rounded-xl border border-[#B79A60] px-4 text-sm font-semibold text-[#725D34] disabled:opacity-40">Previous page</button>
          <span className="text-xs text-[#725D34]">{pagination ? pagination.current_page + " / " + pagination.total_pages : "—"}</span>
          <button type="button" disabled={loadingVerses || !pagination?.next_page} onClick={() => setPage(pagination?.next_page || page)} className="min-h-10 rounded-xl bg-[#114B36] px-4 text-sm font-semibold text-white disabled:opacity-40">Next page</button>
        </div>
      </section>
      <p className="mt-4 text-xs leading-relaxed text-ink/45">Qur'an text is served from Quran Foundation's Content API. This reader requires server-side API credentials and an internet connection; no Quran text or credentials are stored in the browser.</p>
    </main>
  );
}
