import { buildApp } from './app.js'
import { env } from './config/env.js'
import { ensureAdminFromEnv, seedIfEmpty } from './services/demoData.service.js'

const app = await buildApp()

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    app.log.info(`${signal} reçu, arrêt du serveur`)
    await app.close()
    process.exit(0)
  })
}

try {
  const seeded = await seedIfEmpty()
  if (seeded) {
    app.log.info({ seeded }, 'empty database: demo data loaded')
  } else if (await ensureAdminFromEnv()) {
    app.log.info(`admin account ${env.ADMIN_EMAIL} created`)
  }
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    app.log.warn('ADMIN_EMAIL or ADMIN_PASSWORD is not set: no admin account is created')
  }
  await app.listen({ host: env.HOST, port: env.PORT })
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
