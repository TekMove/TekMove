import type { FastifyReply, FastifyRequest } from 'fastify'
import * as userService from '../services/user.service.js'

export async function getById(
  request: FastifyRequest<{ Params: { studentId: string } }>,
  reply: FastifyReply
) {
  const student = await userService.findStudentById(request.params.studentId)
  return reply.send(student)
}
