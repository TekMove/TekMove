import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { env } from '../config/env.js'
import * as authController from '../controllers/auth.controller.js'
import { authenticate, SESSION_SECURITY } from '../middlewares/auth.middleware.js'
import { errorResponses, errorSchema, noContentResponse } from '../schemas/common.schema.js'
import { loginBody } from '../schemas/auth.schema.js'
import { userSchema } from '../schemas/user.schema.js'

export async function authRoutes(app: FastifyInstance) {
  const router = app.withTypeProvider<ZodTypeProvider>()

  router.post(
    '/login',
    {
      config: { rateLimit: { max: env.LOGIN_RATE_LIMIT_MAX, timeWindow: '1 minute' } },
      schema: {
        tags: ['auth'],
        summary: 'Connexion : pose le cookie de session',
        description: `Limité à ${env.LOGIN_RATE_LIMIT_MAX} tentatives par minute et par adresse IP (429 au-delà).`,
        body: loginBody,
        response: {
          200: userSchema,
          401: errorSchema.describe('Email ou mot de passe incorrect'),
          ...errorResponses(400, 429),
        },
      },
    },
    authController.login
  )

  router.post(
    '/logout',
    {
      schema: {
        tags: ['auth'],
        summary: 'Déconnexion : révoque la session et efface le cookie',
        response: { 204: noContentResponse },
      },
    },
    authController.logout
  )

  router.get(
    '/me',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['auth'],
        summary: 'Utilisateur connecté',
        security: SESSION_SECURITY,
        response: { 200: userSchema, ...errorResponses(401) },
      },
    },
    authController.me
  )
}
