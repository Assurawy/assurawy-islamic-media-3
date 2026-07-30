-- Quiz timer, lesson audio, and multi-language support

-- User: language preference + WhatsApp opt-in
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "language" TEXT NOT NULL DEFAULT 'ha';
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "whatsappOptIn" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "settings" JSONB;

-- Lesson: audio recording URL
ALTER TABLE "Lesson" ADD COLUMN IF NOT EXISTS "audioUrl" TEXT;

-- Quiz: optional time limit (minutes). NULL = untimed.
ALTER TABLE "Quiz" ADD COLUMN IF NOT EXISTS "timeLimitMinutes" INTEGER;

-- QuizAttempt: track how long the student took and whether the timer
-- auto-submitted the attempt for them.
ALTER TABLE "QuizAttempt" ADD COLUMN IF NOT EXISTS "timeTakenSeconds" INTEGER;
ALTER TABLE "QuizAttempt" ADD COLUMN IF NOT EXISTS "autoSubmitted" BOOLEAN NOT NULL DEFAULT false;

-- SiteSettings: fields the admin settings form already collects but the
-- schema was missing (the form has been silently failing to save these).
ALTER TABLE "SiteSettings" ADD COLUMN IF NOT EXISTS "supportEmail" TEXT;
ALTER TABLE "SiteSettings" ADD COLUMN IF NOT EXISTS "emailNotifications" BOOLEAN NOT NULL DEFAULT true;