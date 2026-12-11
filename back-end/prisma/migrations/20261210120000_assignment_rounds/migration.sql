-- Successive rounds: a run keeps one summary per round, a result the round it was made in.
ALTER TABLE "algorithm_runs" ADD COLUMN "rounds" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "assignment_results" ADD COLUMN "round" INTEGER;

-- Results stored before this migration come from the students' own wishes: round 1.
UPDATE "assignment_results" SET "round" = 1 WHERE "universityId" IS NOT NULL;

-- Runs stored before this migration had a single round, rebuilt from their snapshot and results.
UPDATE "algorithm_runs" AS run
SET "rounds" = jsonb_build_array(jsonb_build_object(
  'round', 1,
  'kind', 'INITIAL_WISHES',
  'unassignedBefore', run."studentCount",
  'participants', run."studentCount",
  'assigned', run."successfulAssignments",
  'seatsBefore', (
    SELECT COALESCE(SUM((university->>'capacity')::INTEGER), 0)
    FROM jsonb_array_elements(run."inputSnapshot"->'universities') AS university
  ),
  'rankDistribution', (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'rank', rank,
      'count', (
        SELECT COUNT(*)
        FROM "assignment_results" AS result
        WHERE result."algorithmRunId" = run."id" AND result."finalRank" = rank
      )
    ) ORDER BY rank), '[]'::JSONB)
    FROM generate_series(1, (
      SELECT COALESCE(MAX(jsonb_array_length(student->'wishes')), 0)
      FROM jsonb_array_elements(run."inputSnapshot"->'students') AS student
    )) AS rank
  ),
  'outsideConditions', 0
));

-- More seats than students, so that every student can be assigned: 1100 seats for the
-- 1000 demo students instead of 924. New rule: round(3 + (3.8 - minGpa) x 15).
-- Only seat counts still equal to the former rule are changed, to keep the admins' edits.
UPDATE "universities" SET "placesAvailable" = 3 WHERE "minGpa" = 3.8 AND "placesAvailable" = 2;
UPDATE "universities" SET "placesAvailable" = 5 WHERE "minGpa" = 3.7 AND "placesAvailable" = 3;
UPDATE "universities" SET "placesAvailable" = 6 WHERE "minGpa" = 3.6 AND "placesAvailable" = 5;
UPDATE "universities" SET "placesAvailable" = 8 WHERE "minGpa" = 3.5 AND "placesAvailable" = 6;
UPDATE "universities" SET "placesAvailable" = 9 WHERE "minGpa" = 3.4 AND "placesAvailable" = 8;
UPDATE "universities" SET "placesAvailable" = 11 WHERE "minGpa" = 3.3 AND "placesAvailable" = 9;
UPDATE "universities" SET "placesAvailable" = 12 WHERE "minGpa" = 3.2 AND "placesAvailable" = 10;
UPDATE "universities" SET "placesAvailable" = 14 WHERE "minGpa" = 3.1 AND "placesAvailable" = 12;
UPDATE "universities" SET "placesAvailable" = 15 WHERE "minGpa" = 3.0 AND "placesAvailable" = 13;
UPDATE "universities" SET "placesAvailable" = 17 WHERE "minGpa" = 2.9 AND "placesAvailable" = 15;
UPDATE "universities" SET "placesAvailable" = 18 WHERE "minGpa" = 2.8 AND "placesAvailable" = 16;
