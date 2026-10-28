import { createHash, randomBytes } from 'node:crypto'
import { SESSION_TTL_MS } from '../config/session.js'
import { prisma } from '../lib/prisma.js'
import type { LoginBody } from '../schemas/auth.schema.js'
import { UnauthorizedError } from '../utils/http-error.js'
import { hashPassword, verifyPassword } from '../utils/password.js'

// Hash factice : un email inconnu coûte autant qu'un mauvais mot de passe (anti-énumération par timing)
const dummyHash = await hashPassword(randomBytes(32).toString('hex'))

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export async function login({ email, password }: LoginBody) {
  const user = await prisma.user.findUnique({ where: { email }, omit: { passwordHash: false } })
  const isValid = await verifyPassword(user?.passwordHash ?? dummyHash, password)
  if (!user || !isValid) {
    throw new UnauthorizedError('Invalid email or password')
  }

  await prisma.session.deleteMany({ where: { userId: user.id, expiresAt: { lte: new Date() } } })

  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
  await prisma.session.create({ data: { tokenHash: hashToken(token), userId: user.id, expiresAt } })

  const { passwordHash: _, ...safeUser } = user
  return { user: safeUser, token, expiresAt }
}

export async function logout(token: string) {
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } })
}

export async function getUserFromSession(token: string) {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  })
  if (!session || session.expiresAt <= new Date()) {
    throw new UnauthorizedError()
  }
  return session.user
}
