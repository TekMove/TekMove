import { prisma } from '../lib/prisma.js'
import type { CreateUserBody, UpdateUserBody } from '../schemas/user.schema.js'
import { NotFoundError } from '../utils/http-error.js'
import { hashPassword } from '../utils/password.js'

function formatStudent(student: any) {
  if (!student) return student
  return {
    ...student,
    gpa: student.gpa !== null && student.gpa !== undefined ? Number(student.gpa) : student.gpa,
    englishScoreValue:
      student.englishScoreValue !== null && student.englishScoreValue !== undefined
        ? Number(student.englishScoreValue)
        : student.englishScoreValue,
  }
}

function formatUser(user: any) {
  if (!user) return user
  return {
    ...user,
    student: formatStudent(user.student),
  }
}

export async function findAll() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      student: {
        include: { wishes: true },
      },
    },
  })
  return users.map(formatUser)
}

export async function findById(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      student: {
        include: { wishes: true },
      },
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
    include: { wishes: true },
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
              gpa: studentProfile.gpa,
              englishScoreType: studentProfile.englishScoreType,
              englishScoreValue: studentProfile.englishScoreValue,
              associativeSkill: studentProfile.associativeSkill,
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
      student: {
        include: { wishes: true },
      },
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
                gpa: studentProfile.gpa ?? 0,
                englishScoreType: studentProfile.englishScoreType ?? 'IELTS',
                englishScoreValue: studentProfile.englishScoreValue ?? 0,
                associativeSkill: studentProfile.associativeSkill ?? 0,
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
                ...(studentProfile.gpa !== undefined && { gpa: studentProfile.gpa }),
                ...(studentProfile.englishScoreType !== undefined && {
                  englishScoreType: studentProfile.englishScoreType,
                }),
                ...(studentProfile.englishScoreValue !== undefined && {
                  englishScoreValue: studentProfile.englishScoreValue,
                }),
                ...(studentProfile.associativeSkill !== undefined && {
                  associativeSkill: studentProfile.associativeSkill,
                }),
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
      student: {
        include: { wishes: true },
      },
    },
  })

  return formatUser(user)
}

export async function remove(id: string) {
  await prisma.user.delete({ where: { id } })
}
