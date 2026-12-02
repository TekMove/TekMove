import type { FastifyReply, FastifyRequest } from 'fastify'
import { ALGORITHMS } from '../algorithms/index.js'

export async function list(_request: FastifyRequest, reply: FastifyReply) {
  return reply.send(ALGORITHMS)
}
