import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as assignmentRunController from '../controllers/assignmentRun.controller.js'
import { protectRoutes } from '../middlewares/auth.middleware.js'
import { errorResponses, noContentResponse } from '../schemas/common.schema.js'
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
  protectRoutes(app, 'ADMIN')

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Historique des simulations et de leurs indicateurs',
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
        summary: 'Lance une simulation d’affectation',
        description:
          'Avec `sourceRunId`, la simulation reprend les étudiants, les vœux et les destinations figés d’une simulation existante : c’est le mode « et si », qui compare deux configurations sur la même population.',
        body: createAssignmentRunBody,
        response: { 201: assignmentRunSchema, ...errorResponses(400, 404) },
      },
    },
    assignmentRunController.create
  )

  router.get(
    '/comparison',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Compare deux simulations côte à côte',
        querystring: comparisonQuery,
        response: { 200: comparisonSchema, ...errorResponses(400, 404) },
      },
    },
    assignmentRunController.compare
  )

  router.get(
    '/:id',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Détail et indicateurs d’une simulation',
        params: assignmentRunIdParams,
        response: { 200: assignmentRunSchema, ...errorResponses(400, 404) },
      },
    },
    assignmentRunController.getById
  )

  router.delete(
    '/:id',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Supprime une simulation (409 si elle est publiée)',
        params: assignmentRunIdParams,
        response: { 204: noContentResponse, ...errorResponses(400, 404, 409) },
      },
    },
    assignmentRunController.remove
  )

  router.get(
    '/:id/results',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Résultat de chaque étudiant, paginé et filtrable',
        params: assignmentRunIdParams,
        querystring: assignmentRunResultsQuery,
        response: { 200: assignmentRunResultsSchema, ...errorResponses(400, 404) },
      },
    },
    assignmentRunController.getResults
  )

  router.get(
    '/:id/statistics',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Répartition des rangs obtenus, remplissage et demande par destination',
        params: assignmentRunIdParams,
        response: { 200: assignmentRunStatisticsSchema, ...errorResponses(400, 404) },
      },
    },
    assignmentRunController.getStatistics
  )

  router.post(
    '/:id/replay',
    {
      schema: {
        tags: ['simulations'],
        summary:
          'Rejoue la simulation depuis ses entrées figées et vérifie que le résultat est identique',
        params: assignmentRunIdParams,
        response: { 200: replayResultSchema, ...errorResponses(400, 404) },
      },
    },
    assignmentRunController.replay
  )

  router.post(
    '/:id/publication',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Publie le résultat officiel, verrouille les vœux et notifie les étudiants',
        params: assignmentRunIdParams,
        response: { 200: assignmentRunSchema, ...errorResponses(400, 404) },
      },
    },
    assignmentRunController.publish
  )

  router.delete(
    '/:id/publication',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Annule la publication et rouvre la saisie des vœux',
        params: assignmentRunIdParams,
        response: { 200: assignmentRunSchema, ...errorResponses(400, 404) },
      },
    },
    assignmentRunController.unpublish
  )
}
