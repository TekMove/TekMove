import seedrandom from 'seedrandom'
import { meetsEnglishRequirement } from '../algorithms/english.js'
import { Continent, EnglishScoreType } from '../generated/prisma/enums.js'
import { round } from './round.js'

export const WISH_COUNT = 5

export const STUDENT_EMAIL_DOMAIN = 'eccsys.com'

export type GeneratorOptions = {
  gpaResultMultiplier: number
  englishLevelMultiplier: number
  involvementMultiplier: number
  trendingContinent: Continent | null
  trendingBoost: number
}

const DEFAULT_OPTIONS: GeneratorOptions = {
  gpaResultMultiplier: 1,
  englishLevelMultiplier: 1,
  involvementMultiplier: 1,
  trendingContinent: null,
  trendingBoost: 1,
}

export const SCENARIOS = {
  BASELINE: DEFAULT_OPTIONS,
  OVERSUBSCRIBED: {
    ...DEFAULT_OPTIONS,
    trendingContinent: Continent.NORTH_AMERICA,
    trendingBoost: 6,
  },
  LOW_ENGLISH: { ...DEFAULT_OPTIONS, englishLevelMultiplier: 0.88 },
  LOW_GPA: { ...DEFAULT_OPTIONS, gpaResultMultiplier: 0.9 },
} satisfies Record<string, GeneratorOptions>

export type ScenarioName = keyof typeof SCENARIOS

export const SCENARIO_NAMES = Object.keys(SCENARIOS) as [ScenarioName, ...ScenarioName[]]

export type GeneratorUniversity = {
  id: string
  name: string
  continent: Continent
  minGpa: number
  requiredEnglishLevelType: EnglishScoreType
  requiredEnglishLevelScore: number | null
}

export type GeneratedStudent = {
  name: string
  email: string
  gpa: number
  englishTest: EnglishScoreType
  englishScore: number
  associativeSkill: number
  wishes: string[]
}

type GenerateStudentsInput = {
  seed: number
  count: number
  universities: GeneratorUniversity[]
  scenario?: ScenarioName
}

const GPA = { mean: 3.3, deviation: 0.35, min: 2, max: 4 }
const TOEIC = { mean: 815, deviation: 100, min: 300, max: 990, step: 5 }
const IELTS = { mean: 6.5, deviation: 0.8, min: 4, max: 9, step: 0.5 }
const IELTS_SHARE = 0.25
const ASSOCIATIVE_SKILL_SHARES = [0.15, 0.27, 0.25, 0.18, 0.1, 0.05]
const POPULARITY_DEVIATION = 0.5
const INELIGIBLE_ENGLISH_WEIGHT = 0.15

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

function normal(rng: seedrandom.PRNG, mean: number, deviation: number) {
  const radius = Math.sqrt(-2 * Math.log(1 - rng()))
  return mean + deviation * radius * Math.cos(2 * Math.PI * rng())
}

function steppedScore(
  rng: seedrandom.PRNG,
  { mean, deviation, min, max, step }: typeof TOEIC,
  multiplier: number
) {
  const score = normal(rng, mean * multiplier, deviation)
  return round(clamp(Math.round(score / step) * step, min, max), 1)
}

function pickIndex(rng: seedrandom.PRNG, weights: number[]) {
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let target = rng() * total
  let last = 0
  for (let index = 0; index < weights.length; index += 1) {
    if (weights[index] <= 0) {
      continue
    }
    last = index
    target -= weights[index]
    if (target < 0) {
      return index
    }
  }
  return last
}

function gpaFit(gpa: number, minGpa: number) {
  return gpa >= minGpa ? 1 : Math.max(0.03, 1 - (minGpa - gpa) * 6)
}

export function generateStudents({
  seed,
  count,
  universities,
  scenario = 'BASELINE',
}: GenerateStudentsInput): GeneratedStudent[] {
  const options = SCENARIOS[scenario]
  const rng = seedrandom(String(seed))
  const destinations = [...universities].sort((a, b) => (a.name < b.name ? -1 : 1))
  const wishCount = Math.min(WISH_COUNT, destinations.length)

  const popularity = destinations.map((university) => {
    const boost = university.continent === options.trendingContinent ? options.trendingBoost : 1
    return Math.exp(normal(rng, 0, POPULARITY_DEVIATION)) * boost
  })

  return Array.from({ length: count }, (_, index) => {
    const englishTest = rng() < IELTS_SHARE ? EnglishScoreType.IELTS : EnglishScoreType.TOEIC
    const gpa = round(
      clamp(normal(rng, GPA.mean * options.gpaResultMultiplier, GPA.deviation), GPA.min, GPA.max),
      2
    )
    const englishScore = steppedScore(
      rng,
      englishTest === EnglishScoreType.IELTS ? IELTS : TOEIC,
      options.englishLevelMultiplier
    )
    const associativeSkill = clamp(
      Math.round(pickIndex(rng, ASSOCIATIVE_SKILL_SHARES) * options.involvementMultiplier),
      0,
      ASSOCIATIVE_SKILL_SHARES.length - 1
    )

    const english = [{ type: englishTest, score: englishScore }]
    const weights = destinations.map((university, position) => {
      const englishFit = meetsEnglishRequirement(english, {
        type: university.requiredEnglishLevelType,
        score: university.requiredEnglishLevelScore,
      })
        ? 1
        : INELIGIBLE_ENGLISH_WEIGHT
      return popularity[position] * (0.5 + rng()) * gpaFit(gpa, university.minGpa) * englishFit
    })

    const wishes: string[] = []
    for (let rank = 0; rank < wishCount; rank += 1) {
      const position = pickIndex(rng, weights)
      wishes.push(destinations[position].id)
      weights[position] = 0
    }

    return {
      name: `Student ${index + 1}`,
      email: `student${index + 1}@${STUDENT_EMAIL_DOMAIN}`,
      gpa,
      englishTest,
      englishScore,
      associativeSkill,
      wishes,
    }
  })
}
