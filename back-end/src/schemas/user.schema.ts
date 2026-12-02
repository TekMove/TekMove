import { z } from 'zod'
import { criterionValueSchema, upsertCriterionValueBody } from './criterion-value.schema.js'
import { createWishBody } from './wish.schema.js'

export const userRoleEnum = z.enum(['STUDENT', 'ADMIN'])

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
  criterionValues: z.array(criterionValueSchema).optional(),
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
  criterionValues: z.array(upsertCriterionValueBody).max(100).optional(),
  wishes: z.array(createWishBody).max(5).optional(),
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

export const createUserBody = z
  .object({
    email: z.email().toLowerCase(),
    password: passwordSchema,
    name: z.string().min(1).max(100),
    role: userRoleEnum.optional().default('STUDENT'),
    studentProfile: createStudentProfileBody.optional(),
  })
  .meta({
    example: {
      email: 'camille.martin@eccsys.com',
      password: 'un-mot-de-passe-long',
      name: 'Camille Martin',
      role: 'STUDENT',
      studentProfile: {
        criterionValues: [{ criterionId: '0b6f7d2a-8c1e-4f3b-9a5d-2e4c6a8b0d1f', value: 3.4 }],
      },
    },
  })

export const updateUserBody = z
  .object({
    email: z.email().toLowerCase().optional(),
    password: passwordSchema.optional(),
    name: z.string().min(1).max(100).optional(),
    role: userRoleEnum.optional(),
    studentProfile: updateStudentProfileBody.optional(),
  })
  .meta({ example: { name: 'Camille Martin', password: 'un-nouveau-mot-de-passe' } })

export type User = z.infer<typeof userSchema>
export type StudentProfile = z.infer<typeof studentProfileSchema>
export type UserIdParams = z.infer<typeof userIdParams>
export type CreateUserBody = z.infer<typeof createUserBody>
export type UpdateUserBody = z.infer<typeof updateUserBody>
export type CreateStudentProfileBody = z.infer<typeof createStudentProfileBody>
export type UpdateStudentProfileBody = z.infer<typeof updateStudentProfileBody>
