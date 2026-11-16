import { prisma } from '../lib/prisma.js'
import type {
  CriterionValueInput,
  ReplaceCriterionValuesBody,
  UpsertCriterionValueBody,
} from '../schemas/criterion-value.schema.js'
import { criterionValueIssue } from '../utils/criterion-value.js'
import { BadRequestError, NotFoundError } from '../utils/http-error.js'
import * as criteriaService from './criteria.service.js'

type CriterionValueItem = {
  criterionId: string
  value: CriterionValueInput
}

async function assertStudentExists(studentId: string) {
  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
    select: { id: true },
  })
  if (!student) {
    throw new NotFoundError('Student profile not found')
  }
}

export async function assertValidValues(
  items: CriterionValueItem[],
  pathOf: (index: number) => string
) {
  const criteria = await prisma.criterionDefinition.findMany({
    where: { id: { in: items.map(({ criterionId }) => criterionId) } },
  })
  const byId = new Map(criteria.map((criterion) => [criterion.id, criterion]))
  const seen = new Set<string>()

  items.forEach(({ criterionId, value }, index) => {
    const criterion = byId.get(criterionId)
    if (!criterion) {
      throw new BadRequestError(`${pathOf(index)}/criterionId Criterion not found`)
    }
    if (seen.has(criterionId)) {
      throw new BadRequestError(`${pathOf(index)}/criterionId Each criterion can only be set once`)
    }
    seen.add(criterionId)
    const issue = criterionValueIssue(criterion, value)
    if (issue) {
      throw new BadRequestError(`${pathOf(index)}/value ${criterion.name} ${issue}`)
    }
  })
}

export async function findForStudent(studentId: string) {
  await assertStudentExists(studentId)
  return prisma.criterionValue.findMany({
    where: { studentId },
    include: { criterion: true },
    orderBy: { criterion: { name: 'asc' } },
  })
}

export async function upsertForStudent(
  studentId: string,
  { criterionId, value }: UpsertCriterionValueBody
) {
  await assertStudentExists(studentId)
  const criterion = await criteriaService.findById(criterionId)
  const issue = criterionValueIssue(criterion, value)
  if (issue) {
    throw new BadRequestError(`body/value ${criterion.name} ${issue}`)
  }

  return prisma.criterionValue.upsert({
    where: { studentId_criterionId: { studentId, criterionId } },
    create: { studentId, criterionId, value },
    update: { value },
    include: { criterion: true },
  })
}

export async function batchUpsertForStudent(studentId: string, items: UpsertCriterionValueBody[]) {
  await assertStudentExists(studentId)
  await assertValidValues(items, (index) => `body/${index}`)

  return prisma.$transaction(
    items.map(({ criterionId, value }) =>
      prisma.criterionValue.upsert({
        where: { studentId_criterionId: { studentId, criterionId } },
        create: { studentId, criterionId, value },
        update: { value },
        include: { criterion: true },
      })
    )
  )
}

export async function removeForStudent(studentId: string, criterionId: string) {
  const { count } = await prisma.criterionValue.deleteMany({ where: { studentId, criterionId } })
  if (count === 0) {
    throw new NotFoundError('Criterion value not found for this student')
  }
}

export async function findForCriterion(criterionId: string) {
  await criteriaService.findById(criterionId)
  return prisma.criterionValue.findMany({
    where: { criterionId },
    select: { studentId: true, value: true },
    orderBy: { studentId: 'asc' },
  })
}

export async function upsertForCriterion(
  criterionId: string,
  { values }: ReplaceCriterionValuesBody
) {
  const criterion = await criteriaService.findById(criterionId)
  const studentIds = values.map(({ studentId }) => studentId)
  const students = await prisma.studentProfile.findMany({
    where: { id: { in: studentIds } },
    select: { id: true },
  })
  const existingIds = new Set(students.map(({ id }) => id))
  const seen = new Set<string>()

  values.forEach(({ studentId, value }, index) => {
    if (!existingIds.has(studentId)) {
      throw new BadRequestError(`body/values/${index}/studentId Student profile not found`)
    }
    if (seen.has(studentId)) {
      throw new BadRequestError(`body/values/${index}/studentId Each student can only be set once`)
    }
    seen.add(studentId)
    const issue = criterionValueIssue(criterion, value)
    if (issue) {
      throw new BadRequestError(`body/values/${index}/value ${criterion.name} ${issue}`)
    }
  })

  await prisma.$transaction([
    prisma.criterionValue.deleteMany({ where: { criterionId, studentId: { in: studentIds } } }),
    prisma.criterionValue.createMany({
      data: values.map(({ studentId, value }) => ({ criterionId, studentId, value })),
    }),
  ])

  return { count: values.length }
}
