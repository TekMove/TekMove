/*
  Warnings:

  - Added the required column `passwordHash` to the `users` table without a default value. This is not possible if the table is not empty.
  - Made the column `name` on table `users` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('STUDENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "Continent" AS ENUM ('EUROPE', 'ASIA', 'AFRICA', 'NORTH_AMERICA', 'SOUTH_AMERICA', 'OCEANIA');

-- CreateEnum
CREATE TYPE "EnglishScoreType" AS ENUM ('TOEIC', 'IELTS');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "passwordHash" TEXT NOT NULL,
ADD COLUMN     "role" "UserRole" NOT NULL DEFAULT 'STUDENT',
ALTER COLUMN "name" SET NOT NULL;

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gpa" DECIMAL(5,2) NOT NULL,
    "englishScoreType" "EnglishScoreType" NOT NULL,
    "englishScoreValue" DECIMAL(5,1) NOT NULL,
    "associativeSkill" INTEGER NOT NULL,

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "universities" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "continent" "Continent" NOT NULL DEFAULT 'EUROPE',
    "description" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "placesAvailable" INTEGER NOT NULL,
    "minGpa" DECIMAL(5,2) NOT NULL,
    "requiredEnglishLevelType" "EnglishScoreType" NOT NULL,
    "requiredEnglishLevelScore" DECIMAL(5,1),
    "durationMonths" INTEGER NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "fees" DECIMAL(10,2),
    "costAccommodation" DECIMAL(8,2),
    "costFood" DECIMAL(8,2),
    "costTransport" DECIMAL(8,2),
    "totalMonthlyCost" DECIMAL(8,2),

    CONSTRAINT "universities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "photos" (
    "id" TEXT NOT NULL,
    "universityId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "caption" TEXT,
    "license" TEXT,
    "author" TEXT,
    "credit" TEXT,

    CONSTRAINT "photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wishes" (
    "id" TEXT NOT NULL,
    "studentProfileId" TEXT NOT NULL,
    "universityId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wishes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rule_configurations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "version" TEXT NOT NULL,
    "gpaWeight" DECIMAL(5,2) NOT NULL DEFAULT 10.0,
    "englishWeight" DECIMAL(5,2) NOT NULL DEFAULT 8.0,
    "associativeWeight" DECIMAL(5,2) NOT NULL DEFAULT 7.0,
    "minGpaThreshold" DECIMAL(5,2) NOT NULL DEFAULT 16.0,
    "minEnglishLevel" DECIMAL(5,1) NOT NULL DEFAULT 450.0,
    "hasBonusCriteria" BOOLEAN NOT NULL DEFAULT false,
    "bonusWeight" DECIMAL(5,2) NOT NULL DEFAULT 0.0,
    "isHistorical" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rule_configurations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "algorithm_runs" (
    "id" TEXT NOT NULL,
    "algorithm" TEXT NOT NULL,
    "configurationId" TEXT NOT NULL,
    "studentCount" INTEGER NOT NULL,
    "successfulAssignments" INTEGER NOT NULL,
    "firstChoicePercentage" DECIMAL(6,3) NOT NULL,
    "nonAssignedPercentage" DECIMAL(6,3) NOT NULL,
    "averageRank" DECIMAL(5,2) NOT NULL,
    "isStable" BOOLEAN NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "algorithm_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignment_results" (
    "id" TEXT NOT NULL,
    "algorithmRunId" TEXT NOT NULL,
    "studentProfileId" TEXT NOT NULL,
    "universityId" TEXT NOT NULL,
    "finalRank" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignment_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sessions_tokenHash_key" ON "sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_userId_key" ON "student_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "universities_name_key" ON "universities"("name");

-- CreateIndex
CREATE INDEX "photos_universityId_idx" ON "photos"("universityId");

-- CreateIndex
CREATE INDEX "wishes_studentProfileId_idx" ON "wishes"("studentProfileId");

-- CreateIndex
CREATE INDEX "wishes_universityId_idx" ON "wishes"("universityId");

-- CreateIndex
CREATE UNIQUE INDEX "wishes_studentProfileId_universityId_key" ON "wishes"("studentProfileId", "universityId");

-- CreateIndex
CREATE UNIQUE INDEX "wishes_studentProfileId_rank_key" ON "wishes"("studentProfileId", "rank");

-- CreateIndex
CREATE INDEX "algorithm_runs_configurationId_idx" ON "algorithm_runs"("configurationId");

-- CreateIndex
CREATE INDEX "assignment_results_algorithmRunId_idx" ON "assignment_results"("algorithmRunId");

-- CreateIndex
CREATE INDEX "assignment_results_studentProfileId_idx" ON "assignment_results"("studentProfileId");

-- CreateIndex
CREATE INDEX "assignment_results_universityId_idx" ON "assignment_results"("universityId");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "universities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishes" ADD CONSTRAINT "wishes_studentProfileId_fkey" FOREIGN KEY ("studentProfileId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishes" ADD CONSTRAINT "wishes_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "universities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "algorithm_runs" ADD CONSTRAINT "algorithm_runs_configurationId_fkey" FOREIGN KEY ("configurationId") REFERENCES "rule_configurations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_results" ADD CONSTRAINT "assignment_results_algorithmRunId_fkey" FOREIGN KEY ("algorithmRunId") REFERENCES "algorithm_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_results" ADD CONSTRAINT "assignment_results_studentProfileId_fkey" FOREIGN KEY ("studentProfileId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_results" ADD CONSTRAINT "assignment_results_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "universities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
