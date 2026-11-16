import { prisma } from '../lib/prisma.js'
import type {
  CreateCriterionDefinitionBody,
  UpdateCriterionDefinitionBody,
} from '../schemas/criteria.schema.js'
import { BadRequestError, ConflictError, NotFoundError } from '../utils/http-error.js'

export function findAll() {
  return prisma.criterionDefinition.findMany({ orderBy: { name: 'asc' } })
}

export async function findById(id: string) {
  const criterion = await prisma.criterionDefinition.findUnique({ where: { id } })
  if (!criterion) {
    throw new NotFoundError('Criterion definition not found')
  }
  return criterion
}

export function create(data: CreateCriterionDefinitionBody) {
  return prisma.criterionDefinition.create({ data })
}

export async function update(id: string, data: UpdateCriterionDefinitionBody) {
  const current = await findById(id)

  const minValue = data.minValue === undefined ? current.minValue : data.minValue
  const maxValue = data.maxValue === undefined ? current.maxValue : data.maxValue
  if (minValue !== null && maxValue !== null && minValue > maxValue) {
    throw new BadRequestError('body/minValue minValue cannot be greater than maxValue')
  }

  if (data.dataType && data.dataType !== current.dataType) {
    if (current.nativeKey) {
      throw new ConflictError('The data type of a native criterion cannot be changed')
    }
    const values = await prisma.criterionValue.count({ where: { criterionId: id } })
    if (values > 0) {
      throw new ConflictError(
        'The data type cannot be changed while students have a value for this criterion'
      )
    }
  }

  return prisma.criterionDefinition.update({ where: { id }, data })
}

export async function remove(id: string) {
  const criterion = await findById(id)
  if (criterion.nativeKey) {
    throw new ConflictError('A native criterion cannot be deleted, disable it instead')
  }

  const [weights, bonuses, tieBreakers] = await Promise.all([
    prisma.ruleCriterionWeight.count({ where: { criterionId: id } }),
    prisma.ruleBonus.count({ where: { criterionId: id } }),
    prisma.ruleTieBreaker.count({ where: { criterionId: id } }),
  ])
  if (weights + bonuses + tieBreakers > 0) {
    throw new ConflictError(
      'A criterion used by rule configurations cannot be deleted, disable it instead'
    )
  }

  await prisma.criterionDefinition.delete({ where: { id } })
}
