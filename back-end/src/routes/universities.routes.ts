import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as universityController from '../controllers/university.controller.js'
import { authenticate, requireRole, SESSION_SECURITY } from '../middlewares/auth.middleware.js'
import { errorResponses, noContentResponse } from '../schemas/common.schema.js'
import {
  createUniversityBody,
  deletionImpactSchema,
  universityIdParams,
  universityQuerySchema,
  universitySchema,
  updateUniversityBody,
} from '../schemas/university.schema.js'

export async function universitiesRoutes(app: FastifyInstance) {
  const router = app.withTypeProvider<ZodTypeProvider>()
  const adminOnly = [authenticate, requireRole('ADMIN')]

  router.get(
    '/',
    {
      schema: {
        tags: ['universities'],
        summary: 'Catalogue des destinations, filtrable (continent, pays, langue, anglais, coût)',
        description:
          '`maxEnglishTier` garde les destinations dont l’exigence d’anglais ne dépasse pas le palier donné : 1 = IELTS 5,5 / TOEIC 700, 2 = 6,0 / 750, 3 = 6,5 / 800, 4 = 7,0 / 850, 5 = 7,5 / 900.',
        querystring: universityQuerySchema,
        response: { 200: z.array(universitySchema), ...errorResponses(400) },
      },
    },
    universityController.list
  )

  router.get(
    '/:id',
    {
      schema: {
        tags: ['universities'],
        summary: 'Fiche d’une destination, avec ses photos et ses sources',
        params: universityIdParams,
        response: { 200: universitySchema, ...errorResponses(400, 404) },
      },
    },
    universityController.getById
  )

  router.post(
    '/',
    {
      onRequest: adminOnly,
      schema: {
        tags: ['universities'],
        summary: 'Ajoute une destination',
        description:
          'Champs essentiels obligatoires ; frais, coûts de la vie, photos, modules et sources facultatifs. `totalMonthlyCost` est calculé quand les trois coûts sont renseignés. Photos : sous licence libre, jamais prises sur un moteur de recherche ou le site d’une université (règle non vérifiée par l’API), avec des liens `https` toujours sourcés (`url` de l’image, `credit` vers la page où elle est présentée, auteur, licence et texte alternatif obligatoires) ; pour Wikimedia Commons, `url` en `Special:FilePath` et `credit` vers la page `File:` du même fichier. La première est le campus, la seconde la ville. 400 si la période finit avant de commencer ou si le score d’anglais sort de l’échelle du test (IELTS 0 à 9 par 0,5, TOEIC 10 à 990 par 5) ; 409 si une destination porte déjà le même nom ou un nom qui donne la même adresse de page.',
        security: SESSION_SECURITY,
        body: createUniversityBody,
        response: { 201: universitySchema, ...errorResponses(400, 401, 403, 409) },
      },
    },
    universityController.create
  )

  router.patch(
    '/:id',
    {
      onRequest: adminOnly,
      schema: {
        tags: ['universities'],
        summary: 'Modifie une destination (seuls les champs envoyés changent)',
        description:
          '`null` vide un champ facultatif (score d’anglais, frais, coûts). `photos`, `modules` et `sources`, quand ils sont envoyés, remplacent la liste entière. Mêmes règles que la création, vérifiées sur la fiche telle qu’elle sera enregistrée.',
        security: SESSION_SECURITY,
        params: universityIdParams,
        body: updateUniversityBody,
        response: { 200: universitySchema, ...errorResponses(400, 401, 403, 404, 409) },
      },
    },
    universityController.update
  )

  router.delete(
    '/:id',
    {
      onRequest: adminOnly,
      schema: {
        tags: ['universities'],
        summary: 'Supprime une destination, avec les simulations non publiées qui l’utilisent',
        description:
          'Supprime aussi les simulations non publiées qui l’utilisent et les vœux qui la citent : les vœux suivants de chaque étudiant remontent d’un rang. 409 tant que la simulation publiée l’utilise. Voir `GET /:id/deletion-impact` pour l’annoncer avant de confirmer.',
        security: SESSION_SECURITY,
        params: universityIdParams,
        response: { 204: noContentResponse, ...errorResponses(400, 401, 403, 404, 409) },
      },
    },
    universityController.remove
  )

  router.get(
    '/:id/deletion-impact',
    {
      onRequest: adminOnly,
      schema: {
        tags: ['universities'],
        summary: 'Ce que la suppression d’une destination emporterait',
        description:
          '`publishedRun` : simulation publiée qui l’utilise (suppression refusée tant qu’elle est publiée). `simulations` : simulations non publiées supprimées avec elle. `students` : étudiants qui perdent ce vœu.',
        security: SESSION_SECURITY,
        params: universityIdParams,
        response: { 200: deletionImpactSchema, ...errorResponses(400, 401, 403, 404) },
      },
    },
    universityController.deletionImpact
  )
}
