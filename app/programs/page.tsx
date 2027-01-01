import T from "@/components/dashboard/T";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const metadata = { title: "Programs — Assurawy Islamic Media" };

export default async function ProgramsPage() {
  const programs = await prisma.program.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { createdAt: "desc" },
    include: {
      levels: { where: { status: "PUBLISHED" }, select: { id: true } },
      _count: { select: { enrollments: true } },
    },
  });

  return (
    <>
      <section className="bg-deep py-16 text-cream">
        <div className="lux-page mx-auto max-w-5xl px-5 text-center md:px-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-gold">Academic Programs</p>
          <h1 className="mt-3 font-display text-4xl font-semibold"><T k="Structured Islamic Academy Programs" /></h1>
          <p className="lux-page mx-auto mt-4 max-w-2xl text-cream/80">
            A complete, level-by-level path from enrollment to program completion — each level building on
            the one before it, much like a traditional sanad.
          </p>
        </div>
      </section>

      <section className="lux-page mx-auto max-w-5xl px-5 py-16 md:px-8">
        <div className="grid gap-6 sm:grid-cols-2">
          {programs.map((p) => (
            <Link
              key={p.id}
              href={`/programs/${p.id}`}
              className="focus-ring rounded-xl2 border border-deep/10 bg-white p-7 shadow-card transition hover:border-emerald/30"
            >
              <span className="rounded-full bg-emerald/10 px-3 py-1 text-xs font-semibold text-emerald">
                {p.levels.length} Level{p.levels.length === 1 ? "" : "s"}
              </span>
              <h2 className="mt-3 font-display text-xl font-semibold text-deep">{p.name}</h2>
              {p.shortDescription && <p className="mt-2 text-sm leading-relaxed text-ink/70">{p.shortDescription}</p>}
              <p className="mt-4 text-xs font-medium uppercase tracking-wide text-gold">
                {p.durationValue ? `${p.durationValue} ${p.durationUnit?.toLowerCase()} · ` : ""}
                {p._count.enrollments} enrolled
              </p>
            </Link>
          ))}

          {programs.length === 0 && (
            <p className="col-span-2 text-center text-sm text-ink/50">
              New programs are being prepared — check back soon.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
