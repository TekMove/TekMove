import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as studentController from '../controllers/student.controller.js'
import { authenticate, requireRole } from '../middlewares/auth.middleware.js'

export async function studentRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)
  app.addHook('onRequest', requireRole('ADMIN'))

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/:studentId',
    {
      schema: {
        tags: ['students'],
        params: z.object({ studentId: z.uuid() }),
      },
    },
    studentController.getById
  )
}
