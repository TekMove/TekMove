import { prisma } from '../lib/prisma.js'
import type { CreateUserBody, UpdateUserBody } from '../schemas/user.schema.js'
import { NotFoundError } from '../utils/http-error.js'
import { hashPassword } from '../utils/password.js'

export function findAll() {
  return prisma.user.findMany({ orderBy: { createdAt: 'desc' } })
}

export async function findById(id: string) {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) {
    throw new NotFoundError('User not found')
  }
  return user
}

export async function create({ password, studentProfile, ...data }: CreateUserBody) {
  return prisma.user.create({
    data: {
      ...data,
      passwordHash: await hashPassword(password),
      student: studentProfile && { create: studentProfile },
    },
  })
}

export async function update(id: string, { password, studentProfile, ...data }: UpdateUserBody) {
  return prisma.user.update({
    where: { id },
    data: {
      ...data,
      passwordHash: password && (await hashPassword(password)),
      sessions: password ? { deleteMany: {} } : undefined,
      student: studentProfile && { update: studentProfile },
    },
  })
}

export async function remove(id: string) {
  await prisma.user.delete({ where: { id } })
}
