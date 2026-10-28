import { z } from 'zod'

export const continentEnum = z.enum([
  'EUROPE',
  'ASIA',
  'AFRICA',
  'NORTH_AMERICA',
  'SOUTH_AMERICA',
  'OCEANIA',
])

export const englishScoreTypeEnum = z.enum(['TOEIC', 'IELTS'])
