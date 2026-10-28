import type { CookieSerializeOptions } from '@fastify/cookie'
import { env } from './env.js'

export const SESSION_COOKIE = 'session'

export const SESSION_TTL_MS = 24 * 60 * 60 * 1000

export const sessionCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api',
} satisfies CookieSerializeOptions
