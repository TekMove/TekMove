import { z } from 'zod'

export const ruleCriterionWeightSchema = z.object({
  criterionId: z.uuid(),
  weight: z.number().min(0).default(1.0),
  minThreshold: z.number().nullable().optional(),
  maxThreshold: z.number().nullable().optional(),
  isPenalty: z.boolean().default(false),
})

export const ruleConfigurationSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  version: z.string(),
  criterionWeights: z.array(ruleCriterionWeightSchema).default([]),
  isHistorical: z.boolean().default(false),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
})

export const createRuleCriterionWeightBody = z.object({
  criterionId: z.uuid(),
  weight: z.number().min(0).optional().default(1.0),
  minThreshold: z.number().optional().nullable(),
  maxThreshold: z.number().optional().nullable(),
  isPenalty: z.boolean().optional().default(false),
})

export const createRuleConfigurationBody = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  version: z.string().min(1),
  criterionWeights: z
    .array(createRuleCriterionWeightBody)
    .min(1, 'At least one criterion weight is required'),
})

export const ruleConfigurationIdParams = z.object({
  id: z.uuid(),
})

export const updateRuleConfigurationBody = createRuleConfigurationBody.partial()

export type RuleCriterionWeight = z.infer<typeof ruleCriterionWeightSchema>
export type RuleConfiguration = z.infer<typeof ruleConfigurationSchema>
export type CreateRuleCriterionWeightBody = z.infer<typeof createRuleCriterionWeightBody>
export type CreateRuleConfigurationBody = z.infer<typeof createRuleConfigurationBody>
export type UpdateRuleConfigurationBody = z.infer<typeof updateRuleConfigurationBody>
