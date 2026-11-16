import cookie from '@fastify/cookie'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import Fastify from 'fastify'
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import { env } from './config/env.js'
import { SESSION_COOKIE } from './config/session.js'
import { prisma } from './lib/prisma.js'
import { routes } from './routes/index.js'
import { errorHandler } from './utils/error-handler.js'

export async function buildApp({ logger = true, trustedProxyHops = env.TRUST_PROXY } = {}) {
  const app = Fastify({
    logger,
    trustProxy: (_address: string, hop: number) => hop < trustedProxyHops,
  }).withTypeProvider<ZodTypeProvider>()

  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  app.setErrorHandler(errorHandler)

  await app.register(helmet, {
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  })
  await app.register(rateLimit, { global: false })
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'TekMove API',
        version: '0.1.0',
        description:
          'API de la plateforme de mobilité internationale. Les routes protégées utilisent le cookie de session posé par `POST /api/auth/login`.',
      },
      components: {
        securitySchemes: {
          sessionCookie: { type: 'apiKey', in: 'cookie', name: SESSION_COOKIE },
        },
      },
    },
    transform: (document) => {
      const { schema, url } = jsonSchemaTransform(document)
      return { schema, url: url.length > 1 ? url.replace(/\/$/, '') : url }
    },
  })
  await app.register(swaggerUi, {
    routePrefix: '/docs',
    staticCSP: true,
    transformStaticCSP: (header) =>
      header
        .replace('upgrade-insecure-requests;', '')
        .replace("style-src 'self' https:", "style-src 'self' https: 'unsafe-inline'"),
  })
  await app.register(cookie)

  await app.register(routes, { prefix: '/api' })

  app.addHook('onClose', async () => {
    await prisma.$disconnect()
  })

  return app
}
