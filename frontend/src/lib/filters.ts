import type { MapDestination } from "@/lib/types"

/*
 * Filtres de la carte et de la liste des destinations (exigés par le sujet) :
 * continent, pays, langue d'enseignement, niveau d'anglais requis, coût de la vie.
 * Ils s'appliquent côté navigateur sur le jeu de données ; avec l'API, les mêmes critères
 * correspondent aux paramètres de GET /api/universities (continent, country, language, maxMonthlyCost…).
 */

export type DestinationFilters = {
  search: string
  continent: string
  country: string
  language: string
  /** Palier d'anglais maximal accepté (1 à 5), 0 = tous */
  maxEnglishTier: number
  /** Budget mensuel maximal en euros, 0 = sans limite */
  maxMonthlyCost: number
}

export const EMPTY_FILTERS: DestinationFilters = {
  search: "",
  continent: "",
  country: "",
  language: "",
  maxEnglishTier: 0,
  maxMonthlyCost: 0,
}

export const BUDGET_OPTIONS = [800, 1000, 1200, 1500, 2000, 2500]

/** Minuscules sans accents, pour une recherche tolérante (« sao » trouve « São Paulo ») */
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
}

export function filterDestinations(destinations: MapDestination[], filters: DestinationFilters) {
  const search = normalize(filters.search.trim())
  return destinations.filter(
    (d) =>
      (!search || normalize(`${d.name} ${d.city} ${d.country}`).includes(search)) &&
      (!filters.continent || d.continent === filters.continent) &&
      (!filters.country || d.country === filters.country) &&
      (!filters.language || d.language === filters.language) &&
      (!filters.maxEnglishTier || d.englishTier <= filters.maxEnglishTier) &&
      (!filters.maxMonthlyCost || (d.monthlyCost !== null && d.monthlyCost <= filters.maxMonthlyCost)),
  )
}

export function countActiveFilters(filters: DestinationFilters) {
  return Object.entries(filters).filter(([, value]) => Boolean(value)).length
}

const collator = new Intl.Collator("fr")

/** Valeurs distinctes triées, pour remplir les listes déroulantes */
export function distinctValues(values: string[]) {
  return [...new Set(values)].sort(collator.compare)
}
