import type { FastifyReply, FastifyRequest } from 'fastify'
import * as criterionService from '../services/criterion.service.js'
import {
  CreateCriterionDefinitionBody,
  UpdateCriterionDefinitionBody,
} from '../schemas/criterion.schema.js'

export async function list(req: FastifyRequest, reply: FastifyReply) {
  const criteria = await criterionService.findAll()
  return reply.send(criteria)
}

export async function getById(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const { id } = req.params
  const criterion = await criterionService.findById(id)

  if (!criterion) {
    return reply.status(404).send({ message: 'Criterion definition not found' })
  }

  return reply.send(criterion)
}

export async function create(
  req: FastifyRequest<{ Body: CreateCriterionDefinitionBody }>,
  reply: FastifyReply
) {
  const criterion = await criterionService.create(req.body)
  return reply.status(201).send(criterion)
}

export async function update(
  req: FastifyRequest<{ Params: { id: string }; Body: UpdateCriterionDefinitionBody }>,
  reply: FastifyReply
) {
  const { id } = req.params
  const criterion = await criterionService.update(id, req.body)
  return reply.send(criterion)
}

export async function remove(req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  const { id } = req.params
  await criterionService.remove(id)
  return reply.status(204).send()
}
