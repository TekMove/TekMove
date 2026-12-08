import { z } from 'zod'
import { MAX_ENGLISH_TIER } from '../utils/english-tiers.js'
import * as Common from './common.schema.js'

export const photoSchema = z.object({
  id: z.uuid(),
  universityId: z.uuid(),
  url: z.url(),
  alt: z.string().min(1),
  caption: z.string().nullable().optional(),
  license: z.string().nullable().optional(),
  author: z.string().nullable().optional(),
  credit: z.string().nullable().optional(),
})

export const moduleSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  code: z.string().min(1),
  description: z.string().min(1),
  ECTS: z.int().min(0).max(60),
  universityId: z.uuid(),
})

export const createPhotoBody = z.object({
  url: z.url(),
  alt: z.string().min(1),
  caption: z.string().min(1).optional(),
  license: z.string().min(1).optional(),
  author: z.string().min(1).optional(),
  credit: z.string().min(1).optional(),
})

export const createModuleBody = z.object({
  name: z.string().min(1),
  code: z.string().min(1),
  description: z.string().min(1),
  ECTS: z.int().min(0).max(60),
})

const MAX_FEES = 99_999_999
const MAX_MONTHLY_COST = 999_999

export const universitySourceSchema = z.object({
  fields: z.array(z.enum(['IDENTITY', 'COORDINATES', 'DESCRIPTION', 'COST_OF_LIVING'])).min(1),
  title: z.string().min(1),
  url: z.url(),
  accessedAt: z.string(),
})

export const universitySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  country: z.string(),
  city: z.string(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  continent: Common.continentEnum,
  description: z.string(),
  language: z.string(),
  placesAvailable: z.number().int().positive(),
  minGpa: z.number().min(0.0).max(4.0),
  requiredEnglishLevelType: Common.englishScoreTypeEnum,
  requiredEnglishLevelScore: z.number().min(0).max(990).nullable().optional(),
  durationMonths: z.number().int().positive(),
  periodStart: z.coerce.date(),
  periodEnd: z.coerce.date(),
  fees: z.number().min(0).nullable().optional(),

  costAccommodation: z.number().min(0).nullable().optional(),
  costFood: z.number().min(0).nullable().optional(),
  costTransport: z.number().min(0).nullable().optional(),
  totalMonthlyCost: z.number().min(0).nullable().optional(),

  photos: z.array(photoSchema).optional(),
  modules: z.array(moduleSchema).optional(),
  sources: z.array(universitySourceSchema).nullable().optional(),
})

export const universitySummarySchema = universitySchema.pick({
  id: true,
  name: true,
  city: true,
  country: true,
  continent: true,
  minGpa: true,
  requiredEnglishLevelType: true,
  requiredEnglishLevelScore: true,
})

export const universityIdParams = z.object({
  id: z.uuid(),
})

const periodDate = z.coerce.date().meta({ type: 'string', format: 'date-time' })

const universityFields = {
  name: z.string().min(1).max(255),
  country: z.string().min(1),
  city: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  continent: Common.continentEnum,
  description: z.string().min(1),
  language: z.string().min(1),
  placesAvailable: z.number().int().positive().max(100_000),
  minGpa: z.number().min(0).max(4),
  requiredEnglishLevelType: Common.englishScoreTypeEnum,
  requiredEnglishLevelScore: z.number().min(0).max(990).optional(),
  durationMonths: z.number().int().positive().max(120),
  periodStart: periodDate,
  periodEnd: periodDate,
  fees: z.number().min(0).max(MAX_FEES).optional(),

  costAccommodation: z.number().min(0).max(MAX_MONTHLY_COST).optional(),
  costFood: z.number().min(0).max(MAX_MONTHLY_COST).optional(),
  costTransport: z.number().min(0).max(MAX_MONTHLY_COST).optional(),
  totalMonthlyCost: z.number().min(0).max(MAX_MONTHLY_COST).optional(),

  photos: z.array(createPhotoBody).optional(),
  modules: z.array(createModuleBody).optional(),
  sources: z.array(universitySourceSchema).optional(),
}

export const createUniversityBody = z
  .object({
    ...universityFields,
    continent: universityFields.continent.default('EUROPE'),
  })
  .meta({
    example: {
      name: 'Tallinn University of Technology',
      country: 'Estonia',
      city: 'Tallinn',
      latitude: 59.3956,
      longitude: 24.6718,
      continent: 'EUROPE',
      description: 'Université technologique publique, semestre d’échange enseigné en anglais.',
      language: 'EN',
      placesAvailable: 6,
      minGpa: 3,
      requiredEnglishLevelType: 'IELTS',
      requiredEnglishLevelScore: 6,
      durationMonths: 5,
      periodStart: '2027-09-01T00:00:00.000Z',
      periodEnd: '2028-01-31T00:00:00.000Z',
      fees: 0,
      costAccommodation: 380,
      costFood: 260,
      costTransport: 30,
      totalMonthlyCost: 670,
      photos: [
        {
          url: 'https://upload.wikimedia.org/wikipedia/commons/3/38/Tallinn_University_of_Technology.png',
          alt: 'Bâtiment principal de Tallinn University of Technology',
          caption: 'Campus principal de TalTech à Tallinn',
          license: 'CC BY-SA 3.0',
          author: 'Murileer',
          credit: 'https://commons.wikimedia.org/wiki/File:Tallinn_University_of_Technology.png',
        },
      ],
      modules: [
        {
          name: 'Real-Time Software Engineering',
          code: 'ITI8520',
          description:
            "Introduire les détails de l'élaboration du système critique pour la sécurité et les exigences du processus de développement. Fournir un aperçu des normes de l'industrie et de leur application sur l'exemple des industries de l'aviation, de l'aérospatiale et de l'automobile. Pour démontrer l'utilisation de modèles dans le processus de développement, les possibilités de vérifier le logiciel à différents stades de développement et l'automatisation du travail manuel de routine à l'aide des outils de développement logiciel respectifs.",
          ECTS: 6,
        },
        {
          name: 'Machine Learning',
          code: 'ITI8565',
          description:
            "Présenter les principales méthodes d'apprentissage automatique modernes (supervisé, non supervisé, par renforcement), leurs bases mathématiques et leur mise en œuvre pratique. Couvre la régression, la classification, les réseaux de neurones, les méthodes bayésiennes, le clustering, les SVM et noyaux, l'analyse en composantes principales, les modèles de Markov, l'estimation par maximum de vraisemblance (EM) et l'optimisation du premier et second ordre (2h de cours et 2h de travaux pratiques par semaine au semestre de printemps ; prérequis : calcul, algèbre linéaire, probabilités/statistiques et programmation).",
          ECTS: 6,
        },
      ],
      sources: [
        {
          fields: ['IDENTITY', 'COORDINATES', 'DESCRIPTION', 'COST_OF_LIVING'],
          title: 'Tallinn University of Technology - Exchange Catalogue',
          url: 'https://taltech.ee/en/exchange-studies',
          accessedAt: '2026-12-08',
        },
      ],
    },
  })

export const updateUniversityBody = z
  .object(universityFields)
  .partial()
  .meta({
    example: {
      placesAvailable: 12,
      minGpa: 3.2,
      requiredEnglishLevelType: 'TOEIC',
      requiredEnglishLevelScore: 800,
      modules: [
        {
          name: 'Automated Testing',
          code: 'ICS0024',
          description:
            "Montrer comment les tests automatisés améliorent la qualité logicielle, réduisent le stress des développeurs et renforcent l'efficacité, tout en développant la pratique concrète de l'écriture de tests. Couvre l'intérêt des tests automatisés, le Test Driven Development (TDD), le clean code, le refactoring, la gestion/mocking des dépendances et les motifs de tests automatisés (1h de cours et 1h de pratique par semaine au semestre d'automne, IT College ; prérequis : Fundamentals of Programming ICS0004).",
          ECTS: 3,
        },
      ],
    },
  })

export const universityQuerySchema = z.object({
  continent: Common.continentEnum.optional(),
  country: z.string().trim().min(1).max(100).optional(),
  language: z.string().trim().min(1).max(100).optional(),
  maxRequiredGpa: z.coerce.number().min(0).max(4).optional(),
  minRequiredGpa: z.coerce.number().min(0).max(4).optional(),
  maxEnglishTier: z.coerce.number().int().min(1).max(MAX_ENGLISH_TIER).optional(),
  maxMonthlyCost: z.coerce.number().positive().optional(),
  search: z.string().trim().min(1).max(100).optional(),
})

export type Photo = z.infer<typeof photoSchema>
export type Module = z.infer<typeof moduleSchema>
export type CreatePhotoBody = z.infer<typeof createPhotoBody>
export type CreateModuleBody = z.infer<typeof createModuleBody>
export type UniversitySource = z.infer<typeof universitySourceSchema>

export type University = z.infer<typeof universitySchema>
export type UniversitySummary = z.infer<typeof universitySummarySchema>
export type UniversityIdParams = z.infer<typeof universityIdParams>
export type CreateUniversityBody = z.infer<typeof createUniversityBody>
export type UpdateUniversityBody = z.infer<typeof updateUniversityBody>
export type UniversityQuery = z.infer<typeof universityQuerySchema>
