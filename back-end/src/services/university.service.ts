import type { EnglishScoreType, Prisma } from '../generated/prisma/client.js'
import { prisma } from '../lib/prisma.js'
import type {
  CreateUniversityBody,
  DeletionImpact,
  UniversityQuery,
  UpdateUniversityBody,
} from '../schemas/university.schema.js'
import { isWithinEnglishTier } from '../utils/english-tiers.js'
import { BadRequestError, ConflictError, NotFoundError } from '../utils/http-error.js'
import { round } from '../utils/round.js'
import { slugify } from '../utils/slug.js'

export const universitySummarySelect = {
  id: true,
  name: true,
  city: true,
  country: true,
  continent: true,
  minGpa: true,
  requiredEnglishLevelType: true,
  requiredEnglishLevelScore: true,
} satisfies Prisma.UniversitySelect

const universityInclude = {
  photos: true,
  modules: true,
} satisfies Prisma.UniversityInclude

type UniversityRow = Prisma.UniversityGetPayload<{ include: typeof universityInclude }>

const toNumber = (value: Prisma.Decimal | null) => (value === null ? null : Number(value))

export function formatUniversitySummary(
  university: Prisma.UniversityGetPayload<{ select: typeof universitySummarySelect }>
) {
  return {
    ...university,
    minGpa: Number(university.minGpa),
    requiredEnglishLevelScore: toNumber(university.requiredEnglishLevelScore),
  }
}

function formatUniversity(university: UniversityRow) {
  return {
    ...university,
    minGpa: Number(university.minGpa),
    requiredEnglishLevelScore: toNumber(university.requiredEnglishLevelScore),
    fees: toNumber(university.fees),
    costAccommodation: toNumber(university.costAccommodation),
    costFood: toNumber(university.costFood),
    costTransport: toNumber(university.costTransport),
    totalMonthlyCost: toNumber(university.totalMonthlyCost),
  }
}

export async function findAll({
  continent,
  country,
  language,
  minRequiredGpa,
  maxRequiredGpa,
  maxEnglishTier,
  maxMonthlyCost,
  search,
}: UniversityQuery = {}) {
  const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const })

  const universities = await prisma.university.findMany({
    where: {
      continent,
      country: country ? contains(country) : undefined,
      language: language ? contains(language) : undefined,
      minGpa: { gte: minRequiredGpa, lte: maxRequiredGpa },
      totalMonthlyCost: maxMonthlyCost === undefined ? undefined : { lte: maxMonthlyCost },
      OR: search
        ? [
            { name: contains(search) },
            { city: contains(search) },
            { country: contains(search) },
            { description: contains(search) },
          ]
        : undefined,
    },
    include: universityInclude,
    orderBy: { name: 'asc' },
  })

  return universities
    .map(formatUniversity)
    .filter(
      ({ requiredEnglishLevelType, requiredEnglishLevelScore }) =>
        maxEnglishTier === undefined ||
        isWithinEnglishTier(requiredEnglishLevelType, requiredEnglishLevelScore, maxEnglishTier)
    )
}

export async function findById(id: string) {
  return formatUniversity(await findRow(id))
}

/* Accepted English scores: the scales of the two tests */
const ENGLISH_SCALES: Record<EnglishScoreType, { min: number; max: number; step: number }> = {
  IELTS: { min: 0, max: 9, step: 0.5 },
  TOEIC: { min: 10, max: 990, step: 5 },
}

type ConsistencyFields = {
  periodStart: Date
  periodEnd: Date
  requiredEnglishLevelType: EnglishScoreType
  requiredEnglishLevelScore: number | null
}

/** Rules that involve several fields, checked on the university as it will be saved. */
function assertConsistent({
  periodStart,
  periodEnd,
  requiredEnglishLevelType,
  requiredEnglishLevelScore,
}: ConsistencyFields) {
  if (periodEnd <= periodStart) {
    throw new BadRequestError('body/periodEnd The exchange period must end after it starts')
  }
  if (requiredEnglishLevelScore !== null) {
    const { min, max, step } = ENGLISH_SCALES[requiredEnglishLevelType]
    const steps = requiredEnglishLevelScore / step
    if (
      requiredEnglishLevelScore < min ||
      requiredEnglishLevelScore > max ||
      Math.abs(steps - Math.round(steps)) > 1e-9
    ) {
      throw new BadRequestError(
        `body/requiredEnglishLevelScore A ${requiredEnglishLevelType} score goes from ${min} to ${max} in steps of ${step}`
      )
    }
  }
}

/** Two names with the same slug would share one page of the website. */
async function assertAvailableName(name: string, exceptId?: string) {
  const slug = slugify(name)
  if (!slug) {
    throw new BadRequestError('body/name The name must contain letters or digits')
  }
  const others = await prisma.university.findMany({
    where: exceptId ? { id: { not: exceptId } } : undefined,
    select: { name: true },
  })
  if (others.some((other) => slugify(other.name) === slug)) {
    throw new ConflictError('A university with the same or a very similar name already exists')
  }
}

type Costs = {
  costAccommodation: number | null
  costFood: number | null
  costTransport: number | null
}

/** Monthly total, only when the three costs are known (a partial total would mislead). */
function monthlyTotal({ costAccommodation, costFood, costTransport }: Costs) {
  return costAccommodation === null || costFood === null || costTransport === null
    ? null
    : round(costAccommodation + costFood + costTransport, 2)
}

export async function create({ photos, modules, ...data }: CreateUniversityBody) {
  assertConsistent({
    periodStart: data.periodStart,
    periodEnd: data.periodEnd,
    requiredEnglishLevelType: data.requiredEnglishLevelType,
    requiredEnglishLevelScore: data.requiredEnglishLevelScore ?? null,
  })
  await assertAvailableName(data.name)

  const university = await prisma.university.create({
    data: {
      ...data,
      totalMonthlyCost: monthlyTotal({
        costAccommodation: data.costAccommodation ?? null,
        costFood: data.costFood ?? null,
        costTransport: data.costTransport ?? null,
      }),
      photos: photos && photos.length > 0 ? { create: photos } : undefined,
      modules: modules && modules.length > 0 ? { create: modules } : undefined,
    },
    include: universityInclude,
  })
  return formatUniversity(university)
}

/** Only the fields sent change; `null` empties an optional field. */
export async function update(id: string, { photos, modules, ...data }: UpdateUniversityBody) {
  // The university as it will be saved: the current values, replaced by the fields sent
  const merged = formatUniversity(await findRow(id))
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      Object.assign(merged, { [key]: value })
    }
  }

  assertConsistent(merged)
  if (data.name !== undefined) {
    await assertAvailableName(data.name, id)
  }

  const university = await prisma.university.update({
    where: { id },
    data: {
      ...data,
      totalMonthlyCost: monthlyTotal(merged),
      photos: photos ? { deleteMany: {}, create: photos } : undefined,
      modules: modules ? { deleteMany: {}, create: modules } : undefined,
    },
    include: universityInclude,
  })
  return formatUniversity(university)
}

async function findRow(id: string) {
  const university = await prisma.university.findUnique({
    where: { id },
    include: universityInclude,
  })
  if (!university) {
    throw new NotFoundError('University not found')
  }
  return university
}

type Db = Pick<typeof prisma, 'algorithmRun' | 'assignmentResult'>

/**
 * Simulations that use a university: its snapshot lists it (a replay would need it) or one of its
 * results points to it.
 */
async function runsUsing(db: Db, universityId: string) {
  const select = { id: true, algorithm: true, startedAt: true, publishedAt: true } as const
  const [inSnapshot, withResults] = await Promise.all([
    db.algorithmRun.findMany({
      where: { inputSnapshot: { path: ['universities'], array_contains: [{ id: universityId }] } },
      select,
    }),
    db.algorithmRun.findMany({
      where: { assignmentResults: { some: { universityId } } },
      select,
    }),
  ])
  return [...new Map([...inSnapshot, ...withResults].map((run) => [run.id, run])).values()]
}

/** What deleting the university would also remove, shown before the admin confirms. */
export async function deletionImpact(id: string): Promise<DeletionImpact> {
  await findRow(id)
  const [runs, students] = await Promise.all([
    runsUsing(prisma, id),
    prisma.wish.count({ where: { universityId: id } }),
  ])
  const published = runs.find(({ publishedAt }) => publishedAt !== null)
  return {
    publishedRun: published
      ? { id: published.id, algorithm: published.algorithm, startedAt: published.startedAt }
      : null,
    simulations: runs.filter(({ publishedAt }) => publishedAt === null).length,
    students,
  }
}

/**
 * Deletes a university with the unpublished simulations that use it and the wishes that name it.
 * The next wishes of each student move up one rank. Refused while the published simulation uses
 * it: the students read their result from it.
 */
export async function remove(id: string) {
  await prisma.$transaction(
    async (tx) => {
      const university = await tx.university.findUnique({ where: { id }, select: { id: true } })
      if (!university) {
        throw new NotFoundError('University not found')
      }
      const runs = await runsUsing(tx, id)
      if (runs.some(({ publishedAt }) => publishedAt !== null)) {
        throw new ConflictError(
          'The published simulation uses this university, unpublish the results first'
        )
      }

      await tx.algorithmRun.deleteMany({ where: { id: { in: runs.map((run) => run.id) } } })
      const wishes = await tx.wish.findMany({
        where: { universityId: id },
        select: { studentProfileId: true },
      })
      await tx.wish.deleteMany({ where: { universityId: id } })
      await tx.university.delete({ where: { id } })

      // Ascending order: each wish moves to a rank freed just before, so (student, rank) stays unique
      const remaining = await tx.wish.findMany({
        where: { studentProfileId: { in: wishes.map((wish) => wish.studentProfileId) } },
        orderBy: [{ studentProfileId: 'asc' }, { rank: 'asc' }],
        select: { id: true, studentProfileId: true, rank: true },
      })
      let student: string | null = null
      let rank = 0
      for (const wish of remaining) {
        rank = wish.studentProfileId === student ? rank + 1 : 1
        student = wish.studentProfileId
        if (wish.rank !== rank) {
          await tx.wish.update({ where: { id: wish.id }, data: { rank } })
        }
      }
    },
    { timeout: 30_000 }
  )
}
