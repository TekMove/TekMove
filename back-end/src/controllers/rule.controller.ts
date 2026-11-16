import type { FastifyReply, FastifyRequest } from 'fastify'
import * as ruleService from '../services/rule.service.js'
import { CreateRuleConfigurationBody, UpdateRuleConfigurationBody } from '../schemas/rule.schema.js'

export async function list(req: FastifyRequest, reply: FastifyReply) {
  const configs = await ruleService.findAll()
  return reply.send(configs)
}

export async function getById(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const { id } = req.params
  const config = await ruleService.findById(id)

  if (!config) {
    return reply.status(404).send({ message: 'Rule configuration not found' })
  }

  return reply.send(config)
}

export async function create(
  req: FastifyRequest<{ Body: CreateRuleConfigurationBody }>,
  reply: FastifyReply
) {
  const config = await ruleService.create(req.body)
  return reply.status(201).send(config)
}

export async function update(
  req: FastifyRequest<{
    Params: { id: string }
    Body: UpdateRuleConfigurationBody
  }>,
  reply: FastifyReply
) {
  const { id } = req.params
  const config = await ruleService.update(id, req.body)
  return reply.send(config)
}

export async function remove(req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  const { id } = req.params
  try {
    await ruleService.remove(id)
    return reply.status(204).send()
  } catch (error: any) {
    if (error.message && error.message.includes('Cannot delete a rule configuration')) {
      return reply.status(400).send({ message: error.message })
    }
    throw error
  }
}
