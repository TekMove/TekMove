/*
 * Types des réponses de l'API d'administration (back-end/src/schemas/*.schema.ts).
 */
import type { ApiContinent, ApiCriterion, ApiSource, ApiUniversitySummary, EnglishTest } from "@/lib/types"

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

/**
 * Tours d'une simulation, lancés un par un par l'administrateur : vœux des étudiants, nouveaux vœux,
 * répartition sur les places restantes, puis placement des étudiants écartés par un seuil éliminatoire
 */
export type RoundKind = "INITIAL_WISHES" | "NEW_WISHES" | "REMAINING_SEATS" | "ELIMINATED_STUDENTS"

export type ApiRoundSummary = {
  round: number
  kind: RoundKind
  /** Étudiants sans affectation au début du tour */
  unassignedBefore: number
  /** Étudiants qui participent au tour (au moins un vœu possible, ou une place à recevoir) */
  participants: number
  assigned: number
  /** Places libres au début du tour */
  seatsBefore: number
  /** Affectés selon le rang du vœu obtenu dans le tour (vide pour les tours de placement) */
  rankDistribution: { rank: number; count: number }[]
  /** Affectés sans remplir toutes les conditions d'accès (tours de placement) */
  outsideConditions: number
}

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
  /** Tours déjà joués */
  rounds: ApiRoundSummary[]
  /** Prochain tour à lancer ; null quand la simulation est terminée, donc publiable */
  nextRound: RoundKind | null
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
    /** Rang du vœu obtenu dans son tour ; null pour un tour de placement */
    finalRank: number | null
    round: number | null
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

type Placement = { rank: number | null; round: number; universityId: string; universityName: string | null }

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

/** Corps de POST /api/universities et PATCH /api/universities/:id ; null vide un champ facultatif */
export type UniversityBody = {
  name: string
  country: string
  city: string
  latitude: number
  longitude: number
  continent: ApiContinent
  description: string
  language: string
  placesAvailable: number
  minGpa: number
  requiredEnglishLevelType: EnglishTest
  requiredEnglishLevelScore: number | null
  durationMonths: number
  periodStart: string
  periodEnd: string
  fees: number | null
  costAccommodation: number | null
  costFood: number | null
  costTransport: number | null
  /** Photo du campus, puis photo de la ville ; `credit` est la page source de la photo */
  photos: { url: string; credit: string; alt: string; author: string; license: string; caption: string | null }[]
  modules: { name: string; code: string; ECTS: number; description: string }[]
  sources: ApiSource[]
}

/** GET /api/universities/:id/deletion-impact */
export type ApiDeletionImpact = {
  /** Simulation publiée qui utilise l'université : suppression refusée tant qu'elle est publiée */
  publishedRun: { id: string; algorithm: AlgorithmName; startedAt: string } | null
  /** Simulations non publiées supprimées avec l'université */
  simulations: number
  /** Étudiants qui perdent ce vœu */
  students: number
}
