import type { FastifyReply, FastifyRequest } from 'fastify'
import type {
  CreateUniversityBody,
  UniversityIdParams,
  UniversityQuery,
  UpdateUniversityBody,
} from '../schemas/university.schema.js'
import * as universityService from '../services/university.service.js'

export async function list(
  request: FastifyRequest<{ Querystring: UniversityQuery }>,
  reply: FastifyReply
) {
  const universities = await universityService.findAll(request.query)
  return reply.send(universities)
}

export async function getById(
  request: FastifyRequest<{ Params: UniversityIdParams }>,
  reply: FastifyReply
) {
  const university = await universityService.findById(request.params.id)
  return reply.send(university)
}

export async function create(
  request: FastifyRequest<{ Body: CreateUniversityBody }>,
  reply: FastifyReply
) {
  const university = await universityService.create(request.body)
  return reply.code(201).send(university)
}

export async function update(
  request: FastifyRequest<{ Params: UniversityIdParams; Body: UpdateUniversityBody }>,
  reply: FastifyReply
) {
  const university = await universityService.update(request.params.id, request.body)
  return reply.send(university)
}

export async function remove(
  request: FastifyRequest<{ Params: UniversityIdParams }>,
  reply: FastifyReply
) {
  await universityService.remove(request.params.id)
  return reply.code(204).send()
}

export async function deletionImpact(
  request: FastifyRequest<{ Params: UniversityIdParams }>,
  reply: FastifyReply
) {
  const impact = await universityService.deletionImpact(request.params.id)
  return reply.send(impact)
}
