-- LessonView.progressPercent was created by 20260909190000_add_engagement_reminders.
-- Preserve that existing column; add the missing default and lookup index expected by Prisma.
ALTER TABLE "LessonView"
ALTER COLUMN "lastViewedAt" SET DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX IF NOT EXISTS "LessonView_lessonId_idx" ON "LessonView"("lessonId");

-- Store the first publication date and configured late-opening penalty.
ALTER TABLE "Lesson"
ADD COLUMN "publishedAt" TIMESTAMP(3),
ADD COLUMN "disciplinePoints" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "LessonDisciplinePenalty" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "lessonId" TEXT NOT NULL,
  "points" INTEGER NOT NULL,
  "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LessonDisciplinePenalty_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "LessonDisciplinePenalty_studentId_lessonId_key" ON "LessonDisciplinePenalty"("studentId", "lessonId");
CREATE INDEX "LessonDisciplinePenalty_lessonId_idx" ON "LessonDisciplinePenalty"("lessonId");
CREATE INDEX "LessonDisciplinePenalty_studentId_idx" ON "LessonDisciplinePenalty"("studentId");
ALTER TABLE "LessonDisciplinePenalty" ADD CONSTRAINT "LessonDisciplinePenalty_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LessonDisciplinePenalty" ADD CONSTRAINT "LessonDisciplinePenalty_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
