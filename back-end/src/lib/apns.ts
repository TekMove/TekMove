import { createPrivateKey, sign } from 'node:crypto'
import { connect, type ClientHttp2Stream } from 'node:http2'

export type ApnsConfig = {
  origin: string
  keyId: string
  teamId: string
  bundleId: string
  privateKey: string
  requestTimeoutMs?: number
}

export type ApnsResult = {
  deviceToken: string
  status: number
  reason: string | null
}

const CONCURRENT_REQUESTS = 100
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createProviderToken(
  { keyId, teamId, privateKey }: Pick<ApnsConfig, 'keyId' | 'teamId' | 'privateKey'>,
  issuedAt = Math.floor(Date.now() / 1000)
) {
  const unsigned = `${encode({ alg: 'ES256', kid: keyId })}.${encode({ iss: teamId, iat: issuedAt })}`
  const signature = sign('sha256', Buffer.from(unsigned), {
    key: createPrivateKey(privateKey),
    dsaEncoding: 'ieee-p1363',
  })
  return `${unsigned}.${signature.toString('base64url')}`
}

function reasonOf(body: string) {
  try {
    const { reason } = JSON.parse(body) as { reason?: unknown }
    return typeof reason === 'string' ? reason : null
  } catch {
    return null
  }
}

export async function sendApnsNotifications(
  config: ApnsConfig,
  deviceTokens: string[],
  payload: object
): Promise<ApnsResult[]> {
  if (deviceTokens.length === 0) {
    return []
  }

  const providerToken = createProviderToken(config)
  const body = JSON.stringify(payload)
  const timeoutMs = config.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS
  let connectionError: string | null = null

  const open = () => {
    const opened = connect(config.origin)
    opened.on('error', (error) => {
      connectionError = error.message
    })
    return opened
  }
  let session = open()

  const send = (deviceToken: string) =>
    new Promise<ApnsResult>((resolve) => {
      let status = 0
      let response = ''
      let failure: string | null = null
      const finish = () =>
        resolve({ deviceToken, status, reason: reasonOf(response) ?? failure ?? connectionError })

      let request: ClientHttp2Stream
      try {
        request = session.request({
          ':method': 'POST',
          ':path': `/3/device/${encodeURIComponent(deviceToken)}`,
          authorization: `bearer ${providerToken}`,
          'apns-topic': config.bundleId,
          'apns-push-type': 'alert',
          'apns-priority': '10',
          'content-type': 'application/json',
        })
      } catch (error) {
        failure = messageOf(error)
        finish()
        return
      }

      const timer = setTimeout(() => {
        failure = 'APNs request timed out'
        request.destroy()
      }, timeoutMs)

      request.setEncoding('utf8')
      request.on('response', (headers) => {
        status = Number(headers[':status'])
      })
      request.on('data', (chunk: string) => {
        response += chunk
      })
      request.on('error', (error) => {
        failure ??= error.message
      })
      request.on('close', () => {
        clearTimeout(timer)
        finish()
      })
      request.end(body)
    })

  try {
    const results: ApnsResult[] = []
    for (let offset = 0; offset < deviceTokens.length; offset += CONCURRENT_REQUESTS) {
      if (session.closed || session.destroyed) {
        session = open()
      }
      const batch = await Promise.all(
        deviceTokens.slice(offset, offset + CONCURRENT_REQUESTS).map(send)
      )
      results.push(...batch)

      if (batch.every(({ status }) => status === 0)) {
        const reason = batch[0].reason
        const remaining = deviceTokens.slice(offset + CONCURRENT_REQUESTS)
        results.push(...remaining.map((deviceToken) => ({ deviceToken, status: 0, reason })))
        break
      }
    }
    return results
  } finally {
    session.destroy()
  }
}
