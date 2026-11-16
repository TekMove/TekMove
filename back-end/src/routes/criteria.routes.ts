import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as criterionController from '../controllers/criteria.controller.js'
import { authenticate, requireRole } from '../middlewares/auth.middleware.js'
import {
  criterionDefinitionSchema,
  createCriterionDefinitionBody,
  updateCriterionDefinitionBody,
  criterionIdParams,
} from '../schemas/criteria.schema.js'

export async function criterionRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)
  app.addHook('onRequest', requireRole('ADMIN'))

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/',
    {
      schema: {
        tags: ['criteria'],
        summary: 'List criterion definitions',
        description: 'Retrieves all defined criteria available for student evaluation.',
        response: { 200: z.array(criterionDefinitionSchema) },
      },
    },
    criterionController.list
  )

  router.get(
    '/:id',
    {
      schema: {
        tags: ['criteria'],
        summary: 'Get criterion definition by ID',
        description: 'Retrieves details for a specific criterion definition.',
        params: criterionIdParams,
        response: { 200: criterionDefinitionSchema },
      },
    },
    criterionController.getById
  )

  router.post(
    '/',
    {
      schema: {
        tags: ['criteria'],
        summary: 'Create criterion definition',
        description: 'Creates a new criterion definition.',
        body: createCriterionDefinitionBody,
        response: { 201: criterionDefinitionSchema },
      },
    },
    criterionController.create
  )

  router.patch(
    '/:id',
    {
      schema: {
        tags: ['criteria'],
        summary: 'Update criterion definition',
        description: 'Updates an existing criterion definition.',
        params: criterionIdParams,
        body: updateCriterionDefinitionBody,
        response: { 200: criterionDefinitionSchema },
      },
    },
    criterionController.update
  )

  router.delete(
    '/:id',
    {
      schema: {
        tags: ['criteria'],
        summary: 'Delete criterion definition',
        description: 'Permanently deletes a criterion definition.',
        params: criterionIdParams,
      },
    },
    criterionController.remove
  )
}
