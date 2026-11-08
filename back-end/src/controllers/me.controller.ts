import type { FastifyReply, FastifyRequest } from 'fastify'
import type { PushTokenIdParams, RegisterPushTokenBody } from '../schemas/pushToken.schema.js'
import type { BulkCreateWishesBody } from '../schemas/wish.schema.js'
import * as assignmentService from '../services/assignment.service.js'
import * as pushTokenService from '../services/pushToken.service.js'
import * as userService from '../services/user.service.js'
import * as wishService from '../services/wish.service.js'

export async function getProfile(request: FastifyRequest, reply: FastifyReply) {
  const profile = await userService.findStudentByUserId(request.user!.id)
  return reply.send(profile)
}

export async function getWishes(request: FastifyRequest, reply: FastifyReply) {
  const wishes = await wishService.findByUserId(request.user!.id)
  return reply.send(wishes)
}

export async function replaceWishes(
  request: FastifyRequest<{ Body: BulkCreateWishesBody }>,
  reply: FastifyReply
) {
  const wishes = await wishService.replaceForUser(request.user!.id, request.body)
  return reply.send(wishes)
}

export async function getAssignment(request: FastifyRequest, reply: FastifyReply) {
  const assignment = await assignmentService.findPublishedForUser(request.user!.id)
  return reply.send(assignment)
}

export async function registerPushToken(
  request: FastifyRequest<{ Body: RegisterPushTokenBody }>,
  reply: FastifyReply
) {
  const pushToken = await pushTokenService.register(request.user!.id, request.body)
  return reply.code(201).send(pushToken)
}

export async function removePushToken(
  request: FastifyRequest<{ Params: PushTokenIdParams }>,
  reply: FastifyReply
) {
  await pushTokenService.remove(request.user!.id, request.params.id)
  return reply.code(204).send()
}
