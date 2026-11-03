import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as universityController from '../controllers/university.controller.js'
import { authenticate, requireRole } from '../middlewares/auth.middleware.js'
import {
  createUniversityBody,
  universityIdParams,
  universityQuerySchema,
  universitySchema,
} from '../schemas/university.schema.js'

export async function universitiesRoutes(app: FastifyInstance) {
  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/',
    {
      schema: {
        tags: ['universities'],
        querystring: universityQuerySchema,
        response: { 200: z.array(universitySchema) },
      },
    },
    universityController.list
  )

  router.get(
    '/:id',
    {
      schema: {
        tags: ['universities'],
        params: universityIdParams,
        response: { 200: universitySchema },
      },
    },
    universityController.getById
  )

  router.post(
    '/',
    {
      onRequest: [authenticate, requireRole('ADMIN')],
      schema: {
        tags: ['universities'],
        body: createUniversityBody,
        response: { 201: universitySchema },
      },
    },
    universityController.create
  )

  router.patch(
    '/:id',
    {
      onRequest: [authenticate, requireRole('ADMIN')],
      schema: {
        tags: ['universities'],
        params: universityIdParams,
        body: createUniversityBody,
        response: { 200: universitySchema },
      },
    },
    universityController.update
  )

  router.delete(
    '/:id',
    {
      onRequest: [authenticate, requireRole('ADMIN')],
      schema: {
        tags: ['universities'],
        params: universityIdParams,
      },
    },
    universityController.remove
  )
}
