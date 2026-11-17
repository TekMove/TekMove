import { randomUUID } from 'node:crypto'
import { prisma } from '../lib/prisma.js'
import { env } from '../config/env.js'
import { hashPassword } from '../utils/password.js'
import { studentPassword } from '../utils/student-password.js'
import {
  generateStudents,
  type GeneratedStudent,
  type ScenarioName,
} from '../utils/students-generator.js'
import { EnglishScoreType, UserRole, NativeCriterion } from '../generated/prisma/enums.js'

const HASH_BATCH_SIZE = 50

async function hashStudentAccounts(students: GeneratedStudent[]) {
  const accounts = []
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

export async function regenerateStudents({
  seed,
  count,
  scenario,
}: {
  seed: number
  count: number
  scenario: ScenarioName
}) {
  const dbuniversities = await prisma.university.findMany()
  const universities = dbuniversities.map((u) => ({
    id: u.id,
    name: u.name,
    continent: u.continent,
    minGpa: Number(u.minGpa),
    requiredEnglishLevelType: u.requiredEnglishLevelType,
    requiredEnglishLevelScore:
      u.requiredEnglishLevelScore !== null && u.requiredEnglishLevelScore !== undefined
        ? Number(u.requiredEnglishLevelScore)
        : null,
  }))

  if (universities.length === 0) {
    throw new Error('No universities found in the database.')
  }

  const students = generateStudents({
    seed,
    count,
    scenario,
    universities,
  })

  const accounts = await hashStudentAccounts(students)
  const criteria = await prisma.criterionDefinition.findMany()
  const gpaCrit = criteria.find((c) => c.nativeKey === NativeCriterion.GPA)
  const ieltsCrit = criteria.find((c) => c.nativeKey === NativeCriterion.IELTS)
  const toeicCrit = criteria.find((c) => c.nativeKey === NativeCriterion.TOEIC)

  const assocCrit = criteria.find(
    (c) =>
      c.name.toLowerCase().includes('associative') || c.name.toLowerCase().includes('engagement')
  )

  return await prisma.$transaction(
    async (tx) => {
      const studentUsers = await tx.user.findMany({ where: { role: UserRole.STUDENT } })
      const studentUserIds = studentUsers.map((u) => u.id)

      const profiles = await tx.studentProfile.findMany({
        where: { userId: { in: studentUserIds } },
      })
      const profileIds = profiles.map((p) => p.id)

      if (profileIds.length > 0) {
        await tx.wish.deleteMany({ where: { studentProfileId: { in: profileIds } } })
        await tx.criterionValue.deleteMany({ where: { studentId: { in: profileIds } } })
        await tx.studentProfile.deleteMany({ where: { id: { in: profileIds } } })
      }
      if (studentUserIds.length > 0) {
        await tx.user.deleteMany({ where: { id: { in: studentUserIds } } })
      }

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

      const criterionValuesData = []
      for (const { student, profileId } of accounts) {
        if (gpaCrit) {
          criterionValuesData.push({
            studentId: profileId,
            criterionId: gpaCrit.id,
            value: student.gpa,
          })
        }
        if (assocCrit) {
          criterionValuesData.push({
            studentId: profileId,
            criterionId: assocCrit.id,
            value: student.associativeSkill,
          })
        }
        if (student.englishTest === EnglishScoreType.IELTS && ieltsCrit) {
          criterionValuesData.push({
            studentId: profileId,
            criterionId: ieltsCrit.id,
            value: student.englishScore,
          })
        } else if (student.englishTest === EnglishScoreType.TOEIC && toeicCrit) {
          criterionValuesData.push({
            studentId: profileId,
            criterionId: toeicCrit.id,
            value: student.englishScore,
          })
        }
      }
      if (criterionValuesData.length > 0) {
        await tx.criterionValue.createMany({ data: criterionValuesData })
      }

      const wishesData = accounts.flatMap(({ student, profileId }) =>
        student.wishes.map((universityId, index) => ({
          studentProfileId: profileId,
          universityId,
          rank: index + 1,
        }))
      )
      if (wishesData.length > 0) {
        await tx.wish.createMany({ data: wishesData })
      }

      return {
        success: true,
        count: students.length,
      }
    },
    { timeout: 60_000 }
  )
}
