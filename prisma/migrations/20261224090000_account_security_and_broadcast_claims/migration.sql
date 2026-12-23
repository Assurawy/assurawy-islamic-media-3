ALTER TABLE "User"
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Broadcast" ADD COLUMN "dispatchingAt" TIMESTAMP(3);

CREATE TABLE "PasswordResetToken" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key"
  ON "PasswordResetToken"("tokenHash");
CREATE INDEX "PasswordResetToken_userId_expiresAt_idx"
  ON "PasswordResetToken"("userId", "expiresAt");

ALTER TABLE "PasswordResetToken"
  ADD CONSTRAINT "PasswordResetToken_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Never delete pre-existing notifications during migration. If duplicate
-- broadcast/user rows already exist, leave the index for a later cleanup.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "Notification"
    WHERE "broadcastId" IS NOT NULL
    GROUP BY "broadcastId", "userId"
    HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX "Notification_broadcastId_userId_unique"
      ON "Notification"("broadcastId", "userId")
      WHERE "broadcastId" IS NOT NULL;
  END IF;
END $$;
