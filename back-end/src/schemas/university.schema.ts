import { z } from 'zod'
import { AssignmentAlgorithm } from '../generated/prisma/enums.js'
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

/*
 * Photos must be under a free licence and sourced: `url` is the image itself and `credit` the web
 * page that shows it with its author and licence. They can come from another site than Wikimedia
 * Commons, but never from a search engine or a university website: the API does not check this
 * rule, the form and the guide remind it. The API never downloads the image. On Wikimedia Commons,
 * both links must point to the same file.
 */
const COMMONS_HOST = 'commons.wikimedia.org'
const COMMONS_FILE_PATH = /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^/?#\s]+)$/
const COMMONS_FILE_PAGE = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:([^/?#\s]+)$/

/** Decoded file name of a Commons address, or null when the address does not match. */
function commonsFileName(address: string, pattern: RegExp) {
  const match = pattern.exec(address)
  if (!match) {
    return null
  }
  try {
    return decodeURIComponent(match[1]).replaceAll(' ', '_')
  } catch {
    return null
  }
}

const photoLink = z.url({ protocol: /^https$/, hostname: z.regexes.domain }).max(2000)

export const createPhotoBody = z
  .object({
    url: photoLink,
    alt: z.string().trim().min(1).max(300),
    caption: z.string().trim().min(1).max(500).nullable().optional(),
    license: z.string().trim().min(1).max(100),
    author: z.string().trim().min(1).max(300),
    credit: photoLink,
  })
  .refine(({ url, credit }) => url !== credit, {
    message: 'credit must be the page that shows the photo, not the image itself',
    path: ['credit'],
  })
  .refine(
    ({ url, credit }) => {
      if (![url, credit].some((address) => URL.parse(address)?.hostname === COMMONS_HOST)) {
        return true
      }
      const file = commonsFileName(url, COMMONS_FILE_PATH)
      return file !== null && file === commonsFileName(credit, COMMONS_FILE_PAGE)
    },
    {
      message:
        'On Wikimedia Commons, url must be /wiki/Special:FilePath/<file name> and credit /wiki/File:<file name>, for the same file',
      path: ['credit'],
    }
  )

export const createModuleBody = z.object({
  name: z.string().trim().min(1).max(200),
  code: z.string().trim().min(1).max(50),
  description: z.string().trim().min(1).max(5000),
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

const sourceBody = universitySourceSchema.extend({
  title: z.string().trim().min(1).max(300),
  url: z.url({ protocol: /^https?$/ }),
  accessedAt: z.iso.date(),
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

/** Optional amount: null (or absent on creation) means "not provided". */
const optionalAmount = (max: number) => z.number().min(0).max(max).nullable().optional()

/*
 * Essential fields are required on creation; the others (fees, costs of living, photos, modules,
 * sources) are optional. `totalMonthlyCost` is not accepted: the API computes it from the three
 * costs. Rules that involve several fields (period, English score) are checked by the service,
 * because a partial update only carries some of them.
 */
const universityFields = {
  name: z.string().trim().min(1).max(255),
  country: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(100),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  continent: Common.continentEnum,
  description: z.string().trim().min(1).max(5000),
  language: z.string().trim().min(1).max(50),
  placesAvailable: z.number().int().positive().max(100_000),
  minGpa: z.number().min(0).max(4),
  requiredEnglishLevelType: Common.englishScoreTypeEnum,
  // null: no English requirement
  requiredEnglishLevelScore: z.number().min(0).max(990).nullable().optional(),
  durationMonths: z.number().int().positive().max(120),
  periodStart: periodDate,
  periodEnd: periodDate,
  fees: optionalAmount(MAX_FEES),

  costAccommodation: optionalAmount(MAX_MONTHLY_COST),
  costFood: optionalAmount(MAX_MONTHLY_COST),
  costTransport: optionalAmount(MAX_MONTHLY_COST),

  // First photo: the campus, second photo: the city
  photos: z.array(createPhotoBody).max(2).optional(),
  modules: z.array(createModuleBody).max(30).optional(),
  sources: z.array(sourceBody).max(10).optional(),
}

export const createUniversityBody = z.object(universityFields).meta({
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
    photos: [
      {
        url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Tallinn_University_of_Technology.png',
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

export const deletionImpactSchema = z.object({
  // The published simulation that uses the university: deletion is refused while it is published
  publishedRun: z
    .object({
      id: z.uuid(),
      algorithm: z.enum([AssignmentAlgorithm.GALE_SHAPLEY, AssignmentAlgorithm.BOSTON]),
      startedAt: z.coerce.date(),
    })
    .nullable(),
  // Unpublished simulations deleted with the university
  simulations: z.number().int().min(0),
  // Students who lose the university from their wishes (their next wishes move up one rank)
  students: z.number().int().min(0),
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
export type DeletionImpact = z.infer<typeof deletionImpactSchema>
