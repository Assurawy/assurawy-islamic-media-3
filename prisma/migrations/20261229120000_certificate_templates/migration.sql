ALTER TABLE "SiteSettings"
  ADD COLUMN "activeCertificateTemplate" TEXT NOT NULL DEFAULT 'classic-emerald',
  ADD COLUMN "certificateProgramTitle" TEXT;
