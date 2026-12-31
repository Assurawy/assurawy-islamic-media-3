ALTER TABLE "Certificate"
  ADD COLUMN "revokedAt" TIMESTAMP(3),
  ADD COLUMN "revokedReason" TEXT,
  ADD COLUMN "revokedById" TEXT;

CREATE INDEX "Certificate_revokedAt_idx" ON "Certificate"("revokedAt");
