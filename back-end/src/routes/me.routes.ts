import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import * as meController from '../controllers/me.controller.js'
import { authenticate, requireRole } from '../middlewares/auth.middleware.js'
import { myAssignmentSchema } from '../schemas/assignmentResult.schema.js'
import {
  pushTokenIdParams,
  pushTokenSchema,
  registerPushTokenBody,
} from '../schemas/pushToken.schema.js'
import { studentProfileSchema } from '../schemas/user.schema.js'
import { bulkCreateWishesBody, myWishesSchema } from '../schemas/wish.schema.js'

export async function meRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)
  app.addHook('onRequest', requireRole('STUDENT'))

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/profile',
    { schema: { tags: ['me'], response: { 200: studentProfileSchema } } },
    meController.getProfile
  )

  router.get(
    '/wishes',
    { schema: { tags: ['me'], response: { 200: myWishesSchema } } },
    meController.getWishes
  )

  router.put(
    '/wishes',
    { schema: { tags: ['me'], body: bulkCreateWishesBody, response: { 200: myWishesSchema } } },
    meController.replaceWishes
  )

  router.get(
    '/assignment',
    { schema: { tags: ['me'], response: { 200: myAssignmentSchema } } },
    meController.getAssignment
  )

  router.post(
    '/push-tokens',
    { schema: { tags: ['me'], body: registerPushTokenBody, response: { 201: pushTokenSchema } } },
    meController.registerPushToken
  )

  router.delete(
    '/push-tokens/:id',
    { schema: { tags: ['me'], params: pushTokenIdParams } },
    meController.removePushToken
  )
}
