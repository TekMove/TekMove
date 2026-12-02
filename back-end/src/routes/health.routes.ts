import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as healthController from '../controllers/health.controller.js'

const healthResponse = z.object({
  status: z.enum(['ok', 'degraded']),
  db: z.enum(['up', 'down']),
})

export async function healthRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().get(
    '/',
    {
      schema: {
        tags: ['health'],
        summary: 'État de l’API et de la base de données',
        response: { 200: healthResponse, 503: healthResponse },
      },
    },
    healthController.getHealth
  )
}
