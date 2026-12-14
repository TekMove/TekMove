-- Rounds launched one at a time: a run keeps the kind of the round that can still be played.
-- The runs stored before this migration played all their rounds: null, they are complete.
CREATE TYPE "AssignmentRoundKind" AS ENUM ('INITIAL_WISHES', 'NEW_WISHES', 'REMAINING_SEATS', 'ELIMINATED_STUDENTS');

ALTER TABLE "algorithm_runs" ADD COLUMN "nextRound" "AssignmentRoundKind";
