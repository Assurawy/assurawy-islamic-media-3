"use client";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useState } from "react";
import Link from "next/link";
import { uploadFileToStorage } from "@/lib/upload-client";
export const dynamic = "force-dynamic";

type Recitation = {
  id: string;
  audioUrl: string;
  surah: string;
  ayahRange: string;
  feedback: string | null;
  riwayah: string;
  reviewStatus: string;
  notes: { id: string; body: string; audioSecond: number | null; createdAt: string; author?: { name: string } }[];
  submittedAt: string;
};

export default function RecitationPage() {
  const { lang } = useLanguage();
  const [recitations, setRecitations] = useState<Recitation[]>([]);
  const [loading, setLoading] = useState(true);

  const [surah, setSurah] = useState("");
  const [ayahRange, setAyahRange] = useState("");
  const [riwayah, setRiwayah] = useState("Hafs an Asim");
  const [audioUrl, setAudioUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/recitations");
    const data = await res.json().catch(() => ({}));
    setRecitations(data.recitations ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAudioUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { fileUrl } = await uploadFileToStorage(file);
      setAudioUrl(fileUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Audio upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!audioUrl || !surah.trim() || !ayahRange.trim()) {
      setError("Please upload audio and fill in the Surah and Ayah range.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await fetch("/api/recitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audioUrl, surah, ayahRange, riwayah }),
    });
    const data = await res.json().catch(() => ({}));
    setSubmitting(false);
    if (!res.ok) {
      setError(data.error || "Could not submit recitation.");
      return;
    }
    setSurah("");
    setAyahRange("");
    setRiwayah("Hafs an Asim");
    setAudioUrl("");
    load();
  }

  return (
    <section className="lux-page mx-auto max-w-3xl px-5 py-14 md:px-8">
      <p className="text-xs font-semibold uppercase tracking-wide text-gold">Qur'an Academy</p>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="mt-2 font-display text-3xl font-semibold text-deep"><T k="Recitation Submission" /></h1><Link href="/quran-academy/tajweed" className="focus-ring rounded-full border border-emerald/30 px-4 py-2 text-xs font-semibold text-emerald hover:bg-emerald/5">My Tajweed assessments</Link></div>
      <p className="mt-2 max-w-2xl text-sm text-ink/60">
        Record and upload your recitation for tajweed feedback from a teacher.
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-8 space-y-4 rounded-xl2 border border-deep/10 bg-white p-6 shadow-card"
      >
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              Surah
            </label>
            <input
              required
              value={surah}
              onChange={(e) => setSurah(e.target.value)}
              placeholder={translateT("e.g. Al-Baqarah", lang)}
              className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              Ayah Range
            </label>
            <input
              required
              value={ayahRange}
              onChange={(e) => setAyahRange(e.target.value)}
              placeholder={translateT("e.g. 1–10", lang)}
              className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">Riwayah</label>
          <select value={riwayah} onChange={(e) => setRiwayah(e.target.value)} className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm">
            <option>Hafs an Asim</option><option>Warsh an Nafi</option><option>Qalun an Nafi</option><option>Other / not specified</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
            Recitation Audio
          </label>
          {audioUrl ? (
            <div className="flex items-center gap-3">
              <audio src={audioUrl} controls className="h-9 flex-1" preload="metadata" />
              <button
                type="button"
                onClick={() => setAudioUrl("")}
                className="focus-ring shrink-0 text-xs font-semibold text-red-500 hover:text-red-700"
              >
                Remove
              </button>
            </div>
          ) : (
            <label className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full border border-deep/15 bg-white px-4 py-2 text-xs font-semibold text-deep hover:border-gold">
              {uploading ? "Uploading…" : "＋ Upload recitation audio"}
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                disabled={uploading}
                onChange={handleAudioUpload}
              />
            </label>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="focus-ring rounded-full bg-emerald px-6 py-2.5 text-sm font-semibold text-white hover:bg-deep disabled:opacity-60"
        >
          {submitting ? "Submitting…" : "Submit for Review"}
        </button>
      </form>

      <h2 className="mt-12 font-display text-xl font-semibold text-deep">Your Submissions</h2>
      <div className="mt-4 space-y-3">
        {loading ? (
          <p className="text-sm text-ink/50">Loading…</p>
        ) : recitations.length === 0 ? (
          <p className="text-sm text-ink/50">No recitations submitted yet.</p>
        ) : (
          recitations.map((r) => (
            <div key={r.id} className="rounded-xl2 border border-deep/10 bg-white p-5 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-deep">
                  {r.surah} · {r.ayahRange}
                </p>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    r.reviewStatus === "REVIEWED"
                      ? "bg-emerald/10 text-emerald"
                      : r.reviewStatus === "NEEDS_REVISION" ? "bg-amber-100 text-amber-800" : "bg-gold/10 text-gold"
                  }`}
                >
                  {r.reviewStatus === "NEEDS_REVISION" ? "Needs revision" : r.reviewStatus === "REVIEWED" ? "Reviewed" : "Pending review"}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink/50">Riwayah: {r.riwayah || "Hafs an Asim"}</p>
              <audio src={r.audioUrl} controls className="mt-3 w-full" preload="metadata" />
              {r.feedback && (
                <p className="mt-3 rounded-lg bg-emerald/5 px-3 py-2 text-sm text-ink/80">
                  <span className="font-semibold text-emerald">Teacher feedback: </span>
                  {r.feedback}
                </p>
              )}
              {r.notes?.length > 0 && <div className="mt-3 space-y-2">{r.notes.map((note) => <div key={note.id} className="rounded-lg border border-deep/10 px-3 py-2 text-sm"><p className="font-semibold text-emerald">{note.author?.name || "Teacher"}{note.audioSecond !== null ? " · " + Math.floor(note.audioSecond / 60) + ":" + String(note.audioSecond % 60).padStart(2, "0") : ""}</p><p className="mt-1 text-ink/75">{note.body}</p><p className="mt-1 text-[11px] text-ink/40">{new Date(note.createdAt).toLocaleString()}</p></div>)}</div>}
              <p className="mt-2 text-xs text-ink/40">
                Submitted {new Date(r.submittedAt).toLocaleDateString()}
              </p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
