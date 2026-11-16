import { z } from 'zod'
import { Continent, EnglishScoreType } from '../generated/prisma/enums.js'

export const continentEnum = z.enum([
  Continent.EUROPE,
  Continent.ASIA,
  Continent.AFRICA,
  Continent.NORTH_AMERICA,
  Continent.SOUTH_AMERICA,
  Continent.OCEANIA,
])

export const englishScoreTypeEnum = z.enum([EnglishScoreType.TOEIC, EnglishScoreType.IELTS])

export const errorSchema = z.object({
  statusCode: z.number().int().min(400).max(599),
  message: z.string(),
  error: z.string().optional(),
  code: z.string().optional(),
})

const errorResponseSchemas = {
  400: errorSchema.describe('Requête invalide : le message indique le champ en cause'),
  401: errorSchema.describe('Session absente ou expirée'),
  403: errorSchema.describe('Rôle insuffisant pour cette route'),
  404: errorSchema.describe('Ressource introuvable'),
  409: errorSchema.describe('Conflit avec l’état actuel des données'),
  429: errorSchema.describe('Trop de tentatives, réessayer plus tard'),
}

export function errorResponses<Status extends keyof typeof errorResponseSchemas>(
  ...statuses: Status[]
) {
  return Object.fromEntries(
    statuses.map((status) => [status, errorResponseSchemas[status]])
  ) as Pick<typeof errorResponseSchemas, Status>
}

export const noContentResponse = z.undefined().describe('Aucun contenu')
