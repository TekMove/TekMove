import type { FastifyReply, FastifyRequest } from 'fastify'
import type {
  CreateCriterionDefinitionBody,
  CriterionIdParams,
  UpdateCriterionDefinitionBody,
} from '../schemas/criteria.schema.js'
import type { ReplaceCriterionValuesBody } from '../schemas/criterion-value.schema.js'
import * as criteriaService from '../services/criteria.service.js'
import * as criterionValueService from '../services/criterionValue.service.js'

export async function list(_request: FastifyRequest, reply: FastifyReply) {
  const criteria = await criteriaService.findAll()
  return reply.send(criteria)
}

export async function getById(
  request: FastifyRequest<{ Params: CriterionIdParams }>,
  reply: FastifyReply
) {
  const criterion = await criteriaService.findById(request.params.id)
  return reply.send(criterion)
}

export async function create(
  request: FastifyRequest<{ Body: CreateCriterionDefinitionBody }>,
  reply: FastifyReply
) {
  const criterion = await criteriaService.create(request.body)
  return reply.code(201).send(criterion)
}

export async function update(
  request: FastifyRequest<{ Params: CriterionIdParams; Body: UpdateCriterionDefinitionBody }>,
  reply: FastifyReply
) {
  const criterion = await criteriaService.update(request.params.id, request.body)
  return reply.send(criterion)
}

export async function remove(
  request: FastifyRequest<{ Params: CriterionIdParams }>,
  reply: FastifyReply
) {
  await criteriaService.remove(request.params.id)
  return reply.code(204).send()
}

export async function listValues(
  request: FastifyRequest<{ Params: CriterionIdParams }>,
  reply: FastifyReply
) {
  const values = await criterionValueService.findForCriterion(request.params.id)
  return reply.send(values)
}

export async function upsertValues(
  request: FastifyRequest<{ Params: CriterionIdParams; Body: ReplaceCriterionValuesBody }>,
  reply: FastifyReply
) {
  const result = await criterionValueService.upsertForCriterion(request.params.id, request.body)
  return reply.send(result)
}
