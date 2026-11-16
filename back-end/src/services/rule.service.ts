import { prisma } from '../lib/prisma.js'
import { CreateRuleConfigurationBody, UpdateRuleConfigurationBody } from '../schemas/rule.schema.js'

function formatCriterionWeight(cw: any) {
  if (!cw) return cw
  return {
    ...cw,
    weight: cw.weight !== null && cw.weight !== undefined ? Number(cw.weight) : 1.0,
    minThreshold:
      cw.minThreshold !== null && cw.minThreshold !== undefined ? Number(cw.minThreshold) : null,
    maxThreshold:
      cw.maxThreshold !== null && cw.maxThreshold !== undefined ? Number(cw.maxThreshold) : null,
  }
}

function formatRuleConfig(config: any) {
  if (!config) return config
  return {
    ...config,
    criterionWeights: config.criterionWeights?.map(formatCriterionWeight),
  }
}

export async function findAll() {
  const configs = await prisma.ruleConfiguration.findMany({
    include: {
      criterionWeights: {
        include: {
          criterion: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  })
  return configs.map(formatRuleConfig)
}

export async function findById(id: string) {
  const config = await prisma.ruleConfiguration.findUnique({
    where: { id },
    include: {
      criterionWeights: {
        include: {
          criterion: true,
        },
      },
    },
  })
  return formatRuleConfig(config)
}

export async function create(data: CreateRuleConfigurationBody) {
  const { criterionWeights, ...configData } = data

  const config = await prisma.ruleConfiguration.create({
    data: {
      ...configData,
      criterionWeights: {
        create: criterionWeights.map((cw) => ({
          criterionId: cw.criterionId,
          weight: cw.weight,
          minThreshold: cw.minThreshold ?? null,
          maxThreshold: cw.maxThreshold ?? null,
          isPenalty: cw.isPenalty ?? false,
        })),
      },
    },
    include: {
      criterionWeights: {
        include: {
          criterion: true,
        },
      },
    },
  })

  return formatRuleConfig(config)
}

export async function update(id: string, data: UpdateRuleConfigurationBody) {
  const { criterionWeights, ...configData } = data

  const updatedConfig = await prisma.$transaction(async (tx) => {
    await tx.ruleConfiguration.update({
      where: { id },
      data: configData,
    })

    if (criterionWeights) {
      await tx.ruleCriterionWeight.deleteMany({
        where: { configurationId: id },
      })

      await tx.ruleCriterionWeight.createMany({
        data: criterionWeights.map((cw) => ({
          configurationId: id,
          criterionId: cw.criterionId,
          weight: cw.weight ?? 1.0,
          minThreshold: cw.minThreshold ?? null,
          maxThreshold: cw.maxThreshold ?? null,
          isPenalty: cw.isPenalty ?? false,
        })),
      })
    }

    return tx.ruleConfiguration.findUniqueOrThrow({
      where: { id },
      include: {
        criterionWeights: {
          include: {
            criterion: true,
          },
        },
      },
    })
  })

  return formatRuleConfig(updatedConfig)
}

export async function remove(id: string) {
  const config = await prisma.ruleConfiguration.findUnique({
    where: { id },
    include: { algorithmRuns: true },
  })

  if (config && config.algorithmRuns.length > 0) {
    throw new Error(
      'Cannot delete a rule configuration that has active or historical algorithm runs. Mark it as historical instead.'
    )
  }

  return prisma.ruleConfiguration.delete({
    where: { id },
  })
}
