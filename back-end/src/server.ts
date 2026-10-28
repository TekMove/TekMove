import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import { env } from './config/env.js'
import { prisma } from './lib/prisma.js'
import { routes } from './routes/index.js'
import { errorHandler } from './utils/error-handler.js'

const app = Fastify({ logger: true }).withTypeProvider<ZodTypeProvider>()

app.setValidatorCompiler(validatorCompiler)
app.setSerializerCompiler(serializerCompiler)
app.setErrorHandler(errorHandler)

await app.register(swagger, {
  openapi: {
    info: { title: 'TekMove API', version: '0.1.0' },
  },
  transform: jsonSchemaTransform,
})
await app.register(swaggerUi, { routePrefix: '/docs' })
await app.register(cookie)

await app.register(routes, { prefix: '/api' })

app.addHook('onClose', async () => {
  await prisma.$disconnect()
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    app.log.info(`${signal} reçu, arrêt du serveur`)
    await app.close()
    process.exit(0)
  })
}

try {
  await app.listen({ host: env.HOST, port: env.PORT })
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
