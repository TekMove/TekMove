import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as criterionController from '../controllers/criteria.controller.js'
import { protectRoutes } from '../middlewares/auth.middleware.js'
import { errorResponses, noContentResponse } from '../schemas/common.schema.js'
import {
  createCriterionDefinitionBody,
  criterionDefinitionSchema,
  criterionIdParams,
  updateCriterionDefinitionBody,
} from '../schemas/criteria.schema.js'
import {
  replaceCriterionValuesBody,
  studentCriterionValueSchema,
} from '../schemas/criterion-value.schema.js'

export async function criterionRoutes(app: FastifyInstance) {
  protectRoutes(app, 'ADMIN')

  const router = app.withTypeProvider<ZodTypeProvider>()

  router.get(
    '/',
    {
      schema: {
        tags: ['criteria'],
        summary: 'Liste les critères (natifs et ajoutés par l’administration)',
        response: { 200: z.array(criterionDefinitionSchema) },
      },
    },
    criterionController.list
  )

  router.get(
    '/:id',
    {
      schema: {
        tags: ['criteria'],
        summary: 'Détail d’un critère',
        params: criterionIdParams,
        response: { 200: criterionDefinitionSchema, ...errorResponses(400, 404) },
      },
    },
    criterionController.getById
  )

  router.post(
    '/',
    {
      schema: {
        tags: ['criteria'],
        summary: 'Ajoute un critère sans modifier le code (409 si le nom existe déjà)',
        body: createCriterionDefinitionBody,
        response: { 201: criterionDefinitionSchema, ...errorResponses(400, 409) },
      },
    },
    criterionController.create
  )

  router.patch(
    '/:id',
    {
      schema: {
        tags: ['criteria'],
        summary: 'Modifie un critère (nom, bornes, activation)',
        params: criterionIdParams,
        body: updateCriterionDefinitionBody,
        response: { 200: criterionDefinitionSchema, ...errorResponses(400, 404, 409) },
      },
    },
    criterionController.update
  )

  router.delete(
    '/:id',
    {
      schema: {
        tags: ['criteria'],
        summary: 'Supprime un critère (409 s’il est natif ou utilisé par une configuration)',
        params: criterionIdParams,
        response: { 204: noContentResponse, ...errorResponses(400, 404, 409) },
      },
    },
    criterionController.remove
  )

  router.get(
    '/:id/values',
    {
      schema: {
        tags: ['criteria', 'criteria-values'],
        summary: 'Valeurs de ce critère pour tous les étudiants qui en ont une',
        params: criterionIdParams,
        response: { 200: z.array(studentCriterionValueSchema), ...errorResponses(400, 404) },
      },
    },
    criterionController.listValues
  )

  router.put(
    '/:id/values',
    {
      schema: {
        tags: ['criteria', 'criteria-values'],
        summary: 'Saisit en masse la valeur de ce critère pour plusieurs étudiants',
        params: criterionIdParams,
        body: replaceCriterionValuesBody,
        response: { 200: z.object({ count: z.number().int() }), ...errorResponses(400, 404) },
      },
    },
    criterionController.upsertValues
  )
}
