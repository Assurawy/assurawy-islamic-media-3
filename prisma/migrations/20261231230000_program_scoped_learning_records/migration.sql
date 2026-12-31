CREATE TABLE "ProgramLessonProgress" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "programCourseId" TEXT NOT NULL,
  "lessonId" TEXT NOT NULL,
  "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProgramLessonProgress_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ProgramLessonProgress_studentId_programCourseId_lessonId_key"
  ON "ProgramLessonProgress"("studentId", "programCourseId", "lessonId");
CREATE INDEX "ProgramLessonProgress_programCourseId_studentId_idx"
  ON "ProgramLessonProgress"("programCourseId", "studentId");
CREATE INDEX "ProgramLessonProgress_studentId_lessonId_idx"
  ON "ProgramLessonProgress"("studentId", "lessonId");
ALTER TABLE "ProgramLessonProgress" ADD CONSTRAINT "ProgramLessonProgress_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProgramLessonProgress" ADD CONSTRAINT "ProgramLessonProgress_programCourseId_fkey"
  FOREIGN KEY ("programCourseId") REFERENCES "ProgramCourse"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProgramLessonProgress" ADD CONSTRAINT "ProgramLessonProgress_lessonId_fkey"
  FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ProgramQuizAttempt" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "programCourseId" TEXT NOT NULL,
  "quizId" TEXT NOT NULL,
  "answers" JSONB NOT NULL,
  "score" INTEGER NOT NULL,
  "maxScore" INTEGER NOT NULL,
  "percentage" INTEGER NOT NULL,
  "passed" BOOLEAN NOT NULL,
  "timeTakenSeconds" INTEGER,
  "autoSubmitted" BOOLEAN NOT NULL DEFAULT false,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProgramQuizAttempt_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ProgramQuizAttempt_studentId_programCourseId_quizId_idx"
  ON "ProgramQuizAttempt"("studentId", "programCourseId", "quizId");
CREATE INDEX "ProgramQuizAttempt_programCourseId_studentId_idx"
  ON "ProgramQuizAttempt"("programCourseId", "studentId");
ALTER TABLE "ProgramQuizAttempt" ADD CONSTRAINT "ProgramQuizAttempt_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProgramQuizAttempt" ADD CONSTRAINT "ProgramQuizAttempt_programCourseId_fkey"
  FOREIGN KEY ("programCourseId") REFERENCES "ProgramCourse"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProgramQuizAttempt" ADD CONSTRAINT "ProgramQuizAttempt_quizId_fkey"
  FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;
