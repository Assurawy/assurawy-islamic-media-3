-- Academic Programs: Program > ProgramLevel > ProgramCourse (-> existing
-- Course) hierarchy, student progression tracking, generic Schedule
-- entries, and structured links on Certificate. Purely additive — no
-- existing table's rows are altered or backfilled.

-- Enums
CREATE TYPE "ProgramStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "DurationUnit" AS ENUM ('DAYS', 'WEEKS', 'MONTHS', 'YEARS');
CREATE TYPE "ProgramEnrollmentStatus" AS ENUM ('ACTIVE', 'PAUSED', 'COMPLETED', 'WITHDRAWN', 'SUSPENDED');
CREATE TYPE "LevelProgressStatus" AS ENUM ('LOCKED', 'ACTIVE', 'COMPLETED');
CREATE TYPE "ScheduleType" AS ENUM ('COURSE_START', 'COURSE_END', 'LEVEL_START', 'LEVEL_END', 'LIVE_CLASS', 'EXAM', 'QUIZ', 'LESSON_RELEASE', 'DEADLINE', 'ORIENTATION', 'REVISION', 'EVENT');

-- Program
CREATE TABLE "Program" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "shortDescription" TEXT,
    "durationValue" INTEGER,
    "durationUnit" "DurationUnit",
    "status" "ProgramStatus" NOT NULL DEFAULT 'DRAFT',
    "thumbnailUrl" TEXT,
    "coverImageUrl" TEXT,
    "completionRequirements" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Program_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Program_slug_key" ON "Program"("slug");
CREATE UNIQUE INDEX "Program_code_key" ON "Program"("code");
CREATE INDEX "Program_status_idx" ON "Program"("status");

-- ProgramLevel
CREATE TABLE "ProgramLevel" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "order" INTEGER NOT NULL,
    "description" TEXT,
    "durationValue" INTEGER,
    "durationUnit" "DurationUnit",
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "requireAllRequiredCourses" BOOLEAN NOT NULL DEFAULT true,
    "minimumCompletionPercentage" INTEGER NOT NULL DEFAULT 100,
    "status" "ProgramStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProgramLevel_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProgramLevel_programId_order_key" ON "ProgramLevel"("programId", "order");
CREATE INDEX "ProgramLevel_programId_idx" ON "ProgramLevel"("programId");

ALTER TABLE "ProgramLevel" ADD CONSTRAINT "ProgramLevel_programId_fkey"
    FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ProgramCourse
CREATE TABLE "ProgramCourse" (
    "id" TEXT NOT NULL,
    "programLevelId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgramCourse_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProgramCourse_programLevelId_courseId_key" ON "ProgramCourse"("programLevelId", "courseId");
CREATE INDEX "ProgramCourse_programLevelId_idx" ON "ProgramCourse"("programLevelId");
CREATE INDEX "ProgramCourse_courseId_idx" ON "ProgramCourse"("courseId");

ALTER TABLE "ProgramCourse" ADD CONSTRAINT "ProgramCourse_programLevelId_fkey"
    FOREIGN KEY ("programLevelId") REFERENCES "ProgramLevel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProgramCourse" ADD CONSTRAINT "ProgramCourse_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ProgramCoursePrerequisite
CREATE TABLE "ProgramCoursePrerequisite" (
    "id" TEXT NOT NULL,
    "programCourseId" TEXT NOT NULL,
    "prerequisiteId" TEXT NOT NULL,

    CONSTRAINT "ProgramCoursePrerequisite_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProgramCoursePrerequisite_programCourseId_prerequisiteId_key" ON "ProgramCoursePrerequisite"("programCourseId", "prerequisiteId");
CREATE INDEX "ProgramCoursePrerequisite_programCourseId_idx" ON "ProgramCoursePrerequisite"("programCourseId");
CREATE INDEX "ProgramCoursePrerequisite_prerequisiteId_idx" ON "ProgramCoursePrerequisite"("prerequisiteId");

ALTER TABLE "ProgramCoursePrerequisite" ADD CONSTRAINT "ProgramCoursePrerequisite_programCourseId_fkey"
    FOREIGN KEY ("programCourseId") REFERENCES "ProgramCourse"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProgramCoursePrerequisite" ADD CONSTRAINT "ProgramCoursePrerequisite_prerequisiteId_fkey"
    FOREIGN KEY ("prerequisiteId") REFERENCES "ProgramCourse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ProgramEnrollment
CREATE TABLE "ProgramEnrollment" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expectedCompletionDate" TIMESTAMP(3),
    "actualCompletionDate" TIMESTAMP(3),
    "currentLevelId" TEXT,
    "status" "ProgramEnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "progressPercentage" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProgramEnrollment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProgramEnrollment_studentId_programId_key" ON "ProgramEnrollment"("studentId", "programId");
CREATE INDEX "ProgramEnrollment_programId_idx" ON "ProgramEnrollment"("programId");
CREATE INDEX "ProgramEnrollment_studentId_idx" ON "ProgramEnrollment"("studentId");

ALTER TABLE "ProgramEnrollment" ADD CONSTRAINT "ProgramEnrollment_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProgramEnrollment" ADD CONSTRAINT "ProgramEnrollment_programId_fkey"
    FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProgramEnrollment" ADD CONSTRAINT "ProgramEnrollment_currentLevelId_fkey"
    FOREIGN KEY ("currentLevelId") REFERENCES "ProgramLevel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- StudentLevelProgress
CREATE TABLE "StudentLevelProgress" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "programLevelId" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expectedEndDate" TIMESTAMP(3),
    "actualEndDate" TIMESTAMP(3),
    "status" "LevelProgressStatus" NOT NULL DEFAULT 'ACTIVE',
    "completionPercentage" INTEGER NOT NULL DEFAULT 0,
    "coursesCompleted" INTEGER NOT NULL DEFAULT 0,
    "coursesRequired" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentLevelProgress_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StudentLevelProgress_studentId_programLevelId_key" ON "StudentLevelProgress"("studentId", "programLevelId");
CREATE INDEX "StudentLevelProgress_programLevelId_idx" ON "StudentLevelProgress"("programLevelId");
CREATE INDEX "StudentLevelProgress_studentId_idx" ON "StudentLevelProgress"("studentId");

ALTER TABLE "StudentLevelProgress" ADD CONSTRAINT "StudentLevelProgress_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentLevelProgress" ADD CONSTRAINT "StudentLevelProgress_programLevelId_fkey"
    FOREIGN KEY ("programLevelId") REFERENCES "ProgramLevel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Schedule
CREATE TABLE "Schedule" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" "ScheduleType" NOT NULL,
    "startDateTime" TIMESTAMP(3) NOT NULL,
    "endDateTime" TIMESTAMP(3),
    "programId" TEXT,
    "programLevelId" TEXT,
    "courseId" TEXT,
    "lessonId" TEXT,
    "liveClassId" TEXT,
    "location" TEXT,
    "meetingUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Schedule_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Schedule_startDateTime_idx" ON "Schedule"("startDateTime");
CREATE INDEX "Schedule_programId_idx" ON "Schedule"("programId");
CREATE INDEX "Schedule_programLevelId_idx" ON "Schedule"("programLevelId");
CREATE INDEX "Schedule_courseId_idx" ON "Schedule"("courseId");

ALTER TABLE "Schedule" ADD CONSTRAINT "Schedule_programId_fkey"
    FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Schedule" ADD CONSTRAINT "Schedule_programLevelId_fkey"
    FOREIGN KEY ("programLevelId") REFERENCES "ProgramLevel"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Schedule" ADD CONSTRAINT "Schedule_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Schedule" ADD CONSTRAINT "Schedule_lessonId_fkey"
    FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Schedule" ADD CONSTRAINT "Schedule_liveClassId_fkey"
    FOREIGN KEY ("liveClassId") REFERENCES "LiveClass"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Schedule" ADD CONSTRAINT "Schedule_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Certificate: structured links, additive and nullable (see the schema
-- comment above the Certificate model for why courseTitle stays as-is).
ALTER TABLE "Certificate" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'COURSE';
ALTER TABLE "Certificate" ADD COLUMN "courseId" TEXT;
ALTER TABLE "Certificate" ADD COLUMN "programId" TEXT;
ALTER TABLE "Certificate" ADD COLUMN "programLevelId" TEXT;

CREATE INDEX "Certificate_courseId_idx" ON "Certificate"("courseId");
CREATE INDEX "Certificate_programId_idx" ON "Certificate"("programId");
CREATE INDEX "Certificate_programLevelId_idx" ON "Certificate"("programLevelId");

ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_programId_fkey"
    FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_programLevelId_fkey"
    FOREIGN KEY ("programLevelId") REFERENCES "ProgramLevel"("id") ON DELETE SET NULL ON UPDATE CASCADE;
