import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as criterionValueController from '../controllers/criterion-value.controller.js'
import * as studentController from '../controllers/student.controller.js'
import { protectRoutes } from '../middlewares/auth.middleware.js'
import { errorResponses, noContentResponse } from '../schemas/common.schema.js'
import {
  batchUpsertCriterionValuesBody,
  criterionValueParams,
  criterionValueSchema,
  studentGeneratorParams,
  studentIdParams,
  upsertCriterionValueBody,
} from '../schemas/criterion-value.schema.js'
import { studentProfileSchema } from '../schemas/user.schema.js'
import * as studentService from '../services/student.service.js'

export async function studentRoutes(app: FastifyInstance) {
  protectRoutes(app, 'ADMIN')

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.post(
    '/generate',
    {
      schema: {
        tags: ['students'],
        summary: 'Générateur d’étudiant: Régénérer tous les étudiants',
        body: studentGeneratorParams,
        response: {
          200: z.object({
            success: z.boolean(),
            count: z.number(),
          }),
          ...errorResponses(400),
        },
      },
    },
    async (request, reply) => {
      const { count, seed, scenario } = request.body

      const result = await studentService.regenerateStudents({
        seed,
        count,
        scenario,
      })

      return reply.send(result)
    }
  )

  router.get(
    '/:studentId',
    {
      schema: {
        tags: ['students'],
        summary: 'Profil d’un étudiant : compte, vœux et valeurs de critères',
        params: studentIdParams,
        response: { 200: studentProfileSchema, ...errorResponses(400, 404) },
      },
    },
    studentController.getById
  )

  router.get(
    '/:studentId/values',
    {
      schema: {
        tags: ['students', 'criteria-values'],
        summary: 'Valeurs de critères d’un étudiant',
        params: studentIdParams,
        response: { 200: z.array(criterionValueSchema), ...errorResponses(400, 404) },
      },
    },
    criterionValueController.listByStudent
  )

  router.put(
    '/:studentId/values',
    {
      schema: {
        tags: ['students', 'criteria-values'],
        summary:
          'Définit la valeur d’un critère pour un étudiant (contrôlée selon le type et les bornes)',
        params: studentIdParams,
        body: upsertCriterionValueBody,
        response: { 200: criterionValueSchema, ...errorResponses(400, 404) },
      },
    },
    criterionValueController.upsert
  )

  router.post(
    '/:studentId/values/batch',
    {
      schema: {
        tags: ['students', 'criteria-values'],
        summary: 'Définit plusieurs valeurs de critères pour un étudiant',
        params: studentIdParams,
        body: batchUpsertCriterionValuesBody,
        response: { 200: z.array(criterionValueSchema), ...errorResponses(400, 404) },
      },
    },
    criterionValueController.batchUpsert
  )

  router.delete(
    '/:studentId/values/:criterionId',
    {
      schema: {
        tags: ['students', 'criteria-values'],
        summary: 'Supprime la valeur d’un critère pour un étudiant',
        params: criterionValueParams,
        response: { 204: noContentResponse, ...errorResponses(400, 404) },
      },
    },
    criterionValueController.remove
  )
}
