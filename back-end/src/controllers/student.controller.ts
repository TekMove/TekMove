import type { FastifyReply, FastifyRequest } from 'fastify'
import type { StudentIdParams } from '../schemas/criterion-value.schema.js'
import * as userService from '../services/user.service.js'

export async function getById(
  request: FastifyRequest<{ Params: StudentIdParams }>,
  reply: FastifyReply
) {
  const student = await userService.findStudentById(request.params.studentId)
  return reply.send(student)
}
