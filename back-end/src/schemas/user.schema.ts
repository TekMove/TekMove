import { z } from 'zod'

export const userSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  name: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const userIdParams = z.object({
  id: z.uuid(),
})

export const createUserBody = z.object({
  email: z.email(),
  name: z.string().min(1).max(100).optional(),
})

export const updateUserBody = createUserBody.partial()

export type UserIdParams = z.infer<typeof userIdParams>
export type CreateUserBody = z.infer<typeof createUserBody>
export type UpdateUserBody = z.infer<typeof updateUserBody>
