CREATE TABLE "TajweedAssessment" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "assessorId" TEXT NOT NULL,
  "recitationId" TEXT,
  "totalScore" INTEGER NOT NULL,
  "maxScore" INTEGER NOT NULL,
  "grade" TEXT NOT NULL,
  "comments" TEXT,
  "assessedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TajweedAssessment_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "TajweedAssessmentScore" (
  "id" TEXT NOT NULL,
  "assessmentId" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "maxScore" INTEGER NOT NULL,
  "comments" TEXT,
  CONSTRAINT "TajweedAssessmentScore_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TajweedAssessmentScore_assessmentId_category_key"
  ON "TajweedAssessmentScore"("assessmentId", "category");
CREATE INDEX "TajweedAssessment_studentId_assessedAt_idx"
  ON "TajweedAssessment"("studentId", "assessedAt");
CREATE INDEX "TajweedAssessment_assessorId_assessedAt_idx"
  ON "TajweedAssessment"("assessorId", "assessedAt");
CREATE INDEX "TajweedAssessment_recitationId_idx"
  ON "TajweedAssessment"("recitationId");
CREATE INDEX "TajweedAssessmentScore_assessmentId_idx"
  ON "TajweedAssessmentScore"("assessmentId");
ALTER TABLE "TajweedAssessment"
  ADD CONSTRAINT "TajweedAssessment_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TajweedAssessment"
  ADD CONSTRAINT "TajweedAssessment_assessorId_fkey"
  FOREIGN KEY ("assessorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TajweedAssessment"
  ADD CONSTRAINT "TajweedAssessment_recitationId_fkey"
  FOREIGN KEY ("recitationId") REFERENCES "Recitation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TajweedAssessmentScore"
  ADD CONSTRAINT "TajweedAssessmentScore_assessmentId_fkey"
  FOREIGN KEY ("assessmentId") REFERENCES "TajweedAssessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
