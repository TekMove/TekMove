import { describe, expect, it } from "vitest"

import { countActiveFilters, distinctValues, EMPTY_FILTERS, filterDestinations } from "@/lib/filters"
import type { MapDestination } from "@/lib/types"

const destination = (overrides: Partial<MapDestination>): MapDestination => ({
  slug: "x",
  name: "Université",
  city: "Ville",
  country: "Pays",
  continent: "Europe",
  lat: 0,
  lon: 0,
  language: "Anglais",
  placesAvailable: 10,
  englishLevel: "IELTS 6,5",
  englishTier: 3,
  monthlyCost: 1000,
  ...overrides,
})

const tokyo = destination({ slug: "tokyo", name: "University of Tokyo", city: "Tokyo", country: "Japon", continent: "Asie", englishTier: 3, monthlyCost: 1191 })
const saoPaulo = destination({ slug: "usp", name: "University of São Paulo", city: "São Paulo", country: "Brésil", continent: "Amérique du Sud", language: "Portugais", englishTier: 1, monthlyCost: 818 })
const all = [tokyo, saoPaulo]

describe("filterDestinations", () => {
  it("sans filtre, garde tout", () => {
    expect(filterDestinations(all, EMPTY_FILTERS)).toHaveLength(2)
  })

  it("recherche sans tenir compte des accents ni de la casse", () => {
    expect(filterDestinations(all, { ...EMPTY_FILTERS, search: "SAO" })).toEqual([saoPaulo])
  })

  it("combine continent, langue, niveau d'anglais et budget", () => {
    expect(filterDestinations(all, { ...EMPTY_FILTERS, continent: "Asie" })).toEqual([tokyo])
    expect(filterDestinations(all, { ...EMPTY_FILTERS, language: "Portugais" })).toEqual([saoPaulo])
    expect(filterDestinations(all, { ...EMPTY_FILTERS, maxEnglishTier: 2 })).toEqual([saoPaulo])
    expect(filterDestinations(all, { ...EMPTY_FILTERS, maxMonthlyCost: 1000 })).toEqual([saoPaulo])
  })

  it("écarte une destination sans coût connu quand un budget est fixé", () => {
    const unknown = destination({ slug: "u", monthlyCost: null })
    expect(filterDestinations([unknown], { ...EMPTY_FILTERS, maxMonthlyCost: 5000 })).toEqual([])
  })
})

describe("outils des filtres", () => {
  it("filtre par pays", () => {
    expect(filterDestinations(all, { ...EMPTY_FILTERS, country: "Japon" })).toEqual([tokyo])
  })

  it("compte les filtres actifs", () => {
    expect(countActiveFilters(EMPTY_FILTERS)).toBe(0)
    expect(countActiveFilters({ ...EMPTY_FILTERS, search: "a", maxEnglishTier: 2 })).toBe(2)
  })

  it("dédoublonne et trie à la française", () => {
    expect(distinctValues(["Océanie", "Afrique", "Europe", "Afrique"])).toEqual(["Afrique", "Europe", "Océanie"])
  })
})
