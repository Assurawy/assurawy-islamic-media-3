import { prisma } from "@/lib/prisma";
import { calculateDisciplineDeduction, isEligibleForDiscipline } from "./lesson-discipline-rules";

/** Applies each configured late-opening penalty once, only to enrolled students. */
export async function applyLessonDiscipline(now = new Date()) {
  const lessons = await prisma.lesson.findMany({
    where: {
      module: { course: { published: true } },
      publishedAt: { lte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) },
      disciplinePoints: { gt: 0 },
    },
    select: {
      id: true,
      publishedAt: true,
      disciplinePoints: true,
      module: {
        select: {
          course: {
            select: {
              id: true,
              enrollments: { select: { studentId: true } },
              programCourses: {
                select: {
                  programLevelId: true,
                  level: {
                    select: {
                      program: {
                        select: {
                          enrollments: {
                            where: { status: "ACTIVE" },
                            select: { studentId: true, currentLevelId: true },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      views: { select: { userId: true, viewedAt: true } },
    },
  });

  let applied = 0;
  for (const lesson of lessons) {
    const firstViewedAtByStudent = new Map(lesson.views.map((view) => [view.userId, view.viewedAt]));
    const eligibleStudentIds = new Set(lesson.module.course.enrollments.map((enrollment) => enrollment.studentId));
    // Program students are eligible only while this lesson's level is their
    // current unlocked level; do not penalize them for content in later levels.
    for (const placement of lesson.module.course.programCourses) {
      for (const enrollment of placement.level.program.enrollments) {
        if (enrollment.currentLevelId === placement.programLevelId) eligibleStudentIds.add(enrollment.studentId);
      }
    }
    for (const studentId of eligibleStudentIds) {
      if (!isEligibleForDiscipline(lesson.publishedAt!, firstViewedAtByStudent.get(studentId) ?? null, now)) continue;
      const result = await prisma.$transaction(async (tx) => {
        const inserted = await tx.lessonDisciplinePenalty.createMany({
          data: [{ studentId, lessonId: lesson.id, points: 0 }],
          skipDuplicates: true,
        });
        if (inserted.count === 0) return false;
        const student = await tx.user.findUnique({ where: { id: studentId }, select: { points: true } });
        if (!student) return false;
        const deducted = calculateDisciplineDeduction(student.points, lesson.disciplinePoints);
        if (deducted > 0) {
          await tx.user.update({ where: { id: studentId }, data: { points: { decrement: deducted } } });
        }
        await tx.lessonDisciplinePenalty.update({
          where: { studentId_lessonId: { studentId, lessonId: lesson.id } },
          data: { points: deducted },
        });
        // Keep real deductions in the signed ledger used by course rankings
        // and scoped resets. Zero-balance students still receive the unique
        // penalty marker, but no zero-value ledger event is needed.
        if (deducted > 0) {
          await tx.pointEvent.create({
            data: {
              userId: studentId,
              amount: -deducted,
              reason: "Lesson discipline: missed the seven-day opening deadline",
              scopeType: "COURSE",
              scopeId: lesson.module.course.id,
              sourceKey: `lesson-discipline:${studentId}:${lesson.id}`,
            },
          });
        }
        return true;
      });
      if (result) applied += 1;
    }
  }
  return { lessonsChecked: lessons.length, penaltiesApplied: applied };
}
