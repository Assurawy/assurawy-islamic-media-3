import T from "@/components/dashboard/T";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { Badge, ProgressBar } from "@/components/dashboard/UI";
export const dynamic = "force-dynamic";

// Read-only by design — teachers see where their courses sit within a
// program and how enrolled students are doing, but program/level
// structure itself stays an Admin-only responsibility (spec #28: "Teachers
// should see... Student Progress... Teachers should NOT see a
// traditional timetable" — this is the non-timetable, program-aware view
// that replaces one).
export default async function TeacherProgramsPage() {
  const session = (await getSession())!;

  const myCourses = await prisma.course.findMany({
    where: { teacherId: session.sub },
    select: { id: true },
  });
  const courseIds = myCourses.map((c) => c.id);

  const programCourses = await prisma.programCourse.findMany({
    where: { courseId: { in: courseIds } },
    include: {
      course: { select: { title: true } },
      level: { include: { program: { select: { id: true, name: true } } } },
    },
  });

  // Group by program → level, so a teacher with several courses in the
  // same program sees one card per program, not one per course.
  const byProgram = new Map<string, { name: string; levels: Map<string, { name: string; courses: typeof programCourses }> }>();
  for (const pc of programCourses) {
    const programId = pc.level.program.id;
    if (!byProgram.has(programId)) byProgram.set(programId, { name: pc.level.program.name, levels: new Map() });
    const entry = byProgram.get(programId)!;
    if (!entry.levels.has(pc.level.id)) entry.levels.set(pc.level.id, { name: pc.level.name, courses: [] as any });
    entry.levels.get(pc.level.id)!.courses.push(pc);
  }

  // Simple per-course student progress snapshot (how many enrolled
  // students have completed each course) — reuses the same Enrollment +
  // LessonProgress data the student dashboard uses, nothing new.
  const stats = new Map<string, { enrolled: number; completed: number }>();
  for (const courseId of courseIds) {
    const enrolled = await prisma.enrollment.count({ where: { courseId } });
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { modules: { select: { lessons: { select: { id: true } } } } },
    });
    const lessonIds = course?.modules.flatMap((m) => m.lessons.map((l) => l.id)) ?? [];
    let completed = 0;
    if (lessonIds.length && enrolled) {
      const enrolledStudents = await prisma.enrollment.findMany({ where: { courseId }, select: { studentId: true } });
      for (const s of enrolledStudents) {
        const done = await prisma.lessonProgress.count({ where: { studentId: s.studentId, lessonId: { in: lessonIds } } });
        if (done === lessonIds.length) completed++;
      }
    }
    stats.set(courseId, { enrolled, completed });
  }

  return (
    <div className="lux-page">
      <p className="text-xs font-semibold uppercase tracking-wide text-gold">Teacher</p>
      <h1 className="mt-1 font-display text-3xl font-semibold text-deep"><T k="My Programs" /></h1>
      <p className="mt-2 max-w-2xl text-sm text-ink/60">
        Where your courses sit within Academic Programs, and how your students are progressing.
      </p>

      <div className="mt-8 space-y-6">
        {byProgram.size === 0 && (
          <p className="rounded-xl2 border border-dashed border-deep/15 bg-white p-8 text-center text-sm text-ink/50">
            None of your courses are part of a Program yet.
          </p>
        )}

        {[...byProgram.entries()].map(([programId, program]) => (
          <div key={programId} className="rounded-xl2 border border-deep/10 bg-white p-6 shadow-card">
            <h2 className="font-display text-xl font-semibold text-deep">{program.name}</h2>
            <div className="mt-4 space-y-4">
              {[...program.levels.entries()].map(([levelId, level]) => (
                <div key={levelId}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink/40">{level.name}</p>
                  <div className="mt-2 space-y-2">
                    {level.courses.map((pc) => {
                      const s = stats.get(pc.courseId) ?? { enrolled: 0, completed: 0 };
                      const pct = s.enrolled ? Math.round((s.completed / s.enrolled) * 100) : 0;
                      return (
                        <div key={pc.id} className="rounded-lg border border-deep/10 bg-sand/40 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-medium text-deep">{pc.course.title}</span>
                            <Badge tone={pc.required ? "emerald" : "neutral"}>
                              {pc.required ? "Required" : "Elective"}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-ink/50">
                            {s.completed}/{s.enrolled} students completed
                          </p>
                          <div className="mt-2">
                            <ProgressBar percent={pct} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
