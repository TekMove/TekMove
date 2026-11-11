import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as userController from '../controllers/user.controller.js'
import { authenticate, requireRole } from '../middlewares/auth.middleware.js'
import { createUserBody, updateUserBody, userIdParams, userSchema } from '../schemas/user.schema.js'
import { upsertCriterionValueBody, criterionDefinitionSchema } from '../schemas/criteria.schema.js'

export async function userRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)
  app.addHook('onRequest', requireRole('ADMIN'))

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/',
    { schema: { tags: ['users'], response: { 200: z.array(userSchema) } } },
    userController.list
  )

  router.get(
    '/:id',
    { schema: { tags: ['users'], params: userIdParams, response: { 200: userSchema } } },
    userController.getById
  )

  router.get(
    '/:id/student',
    { schema: { tags: ['users'], params: userIdParams } },
    userController.getStudentProfile
  )

  router.get(
    '/:id/student/values',
    {
      schema: {
        tags: ['users', 'criteria-values'],
        params: userIdParams,
        response: {
          200: z.array(
            z.object({
              id: z.uuid(),
              studentId: z.uuid(),
              criterionId: z.uuid(),
              value: z.any(),
              criterion: criterionDefinitionSchema.optional(),
            })
          ),
        },
      },
    },
    userController.getStudentCriteriaValues
  )

  router.put(
    '/:id/student/values',
    {
      schema: {
        tags: ['users', 'criteria-values'],
        params: userIdParams,
        body: upsertCriterionValueBody,
        response: {
          200: z.object({
            id: z.uuid(),
            studentId: z.uuid(),
            criterionId: z.uuid(),
            value: z.any(),
          }),
        },
      },
    },
    userController.upsertStudentCriterionValue
  )

  router.post(
    '/:id/student/values/batch',
    {
      schema: {
        tags: ['users', 'criteria-values'],
        params: userIdParams,
        body: z.array(upsertCriterionValueBody),
        response: {
          200: z.array(
            z.object({
              id: z.uuid(),
              studentId: z.uuid(),
              criterionId: z.uuid(),
              value: z.any(),
            })
          ),
        },
      },
    },
    userController.batchUpsertStudentCriteriaValues
  )

  router.post(
    '/',
    { schema: { tags: ['users'], body: createUserBody, response: { 201: userSchema } } },
    userController.create
  )

  router.patch(
    '/:id',
    {
      schema: {
        tags: ['users'],
        params: userIdParams,
        body: updateUserBody,
        response: { 200: userSchema },
      },
    },
    userController.update
  )

  router.delete(
    '/:id',
    { schema: { tags: ['users'], params: userIdParams } },
    userController.remove
  )
}
