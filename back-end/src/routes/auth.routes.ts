import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import * as authController from '../controllers/auth.controller.js'
import { authenticate } from '../middlewares/auth.middleware.js'
import { loginBody } from '../schemas/auth.schema.js'
import { userSchema } from '../schemas/user.schema.js'

export async function authRoutes(app: FastifyInstance) {
  const router = app.withTypeProvider<ZodTypeProvider>()

  router.post(
    '/login',
    { schema: { tags: ['auth'], body: loginBody, response: { 200: userSchema } } },
    authController.login,
  )

  router.post('/logout', { schema: { tags: ['auth'] } }, authController.logout)

  router.get(
    '/me',
    { onRequest: [authenticate], schema: { tags: ['auth'], response: { 200: userSchema } } },
    authController.me,
  )
}
