import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as studentController from '../controllers/student.controller.js'
import * as criterionValueController from '../controllers/criterion-value.controller.js'
import { authenticate, requireRole } from '../middlewares/auth.middleware.js'
import {
  studentIdParams,
  criterionValueParams,
  upsertCriterionValueBody,
  criterionValueSchema,
} from '../schemas/criterion-value.schema.js'

export async function studentRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)
  app.addHook('onRequest', requireRole('ADMIN'))

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/:studentId',
    {
      schema: {
        tags: ['students'],
        summary: 'Get student by ID',
        description: 'Retrieves detailed student profile information using the student identifier.',
        params: studentIdParams,
      },
    },
    studentController.getById
  )

  router.get(
    '/:studentId/values',
    {
      schema: {
        tags: ['students', 'criteria-values'],
        summary: 'List student criterion values',
        description: 'Retrieves all evaluation criteria values for a specific student.',
        params: studentIdParams,
        response: {
          200: z.array(criterionValueSchema),
        },
      },
    },
    criterionValueController.listByStudent
  )

  router.put(
    '/:studentId/values',
    {
      schema: {
        tags: ['students', 'criteria-values'],
        summary: 'Upsert student criterion value',
        description: 'Creates or updates a criterion value for the specified student.',
        params: studentIdParams,
        body: upsertCriterionValueBody,
        response: {
          200: criterionValueSchema,
        },
      },
    },
    criterionValueController.upsert
  )

  router.post(
    '/:studentId/values/batch',
    {
      schema: {
        tags: ['students', 'criteria-values'],
        summary: 'Batch upsert student criterion values',
        description:
          'Creates or updates multiple criterion values in bulk for the specified student.',
        params: studentIdParams,
        body: z.array(upsertCriterionValueBody),
        response: {
          200: z.array(criterionValueSchema),
        },
      },
    },
    criterionValueController.batchUpsert
  )

  router.delete(
    '/:studentId/values/:criterionId',
    {
      schema: {
        tags: ['students', 'criteria-values'],
        summary: 'Delete student criterion value',
        description: 'Removes a specific criterion value entry for the student.',
        params: criterionValueParams,
      },
    },
    criterionValueController.remove
  )
}
