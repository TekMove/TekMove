import type { FastifyRequest } from 'fastify'
import { SESSION_COOKIE } from '../config/session.js'
import type { User } from '../schemas/user.schema.js'
import * as authService from '../services/auth.service.js'
import { ForbiddenError, UnauthorizedError } from '../utils/http-error.js'

declare module 'fastify' {
  interface FastifyRequest {
    user?: User
  }
}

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
