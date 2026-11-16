import assert from 'node:assert/strict'
import { generateKeyPairSync, verify } from 'node:crypto'
import { createServer, type Http2Server } from 'node:http2'
import { createServer as createTcpServer, type AddressInfo } from 'node:net'
import { after, before, describe, it } from 'node:test'
import { createProviderToken, sendApnsNotifications, type ApnsConfig } from './apns.js'

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })

const credentials = {
  keyId: 'KEY1234567',
  teamId: 'TEAM123456',
  bundleId: 'com.eccsys.mobility',
  privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
}

type ReceivedRequest = {
  path: string
  topic: string
  pushType: string
  authorization: string
  body: string
}

describe('APNs client', () => {
  let server: Http2Server
  let config: ApnsConfig
  const received: ReceivedRequest[] = []

  before(async () => {
    server = createServer()
    server.on('stream', (stream, headers) => {
      let body = ''
      stream.setEncoding('utf8')
      stream.on('data', (chunk: string) => {
        body += chunk
      })
      stream.on('end', () => {
        const path = String(headers[':path'])
        received.push({
          path,
          topic: String(headers['apns-topic']),
          pushType: String(headers['apns-push-type']),
          authorization: String(headers.authorization),
          body,
        })
        if (path.endsWith('/expired')) {
          stream.respond({ ':status': 410, 'content-type': 'application/json' })
          stream.end(JSON.stringify({ reason: 'Unregistered' }))
        } else {
          stream.respond({ ':status': 200 })
          stream.end()
        }
      })
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address() as AddressInfo
    config = { ...credentials, origin: `http://127.0.0.1:${port}` }
  })

  after(() => {
    server.close()
  })

  it('signs a provider token that Apple can verify with the public key', () => {
    const token = createProviderToken(credentials, 1_800_000_000)
    const [header, claims, signature] = token.split('.')

    assert.deepEqual(JSON.parse(Buffer.from(header, 'base64url').toString()), {
      alg: 'ES256',
      kid: credentials.keyId,
    })
    assert.deepEqual(JSON.parse(Buffer.from(claims, 'base64url').toString()), {
      iss: credentials.teamId,
      iat: 1_800_000_000,
    })
    assert.ok(
      verify(
        'sha256',
        Buffer.from(`${header}.${claims}`),
        { key: publicKey, dsaEncoding: 'ieee-p1363' },
        Buffer.from(signature, 'base64url')
      )
    )
  })

  it('sends one request per device and reports each outcome', async () => {
    const payload = { aps: { alert: { title: 'Résultats', body: 'Publiés' } } }
    const results = await sendApnsNotifications(config, ['abc123', 'expired'], payload)

    assert.deepEqual(results, [
      { deviceToken: 'abc123', status: 200, reason: null },
      { deviceToken: 'expired', status: 410, reason: 'Unregistered' },
    ])
    assert.deepEqual(received.map(({ path }) => path).sort(), [
      '/3/device/abc123',
      '/3/device/expired',
    ])
    for (const request of received) {
      assert.equal(request.topic, credentials.bundleId)
      assert.equal(request.pushType, 'alert')
      assert.match(request.authorization, /^bearer [\w-]+\.[\w-]+\.[\w-]+$/)
      assert.deepEqual(JSON.parse(request.body), payload)
    }
  })

  it('reports a failure instead of throwing when the server is unreachable', async () => {
    const results = await sendApnsNotifications(
      { ...config, origin: 'http://127.0.0.1:1' },
      ['abc123'],
      {}
    )
    assert.equal(results.length, 1)
    assert.equal(results[0].status, 0)
    assert.notEqual(results[0].reason, null)
  })

  it('does not lose results when the connection fails with more devices than one batch', async () => {
    const deviceTokens = Array.from({ length: 150 }, (_, index) => `device-${index}`)
    const results = await sendApnsNotifications(
      { ...config, origin: 'http://127.0.0.1:1' },
      deviceTokens,
      {}
    )
    assert.deepEqual(
      results.map(({ deviceToken }) => deviceToken),
      deviceTokens
    )
    assert.ok(results.every(({ status, reason }) => status === 0 && reason !== null))
  })

  it('gives up on a server that accepts the connection but never answers', async () => {
    const silent = createTcpServer()
    await new Promise<void>((resolve) => silent.listen(0, '127.0.0.1', resolve))
    const { port } = silent.address() as AddressInfo

    const startedAt = Date.now()
    const results = await sendApnsNotifications(
      { ...config, origin: `https://127.0.0.1:${port}`, requestTimeoutMs: 200 },
      ['abc123', 'def456'],
      {}
    )
    silent.close()

    assert.ok(Date.now() - startedAt < 5000)
    assert.deepEqual(
      results.map(({ status, reason }) => ({ status, reason })),
      [
        { status: 0, reason: 'APNs request timed out' },
        { status: 0, reason: 'APNs request timed out' },
      ]
    )
  })

  it('opens no connection when there is no device', async () => {
    assert.deepEqual(
      await sendApnsNotifications({ ...config, origin: 'http://127.0.0.1:1' }, [], {}),
      []
    )
  })
})
