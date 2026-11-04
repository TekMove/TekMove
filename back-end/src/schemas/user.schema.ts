import { z } from 'zod'
import * as Common from './common.schema.js'
import { createWishBody } from './wish.schema.js'

export const userRoleEnum = z.enum(['STUDENT', 'ADMIN'])

export const studentProfileSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  gpa: z.number().min(0).max(4),
  englishScoreType: Common.englishScoreTypeEnum,
  englishScoreValue: z.number().min(0).max(990),
  associativeSkill: z.number().int().min(0).max(100),
})

export const createStudentProfileBody = z.object({
  gpa: z.number().min(0).max(4),
  englishScoreType: Common.englishScoreTypeEnum,
  englishScoreValue: z.number().min(0).max(990),
  associativeSkill: z.number().int().min(0).max(100),
  wishes: z.array(createWishBody).optional(),
})

export const updateStudentProfileBody = createStudentProfileBody.partial()

export const userSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  role: userRoleEnum,
  student: studentProfileSchema.nullable().optional(),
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
