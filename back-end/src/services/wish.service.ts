import { prisma } from '../lib/prisma.js'
import type { BulkCreateWishesBody, MyWishes } from '../schemas/wish.schema.js'
import { BadRequestError, ConflictError, NotFoundError } from '../utils/http-error.js'
import { formatUniversitySummary, universitySummarySelect } from './university.service.js'

async function findStudentProfileId(userId: string) {
  const profile = await prisma.studentProfile.findUnique({
    where: { userId },
    select: { id: true },
  })
  if (!profile) {
    throw new NotFoundError('Student profile not found for this user')
  }
  return profile.id
}

async function areWishesLocked(db: Pick<typeof prisma, 'algorithmRun'> = prisma) {
  const publishedRuns = await db.algorithmRun.count({ where: { publishedAt: { not: null } } })
  return publishedRuns > 0
}

export async function findByUserId(userId: string): Promise<MyWishes> {
  const studentProfileId = await findStudentProfileId(userId)
  const [wishes, locked] = await Promise.all([
    prisma.wish.findMany({
      where: { studentProfileId },
      orderBy: { rank: 'asc' },
      select: {
        id: true,
        universityId: true,
        rank: true,
        createdAt: true,
        university: { select: universitySummarySelect },
      },
    }),
    areWishesLocked(),
  ])

  return {
    locked,
    wishes: wishes.map(({ university, ...wish }) => ({
      ...wish,
      university: formatUniversitySummary(university),
    })),
  }
}

export async function replaceForUser(userId: string, { wishes }: BulkCreateWishesBody) {
  const studentProfileId = await findStudentProfileId(userId)

  await prisma.$transaction(async (tx) => {
    if (await areWishesLocked(tx)) {
      throw new ConflictError('Wishes are locked because results have been published')
    }

    const universities = await tx.university.findMany({
      where: { id: { in: wishes.map((wish) => wish.universityId) } },
      select: { id: true },
    })
    const existingIds = new Set(universities.map((university) => university.id))
    const missingIndex = wishes.findIndex((wish) => !existingIds.has(wish.universityId))
    if (missingIndex !== -1) {
      throw new BadRequestError(`body/wishes/${missingIndex}/universityId University not found`)
    }

    await tx.wish.deleteMany({ where: { studentProfileId } })
    await tx.wish.createMany({
      data: wishes.map((wish) => ({ ...wish, studentProfileId })),
    })
  })

  return findByUserId(userId)
}
