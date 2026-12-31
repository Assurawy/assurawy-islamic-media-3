import T from "@/components/dashboard/T";
import Link from "next/link";
import { BookOpen, CheckCircle2, Award, GraduationCap, BookMarked, Mic, Bell, LockKeyhole } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import GamificationPanel from "@/components/dashboard/GamificationPanel";
import LearningGoalCard from "@/components/dashboard/LearningGoalCard";
import DashboardUserMenu from "@/components/dashboard/DashboardUserMenu";
import LiveClassesWidget from "@/components/LiveClassesWidget"; // 👈 Sabon Widget din Live Class
import { StatCard, SectionHeader, HeroCard, HeroProgressBar } from "@/components/dashboard/UI";
import { calculateJuzProgress } from "@/lib/quran-reference";

export const metadata = { title: "Student Dashboard — Assurawy Islamic Media" };

export default async function DashboardPage() {
  const session = (await getSession())!;

  const [user, enrollments, certificates, quizAttempts, approvedRecitations] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.sub },
      select: { name: true, avatarUrl: true },
    }),
    prisma.enrollment.findMany({
      where: { studentId: session.sub },
      include: { course: { include: { modules: { include: { lessons: true } } } } },
    }),
    prisma.certificate.findMany({ where: { studentId: session.sub }, orderBy: { issuedAt: "desc" } }),
    prisma.quizAttempt.findMany({
      where: { studentId: session.sub },
      orderBy: { submittedAt: "desc" },
      take: 5,
      include: { quiz: { select: { title: true } } },
    }),
    prisma.recitation.findMany({
      where: { studentId: session.sub, reviewStatus: "REVIEWED" },
      select: { surah: true, ayahRange: true },
    }),
  ]);

  const completedLessonIds = new Set(
    (
      await prisma.lessonProgress.findMany({
        where: { studentId: session.sub },
        select: { lessonId: true },
      })
    ).map((p) => p.lessonId)
  );

  const courses = enrollments.map((e) => {
    const lessons = e.course.modules.flatMap((m) => m.lessons);
    const total = lessons.length;
    const completed = lessons.filter((l) => completedLessonIds.has(l.id)).length;
    return {
      id: e.course.id,
      title: e.course.title,
      progress: total === 0 ? 0 : Math.round((completed / total) * 100),
      completedLessons: completed,
      totalLessons: total,
    };
  });

  const programEnrollments = await prisma.programEnrollment.findMany({
    where: { studentId: session.sub },
    include: { program: { select: { id: true, name: true } }, currentLevel: { select: { name: true } } },
    orderBy: { startDate: "desc" },
  });

  // Cross-reference the student's enrolled courses against the program/level
  // structure, so "Your Courses" can group courses under the program they
  // belong to instead of showing one flat, context-free list. A course with
  // no ProgramCourse row (e.g. a standalone course never attached to any
  // program) simply falls through to the "Other Courses" group below.
  const programIds = programEnrollments.map((pe) => pe.programId);
  const programCourseLinks = programIds.length
    ? await prisma.programCourse.findMany({
        where: { level: { programId: { in: programIds } } },
        include: {
          level: {
            select: { id: true, name: true, order: true, program: { select: { id: true, name: true } } },
          },
        },
        orderBy: [{ level: { order: "asc" } }, { order: "asc" }],
      })
    : [];

  const courseToLevel = new Map(
    programCourseLinks.map((pc) => [
      pc.courseId,
      {
        programId: pc.level.program.id,
        programName: pc.level.program.name,
        levelId: pc.level.id,
        levelName: pc.level.name,
        levelOrder: pc.level.order,
      },
    ])
  );

  type CourseCard = (typeof courses)[number];
  type LevelGroup = { levelName: string; levelOrder: number; courses: CourseCard[] };
  type ProgramGroup = { programName: string; levels: Map<string, LevelGroup> };

  const programGroups = new Map<string, ProgramGroup>();
  const standaloneCourses: CourseCard[] = [];

  for (const course of courses) {
    const link = courseToLevel.get(course.id);
    if (!link) {
      standaloneCourses.push(course);
      continue;
    }
    if (!programGroups.has(link.programId)) {
      programGroups.set(link.programId, { programName: link.programName, levels: new Map() });
    }
    const group = programGroups.get(link.programId)!;
    if (!group.levels.has(link.levelId)) {
      group.levels.set(link.levelId, { levelName: link.levelName, levelOrder: link.levelOrder, courses: [] });
    }
    group.levels.get(link.levelId)!.courses.push(course);
  }

  const orderedProgramIds = programEnrollments
    .map((pe) => pe.programId)
    .filter((id) => programGroups.has(id));

  const firstName = (user?.name ?? "").split(" ")[0] || "Student";
  const fullName = user?.name || "User";
  const avatarUrl = user?.avatarUrl || null;

  const totalLessonsCompleted = courses.reduce((s, c) => s + c.completedLessons, 0);
  const juzProgress = calculateJuzProgress(approvedRecitations);
  const completedJuzVerses = juzProgress.reduce((sum, juz) => sum + juz.completedVerses, 0);
  const totalJuzVerses = juzProgress.reduce((sum, juz) => sum + juz.totalVerses, 0);
  const overallJuzPercent = totalJuzVerses ? Math.round((completedJuzVerses / totalJuzVerses) * 100) : 0;
  const primaryProgram = programEnrollments[0];

  return (
    <section className="lux-page mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 md:px-8">
      {/* HEADER */}
      <div className="mb-5 flex items-center justify-between gap-3 rounded-3xl border border-gold/25 bg-white p-4 sm:p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gold"><T k="Student Dashboard" /></p>
          <p className="text-sm text-ink/50">Assurawy Islamic Media</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/notifications"
            className="focus-ring flex h-11 w-11 items-center justify-center rounded-full border border-deep/10 bg-white text-deep shadow-sm transition hover:border-emerald/40 hover:text-emerald"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
          </Link>
          {/* PROFILES/AVATAR DROPDOWN MENU */}
          <DashboardUserMenu userName={fullName} avatarUrl={avatarUrl} />
        </div>
      </div>


      {/* WELCOME / PROGRESS HERO — real data only, no invented AI advisor */}
      <HeroCard
        eyebrow="Assalamu Alaikum"
        greeting={<>{firstName} 👋</>}
      >
        <p className="text-sm text-cream/80">
          {primaryProgram
            ? "Continue your Islamic learning journey."
            : "Welcome to your learning space — explore courses to get started."}
        </p>

        {primaryProgram && (
          <Link href="/dashboard/roadmap" className="focus-ring mt-4 block">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-cream/80">
              <span>
                {primaryProgram.program.name} · {primaryProgram.currentLevel?.name ?? "Getting started"}
              </span>
            </div>
            <HeroProgressBar percent={primaryProgram.progressPercentage} />
            <span className="mt-3 inline-block text-xs font-semibold text-gold"><T k="View My Journey →" /></span>
          </Link>
        )}
      </HeroCard>

      {/* QUICK ACTIONS */}
      <nav className="mt-4 grid grid-cols-4 gap-2 sm:gap-4">
        <Link href="/dashboard/roadmap" className="focus-ring flex flex-col items-center gap-2 rounded-2xl border border-gold/25 bg-white px-1 py-4 text-center text-[11px] font-semibold text-deep transition hover:-translate-y-0.5 sm:text-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-deep text-goldLight"><GraduationCap className="h-5 w-5" /></span>
          <T k="My Journey" />
        </Link>
        <Link href="/quran-academy/memorization" className="focus-ring flex flex-col items-center gap-2 rounded-2xl border border-gold/25 bg-white px-1 py-4 text-center text-[11px] font-semibold text-deep transition hover:-translate-y-0.5 sm:text-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-deep text-goldLight"><BookMarked className="h-5 w-5" /></span>
          <T k="Memorization" />
        </Link>
        <Link href="/quran-academy/recitation" className="focus-ring flex flex-col items-center gap-2 rounded-2xl border border-gold/25 bg-white px-1 py-4 text-center text-[11px] font-semibold text-deep transition hover:-translate-y-0.5 sm:text-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-deep text-goldLight"><BookOpen className="h-5 w-5" /></span>
          <T k="Recitation" />
        </Link>
        <Link href="/dashboard/notifications" className="focus-ring flex flex-col items-center gap-2 rounded-2xl border border-gold/25 bg-white px-1 py-4 text-center text-[11px] font-semibold text-deep transition hover:-translate-y-0.5 sm:text-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-deep text-goldLight"><Bell className="h-5 w-5" /></span>
          <T k="Notifications" />
        </Link>
      </nav>

      {/* QUICK STATS — real, existing dashboard values only */}
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Enrolled Courses" value={courses.length} icon={<BookOpen className="h-4 w-4" />} />
        <StatCard label="Lessons Completed" value={totalLessonsCompleted} icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatCard label="Certificates Earned" value={certificates.length} icon={<Award className="h-4 w-4" />} />
      </div>

      <LearningGoalCard />

      {/* Automatic Juz coverage from teacher-approved recitations */}
      <section className="mt-8 rounded-xl2 border border-emerald/20 bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald">Qur'an memorisation</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-deep">My Juz Progress</h2>
            <p className="mt-1 text-xs text-ink/55">Automatically updated from recitations approved by your teacher.</p>
          </div>
          <p className="text-sm font-semibold text-emerald">{overallJuzPercent}% of Qur'an covered</p>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-sand">
          <div className="h-full rounded-full bg-emerald" style={{ width: `${overallJuzPercent}%` }} />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {juzProgress.map((juz) => (
            <div key={juz.juzNumber} className="rounded-xl border border-deep/10 bg-cream/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-deep">Juz {juz.juzNumber}</span>
                <span className="text-xs font-semibold text-emerald">{juz.percent}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand">
                <div className="h-full rounded-full bg-emerald" style={{ width: `${juz.percent}%` }} />
              </div>
              <p className="mt-1.5 text-[10px] text-ink/50">{juz.completedVerses}/{juz.totalVerses} ayahs</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-ink/50">Pending and returned recitations do not count. Repeated or overlapping approved passages are counted only once.</p>
      </section>



      {/* 🎓 ACADEMIC PROGRAM — My Program / Level */}
      {primaryProgram && (
        <Link
          href="/dashboard/roadmap"
          className="focus-ring mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl2 border border-emerald/20 bg-emerald/5 p-6 shadow-card transition hover:border-emerald/40"
        >
          <div className="flex items-center gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald/15 text-emerald">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald">
                {primaryProgram.program.name}
              </p>
              <p className="mt-1 font-display text-lg font-semibold text-deep">
                {primaryProgram.currentLevel?.name ?? "Getting started"} ·{" "}
                {primaryProgram.progressPercentage}% complete
              </p>
            </div>
          </div>
          <span className="text-sm font-semibold text-emerald"><T k="View My Journey →" /></span>
        </Link>
      )}

      {/* 🔴 LIVE CLASSES WIDGET — existing widget, unmodified logic */}
      <div className="mt-8">
        <LiveClassesWidget userId={session.sub} />
      </div>

      {/* QUR'AN ACADEMY QUICK LINKS */}
      <div className="mt-8 overflow-hidden rounded-xl2 border border-deep/10 bg-white shadow-card">
        <div className="bg-arabesque bg-[length:200px] bg-repeat-x p-6 pb-4">
          <SectionHeader eyebrow="Qur'an Academy" title="Continue your recitation journey" />
        </div>
        <div className="flex flex-wrap gap-3 p-6 pt-2">
          <Link
            href="/quran-academy/memorization"
            className="focus-ring flex flex-1 items-center gap-3 rounded-xl2 border border-deep/10 bg-cream/60 px-4 py-3.5 text-sm font-semibold text-deep transition hover:border-emerald/40 hover:bg-emerald/5"
          >
            <BookMarked className="h-4 w-4 text-emerald" />
            Memorization Tracker
          </Link>
          <Link
            href="/quran-academy/recitation"
            className="focus-ring flex flex-1 items-center gap-3 rounded-xl2 border border-deep/10 bg-cream/60 px-4 py-3.5 text-sm font-semibold text-deep transition hover:border-emerald/40 hover:bg-emerald/5"
          >
            <Mic className="h-4 w-4 text-emerald" />
            Submit Recitation
          </Link>
        </div>
      </div>

      {/* ENROLLED COURSES — grouped by program/level, standalone courses last */}
      <div className="mt-10">
        <SectionHeader title="Your Courses" />

        {orderedProgramIds.map((programId) => {
          const group = programGroups.get(programId)!;
          const sortedLevels = Array.from(group.levels.values()).sort((a, b) => a.levelOrder - b.levelOrder);
          return (
            <div key={programId} className="mt-6 rounded-xl2 border border-emerald/20 bg-emerald/5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald">{group.programName}</p>
                <Link
                  href={`/dashboard/roadmap?program=${programId}`}
                  className="focus-ring text-xs font-semibold text-emerald hover:text-deep"
                >
                  View roadmap →
                </Link>
              </div>

              <div className="mt-4 space-y-5">
                {sortedLevels.map((level) => (
                  <div key={level.levelName}>
                    <p className="text-xs font-semibold text-ink/50">{level.levelName}</p>
                    <div className="mt-2 space-y-3">
                      {level.courses.map((c) => (
                        <Link
                          key={c.id}
                          href={`/courses/${c.id}`}
                          className="focus-ring block rounded-xl2 border border-deep/10 bg-white p-5 shadow-card transition hover:border-emerald/40"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="font-medium text-deep">{c.title}</h3>
                            <span className="text-sm text-ink/60">
                              {c.completedLessons}/{c.totalLessons} lessons
                            </span>
                          </div>
                          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-sand">
                            <div
                              className={`h-full rounded-full ${c.progress === 100 ? "bg-gold" : "bg-emerald"}`}
                              style={{ width: `${c.progress}%` }}
                            />
                          </div>
                          <p className="mt-1.5 text-xs text-ink/50">{c.progress}% complete</p>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {standaloneCourses.length > 0 && (
          <div className="mt-6">
            {orderedProgramIds.length > 0 && (
              <p className="text-xs font-semibold uppercase tracking-wide text-ink/40"><T k="Other Courses" /></p>
            )}
            <div className="mt-3 space-y-4">
              {standaloneCourses.map((c) => (
                <Link
                  key={c.id}
                  href={`/courses/${c.id}`}
                  className="focus-ring block rounded-xl2 border border-deep/10 bg-white p-6 shadow-card transition hover:border-emerald/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-medium text-deep">{c.title}</h3>
                    <span className="text-sm text-ink/60">
                      {c.completedLessons}/{c.totalLessons} lessons
                    </span>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-sand">
                    <div
                      className={`h-full rounded-full ${c.progress === 100 ? "bg-gold" : "bg-emerald"}`}
                      style={{ width: `${c.progress}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-ink/50">{c.progress}% complete</p>
                </Link>
              ))}
            </div>
          </div>
        )}

        {courses.length === 0 && (
          <p className="mt-5 text-sm text-ink/50">
            You're not enrolled in any courses yet.{" "}
            <Link href="/courses" className="font-semibold text-emerald hover:text-deep">
              Browse courses →
            </Link>
          </p>
        )}
      </div>

      <GamificationPanel />

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {/* QUIZ SCORES */}
        <div>
          <SectionHeader title="Recent Quiz Scores" />
          <div className="mt-5 divide-y divide-deep/10 rounded-xl2 border border-deep/10 bg-white shadow-card">
            {quizAttempts.map((a) => (
              <div key={a.id} className="flex items-center justify-between px-6 py-4">
                <span className="text-sm text-ink/75">{a.quiz.title}</span>
                <span className={`text-sm font-semibold ${a.passed ? "text-deep" : "text-red-600"}`}>
                  {a.score}/{a.maxScore}
                </span>
              </div>
            ))}
            {quizAttempts.length === 0 && (
              <div className="empty-state-card m-3"><p className="text-sm font-semibold text-[#1E2421]"><T k="No quiz attempts yet." /></p><p className="mt-1 text-xs leading-5 text-[#5A635E]"><T k="Your next step in learning can begin with a course and its knowledge checks." /></p><Link href="/courses" className="focus-ring mt-3 inline-flex min-h-10 items-center rounded-full bg-[#114B36] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B3525]"><T k="Browse Courses" /></Link></div>
            )}
          </div>
        </div>

        {/* CERTIFICATES */}
        <div>
          <SectionHeader title="Certificates" />
          <div className="mt-5 space-y-4">
            {certificates.map((c) => (
              <div key={c.id} className="rounded-xl2 border border-gold/40 bg-cream p-6 shadow-card">
                <p className="font-display text-lg font-semibold text-deep">{c.courseTitle}</p>
                <p className="mt-1 text-xs text-ink/60">Certificate ID: {c.certificateNo}</p>
                <p className="text-xs text-ink/60">
                  Issued{" "}
                  {new Date(c.issuedAt).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
                <a
                  href={`/api/certificates/${encodeURIComponent(c.certificateNo)}/pdf`}
                  className="focus-ring mt-4 inline-block rounded-full border border-gold px-4 py-2 text-xs font-semibold text-deep hover:bg-gold"
                >
                  Download Certificate
                </a>
              </div>
            ))}
            {certificates.length === 0 && (
              <div className="empty-state-card flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F2EDE1] text-[#9A7422]"><LockKeyhole className="h-5 w-5" /></span><div><p className="text-sm font-semibold text-[#1E2421]"><T k="Your first certificate is waiting." /></p><p className="mt-1 text-xs leading-5 text-[#5A635E]"><T k="Complete a course and its required lessons to unlock your achievement." /></p><Link href="/programs" className="focus-ring mt-3 inline-flex min-h-10 items-center rounded-full border border-[#114B36]/25 px-4 py-2 text-xs font-semibold text-[#114B36] hover:bg-[#114B36]/5"><T k="Explore Programs" /></Link></div></div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}