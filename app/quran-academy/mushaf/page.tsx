"use client";

import T from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useState } from "react";

type Verse = { id: number; chapter_id: number; verse_number: number; verse_key: string; text_uthmani: string; page_number: number; juz_number: number };
type PageData = { verses?: Verse[] };

export const dynamic = "force-dynamic";

export default function MushafReaderPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PageData>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetch("/api/quran/mushaf?page=" + page, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Could not load this Mushaf page.");
        if (active) setData(result);
      })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load the Mushaf."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page]);

  const verses = data.verses || [];
  const juz = verses[0]?.juz_number;

  return (
    <main className="lux-page mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="rounded-3xl bg-[#114B36] px-5 py-7 text-white sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E7C98D]">Qur'an Academy</p>
        <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Al-Mushaf</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/75">Read the Qur'an in Uthmani script using the standard 604-page Madani Mushaf layout.</p>
      </header>

      {error && <div role="alert" className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p><T k={error} /></p>{error.includes("not configured") && <p className="mt-2 text-xs">The administrator must add Quran Foundation production credentials to Vercel server environment variables. Never place the secret in browser code.</p>}</div>}

      <section className="mt-5 flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-deep/10 bg-white p-4 shadow-card">
        <label className="min-w-[180px] flex-1 text-xs font-semibold text-deep"><T k="Mushaf page" />
          <select value={page} onChange={(event) => setPage(Number(event.target.value))} className="mt-1 min-h-11 w-full rounded-xl border border-deep/15 bg-white px-3 text-sm">
            {Array.from({ length: 604 }, (_, index) => index + 1).map((number) => <option key={number} value={number}>Page {number}</option>)}
          </select>
        </label>
        <div className="text-xs text-ink/55">{juz ? "Juz " + juz : "Madani Mushaf · 604 pages"}</div>
      </section>

      <section className="mt-5 overflow-hidden rounded-3xl border border-[#D9CDAF] bg-[#FBF7EB] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9CDAF] px-5 py-3 text-xs text-[#725D34]">
          <span>المصحف الشريف</span><span><T k="Page" /> {page} / 604</span>
        </div>
        {loading ? <div className="p-10 text-center text-sm text-ink/55">Loading Qur'an page…</div> : (
          <div className="min-h-[520px] px-5 py-8 sm:px-10 sm:py-12">
            <div dir="rtl" lang="ar" className="text-right font-serif text-[1.7rem] leading-[2.3] text-[#173E31] sm:text-3xl sm:leading-[2.4]">
              {verses.map((verse) => <span key={verse.id}>
                {verse.verse_number === 1 && verse.chapter_id !== 1 && verse.chapter_id !== 9 && <span className="mx-1 inline-block w-full text-center text-2xl leading-loose">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</span>}
                <span className="mx-1">{verse.text_uthmani}<span className="mx-1 inline-flex h-8 min-w-8 items-center justify-center rounded-full border border-[#B79A60] px-1 align-middle text-xs text-[#8A6D36]">{verse.verse_number}</span></span>
              </span>)}
            </div>
            {!verses.length && !error && <p className="text-center text-sm text-ink/55"><T k="No verses returned for this page." /></p>}
          </div>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-[#D9CDAF] px-4 py-4">
          <button type="button" disabled={loading || page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="min-h-10 rounded-xl border border-[#B79A60] px-4 text-sm font-semibold text-[#725D34] disabled:opacity-40"><T k="Previous page" /></button>
          <span className="text-xs text-[#725D34]">{page} / 604</span>
          <button type="button" disabled={loading || page >= 604} onClick={() => setPage((value) => Math.min(604, value + 1))} className="min-h-10 rounded-xl bg-[#114B36] px-4 text-sm font-semibold text-white disabled:opacity-40"><T k="Next page" /></button>
        </div>
      </section>
      <p className="mt-4 text-xs leading-relaxed text-ink/45">Qur'an text is served from Quran Foundation's Content API. This reader requires server-side API credentials and an internet connection; no Quran text or credentials are stored in the browser.</p>
    </main>
  );
}
