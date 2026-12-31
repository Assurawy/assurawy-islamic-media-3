-- Track the furthest lesson-player position reached by each student.
ALTER TABLE "LessonView"
ADD COLUMN "progressPercent" INTEGER NOT NULL DEFAULT 0;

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
