import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as universityController from '../controllers/university.controller.js'
import { authenticate, requireRole, SESSION_SECURITY } from '../middlewares/auth.middleware.js'
import { errorResponses, noContentResponse } from '../schemas/common.schema.js'
import {
  createUniversityBody,
  universityIdParams,
  universityQuerySchema,
  universitySchema,
  updateUniversityBody,
} from '../schemas/university.schema.js'

export async function universitiesRoutes(app: FastifyInstance) {
  const router = app.withTypeProvider<ZodTypeProvider>()
  const adminOnly = [authenticate, requireRole('ADMIN')]

  router.get(
    '/',
    {
      schema: {
        tags: ['universities'],
        summary: 'Catalogue des destinations, filtrable (continent, pays, langue, anglais, coût)',
        description:
          '`maxEnglishTier` garde les destinations dont l’exigence d’anglais ne dépasse pas le palier donné : 1 = IELTS 5,5 / TOEIC 700, 2 = 6,0 / 750, 3 = 6,5 / 800, 4 = 7,0 / 850, 5 = 7,5 / 900.',
        querystring: universityQuerySchema,
        response: { 200: z.array(universitySchema), ...errorResponses(400) },
      },
    },
    universityController.list
  )

  router.get(
    '/:id',
    {
      schema: {
        tags: ['universities'],
        summary: 'Fiche d’une destination, avec ses photos et ses sources',
        params: universityIdParams,
        response: { 200: universitySchema, ...errorResponses(400, 404) },
      },
    },
    universityController.getById
  )

  router.post(
    '/',
    {
      onRequest: adminOnly,
      schema: {
        tags: ['universities'],
        summary: 'Ajoute une destination',
        security: SESSION_SECURITY,
        body: createUniversityBody,
        response: { 201: universitySchema, ...errorResponses(400, 401, 403, 409) },
      },
    },
    universityController.create
  )

  router.patch(
    '/:id',
    {
      onRequest: adminOnly,
      schema: {
        tags: ['universities'],
        summary: 'Modifie une destination (seuls les champs envoyés changent)',
        security: SESSION_SECURITY,
        params: universityIdParams,
        body: updateUniversityBody,
        response: { 200: universitySchema, ...errorResponses(400, 401, 403, 404, 409) },
      },
    },
    universityController.update
  )

  router.delete(
    '/:id',
    {
      onRequest: adminOnly,
      schema: {
        tags: ['universities'],
        summary:
          'Supprime une destination (409 si des simulations ou un résultat publié en dépendent)',
        security: SESSION_SECURITY,
        params: universityIdParams,
        response: { 204: noContentResponse, ...errorResponses(400, 401, 403, 404, 409) },
      },
    },
    universityController.remove
  )
}
