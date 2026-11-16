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
        params: criterionValueParams,
      },
    },
    criterionValueController.remove
  )
}
