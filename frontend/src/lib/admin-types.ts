/*
 * Types des réponses de l'API d'administration (back-end/src/schemas/*.schema.ts).
 */
import type { ApiCriterion, ApiUniversitySummary } from "@/lib/types"

/** GET /api/statistics/wishes */
export type ApiWishDemand = {
  totalStudents: number
  totalCapacity: number
  universities: {
    universityId: string
    name: string
    country: string
    capacity: number
    firstChoiceDemand: number
    totalDemand: number
    demandRatio: number | null
  }[]
}

export type BonusOperator = "GTE" | "LTE"
export type TieBreakDirection = "DESC" | "ASC"

export type ApiRuleWeight = {
  criterionId: string
  weight: number
  minThreshold: number | null
  maxThreshold: number | null
  isPenalty: boolean
}
export type ApiRuleBonus = { criterionId: string; operator: BonusOperator; threshold: number; points: number }
export type ApiRuleTieBreaker = { criterionId: string; position: number; direction: TieBreakDirection }

/** GET /api/rules : configuration de règles (une version d'une lignée) */
export type ApiRuleConfiguration = {
  id: string
  lineageId: string
  name: string
  description: string | null
  version: number
  isHistorical: boolean
  criterionWeights: ApiRuleWeight[]
  bonuses: ApiRuleBonus[]
  tieBreakers: ApiRuleTieBreaker[]
  createdAt: string
  updatedAt: string
}

/** Corps de POST /api/rules et PATCH /api/rules/{id} (une modification crée une nouvelle version) */
export type RuleConfigurationBody = {
  name: string
  description?: string
  criterionWeights: Omit<ApiRuleWeight, never>[]
  bonuses: ApiRuleBonus[]
  tieBreakers: Omit<ApiRuleTieBreaker, "position">[]
}

export type AlgorithmName = "GALE_SHAPLEY" | "BOSTON"

/** GET /api/assignment-runs */
export type ApiAssignmentRun = {
  id: string
  algorithm: AlgorithmName
  configuration: { id: string; name: string; version: number }
  sourceRunId: string | null
  seed: number
  studentCount: number
  successfulAssignments: number
  firstChoicePercentage: number
  nonAssignedPercentage: number
  averageRank: number | null
  blockingPairCount: number
  isStable: boolean
  durationMs: number
  inputChecksum: string
  resultChecksum: string
  startedAt: string
  completedAt: string | null
  publishedAt: string | null
}

/** GET /api/assignment-runs/{id}/statistics */
export type ApiRunStatistics = {
  studentCount: number
  assigned: number
  unassigned: number
  rankDistribution: { rank: number; count: number }[]
  universities: {
    universityId: string
    name: string
    country: string
    capacity: number
    assigned: number
    fillRate: number | null
    firstChoiceDemand: number
    totalDemand: number
    demandRatio: number | null
  }[]
}

/** GET /api/assignment-runs/{id}/results */
export type ApiRunResults = {
  total: number
  page: number
  pageSize: number
  items: {
    studentProfileId: string
    name: string
    email: string
    score: number
    finalRank: number | null
    university: ApiUniversitySummary | null
  }[]
}

/** POST /api/assignment-runs/{id}/replay */
export type ApiReplay = {
  identical: boolean
  inputIntact: boolean
  originalChecksum: string
  replayChecksum: string
  originalDurationMs: number
  durationMs: number
}

type Placement = { rank: number; universityId: string; universityName: string | null }

/** GET /api/assignment-runs/comparison?left=&right= */
export type ApiComparison = {
  left: ApiAssignmentRun
  right: ApiAssignmentRun
  sameInput: boolean
  delta: {
    successfulAssignments: number
    firstChoicePercentage: number
    nonAssignedPercentage: number
    averageRank: number | null
    blockingPairCount: number
    durationMs: number
  }
  universities: { universityId: string; name: string | null; leftAssigned: number; rightAssigned: number; delta: number }[]
  changedStudents: {
    total: number
    items: { studentProfileId: string; name: string | null; email: string | null; left: Placement | null; right: Placement | null }[]
  }
}

/** GET /api/users */
export type ApiUser = {
  id: string
  email: string
  name: string
  role: "STUDENT" | "ADMIN"
  student?: { id: string } | null
}

export type { ApiCriterion }

/** Scénarios du générateur d'étudiants (back-end/src/utils/students-generator.ts) */
export type Scenario = "BASELINE" | "OVERSUBSCRIBED" | "LOW_ENGLISH" | "LOW_GPA"
