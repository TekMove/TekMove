import { z } from 'zod'

export const algorithmRunSchema = z.object({
  id: z.uuid(),
  algorithm: z.string(),
  configurationId: z.uuid(),
  studentCount: z.number().int().positive(),
  successfulAssignments: z.number().int().nonnegative(),
  firstChoicePercentage: z.number().min(0).max(100),
  nonAssignedPercentage: z.number().min(0).max(100),
  averageRank: z.number().min(1).max(5),
  isStable: z.boolean(),
  startedAt: z.coerce.date(),
  completedAt: z.coerce.date().nullable().optional(),
})

export const runAlgorithmBody = z.object({
  algorithm: z.string().min(1),
  configurationId: z.uuid(),
})

export type AlgorithmRun = z.infer<typeof algorithmRunSchema>
export type RunAlgorithmBody = z.infer<typeof runAlgorithmBody>
