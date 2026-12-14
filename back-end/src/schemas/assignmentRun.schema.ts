import { z } from 'zod'
import { AssignmentAlgorithm, AssignmentRoundKind } from '../generated/prisma/enums.js'
import { englishScoreTypeEnum } from './common.schema.js'
import { bonusOperatorEnum, tieBreakDirectionEnum } from './rule.schema.js'
import { universitySummarySchema } from './university.schema.js'

export const assignmentAlgorithmEnum = z.enum([
  AssignmentAlgorithm.GALE_SHAPLEY,
  AssignmentAlgorithm.BOSTON,
])

export const matchingInputSchema = z.object({
  nativeCriteria: z.object({
    gpa: z.string().nullable(),
    ielts: z.string().nullable(),
    toeic: z.string().nullable(),
  }),
  rules: z.array(
    z.object({
      criterionId: z.string(),
      name: z.string(),
      weight: z.number(),
      minValue: z.number().nullable(),
      maxValue: z.number().nullable(),
      minThreshold: z.number().nullable(),
      maxThreshold: z.number().nullable(),
      isPenalty: z.boolean(),
    })
  ),
  bonuses: z
    .array(
      z.object({
        criterionId: z.string(),
        name: z.string(),
        operator: bonusOperatorEnum,
        threshold: z.number(),
        points: z.number(),
      })
    )
    .default([]),
  tieBreakers: z
    .array(
      z.object({
        criterionId: z.string(),
        name: z.string(),
        direction: tieBreakDirectionEnum,
      })
    )
    .default([]),
  students: z.array(
    z.object({
      id: z.string(),
      values: z.record(z.string(), z.union([z.number(), z.boolean()])),
      wishes: z.array(z.string()),
    })
  ),
  universities: z.array(
    z.object({
      id: z.string(),
      capacity: z.number().int().min(0),
      minGpa: z.number(),
      englishType: englishScoreTypeEnum,
      englishScore: z.number().nullable(),
    })
  ),
})

// The administrator launches the rounds one at a time, until every student is assigned:
// INITIAL_WISHES (round 1, the students' own wishes), NEW_WISHES (new wishes among the
// universities that still have seats), REMAINING_SEATS (the students left are spread over the
// remaining seats) and, at the very end, ELIMINATED_STUDENTS (the students eliminated by a rule
// threshold receive the seats still free).
export const roundKindEnum = z.enum([
  AssignmentRoundKind.INITIAL_WISHES,
  AssignmentRoundKind.NEW_WISHES,
  AssignmentRoundKind.REMAINING_SEATS,
  AssignmentRoundKind.ELIMINATED_STUDENTS,
])

export const roundSummarySchema = z.object({
  round: z.number().int().min(1),
  kind: roundKindEnum,
  // Students without an assignment when the round starts
  unassignedBefore: z.number().int(),
  // Students taking part in the round (at least one possible wish, or a seat to receive)
  participants: z.number().int(),
  assigned: z.number().int(),
  // Free seats when the round starts
  seatsBefore: z.number().int(),
  // Assignments per rank of the wish obtained in the round (empty for the placement rounds)
  rankDistribution: z.array(z.object({ rank: z.number().int(), count: z.number().int() })),
  // Assignments made although the student misses an entry condition (placement rounds)
  outsideConditions: z.number().int(),
})

export const algorithmSchema = z.object({
  id: assignmentAlgorithmEnum,
  name: z.string(),
  description: z.string(),
  stable: z.boolean(),
})

export const assignmentRunSchema = z.object({
  id: z.uuid(),
  algorithm: assignmentAlgorithmEnum,
  configuration: z.object({
    id: z.uuid(),
    name: z.string(),
    version: z.number().int(),
  }),
  sourceRunId: z.uuid().nullable(),
  seed: z.number().int(),
  studentCount: z.number().int(),
  successfulAssignments: z.number().int(),
  firstChoicePercentage: z.number(),
  nonAssignedPercentage: z.number(),
  averageRank: z.number().nullable(),
  blockingPairCount: z.number().int(),
  isStable: z.boolean(),
  // Rounds already played
  rounds: z.array(roundSummarySchema),
  // Round that can still be launched; null when the run is complete and can be published
  nextRound: roundKindEnum.nullable(),
  durationMs: z.number(),
  inputChecksum: z.string(),
  resultChecksum: z.string(),
  startedAt: z.date(),
  completedAt: z.date().nullable(),
  publishedAt: z.date().nullable(),
})

export const createAssignmentRunBody = z
  .object({
    algorithm: assignmentAlgorithmEnum,
    configurationId: z.uuid(),
    seed: z.number().int().min(0).max(2147483647).default(42),
    sourceRunId: z.uuid().optional(),
  })
  .meta({
    example: {
      algorithm: 'GALE_SHAPLEY',
      configurationId: '0b6f7d2a-8c1e-4f3b-9a5d-2e4c6a8b0d1f',
      seed: 42,
    },
  })

export const assignmentRunIdParams = z.object({
  id: z.uuid(),
})

export const assignmentRunResultsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['ASSIGNED', 'UNASSIGNED']).optional(),
  round: z.coerce.number().int().min(1).optional(),
  universityId: z.uuid().optional(),
  search: z.string().trim().min(1).max(100).optional(),
})

export const assignmentRunResultsSchema = z.object({
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  items: z.array(
    z.object({
      studentProfileId: z.uuid(),
      name: z.string(),
      email: z.string(),
      score: z.number(),
      finalRank: z.number().int().nullable(),
      round: z.number().int().nullable(),
      university: universitySummarySchema.nullable(),
    })
  ),
})

export const assignmentRunStatisticsSchema = z.object({
  studentCount: z.number().int(),
  assigned: z.number().int(),
  unassigned: z.number().int(),
  universities: z.array(
    z.object({
      universityId: z.uuid(),
      name: z.string(),
      country: z.string(),
      capacity: z.number().int(),
      assigned: z.number().int(),
      fillRate: z.number().nullable(),
      firstChoiceDemand: z.number().int(),
      totalDemand: z.number().int(),
      demandRatio: z.number().nullable(),
    })
  ),
})

export const replayResultSchema = z.object({
  identical: z.boolean(),
  inputIntact: z.boolean(),
  originalChecksum: z.string(),
  replayChecksum: z.string(),
  originalDurationMs: z.number(),
  durationMs: z.number(),
})

export const comparisonQuery = z.object({
  left: z.uuid(),
  right: z.uuid(),
  limit: z.coerce.number().int().min(0).max(500).default(50),
})

const placementSchema = z.object({
  // Rank of the wish obtained in its round; null when assigned in a placement round
  rank: z.number().int().nullable(),
  round: z.number().int(),
  universityId: z.uuid(),
  universityName: z.string().nullable(),
})

export const comparisonSchema = z.object({
  left: assignmentRunSchema,
  right: assignmentRunSchema,
  sameInput: z.boolean(),
  delta: z.object({
    successfulAssignments: z.number(),
    firstChoicePercentage: z.number(),
    nonAssignedPercentage: z.number(),
    averageRank: z.number().nullable(),
    blockingPairCount: z.number(),
    durationMs: z.number(),
  }),
  universities: z.array(
    z.object({
      universityId: z.uuid(),
      name: z.string().nullable(),
      leftAssigned: z.number().int(),
      rightAssigned: z.number().int(),
      delta: z.number().int(),
    })
  ),
  changedStudents: z.object({
    total: z.number().int(),
    items: z.array(
      z.object({
        studentProfileId: z.uuid(),
        name: z.string().nullable(),
        email: z.string().nullable(),
        left: placementSchema.nullable(),
        right: placementSchema.nullable(),
      })
    ),
  }),
})

export type MatchingInput = z.infer<typeof matchingInputSchema>
export type AssignmentAlgorithmName = z.infer<typeof assignmentAlgorithmEnum>
export type RoundKind = z.infer<typeof roundKindEnum>
export type RoundSummary = z.infer<typeof roundSummarySchema>
export type AlgorithmDescription = z.infer<typeof algorithmSchema>
export type AssignmentRun = z.infer<typeof assignmentRunSchema>
export type CreateAssignmentRunBody = z.infer<typeof createAssignmentRunBody>
export type AssignmentRunIdParams = z.infer<typeof assignmentRunIdParams>
export type AssignmentRunResultsQuery = z.infer<typeof assignmentRunResultsQuery>
export type AssignmentRunResults = z.infer<typeof assignmentRunResultsSchema>
export type AssignmentRunStatistics = z.infer<typeof assignmentRunStatisticsSchema>
export type ReplayResult = z.infer<typeof replayResultSchema>
export type ComparisonQuery = z.infer<typeof comparisonQuery>
export type Comparison = z.infer<typeof comparisonSchema>
