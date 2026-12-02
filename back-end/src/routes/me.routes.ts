import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import * as meController from '../controllers/me.controller.js'
import { protectRoutes } from '../middlewares/auth.middleware.js'
import { errorResponses, noContentResponse } from '../schemas/common.schema.js'
import { myAssignmentSchema } from '../schemas/assignmentResult.schema.js'
import {
  pushTokenIdParams,
  pushTokenSchema,
  registerPushTokenBody,
} from '../schemas/pushToken.schema.js'
import { studentProfileSchema } from '../schemas/user.schema.js'
import { bulkCreateWishesBody, myWishesSchema } from '../schemas/wish.schema.js'

export async function meRoutes(app: FastifyInstance) {
  protectRoutes(app, 'STUDENT')

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/profile',
    {
      schema: {
        tags: ['me'],
        summary: 'Profil de l’étudiant connecté : vœux et valeurs de critères',
        response: { 200: studentProfileSchema, ...errorResponses(404) },
      },
    },
    meController.getProfile
  )

  router.get(
    '/wishes',
    {
      schema: {
        tags: ['me'],
        summary: 'Ses 5 vœux classés ; `locked` vaut true quand un résultat est publié',
        response: { 200: myWishesSchema, ...errorResponses(404) },
      },
    },
    meController.getWishes
  )

  router.put(
    '/wishes',
    {
      schema: {
        tags: ['me'],
        summary: 'Remplace ses 5 vœux (409 si un résultat est publié)',
        body: bulkCreateWishesBody,
        response: { 200: myWishesSchema, ...errorResponses(400, 404, 409) },
      },
    },
    meController.replaceWishes
  )

  router.get(
    '/assignment',
    {
      schema: {
        tags: ['me'],
        summary: 'Résultat publié de l’étudiant, avec l’explication de chaque vœu',
        response: { 200: myAssignmentSchema, ...errorResponses(404) },
      },
    },
    meController.getAssignment
  )

  router.post(
    '/push-tokens',
    {
      schema: {
        tags: ['me'],
        summary: 'Enregistre le jeton de notification de l’appareil (APNs)',
        body: registerPushTokenBody,
        response: { 201: pushTokenSchema, ...errorResponses(400) },
      },
    },
    meController.registerPushToken
  )

  router.delete(
    '/push-tokens/:id',
    {
      schema: {
        tags: ['me'],
        summary: 'Supprime un de ses jetons de notification',
        params: pushTokenIdParams,
        response: { 204: noContentResponse, ...errorResponses(400, 404) },
      },
    },
    meController.removePushToken
  )
}
