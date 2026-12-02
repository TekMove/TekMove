import { z } from 'zod'

export const loginBody = z
  .object({
    email: z.email().toLowerCase(),
    password: z.string().min(1).max(128),
  })
  .meta({ example: { email: 'student1@eccsys.com', password: 'mot-de-passe-de-demo' } })

export type LoginBody = z.infer<typeof loginBody>
