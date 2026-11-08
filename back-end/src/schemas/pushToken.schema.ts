import { z } from 'zod'
import { DevicePlatform } from '../generated/prisma/enums.js'

export const devicePlatformEnum = z.enum([DevicePlatform.IOS, DevicePlatform.ANDROID])

export const pushTokenSchema = z.object({
  id: z.uuid(),
  token: z.string(),
  platform: devicePlatformEnum,
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const registerPushTokenBody = z.object({
  token: z.string().trim().min(1).max(512),
  platform: devicePlatformEnum,
})

export const pushTokenIdParams = z.object({
  id: z.uuid(),
})

export type PushToken = z.infer<typeof pushTokenSchema>
export type RegisterPushTokenBody = z.infer<typeof registerPushTokenBody>
export type PushTokenIdParams = z.infer<typeof pushTokenIdParams>
