import { z } from 'zod'

export const criterionValuePrimitive = z.union([z.number(), z.boolean(), z.string()])

export const criterionDefinitionRefSchema = z.object({
  id: z.uuid(),
  enabled: z.boolean(),
  name: z.string(),
  description: z.string(),
  dataType: z.enum(['BOOLEAN', 'INTEGER', 'FLOAT']),
  minValue: z.number().nullable().optional(),
  maxValue: z.number().nullable().optional(),
})

export const criterionValueSchema = z.object({
  id: z.uuid(),
  criterionId: z.uuid(),
  studentId: z.uuid(),
  value: criterionValuePrimitive,
  criterion: criterionDefinitionRefSchema.optional(),
})

export const upsertCriterionValueBody = z.object({
  criterionId: z.uuid(),
  value: criterionValuePrimitive,
})

export const studentIdParams = z.object({
  studentId: z.uuid(),
})

export const criterionValueParams = z.object({
  studentId: z.uuid(),
  criterionId: z.uuid(),
})

export type CriterionValue = z.infer<typeof criterionValueSchema>
export type UpsertCriterionValueBody = z.infer<typeof upsertCriterionValueBody>
