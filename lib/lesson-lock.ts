/**
 * Sequential lesson locking for courses with `sequentialUnlockEnabled`
 * turned on (see the Course.sequentialUnlockEnabled comment in
 * prisma/schema.prisma) — the same "finish this to open the next one"
 * rule the Academic Programs feature already uses for levels
 * (lib/academic.ts), applied one level down at the lesson level.
 *
 * Nothing here is cached or snapshotted: lock state is recomputed from
 * the current LessonProgress/QuizAttempt rows and the course's CURRENT
 * lesson list on every call, so a lesson an admin inserts later is
 * picked up immediately — it simply becomes the next locked step for
 * anyone who hasn't reached it yet, with no special-casing needed.
 */
import { prisma } from "@/lib/prisma";

export type OrderedLesson = { id: string; quizId: string | null };

/** Every lesson in a course, in the same fixed order used for
 * "Next/Previous" navigation: module.order, then lesson.order. */
export async function getOrderedLessons(courseId: string): Promise<OrderedLesson[]> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      modules: {
        orderBy: { order: "asc" },
        select: {
          lessons: {
            orderBy: { order: "asc" },
            select: { id: true, quiz: { select: { id: true } } },
          },
        },
      },
    },
  });
  return (course?.modules ?? [])
    .flatMap((m) => m.lessons)
    .map((l) => ({ id: l.id, quizId: l.quiz?.id ?? null }));
}

/**
 * Whether a student has done enough with a given lesson to unlock
 * whatever comes after it. A lesson with a quiz requires a PASSING
 * QuizAttempt on that quiz — a manual "mark complete" alone is not
 * enough once a quiz exists, per the "quiz required to pass" rule.
 * A lesson with no quiz just needs a LessonProgress row.
 */
export async function isLessonSatisfied(
  studentId: string,
  lesson: OrderedLesson
): Promise<boolean> {
  if (lesson.quizId) {
    const pass = await prisma.quizAttempt.findFirst({
      where: { studentId, quizId: lesson.quizId, passed: true },
      select: { id: true },
    });
    return Boolean(pass);
  }
  const progress = await prisma.lessonProgress.findUnique({
    where: { studentId_lessonId: { studentId, lessonId: lesson.id } },
  });
  return Boolean(progress);
}

/**
 * Every lesson id in the course that is currently LOCKED for this
 * student — i.e. it sits after the first not-yet-satisfied lesson in
 * course order. The first lesson is never locked. Only meaningful for
 * courses with sequentialUnlockEnabled; callers should skip this
 * entirely otherwise (an empty Set is still returned so call sites
 * that forget can't break).
 */
export async function getLockedLessonIds(
  studentId: string,
  courseId: string
): Promise<Set<string>> {
  const ordered = await getOrderedLessons(courseId);
  const locked = new Set<string>();
  let blocked = false;
  for (const lesson of ordered) {
    if (blocked) {
      locked.add(lesson.id);
      continue;
    }
    const satisfied = await isLessonSatisfied(studentId, lesson);
    if (!satisfied) blocked = true; // this lesson stays open; everything after it locks
  }
  return locked;
}

/** Convenience single-lesson check built on getLockedLessonIds. Prefer
 * getLockedLessonIds directly when checking a whole course's lesson
 * list (e.g. the course curriculum page) to avoid recomputing per row. */
export async function isLessonLocked(
  studentId: string,
  courseId: string,
  lessonId: string
): Promise<boolean> {
  const locked = await getLockedLessonIds(studentId, courseId);
  return locked.has(lessonId);
}

/** Program placement equivalent of sequential lesson locking; it never reads standalone progress. */
export async function isProgramLessonLocked(studentId: string, courseId: string, lessonId: string, programCourseId: string): Promise<boolean> {
  const ordered = await getOrderedLessons(courseId);
  let blocked = false;
  for (const lesson of ordered) {
    if (lesson.id === lessonId) return blocked;
    const satisfied = lesson.quizId
      ? Boolean(await prisma.programQuizAttempt.findFirst({ where: { studentId, programCourseId, quizId: lesson.quizId, passed: true }, select: { id: true } }))
      : Boolean(await prisma.programLessonProgress.findUnique({ where: { studentId_programCourseId_lessonId: { studentId, programCourseId, lessonId: lesson.id } }, select: { id: true } }));
    if (!satisfied) blocked = true;
  }
  return true;
}
