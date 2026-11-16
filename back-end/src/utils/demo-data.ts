import { env } from '../config/env.js'
import { prisma } from '../lib/prisma.js'
import * as ruleService from '../services/rule.service.js'
import * as userService from '../services/user.service.js'
import { NATIVE_CRITERIA } from './native-criteria.js'

const DEFAULT_CONFIGURATION_NAME = 'Configuration par défaut'

const DEFAULT_WEIGHTS = [
  { name: NATIVE_CRITERIA.GPA, weight: 5 },
  { name: NATIVE_CRITERIA.TOEIC, weight: 3 },
  { name: NATIVE_CRITERIA.IELTS, weight: 3 },
  { name: NATIVE_CRITERIA.ASSOCIATIVE_SKILL, weight: 2 },
]

export async function ensureDefaultRuleConfiguration() {
  const existing = await prisma.ruleConfiguration.findFirst({
    where: { name: DEFAULT_CONFIGURATION_NAME },
    select: { id: true },
  })
  if (existing) {
    return
  }

  const criteria = await prisma.criterionDefinition.findMany({
    where: { name: { in: DEFAULT_WEIGHTS.map(({ name }) => name) } },
    select: { id: true, name: true },
  })
  await ruleService.create({
    name: DEFAULT_CONFIGURATION_NAME,
    description: "GPA, niveau d'anglais et vie associative, sans seuil éliminatoire",
    version: '1',
    criterionWeights: DEFAULT_WEIGHTS.flatMap(({ name, weight }) => {
      const criterion = criteria.find((candidate) => candidate.name === name)
      return criterion ? [{ criterionId: criterion.id, weight, isPenalty: false }] : []
    }),
  })
  console.log(`Rule configuration "${DEFAULT_CONFIGURATION_NAME}" created`)
}

export async function createAdminFromEnv() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    console.log('ADMIN_EMAIL or ADMIN_PASSWORD is not set: no admin account created')
    return
  }
  await userService.create({
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
    name: 'Administrateur',
    role: 'ADMIN',
  })
  console.log(`Admin account ${env.ADMIN_EMAIL} created`)
}
