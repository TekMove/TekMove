import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as algorithmController from '../controllers/algorithm.controller.js'
import { protectRoutes } from '../middlewares/auth.middleware.js'
import { algorithmSchema } from '../schemas/assignmentRun.schema.js'

export async function algorithmRoutes(app: FastifyInstance) {
  protectRoutes(app, 'ADMIN')

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Algorithmes d’affectation disponibles',
        response: { 200: z.array(algorithmSchema) },
      },
    },
    algorithmController.list
  )
}
