import type { FastifyReply, FastifyRequest } from 'fastify'
import { SESSION_COOKIE, sessionCookieOptions } from '../config/session.js'
import type { LoginBody } from '../schemas/auth.schema.js'
import * as authService from '../services/auth.service.js'

export async function login(request: FastifyRequest<{ Body: LoginBody }>, reply: FastifyReply) {
  const { user, token, expiresAt } = await authService.login(request.body)
  return reply
    .setCookie(SESSION_COOKIE, token, { ...sessionCookieOptions(request), expires: expiresAt })
    .send(user)
}

export async function logout(request: FastifyRequest, reply: FastifyReply) {
  const token = request.cookies[SESSION_COOKIE]
  if (token) {
    await authService.logout(token)
  }
  return reply.clearCookie(SESSION_COOKIE, sessionCookieOptions(request)).code(204).send()
}

export async function me(request: FastifyRequest, reply: FastifyReply) {
  return reply.send(request.user)
}
