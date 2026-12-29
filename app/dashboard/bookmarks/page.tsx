import T from "@/components/dashboard/T";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/session";
import SavedLessonsList from "@/components/lessons/SavedLessonsList";

export const dynamic = "force-dynamic";
export const metadata = { title: "Saved Lessons & Notes — Assurawy Islamic Media" };

export default async function SavedLessonsPage() {
  const session = await requireRole(["STUDENT"]);
  if (!session) redirect("/login?next=/dashboard/bookmarks");

  return (
    <section className="lux-page mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <div className="rounded-2xl border border-gold/20 bg-gradient-to-br from-deep via-deep to-emerald p-6 text-cream shadow-card sm:p-8">
        <p className="text-[10px] font-bold uppercase tracking-[.2em] text-gold">Your personal library</p>
        <h1 className="mt-2 font-display text-2xl font-semibold sm:text-3xl"><T k="Saved lessons & study notes" /></h1>
        <p className="mt-2 max-w-xl text-sm text-cream/75">Keep important lessons together and write private notes to help you revise.</p>
      </div>
      <SavedLessonsList />
    </section>
  );
}
