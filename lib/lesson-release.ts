import { prisma } from "@/lib/prisma";

/** A null release date means immediately available. */
export function isLessonReleased(releaseAt: Date | null | undefined, now = new Date()): boolean {
  return !releaseAt || releaseAt.getTime() <= now.getTime();
}

/** Existing completions remain reviewable if a release date is changed later. */
export async function isLessonAvailableToStudent(studentId: string, lessonId: string, releaseAt: Date | null | undefined, programCourseId?: string | null): Promise<boolean> {
  if (isLessonReleased(releaseAt)) return true;
  if (programCourseId) {
    const progress = await prisma.programLessonProgress.findUnique({
      where: { studentId_programCourseId_lessonId: { studentId, programCourseId, lessonId } },
      select: { id: true },
    });
    return Boolean(progress);
  }
  const progress = await prisma.lessonProgress.findUnique({
    where: { studentId_lessonId: { studentId, lessonId } },
    select: { id: true },
  });
  return Boolean(progress);
}
