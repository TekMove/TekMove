import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import Fastify from 'fastify'
import { Prisma } from '../generated/prisma/client.js'
import { errorHandler } from './error-handler.js'

describe('errorHandler', () => {
  const responseTo = async (error: Error) => {
    const app = Fastify()
    app.setErrorHandler(errorHandler)
    app.get('/', () => {
      throw error
    })
    const response = await app.inject('/')
    await app.close()
    return response.json()
  }
  const databaseError = (code: string) =>
    new Prisma.PrismaClientKnownRequestError('Invalid query on postgresql://db', {
      code,
      clientVersion: 'test',
    })

  it('turns the known database errors into client errors', async () => {
    const statuses = []
    for (const code of ['P2002', 'P2025', 'P2003']) {
      statuses.push((await responseTo(databaseError(code))).statusCode)
    }
    assert.deepEqual(statuses, [409, 404, 409])
  })

  it('hides the detail of any other database error', async () => {
    assert.deepEqual(await responseTo(databaseError('P2024')), {
      statusCode: 500,
      message: 'Internal Server Error',
    })
  })
})
