import { prisma } from '../lib/prisma.js'
import { NotFoundError } from '../utils/http-error.js'
import type {
  CreateUniversityBody,
  UniversityQuery,
  UpdateUniversityBody,
} from '../schemas/university.schema.js'
import { Continent } from '../generated/prisma/enums.js'
import type { Prisma } from '../generated/prisma/client.js'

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

export function formatUniversitySummary(
  university: Prisma.UniversityGetPayload<{ select: typeof universitySummarySelect }>
) {
  return {
    ...university,
    minGpa: Number(university.minGpa),
    requiredEnglishLevelScore:
      university.requiredEnglishLevelScore !== null
        ? Number(university.requiredEnglishLevelScore)
        : null,
  }
}

export async function findAll(query?: UniversityQuery) {
  const where: any = {}

  if (query) {
    const { continent, country, language, minRequiredGpa, maxRequiredGpa, maxMonthlyCost, search } =
      query

    if (continent) {
      where.continent = continent
    }

    if (country) {
      where.country = { contains: country, mode: 'insensitive' }
    }

    if (language) {
      where.language = { contains: language, mode: 'insensitive' }
    }

    if (minRequiredGpa !== undefined || maxRequiredGpa !== undefined) {
      where.minGpa = {}
      if (minRequiredGpa !== undefined) {
        where.minGpa.gte = minRequiredGpa
      }
      if (maxRequiredGpa !== undefined) {
        where.minGpa.lte = maxRequiredGpa
      }
    }

    if (maxMonthlyCost !== undefined) {
      where.totalMonthlyCost = { lte: maxMonthlyCost }
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } },
        { country: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }
  }

  return prisma.university.findMany({
    where,
    include: {
      photos: true,
    },
    orderBy: { name: 'asc' },
  })
}

export async function findById(id: string) {
  const university = await prisma.university.findUnique({
    where: { id },
    include: {
      photos: true,
    },
  })

  if (!university) {
    throw new NotFoundError('University not found')
  }

  return university
}

export async function findByContinent(continent: Continent) {
  return prisma.university.findMany({
    where: { continent: continent },
    include: { photos: true },
    orderBy: { name: 'asc' },
  })
}

export async function create({ photos, sources, ...data }: CreateUniversityBody) {
  return prisma.university.create({
    data: {
      ...data,
      sources: sources as any,
      photos: photos && photos.length > 0 ? { create: photos } : undefined,
    },
    include: {
      photos: true,
    },
  })
}

export async function update(id: string, { photos, sources, ...data }: UpdateUniversityBody) {
  return prisma.university.update({
    where: { id },
    data: {
      ...data,
      sources: sources !== undefined ? (sources as any) : undefined,
      photos: photos ? { deleteMany: {}, create: photos } : undefined,
    },
    include: {
      photos: true,
    },
  })
}

export async function remove(id: string) {
  await prisma.university.delete({ where: { id } })
}
