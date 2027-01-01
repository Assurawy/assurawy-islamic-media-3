-- LessonView: in-progress viewing, separate from LessonProgress (completion).
CREATE TABLE "LessonView" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "progressPercent" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastViewedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LessonView_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LessonView_studentId_lessonId_key" ON "LessonView"("studentId", "lessonId");
CREATE INDEX "LessonView_studentId_idx" ON "LessonView"("studentId");

ALTER TABLE "LessonView" ADD CONSTRAINT "LessonView_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LessonView" ADD CONSTRAINT "LessonView_lessonId_fkey"
    FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ReminderLog: dedup log for scheduled reminder jobs.
CREATE TABLE "ReminderLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "refId" TEXT NOT NULL DEFAULT '',
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReminderLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReminderLog_userId_kind_refId_key" ON "ReminderLog"("userId", "kind", "refId");
CREATE INDEX "ReminderLog_userId_idx" ON "ReminderLog"("userId");

ALTER TABLE "ReminderLog" ADD CONSTRAINT "ReminderLog_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
