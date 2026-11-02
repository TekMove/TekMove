import type { FastifyReply, FastifyRequest } from 'fastify'
import * as universityService from '../services/university.service.js'
import type { CreateUniversityBody, UniversityIdParams, UpdateUniversityBody } from '../schemas/university.schema.js'

export async function list(_request: FastifyRequest, reply: FastifyReply) {
  const users = await universityService.findAll()
  return reply.send(users)
}

export async function getById(request: FastifyRequest<{ Params: UniversityIdParams }>, reply: FastifyReply) {
  const user = await universityService.findById(request.params.id)
  return reply.send(user)
}

export async function create(request: FastifyRequest<{ Body: CreateUniversityBody }>, reply: FastifyReply) {
  const user = await universityService.create(request.body)
  return reply.code(201).send(user)
}

export async function update(
  request: FastifyRequest<{ Params: UniversityIdParams; Body: UpdateUniversityBody }>,
  reply: FastifyReply,
) {
  const user = await universityService.update(request.params.id, request.body)
  return reply.send(user)
}

export async function remove(request: FastifyRequest<{ Params: UniversityIdParams }>, reply: FastifyReply) {
  await universityService.remove(request.params.id)
  return reply.code(204).send()
}
