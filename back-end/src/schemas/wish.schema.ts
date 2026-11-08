import { z } from 'zod'
import { universitySummarySchema } from './university.schema.js'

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

export const bulkCreateWishesBody = z
  .object({
    wishes: z.array(createWishBody).length(5),
  })
  .superRefine(({ wishes }, ctx) => {
    const ranks = new Set<number>()
    const universityIds = new Set<string>()
    wishes.forEach((wish, index) => {
      if (ranks.has(wish.rank)) {
        ctx.addIssue({
          code: 'custom',
          path: ['wishes', index, 'rank'],
          message: 'Each rank from 1 to 5 must be used exactly once',
        })
      }
      if (universityIds.has(wish.universityId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['wishes', index, 'universityId'],
          message: 'Each university can only be chosen once',
        })
      }
      ranks.add(wish.rank)
      universityIds.add(wish.universityId)
    })
  })

export const myWishSchema = wishSchema.omit({ studentProfileId: true }).extend({
  university: universitySummarySchema,
})

export const myWishesSchema = z.object({
  locked: z.boolean(),
  wishes: z.array(myWishSchema),
})

export type Wish = z.infer<typeof wishSchema>
export type CreateWishBody = z.infer<typeof createWishBody>
export type UpdateWishBody = z.infer<typeof updateWishBody>
export type BulkCreateWishesBody = z.infer<typeof bulkCreateWishesBody>
export type MyWishes = z.infer<typeof myWishesSchema>
