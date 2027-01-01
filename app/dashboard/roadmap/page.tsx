import T from "@/components/dashboard/T";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { getProgramRoadmap, getUpcomingSchedule } from "@/lib/academic";
import { ProgressBar, Badge } from "@/components/dashboard/UI";
import CourseEnrollInline from "@/components/programs/CourseEnrollInline";
import UpcomingScheduleCard from "@/components/programs/UpcomingScheduleCard";
export const dynamic = "force-dynamic";
export const metadata = { title: "My Academic Journey — Assurawy Islamic Media" };

const STATUS_BADGE: Record<string, { tone: "emerald" | "gold" | "red"; label: string }> = {
  ON_TRACK: { tone: "emerald", label: "🟢 On Track" },
  AT_RISK: { tone: "gold", label: "🟠 At Risk" },
  BEHIND: { tone: "red", label: "🔴 Behind Schedule" },
  COMPLETED: { tone: "emerald", label: "🎓 Completed" },
};

export default async function RoadmapPage(props: { searchParams: Promise<{ program?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await getSession();
  if (!session) redirect("/login?next=/dashboard/roadmap");

  const enrollments = await prisma.programEnrollment.findMany({
    where: { studentId: session.sub },
    include: { program: { select: { id: true, name: true } } },
    orderBy: { startDate: "desc" },
  });

  if (enrollments.length === 0) {
    return (
      <section className="lux-page mx-auto max-w-2xl px-5 py-16 text-center md:px-8">
        <p className="text-5xl">🎓</p>
        <h1 className="mt-4 font-display text-2xl font-semibold text-deep">
          <T k="Your Academic Journey starts here" />
        </h1>
        <p className="mt-2 text-sm text-ink/60">
          Enroll in a structured program to see your level-by-level roadmap, progress, and expected
          completion date.
        </p>
        <Link
          href="/programs"
          className="focus-ring mt-6 inline-block rounded-full bg-gold px-6 py-3 text-sm font-semibold text-deep hover:bg-goldLight"
        >
          Browse Programs
        </Link>
      </section>
    );
  }

  const selectedProgramId = searchParams.program || enrollments[0].program.id;
  const roadmap = await getProgramRoadmap(session.sub, selectedProgramId);
  const upcoming = await getUpcomingSchedule({ programIds: [selectedProgramId], limit: 5 });

  if (!roadmap || !roadmap.enrollment) {
    redirect(`/dashboard/roadmap?program=${enrollments[0].program.id}`);
  }

  const { program, enrollment, levels, programStatus } = roadmap;
  const statusInfo = programStatus ? STATUS_BADGE[programStatus] : null;

  return (
    <section className="lux-page mx-auto max-w-3xl px-5 py-10 md:px-8">
      {/* Program switcher — only shown if enrolled in more than one */}
      {enrollments.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {enrollments.map((e) => (
            <Link
              key={e.id}
              href={`/dashboard/roadmap?program=${e.program.id}`}
              className={`focus-ring rounded-full px-4 py-1.5 text-xs font-semibold ${
                e.program.id === selectedProgramId
                  ? "bg-emerald text-white"
                  : "border border-deep/15 text-deep hover:bg-sand"
              }`}
            >
              {e.program.name}
            </Link>
          ))}
        </div>
      )}

      <p className="text-xs font-semibold uppercase tracking-wide text-gold">My Academic Journey</p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-semibold text-deep">{program!.name}</h1>
        {statusInfo && <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>}
      </div>

      <div className="mt-5 rounded-xl2 border border-deep/10 bg-white p-6 shadow-card">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium text-deep">Overall Progress</span>
          <span className="text-ink/60">{enrollment!.progressPercentage}%</span>
        </div>
        <ProgressBar percent={enrollment!.progressPercentage} />
        {enrollment!.expectedCompletionDate && (
          <p className="mt-3 text-xs text-ink/50">
            Expected program completion:{" "}
            <span className="font-medium text-deep">
              {new Date(enrollment!.expectedCompletionDate).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
              })}
            </span>
          </p>
        )}
      </div>

      <UpcomingScheduleCard entries={upcoming} />

      {/* Vertical roadmap timeline */}
      <div className="sanad-line mt-10 space-y-8 pl-8">
        {levels.map((level) => {
          const icon = level.state === "COMPLETED" ? "✓" : level.state === "CURRENT" ? "●" : "○";
          const iconStyle =
            level.state === "COMPLETED"
              ? "border-emerald bg-emerald text-white"
              : level.state === "CURRENT"
              ? "border-gold bg-gold text-deep"
              : "border-deep/15 bg-white text-ink/30";

          return (
            <div key={level.id} className="relative">
              <span
                className={`absolute -left-8 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border text-xs font-bold ${iconStyle}`}
              >
                {icon}
              </span>

              <div className={level.state === "LOCKED" ? "opacity-50" : ""}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-lg font-semibold text-deep">{level.name}</p>
                  {level.state === "COMPLETED" && <Badge tone="emerald">Completed</Badge>}
                  {level.state === "CURRENT" && <Badge tone="gold">Current</Badge>}
                  {level.state === "LOCKED" && <Badge tone="neutral">Locked</Badge>}
                  {level.status && level.state !== "LOCKED" && STATUS_BADGE[level.status] && (
                    <Badge tone={STATUS_BADGE[level.status].tone}>{STATUS_BADGE[level.status].label}</Badge>
                  )}
                </div>

                {level.progress && (
                  <p className="mt-1 text-xs text-ink/50">
                    {level.progress.coursesCompleted}/{level.progress.coursesRequired} required courses
                    {level.progress.expectedEndDate &&
                      ` · expected by ${new Date(level.progress.expectedEndDate).toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "short",
                      })}`}
                  </p>
                )}

                {level.state === "CURRENT" && (
                  <div className="mt-3 space-y-2">
                    {level.courses.map((c) => (
                      <div
                        key={c.programCourseId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-deep/10 bg-sand/40 p-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <Link href={`/courses/${c.courseId}?programCourseId=${c.programCourseId}`} className="text-sm font-medium text-deep hover:underline">
                              {c.title}
                            </Link>
                            {!c.required && <span className="text-[10px] text-ink/40">elective</span>}
                            {c.locked && <span className="text-[10px] text-ink/40">🔒 prerequisite pending</span>}
                          </div>
                          {c.completion && c.completion.enrolled && (
                            <p className="mt-1 text-xs text-ink/50">
                              {c.completion.completedLessons}/{c.completion.totalLessons} lessons ·{" "}
                              {c.completion.percentage}%
                            </p>
                          )}
                        </div>
                        {c.completion?.completed ? (
                          <Badge tone="emerald">Done</Badge>
                        ) : c.completion?.enrolled ? (
                          <Link
                            href={`/courses/${c.courseId}?programCourseId=${c.programCourseId}`}
                            className="focus-ring rounded-full border border-emerald/30 px-3 py-1 text-[11px] font-semibold text-emerald hover:bg-emerald/5"
                          >
                            Continue
                          </Link>
                        ) : c.locked ? (
                          <span className="text-[11px] text-ink/40">Locked</span>
                        ) : (
                          <CourseEnrollInline
                            programId={program!.id}
                            programCourseId={c.programCourseId}
                            courseSlugOrId={c.courseId}
                          />
                        )}
                      </div>
                    ))}
                    {level.courses.length === 0 && (
                      <p className="text-xs text-ink/40">Courses for this level are being finalized.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <div className="relative">
          <span
            className={`absolute -left-8 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border text-xs ${
              enrollment!.status === "COMPLETED"
                ? "border-gold bg-gold text-deep"
                : "border-deep/15 bg-white text-ink/30"
            }`}
          >
            🎓
          </span>
          <p className="font-display text-lg font-semibold text-deep">Program Completion</p>
          <p className="mt-1 text-sm text-ink/60">
            {enrollment!.status === "COMPLETED"
              ? "Completed — your certificate is ready in Certificates."
              : "Complete every level to earn your program certificate."}
          </p>
        </div>
      </div>
    </section>
  );
}
