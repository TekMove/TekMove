import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as userController from '../controllers/user.controller.js'
import { authenticate, requireRole } from '../middlewares/auth.middleware.js'
import { createUserBody, updateUserBody, userIdParams, userSchema } from '../schemas/user.schema.js'

export async function userRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)
  app.addHook('onRequest', requireRole('ADMIN'))

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/',
    { schema: { tags: ['users'], response: { 200: z.array(userSchema) } } },
    userController.list
  )

  router.get(
    '/:id',
    { schema: { tags: ['users'], params: userIdParams, response: { 200: userSchema } } },
    userController.getById
  )

  router.get(
    '/:id/student',
    { schema: { tags: ['users'], params: userIdParams } },
    userController.getStudentProfile
  )

  router.post(
    '/',
    { schema: { tags: ['users'], body: createUserBody, response: { 201: userSchema } } },
    userController.create
  )

  router.patch(
    '/:id',
    {
      schema: {
        tags: ['users'],
        params: userIdParams,
        body: updateUserBody,
        response: { 200: userSchema },
      },
    },
    userController.update
  )

  router.delete(
    '/:id',
    { schema: { tags: ['users'], params: userIdParams } },
    userController.remove
  )
}
