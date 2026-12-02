import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as userController from '../controllers/user.controller.js'
import { protectRoutes } from '../middlewares/auth.middleware.js'
import { errorResponses, noContentResponse } from '../schemas/common.schema.js'
import {
  createUserBody,
  studentProfileSchema,
  updateUserBody,
  userIdParams,
  userSchema,
} from '../schemas/user.schema.js'

export async function userRoutes(app: FastifyInstance) {
  protectRoutes(app, 'ADMIN')

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/',
    {
      schema: {
        tags: ['users'],
        summary: 'Liste les comptes (étudiants et administrateurs)',
        response: { 200: z.array(userSchema) },
      },
    },
    userController.list
  )

  router.get(
    '/:id',
    {
      schema: {
        tags: ['users'],
        summary: 'Détail d’un compte',
        params: userIdParams,
        response: { 200: userSchema, ...errorResponses(400, 404) },
      },
    },
    userController.getById
  )

  router.get(
    '/:id/student',
    {
      schema: {
        tags: ['users'],
        summary: 'Profil étudiant rattaché à un compte',
        params: userIdParams,
        response: { 200: studentProfileSchema, ...errorResponses(400, 404) },
      },
    },
    userController.getStudentProfile
  )

  router.post(
    '/',
    {
      schema: {
        tags: ['users'],
        summary: 'Crée un compte ; un compte STUDENT reçoit toujours un profil étudiant',
        body: createUserBody,
        response: { 201: userSchema, ...errorResponses(400, 409) },
      },
    },
    userController.create
  )

  router.patch(
    '/:id',
    {
      schema: {
        tags: ['users'],
        summary: 'Modifie un compte (changer le mot de passe ferme ses sessions)',
        params: userIdParams,
        body: updateUserBody,
        response: { 200: userSchema, ...errorResponses(400, 404, 409) },
      },
    },
    userController.update
  )

  router.delete(
    '/:id',
    {
      schema: {
        tags: ['users'],
        summary: 'Supprime un compte et ses données (409 pour le dernier administrateur)',
        params: userIdParams,
        response: { 204: noContentResponse, ...errorResponses(400, 404, 409) },
      },
    },
    userController.remove
  )
}
