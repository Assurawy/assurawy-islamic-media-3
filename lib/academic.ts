/**
 * Academic Programs engine: Program → ProgramLevel → ProgramCourse
 * progression, calculated on top of the existing Enrollment/LessonProgress
 * data rather than a duplicate progress table (see the schema comment
 * above the Program model for why).
 *
 * Call chain for a normal completion:
 *   student finishes a lesson
 *     → app/api/lessons/[id]/complete/route.ts already handles the
 *       per-course certificate + course-level side effects
 *     → it then calls recalculateLevelProgressForCourse() here so any
 *       ProgramLevel containing that course gets re-checked
 *   recalculateLevelProgress()
 *     → recomputes % complete, may mark the level COMPLETED
 *     → on COMPLETED: issues a level certificate, unlocks the next level
 *       (creates its StudentLevelProgress row), calls recalcProgramEnrollment()
 *   recalcProgramEnrollment()
 *     → recomputes overall program %, may mark the enrollment COMPLETED
 *     → on COMPLETED: issues a program certificate
 */
import { prisma } from "@/lib/prisma";
import { generateCertificateNo } from "@/lib/certificate-number";
import { notify } from "@/lib/notifications";

// ===============================
// Types
// ===============================

export type StudentStatus = "ON_TRACK" | "AT_RISK" | "BEHIND" | "COMPLETED";

export type CourseCompletion = {
  courseId: string;
  title: string;
  enrolled: boolean;
  totalLessons: number;
  completedLessons: number;
  percentage: number;
  completed: boolean;
};

// ===============================
// Duration helpers
// ===============================

/** Adds a relative duration (durationValue + durationUnit) to a date. Falls back to null if either is missing. */
export function addDuration(
  from: Date,
  value: number | null | undefined,
  unit: "DAYS" | "WEEKS" | "MONTHS" | "YEARS" | null | undefined
): Date | null {
  if (!value || !unit) return null;
  const d = new Date(from);
  if (unit === "DAYS") d.setDate(d.getDate() + value);
  else if (unit === "WEEKS") d.setDate(d.getDate() + value * 7);
  else if (unit === "MONTHS") d.setMonth(d.getMonth() + value);
  else if (unit === "YEARS") d.setFullYear(d.getFullYear() + value);
  return d;
}

/**
 * A level's expected end date: prefer an explicitly scheduled endDate
 * (spec's "actual scheduled dates" option), otherwise fall back to
 * startFrom + relative duration (spec's "relative duration" option).
 */
function expectedLevelEnd(
  level: { endDate: Date | null; durationValue: number | null; durationUnit: string | null },
  startFrom: Date
): Date | null {
  if (level.endDate) return level.endDate;
  return addDuration(startFrom, level.durationValue, level.durationUnit as any);
}

// ===============================
// Course-level completion (reads existing Enrollment + LessonProgress —
// the same data app/api/lessons/[id]/complete/route.ts already maintains)
// ===============================

export async function getCourseCompletionForStudent(
  studentId: string,
  courseId: string,
  programCourseId?: string
): Promise<CourseCompletion> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      title: true,
      modules: { select: { lessons: { select: { id: true } } } },
    },
  });
  if (!course) {
    return { courseId, title: "", enrolled: false, totalLessons: 0, completedLessons: 0, percentage: 0, completed: false };
  }

  const enrollment = programCourseId
    ? await (async () => {
        const placement = await prisma.programCourse.findFirst({ where: { id: programCourseId, courseId }, select: { level: { select: { programId: true } } } });
        if (!placement) return null;
        return prisma.programEnrollment.findUnique({ where: { studentId_programId: { studentId, programId: placement.level.programId } }, select: { id: true } });
      })()
    : await prisma.enrollment.findUnique({ where: { studentId_courseId: { studentId, courseId } }, select: { id: true } });

  const lessonIds = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
  const completedLessons = lessonIds.length
    ? programCourseId
      ? await prisma.programLessonProgress.count({ where: { studentId, programCourseId, lessonId: { in: lessonIds } } })
      : await prisma.lessonProgress.count({ where: { studentId, lessonId: { in: lessonIds } } })
    : 0;

  const totalLessons = lessonIds.length;
  const percentage = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  return {
    courseId,
    title: course.title,
    enrolled: Boolean(enrollment),
    totalLessons,
    completedLessons,
    percentage,
    // Matches the existing auto-certificate rule in
    // app/api/lessons/[id]/complete/route.ts: every lesson done.
    completed: totalLessons > 0 && completedLessons === totalLessons,
  };
}

// ===============================
// Certificate issuance (LEVEL / PROGRAM) — reuses the exact
// certificateNo format and collision-retry pattern already used for
// COURSE certificates in app/api/lessons/[id]/complete/route.ts.
// ===============================

async function issueCertificate(opts: {
  studentId: string;
  title: string;
  type: "LEVEL" | "PROGRAM";
  programId?: string;
  programLevelId?: string;
}): Promise<string | null> {
  const existing = await prisma.certificate.findFirst({
    where: {
      studentId: opts.studentId,
      type: opts.type,
      ...(opts.programLevelId ? { programLevelId: opts.programLevelId } : {}),
      ...(opts.type === "PROGRAM" ? { programId: opts.programId } : {}),
    },
  });
  if (existing) return existing.certificateNo;

  const prefix = opts.type === "LEVEL" ? "AIM-LVL" : "AIM-PRG";
  let certificateNo = "";
  const maxAttempts = 5;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    certificateNo = generateCertificateNo(prefix);
    try {
      await prisma.certificate.create({
        data: {
          certificateNo,
          studentId: opts.studentId,
          courseTitle: opts.title,
          type: opts.type,
          programId: opts.programId,
          programLevelId: opts.programLevelId,
        },
      });
      return certificateNo;
    } catch (err: any) {
      if (err?.code === "P2002" && attempt < maxAttempts - 1) continue;
      throw err;
    }
  }
  return null;
}

// ===============================
// Level progression
// ===============================

/** Finds every ProgramLevel a course is assigned to and recalculates each. Call this after a course is completed. */
export async function recalculateLevelProgressForCourse(studentId: string, courseId: string) {
  const programCourses = await prisma.programCourse.findMany({
    where: { courseId },
    select: { programLevelId: true },
  });
  for (const pc of programCourses) {
    // Only recalculate if the student actually has progress started for
    // this level — a course can belong to a program the student never
    // enrolled in.
    const hasProgress = await prisma.studentLevelProgress.findUnique({
      where: { studentId_programLevelId: { studentId, programLevelId: pc.programLevelId } },
    });
    if (hasProgress) await recalculateLevelProgress(studentId, pc.programLevelId);
  }
}

export async function recalculateLevelProgress(studentId: string, programLevelId: string) {
  const level = await prisma.programLevel.findUnique({
    where: { id: programLevelId },
    include: { programCourses: { include: { course: { select: { id: true } } } }, program: true },
  });
  if (!level) return null;

  const progress = await prisma.studentLevelProgress.findUnique({
    where: { studentId_programLevelId: { studentId, programLevelId } },
  });
  if (!progress) return null; // student hasn't reached this level yet

  // NOTE: this used to return early here when progress.status was already
  // "COMPLETED", on the assumption that a completed level stays completed.
  // That's what caused a level (and the program above it) to stay stuck
  // showing 100% forever even after an admin added a new required lesson
  // to one of its courses — the newly-incomplete course could never be
  // re-detected. We now always recompute fresh below, and a level CAN
  // flip back from COMPLETED to ACTIVE if new required content appears
  // that the student hasn't done yet — see the wasCompleted/justCompleted
  // comparison below, which only fires the "you finished!" side effects
  // on a genuine (re-)completion, not on every call.
  const wasCompleted = progress.status === "COMPLETED";

  const requiredCourses = level.programCourses.filter((pc) => pc.required);
  const totalRequired = requiredCourses.length;

  let completedRequired = 0;
  for (const pc of requiredCourses) {
    const c = await getCourseCompletionForStudent(studentId, pc.courseId, pc.id);
    if (c.completed) completedRequired++;
  }

  const completionPercentage = totalRequired > 0 ? Math.round((completedRequired / totalRequired) * 100) : 100;

  const meetsRule = level.requireAllRequiredCourses
    ? completedRequired === totalRequired && totalRequired > 0
    : completionPercentage >= level.minimumCompletionPercentage;

  // A level with zero required courses assigned yet can't be "completed" —
  // there's nothing to grade. Avoids auto-completing an empty, still-being-built level.
  const justCompleted = meetsRule && totalRequired > 0;

  const updated = await prisma.studentLevelProgress.update({
    where: { id: progress.id },
    data: {
      completionPercentage,
      coursesCompleted: completedRequired,
      coursesRequired: totalRequired,
      status: justCompleted ? "COMPLETED" : "ACTIVE",
      // Reopening (justCompleted flips false) clears the completion date
      // rather than leaving a stale one; a fresh completion sets a new one.
      actualEndDate: justCompleted ? new Date() : null,
    },
  });

  if (justCompleted && !wasCompleted) {
    await notify(
      studentId,
      "ACHIEVEMENT",
      "🎓 Level complete!",
      `You've completed ${level.name} in ${level.program.name}.`,
      { link: `/dashboard/roadmap` }
    ).catch(() => {});

    if (level.certificatesEnabled) {
      await issueCertificate({
        studentId,
        title: `${level.program.name} — ${level.name}`,
        type: "LEVEL",
        programId: level.programId,
        programLevelId: level.id,
      }).catch(() => {});
    }

    await unlockNextLevel(studentId, level.programId, level.order);
  }

  // Keep the program-level rollup in sync whenever this level's COMPLETED
  // status changed in either direction — not just on a fresh completion —
  // so a reopened level also reopens an already-COMPLETED program above it.
  if (justCompleted !== wasCompleted) {
    await recalcProgramEnrollment(studentId, level.programId);
  }

  return updated;
}

/**
 * Finds every student whose progress on a level containing `courseId` was
 * already marked COMPLETED, and re-runs recalculateLevelProgress for them.
 * Call this whenever a course's required content changes in a way that
 * could make a previously-100%-complete student incomplete again — right
 * now that's "a new lesson was added" (see
 * app/api/modules/[id]/lessons/route.ts). recalculateLevelProgress itself
 * does the actual reopening; this just finds who needs re-checking.
 */
export async function reopenStaleCompletionsForCourse(courseId: string) {
  const programCourses = await prisma.programCourse.findMany({
    where: { courseId },
    select: { programLevelId: true },
  });
  if (!programCourses.length) return;

  const levelIds = [...new Set(programCourses.map((pc) => pc.programLevelId))];
  const staleProgress = await prisma.studentLevelProgress.findMany({
    where: { programLevelId: { in: levelIds }, status: "COMPLETED" },
    select: { studentId: true, programLevelId: true },
  });

  for (const p of staleProgress) {
    await recalculateLevelProgress(p.studentId, p.programLevelId).catch((err) => {
      console.error("reopenStaleCompletionsForCourse: recalculateLevelProgress failed", err);
    });
  }
}

/** Creates the StudentLevelProgress row for whichever PUBLISHED level comes right after `completedOrder`, if any. */
export async function unlockNextLevel(studentId: string, programId: string, completedOrder: number) {
  const nextLevel = await prisma.programLevel.findFirst({
    where: { programId, order: { gt: completedOrder }, status: "PUBLISHED" },
    orderBy: { order: "asc" },
  });
  if (!nextLevel) return null; // that was the last level — program completion is handled by the caller

  const already = await prisma.studentLevelProgress.findUnique({
    where: { studentId_programLevelId: { studentId, programLevelId: nextLevel.id } },
  });
  if (already) return already;

  const now = new Date();
  const requiredCount = await prisma.programCourse.count({
    where: { programLevelId: nextLevel.id, required: true },
  });

  const created = await prisma.studentLevelProgress.create({
    data: {
      studentId,
      programLevelId: nextLevel.id,
      startDate: now,
      expectedEndDate: expectedLevelEnd(nextLevel, now) ?? undefined,
      coursesRequired: requiredCount,
      status: "ACTIVE",
    },
  });

  await prisma.programEnrollment.updateMany({
    where: { studentId, programId },
    data: { currentLevelId: nextLevel.id },
  });

  await notify(
    studentId,
    "ACHIEVEMENT",
    "🔓 New level unlocked",
    `${nextLevel.name} is now available.`,
    { link: `/dashboard/roadmap` }
  ).catch(() => {});

  return created;
}

// ===============================
// Program-level progression
// ===============================

export async function recalcProgramEnrollment(studentId: string, programId: string) {
  const enrollment = await prisma.programEnrollment.findUnique({
    where: { studentId_programId: { studentId, programId } },
  });
  if (!enrollment) return enrollment;
  // Same reopening fix as recalculateLevelProgress above — see its
  // comment. A program can flip back from COMPLETED if one of its
  // levels gets reopened by a newly-added lesson.
  const wasCompleted = enrollment.status === "COMPLETED";

  const levels = await prisma.programLevel.findMany({
    where: { programId, status: "PUBLISHED" },
    select: { id: true },
  });
  const totalLevels = levels.length;

  const completedLevels = totalLevels
    ? await prisma.studentLevelProgress.count({
        where: { studentId, programLevelId: { in: levels.map((l) => l.id) }, status: "COMPLETED" },
      })
    : 0;

  const progressPercentage = totalLevels > 0 ? Math.round((completedLevels / totalLevels) * 100) : 0;
  const justCompleted = totalLevels > 0 && completedLevels === totalLevels;

  const updated = await prisma.programEnrollment.update({
    where: { id: enrollment.id },
    data: {
      progressPercentage,
      status: justCompleted ? "COMPLETED" : "ACTIVE",
      actualCompletionDate: justCompleted ? new Date() : null,
    },
  });

  if (justCompleted && !wasCompleted) {
    const program = await prisma.program.findUnique({ where: { id: programId } });
    if (program) {
      await notify(
        studentId,
        "ACHIEVEMENT",
        "🏆 Program completed!",
        `Congratulations — you've completed ${program.name}.`,
        { link: `/dashboard/roadmap` }
      ).catch(() => {});
      await issueCertificate({ studentId, title: program.name, type: "PROGRAM", programId }).catch(() => {});
    }
  }

  return updated;
}

// ===============================
// Enrollment
// ===============================

export async function enrollStudentInProgram(studentId: string, programId: string) {
  const existing = await prisma.programEnrollment.findUnique({
    where: { studentId_programId: { studentId, programId } },
  });
  if (existing) return { enrollment: existing, created: false };

  const program = await prisma.program.findUnique({ where: { id: programId } });
  if (!program || program.status !== "PUBLISHED") {
    throw new Error("Program not found or not open for enrollment.");
  }

  const firstLevel = await prisma.programLevel.findFirst({
    where: { programId, status: "PUBLISHED" },
    orderBy: { order: "asc" },
  });

  const now = new Date();

  // Best-effort expected program completion: sum every published level's
  // relative duration from now. Levels with no duration set simply don't
  // add to the estimate rather than blocking it — an admin can always
  // schedule concrete dates later for a firmer number.
  const allLevels = await prisma.programLevel.findMany({
    where: { programId, status: "PUBLISHED" },
    orderBy: { order: "asc" },
  });
  let runningDate = now;
  for (const lvl of allLevels) {
    const end = expectedLevelEnd(lvl, runningDate);
    if (end) runningDate = end;
  }
  const expectedCompletionDate = runningDate > now ? runningDate : null;

  const enrollment = await prisma.programEnrollment.create({
    data: {
      studentId,
      programId,
      startDate: now,
      expectedCompletionDate: expectedCompletionDate ?? undefined,
      currentLevelId: firstLevel?.id,
    },
  });

  if (firstLevel) {
    const requiredCount = await prisma.programCourse.count({
      where: { programLevelId: firstLevel.id, required: true },
    });
    await prisma.studentLevelProgress.create({
      data: {
        studentId,
        programLevelId: firstLevel.id,
        startDate: now,
        expectedEndDate: expectedLevelEnd(firstLevel, now) ?? undefined,
        coursesRequired: requiredCount,
        status: "ACTIVE",
      },
    });
  }

  await notify(
    studentId,
    "COURSE",
    "📖 Enrolled!",
    `You're enrolled in ${program.name}. Your journey starts now.`,
    { link: `/dashboard/roadmap` }
  ).catch(() => {});

  return { enrollment, created: true };
}

// ===============================
// Status calculation (spec #32 — Smart Student Status)
// ===============================

export function computeStudentStatus(input: {
  status: string; // ProgramEnrollmentStatus or LevelProgressStatus
  startDate: Date;
  expectedEndDate: Date | null;
  completionPercentage: number; // 0-100
  now?: Date;
}): StudentStatus {
  if (input.status === "COMPLETED") return "COMPLETED";
  if (!input.expectedEndDate) return "ON_TRACK"; // no schedule set yet — nothing to be behind on

  const now = input.now ?? new Date();
  const totalWindowMs = input.expectedEndDate.getTime() - input.startDate.getTime();
  if (totalWindowMs <= 0) return now > input.expectedEndDate ? "BEHIND" : "ON_TRACK";

  const elapsedMs = now.getTime() - input.startDate.getTime();
  const expectedPercentage = Math.min(100, Math.max(0, (elapsedMs / totalWindowMs) * 100));
  const gap = expectedPercentage - input.completionPercentage;

  if (now > input.expectedEndDate && input.completionPercentage < 100) return "BEHIND";
  if (gap > 25) return "BEHIND";
  if (gap > 10) return "AT_RISK";
  return "ON_TRACK";
}

// ===============================
// Roadmap assembly — powers /api/programs/[id]/roadmap
// ===============================

export async function getProgramRoadmap(studentId: string, programId: string) {
  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: {
      levels: {
        orderBy: { order: "asc" },
        include: {
          programCourses: {
            orderBy: { order: "asc" },
            include: {
              course: { select: { id: true, title: true, slug: true, thumbnailUrl: true } },
              prerequisites: { include: { prerequisite: { select: { id: true, courseId: true } } } },
            },
          },
        },
      },
    },
  });
  if (!program) return null;

  const enrollment = await prisma.programEnrollment.findUnique({
    where: { studentId_programId: { studentId, programId } },
  });

  const levelProgressRows = await prisma.studentLevelProgress.findMany({
    where: { studentId, programLevelId: { in: program.levels.map((l) => l.id) } },
  });
  const progressByLevel = new Map(levelProgressRows.map((p) => [p.programLevelId, p]));

  const levels = [];
  for (const level of program.levels) {
    const progress = progressByLevel.get(level.id) ?? null;
    const state: "COMPLETED" | "CURRENT" | "LOCKED" = progress
      ? progress.status === "COMPLETED"
        ? "COMPLETED"
        : "CURRENT"
      : "LOCKED";

    const courses = [];
    for (const pc of level.programCourses) {
      const completion = enrollment
        ? await getCourseCompletionForStudent(studentId, pc.courseId, pc.id)
        : null;
      const unmetPrereqs: string[] = [];
      for (const pr of pc.prerequisites) {
        const prereqCompletion = enrollment
          ? await getCourseCompletionForStudent(studentId, pr.prerequisite.courseId, pr.prerequisite.id)
          : null;
        if (!prereqCompletion?.completed) unmetPrereqs.push(pr.prerequisite.courseId);
      }
      courses.push({
        programCourseId: pc.id,
        courseId: pc.course.id,
        title: pc.course.title,
        slug: pc.course.slug,
        thumbnailUrl: pc.course.thumbnailUrl,
        required: pc.required,
        order: pc.order,
        completion,
        locked: unmetPrereqs.length > 0,
      });
    }

    const status = progress
      ? computeStudentStatus({
          status: progress.status,
          startDate: progress.startDate,
          expectedEndDate: progress.expectedEndDate,
          completionPercentage: progress.completionPercentage,
        })
      : null;

    levels.push({
      id: level.id,
      name: level.name,
      order: level.order,
      description: level.description,
      startDate: level.startDate,
      endDate: level.endDate,
      state,
      progress,
      status,
      courses,
    });
  }

  const programStatus = enrollment
    ? computeStudentStatus({
        status: enrollment.status,
        startDate: enrollment.startDate,
        expectedEndDate: enrollment.expectedCompletionDate,
        completionPercentage: enrollment.progressPercentage,
      })
    : null;

  return { program, enrollment, levels, programStatus };
}

// ===============================
// Scheduling — generic "Upcoming Schedule" list, never a timetable grid.
// ===============================

export async function getUpcomingSchedule(opts: {
  courseIds?: string[];
  programIds?: string[];
  from?: Date;
  limit?: number;
}) {
  const from = opts.from ?? new Date();
  const orFilters: any[] = [];
  if (opts.courseIds?.length) orFilters.push({ courseId: { in: opts.courseIds } });
  if (opts.programIds?.length) orFilters.push({ programId: { in: opts.programIds } });

  return prisma.schedule.findMany({
    where: {
      startDateTime: { gte: from },
      ...(orFilters.length ? { OR: orFilters } : {}),
    },
    orderBy: { startDateTime: "asc" },
    take: opts.limit ?? 20,
    include: {
      program: { select: { name: true } },
      programLevel: { select: { name: true } },
      course: { select: { title: true } },
      lesson: { select: { title: true } },
      liveClass: { select: { title: true, meetingUrl: true } },
    },
  });
}
