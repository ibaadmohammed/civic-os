-- CreateEnum
CREATE TYPE "BadgeType" AS ENUM ('FIRST_REPORT', 'CIVIC_HERO', 'COMMUNITY_CHAMPION', 'PROBLEM_SOLVER', 'VERIFIED_CITIZEN', 'CONSISTENT_CONTRIBUTOR');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "civicPoints" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "CitizenReward" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CitizenReward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CitizenBadge" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "badgeType" "BadgeType" NOT NULL,
    "earnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CitizenBadge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CitizenReward_eventKey_key" ON "CitizenReward"("eventKey");

-- CreateIndex
CREATE INDEX "CitizenReward_userId_createdAt_idx" ON "CitizenReward"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "CitizenBadge_userId_idx" ON "CitizenBadge"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CitizenBadge_userId_badgeType_key" ON "CitizenBadge"("userId", "badgeType");

-- AddForeignKey
ALTER TABLE "CitizenReward" ADD CONSTRAINT "CitizenReward_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CitizenBadge" ADD CONSTRAINT "CitizenBadge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
