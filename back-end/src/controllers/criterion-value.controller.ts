import type { FastifyReply, FastifyRequest } from 'fastify'
import type {
  BatchUpsertCriterionValuesBody,
  CriterionValueParams,
  StudentIdParams,
  UpsertCriterionValueBody,
} from '../schemas/criterion-value.schema.js'
import * as criterionValueService from '../services/criterionValue.service.js'

export async function listByStudent(
  request: FastifyRequest<{ Params: StudentIdParams }>,
  reply: FastifyReply
) {
  const values = await criterionValueService.findForStudent(request.params.studentId)
  return reply.send(values)
}

export async function upsert(
  request: FastifyRequest<{ Params: StudentIdParams; Body: UpsertCriterionValueBody }>,
  reply: FastifyReply
) {
  const value = await criterionValueService.upsertForStudent(request.params.studentId, request.body)
  return reply.send(value)
}

export async function batchUpsert(
  request: FastifyRequest<{ Params: StudentIdParams; Body: BatchUpsertCriterionValuesBody }>,
  reply: FastifyReply
) {
  const values = await criterionValueService.batchUpsertForStudent(
    request.params.studentId,
    request.body
  )
  return reply.send(values)
}

export async function remove(
  request: FastifyRequest<{ Params: CriterionValueParams }>,
  reply: FastifyReply
) {
  const { studentId, criterionId } = request.params
  await criterionValueService.removeForStudent(studentId, criterionId)
  return reply.code(204).send()
}
