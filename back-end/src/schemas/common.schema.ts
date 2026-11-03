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

export const englishScoreTypeEnum = z.enum([
  EnglishScoreType.TOEIC,
  EnglishScoreType.IELTS,
])