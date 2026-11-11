import { prisma } from '../lib/prisma.js'
import type { CreateUserBody, UpdateUserBody } from '../schemas/user.schema.js'
import { NotFoundError } from '../utils/http-error.js'
import { hashPassword } from '../utils/password.js'

function formatStudent(student: any) {
  if (!student) return student
  return student
}

function formatUser(user: any) {
  if (!user) return user
  return {
    ...user,
    student: formatStudent(user.student),
  }
}

const studentListIncludeConfig = {
  include: {
    wishes: true,
  },
}

const studentDetailIncludeConfig = {
  include: {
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
    include: {
      student: studentListIncludeConfig,
    },
  })
  return users.map(formatUser)
}

export async function findById(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      student: studentListIncludeConfig,
    },
  })
  if (!user) {
    throw new NotFoundError('User not found')
  }
  return formatUser(user)
}

export async function findStudentByUserId(userId: string) {
  const student = await prisma.studentProfile.findUnique({
    where: { userId },
    ...studentDetailIncludeConfig,
  })
  if (!student) {
    throw new NotFoundError('Student profile not found for this user')
  }
  return formatStudent(student)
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
    include: {
      student: studentDetailIncludeConfig,
    },
  })

  return formatUser(user)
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
    include: {
      student: studentDetailIncludeConfig,
    },
  })

  return formatUser(user)
}

export async function remove(id: string) {
  await prisma.user.delete({ where: { id: id } })
}
