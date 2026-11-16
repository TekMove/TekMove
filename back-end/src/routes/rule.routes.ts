import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as ruleController from '../controllers/rule.controller.js'
import { authenticate, requireRole } from '../middlewares/auth.middleware.js'
import {
  ruleConfigurationSchema,
  createRuleConfigurationBody,
  updateRuleConfigurationBody,
  ruleConfigurationIdParams,
} from '../schemas/rule.schema.js'

export async function ruleRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)
  app.addHook('onRequest', requireRole('ADMIN'))

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/',
    {
      schema: {
        tags: ['rules'],
        response: { 200: z.array(ruleConfigurationSchema) },
      },
    },
    ruleController.list
  )

  router.get(
    '/:id',
    {
      schema: {
        tags: ['rules'],
        params: ruleConfigurationIdParams,
        response: { 200: ruleConfigurationSchema },
      },
    },
    ruleController.getById
  )

  router.post(
    '/',
    {
      schema: {
        tags: ['rules'],
        body: createRuleConfigurationBody,
        response: { 201: ruleConfigurationSchema },
      },
    },
    ruleController.create
  )

  router.patch(
    '/:id',
    {
      schema: {
        tags: ['rules'],
        params: ruleConfigurationIdParams,
        body: updateRuleConfigurationBody,
        response: { 200: ruleConfigurationSchema },
      },
    },
    ruleController.update
  )

  router.delete(
    '/:id',
    {
      schema: {
        tags: ['rules'],
        params: ruleConfigurationIdParams,
        response: {
          204: z.null().describe('No content'),
          400: z.object({ message: z.string() }).describe('Business rule violation'),
        },
      },
    },
    ruleController.remove
  )
}
