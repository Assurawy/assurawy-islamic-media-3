import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, BookMarked, Mic, ClipboardCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { calculateJuzProgress } from "@/lib/quran-reference";

export const dynamic = "force-dynamic";

export default async function QuranProgressPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/quran-academy/progress");
  if (session.role !== "STUDENT") redirect("/");

  const approvedRecitations = await prisma.recitation.findMany({
    where: { studentId: session.sub, reviewStatus: "REVIEWED" },
    select: { surah: true, ayahRange: true },
  });
  const juzProgress = calculateJuzProgress(approvedRecitations);
  const completedVerses = juzProgress.reduce((sum, juz) => sum + juz.completedVerses, 0);
  const totalVerses = juzProgress.reduce((sum, juz) => sum + juz.totalVerses, 0);
  const overallPercent = totalVerses ? Math.round((completedVerses / totalVerses) * 100) : 0;

  return (
    <main className="min-h-screen bg-[#FAF7F0] px-4 py-8 text-[#114B36] sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Link href="/quran-academy" className="text-sm font-semibold text-[#114B36] hover:underline">← Qur'an Academy</Link>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#C59B3B]">Qur'an Academy · My Learning</p>
            <h1 className="mt-1 font-display text-3xl font-bold">My Juz Progress</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">Your coverage updates automatically from recitations approved by your teacher.</p>
          </div>
          <p className="text-2xl font-bold text-[#114B36]">{overallPercent}% <span className="text-sm font-medium text-slate-500">Qur'an coverage</span></p>
        </div>
        <section className="mt-6 rounded-2xl border border-[#C59B3B]/25 bg-white p-5 shadow-sm sm:p-7">
          <div className="h-3 overflow-hidden rounded-full bg-[#EDE7D9]">
            <div className="h-full rounded-full bg-[#114B36]" style={{ width: `${overallPercent}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">{completedVerses.toLocaleString()} of {totalVerses.toLocaleString()} ayahs covered across all 30 Juz.</p>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {juzProgress.map((juz) => (
              <article key={juz.juzNumber} className="rounded-xl border border-[#114B36]/10 bg-[#FAF7F0] p-3">
                <div className="flex items-center justify-between gap-2"><span className="text-sm font-bold">Juz {juz.juzNumber}</span><span className="text-xs font-bold text-[#114B36]">{juz.percent}%</span></div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EDE7D9]"><div className="h-full rounded-full bg-[#114B36]" style={{ width: `${juz.percent}%` }} /></div>
                <p className="mt-1.5 text-[11px] text-slate-500">{juz.completedVerses}/{juz.totalVerses} ayahs</p>
              </article>
            ))}
          </div>
          <p className="mt-5 text-xs text-slate-500">Only teacher-approved recitations count. Pending and returned submissions are excluded, and overlapping approved passages are counted once. This measures approved verse coverage, not formal completion or memorisation certification of a Juz.</p>
        </section>
        <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/quran-academy/mushaf" className="flex items-center gap-3 rounded-xl border border-[#114B36]/10 bg-white p-4 text-sm font-semibold hover:border-[#C59B3B]"><BookOpen className="h-5 w-5" /> Open Mushaf</Link>
          <Link href="/quran-academy/memorization" className="flex items-center gap-3 rounded-xl border border-[#114B36]/10 bg-white p-4 text-sm font-semibold hover:border-[#C59B3B]"><BookMarked className="h-5 w-5" /> Memorisation tracker</Link>
          <Link href="/quran-academy/recitation" className="flex items-center gap-3 rounded-xl border border-[#114B36]/10 bg-white p-4 text-sm font-semibold hover:border-[#C59B3B]"><Mic className="h-5 w-5" /> Submit recitation</Link>
          <Link href="/quran-academy/tajweed" className="flex items-center gap-3 rounded-xl border border-[#114B36]/10 bg-white p-4 text-sm font-semibold hover:border-[#C59B3B]"><ClipboardCheck className="h-5 w-5" /> Tajweed assessments</Link>
        </section>
      </div>
    </main>
  );
}
