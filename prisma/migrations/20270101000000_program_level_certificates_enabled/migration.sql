-- Add per-level control for automatic LEVEL certificates.
-- Existing levels retain their current behaviour because the default is true.
ALTER TABLE "ProgramLevel"
ADD COLUMN "certificatesEnabled" BOOLEAN NOT NULL DEFAULT true;
