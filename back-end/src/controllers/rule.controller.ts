import type { FastifyReply, FastifyRequest } from 'fastify'
import type {
  CreateRuleConfigurationBody,
  RuleConfigurationIdParams,
  RuleConfigurationListQuery,
  UpdateRuleConfigurationBody,
} from '../schemas/rule.schema.js'
import * as ruleService from '../services/rule.service.js'

export async function list(
  request: FastifyRequest<{ Querystring: RuleConfigurationListQuery }>,
  reply: FastifyReply
) {
  const configurations = await ruleService.findAll(request.query.includeHistorical === 'true')
  return reply.send(configurations)
}

export async function getById(
  request: FastifyRequest<{ Params: RuleConfigurationIdParams }>,
  reply: FastifyReply
) {
  const configuration = await ruleService.findById(request.params.id)
  return reply.send(configuration)
}

export async function listVersions(
  request: FastifyRequest<{ Params: RuleConfigurationIdParams }>,
  reply: FastifyReply
) {
  const versions = await ruleService.findVersions(request.params.id)
  return reply.send(versions)
}

export async function create(
  request: FastifyRequest<{ Body: CreateRuleConfigurationBody }>,
  reply: FastifyReply
) {
  const configuration = await ruleService.create(request.body)
  return reply.code(201).send(configuration)
}

export async function update(
  request: FastifyRequest<{ Params: RuleConfigurationIdParams; Body: UpdateRuleConfigurationBody }>,
  reply: FastifyReply
) {
  const configuration = await ruleService.update(request.params.id, request.body)
  return reply.send(configuration)
}

export async function remove(
  request: FastifyRequest<{ Params: RuleConfigurationIdParams }>,
  reply: FastifyReply
) {
  await ruleService.remove(request.params.id)
  return reply.code(204).send()
}
