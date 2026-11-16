import { round } from '../utils/round.js'
import type {
  AssignmentAlgorithmName,
  Matching,
  MatchingInput,
  MatchingMetrics,
  RankedStudent,
  StudentOutcome,
  WishExplanation,
  WishReason,
} from './types.js'

type Eligibility = {
  reasonsFor: (studentId: string, universityId: string) => WishReason[] | null
}

type Cutoff = {
  score: number
  priority: number
  admitted: number
}

function cutoffsOf(matching: Matching, ranking: Map<string, RankedStudent>) {
  const cutoffs = new Map<string, Cutoff>()
  for (const [studentId, universityId] of matching.assignment) {
    const ranked = ranking.get(studentId)
    if (!ranked) {
      continue
    }
    const current = cutoffs.get(universityId)
    if (!current) {
      cutoffs.set(universityId, { score: ranked.score, priority: ranked.priority, admitted: 1 })
    } else if (ranked.priority > current.priority) {
      cutoffs.set(universityId, {
        score: ranked.score,
        priority: ranked.priority,
        admitted: current.admitted + 1,
      })
    } else {
      current.admitted += 1
    }
  }
  return cutoffs
}

function metricsOf(outcomes: StudentOutcome[], blockingPairCount: number): MatchingMetrics {
  const studentCount = outcomes.length
  const ranks = outcomes.flatMap(({ finalRank }) => (finalRank === null ? [] : [finalRank]))
  const percentage = (count: number) =>
    studentCount === 0 ? 0 : round((count / studentCount) * 100, 3)

  return {
    studentCount,
    successfulAssignments: ranks.length,
    firstChoicePercentage: percentage(ranks.filter((rank) => rank === 1).length),
    nonAssignedPercentage: percentage(studentCount - ranks.length),
    averageRank:
      ranks.length === 0
        ? null
        : round(ranks.reduce((sum, rank) => sum + rank, 0) / ranks.length, 2),
    blockingPairCount,
    isStable: blockingPairCount === 0,
  }
}

export function evaluateMatching(
  input: MatchingInput,
  ranking: Map<string, RankedStudent>,
  eligibility: Eligibility,
  matching: Matching,
  algorithm: AssignmentAlgorithmName
) {
  const capacities = new Map(input.universities.map(({ id, capacity }) => [id, capacity]))
  const cutoffs = cutoffsOf(matching, ranking)
  let blockingPairCount = 0

  const rejectionReason = (
    universityId: string,
    rank: number,
    ranked: RankedStudent
  ): WishReason => {
    const cutoff = cutoffs.get(universityId)
    const filledAtRank = matching.filledAtRank.get(universityId)
    if (algorithm === 'BOSTON' && filledAtRank !== undefined && filledAtRank < rank) {
      return 'FILLED_IN_EARLIER_ROUND'
    }
    if (cutoff && cutoff.score === ranked.score) {
      return 'TIE_BREAK_LOST'
    }
    return 'CAPACITY_REACHED'
  }

  const outcomes = input.students.map((student): StudentOutcome => {
    const ranked = ranking.get(student.id) as RankedStudent
    const universityId = matching.assignment.get(student.id) ?? null
    const finalRank = universityId === null ? null : student.wishes.indexOf(universityId) + 1

    const explanation = student.wishes.map((wishUniversityId, index): WishExplanation => {
      const rank = index + 1
      const cutoff = cutoffs.get(wishUniversityId)
      const base = { rank, universityId: wishUniversityId, cutoffScore: cutoff?.score ?? null }

      if (wishUniversityId === universityId) {
        return { ...base, outcome: 'OBTAINED', reasons: [] }
      }
      if (finalRank !== null && rank > finalRank) {
        return { ...base, outcome: 'NOT_NEEDED', reasons: [] }
      }

      const ineligibility = eligibility.reasonsFor(student.id, wishUniversityId)
      if (ineligibility === null) {
        return { ...base, outcome: 'NOT_OBTAINED', reasons: ['CAPACITY_REACHED'] }
      }
      if (ineligibility.length > 0) {
        return { ...base, outcome: 'NOT_OBTAINED', reasons: ineligibility }
      }

      const capacity = capacities.get(wishUniversityId) ?? 0
      if (
        capacity > 0 &&
        ((cutoff?.admitted ?? 0) < capacity || (cutoff && ranked.priority < cutoff.priority))
      ) {
        blockingPairCount += 1
      }
      return {
        ...base,
        outcome: 'NOT_OBTAINED',
        reasons: [rejectionReason(wishUniversityId, rank, ranked)],
      }
    })

    return { studentId: student.id, universityId, finalRank, score: ranked.score, explanation }
  })

  return { outcomes, metrics: metricsOf(outcomes, blockingPairCount) }
}
