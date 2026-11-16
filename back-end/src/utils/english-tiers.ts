import { EnglishScoreType } from '../generated/prisma/enums.js'

export const ENGLISH_TIERS = [
  { tier: 1, [EnglishScoreType.IELTS]: 5.5, [EnglishScoreType.TOEIC]: 700 },
  { tier: 2, [EnglishScoreType.IELTS]: 6, [EnglishScoreType.TOEIC]: 750 },
  { tier: 3, [EnglishScoreType.IELTS]: 6.5, [EnglishScoreType.TOEIC]: 800 },
  { tier: 4, [EnglishScoreType.IELTS]: 7, [EnglishScoreType.TOEIC]: 850 },
  { tier: 5, [EnglishScoreType.IELTS]: 7.5, [EnglishScoreType.TOEIC]: 900 },
] as const

export const MAX_ENGLISH_TIER = ENGLISH_TIERS.length

export function isWithinEnglishTier(type: EnglishScoreType, score: number | null, maxTier: number) {
  return score === null || score <= ENGLISH_TIERS[maxTier - 1][type]
}
