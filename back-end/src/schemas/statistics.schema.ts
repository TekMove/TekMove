import { z } from 'zod'

export const wishDemandSchema = z.object({
  totalStudents: z.number().int(),
  totalCapacity: z.number().int(),
  universities: z.array(
    z.object({
      universityId: z.uuid(),
      name: z.string(),
      country: z.string(),
      capacity: z.number().int(),
      firstChoiceDemand: z.number().int(),
      totalDemand: z.number().int(),
      demandRatio: z.number().nullable(),
    })
  ),
})

export type WishDemand = z.infer<typeof wishDemandSchema>
