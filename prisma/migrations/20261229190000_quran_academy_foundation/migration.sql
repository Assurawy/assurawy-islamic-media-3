-- Additive Qur'an Academy learning records. Existing student and recitation rows are preserved.
ALTER TABLE "Recitation"
  ADD COLUMN "riwayah" TEXT NOT NULL DEFAULT 'Hafs an Asim',
  ADD COLUMN "reviewStatus" TEXT NOT NULL DEFAULT 'PENDING';

CREATE INDEX "Recitation_reviewStatus_submittedAt_idx"
  ON "Recitation"("reviewStatus", "submittedAt");

CREATE TABLE "RecitationNote" (
  "id" TEXT NOT NULL,
  "recitationId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "audioSecond" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RecitationNote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RecitationNote_recitationId_createdAt_idx" ON "RecitationNote"("recitationId", "createdAt");
ALTER TABLE "RecitationNote" ADD CONSTRAINT "RecitationNote_recitationId_fkey"
  FOREIGN KEY ("recitationId") REFERENCES "Recitation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecitationNote" ADD CONSTRAINT "RecitationNote_authorId_fkey"
  FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "MemorizationSession" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "juzNumber" INTEGER NOT NULL,
  "surah" TEXT NOT NULL,
  "ayahStart" INTEGER NOT NULL,
  "ayahEnd" INTEGER NOT NULL,
  "track" TEXT NOT NULL DEFAULT 'SABAQ',
  "status" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
  "dueAt" TIMESTAMP(3),
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MemorizationSession_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MemorizationSession_studentId_track_dueAt_idx" ON "MemorizationSession"("studentId", "track", "dueAt");
CREATE INDEX "MemorizationSession_status_dueAt_idx" ON "MemorizationSession"("status", "dueAt");
ALTER TABLE "MemorizationSession" ADD CONSTRAINT "MemorizationSession_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MemorizationSession" ADD CONSTRAINT "MemorizationSession_reviewedById_fkey"
  FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "QuranDailyLog" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "day" DATE NOT NULL,
  "targetAyahs" INTEGER NOT NULL DEFAULT 5,
  "completedAyahs" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "QuranDailyLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "QuranDailyLog_userId_day_key" ON "QuranDailyLog"("userId", "day");
CREATE INDEX "QuranDailyLog_userId_day_idx" ON "QuranDailyLog"("userId", "day");
ALTER TABLE "QuranDailyLog" ADD CONSTRAINT "QuranDailyLog_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Halaqah" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "teacherId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Halaqah_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Halaqah_teacherId_idx" ON "Halaqah"("teacherId");
ALTER TABLE "Halaqah" ADD CONSTRAINT "Halaqah_teacherId_fkey"
  FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "HalaqahMembership" (
  "id" TEXT NOT NULL,
  "halaqahId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "placedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HalaqahMembership_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "HalaqahMembership_halaqahId_studentId_key" ON "HalaqahMembership"("halaqahId", "studentId");
CREATE INDEX "HalaqahMembership_studentId_idx" ON "HalaqahMembership"("studentId");
ALTER TABLE "HalaqahMembership" ADD CONSTRAINT "HalaqahMembership_halaqahId_fkey"
  FOREIGN KEY ("halaqahId") REFERENCES "Halaqah"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HalaqahMembership" ADD CONSTRAINT "HalaqahMembership_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "MutashabihatEntry" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "surah" TEXT NOT NULL,
  "ayahRange" TEXT NOT NULL,
  "note" TEXT,
  "weaknessLevel" INTEGER NOT NULL DEFAULT 1,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MutashabihatEntry_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MutashabihatEntry_studentId_updatedAt_idx" ON "MutashabihatEntry"("studentId", "updatedAt");
ALTER TABLE "MutashabihatEntry" ADD CONSTRAINT "MutashabihatEntry_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
