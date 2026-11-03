import type { FastifyReply, FastifyRequest } from 'fastify'
import * as universityService from '../services/university.service.js'
import type {
  CreateUniversityBody,
  UniversityIdParams,
  UpdateUniversityBody,
} from '../schemas/university.schema.js'

function formatUniversity(uni: any) {
  if (!uni) return null
  return {
    ...uni,
    minGpa: uni.minGpa != null ? Number(uni.minGpa) : null,
    requiredEnglishLevelScore:
      uni.requiredEnglishLevelScore != null ? Number(uni.requiredEnglishLevelScore) : null,
    fees: uni.fees != null ? Number(uni.fees) : null,
    costAccommodation: uni.costAccommodation != null ? Number(uni.costAccommodation) : null,
    costFood: uni.costFood != null ? Number(uni.costFood) : null,
    costTransport: uni.costTransport != null ? Number(uni.costTransport) : null,
    totalMonthlyCost: uni.totalMonthlyCost != null ? Number(uni.totalMonthlyCost) : null,
  }
}

export async function list(_request: FastifyRequest, reply: FastifyReply) {
  const users = await universityService.findAll()
  return reply.send(users.map(formatUniversity))
}

export async function getById(
  request: FastifyRequest<{ Params: UniversityIdParams }>,
  reply: FastifyReply
) {
  const user = await universityService.findById(request.params.id)
  return reply.send(formatUniversity(user))
}

export async function create(
  request: FastifyRequest<{ Body: CreateUniversityBody }>,
  reply: FastifyReply
) {
  const user = await universityService.create(request.body)
  return reply.code(201).send(formatUniversity(user))
}

export async function update(
  request: FastifyRequest<{ Params: UniversityIdParams; Body: UpdateUniversityBody }>,
  reply: FastifyReply
) {
  const user = await universityService.update(request.params.id, request.body)
  return reply.send(formatUniversity(user))
}

export async function remove(
  request: FastifyRequest<{ Params: UniversityIdParams }>,
  reply: FastifyReply
) {
  await universityService.remove(request.params.id)
  return reply.code(204).send()
}
