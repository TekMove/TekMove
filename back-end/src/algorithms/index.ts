import type { AlgorithmDescription } from '../schemas/assignmentRun.schema.js'
import { round } from '../utils/round.js'
import { boston } from './boston.js'
import { checksum } from './checksum.js'
import { buildEligibility } from './eligibility.js'
import { evaluateMatching } from './evaluation.js'
import { galeShapley } from './gale-shapley.js'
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

export function runMatching(
  input: MatchingInput,
  algorithm: AssignmentAlgorithmName,
  seed: number
): MatchingResult {
  const startedAt = performance.now()
  const ranking = rankStudents(input, seed)
  const eligibility = buildEligibility(input, ranking)
  const matching = IMPLEMENTATIONS[algorithm]({
    students: input.students,
    capacities: new Map(input.universities.map(({ id, capacity }) => [id, capacity])),
    priorityOf: (studentId) => ranking.get(studentId)?.priority ?? Number.MAX_SAFE_INTEGER,
    isEligible: eligibility.isEligible,
  })
  const { outcomes, metrics } = evaluateMatching(input, ranking, eligibility, matching, algorithm)
  const durationMs = round(performance.now() - startedAt, 3)

  const pairs = outcomes
    .map(({ studentId, universityId }) => `${studentId}:${universityId ?? '-'}`)
    .sort()

  return {
    outcomes,
    metrics,
    inputChecksum: inputChecksum(input),
    resultChecksum: checksum(pairs),
    durationMs,
  }
}
