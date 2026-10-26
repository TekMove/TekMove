import { prisma } from '../lib/prisma.js'
import type { CreateUserBody, UpdateUserBody } from '../schemas/user.schema.js'
import { NotFoundError } from '../utils/http-error.js'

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

export function create(data: CreateUserBody) {
  return prisma.user.create({ data })
}

export function update(id: string, data: UpdateUserBody) {
  return prisma.user.update({ where: { id }, data })
}

export async function remove(id: string) {
  await prisma.user.delete({ where: { id } })
}
