import T from "@/components/dashboard/T";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
export const dynamic = 'force-dynamic';
export const metadata = { title: "Courses — Assurawy Islamic Media" };

export default async function CoursesPage() {
  const courses = await prisma.course.findMany({
    where: { published: true },
    include: {
      teacher: { select: { name: true } },
      modules: { orderBy: { order: "asc" }, include: { lessons: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <section className="relative overflow-hidden border-b border-gold/20 bg-gradient-to-br from-[#0b241f] via-deep to-[#1c6b4f] py-16 text-cream sm:py-20">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-gold/15 via-transparent to-transparent" />
        <div className="lux-page relative mx-auto max-w-5xl px-5 text-center md:px-8">
          <p className="text-xs font-semibold uppercase tracking-[.22em] text-gold">Learn with purpose</p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-tight sm:text-5xl"><T k="Structured Islamic Courses" /></h1>
          <p className="lux-page mx-auto mt-4 max-w-2xl text-sm leading-7 text-cream/80 sm:text-base">
            Every course is broken into a chain of modules — each one building
            on what came before, much like a sanad carries knowledge forward.
          </p>
        </div>
      </section>

      <section className="lux-page mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 md:px-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-[.18em] text-emerald">Explore the curriculum</p><h2 className="mt-1 font-display text-2xl font-semibold text-deep sm:text-3xl">Available courses</h2></div>
          <span className="rounded-full border border-deep/10 bg-white px-4 py-2 text-xs font-semibold text-ink/65">{courses.length} {courses.length === 1 ? "course" : "courses"}</span>
        </div>
        <div className="space-y-6">
          {courses.map((c) => {
            const totalLessons = c.modules.reduce((s, m) => s + m.lessons.length, 0);
            const price = c.priceKobo > 0 ? `₦${(c.priceKobo / 100).toLocaleString()}` : "Free";
            return (
              <div
                key={c.id}
                id={c.slug}
                className="premium-card scroll-mt-24 overflow-hidden rounded-2xl border border-deep/10 bg-white p-5 shadow-card transition-shadow hover:shadow-xl sm:p-7 md:p-8"
              >
                <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:gap-4">
                  <div>
                    <span className="rounded-full bg-emerald/10 px-3 py-1 text-xs font-semibold text-emerald">
                      {c.level}
                    </span>
                    <span className="ml-2 rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-deep">
                      {price}
                    </span>
                    <h2 className="mt-3 font-display text-2xl font-semibold text-deep">{c.title}</h2>
                    <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-emerald">
                      Instructor · {c.teacher.name} · {c.modules.length} modules · {totalLessons} lessons
                    </p>
                  </div>
                  <Link
                    href={`/courses/${c.id}`}
                    className="focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-deep px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald sm:w-auto"
                  >
                    View Course
                  </Link>
                </div>

                <p className="mt-5 max-w-3xl text-sm leading-7 text-ink/75">{c.description}</p>

                <div className="mt-6 rounded-xl bg-cream/70 p-4 sm:p-5">
                  <p className="mb-4 text-[11px] font-bold uppercase tracking-[.16em] text-emerald">Course learning path</p>
                  <div className="sanad-line space-y-4 pl-8">
                  {c.modules.map((m, i) => (
                    <div key={m.id} className="relative">
                      <span className="absolute -left-8 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-gold bg-cream text-xs font-semibold text-deep">
                        {i + 1}
                      </span>
                      <p className="text-sm font-medium text-deep">{m.title}</p>
                    </div>
                  ))}
                  </div>
                </div>
              </div>
            );
          })}

          {courses.length === 0 && (
            <p className="text-center text-sm text-ink/50">
              New courses are being prepared — check back soon.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
