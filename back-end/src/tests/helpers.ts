import { execFileSync } from 'node:child_process'
import type { FastifyInstance, InjectOptions } from 'fastify'

export const TEST_ADMIN = { email: 'admin@test.local', password: 'AdminPassword123' }
export const TEST_STUDENT_SECRET = 'test-secret-for-student-passwords'

const databaseUrl = process.env.TEST_DATABASE_URL

export const skipWithoutDatabase = databaseUrl
  ? false
  : 'TEST_DATABASE_URL is not set: API tests are skipped'

export async function startTestApp(studentCount = 40) {
  if (!databaseUrl) {
    throw new Error('TEST_DATABASE_URL is not set')
  }
  if (!new URL(databaseUrl).pathname.toLowerCase().includes('test')) {
    throw new Error('TEST_DATABASE_URL must target a database whose name contains "test"')
  }

  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: databaseUrl,
    ADMIN_EMAIL: TEST_ADMIN.email,
    ADMIN_PASSWORD: TEST_ADMIN.password,
    STUDENT_PASSWORD_SECRET: TEST_STUDENT_SECRET,
    TRUST_PROXY: 'false',
    LOGIN_RATE_LIMIT_MAX: '10',
    APNS_KEY_ID: '',
    APNS_TEAM_ID: '',
    APNS_BUNDLE_ID: '',
    APNS_PRIVATE_KEY: '',
  })
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { env: process.env, stdio: 'pipe' })

  const { buildApp } = await import('../app.js')
  const { seedDemoData } = await import('../services/demoData.service.js')
  await seedDemoData({ seed: 1, studentCount, scenario: 'BASELINE' })
  return buildApp({ logger: false })
}

export type Session = Record<string, string>

export async function login(app: FastifyInstance, email: string, password: string) {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email, password },
  })
  const cookie = response.cookies.find(({ name }) => name === 'session')
  return { response, session: (cookie ? { session: cookie.value } : {}) as Session }
}

export function client(app: FastifyInstance, session: Session = {}) {
  const send = async (method: InjectOptions['method'], url: string, payload?: object) => {
    const response = await app.inject({ method, url, payload, cookies: session })
    return { status: response.statusCode, body: response.body ? response.json() : null }
  }
  return {
    get: (url: string) => send('GET', url),
    post: (url: string, payload?: object) => send('POST', url, payload),
    put: (url: string, payload?: object) => send('PUT', url, payload),
    patch: (url: string, payload?: object) => send('PATCH', url, payload),
    delete: (url: string) => send('DELETE', url),
  }
}
