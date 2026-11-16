import type { CookieSerializeOptions } from '@fastify/cookie'
import type { FastifyRequest } from 'fastify'

export const SESSION_COOKIE = 'session'

export const SESSION_TTL_MS = 24 * 60 * 60 * 1000

export function sessionCookieOptions({ protocol }: Pick<FastifyRequest, 'protocol'>) {
  return {
    httpOnly: true,
    secure: protocol === 'https',
    sameSite: 'lax',
    path: '/api',
  } satisfies CookieSerializeOptions
}
