CREATE TABLE "PointEvent" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "scopeType" TEXT NOT NULL DEFAULT 'GLOBAL',
  "scopeId" TEXT,
  "sourceKey" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PointEvent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PointEvent_sourceKey_key" ON "PointEvent"("sourceKey");
CREATE INDEX "PointEvent_scopeType_scopeId_userId_idx" ON "PointEvent"("scopeType", "scopeId", "userId");
CREATE INDEX "PointEvent_userId_createdAt_idx" ON "PointEvent"("userId", "createdAt");
ALTER TABLE "PointEvent" ADD CONSTRAINT "PointEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
