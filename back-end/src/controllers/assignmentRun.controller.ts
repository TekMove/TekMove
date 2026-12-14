import type { FastifyReply, FastifyRequest } from 'fastify'
import type {
  AssignmentRunIdParams,
  AssignmentRunResultsQuery,
  ComparisonQuery,
  CreateAssignmentRunBody,
} from '../schemas/assignmentRun.schema.js'
import * as assignmentRunService from '../services/assignmentRun.service.js'
import * as pushService from '../services/push.service.js'

export async function list(_request: FastifyRequest, reply: FastifyReply) {
  const runs = await assignmentRunService.findAll()
  return reply.send(runs)
}

export async function getById(
  request: FastifyRequest<{ Params: AssignmentRunIdParams }>,
  reply: FastifyReply
) {
  const run = await assignmentRunService.findById(request.params.id)
  return reply.send(run)
}

export async function create(
  request: FastifyRequest<{ Body: CreateAssignmentRunBody }>,
  reply: FastifyReply
) {
  const run = await assignmentRunService.create(request.body)
  return reply.code(201).send(run)
}

export async function launchNextRound(
  request: FastifyRequest<{ Params: AssignmentRunIdParams }>,
  reply: FastifyReply
) {
  const run = await assignmentRunService.launchNextRound(request.params.id)
  return reply.send(run)
}

export async function getResults(
  request: FastifyRequest<{
    Params: AssignmentRunIdParams
    Querystring: AssignmentRunResultsQuery
  }>,
  reply: FastifyReply
) {
  const results = await assignmentRunService.findResults(request.params.id, request.query)
  return reply.send(results)
}

export async function getStatistics(
  request: FastifyRequest<{ Params: AssignmentRunIdParams }>,
  reply: FastifyReply
) {
  const statistics = await assignmentRunService.statistics(request.params.id)
  return reply.send(statistics)
}

export async function compare(
  request: FastifyRequest<{ Querystring: ComparisonQuery }>,
  reply: FastifyReply
) {
  const comparison = await assignmentRunService.compare(request.query)
  return reply.send(comparison)
}

export async function replay(
  request: FastifyRequest<{ Params: AssignmentRunIdParams }>,
  reply: FastifyReply
) {
  const result = await assignmentRunService.replay(request.params.id)
  return reply.send(result)
}

export async function publish(
  request: FastifyRequest<{ Params: AssignmentRunIdParams }>,
  reply: FastifyReply
) {
  const { run, newlyPublished } = await assignmentRunService.publish(request.params.id)
  if (newlyPublished) {
    pushService
      .notifyResultsPublished()
      .then((summary) => request.log.info({ push: summary }, 'results publication notified'))
      .catch((error) => request.log.error(error, 'results publication could not be notified'))
  }
  return reply.send(run)
}

export async function unpublish(
  request: FastifyRequest<{ Params: AssignmentRunIdParams }>,
  reply: FastifyReply
) {
  const run = await assignmentRunService.unpublish(request.params.id)
  return reply.send(run)
}

export async function remove(
  request: FastifyRequest<{ Params: AssignmentRunIdParams }>,
  reply: FastifyReply
) {
  await assignmentRunService.remove(request.params.id)
  return reply.code(204).send()
}
