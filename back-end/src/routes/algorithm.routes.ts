import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as algorithmController from '../controllers/algorithm.controller.js'
import { authenticate, requireRole } from '../middlewares/auth.middleware.js'
import { algorithmSchema } from '../schemas/assignmentRun.schema.js'

export async function algorithmRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)
  app.addHook('onRequest', requireRole('ADMIN'))

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/',
    {
      schema: {
        tags: ['simulations'],
        summary: 'List available algorithms',
        description: 'Retrieves the list of assignment algorithms available for simulations.',
        response: { 200: z.array(algorithmSchema) },
      },
    },
    algorithmController.list
  )
}
