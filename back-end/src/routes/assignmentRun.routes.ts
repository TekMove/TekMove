import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as assignmentRunController from '../controllers/assignmentRun.controller.js'
import { authenticate, requireRole } from '../middlewares/auth.middleware.js'
import {
  assignmentRunIdParams,
  assignmentRunResultsQuery,
  assignmentRunResultsSchema,
  assignmentRunSchema,
  assignmentRunStatisticsSchema,
  comparisonQuery,
  comparisonSchema,
  createAssignmentRunBody,
  replayResultSchema,
} from '../schemas/assignmentRun.schema.js'

export async function assignmentRunRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)
  app.addHook('onRequest', requireRole('ADMIN'))

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/',
    {
      schema: {
        tags: ['simulations'],
        summary: 'List assignment simulation runs',
        description: 'Retrieves all assignment simulation execution runs.',
        response: { 200: z.array(assignmentRunSchema) },
      },
    },
    assignmentRunController.list
  )

  router.post(
    '/',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Create assignment run',
        description: 'Triggers a new assignment simulation run with specified parameters.',
        body: createAssignmentRunBody,
        response: { 201: assignmentRunSchema },
      },
    },
    assignmentRunController.create
  )

  router.get(
    '/comparison',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Compare assignment runs',
        description: 'Compares results and metrics between multiple assignment runs.',
        querystring: comparisonQuery,
        response: { 200: comparisonSchema },
      },
    },
    assignmentRunController.compare
  )

  router.get(
    '/:id',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Get assignment run by ID',
        description: 'Retrieves details for a specific assignment run.',
        params: assignmentRunIdParams,
        response: { 200: assignmentRunSchema },
      },
    },
    assignmentRunController.getById
  )

  router.delete(
    '/:id',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Delete assignment run',
        description: 'Deletes a specific assignment run.',
        params: assignmentRunIdParams,
      },
    },
    assignmentRunController.remove
  )

  router.get(
    '/:id/results',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Get assignment run results',
        description: 'Retrieves student assignment outcomes for a specific run.',
        params: assignmentRunIdParams,
        querystring: assignmentRunResultsQuery,
        response: { 200: assignmentRunResultsSchema },
      },
    },
    assignmentRunController.getResults
  )

  router.get(
    '/:id/statistics',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Get assignment run statistics',
        description:
          'Retrieves aggregate statistics and performance metrics for an assignment run.',
        params: assignmentRunIdParams,
        response: { 200: assignmentRunStatisticsSchema },
      },
    },
    assignmentRunController.getStatistics
  )

  router.post(
    '/:id/replay',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Replay assignment run',
        description: 'Replays an assignment simulation run.',
        params: assignmentRunIdParams,
        response: { 200: replayResultSchema },
      },
    },
    assignmentRunController.replay
  )

  router.post(
    '/:id/publication',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Publish assignment results',
        description: 'Publishes the assignment results so students can view their outcomes.',
        params: assignmentRunIdParams,
        response: { 200: assignmentRunSchema },
      },
    },
    assignmentRunController.publish
  )

  router.delete(
    '/:id/publication',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Unpublish assignment results',
        description: 'Unpublishes the assignment results.',
        params: assignmentRunIdParams,
        response: { 200: assignmentRunSchema },
      },
    },
    assignmentRunController.unpublish
  )
}
