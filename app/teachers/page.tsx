import T from "@/components/dashboard/T";
import { prisma } from "@/lib/prisma";
export const metadata = { title: "Teachers — Assurawy Islamic Media" };
export const dynamic = "force-dynamic";

export default async function TeachersPage() {
  const teachers = await prisma.user.findMany({
    where: { role: "TEACHER" },
    select: {
      id: true,
      name: true,
      bio: true,
      avatarUrl: true,
      _count: { select: { coursesTaught: true } },
    },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <section className="bg-deep py-16 text-cream">
        <div className="lux-page mx-auto max-w-4xl px-5 text-center md:px-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-gold">Teachers</p>
          <h1 className="mt-3 font-display text-4xl font-semibold"><T k="Meet Our Instructors" /></h1>
          <p className="lux-page mx-auto mt-4 max-w-2xl text-cream/80">
            Qualified teachers with verified ijazat, guiding every course and every student.
          </p>
        </div>
      </section>

      <section className="lux-page mx-auto max-w-6xl px-5 py-16 md:px-8">
        {teachers.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {teachers.map((t) => (
              <div key={t.id} className="rounded-xl2 border border-deep/10 bg-white p-6 shadow-card">
                <div className="mb-4 flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-emerald/10 font-display text-lg font-semibold text-emerald">
                  {t.avatarUrl ? (
                    <img src={t.avatarUrl} alt={t.name} className="h-full w-full object-cover" />
                  ) : (
                    t.name.split(" ").slice(-1)[0]?.charAt(0) ?? "T"
                  )}
                </div>
                <h3 className="font-display text-lg font-semibold text-deep">{t.name}</h3>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-gold">
                  {t._count.coursesTaught} course{t._count.coursesTaught === 1 ? "" : "s"} taught
                </p>
                <p className="mt-3 text-sm leading-relaxed text-ink/70">
                  {t.bio || "Qualified instructor at Assurawy Islamic Media."}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center text-sm text-ink/50">No teachers listed yet — check back soon.</p>
        )}
      </section>
    </>
  );
}
