import seedrandom from 'seedrandom'
import { round as roundTo } from '../utils/round.js'
import { englishLevelGap } from './english.js'
import {
  buildEligibility,
  englishScoresOf,
  ineligibilityReasons,
  numericValue,
} from './eligibility.js'
import { evaluateMatching } from './evaluation.js'
import type {
  AlgorithmInput,
  AssignmentAlgorithmName,
  Matching,
  MatchingInput,
  MatchingMetrics,
  RankedStudent,
  RoundKind,
  RoundSummary,
  SnapshotStudent,
  SnapshotUniversity,
  StudentOutcome,
  WishReason,
} from './types.js'

/** Highest round number that can still use wishes; the remaining seats round may follow it. */
export const MAX_WISH_ROUNDS = 10
/** Number of new wishes drawn for each student in a NEW_WISHES round. */
export const NEW_WISHES_PER_ROUND = 5

type Solver = (input: AlgorithmInput) => Matching

function totalSeats(remaining: Map<string, number>) {
  let total = 0
  for (const seats of remaining.values()) {
    total += seats
  }
  return total
}

/** Draws up to `count` distinct universities, each weighted by its popularity. */
function drawWishes(
  candidates: SnapshotUniversity[],
  popularity: Map<string, number>,
  random: () => number,
  count: number
) {
  const pool = [...candidates]
  const wishes: string[] = []
  while (wishes.length < count && pool.length > 0) {
    const weights = pool.map(({ id }) => popularity.get(id) ?? 1)
    let target = random() * weights.reduce((sum, weight) => sum + weight, 0)
    let index = 0
    while (index < pool.length - 1 && target >= weights[index]) {
      target -= weights[index]
      index += 1
    }
    wishes.push(pool[index].id)
    pool.splice(index, 1)
  }
  return wishes
}

/** Lexicographic comparison of two gap lists: negative when `a` is closer than `b`. */
function compareGaps(a: number[], b: number[]) {
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) {
      return a[index] - b[index]
    }
  }
  return 0
}

function metricsOf(outcomes: StudentOutcome[], blockingPairCount: number): MatchingMetrics {
  const studentCount = outcomes.length
  const assigned = outcomes.filter(({ universityId }) => universityId !== null).length
  // Rank based metrics describe the students' own wishes, that is round 1.
  const firstRoundRanks = outcomes.flatMap(({ round, finalRank }) =>
    round === 1 && finalRank !== null ? [finalRank] : []
  )
  const percentage = (count: number) =>
    studentCount === 0 ? 0 : roundTo((count / studentCount) * 100, 3)

  return {
    studentCount,
    successfulAssignments: assigned,
    firstChoicePercentage: percentage(firstRoundRanks.filter((rank) => rank === 1).length),
    nonAssignedPercentage: percentage(studentCount - assigned),
    averageRank:
      firstRoundRanks.length === 0
        ? null
        : roundTo(firstRoundRanks.reduce((sum, rank) => sum + rank, 0) / firstRoundRanks.length, 2),
    blockingPairCount,
    isStable: blockingPairCount === 0,
  }
}

/**
 * Assigns the students in successive rounds, launched one at a time by the administrator:
 * 1. INITIAL_WISHES: the chosen algorithm on the students' own wishes.
 * 2. NEW_WISHES, while a student can still wish somewhere: each student without a university
 *    draws up to 5 new wishes among the universities that still have seats, whose entry
 *    conditions they meet and that they have not wished yet, the most requested in round 1
 *    being the most likely. The same algorithm runs on the remaining seats.
 * 3. REMAINING_SEATS: the students left, best score first, each receive the free seat whose
 *    entry conditions are the closest to their profile.
 * 4. ELIMINATED_STUDENTS: at the very end, the students eliminated by a rule threshold (who can
 *    wish nowhere) are placed the same way on the seats still free.
 * Once every round is played, every student is assigned as long as there are at least as many
 * seats as students.
 *
 * Only the first `roundCount` rounds are played. `nextRound` is the kind of the round that would
 * follow, null when there is none left. A round only depends on the input, the seed and the
 * rounds before it: playing one more round never changes the previous ones.
 */
export function assignInRounds(
  input: MatchingInput,
  ranking: Map<string, RankedStudent>,
  algorithm: AssignmentAlgorithmName,
  solve: Solver,
  seed: number,
  roundCount: number
) {
  const { nativeCriteria, universities } = input
  const remaining = new Map(universities.map(({ id, capacity }) => [id, capacity]))
  const rankedOf = (studentId: string) => ranking.get(studentId) as RankedStudent
  const priorityOf = (studentId: string) =>
    ranking.get(studentId)?.priority ?? Number.MAX_SAFE_INTEGER
  const outcomes = new Map(
    input.students.map((student): [string, StudentOutcome] => [
      student.id,
      {
        studentId: student.id,
        universityId: null,
        finalRank: null,
        round: null,
        score: rankedOf(student.id).score,
        explanation: [],
      },
    ])
  )
  const isUnassigned = ({ id }: SnapshotStudent) => outcomes.get(id)?.universityId === null
  const rounds: RoundSummary[] = []
  let blockingPairCount = 0

  const assign = (outcome: StudentOutcome, universityId: string, round: number) => {
    outcome.universityId = universityId
    outcome.round = round
    remaining.set(universityId, (remaining.get(universityId) ?? 0) - 1)
  }

  const playWishRound = (kind: RoundKind, students: SnapshotStudent[]) => {
    const round = rounds.length + 1
    const unassignedBefore = input.students.filter(isUnassigned).length
    const seatsBefore = totalSeats(remaining)
    const roundInput = {
      ...input,
      students,
      universities: universities.map((university) => ({
        ...university,
        capacity: remaining.get(university.id) ?? 0,
      })),
    }
    const eligibility = buildEligibility(roundInput, ranking)
    const matching = solve({
      students,
      capacities: new Map(remaining),
      priorityOf,
      isEligible: eligibility.isEligible,
    })
    const evaluation = evaluateMatching(
      roundInput,
      ranking,
      eligibility,
      matching,
      algorithm,
      round
    )
    blockingPairCount += evaluation.blockingPairCount

    const maxRank = students.reduce((max, student) => Math.max(max, student.wishes.length), 0)
    const rankCounts = Array.from({ length: maxRank }, () => 0)
    for (const roundOutcome of evaluation.outcomes) {
      const outcome = outcomes.get(roundOutcome.studentId) as StudentOutcome
      outcome.explanation.push(...roundOutcome.explanation)
      if (roundOutcome.universityId !== null && roundOutcome.finalRank !== null) {
        outcome.finalRank = roundOutcome.finalRank
        assign(outcome, roundOutcome.universityId, round)
        rankCounts[roundOutcome.finalRank - 1] += 1
      }
    }

    rounds.push({
      round,
      kind,
      unassignedBefore,
      participants: students.length,
      assigned: rankCounts.reduce((sum, count) => sum + count, 0),
      seatsBefore,
      rankDistribution: rankCounts.map((count, index) => ({ rank: index + 1, count })),
      outsideConditions: 0,
    })
  }

  // New wishes: the most requested universities in round 1 are the most likely to be drawn.
  const popularity = new Map(universities.map(({ id }) => [id, 1]))
  for (const student of input.students) {
    for (const universityId of student.wishes) {
      popularity.set(universityId, (popularity.get(universityId) ?? 1) + 1)
    }
  }
  const wished = new Map(input.students.map((student) => [student.id, new Set(student.wishes)]))
  const eligibleUniversities = new Map<string, SnapshotUniversity[]>()
  const eligibleFor = (student: SnapshotStudent) => {
    let eligible = eligibleUniversities.get(student.id)
    if (!eligible) {
      eligible = universities.filter(
        (university) =>
          ineligibilityReasons(student, university, nativeCriteria, rankedOf(student.id)).length ===
          0
      )
      eligibleUniversities.set(student.id, eligible)
    }
    return eligible
  }

  /** The students who can still wish a university with free seats, with their new wishes. */
  const drawNewWishes = () => {
    const random = seedrandom(`${seed}:round:${rounds.length + 1}`)
    const participants: SnapshotStudent[] = []
    for (const student of input.students) {
      if (!isUnassigned(student) || rankedOf(student.id).eliminated) {
        continue
      }
      const alreadyWished = wished.get(student.id) as Set<string>
      const candidates = eligibleFor(student).filter(
        ({ id }) => (remaining.get(id) ?? 0) > 0 && !alreadyWished.has(id)
      )
      if (candidates.length === 0) {
        continue
      }
      const wishes = drawWishes(candidates, popularity, random, NEW_WISHES_PER_ROUND)
      for (const universityId of wishes) {
        alreadyWished.add(universityId)
      }
      participants.push({ ...student, wishes })
    }
    return participants
  }

  // Placement rounds: each student, best score first, receives the free seat whose entry
  // conditions are the closest to their profile.
  const placeOnFreeSeats = (kind: RoundKind, students: SnapshotStudent[]) => {
    const seatsBefore = totalSeats(remaining)
    const round = rounds.length + 1
    const unassignedBefore = input.students.filter(isUnassigned).length
    let assigned = 0
    let outsideConditions = 0

    for (const student of [...students].sort((a, b) => priorityOf(a.id) - priorityOf(b.id))) {
      const ranked = rankedOf(student.id)
      const gpa = numericValue(student, nativeCriteria.gpa) ?? 0
      const englishScores = englishScoresOf(student, nativeCriteria)
      let best: { universityId: string; gaps: number[]; reasons: WishReason[] } | null = null

      for (const university of universities) {
        if ((remaining.get(university.id) ?? 0) === 0) {
          continue
        }
        // Only the university's own conditions (GPA, English) count: a rule threshold applies
        // to every university alike.
        const reasons = ineligibilityReasons(student, university, nativeCriteria, ranked).filter(
          (reason) => reason !== 'RULE_THRESHOLD_NOT_MET'
        )
        // Closest entry conditions: fewest unmet conditions, then smallest GPA gap, then
        // smallest English gap in CEFR levels. Ties keep the first university of the list.
        const gaps = [
          reasons.length,
          Math.max(0, roundTo(university.minGpa - gpa, 6)),
          englishLevelGap(englishScores, {
            type: university.englishType,
            score: university.englishScore,
          }),
        ]
        if (best === null || compareGaps(gaps, best.gaps) < 0) {
          best = { universityId: university.id, gaps, reasons }
        }
      }

      if (best === null) {
        break
      }
      const outcome = outcomes.get(student.id) as StudentOutcome
      outcome.explanation.push({
        round,
        rank: 1,
        universityId: best.universityId,
        outcome: 'OBTAINED',
        reasons: best.reasons,
        cutoffScore: null,
      })
      assign(outcome, best.universityId, round)
      assigned += 1
      if (best.reasons.length > 0) {
        outsideConditions += 1
      }
    }

    rounds.push({
      round,
      kind,
      unassignedBefore,
      participants: students.length,
      assigned,
      seatsBefore,
      rankDistribution: [],
      outsideConditions,
    })
  }

  /** The round to play after the ones already played, or null when there is none left. */
  const planNextRound = (): { kind: RoundKind; students: SnapshotStudent[] } | null => {
    if (rounds.length === 0) {
      return { kind: 'INITIAL_WISHES', students: input.students }
    }
    if (totalSeats(remaining) === 0) {
      return null
    }
    if (rounds.length < MAX_WISH_ROUNDS) {
      const students = drawNewWishes()
      if (students.length > 0) {
        return { kind: 'NEW_WISHES', students }
      }
    }
    // The students left are spread over the remaining seats, then, at the very end, the students
    // eliminated by a rule threshold receive the seats still free.
    const unassigned = input.students.filter(isUnassigned)
    const eligible = unassigned.filter(({ id }) => !rankedOf(id).eliminated)
    if (eligible.length > 0) {
      return { kind: 'REMAINING_SEATS', students: eligible }
    }
    return unassigned.length > 0 ? { kind: 'ELIMINATED_STUDENTS', students: unassigned } : null
  }

  let next = planNextRound()
  while (next !== null && rounds.length < roundCount) {
    if (next.kind === 'INITIAL_WISHES' || next.kind === 'NEW_WISHES') {
      playWishRound(next.kind, next.students)
    } else {
      placeOnFreeSeats(next.kind, next.students)
    }
    next = planNextRound()
  }

  const allOutcomes = input.students.map(({ id }) => outcomes.get(id) as StudentOutcome)
  return {
    outcomes: allOutcomes,
    metrics: metricsOf(allOutcomes, blockingPairCount),
    rounds,
    nextRound: next?.kind ?? null,
  }
}
