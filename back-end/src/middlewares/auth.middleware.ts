import type { FastifyInstance, FastifyRequest } from 'fastify'
import { SESSION_COOKIE } from '../config/session.js'
import { errorResponses } from '../schemas/common.schema.js'
import type { User } from '../schemas/user.schema.js'
import * as authService from '../services/auth.service.js'
import { ForbiddenError, UnauthorizedError } from '../utils/http-error.js'

declare module 'fastify' {
  interface FastifyRequest {
    user?: User
  }
}

export const SESSION_SECURITY = [{ sessionCookie: [] }]

export async function authenticate(request: FastifyRequest) {
  const token = request.cookies[SESSION_COOKIE]
  if (!token) {
    throw new UnauthorizedError()
  }
  request.user = await authService.getUserFromSession(token)
}

export function requireRole(...roles: User['role'][]) {
  return async (request: FastifyRequest) => {
    if (!request.user || !roles.includes(request.user.role)) {
      throw new ForbiddenError()
    }
  }
}

export function protectRoutes(app: FastifyInstance, ...roles: User['role'][]) {
  app.addHook('onRequest', authenticate)
  if (roles.length > 0) {
    app.addHook('onRequest', requireRole(...roles))
  }
  const authErrors = roles.length > 0 ? errorResponses(401, 403) : errorResponses(401)
  app.addHook('onRoute', (route) => {
    route.schema = {
      ...route.schema,
      security: SESSION_SECURITY,
      response: { ...(route.schema?.response as object | undefined), ...authErrors },
    }
  })
}
