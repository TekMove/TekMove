import type { Prisma } from '../generated/prisma/client.js'
import { prisma } from '../lib/prisma.js'
import type {
  CreateUniversityBody,
  UniversityQuery,
  UpdateUniversityBody,
} from '../schemas/university.schema.js'
import { isWithinEnglishTier } from '../utils/english-tiers.js'
import { ConflictError, NotFoundError } from '../utils/http-error.js'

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
  const university = await prisma.university.findUnique({
    where: { id },
    include: universityInclude,
  })
  if (!university) {
    throw new NotFoundError('University not found')
  }
  return formatUniversity(university)
}

export async function create({ photos, modules, ...data }: CreateUniversityBody) {
  const university = await prisma.university.create({
    data: {
      ...data,
      photos: photos && photos.length > 0 ? { create: photos } : undefined,
      modules: modules && modules.length > 0 ? { create: modules } : undefined,
    },
    include: universityInclude,
  })
  return formatUniversity(university)
}

export async function update(id: string, { photos, modules, ...data }: UpdateUniversityBody) {
  const university = await prisma.university.update({
    where: { id },
    data: {
      ...data,
      photos: photos ? { deleteMany: {}, create: photos } : undefined,
      modules: modules ? { deleteMany: {}, create: modules } : undefined,
    },
    include: universityInclude,
  })
  return formatUniversity(university)
}

export async function remove(id: string) {
  await findById(id)

  const [results, wishes, publishedRuns] = await Promise.all([
    prisma.assignmentResult.count({ where: { universityId: id } }),
    prisma.wish.count({ where: { universityId: id } }),
    prisma.algorithmRun.count({ where: { publishedAt: { not: null } } }),
  ])
  if (results > 0) {
    throw new ConflictError(
      'A university with assigned students cannot be deleted, delete the simulations first'
    )
  }
  if (wishes > 0 && publishedRuns > 0) {
    throw new ConflictError(
      'A university chosen by students cannot be deleted while results are published'
    )
  }

  await prisma.university.delete({ where: { id } })
}
