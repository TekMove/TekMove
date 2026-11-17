import { z } from 'zod'
import { criterionDefinitionSchema } from './criteria.schema.js'
import { SCENARIO_NAMES } from '../utils/students-generator.js'

export const criterionValueInput = z.union([z.number(), z.boolean()])

export const storedCriterionValue = z.union([z.number(), z.boolean(), z.string()])

export const criterionValueSchema = z.object({
  id: z.uuid(),
  criterionId: z.uuid(),
  studentId: z.uuid(),
  value: storedCriterionValue,
  criterion: criterionDefinitionSchema.optional(),
})

export const upsertCriterionValueBody = z
  .object({
    criterionId: z.uuid(),
    value: criterionValueInput,
  })
  .meta({ example: { criterionId: '0b6f7d2a-8c1e-4f3b-9a5d-2e4c6a8b0d1f', value: 3.4 } })

export const batchUpsertCriterionValuesBody = z
  .array(upsertCriterionValueBody)
  .min(1)
  .max(100)
  .meta({
    example: [
      { criterionId: '0b6f7d2a-8c1e-4f3b-9a5d-2e4c6a8b0d1f', value: 3.4 },
      { criterionId: '7c2e4a6b-9d1f-4b3a-8e5c-1f3a5c7e9b2d', value: true },
    ],
  })

export const studentCriterionValueSchema = z.object({
  studentId: z.uuid(),
  value: storedCriterionValue,
})

export const replaceCriterionValuesBody = z
  .object({
    values: z
      .array(z.object({ studentId: z.uuid(), value: criterionValueInput }))
      .min(1)
      .max(5000),
  })
  .meta({
    example: {
      values: [
        { studentId: '5e1c9f47-3a2b-4d6c-8e0f-7b9a1c3d5e2f', value: 2 },
        { studentId: '9d3a5b7c-1e2f-4a6b-8c0d-4f6e8a0b2c1d', value: 0 },
      ],
    },
  })

export const studentIdParams = z.object({
  studentId: z.uuid(),
})

export const criterionValueParams = z.object({
  studentId: z.uuid(),
  criterionId: z.uuid(),
})

export const studentGeneratorParams = z.object({
  count: z.number().min(1).max(10000).default(1000),
  seed: z.number().min(0).default(42),
  scenario: z.enum(SCENARIO_NAMES).default('BASELINE'),
})

export type CriterionValueInput = z.infer<typeof criterionValueInput>
export type UpsertCriterionValueBody = z.infer<typeof upsertCriterionValueBody>
export type BatchUpsertCriterionValuesBody = z.infer<typeof batchUpsertCriterionValuesBody>
export type ReplaceCriterionValuesBody = z.infer<typeof replaceCriterionValuesBody>
export type StudentIdParams = z.infer<typeof studentIdParams>
export type CriterionValueParams = z.infer<typeof criterionValueParams>
