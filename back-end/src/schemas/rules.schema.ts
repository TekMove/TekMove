import { z } from 'zod'

export const ruleConfigurationSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  version: z.string(),
  gpaWeight: z.number().default(10.0),
  englishWeight: z.number().default(8.0),
  associativeWeight: z.number().default(7.0),
  minGpaThreshold: z.number().default(3.0),
  minEnglishLevel: z.number().default(450.0),
  hasBonusCriteria: z.boolean().default(false),
  bonusWeight: z.number().default(0.0),
  isHistorical: z.boolean().default(false),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
})

export const createRuleConfigurationBody = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  version: z.string().min(1),
  gpaWeight: z.number().min(0).optional(),
  englishWeight: z.number().min(0).optional(),
  associativeWeight: z.number().min(0).optional(),
  minGpaThreshold: z.number().min(0).max(4).optional(),
  minEnglishLevel: z.number().min(0).max(990).optional(),
  hasBonusCriteria: z.boolean().optional(),
  bonusWeight: z.number().min(0).optional(),
})

export const updateRuleConfigurationBody = createRuleConfigurationBody.partial()

export type RuleConfiguration = z.infer<typeof ruleConfigurationSchema>
export type CreateRuleConfigurationBody = z.infer<typeof createRuleConfigurationBody>
export type UpdateRuleConfigurationBody = z.infer<typeof updateRuleConfigurationBody>
