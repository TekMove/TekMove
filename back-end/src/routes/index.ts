import type { FastifyInstance } from 'fastify'
import { healthRoutes } from './health.routes.js'
import { userRoutes } from './user.routes.js'

export async function routes(app: FastifyInstance) {
  await app.register(healthRoutes, { prefix: '/health' })
  await app.register(userRoutes, { prefix: '/users' })
}
