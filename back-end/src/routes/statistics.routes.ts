import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import * as statisticsController from '../controllers/statistics.controller.js'
import { protectRoutes } from '../middlewares/auth.middleware.js'
import { wishDemandSchema } from '../schemas/statistics.schema.js'

export async function statisticsRoutes(app: FastifyInstance) {
  protectRoutes(app, 'ADMIN')

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/wishes',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Demande actuelle par destination, comparée au nombre de places',
        response: { 200: wishDemandSchema },
      },
    },
    statisticsController.getWishDemand
  )
}
