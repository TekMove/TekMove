import { z } from 'zod'

export const loginBody = z.object({
  email: z.email().toLowerCase(),
  password: z.string().min(1).max(128),
})

export type LoginBody = z.infer<typeof loginBody>
