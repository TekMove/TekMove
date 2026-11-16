import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import * as statisticsController from '../controllers/statistics.controller.js'
import { authenticate, requireRole } from '../middlewares/auth.middleware.js'
import { wishDemandSchema } from '../schemas/statistics.schema.js'

export async function statisticsRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)
  app.addHook('onRequest', requireRole('ADMIN'))

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/wishes',
    {
      schema: {
        tags: ['simulations'],
        summary: 'Get wish demand statistics',
        description: 'Retrieves demand statistics for university wishes across students.',
        response: { 200: wishDemandSchema },
      },
    },
    statisticsController.getWishDemand
  )
}
