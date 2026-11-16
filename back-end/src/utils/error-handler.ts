import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify'
import { Prisma } from '../generated/prisma/client.js'
import { HttpError } from './http-error.js'

export function errorHandler(error: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  if (error instanceof HttpError) {
    return reply
      .code(error.statusCode)
      .send({ statusCode: error.statusCode, message: error.message })
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    // Violation de contrainte unique (ex : email déjà utilisé)
    if (error.code === 'P2002') {
      return reply.code(409).send({ statusCode: 409, message: 'Resource already exists' })
    }
    // Enregistrement introuvable (update / delete)
    if (error.code === 'P2025') {
      return reply.code(404).send({ statusCode: 404, message: 'Resource not found' })
    }
    if (error.code === 'P2003') {
      return reply.code(409).send({ statusCode: 409, message: 'Invalid or still used reference' })
    }
  }

  // Erreurs de validation Zod (400) et autres 4xx : gestion par défaut de Fastify
  if (error.statusCode && error.statusCode < 500) {
    return reply.send(error)
  }

  // 5xx : détail dans les logs uniquement, jamais dans la réponse (chemins, requêtes Prisma, hôte DB)
  request.log.error(error)
  return reply.code(500).send({ statusCode: 500, message: 'Internal Server Error' })
}
