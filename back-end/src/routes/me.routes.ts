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
    {
      schema: {
        tags: ['me'],
        summary: 'Get current student profile',
        description: 'Retrieves the profile information for the currently authenticated student.',
        response: { 200: studentProfileSchema },
      },
    },
    meController.getProfile
  )

  router.get(
    '/wishes',
    {
      schema: {
        tags: ['me'],
        summary: 'Get current student wishes',
        description: 'Retrieves the university wishes submitted by the authenticated student.',
        response: { 200: myWishesSchema },
      },
    },
    meController.getWishes
  )

  router.put(
    '/wishes',
    {
      schema: {
        tags: ['me'],
        summary: 'Replace current student wishes',
        description: 'Bulk replaces or updates university wishes for the authenticated student.',
        body: bulkCreateWishesBody,
        response: { 200: myWishesSchema },
      },
    },
    meController.replaceWishes
  )

  router.get(
    '/assignment',
    {
      schema: {
        tags: ['me'],
        summary: 'Get current student assignment',
        description:
          'Retrieves the published university assignment result for the authenticated student.',
        response: { 200: myAssignmentSchema },
      },
    },
    meController.getAssignment
  )

  router.post(
    '/push-tokens',
    {
      schema: {
        tags: ['me'],
        summary: 'Register push notification token',
        description: 'Registers a push notification token for the authenticated user.',
        body: registerPushTokenBody,
        response: { 201: pushTokenSchema },
      },
    },
    meController.registerPushToken
  )

  router.delete(
    '/push-tokens/:id',
    {
      schema: {
        tags: ['me'],
        summary: 'Remove push notification token',
        description: 'Removes a registered push notification token.',
        params: pushTokenIdParams,
      },
    },
    meController.removePushToken
  )
}
