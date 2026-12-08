import { randomUUID } from 'node:crypto'
import dataset from '../../universities.json' with { type: 'json' }
import { env } from '../config/env.js'
import {
  BonusOperator,
  Continent,
  EnglishScoreType,
  TieBreakDirection,
  UserRole,
} from '../generated/prisma/enums.js'
import { prisma } from '../lib/prisma.js'
import { ASSOCIATIVE_SKILL_DEFINITION, NATIVE_CRITERIA } from '../utils/native-criteria.js'
import { hashPassword } from '../utils/password.js'
import { studentPassword } from '../utils/student-password.js'
import {
  generateStudents,
  type GeneratedStudent,
  type ScenarioName,
} from '../utils/students-generator.js'

const DEFAULT_CONFIGURATION_NAME = 'Configuration par défaut'
const HASH_BATCH_SIZE = 50
const SEED_TIMEOUT_MS = 60_000

type SeedOptions = {
  seed: number
  studentCount: number
  scenario: ScenarioName
}

function universityRows() {
  return dataset.universities.map(
    ({
      photos,
      modules,
      periodStart,
      periodEnd,
      continent,
      requiredEnglishLevelType,
      ...university
    }) => ({
      photos,
      modules,
      row: {
        ...university,
        id: randomUUID(),
        continent: continent as Continent,
        requiredEnglishLevelType: requiredEnglishLevelType as EnglishScoreType,
        periodStart: new Date(periodStart),
        periodEnd: new Date(periodEnd),
      },
    })
  )
}

async function studentAccounts(students: GeneratedStudent[]) {
  const accounts: { student: GeneratedStudent; userId: string; profileId: string; hash: string }[] =
    []
  for (let offset = 0; offset < students.length; offset += HASH_BATCH_SIZE) {
    const batch = await Promise.all(
      students.slice(offset, offset + HASH_BATCH_SIZE).map(async (student) => ({
        student,
        userId: randomUUID(),
        profileId: randomUUID(),
        hash: await hashPassword(studentPassword(env.STUDENT_PASSWORD_SECRET, student.email)),
      }))
    )
    accounts.push(...batch)
  }
  return accounts
}

export async function ensureAdminFromEnv() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    return false
  }
  const existing = await prisma.user.count({ where: { email: env.ADMIN_EMAIL } })
  if (existing > 0) {
    return false
  }
  await prisma.user.create({
    data: {
      email: env.ADMIN_EMAIL,
      name: 'Administrateur',
      role: UserRole.ADMIN,
      passwordHash: await hashPassword(env.ADMIN_PASSWORD),
    },
  })
  return true
}

export async function seedDemoData(
  { seed, studentCount, scenario }: SeedOptions = {
    seed: env.SEED,
    studentCount: env.STUDENT_COUNT,
    scenario: env.SCENARIO,
  }
) {
  const universities = universityRows()
  const students = generateStudents({
    seed,
    count: studentCount,
    scenario,
    universities: universities.map(({ row }) => row),
  })
  const accounts = await studentAccounts(students)
  const adminHash =
    env.ADMIN_EMAIL && env.ADMIN_PASSWORD ? await hashPassword(env.ADMIN_PASSWORD) : null

  const [gpa, ielts, toeic] = NATIVE_CRITERIA.map((criterion) => ({
    ...criterion,
    id: randomUUID(),
    enabled: true,
  }))
  const associativeSkill = { ...ASSOCIATIVE_SKILL_DEFINITION, id: randomUUID(), enabled: true }
  const configurationId = randomUUID()

  await prisma.$transaction(
    async (tx) => {
      await tx.algorithmRun.deleteMany()
      await tx.ruleConfiguration.deleteMany()
      await tx.user.deleteMany()
      await tx.university.deleteMany()
      await tx.criterionDefinition.deleteMany()

      await tx.university.createMany({ data: universities.map(({ row }) => row) })
      await tx.photo.createMany({
        data: universities.flatMap(({ row, photos }) =>
          photos.map((photo) => ({ ...photo, universityId: row.id }))
        ),
      })
      await tx.module.createMany({
        data: universities.flatMap(({ row, modules }) =>
          modules.map((module) => ({ ...module, universityId: row.id }))
        ),
      })
      await tx.criterionDefinition.createMany({ data: [gpa, ielts, toeic, associativeSkill] })

      await tx.user.createMany({
        data: accounts.map(({ student, userId, hash }) => ({
          id: userId,
          email: student.email,
          name: student.name,
          role: UserRole.STUDENT,
          passwordHash: hash,
        })),
      })
      await tx.studentProfile.createMany({
        data: accounts.map(({ userId, profileId }) => ({ id: profileId, userId })),
      })
      await tx.criterionValue.createMany({
        data: accounts.flatMap(({ student, profileId }) => [
          { studentId: profileId, criterionId: gpa.id, value: student.gpa },
          {
            studentId: profileId,
            criterionId: associativeSkill.id,
            value: student.associativeSkill,
          },
          {
            studentId: profileId,
            criterionId: student.englishTest === EnglishScoreType.IELTS ? ielts.id : toeic.id,
            value: student.englishScore,
          },
        ]),
      })
      await tx.wish.createMany({
        data: accounts.flatMap(({ student, profileId }) =>
          student.wishes.map((universityId, index) => ({
            studentProfileId: profileId,
            universityId,
            rank: index + 1,
          }))
        ),
      })

      await tx.ruleConfiguration.create({
        data: {
          id: configurationId,
          lineageId: configurationId,
          name: DEFAULT_CONFIGURATION_NAME,
          description:
            "GPA, niveau d'anglais et vie associative, avec un bonus d'engagement et un départage par GPA",
          criterionWeights: {
            create: [
              { criterionId: gpa.id, weight: 5 },
              { criterionId: toeic.id, weight: 3 },
              { criterionId: ielts.id, weight: 3 },
              { criterionId: associativeSkill.id, weight: 2 },
            ],
          },
          bonuses: {
            create: [
              {
                criterionId: associativeSkill.id,
                operator: BonusOperator.GTE,
                threshold: 4,
                points: 0.5,
              },
            ],
          },
          tieBreakers: {
            create: [
              { criterionId: gpa.id, position: 1, direction: TieBreakDirection.DESC },
              { criterionId: associativeSkill.id, position: 2, direction: TieBreakDirection.DESC },
            ],
          },
        },
      })

      if (env.ADMIN_EMAIL && adminHash) {
        await tx.user.create({
          data: {
            email: env.ADMIN_EMAIL,
            name: 'Administrateur',
            role: UserRole.ADMIN,
            passwordHash: adminHash,
          },
        })
      }
    },
    { timeout: SEED_TIMEOUT_MS }
  )

  return {
    seed,
    scenario,
    universities: universities.length,
    students: students.length,
    adminCreated: adminHash !== null,
    studentPasswords: env.STUDENT_PASSWORD_SECRET ? 'derived from the secret' : 'random',
  }
}

export async function seedIfEmpty() {
  const [universities, users] = await Promise.all([prisma.university.count(), prisma.user.count()])
  return universities === 0 && users === 0 ? seedDemoData() : null
}
