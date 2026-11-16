-- CreateEnum
CREATE TYPE "AssignmentAlgorithm" AS ENUM ('GALE_SHAPLEY', 'BOSTON');

-- DropIndex
DROP INDEX "assignment_results_algorithmRunId_idx";

-- AlterTable
ALTER TABLE "algorithm_runs" ADD COLUMN     "blockingPairCount" INTEGER NOT NULL,
ADD COLUMN     "durationMs" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "inputChecksum" TEXT NOT NULL,
ADD COLUMN     "inputSnapshot" JSONB NOT NULL,
ADD COLUMN     "resultChecksum" TEXT NOT NULL,
ADD COLUMN     "seed" INTEGER NOT NULL,
ADD COLUMN     "sourceRunId" TEXT,
DROP COLUMN "algorithm",
ADD COLUMN     "algorithm" "AssignmentAlgorithm" NOT NULL,
ALTER COLUMN "averageRank" DROP NOT NULL;

-- AlterTable
ALTER TABLE "assignment_results" ADD COLUMN     "explanation" JSONB NOT NULL,
ADD COLUMN     "score" DOUBLE PRECISION NOT NULL,
ALTER COLUMN "universityId" DROP NOT NULL,
ALTER COLUMN "finalRank" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "algorithm_runs_sourceRunId_idx" ON "algorithm_runs"("sourceRunId");

-- CreateIndex
CREATE UNIQUE INDEX "assignment_results_algorithmRunId_studentProfileId_key" ON "assignment_results"("algorithmRunId", "studentProfileId");

-- AddForeignKey
ALTER TABLE "algorithm_runs" ADD CONSTRAINT "algorithm_runs_sourceRunId_fkey" FOREIGN KEY ("sourceRunId") REFERENCES "algorithm_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

