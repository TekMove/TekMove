import type { FastifyReply, FastifyRequest } from 'fastify'
import * as statisticsService from '../services/statistics.service.js'

export async function getWishDemand(_request: FastifyRequest, reply: FastifyReply) {
  const demand = await statisticsService.wishDemand()
  return reply.send(demand)
}
