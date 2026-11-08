import { prisma } from '../lib/prisma.js'
import type { RegisterPushTokenBody } from '../schemas/pushToken.schema.js'
import { NotFoundError } from '../utils/http-error.js'

export function register(userId: string, { token, platform }: RegisterPushTokenBody) {
  return prisma.pushToken.upsert({
    where: { token },
    create: { token, platform, userId },
    update: { platform, userId },
  })
}

export async function remove(userId: string, id: string) {
  const { count } = await prisma.pushToken.deleteMany({ where: { id, userId } })
  if (count === 0) {
    throw new NotFoundError('Push token not found')
  }
}
