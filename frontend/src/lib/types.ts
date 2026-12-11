/*
 * Types des réponses de l'API (back-end/src/schemas/*.schema.ts, voir aussi /docs sur l'API)
 * et types utilisés par les composants.
 */

/** Utilisateur connecté (GET /api/auth/me) */
export type SessionUser = {
  id: string
  email: string
  name: string
  role: "STUDENT" | "ADMIN"
}

export type Continent =
  | "Europe"
  | "Asie"
  | "Afrique"
  | "Amérique du Nord"
  | "Amérique du Sud"
  | "Océanie"

export type ApiContinent =
  | "EUROPE"
  | "ASIA"
  | "AFRICA"
  | "NORTH_AMERICA"
  | "SOUTH_AMERICA"
  | "OCEANIA"

export type EnglishTest = "TOEIC" | "IELTS"

export type ApiSourceField = "IDENTITY" | "COORDINATES" | "DESCRIPTION" | "COST_OF_LIVING"

export type ApiPhoto = {
  id: string
  url: string
  alt: string
  caption?: string | null
  license?: string | null
  author?: string | null
  credit?: string | null
}

/** Module d'enseignement proposé par une université (fictif) */
export type ApiModule = {
  id: string
  name: string
  code: string
  description: string
  ECTS: number
}

export type ApiSource = {
  fields: ApiSourceField[]
  title: string
  url: string
  accessedAt: string
}

/** GET /api/universities */
export type ApiUniversity = {
  id: string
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
  totalMonthlyCost: number | null
  photos?: ApiPhoto[]
  modules?: ApiModule[]
  sources?: ApiSource[] | null
}

/** Résumé d'université inclus dans les vœux et le résultat */
export type ApiUniversitySummary = Pick<
  ApiUniversity,
  "id" | "name" | "city" | "country" | "continent" | "minGpa" | "requiredEnglishLevelType" | "requiredEnglishLevelScore"
>

/** Critère du moteur de règles (GPA, anglais, vie associative, ou critère ajouté par l'admin) */
export type ApiCriterion = {
  id: string
  enabled: boolean
  name: string
  nativeKey: string | null
  description: string | null
  dataType: "FLOAT" | "INTEGER" | "BOOLEAN"
  minValue: number | null
  maxValue: number | null
}

/** GET /api/me/profile */
export type ApiStudentProfile = {
  id: string
  user: SessionUser
  criterionValues: { id: string; criterionId: string; value: number; criterion: ApiCriterion }[]
}

/** GET /api/me/wishes */
export type ApiMyWishes = {
  /** true une fois les résultats publiés : les vœux ne peuvent plus changer */
  locked: boolean
  wishes: { id: string; universityId: string; rank: number; university: ApiUniversitySummary }[]
}

export type ApiWishReason =
  | "GPA_BELOW_MINIMUM"
  | "ENGLISH_BELOW_MINIMUM"
  | "RULE_THRESHOLD_NOT_MET"
  | "CAPACITY_REACHED"
  | "TIE_BREAK_LOST"
  | "FILLED_IN_EARLIER_ROUND"

/** GET /api/me/assignment */
export type ApiMyAssignment = {
  status: "NOT_PUBLISHED" | "ASSIGNED" | "UNASSIGNED"
  publishedAt: string | null
  score: number | null
  assignment: {
    /** Rang du vœu obtenu dans son tour ; null pour un tour de placement */
    rank: number | null
    round: number
    kind: "INITIAL_WISHES" | "NEW_WISHES" | "REMAINING_SEATS" | "ELIMINATED_STUDENTS"
    university: ApiUniversitySummary
  } | null
  wishes: {
    /** Tour du vœu : 1 pour les vœux de l'étudiant, puis les nouveaux vœux */
    round: number
    rank: number
    university: ApiUniversitySummary
    outcome: "OBTAINED" | "NOT_OBTAINED" | "NOT_NEEDED"
    reasons: ApiWishReason[]
    cutoffScore: number | null
  }[]
}

/**
 * Sujet : photos sous licence libre, avec auteur, licence et texte alternatif.
 * Seul `licenseUrl` est optionnel : le domaine public n'a pas de texte de licence à lier.
 */
export type Photo = {
  src: string
  alt: string
  author: string
  license: string
  licenseUrl?: string
  sourceUrl: string
  sourceName: string
}

/** Ce qu'affiche la carte : un point et la carte de résumé ouverte au clic. */
export type MapDestination = {
  slug: string
  name: string
  city: string
  country: string
  continent: Continent
  lat: number
  lon: number
  language: string
  /** Données fictives (conditions d'accès) */
  placesAvailable: number
  englishLevel: string
  /** Palier d'exigence en anglais, de 1 (IELTS 5,5 / TOEIC 700) à 5 (IELTS 7,5 / TOEIC 900), 0 si non exigé */
  englishTier: number
  /** Estimation réelle sourcée, en euros par mois */
  monthlyCost: number | null
  photo?: Photo
}

export type DestinationSummary = {
  slug: string
  name: string
  city: string
  country: string
  continent: Continent
  lat: number
  lon: number
  photo?: Photo
}
