import { z } from 'zod'
import * as Common from './common.schema.js'
import { createWishBody } from './wish.schema.js'

export const userRoleEnum = z.enum(['STUDENT', 'ADMIN'])

export const criterionValuePrimitive = z.union([z.number(), z.boolean(), z.string()])

export const studentCriterionValueSchema = z.object({
  criterionId: z.uuid(),
  value: criterionValuePrimitive,
})

export const criterionDefinitionRefSchema = z.object({
  id: z.uuid(),
  enabled: z.boolean(),
  name: z.string(),
  description: z.string(),
  dataType: z.enum(['BOOLEAN', 'INTEGER', 'FLOAT']),
  minValue: z.number().nullable().optional(),
  maxValue: z.number().nullable().optional(),
})

export const studentProfileSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  user: z
    .object({
      id: z.uuid(),
      email: z.email(),
      name: z.string(),
      role: userRoleEnum,
      createdAt: z.date(),
      updatedAt: z.date(),
    })
    .optional(),
  criterionValues: z
    .array(
      z.object({
        id: z.uuid(),
        criterionId: z.uuid(),
        studentId: z.uuid(),
        value: criterionValuePrimitive,
        criterion: criterionDefinitionRefSchema.optional(),
      })
    )
    .optional(),
  wishes: z
    .array(
      z.object({
        id: z.uuid(),
        studentProfileId: z.uuid(),
        universityId: z.uuid(),
        rank: z.number().int().min(1),
        createdAt: z.date(),
      })
    )
    .optional(),
})

export const createStudentProfileBody = z.object({
  criterionValues: z.array(studentCriterionValueSchema).optional(),
  wishes: z.array(createWishBody).optional(),
})

export const updateStudentProfileBody = createStudentProfileBody.partial()

export const leanStudentRefSchema = z.object({
  id: z.uuid(),
})

export const userSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  role: userRoleEnum,
  student: leanStudentRefSchema.nullable().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const userIdParams = z.object({
  id: z.uuid(),
})

export const passwordSchema = z.string().min(8).max(128)

export const createUserBody = z.object({
  email: z.email().toLowerCase(),
  password: passwordSchema,
  name: z.string().min(1).max(100),
  role: userRoleEnum.optional().default('STUDENT'),
  studentProfile: createStudentProfileBody.optional(),
})

export const updateUserBody = z.object({
  email: z.email().toLowerCase().optional(),
  password: passwordSchema.optional(),
  name: z.string().min(1).max(100).optional(),
  role: userRoleEnum.optional(),
  studentProfile: updateStudentProfileBody.optional(),
})

export type User = z.infer<typeof userSchema>
export type StudentProfile = z.infer<typeof studentProfileSchema>
export type UserIdParams = z.infer<typeof userIdParams>
export type CreateUserBody = z.infer<typeof createUserBody>
export type UpdateUserBody = z.infer<typeof updateUserBody>
export type CreateStudentProfileBody = z.infer<typeof createStudentProfileBody>
export type UpdateStudentProfileBody = z.infer<typeof updateStudentProfileBody>
