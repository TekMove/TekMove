import type { FastifyReply, FastifyRequest } from 'fastify'
import { prisma } from '../lib/prisma.js'
import { NotFoundError } from '../utils/http-error.js'
import type { UpsertCriterionValueBody } from '../schemas/criterion-value.schema.js'

export async function listByStudent(
  request: FastifyRequest<{ Params: { studentId: string } }>,
  reply: FastifyReply
) {
  const { studentId } = request.params

  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
  })
  if (!student) {
    throw new NotFoundError('Student profile not found')
  }

  const values = await prisma.criterionValue.findMany({
    where: { studentId },
    include: { criterion: true },
  })

  return reply.send(values)
}

export async function upsert(
  request: FastifyRequest<{ Params: { studentId: string }; Body: UpsertCriterionValueBody }>,
  reply: FastifyReply
) {
  const { studentId } = request.params
  const { criterionId, value } = request.body

  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
  })
  if (!student) {
    throw new NotFoundError('Student profile not found')
  }

  const criterion = await prisma.criterionDefinition.findUnique({
    where: { id: criterionId },
  })
  if (!criterion) {
    throw new NotFoundError('Criterion definition not found')
  }

  const criterionValue = await prisma.criterionValue.upsert({
    where: {
      studentId_criterionId: {
        studentId,
        criterionId,
      },
    },
    create: {
      studentId,
      criterionId,
      value,
    },
    update: {
      value,
    },
    include: { criterion: true },
  })

  return reply.send(criterionValue)
}

export async function batchUpsert(
  request: FastifyRequest<{ Params: { studentId: string }; Body: UpsertCriterionValueBody[] }>,
  reply: FastifyReply
) {
  const { studentId } = request.params
  const items = request.body

  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
  })
  if (!student) {
    throw new NotFoundError('Student profile not found')
  }

  const results = await prisma.$transaction(
    items.map((item) =>
      prisma.criterionValue.upsert({
        where: {
          studentId_criterionId: {
            studentId,
            criterionId: item.criterionId,
          },
        },
        create: {
          studentId,
          criterionId: item.criterionId,
          value: item.value,
        },
        update: {
          value: item.value,
        },
        include: { criterion: true },
      })
    )
  )

  return reply.send(results)
}

export async function remove(
  request: FastifyRequest<{ Params: { studentId: string; criterionId: string } }>,
  reply: FastifyReply
) {
  const { studentId, criterionId } = request.params

  const existing = await prisma.criterionValue.findUnique({
    where: {
      studentId_criterionId: {
        studentId,
        criterionId,
      },
    },
  })

  if (!existing) {
    throw new NotFoundError('Criterion value not found for this student')
  }

  await prisma.criterionValue.delete({
    where: {
      studentId_criterionId: {
        studentId,
        criterionId,
      },
    },
  })

  return reply.code(204).send()
}
