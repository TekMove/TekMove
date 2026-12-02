import type { FastifyInstance } from 'fastify'
import { algorithmRoutes } from './algorithm.routes.js'
import { assignmentRunRoutes } from './assignmentRun.routes.js'
import { authRoutes } from './auth.routes.js'
import { healthRoutes } from './health.routes.js'
import { meRoutes } from './me.routes.js'
import { userRoutes } from './user.routes.js'
import { universitiesRoutes } from './universities.routes.js'
import { criterionRoutes as criteriaRoutes } from './criteria.routes.js'
import { ruleRoutes } from './rule.routes.js'
import { statisticsRoutes } from './statistics.routes.js'
import { studentRoutes } from './student.routes.js'

export async function routes(app: FastifyInstance) {
  await app.register(healthRoutes, { prefix: '/health' })
  await app.register(authRoutes, { prefix: '/auth' })
  await app.register(meRoutes, { prefix: '/me' })
  await app.register(userRoutes, { prefix: '/users' })
  await app.register(universitiesRoutes, { prefix: '/universities' })
  await app.register(criteriaRoutes, { prefix: '/criteria' })
  await app.register(ruleRoutes, { prefix: '/rules' })
  await app.register(studentRoutes, { prefix: '/student' })
  await app.register(algorithmRoutes, { prefix: '/algorithms' })
  await app.register(assignmentRunRoutes, { prefix: '/assignment-runs' })
  await app.register(statisticsRoutes, { prefix: '/statistics' })
}
