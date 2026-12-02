import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as ruleController from '../controllers/rule.controller.js'
import { protectRoutes } from '../middlewares/auth.middleware.js'
import { errorResponses, noContentResponse } from '../schemas/common.schema.js'
import {
  createRuleConfigurationBody,
  ruleConfigurationIdParams,
  ruleConfigurationListQuery,
  ruleConfigurationSchema,
  updateRuleConfigurationBody,
} from '../schemas/rule.schema.js'

export async function ruleRoutes(app: FastifyInstance) {
  protectRoutes(app, 'ADMIN')

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/',
    {
      schema: {
        tags: ['rules'],
        summary: 'Liste les configurations de règles (dernière version de chacune par défaut)',
        querystring: ruleConfigurationListQuery,
        response: { 200: z.array(ruleConfigurationSchema), ...errorResponses(400) },
      },
    },
    ruleController.list
  )

  router.get(
    '/:id',
    {
      schema: {
        tags: ['rules'],
        summary: 'Détail d’une version de configuration',
        params: ruleConfigurationIdParams,
        response: { 200: ruleConfigurationSchema, ...errorResponses(400, 404) },
      },
    },
    ruleController.getById
  )

  router.get(
    '/:id/versions',
    {
      schema: {
        tags: ['rules'],
        summary:
          'Historique des versions d’une configuration, de la plus récente à la plus ancienne',
        params: ruleConfigurationIdParams,
        response: { 200: z.array(ruleConfigurationSchema), ...errorResponses(400, 404) },
      },
    },
    ruleController.listVersions
  )

  router.post(
    '/',
    {
      schema: {
        tags: ['rules'],
        summary: 'Crée une configuration (version 1) : pondérations, seuils, bonus et départage',
        body: createRuleConfigurationBody,
        response: { 201: ruleConfigurationSchema, ...errorResponses(400) },
      },
    },
    ruleController.create
  )

  router.patch(
    '/:id',
    {
      schema: {
        tags: ['rules'],
        summary: 'Crée la version suivante de la configuration ; l’ancienne est conservée',
        description:
          'Une configuration n’est jamais modifiée en place : la réponse est une nouvelle version, avec un nouvel `id`. Seule la dernière version peut être modifiée (409 sinon).',
        params: ruleConfigurationIdParams,
        body: updateRuleConfigurationBody,
        response: { 200: ruleConfigurationSchema, ...errorResponses(400, 404, 409) },
      },
    },
    ruleController.update
  )

  router.delete(
    '/:id',
    {
      schema: {
        tags: ['rules'],
        summary: 'Supprime une version (409 si des simulations l’utilisent)',
        params: ruleConfigurationIdParams,
        response: { 204: noContentResponse, ...errorResponses(400, 404, 409) },
      },
    },
    ruleController.remove
  )
}
