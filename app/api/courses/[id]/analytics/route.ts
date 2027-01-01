import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { getOwnedCourse } from "@/lib/course-access";
export const dynamic = 'force-dynamic';
export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const course = await getOwnedCourse(params.id, session);
  if (!course) return NextResponse.json({ error: "Course not found or not yours." }, { status: 404 });

  const full = await prisma.course.findUnique({
    where: { id: params.id },
    include: {
      modules: { include: { lessons: { include: { quiz: true } } } },
      enrollments: { include: { student: { select: { id: true, name: true, email: true } } } },
    },
  });
  if (!full) return NextResponse.json({ error: "Course not found." }, { status: 404 });

  const allLessons = full.modules.flatMap((m) => m.lessons);
  const quizIds = allLessons.filter((l) => l.quiz).map((l) => l.quiz!.id);
  const lessonIds = allLessons.map((l) => l.id);
  const studentIds = full.enrollments.map((e) => e.studentId);

  // Two queries total for the whole course, not two per enrolled student —
  // this used to issue 2N concurrent queries for N enrollments, which is
  // fine for a handful of students but risks exhausting a serverless
  // Postgres connection pool once a course has a few hundred.
  const [allProgress, allAttempts] = await Promise.all([
    prisma.lessonProgress.findMany({
      where: { studentId: { in: studentIds }, lessonId: { in: lessonIds } },
      select: { studentId: true, lessonId: true },
    }),
    prisma.quizAttempt.findMany({
      where: { studentId: { in: studentIds }, quizId: { in: quizIds } },
      select: { studentId: true, quizId: true, percentage: true, submittedAt: true },
      orderBy: { submittedAt: "desc" },
    }),
  ]);

  const completedByStudent = new Map<string, number>();
  for (const p of allProgress) {
    completedByStudent.set(p.studentId, (completedByStudent.get(p.studentId) ?? 0) + 1);
  }

  const attemptsByStudent = new Map<string, typeof allAttempts>();
  for (const a of allAttempts) {
    const list = attemptsByStudent.get(a.studentId) ?? [];
    list.push(a);
    attemptsByStudent.set(a.studentId, list);
  }

  const students = full.enrollments.map((e) => {
    const completed = completedByStudent.get(e.studentId) ?? 0;
    const attempts = attemptsByStudent.get(e.studentId) ?? [];

    const bestByQuiz = new Map<string, number>();
    for (const a of attempts) {
      if (!bestByQuiz.has(a.quizId) || bestByQuiz.get(a.quizId)! < a.percentage) {
        bestByQuiz.set(a.quizId, a.percentage);
      }
    }
    const avgQuizScore =
      bestByQuiz.size === 0
        ? null
        : Math.round([...bestByQuiz.values()].reduce((s, v) => s + v, 0) / bestByQuiz.size);

    return {
      studentId: e.studentId,
      name: e.student.name,
      email: e.student.email,
      totalLessons: allLessons.length,
      completedLessons: completed,
      progress: allLessons.length === 0 ? 0 : Math.round((completed / allLessons.length) * 100),
      avgQuizScore,
      quizzesTaken: bestByQuiz.size,
    };
  });

  const totalStudents = students.length;
  const avgProgress =
    totalStudents === 0
      ? 0
      : Math.round(students.reduce((s, st) => s + st.progress, 0) / totalStudents);
  const completedCount = students.filter((s) => s.progress === 100).length;

  return NextResponse.json({
    course: { id: full.id, title: full.title },
    summary: { totalStudents, avgProgress, completedCount },
    students,
  });
}
