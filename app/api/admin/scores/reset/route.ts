import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { recalculateLevelProgress } from "@/lib/academic";
import { pointsAfterScopedReset, sumPointEventsByUser } from "@/lib/point-ledger";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = await requireRole(["ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json().catch(() => null);
  const scope = body?.scope;
  const scopeId = typeof body?.scopeId === "string" ? body.scopeId : null;
  const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 500) : "";
  if (body?.confirmation !== "RESET" || !reason) return NextResponse.json({ error: "Type RESET and provide a reason to continue." }, { status: 400 });
  if (!["GLOBAL", "COURSE", "PROGRAM"].includes(scope)) return NextResponse.json({ error: "Choose GLOBAL, COURSE or PROGRAM scope." }, { status: 400 });
  if (scope !== "GLOBAL" && !scopeId) return NextResponse.json({ error: "Choose a course or program." }, { status: 400 });

  if (scope === "COURSE" && !(await prisma.course.findUnique({ where: { id: scopeId! }, select: { id: true } }))) return NextResponse.json({ error: "Course not found." }, { status: 404 });
  if (scope === "PROGRAM" && !(await prisma.program.findUnique({ where: { id: scopeId! }, select: { id: true } }))) return NextResponse.json({ error: "Program not found." }, { status: 404 });

  const result = await prisma.$transaction(async (tx) => {
    let lessonIds: string[] = [];
    let quizIds: string[] = [];
    let programCourseIds: string[] = [];
    let programLevelIds: string[] = [];
    let legacyCourseTitle: string | null = null;

    if (scope === "PROGRAM") {
      const levels = await tx.programLevel.findMany({
        where: { programId: scopeId! },
        select: {
          id: true,
          programCourses: {
            select: {
              id: true,
              course: {
                select: {
                  modules: {
                    select: { lessons: { select: { id: true, quiz: { select: { id: true } } } } },
                  },
                },
              },
            },
          },
        },
      });
      programLevelIds = levels.map((level) => level.id);
      for (const level of levels) for (const pc of level.programCourses) {
        programCourseIds.push(pc.id);
        for (const module of pc.course.modules) for (const lesson of module.lessons) {
          lessonIds.push(lesson.id);
          if (lesson.quiz) quizIds.push(lesson.quiz.id);
        }
      }
    } else if (scope === "COURSE") {
      const course = await tx.course.findUnique({ where: { id: scopeId! }, select: { title: true, modules: { select: { lessons: { select: { id: true, quiz: { select: { id: true } } } } } } } });
      if (course) {
        const matchingTitleCount = await tx.course.count({ where: { title: course.title } });
        // Legacy certificates have no courseId. Only use the title fallback
        // when it is unique, avoiding revocation across same-named courses.
        legacyCourseTitle = matchingTitleCount === 1 ? course.title : null;
      }
      if (course) for (const module of course.modules) for (const lesson of module.lessons) {
        lessonIds.push(lesson.id);
        if (lesson.quiz) quizIds.push(lesson.quiz.id);
      }
      const placements = await tx.programCourse.findMany({ where: { courseId: scopeId! }, select: { id: true, programLevelId: true } });
      programCourseIds = placements.map((placement) => placement.id);
      programLevelIds = [...new Set(placements.map((placement) => placement.programLevelId))];
    } else {
      const levels = await tx.programLevel.findMany({ select: { id: true } });
      programLevelIds = levels.map((level) => level.id);
      const placements = await tx.programCourse.findMany({ select: { id: true } });
      programCourseIds = placements.map((placement) => placement.id);
    }

    const sharedLessonWhere: any = scope === "GLOBAL" ? {} : { lessonId: { in: lessonIds } };
    const sharedQuizWhere: any = scope === "GLOBAL" ? {} : { quizId: { in: quizIds } };
    const scopedProgramWhere: any = scope === "GLOBAL" ? {} : { programCourseId: { in: programCourseIds } };
    const eventWhere: any = scope === "GLOBAL"
      ? {}
      : { OR: [
          ...(scope === "COURSE" ? [{ scopeType: "COURSE", scopeId: scopeId! }] : []),
          { scopeType: "PROGRAM_COURSE", scopeId: { in: programCourseIds } },
          ...(scope === "PROGRAM" ? [{ scopeType: "PROGRAM", scopeId: scopeId! }] : []),
        ] };
    const certificateWhere: any = scope === "GLOBAL"
      ? { revokedAt: null }
      : scope === "COURSE"
        ? {
            revokedAt: null,
            OR: [
              { courseId: scopeId! },
              ...(legacyCourseTitle ? [{ courseId: null, type: "COURSE", courseTitle: legacyCourseTitle }] : []),
            ],
          }
        : { OR: [{ programId: scopeId! }, { programLevelId: { in: programLevelIds } }], revokedAt: null };

    const [sharedProgressCount, sharedAttemptCount, programProgressCount, programAttemptCount, events] = await Promise.all([
      scope === "PROGRAM" ? 0 : tx.lessonProgress.count({ where: sharedLessonWhere }),
      scope === "PROGRAM" ? 0 : tx.quizAttempt.count({ where: sharedQuizWhere }),
      tx.programLessonProgress.count({ where: scopedProgramWhere }),
      tx.programQuizAttempt.count({ where: scopedProgramWhere }),
      tx.pointEvent.findMany({ where: eventWhere, select: { userId: true, amount: true } }),
    ]);
    // Point events are signed: discipline penalties are negative and must be
    // reversed too when their course/global score scope is reset.
    const pointsByStudent = sumPointEventsByUser(events);

    if (scope !== "PROGRAM") {
      await tx.lessonProgress.deleteMany({ where: sharedLessonWhere });
      await tx.quizAttempt.deleteMany({ where: sharedQuizWhere });
    }
    await tx.programLessonProgress.deleteMany({ where: scopedProgramWhere });
    await tx.programQuizAttempt.deleteMany({ where: scopedProgramWhere });
    let levelProgressDeleted = 0;
    if (scope === "PROGRAM" && programLevelIds.length) {
      const levelRows = await tx.studentLevelProgress.deleteMany({ where: { programLevelId: { in: programLevelIds } } });
      levelProgressDeleted = levelRows.count;
      const firstLevel = await tx.programLevel.findFirst({ where: { programId: scopeId!, status: "PUBLISHED" }, orderBy: { order: "asc" }, select: { id: true } });
      const now = new Date();
      const enrollments = await tx.programEnrollment.findMany({
        where: { programId: scopeId!, status: { not: "WITHDRAWN" } },
        select: { studentId: true },
      });
      await tx.programEnrollment.updateMany({ where: { programId: scopeId! }, data: { progressPercentage: 0, actualCompletionDate: null, currentLevelId: null } });
      await tx.programEnrollment.updateMany({ where: { programId: scopeId!, status: "COMPLETED" }, data: { status: "ACTIVE" } });
      if (firstLevel) {
        const coursesRequired = await tx.programCourse.count({ where: { programLevelId: firstLevel.id, required: true } });
        await tx.programEnrollment.updateMany({ where: { programId: scopeId!, status: { not: "WITHDRAWN" } }, data: { currentLevelId: firstLevel.id } });
        if (enrollments.length) await tx.studentLevelProgress.createMany({
          data: enrollments.map((enrollment) => ({ studentId: enrollment.studentId, programLevelId: firstLevel.id, startDate: now, coursesRequired, status: "ACTIVE" as const })),
          skipDuplicates: true,
        });
      }
    }
    if (scope === "GLOBAL") {
      const levelRows = await tx.studentLevelProgress.deleteMany({});
      levelProgressDeleted = levelRows.count;
      await tx.programEnrollment.updateMany({ data: { progressPercentage: 0, actualCompletionDate: null, currentLevelId: null } });
      await tx.programEnrollment.updateMany({ where: { status: "COMPLETED" }, data: { status: "ACTIVE" } });
      const enrollments = await tx.programEnrollment.findMany({
        where: { status: { not: "WITHDRAWN" } },
        select: { studentId: true, programId: true },
      });
      const publishedLevels = await tx.programLevel.findMany({
        where: { status: "PUBLISHED" },
        orderBy: { order: "asc" },
        select: { id: true, programId: true },
      });
      const firstLevelByProgram = new Map<string, string>();
      for (const level of publishedLevels) if (!firstLevelByProgram.has(level.programId)) firstLevelByProgram.set(level.programId, level.id);
      const firstLevelIds = [...new Set(firstLevelByProgram.values())];
      const requiredCounts = firstLevelIds.length ? await tx.programCourse.groupBy({
        by: ["programLevelId"],
        where: { programLevelId: { in: firstLevelIds }, required: true },
        _count: { _all: true },
      }) : [];
      const requiredCountByLevel = new Map(requiredCounts.map((row) => [row.programLevelId, row._count._all]));
      const now = new Date();
      const progressRows = enrollments.flatMap((enrollment) => {
        const programLevelId = firstLevelByProgram.get(enrollment.programId);
        if (!programLevelId) return [];
        return [{ studentId: enrollment.studentId, programLevelId, startDate: now, coursesRequired: requiredCountByLevel.get(programLevelId) ?? 0, status: "ACTIVE" as const }];
      });
      if (progressRows.length) await tx.studentLevelProgress.createMany({ data: progressRows, skipDuplicates: true });
      for (const [programId, programLevelId] of firstLevelByProgram) {
        await tx.programEnrollment.updateMany({ where: { programId, status: { not: "WITHDRAWN" } }, data: { currentLevelId: programLevelId } });
      }
      await tx.user.updateMany({ where: { role: "STUDENT" }, data: { points: 0 } });
    }
    else for (const [userId, earned] of pointsByStudent) {
      const student = await tx.user.findUnique({ where: { id: userId }, select: { points: true } });
      if (student) await tx.user.update({ where: { id: userId }, data: { points: pointsAfterScopedReset(student.points, earned) } });
    }
    await tx.pointEvent.deleteMany({ where: eventWhere });
    const revoked = await tx.certificate.updateMany({ where: certificateWhere, data: { revokedAt: new Date(), revokedReason: reason, revokedById: session.sub } });
    const counts = {
      lessonProgressDeleted: sharedProgressCount + programProgressCount,
      levelProgressDeleted,
      quizAttemptsDeleted: sharedAttemptCount + programAttemptCount,
      pointEventsDeleted: events.length,
      certificatesRevoked: revoked.count,
    };
    await tx.activityLog.create({ data: { userId: session.sub, action: "SCORE_PROGRESS_RESET", description: JSON.stringify({ scope, scopeId, reason, ...counts }) } });
    return counts;
  });
  // A course can be reused in multiple programs. Recompute only existing
  // student-level rows for those placements so the reset course cannot leave
  // a stale 100% completion state, while progress in other courses remains.
  let progressionRecalculationWarning: string | undefined;
  if (scope === "COURSE") {
    try {
      const placements = await prisma.programCourse.findMany({
        where: { courseId: scopeId! },
        select: { programLevelId: true, level: { select: { programId: true } } },
      });
      const programLevelIds = [...new Set(placements.map((placement) => placement.programLevelId))];
      if (programLevelIds.length) {
        const affectedRows = await prisma.studentLevelProgress.findMany({
          where: { programLevelId: { in: programLevelIds } },
          select: { studentId: true, programLevelId: true },
        });
        for (const row of affectedRows) {
          await recalculateLevelProgress(row.studentId, row.programLevelId);
          const current = await prisma.studentLevelProgress.findUnique({
            where: { studentId_programLevelId: { studentId: row.studentId, programLevelId: row.programLevelId } },
            select: { status: true, level: { select: { programId: true } } },
          });
          if (!current) continue;
          if (current.status !== "COMPLETED") {
            await prisma.certificate.updateMany({
              where: { studentId: row.studentId, type: "LEVEL", programLevelId: row.programLevelId, revokedAt: null },
              data: { revokedAt: new Date(), revokedReason: reason, revokedById: session.sub },
            });
          }
          const enrollment = await prisma.programEnrollment.findUnique({
            where: { studentId_programId: { studentId: row.studentId, programId: current?.level.programId ?? placements.find((p) => p.programLevelId === row.programLevelId)!.level.programId } },
            select: { status: true },
          });
          if (enrollment?.status !== "COMPLETED") {
            await prisma.certificate.updateMany({
              where: { studentId: row.studentId, type: "PROGRAM", programId: current.level.programId, revokedAt: null },
              data: { revokedAt: new Date(), revokedReason: reason, revokedById: session.sub },
            });
          }
        }
      }
    } catch (error) {
      console.error("Course reset committed, but program progress/certificate reconciliation failed", error);
      progressionRecalculationWarning = "The course reset completed, but some affected program progress or certificates need an administrator review.";
    }
  }

  return NextResponse.json({ success: true, scope, ...result, ...(progressionRecalculationWarning ? { warning: progressionRecalculationWarning } : {}) });
}
