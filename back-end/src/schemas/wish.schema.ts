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
  .meta({
    example: {
      wishes: [
        { universityId: '0b6f7d2a-8c1e-4f3b-9a5d-2e4c6a8b0d1f', rank: 1 },
        { universityId: '5e1c9f47-3a2b-4d6c-8e0f-7b9a1c3d5e2f', rank: 2 },
        { universityId: '9d3a5b7c-1e2f-4a6b-8c0d-4f6e8a0b2c1d', rank: 3 },
        { universityId: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d', rank: 4 },
        { universityId: '6f5e4d3c-2b1a-4f0e-9d8c-7b6a5f4e3d2c', rank: 5 },
      ],
    },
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
export type BulkCreateWishesBody = z.infer<typeof bulkCreateWishesBody>
export type MyWishes = z.infer<typeof myWishesSchema>
