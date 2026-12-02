import 'dotenv/config'
import { z } from 'zod'
import { SCENARIO_NAMES } from '../utils/students-generator.js'

const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value)

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(emptyToUndefined, schema.optional())

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  TRUST_PROXY: z.preprocess(
    emptyToUndefined,
    z.union([z.enum(['true', 'false']), z.coerce.number().int().min(0).max(10)]).default('false')
  ),
  LOGIN_RATE_LIMIT_MAX: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(10)),

  ADMIN_EMAIL: optional(z.email().toLowerCase()),
  ADMIN_PASSWORD: optional(z.string().min(12).max(128)),

  SEED: z.preprocess(emptyToUndefined, z.coerce.number().int().min(0).default(42)),
  STUDENT_COUNT: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(5000).default(1000)
  ),
  SCENARIO: z.preprocess(emptyToUndefined, z.enum(SCENARIO_NAMES).default('BASELINE')),
  STUDENT_PASSWORD_SECRET: optional(z.string().min(16).max(256)),

  APNS_KEY_ID: optional(z.string().min(1)),
  APNS_TEAM_ID: optional(z.string().min(1)),
  APNS_BUNDLE_ID: optional(z.string().min(1)),
  APNS_PRIVATE_KEY: optional(z.string().min(1)),
  APNS_ENVIRONMENT: z.preprocess(
    emptyToUndefined,
    z.enum(['sandbox', 'production']).default('sandbox')
  ),
})

const parsed = envSchema.parse(process.env)

const trustedProxyHops = { true: 1, false: 0 }

export const env = {
  ...parsed,
  TRUST_PROXY:
    typeof parsed.TRUST_PROXY === 'number'
      ? parsed.TRUST_PROXY
      : trustedProxyHops[parsed.TRUST_PROXY],
}
