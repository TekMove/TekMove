import { z } from 'zod'
import { roundKindEnum } from './assignmentRun.schema.js'
import { universitySummarySchema } from './university.schema.js'

export const assignmentStatusEnum = z.enum(['NOT_PUBLISHED', 'ASSIGNED', 'UNASSIGNED'])

export const wishOutcomeEnum = z.enum(['OBTAINED', 'NOT_OBTAINED', 'NOT_NEEDED'])

export const wishReasonEnum = z.enum([
  'GPA_BELOW_MINIMUM',
  'ENGLISH_BELOW_MINIMUM',
  'RULE_THRESHOLD_NOT_MET',
  'CAPACITY_REACHED',
  'TIE_BREAK_LOST',
  'FILLED_IN_EARLIER_ROUND',
])

export const wishExplanationSchema = z.object({
  // Round of the wish: 1 for the student's own wishes, then new wishes and the placement rounds.
  // Results stored before rounds existed have no round: they belong to round 1.
  round: z.number().int().min(1).default(1),
  // Rank of the wish in its round. In a placement round (REMAINING_SEATS, ELIMINATED_STUDENTS)
  // the only university given has rank 1, and `reasons` lists the entry conditions the student
  // does not meet.
  rank: z.number().int().min(1),
  universityId: z.string(),
  outcome: wishOutcomeEnum,
  reasons: z.array(wishReasonEnum),
  cutoffScore: z.number().nullable(),
})

export const myAssignmentSchema = z.object({
  status: assignmentStatusEnum,
  publishedAt: z.date().nullable(),
  score: z.number().nullable(),
  assignment: z
    .object({
      // Rank of the wish obtained in its round; null when assigned in a placement round
      rank: z.number().int().min(1).max(5).nullable(),
      round: z.number().int().min(1),
      kind: roundKindEnum,
      university: universitySummarySchema,
    })
    .nullable(),
  wishes: z.array(
    z.object({
      round: z.number().int().min(1),
      rank: z.number().int().min(1).max(5),
      university: universitySummarySchema,
      outcome: wishOutcomeEnum,
      reasons: z.array(wishReasonEnum),
      cutoffScore: z.number().nullable(),
    })
  ),
})

export type MyAssignment = z.infer<typeof myAssignmentSchema>
export type WishReason = z.infer<typeof wishReasonEnum>
export type WishExplanation = z.infer<typeof wishExplanationSchema>
