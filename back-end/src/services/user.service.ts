import { prisma } from '../lib/prisma.js'
import type { CreateUserBody, UpdateUserBody } from '../schemas/user.schema.js'
import { NotFoundError } from '../utils/http-error.js'
import { hashPassword } from '../utils/password.js'

function formatUser(user: any) {
  if (!user) return user
  return user
}

const userListIncludeConfig = {
  include: {
    student: {
      select: {
        id: true,
      },
    },
  },
}

const studentDetailIncludeConfig = {
  include: {
    user: true,
    wishes: true,
    criterionValues: {
      include: {
        criterion: true,
      },
    },
  },
}

export async function findAll() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    ...userListIncludeConfig,
  })
  return users.map(formatUser)
}

export async function findById(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    ...userListIncludeConfig,
  })
  if (!user) {
    throw new NotFoundError('User not found')
  }
  return formatUser(user)
}

export async function findStudentById(studentId: string) {
  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
    ...studentDetailIncludeConfig,
  })
  if (!student) {
    throw new NotFoundError('Student profile not found')
  }
  return student
}

export async function findStudentByUserId(userId: string) {
  const student = await prisma.studentProfile.findUnique({
    where: { userId },
    ...studentDetailIncludeConfig,
  })
  if (!student) {
    throw new NotFoundError('Student profile not found for this user')
  }
  return student
}

export async function create({ password, studentProfile, ...data }: CreateUserBody) {
  const user = await prisma.user.create({
    data: {
      ...data,
      passwordHash: await hashPassword(password),
      student: studentProfile
        ? {
            create: {
              criterionValues: studentProfile.criterionValues
                ? {
                    create: studentProfile.criterionValues.map((cv) => ({
                      criterionId: cv.criterionId,
                      value: cv.value,
                    })),
                  }
                : undefined,
              wishes: studentProfile.wishes
                ? {
                    create: studentProfile.wishes.map((wish) => ({
                      universityId: wish.universityId,
                      rank: wish.rank,
                    })),
                  }
                : undefined,
            },
          }
        : undefined,
    },
    ...userListIncludeConfig,
  })

  return user
}

export async function update(id: string, { password, studentProfile, ...data }: UpdateUserBody) {
  const user = await prisma.user.update({
    where: { id },
    data: {
      ...data,
      passwordHash: password ? await hashPassword(password) : undefined,
      sessions: password ? { deleteMany: {} } : undefined,
      student: studentProfile
        ? {
            upsert: {
              create: {
                criterionValues: studentProfile.criterionValues
                  ? {
                      create: studentProfile.criterionValues.map((cv) => ({
                        criterionId: cv.criterionId,
                        value: cv.value,
                      })),
                    }
                  : undefined,
                wishes: studentProfile.wishes
                  ? {
                      create: studentProfile.wishes.map((wish) => ({
                        universityId: wish.universityId,
                        rank: wish.rank,
                      })),
                    }
                  : undefined,
              },
              update: {
                criterionValues: studentProfile.criterionValues
                  ? {
                      deleteMany: {},
                      create: studentProfile.criterionValues.map((cv) => ({
                        criterionId: cv.criterionId,
                        value: cv.value,
                      })),
                    }
                  : undefined,
                wishes: studentProfile.wishes
                  ? {
                      deleteMany: {},
                      create: studentProfile.wishes.map((wish) => ({
                        universityId: wish.universityId,
                        rank: wish.rank,
                      })),
                    }
                  : undefined,
              },
            },
          }
        : undefined,
    },
    ...userListIncludeConfig,
  })

  return user
}

export async function remove(id: string) {
  await prisma.user.delete({ where: { id: id } })
}
