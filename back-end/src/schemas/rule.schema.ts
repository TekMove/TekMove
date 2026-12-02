import { z } from 'zod'
import { BonusOperator, TieBreakDirection } from '../generated/prisma/enums.js'
import { criterionDefinitionSchema } from './criteria.schema.js'

export const bonusOperatorEnum = z.enum([BonusOperator.GTE, BonusOperator.LTE])

export const tieBreakDirectionEnum = z.enum([TieBreakDirection.DESC, TieBreakDirection.ASC])

const thresholdValue = z.number().min(-99_999_999).max(99_999_999)

export const ruleCriterionWeightSchema = z.object({
  criterionId: z.uuid(),
  weight: z.number().min(0),
  minThreshold: z.number().nullable(),
  maxThreshold: z.number().nullable(),
  isPenalty: z.boolean(),
  criterion: criterionDefinitionSchema,
})

export const ruleBonusSchema = z.object({
  criterionId: z.uuid(),
  operator: bonusOperatorEnum,
  threshold: z.number(),
  points: z.number(),
  criterion: criterionDefinitionSchema,
})

export const ruleTieBreakerSchema = z.object({
  criterionId: z.uuid(),
  position: z.number().int().min(1),
  direction: tieBreakDirectionEnum,
  criterion: criterionDefinitionSchema,
})

export const ruleConfigurationSchema = z.object({
  id: z.uuid(),
  lineageId: z.uuid(),
  name: z.string().min(1),
  description: z.string().nullable(),
  version: z.number().int().min(1),
  isHistorical: z.boolean(),
  criterionWeights: z.array(ruleCriterionWeightSchema),
  bonuses: z.array(ruleBonusSchema),
  tieBreakers: z.array(ruleTieBreakerSchema),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const createRuleCriterionWeightBody = z.object({
  criterionId: z.uuid(),
  weight: z.number().min(0).max(999.99).default(1),
  minThreshold: thresholdValue.nullable().optional(),
  maxThreshold: thresholdValue.nullable().optional(),
  isPenalty: z.boolean().default(false),
})

export const createRuleBonusBody = z.object({
  criterionId: z.uuid(),
  operator: bonusOperatorEnum.default(BonusOperator.GTE),
  threshold: thresholdValue,
  points: z.number().positive().max(9999.99),
})

export const createRuleTieBreakerBody = z.object({
  criterionId: z.uuid(),
  direction: tieBreakDirectionEnum.default(TieBreakDirection.DESC),
})

const ruleConfigurationFields = {
  name: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  criterionWeights: z
    .array(createRuleCriterionWeightBody)
    .min(1, 'At least one criterion weight is required')
    .max(50),
  bonuses: z.array(createRuleBonusBody).max(50),
  tieBreakers: z.array(createRuleTieBreakerBody).max(10),
}

type RuleConfigurationInput = {
  criterionWeights?: z.infer<typeof createRuleCriterionWeightBody>[]
  tieBreakers?: z.infer<typeof createRuleTieBreakerBody>[]
}

function checkRuleConfiguration(
  { criterionWeights = [], tieBreakers = [] }: RuleConfigurationInput,
  ctx: z.RefinementCtx
) {
  const weighted = new Set<string>()
  criterionWeights.forEach(({ criterionId, minThreshold, maxThreshold }, index) => {
    if (weighted.has(criterionId)) {
      ctx.addIssue({
        code: 'custom',
        path: ['criterionWeights', index, 'criterionId'],
        message: 'Each criterion can only be weighted once',
      })
    }
    weighted.add(criterionId)
    if (
      minThreshold !== null &&
      minThreshold !== undefined &&
      maxThreshold !== null &&
      maxThreshold !== undefined &&
      minThreshold > maxThreshold
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['criterionWeights', index, 'minThreshold'],
        message: 'minThreshold cannot be greater than maxThreshold',
      })
    }
  })

  const ordered = new Set<string>()
  tieBreakers.forEach(({ criterionId }, index) => {
    if (ordered.has(criterionId)) {
      ctx.addIssue({
        code: 'custom',
        path: ['tieBreakers', index, 'criterionId'],
        message: 'Each criterion can only break ties once',
      })
    }
    ordered.add(criterionId)
  })
}

export const createRuleConfigurationBody = z
  .object({
    ...ruleConfigurationFields,
    bonuses: ruleConfigurationFields.bonuses.default([]),
    tieBreakers: ruleConfigurationFields.tieBreakers.default([]),
  })
  .superRefine(checkRuleConfiguration)
  .meta({
    example: {
      name: 'Mérite académique',
      description: 'Le GPA domine, les absences pénalisent, bonus pour un projet personnel',
      criterionWeights: [
        { criterionId: '0b6f7d2a-8c1e-4f3b-9a5d-2e4c6a8b0d1f', weight: 6, minThreshold: 2.5 },
        { criterionId: '5e1c9f47-3a2b-4d6c-8e0f-7b9a1c3d5e2f', weight: 1, isPenalty: true },
      ],
      bonuses: [
        {
          criterionId: '9d3a5b7c-1e2f-4a6b-8c0d-4f6e8a0b2c1d',
          operator: 'GTE',
          threshold: 1,
          points: 0.5,
        },
      ],
      tieBreakers: [{ criterionId: '0b6f7d2a-8c1e-4f3b-9a5d-2e4c6a8b0d1f', direction: 'DESC' }],
    },
  })

export const updateRuleConfigurationBody = z
  .object(ruleConfigurationFields)
  .partial()
  .superRefine(checkRuleConfiguration)
  .meta({
    example: {
      criterionWeights: [
        { criterionId: '0b6f7d2a-8c1e-4f3b-9a5d-2e4c6a8b0d1f', weight: 6, minThreshold: 3 },
      ],
    },
  })

export const ruleConfigurationIdParams = z.object({
  id: z.uuid(),
})

export const ruleConfigurationListQuery = z.object({
  includeHistorical: z.enum(['true', 'false']).default('false'),
})

export type RuleConfiguration = z.infer<typeof ruleConfigurationSchema>
export type CreateRuleConfigurationBody = z.infer<typeof createRuleConfigurationBody>
export type UpdateRuleConfigurationBody = z.infer<typeof updateRuleConfigurationBody>
export type RuleConfigurationIdParams = z.infer<typeof ruleConfigurationIdParams>
export type RuleConfigurationListQuery = z.infer<typeof ruleConfigurationListQuery>
