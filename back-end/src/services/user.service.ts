import type { Prisma } from '../generated/prisma/client.js'
import { UserRole } from '../generated/prisma/enums.js'
import { prisma } from '../lib/prisma.js'
import type {
  CreateStudentProfileBody,
  CreateUserBody,
  UpdateUserBody,
} from '../schemas/user.schema.js'
import { BadRequestError, ConflictError, NotFoundError } from '../utils/http-error.js'
import { hashPassword } from '../utils/password.js'
import { assertValidValues } from './criterionValue.service.js'

const userInclude = {
  student: { select: { id: true } },
} satisfies Prisma.UserInclude

const studentInclude = {
  user: true,
  wishes: true,
  criterionValues: { include: { criterion: true } },
} satisfies Prisma.StudentProfileInclude

async function assertValidStudentProfile(role: UserRole, profile?: CreateStudentProfileBody) {
  if (!profile) {
    return
  }
  if (role === UserRole.ADMIN) {
    throw new BadRequestError('body/studentProfile An administrator cannot have a student profile')
  }
  if (profile.criterionValues) {
    await assertValidValues(
      profile.criterionValues,
      (index) => `body/studentProfile/criterionValues/${index}`
    )
  }
}

async function assertNotLastAdmin(id: string) {
  const otherAdmins = await prisma.user.count({
    where: { role: UserRole.ADMIN, id: { not: id } },
  })
  if (otherAdmins === 0) {
    throw new ConflictError('The last administrator account cannot be deleted or demoted')
  }
}

function profileContent({ criterionValues, wishes }: CreateStudentProfileBody = {}) {
  return {
    criterionValues: criterionValues ? { create: criterionValues } : undefined,
    wishes: wishes ? { create: wishes } : undefined,
  }
}

export function findAll() {
  return prisma.user.findMany({ orderBy: { createdAt: 'desc' }, include: userInclude })
}

export async function findById(id: string) {
  const user = await prisma.user.findUnique({ where: { id }, include: userInclude })
  if (!user) {
    throw new NotFoundError('User not found')
  }
  return user
}

export async function findStudentById(studentId: string) {
  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
    include: studentInclude,
  })
  if (!student) {
    throw new NotFoundError('Student profile not found')
  }
  return student
}

export async function findStudentByUserId(userId: string) {
  const student = await prisma.studentProfile.findUnique({
    where: { userId },
    include: studentInclude,
  })
  if (!student) {
    throw new NotFoundError('Student profile not found for this user')
  }
  return student
}

export async function create({ password, studentProfile, ...data }: CreateUserBody) {
  await assertValidStudentProfile(data.role, studentProfile)

  return prisma.user.create({
    data: {
      ...data,
      passwordHash: await hashPassword(password),
      student:
        data.role === UserRole.STUDENT ? { create: profileContent(studentProfile) } : undefined,
    },
    include: userInclude,
  })
}

export async function update(id: string, { password, studentProfile, ...data }: UpdateUserBody) {
  const current = await findById(id)
  const role = data.role ?? current.role
  if (current.role === UserRole.ADMIN && role !== UserRole.ADMIN) {
    await assertNotLastAdmin(id)
  }
  await assertValidStudentProfile(role, studentProfile)

  const { criterionValues, wishes } = profileContent(studentProfile)
  const student =
    role === UserRole.STUDENT
      ? {
          upsert: {
            create: { criterionValues, wishes },
            update: {
              criterionValues: criterionValues && { deleteMany: {}, ...criterionValues },
              wishes: wishes && { deleteMany: {}, ...wishes },
            },
          },
        }
      : current.student
        ? { delete: true }
        : undefined

  return prisma.user.update({
    where: { id },
    data: {
      ...data,
      passwordHash: password ? await hashPassword(password) : undefined,
      sessions: password ? { deleteMany: {} } : undefined,
      student,
    },
    include: userInclude,
  })
}

export async function remove(id: string) {
  const user = await findById(id)
  if (user.role === UserRole.ADMIN) {
    await assertNotLastAdmin(id)
  }
  await prisma.user.delete({ where: { id } })
}
