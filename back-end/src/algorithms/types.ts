import type { WishExplanation, WishReason } from '../schemas/assignmentResult.schema.js'
import type { AssignmentAlgorithmName, MatchingInput } from '../schemas/assignmentRun.schema.js'

export type { AssignmentAlgorithmName, MatchingInput, WishExplanation, WishReason }

export type SnapshotStudent = MatchingInput['students'][number]
export type SnapshotUniversity = MatchingInput['universities'][number]
export type SnapshotRule = MatchingInput['rules'][number]
export type SnapshotBonus = MatchingInput['bonuses'][number]
export type SnapshotTieBreaker = MatchingInput['tieBreakers'][number]

export type RankedStudent = {
  score: number
  eliminated: boolean
  priority: number
}

export type AlgorithmInput = {
  students: SnapshotStudent[]
  capacities: Map<string, number>
  priorityOf: (studentId: string) => number
  isEligible: (studentId: string, universityId: string) => boolean
}

export type Matching = {
  assignment: Map<string, string>
  filledAtRank: Map<string, number>
}

export type StudentOutcome = {
  studentId: string
  universityId: string | null
  finalRank: number | null
  score: number
  explanation: WishExplanation[]
}

export type MatchingMetrics = {
  studentCount: number
  successfulAssignments: number
  firstChoicePercentage: number
  nonAssignedPercentage: number
  averageRank: number | null
  blockingPairCount: number
  isStable: boolean
}

export type MatchingResult = {
  outcomes: StudentOutcome[]
  metrics: MatchingMetrics
  inputChecksum: string
  resultChecksum: string
  durationMs: number
}
