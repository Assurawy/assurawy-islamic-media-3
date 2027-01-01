-- Scheduled lesson release. NULL means the lesson is immediately available.
ALTER TABLE "Lesson" ADD COLUMN "releaseAt" TIMESTAMP(3);
CREATE INDEX "Lesson_releaseAt_idx" ON "Lesson"("releaseAt");
