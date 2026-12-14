import { EnglishScoreType } from '../generated/prisma/enums.js'

export type EnglishScore = {
  type: EnglishScoreType
  score: number
}

export type EnglishRequirement = {
  type: EnglishScoreType
  score: number | null
}

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const

export type CefrLevel = (typeof CEFR_LEVELS)[number]

// Minimum scores per CEFR level, from the official ETS mapping (TOEIC Listening & Reading)
// and the official IELTS band score mapping. TOEIC L&R does not certify C2.
const CEFR_MINIMUM_SCORES: Record<EnglishScoreType, Partial<Record<CefrLevel, number>>> = {
  [EnglishScoreType.TOEIC]: { A1: 120, A2: 225, B1: 550, B2: 785, C1: 945 },
  [EnglishScoreType.IELTS]: { B1: 4, B2: 5.5, C1: 7, C2: 8.5 },
}

export function toCefrLevel({ type, score }: EnglishScore): CefrLevel {
  const thresholds = CEFR_MINIMUM_SCORES[type]
  return CEFR_LEVELS.reduce<CefrLevel>((level, candidate) => {
    const minimum = thresholds[candidate]
    return minimum !== undefined && score >= minimum ? candidate : level
  }, 'A1')
}

function cefrIndex(english: EnglishScore) {
  return CEFR_LEVELS.indexOf(toCefrLevel(english))
}

/** Number of CEFR levels missing to meet the requirement (0 when it is met). */
export function englishLevelGap(scores: EnglishScore[], requirement: EnglishRequirement) {
  if (meetsEnglishRequirement(scores, requirement) || requirement.score === null) {
    return 0
  }
  const required = cefrIndex({ type: requirement.type, score: requirement.score })
  const best = scores.reduce((max, english) => Math.max(max, cefrIndex(english)), -1)
  return Math.max(1, required - best)
}

export function meetsEnglishRequirement(scores: EnglishScore[], requirement: EnglishRequirement) {
  const { score: requiredScore } = requirement
  if (requiredScore === null) {
    return true
  }
  return scores.some((english) =>
    english.type === requirement.type
      ? english.score >= requiredScore
      : cefrIndex(english) >= cefrIndex({ type: requirement.type, score: requiredScore })
  )
}
