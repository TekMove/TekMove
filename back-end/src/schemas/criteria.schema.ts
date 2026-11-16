import { z } from 'zod'
import { CriterionValueType, NativeCriterion } from '../generated/prisma/enums.js'

export const criterionValueTypeSchema = z.enum([
  CriterionValueType.BOOLEAN,
  CriterionValueType.INTEGER,
  CriterionValueType.FLOAT,
])

export const nativeCriterionEnum = z.enum([
  NativeCriterion.GPA,
  NativeCriterion.IELTS,
  NativeCriterion.TOEIC,
])

export const criterionDefinitionSchema = z.object({
  id: z.uuid(),
  enabled: z.boolean(),
  name: z.string().min(1),
  nativeKey: nativeCriterionEnum.nullable(),
  description: z.string(),
  dataType: criterionValueTypeSchema,
  minValue: z.number().nullable(),
  maxValue: z.number().nullable(),
})

const criterionDefinitionFields = {
  enabled: z.boolean(),
  name: z.string().trim().min(1).max(100),
  description: z.string().max(500),
  dataType: criterionValueTypeSchema,
  minValue: z.number().nullable().optional(),
  maxValue: z.number().nullable().optional(),
}

type Bounds = { minValue?: number | null; maxValue?: number | null }

const boundsAreOrdered = ({ minValue, maxValue }: Bounds) =>
  minValue === null ||
  minValue === undefined ||
  maxValue === null ||
  maxValue === undefined ||
  minValue <= maxValue

const boundsIssue = {
  message: 'minValue cannot be greater than maxValue',
  path: ['minValue'],
}

export const createCriterionDefinitionBody = z
  .object({
    ...criterionDefinitionFields,
    enabled: criterionDefinitionFields.enabled.default(true),
  })
  .refine(boundsAreOrdered, boundsIssue)
  .meta({
    example: {
      name: 'Absences',
      description: "Nombre de demi-journées d'absence injustifiée",
      dataType: 'INTEGER',
      minValue: 0,
      maxValue: 40,
    },
  })

export const updateCriterionDefinitionBody = z
  .object(criterionDefinitionFields)
  .partial()
  .refine(boundsAreOrdered, boundsIssue)
  .meta({ example: { maxValue: 60, enabled: false } })

export const criterionIdParams = z.object({
  id: z.uuid(),
})

export type CriterionDefinition = z.infer<typeof criterionDefinitionSchema>
export type CreateCriterionDefinitionBody = z.infer<typeof createCriterionDefinitionBody>
export type UpdateCriterionDefinitionBody = z.infer<typeof updateCriterionDefinitionBody>
export type CriterionIdParams = z.infer<typeof criterionIdParams>
