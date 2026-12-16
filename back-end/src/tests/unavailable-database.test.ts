import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import type { FastifyInstance } from 'fastify'
import { client } from './helpers.js'

// Nothing listens on this port: these tests run without any database.
const UNREACHABLE_HOST = '127.0.0.1:1'

describe('API without its database', () => {
  let app: FastifyInstance

  before(async () => {
    Object.assign(process.env, {
      NODE_ENV: 'test',
      DATABASE_URL: `postgresql://nobody:hidden@${UNREACHABLE_HOST}/unreachable`,
      TRUST_PROXY: '2',
    })
    const { buildApp } = await import('../app.js')
    app = await buildApp({ logger: false })
  })

  after(async () => {
    await app?.close()
  })

  it('reports that the database is down', async () => {
    assert.deepEqual(await client(app).get('/api/health'), {
      status: 503,
      body: { status: 'degraded', db: 'down' },
    })
  })

  it('never reveals the cause of an internal error', async () => {
    assert.deepEqual(await client(app).get('/api/universities'), {
      status: 500,
      body: { statusCode: 500, message: 'Internal Server Error' },
    })
  })

  it('accepts a number of trusted proxies', async () => {
    const { env } = await import('../config/env.js')
    assert.equal(env.TRUST_PROXY, 2)
  })

  it('documents the session cookie and the errors of the protected routes', async () => {
    const { status, body } = await client(app).get('/docs/json')
    const { security, responses } = body.paths['/api/users'].get

    assert.equal(status, 200)
    assert.deepEqual(security, [{ sessionCookie: [] }])
    assert.ok(responses['401'] && responses['403'])
    assert.equal(body.paths['/api/universities'].get.security, undefined)
  })

  it('serves the documentation page with a policy that also works over HTTP', async () => {
    const response = await app.inject({ method: 'GET', url: '/docs/' })
    const policy = String(response.headers['content-security-policy'])

    assert.equal(response.statusCode, 200)
    assert.match(policy, /style-src 'self' https: 'unsafe-inline'/)
    assert.ok(!policy.includes('upgrade-insecure-requests'))
  })
})
