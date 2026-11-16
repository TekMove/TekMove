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
        summary: 'List universities',
        description: 'Retrieves a list of universities with optional filters via query parameters.',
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
        summary: 'Get university by ID',
        description: 'Retrieves detailed information for a specific university.',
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
        summary: 'Create university',
        description: 'Creates a new university record (Admin only).',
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
        summary: 'Update university',
        description: 'Updates an existing university record (Admin only).',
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
        summary: 'Delete university',
        description: 'Permanently deletes a university record (Admin only).',
        params: universityIdParams,
      },
    },
    universityController.remove
  )
}
