import { env } from '../config/env.js'
import { DevicePlatform, UserRole } from '../generated/prisma/enums.js'
import { sendApnsNotifications, type ApnsConfig } from '../lib/apns.js'
import { prisma } from '../lib/prisma.js'

const APNS_ORIGINS = {
  sandbox: 'https://api.sandbox.push.apple.com',
  production: 'https://api.push.apple.com',
}

const UNREGISTERED_STATUS = 410

export const RESULTS_PUBLISHED_NOTIFICATION = {
  aps: {
    alert: {
      title: 'Résultats disponibles',
      body: "Ton affectation est publiée. Ouvre l'application pour la consulter.",
    },
    sound: 'default',
  },
  type: 'ASSIGNMENT_PUBLISHED',
}

function apnsConfig(): ApnsConfig | null {
  const { APNS_KEY_ID, APNS_TEAM_ID, APNS_BUNDLE_ID, APNS_PRIVATE_KEY } = env
  if (!APNS_KEY_ID || !APNS_TEAM_ID || !APNS_BUNDLE_ID || !APNS_PRIVATE_KEY) {
    return null
  }
  return {
    origin: APNS_ORIGINS[env.APNS_ENVIRONMENT],
    keyId: APNS_KEY_ID,
    teamId: APNS_TEAM_ID,
    bundleId: APNS_BUNDLE_ID,
    privateKey: APNS_PRIVATE_KEY.includes('PRIVATE KEY')
      ? APNS_PRIVATE_KEY.replaceAll('\\n', '\n')
      : Buffer.from(APNS_PRIVATE_KEY, 'base64').toString('utf8'),
  }
}

export async function notifyResultsPublished(
  config = apnsConfig(),
  send: typeof sendApnsNotifications = sendApnsNotifications
) {
  if (!config) {
    return { enabled: false, sent: 0, failed: 0, removed: 0 }
  }

  const pushTokens = await prisma.pushToken.findMany({
    where: { platform: DevicePlatform.IOS, user: { role: UserRole.STUDENT } },
    select: { token: true },
  })
  const results = await send(
    config,
    pushTokens.map(({ token }) => token),
    RESULTS_PUBLISHED_NOTIFICATION
  )

  const unregisteredTokens = results
    .filter(({ status }) => status === UNREGISTERED_STATUS)
    .map(({ deviceToken }) => deviceToken)
  if (unregisteredTokens.length > 0) {
    await prisma.pushToken.deleteMany({ where: { token: { in: unregisteredTokens } } })
  }

  const sent = results.filter(({ status }) => status === 200).length
  return { enabled: true, sent, failed: results.length - sent, removed: unregisteredTokens.length }
}
