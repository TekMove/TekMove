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

export const registerPushTokenBody = z
  .object({
    token: z.string().trim().min(1).max(512),
    platform: devicePlatformEnum,
  })
  .meta({
    example: {
      token: '740f4707bebcf74f9b7c25d48e3358945f6aa01da5ddb387462c7eaf61bb78ad',
      platform: 'IOS',
    },
  })

export const pushTokenIdParams = z.object({
  id: z.uuid(),
})

export type PushToken = z.infer<typeof pushTokenSchema>
export type RegisterPushTokenBody = z.infer<typeof registerPushTokenBody>
export type PushTokenIdParams = z.infer<typeof pushTokenIdParams>
