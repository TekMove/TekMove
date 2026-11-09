import { prisma } from '../lib/prisma.js'
import {
  CreateCriterionDefinitionBody,
  UpdateCriterionDefinitionBody,
  UpsertCriterionValueBody,
} from '../schemas/criterion.schema.js'

export async function findAll(onlyEnabled = false) {
  return prisma.criterionDefinition.findMany({
    where: onlyEnabled ? { enabled: true } : undefined,
    orderBy: { name: 'asc' },
  })
}

export async function findById(id: string) {
  return prisma.criterionDefinition.findUnique({
    where: { id },
  })
}

export async function create(data: CreateCriterionDefinitionBody) {
  return prisma.criterionDefinition.create({
    data,
  })
}

export async function update(id: string, data: UpdateCriterionDefinitionBody) {
  return prisma.criterionDefinition.update({
    where: { id },
    data,
  })
}

export async function remove(id: string) {
  return prisma.criterionDefinition.delete({
    where: { id },
  })
}

export async function getStudentValues(studentId: string) {
  return prisma.criterionValue.findMany({
    where: { studentId },
    include: {
      criterion: true,
    },
  })
}

export async function upsertStudentValue(studentId: string, data: UpsertCriterionValueBody) {
  return prisma.criterionValue.upsert({
    where: {
      studentId_criterionId: {
        studentId,
        criterionId: data.criterionId,
      },
    },
    update: {
      value: data.value as any,
    },
    create: {
      studentId,
      criterionId: data.criterionId,
      value: data.value as any,
    },
    include: {
      criterion: true,
    },
  })
}

export async function batchUpsertStudentValues(
  studentId: string,
  values: UpsertCriterionValueBody[]
) {
  const operations = values.map((item) =>
    prisma.criterionValue.upsert({
      where: {
        studentId_criterionId: {
          studentId,
          criterionId: item.criterionId,
        },
      },
      update: {
        value: item.value as any,
      },
      create: {
        studentId,
        criterionId: item.criterionId,
        value: item.value as any,
      },
    })
  )

  return prisma.$transaction(operations)
}
