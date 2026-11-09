/*
 * Types PROVISOIRES, le temps d'avoir la spec OpenAPI.
 * `Api*` reflète la réponse de GET /api/universities (back-end/src/schemas/university.schema.ts) ;
 * les autres types sont ceux qu'utilisent les composants.
 */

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

export type ApiSource = {
  id: string
  fields: ApiSourceField[]
  title: string
  url: string
  accessedAt: string
}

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
  requiredEnglishLevelType: "TOEIC" | "IELTS"
  requiredEnglishLevelScore: number | null
  totalMonthlyCost: number | null
  photos?: ApiPhoto[]
  sources?: ApiSource[]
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
