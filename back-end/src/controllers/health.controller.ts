import type { FastifyReply, FastifyRequest } from 'fastify'
import * as healthService from '../services/health.service.js'

export async function getHealth(_request: FastifyRequest, reply: FastifyReply) {
  const dbUp = await healthService.checkDatabase()
  return reply.code(dbUp ? 200 : 503).send({
    status: dbUp ? 'ok' : 'degraded',
    db: dbUp ? 'up' : 'down',
  })
}
