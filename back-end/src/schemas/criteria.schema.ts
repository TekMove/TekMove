import { z } from 'zod'

export const criterionValueTypeSchema = z.enum(['BOOLEAN', 'INTEGER', 'FLOAT'])

export const criterionDefinitionSchema = z.object({
  id: z.uuid(),
  enabled: z.boolean(),
  name: z.string().min(1),
  description: z.string(),
  dataType: criterionValueTypeSchema,
  minValue: z.number().nullable().optional(),
  maxValue: z.number().nullable().optional(),
})

const baseCriterionDefinitionBody = z.object({
  enabled: z.boolean().default(true),
  name: z.string().min(1).max(100),
  description: z.string(),
  dataType: criterionValueTypeSchema,
  minValue: z.number().optional().nullable(),
  maxValue: z.number().optional().nullable(),
})

export const updateCriterionDefinitionBody = baseCriterionDefinitionBody.partial().refine((data) => {
  if (data.minValue !== undefined && data.maxValue !== undefined && data.minValue !== null && data.maxValue !== null) {
    return data.minValue <= data.maxValue
  }
  return true
}, {
  message: "minValue cannot be greater than maxValue",
  path: ["minValue"],
})

export const createCriterionDefinitionBody = baseCriterionDefinitionBody.refine((data) => {
  if (data.dataType !== 'BOOLEAN' && data.minValue !== undefined && data.maxValue !== undefined) {
    if (data.minValue !== null && data.maxValue !== null) {
      return data.minValue <= data.maxValue
    }
  }
  return true
}, {
  message: "minValue cannot be greater than maxValue",
  path: ["minValue"],
})


export const criterionValueSchema = z.object({
  id: z.uuid(),
  criterionId: z.uuid(),
  studentId: z.uuid(),
  value: z.union([z.boolean(), z.number()]),
})

export const upsertCriterionValueBody = z.object({
  criterionId: z.uuid(),
  value: z.union([z.boolean(), z.number()]),
})

export const batchUpsertCriterionValuesBody = z.object({
  values: z.array(upsertCriterionValueBody),
})

export const criterionIdParams = z.object({
  id: z.uuid(),
})

export type CriterionValueType = z.infer<typeof criterionValueTypeSchema>
export type CriterionDefinition = z.infer<typeof criterionDefinitionSchema>
export type CreateCriterionDefinitionBody = z.infer<typeof createCriterionDefinitionBody>
export type UpdateCriterionDefinitionBody = z.infer<typeof updateCriterionDefinitionBody>
export type CriterionValue = z.infer<typeof criterionValueSchema>
export type UpsertCriterionValueBody = z.infer<typeof upsertCriterionValueBody>
export type BatchUpsertCriterionValuesBody = z.infer<typeof batchUpsertCriterionValuesBody>
