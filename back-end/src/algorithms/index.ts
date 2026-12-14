import type { AlgorithmDescription } from '../schemas/assignmentRun.schema.js'
import { round } from '../utils/round.js'
import { boston } from './boston.js'
import { checksum } from './checksum.js'
import { galeShapley } from './gale-shapley.js'
import { assignInRounds } from './rounds.js'
import { rankStudents } from './scoring.js'
import type {
  AlgorithmInput,
  AssignmentAlgorithmName,
  Matching,
  MatchingInput,
  MatchingResult,
} from './types.js'

export const ALGORITHMS: AlgorithmDescription[] = [
  {
    id: 'GALE_SHAPLEY',
    name: 'Gale-Shapley',
    description:
      'Deferred acceptance: students apply to their wishes in order and universities provisionally keep their best applicants. The assignment is stable (no blocking pair).',
    stable: true,
  },
  {
    id: 'BOSTON',
    name: 'Boston',
    description:
      'Immediate acceptance: in round k, each university definitively fills its remaining seats with the best students who ranked it k-th. Favours first choices but can leave blocking pairs.',
    stable: false,
  },
]

const IMPLEMENTATIONS: Record<AssignmentAlgorithmName, (input: AlgorithmInput) => Matching> = {
  GALE_SHAPLEY: galeShapley,
  BOSTON: boston,
}

export function inputChecksum({ nativeCriteria, students, universities }: MatchingInput) {
  return checksum({ nativeCriteria, students, universities })
}

/** Plays the first `roundCount` rounds of an assignment, every round by default. */
export function runMatching(
  input: MatchingInput,
  algorithm: AssignmentAlgorithmName,
  seed: number,
  roundCount = Number.POSITIVE_INFINITY
): MatchingResult {
  const startedAt = performance.now()
  const ranking = rankStudents(input, seed)
  const { outcomes, metrics, rounds, nextRound } = assignInRounds(
    input,
    ranking,
    algorithm,
    IMPLEMENTATIONS[algorithm],
    seed,
    roundCount
  )
  const durationMs = round(performance.now() - startedAt, 3)

  const pairs = outcomes
    .map(({ studentId, universityId }) => `${studentId}:${universityId ?? '-'}`)
    .sort()

  return {
    outcomes,
    metrics,
    rounds,
    nextRound,
    inputChecksum: inputChecksum(input),
    resultChecksum: checksum(pairs),
    durationMs,
  }
}
