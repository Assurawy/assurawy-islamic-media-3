-- Admin-stated planned lesson count (informational) and per-course
-- sequential lesson unlocking toggle. Both are additive and default to
-- "off"/null so every existing course keeps behaving exactly as before
-- until an admin/teacher opts it in from the course manage page.
ALTER TABLE "Course" ADD COLUMN "plannedLessonCount" INTEGER;
ALTER TABLE "Course" ADD COLUMN "sequentialUnlockEnabled" BOOLEAN NOT NULL DEFAULT false;
