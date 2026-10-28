import { z } from 'zod'

export const assignmentResultSchema = z.object({
  id: z.uuid(),
  algorithmRunId: z.uuid(),
  studentProfileId: z.uuid(),
  universityId: z.uuid(),
  finalRank: z.number().int().min(1).max(5),
  createdAt: z.coerce.date(),
})

export type AssignmentResult = z.infer<typeof assignmentResultSchema>
