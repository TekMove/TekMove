import type { FastifyReply, FastifyRequest } from 'fastify'
import * as userService from '../services/user.service.js'
import * as criterionService from '../services/criteria.service.js'
import type { CreateUserBody, UpdateUserBody, UserIdParams } from '../schemas/user.schema.js'
import type { UpsertCriterionValueBody } from '../schemas/criteria.schema.js'

export async function list(_request: FastifyRequest, reply: FastifyReply) {
  const users = await userService.findAll()
  return reply.send(users)
}

export async function getById(
  request: FastifyRequest<{ Params: UserIdParams }>,
  reply: FastifyReply
) {
  const user = await userService.findById(request.params.id)
  return reply.send(user)
}

export async function getStudentProfile(
  request: FastifyRequest<{ Params: UserIdParams }>,
  reply: FastifyReply
) {
  const studentProfile = await userService.findStudentByUserId(request.params.id)
  return reply.send(studentProfile)
}

export async function create(
  request: FastifyRequest<{ Body: CreateUserBody }>,
  reply: FastifyReply
) {
  const user = await userService.create(request.body)
  return reply.code(201).send(user)
}

export async function update(
  request: FastifyRequest<{ Params: UserIdParams; Body: UpdateUserBody }>,
  reply: FastifyReply
) {
  const user = await userService.update(request.params.id, request.body)
  return reply.send(user)
}

export async function remove(
  request: FastifyRequest<{ Params: UserIdParams }>,
  reply: FastifyReply
) {
  await userService.remove(request.params.id)
  return reply.code(204).send()
}

export async function getStudentCriteriaValues(
  request: FastifyRequest<{ Params: UserIdParams }>,
  reply: FastifyReply
) {
  const student = await userService.findStudentByUserId(request.params.id)
  const values = await criterionService.getStudentValues(student.id)
  return reply.send(values)
}

export async function upsertStudentCriterionValue(
  request: FastifyRequest<{ Params: UserIdParams; Body: UpsertCriterionValueBody }>,
  reply: FastifyReply
) {
  const student = await userService.findStudentByUserId(request.params.id)
  const result = await criterionService.upsertStudentValue(student.id, request.body)
  return reply.send(result)
}

export async function batchUpsertStudentCriteriaValues(
  request: FastifyRequest<{ Params: UserIdParams; Body: UpsertCriterionValueBody[] }>,
  reply: FastifyReply
) {
  const student = await userService.findStudentByUserId(request.params.id)
  const results = await criterionService.batchUpsertStudentValues(student.id, request.body)
  return reply.send(results)
}
