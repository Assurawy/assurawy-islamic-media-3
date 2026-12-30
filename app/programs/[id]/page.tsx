import T from "@/components/dashboard/T";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import EnrollButton from "@/components/programs/EnrollButton";
export const dynamic = "force-dynamic";

export default async function ProgramDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const [program, session] = await Promise.all([
    prisma.program.findUnique({
      where: { id: params.id },
      include: {
        levels: {
          where: { status: "PUBLISHED" },
          orderBy: { order: "asc" },
          include: {
            programCourses: {
              orderBy: { order: "asc" },
              include: { course: { select: { title: true, level: true } } },
            },
          },
        },
      },
    }),
    getSession(),
  ]);

  if (!program || program.status !== "PUBLISHED") notFound();

  let myEnrollment = null;
  if (session?.role === "STUDENT") {
    myEnrollment = await prisma.programEnrollment.findUnique({
      where: { studentId_programId: { studentId: session.sub, programId: program.id } },
    });
  }

  return (
    <>
      <section className="bg-deep py-16 text-cream">
        <div className="lux-page mx-auto max-w-5xl px-5 md:px-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-gold"><T k="Academic Program" /></p>
          <h1 className="mt-3 font-display text-4xl font-semibold">{program.name}</h1>
          {program.shortDescription && <p className="mt-4 max-w-2xl text-cream/80">{program.shortDescription}</p>}
          <p className="mt-4 text-sm text-cream/60">
            {program.levels.length} Level{program.levels.length === 1 ? "" : "s"}
            {program.durationValue ? ` · ${program.durationValue} ${program.durationUnit?.toLowerCase()}` : ""}
          </p>
          <div className="mt-6">
            <EnrollButton
              programId={program.id}
              isLoggedIn={Boolean(session)}
              isStudent={session?.role === "STUDENT"}
              alreadyEnrolled={Boolean(myEnrollment)}
            />
          </div>
        </div>
      </section>

      <section className="lux-page mx-auto max-w-5xl px-5 py-16 md:px-8">
        {program.description && (
          <p className="mb-10 max-w-3xl text-sm leading-relaxed text-ink/75">{program.description}</p>
        )}

        <h2 className="font-display text-2xl font-semibold text-deep"><T k="Program Roadmap" /></h2>
        <div className="sanad-line mt-6 space-y-8 pl-8">
          {program.levels.map((level, i) => (
            <div key={level.id} className="relative">
              <span className="absolute -left-8 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-gold bg-cream text-xs font-semibold text-deep">
                {i + 1}
              </span>
              <p className="font-display text-lg font-semibold text-deep">{level.name}</p>
              {level.description && <p className="mt-1 text-sm text-ink/60">{level.description}</p>}
              <ul className="mt-3 space-y-1.5">
                {level.programCourses.map((pc) => (
                  <li key={pc.id} className="flex items-center gap-2 text-sm text-ink/75">
                    <span className={`h-1.5 w-1.5 rounded-full ${pc.required ? "bg-emerald" : "bg-gold"}`} />
                    {pc.course.title}
                    {!pc.required && <span className="text-xs text-ink/40"><T k="(elective)" /></span>}
                  </li>
                ))}
                {level.programCourses.length === 0 && (
                  <li className="text-sm text-ink/40">Courses being finalized.</li>
                )}
              </ul>
            </div>
          ))}

          {program.levels.length === 0 && (
            <p className="text-sm text-ink/50"><T k="Level structure is still being built." /></p>
          )}

          <div className="relative">
            <span className="absolute -left-8 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-gold bg-gold text-xs">
              🎓
            </span>
            <p className="font-display text-lg font-semibold text-deep"><T k="Program Completion" /></p>
            <p className="mt-1 text-sm text-ink/60"><T k="Certificate issued upon completing every level." /></p>
          </div>
        </div>

        {myEnrollment && (
          <div className="mt-10">
            <Link
              href="/dashboard/roadmap"
              className="focus-ring inline-block rounded-full bg-emerald px-6 py-3 text-sm font-semibold text-white hover:bg-emerald/90"
            >
              View My Journey →
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
