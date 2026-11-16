import seedrandom from 'seedrandom'
import { prisma } from '../lib/prisma.js'
import * as University from '../services/university.service.js'
import { Continent, CriterionValueType } from '../generated/prisma/client.js'
import { CreateUserBody } from '../schemas/user.schema.js'
import { create } from '../services/user.service.js'

async function ensureDefaultCriteria() {
  const defaultCriteria = [
    {
      name: 'GPA',
      description: 'Grade Point Average',
      dataType: CriterionValueType.FLOAT,
      minValue: 0,
      maxValue: 4,
      enabled: true,
    },
    {
      name: 'IELTS Score',
      description: 'IELTS English Proficiency Test Score',
      dataType: CriterionValueType.FLOAT,
      minValue: 0,
      maxValue: 9,
      enabled: true,
    },
    {
      name: 'TOEIC Score',
      description: 'TOEIC English Proficiency Test Score',
      dataType: CriterionValueType.INTEGER,
      minValue: 10,
      maxValue: 990,
      enabled: true,
    },
    {
      name: 'Associative Skill',
      description: 'Extracurricular & Association Involvement Level',
      dataType: CriterionValueType.INTEGER,
      minValue: 0,
      maxValue: 5,
      enabled: true,
    },
  ]

  const criteriaMap: Record<string, string> = {}

  for (const crit of defaultCriteria) {
    let definition = await prisma.criterionDefinition.findFirst({
      where: { name: crit.name },
    })

    if (!definition) {
      definition = await prisma.criterionDefinition.create({
        data: crit,
      })
    }
    criteriaMap[crit.name] = definition.id
  }

  return criteriaMap
}

function calculateStudentUniversityScores(
  universities: any[],
  studentGPA: number,
  rng: seedrandom.PRNG,
  trendingContinent?: Continent
) {
  return universities.map((uni) => {
    let baseScore = Math.floor(rng() * 41) + 10

    if (trendingContinent && uni.continent === trendingContinent) {
      baseScore *= 3
    }

    if (uni.placesAvailable) {
      baseScore += uni.placesAvailable * 2
    }

    let gpaMultiplier = 1.0
    const minGpa = Number(uni.minGpa || 0)

    if (studentGPA < minGpa) {
      const gap = minGpa - studentGPA
      gpaMultiplier = Math.max(0.05, 1 - gap * 4)
    } else {
      gpaMultiplier = 1.2
    }

    return {
      ...uni,
      score: baseScore * gpaMultiplier,
    }
  })
}

function weightedSampleWithoutReplacement<T extends { score: number }>(
  items: T[],
  count: number,
  rng: seedrandom.PRNG
): T[] {
  const pool = items.map((item) => ({ ...item, currentWeight: item.score }))
  const selected: T[] = []

  for (let i = 0; i < count && pool.length > 0; i++) {
    const totalWeight = pool.reduce((sum, item) => sum + item.currentWeight, 0)
    if (totalWeight <= 0) break

    let randomValue = rng() * totalWeight
    let selectedIndex = 0

    for (let j = 0; j < pool.length; j++) {
      randomValue -= pool[j].currentWeight
      if (randomValue <= 0) {
        selectedIndex = j
        break
      }
    }

    selected.push(pool[selectedIndex])
    pool.splice(selectedIndex, 1)
  }

  return selected
}

export async function generateStudents(
  seed: number,
  total: number = 1000,
  englishLevelMultiplier: number = 1,
  gpaResultMultiplier: number = 1,
  involvementMultiplier: number = 1,
  trendingContinent: Continent | undefined = undefined
) {
  console.log(`Generating ${total} students with seed: ${seed}`)

  const criteriaMap = await ensureDefaultCriteria()
  const rng = seedrandom(seed.toString())
  const clamp = (val: number, min: number, max: number) => Math.min(Math.max(val, min), max)

  const universities = await University.findAll()
  if (universities.length === 0) {
    throw new Error('No universities found in database.')
  }

  for (let index = 0; index < total; index++) {
    const isIELTS = rng() >= 0.75

    const englishScoreValue = isIELTS
      ? clamp(Math.floor(rng() * 8 + 11) * 0.5 * englishLevelMultiplier, 0, 9)
      : clamp(Math.floor(rng() * 79 + 120) * 5 * englishLevelMultiplier, 0, 990)

    const gpa = clamp(Number((rng() * 1.5 + 2.0 * gpaResultMultiplier).toFixed(2)), 0, 4)
    const associativeSkill = clamp(Math.floor(rng() * 5 * involvementMultiplier), 0, 5)

    const scoredUniversities = calculateStudentUniversityScores(
      universities,
      gpa,
      rng,
      trendingContinent
    )
    const selectedWishes = weightedSampleWithoutReplacement(scoredUniversities, 5, rng)

    const wishes = selectedWishes.map((uni, rankIndex) => ({
      universityId: uni.id,
      rank: rankIndex + 1,
    }))

    const criterionValues: any[] = [
      {
        criterionId: criteriaMap['GPA'],
        value: gpa,
      },
      {
        criterionId: criteriaMap['Associative Skill'],
        value: associativeSkill,
      },
    ]

    if (isIELTS) {
      criterionValues.push({
        criterionId: criteriaMap['IELTS Score'],
        value: englishScoreValue,
      })
    } else {
      criterionValues.push({
        criterionId: criteriaMap['TOEIC Score'],
        value: englishScoreValue,
      })
    }

    const user: CreateUserBody = {
      name: `Student ${index + 1}`,
      email: `student${index + 1}@eccsys.com`,
      role: 'STUDENT',
      password: `studentPassword${index + 1}`,
      studentProfile: {
        criterionValues,
        wishes,
      },
    }

    const wishSummary = selectedWishes.map((uni, i) => `#${i + 1} ${uni.name}`).join(', ')
    console.log(
      `Creating student${index + 1}@eccsys.com | GPA: ${gpa} | ${isIELTS ? 'IELTS' : 'TOEIC'}: ${englishScoreValue} | Wishes: [${wishSummary}]`
    )

    await create(user)
  }
  console.log('Generation done.')
}
