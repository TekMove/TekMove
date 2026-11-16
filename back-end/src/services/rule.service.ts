import { randomUUID } from 'node:crypto'
import type { Prisma } from '../generated/prisma/client.js'
import { prisma } from '../lib/prisma.js'
import type {
  CreateRuleConfigurationBody,
  RuleConfiguration,
  UpdateRuleConfigurationBody,
} from '../schemas/rule.schema.js'
import { BadRequestError, ConflictError, NotFoundError } from '../utils/http-error.js'

const ruleConfigurationInclude = {
  criterionWeights: { include: { criterion: true }, orderBy: { criterion: { name: 'asc' } } },
  bonuses: { include: { criterion: true }, orderBy: { criterion: { name: 'asc' } } },
  tieBreakers: { include: { criterion: true }, orderBy: { position: 'asc' } },
} satisfies Prisma.RuleConfigurationInclude

type RuleConfigurationRow = Prisma.RuleConfigurationGetPayload<{
  include: typeof ruleConfigurationInclude
}>

type RuleContent = Pick<CreateRuleConfigurationBody, 'criterionWeights' | 'bonuses' | 'tieBreakers'>

function formatRuleConfiguration({
  criterionWeights,
  bonuses,
  tieBreakers,
  ...configuration
}: RuleConfigurationRow): RuleConfiguration {
  return {
    ...configuration,
    criterionWeights: criterionWeights.map(
      ({ criterionId, weight, minThreshold, maxThreshold, isPenalty, criterion }) => ({
        criterionId,
        weight: Number(weight),
        minThreshold: minThreshold === null ? null : Number(minThreshold),
        maxThreshold: maxThreshold === null ? null : Number(maxThreshold),
        isPenalty,
        criterion,
      })
    ),
    bonuses: bonuses.map(({ criterionId, operator, threshold, points, criterion }) => ({
      criterionId,
      operator,
      threshold: Number(threshold),
      points: Number(points),
      criterion,
    })),
    tieBreakers: tieBreakers.map(({ criterionId, position, direction, criterion }) => ({
      criterionId,
      position,
      direction,
      criterion,
    })),
  }
}

async function assertCriteriaExist({ criterionWeights, bonuses, tieBreakers }: RuleContent) {
  const references = [
    ...criterionWeights.map(({ criterionId }, index) => ({
      criterionId,
      path: `criterionWeights/${index}`,
    })),
    ...bonuses.map(({ criterionId }, index) => ({ criterionId, path: `bonuses/${index}` })),
    ...tieBreakers.map(({ criterionId }, index) => ({ criterionId, path: `tieBreakers/${index}` })),
  ]
  const criteria = await prisma.criterionDefinition.findMany({
    where: { id: { in: references.map(({ criterionId }) => criterionId) } },
    select: { id: true },
  })
  const existingIds = new Set(criteria.map(({ id }) => id))
  const missing = references.find(({ criterionId }) => !existingIds.has(criterionId))
  if (missing) {
    throw new BadRequestError(`body/${missing.path}/criterionId Criterion not found`)
  }
}

function contentToCreate({ criterionWeights, bonuses, tieBreakers }: RuleContent) {
  return {
    criterionWeights: {
      create: criterionWeights.map(
        ({ criterionId, weight, minThreshold, maxThreshold, isPenalty }) => ({
          criterionId,
          weight,
          minThreshold: minThreshold ?? null,
          maxThreshold: maxThreshold ?? null,
          isPenalty,
        })
      ),
    },
    bonuses: {
      create: bonuses.map(({ criterionId, operator, threshold, points }) => ({
        criterionId,
        operator,
        threshold,
        points,
      })),
    },
    tieBreakers: {
      create: tieBreakers.map(({ criterionId, direction }, index) => ({
        criterionId,
        direction,
        position: index + 1,
      })),
    },
  }
}

async function findRow(id: string) {
  const configuration = await prisma.ruleConfiguration.findUnique({
    where: { id },
    include: ruleConfigurationInclude,
  })
  if (!configuration) {
    throw new NotFoundError('Rule configuration not found')
  }
  return configuration
}

export async function findAll(includeHistorical = false) {
  const configurations = await prisma.ruleConfiguration.findMany({
    where: includeHistorical ? undefined : { isHistorical: false },
    include: ruleConfigurationInclude,
    orderBy: [{ createdAt: 'desc' }, { version: 'desc' }],
  })
  return configurations.map(formatRuleConfiguration)
}

export async function findById(id: string) {
  return formatRuleConfiguration(await findRow(id))
}

export async function findVersions(id: string) {
  const { lineageId } = await findRow(id)
  const versions = await prisma.ruleConfiguration.findMany({
    where: { lineageId },
    include: ruleConfigurationInclude,
    orderBy: { version: 'desc' },
  })
  return versions.map(formatRuleConfiguration)
}

export async function create({ name, description, ...content }: CreateRuleConfigurationBody) {
  await assertCriteriaExist(content)
  const id = randomUUID()
  await prisma.ruleConfiguration.create({
    data: { id, lineageId: id, name, description, ...contentToCreate(content) },
  })
  return findById(id)
}

export async function update(id: string, data: UpdateRuleConfigurationBody) {
  const current = await findById(id)
  if (current.isHistorical) {
    throw new ConflictError('Only the latest version of a rule configuration can be modified')
  }

  const content: RuleContent = {
    criterionWeights: data.criterionWeights ?? current.criterionWeights,
    bonuses: data.bonuses ?? current.bonuses,
    tieBreakers: data.tieBreakers ?? current.tieBreakers,
  }
  await assertCriteriaExist(content)

  const nextId = randomUUID()
  await prisma.$transaction([
    prisma.ruleConfiguration.update({ where: { id }, data: { isHistorical: true } }),
    prisma.ruleConfiguration.create({
      data: {
        id: nextId,
        lineageId: current.lineageId,
        version: current.version + 1,
        name: data.name ?? current.name,
        description: data.description ?? current.description,
        ...contentToCreate(content),
      },
    }),
  ])
  return findById(nextId)
}

export async function remove(id: string) {
  const { lineageId, isHistorical } = await findRow(id)
  const runs = await prisma.algorithmRun.count({ where: { configurationId: id } })
  if (runs > 0) {
    throw new ConflictError(
      'A rule configuration used by simulations cannot be deleted, delete the simulations first'
    )
  }

  await prisma.$transaction(async (tx) => {
    await tx.ruleConfiguration.delete({ where: { id } })
    if (isHistorical) {
      return
    }
    const previous = await tx.ruleConfiguration.findFirst({
      where: { lineageId },
      orderBy: { version: 'desc' },
      select: { id: true },
    })
    if (previous) {
      await tx.ruleConfiguration.update({
        where: { id: previous.id },
        data: { isHistorical: false },
      })
    }
  })
}
