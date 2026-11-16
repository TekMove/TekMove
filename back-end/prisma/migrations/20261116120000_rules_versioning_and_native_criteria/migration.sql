-- CreateEnum
CREATE TYPE "NativeCriterion" AS ENUM ('GPA', 'IELTS', 'TOEIC');

-- CreateEnum
CREATE TYPE "BonusOperator" AS ENUM ('GTE', 'LTE');

-- CreateEnum
CREATE TYPE "TieBreakDirection" AS ENUM ('DESC', 'ASC');

-- DropForeignKey
ALTER TABLE "rule_criterion_weights" DROP CONSTRAINT "rule_criterion_weights_criterionId_fkey";

-- AlterTable
ALTER TABLE "criterion_definitions" ADD COLUMN     "nativeKey" "NativeCriterion";

UPDATE "criterion_definitions" SET "name" = "name" || ' (' || "id" || ')'
WHERE "id" IN (
    SELECT "id" FROM (
        SELECT c."id", ROW_NUMBER() OVER (
            PARTITION BY c."name"
            ORDER BY (SELECT COUNT(*) FROM "criterion_values" v WHERE v."criterionId" = c."id") DESC, c."id"
        ) AS position
        FROM "criterion_definitions" c
    ) ranked
    WHERE ranked.position > 1
);

UPDATE "criterion_definitions" SET "nativeKey" = 'GPA' WHERE "name" = 'GPA';
UPDATE "criterion_definitions" SET "nativeKey" = 'IELTS' WHERE "name" = 'IELTS Score';
UPDATE "criterion_definitions" SET "nativeKey" = 'TOEIC' WHERE "name" = 'TOEIC Score';

-- AlterTable
ALTER TABLE "rule_configurations" ADD COLUMN     "lineageId" TEXT;

UPDATE "rule_configurations" SET "lineageId" = "id";

ALTER TABLE "rule_configurations" ALTER COLUMN "lineageId" SET NOT NULL,
ALTER COLUMN "version" TYPE INTEGER USING (CASE WHEN "version" ~ '^[1-9][0-9]{0,8}$' THEN "version"::INTEGER ELSE 1 END),
ALTER COLUMN "version" SET DEFAULT 1;

-- CreateTable
CREATE TABLE "rule_bonuses" (
    "id" TEXT NOT NULL,
    "configurationId" TEXT NOT NULL,
    "criterionId" TEXT NOT NULL,
    "operator" "BonusOperator" NOT NULL DEFAULT 'GTE',
    "threshold" DECIMAL(10,2) NOT NULL,
    "points" DECIMAL(6,2) NOT NULL,

    CONSTRAINT "rule_bonuses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rule_tie_breakers" (
    "id" TEXT NOT NULL,
    "configurationId" TEXT NOT NULL,
    "criterionId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "direction" "TieBreakDirection" NOT NULL DEFAULT 'DESC',

    CONSTRAINT "rule_tie_breakers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rule_bonuses_configurationId_idx" ON "rule_bonuses"("configurationId");

-- CreateIndex
CREATE UNIQUE INDEX "rule_tie_breakers_configurationId_position_key" ON "rule_tie_breakers"("configurationId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "rule_tie_breakers_configurationId_criterionId_key" ON "rule_tie_breakers"("configurationId", "criterionId");

-- CreateIndex
CREATE UNIQUE INDEX "criterion_definitions_name_key" ON "criterion_definitions"("name");

-- CreateIndex
CREATE UNIQUE INDEX "criterion_definitions_nativeKey_key" ON "criterion_definitions"("nativeKey");

-- CreateIndex
CREATE UNIQUE INDEX "rule_configurations_lineageId_version_key" ON "rule_configurations"("lineageId", "version");

-- AddForeignKey
ALTER TABLE "rule_criterion_weights" ADD CONSTRAINT "rule_criterion_weights_criterionId_fkey" FOREIGN KEY ("criterionId") REFERENCES "criterion_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rule_bonuses" ADD CONSTRAINT "rule_bonuses_configurationId_fkey" FOREIGN KEY ("configurationId") REFERENCES "rule_configurations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rule_bonuses" ADD CONSTRAINT "rule_bonuses_criterionId_fkey" FOREIGN KEY ("criterionId") REFERENCES "criterion_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rule_tie_breakers" ADD CONSTRAINT "rule_tie_breakers_configurationId_fkey" FOREIGN KEY ("configurationId") REFERENCES "rule_configurations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rule_tie_breakers" ADD CONSTRAINT "rule_tie_breakers_criterionId_fkey" FOREIGN KEY ("criterionId") REFERENCES "criterion_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
