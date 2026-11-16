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
import dataset from '../universities.json' with { type: 'json' }
import { Continent, EnglishScoreType } from './generated/prisma/enums.js'
import { generateStudents } from './utils/students-generator.js'
import { createAdminFromEnv, ensureDefaultRuleConfiguration } from './utils/demo-data.js'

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
  await seedDB()
  await app.listen({ host: env.HOST, port: env.PORT })
} catch (error) {
  app.log.error(error)
  process.exit(1)
}

async function seedDB() {
  console.log('Populating databse...')

  const rngSeed = Number(process.env.SEED) || 42
  const studentCount = Number(process.env.STUDENT_COUNT) || 1000

  await prisma.algorithmRun.deleteMany()
  await prisma.photo.deleteMany()
  await prisma.university.deleteMany()
  await prisma.user.deleteMany()
  await prisma.studentProfile.deleteMany()
  await prisma.wish.deleteMany()

  console.log(`Loading universities dataset...`)
  for (const uniData of dataset.universities) {
    const { photos, periodStart, periodEnd, continent, requiredEnglishLevelType, name, ...rest } =
      uniData
    console.log(`Loaded university ${name} from JSON`)
    await prisma.university.create({
      data: {
        ...rest,
        name: name,
        continent: continent as Continent,
        requiredEnglishLevelType: requiredEnglishLevelType as EnglishScoreType,
        periodStart: new Date(periodStart),
        periodEnd: new Date(periodEnd),
        photos: photos && photos.length > 0 ? { create: photos } : undefined,
      },
    })
  }

  await generateStudents(rngSeed, studentCount, 1, 1, 1, undefined)
  await ensureDefaultRuleConfiguration()
  await createAdminFromEnv()
}
