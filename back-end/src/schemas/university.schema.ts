import { z } from 'zod'
import * as Common from './common.schema.js'

export const photoSchema = z.object({
  id: z.uuid(),
  universityId: z.uuid(),
  url: z.url(),
  alt: z.string().min(1),
  caption: z.string().nullable().optional(),
  license: z.string().nullable().optional(),
  author: z.string().nullable().optional(),
  credit: z.string().nullable().optional(),
})

export const createPhotoBody = z.object({
  url: z.url(),
  alt: z.string().min(1),
  caption: z.string().min(1).optional(),
  license: z.string().min(1).optional(),
  author: z.string().min(1).optional(),
  credit: z.string().min(1).optional(),
})

export const universitySourceSchema = z.object({
  fields: z.array(z.enum(['IDENTITY', 'COORDINATES', 'DESCRIPTION', 'COST_OF_LIVING'])).min(1),
  title: z.string().min(1),
  url: z.url(),
  accessedAt: z.string(),
})

export const universitySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  country: z.string(),
  city: z.string(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  continent: Common.continentEnum,
  description: z.string(),
  language: z.string(),
  placesAvailable: z.number().int().positive(),
  minGpa: z.number().min(0.0).max(4.0),
  requiredEnglishLevelType: Common.englishScoreTypeEnum,
  requiredEnglishLevelScore: z.number().min(0).max(990).nullable().optional(),
  durationMonths: z.number().int().positive(),
  periodStart: z.coerce.date(),
  periodEnd: z.coerce.date(),
  fees: z.number().min(0).nullable().optional(),

  costAccommodation: z.number().min(0).nullable().optional(),
  costFood: z.number().min(0).nullable().optional(),
  costTransport: z.number().min(0).nullable().optional(),
  totalMonthlyCost: z.number().min(0).nullable().optional(),

  photos: z.array(photoSchema).optional(),
  sources: z.array(universitySourceSchema).nullable().optional(),
})

export const universitySummarySchema = universitySchema.pick({
  id: true,
  name: true,
  city: true,
  country: true,
  continent: true,
  minGpa: true,
  requiredEnglishLevelType: true,
  requiredEnglishLevelScore: true,
})

export const universityIdParams = z.object({
  id: z.uuid(),
})

export const createUniversityBody = z.object({
  name: z.string().min(1).max(255),
  country: z.string().min(1),
  city: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  continent: Common.continentEnum.default('EUROPE'),
  description: z.string().min(1),
  language: z.string().min(1),
  placesAvailable: z.number().int().positive(),
  minGpa: z.number().min(0).max(4),
  requiredEnglishLevelType: Common.englishScoreTypeEnum,
  requiredEnglishLevelScore: z.number().min(0).max(990).optional(),
  durationMonths: z.number().int().positive(),
  periodStart: z.coerce.date(),
  periodEnd: z.coerce.date(),
  fees: z.number().min(0).optional(),

  costAccommodation: z.number().min(0).optional(),
  costFood: z.number().min(0).optional(),
  costTransport: z.number().min(0).optional(),
  totalMonthlyCost: z.number().min(0).optional(),

  photos: z.array(createPhotoBody).optional(),
  sources: z.array(universitySourceSchema).optional(),
})

export const updateUniversityBody = createUniversityBody.partial()

export const universityQuerySchema = z.object({
  continent: Common.continentEnum.optional(),
  country: z.string().optional(),
  language: z.string().optional(),
  maxRequiredGpa: z.coerce.number().min(0).max(4).optional(),
  minRequiredGpa: z.coerce.number().min(0).max(4).optional(),
  maxMonthlyCost: z.coerce.number().positive().optional(),
  search: z.string().optional(),
})

export type Photo = z.infer<typeof photoSchema>
export type CreatePhotoBody = z.infer<typeof createPhotoBody>
export type UniversitySource = z.infer<typeof universitySourceSchema>

export type University = z.infer<typeof universitySchema>
export type UniversitySummary = z.infer<typeof universitySummarySchema>
export type UniversityIdParams = z.infer<typeof universityIdParams>
export type CreateUniversityBody = z.infer<typeof createUniversityBody>
export type UpdateUniversityBody = z.infer<typeof updateUniversityBody>
export type UniversityQuery = z.infer<typeof universityQuerySchema>
