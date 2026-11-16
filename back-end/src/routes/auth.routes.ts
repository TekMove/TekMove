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
    {
      schema: {
        tags: ['auth'],
        summary: 'User login',
        description: 'Authenticates a user with credentials and establishes a session.',
        body: loginBody,
        response: { 200: userSchema },
      },
    },
    authController.login
  )

  router.post(
    '/logout',
    {
      schema: {
        tags: ['auth'],
        summary: 'User logout',
        description: 'Terminates the current authenticated user session.',
      },
    },
    authController.logout
  )

  router.get(
    '/me',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['auth'],
        summary: 'Get authenticated user',
        description: 'Retrieves profile information for the currently logged-in user.',
        response: { 200: userSchema },
      },
    },
    authController.me
  )
}
