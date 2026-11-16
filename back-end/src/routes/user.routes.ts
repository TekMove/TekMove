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
    {
      schema: {
        tags: ['users'],
        summary: 'List all users',
        description: 'Retrieves a list of all registered users in the system.',
        response: { 200: z.array(userSchema) },
      },
    },
    userController.list
  )

  router.get(
    '/:id',
    {
      schema: {
        tags: ['users'],
        summary: 'Get user by ID',
        description:
          'Retrieves detailed information for a specific user by their unique identifier.',
        params: userIdParams,
        response: { 200: userSchema },
      },
    },
    userController.getById
  )

  router.get(
    '/:id/student',
    {
      schema: {
        tags: ['users'],
        summary: 'Get student profile by user ID',
        description: 'Retrieves the student profile linked to the specified user ID if available.',
        params: userIdParams,
      },
    },
    userController.getStudentProfile
  )

  router.get(
    '/:id/student/values',
    {
      schema: {
        tags: ['users', 'criteria-values'],
        summary: 'Get student criteria values by user ID',
        description:
          'Retrieves all criterion values associated with the student profile of the specified user.',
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
        summary: 'Upsert student criterion value',
        description:
          'Creates or updates a single criterion value for the specified user student profile.',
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
        summary: 'Batch upsert student criteria values',
        description:
          'Creates or updates multiple criterion values in bulk for the specified user student profile.',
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
    {
      schema: {
        tags: ['users'],
        summary: 'Create a new user',
        description: 'Registers a new user account with optional student profile details.',
        body: createUserBody,
        response: { 201: userSchema },
      },
    },
    userController.create
  )

  router.patch(
    '/:id',
    {
      schema: {
        tags: ['users'],
        summary: 'Update user',
        description: 'Updates specific attributes of an existing user account.',
        params: userIdParams,
        body: updateUserBody,
        response: { 200: userSchema },
      },
    },
    userController.update
  )

  router.delete(
    '/:id',
    {
      schema: {
        tags: ['users'],
        summary: 'Delete user',
        description: 'Permanently deletes a user account and its associated resources.',
        params: userIdParams,
      },
    },
    userController.remove
  )
}
