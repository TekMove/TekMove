import { z } from 'zod'

export const wishSchema = z.object({
  id: z.uuid(),
  studentProfileId: z.uuid(),
  universityId: z.uuid(),
  rank: z.number().int().min(1).max(5),
  createdAt: z.coerce.date(),
})

export const createWishBody = z.object({
  universityId: z.uuid(),
  rank: z.number().int().min(1).max(5),
})

export const updateWishBody = z.object({
  rank: z.number().int().min(1).max(5),
})

export const bulkCreateWishesBody = z.object({
  wishes: z.array(createWishBody).length(5),
})

export type Wish = z.infer<typeof wishSchema>
export type CreateWishBody = z.infer<typeof createWishBody>
export type UpdateWishBody = z.infer<typeof updateWishBody>
export type BulkCreateWishesBody = z.infer<typeof bulkCreateWishesBody>
