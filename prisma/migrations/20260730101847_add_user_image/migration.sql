/*
  Warnings:

  - Added the required column `updatedAt` to the `LiveClass` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "ActivityLog" ADD COLUMN     "details" JSONB;

-- AlterTable
ALTER TABLE "LiveClass" ADD COLUMN     "duration" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "platform" TEXT NOT NULL DEFAULT 'ZOOM',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "image" TEXT;
