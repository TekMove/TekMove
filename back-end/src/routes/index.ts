import type { FastifyInstance } from 'fastify'
import { authRoutes } from './auth.routes.js'
import { healthRoutes } from './health.routes.js'
import { meRoutes } from './me.routes.js'
import { userRoutes } from './user.routes.js'
import { universitiesRoutes } from './universities.routes.js'

export async function routes(app: FastifyInstance) {
  await app.register(healthRoutes, { prefix: '/health' })
  await app.register(authRoutes, { prefix: '/auth' })
  await app.register(meRoutes, { prefix: '/me' })
  await app.register(userRoutes, { prefix: '/users' })
  await app.register(universitiesRoutes, { prefix: '/universities' })
}
