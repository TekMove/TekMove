import { z } from 'zod'
import { universitySummarySchema } from './university.schema.js'

export const assignmentResultSchema = z.object({
  id: z.uuid(),
  algorithmRunId: z.uuid(),
  studentProfileId: z.uuid(),
  universityId: z.uuid().nullable(),
  finalRank: z.number().int().min(1).max(5).nullable(),
  score: z.number(),
  createdAt: z.coerce.date(),
})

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
      rank: z.number().int().min(1).max(5),
      university: universitySummarySchema,
    })
    .nullable(),
  wishes: z.array(
    z.object({
      rank: z.number().int().min(1).max(5),
      university: universitySummarySchema,
      outcome: wishOutcomeEnum,
      reasons: z.array(wishReasonEnum),
      cutoffScore: z.number().nullable(),
    })
  ),
})

export type AssignmentResult = z.infer<typeof assignmentResultSchema>
export type MyAssignment = z.infer<typeof myAssignmentSchema>
export type WishReason = z.infer<typeof wishReasonEnum>
export type WishExplanation = z.infer<typeof wishExplanationSchema>
