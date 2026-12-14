-- CreateEnum
CREATE TYPE "ReportSource" AS ENUM ('WEB', 'QR');

-- CreateEnum
CREATE TYPE "Severity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "LocationSource" AS ENUM ('GPS', 'EXIF', 'MANUAL');

-- CreateTable
CREATE TABLE "PipelineRun" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "outcome" TEXT NOT NULL,
    "rejectReason" TEXT,
    "detectorModel" TEXT,
    "gate" JSONB,
    "detections" JSONB,
    "analysis" JSONB,
    "finalCategory" "ReportCategory",
    "totalMs" INTEGER,
    "userId" TEXT,
    "reportId" TEXT,

    CONSTRAINT "PipelineRun_pkey" PRIMARY KEY ("id")
);

-- AlterTable Report: Add new fields
ALTER TABLE "Report" ADD COLUMN "severity" "Severity";
ALTER TABLE "Report" ADD COLUMN "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Report" ADD COLUMN "aiConfidence" DOUBLE PRECISION;
ALTER TABLE "Report" ADD COLUMN "categorySource" TEXT;
ALTER TABLE "Report" ADD COLUMN "needsReview" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Report" ADD COLUMN "locationSource" "LocationSource";
ALTER TABLE "Report" ADD COLUMN "locationAccuracyM" DOUBLE PRECISION;

-- AlterTable Report: Change reportSource to enum (map existing null values to WEB)
ALTER TABLE "Report" ADD COLUMN "reportSource_new" "ReportSource";
UPDATE "Report" SET "reportSource_new" = 
  CASE 
    WHEN "reportSource" = 'QR' THEN 'QR'::"ReportSource"
    ELSE 'WEB'::"ReportSource"
  END;
ALTER TABLE "Report" DROP COLUMN "reportSource";
ALTER TABLE "Report" RENAME COLUMN "reportSource_new" TO "reportSource";
ALTER TABLE "Report" ALTER COLUMN "reportSource" SET DEFAULT 'WEB'::"ReportSource";
ALTER TABLE "Report" ALTER COLUMN "reportSource" SET NOT NULL;

-- AlterTable Report: Drop removed fields
ALTER TABLE "Report" DROP COLUMN IF EXISTS "reporterName";
ALTER TABLE "Report" DROP COLUMN IF EXISTS "mapAreaText";
ALTER TABLE "Report" DROP COLUMN IF EXISTS "locationText";

-- CreateIndex
CREATE UNIQUE INDEX "PipelineRun_reportId_key" ON "PipelineRun"("reportId");

-- CreateIndex
CREATE INDEX "PipelineRun_userId_createdAt_idx" ON "PipelineRun"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "PipelineRun" ADD CONSTRAINT "PipelineRun_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE SET NULL ON UPDATE CASCADE;
