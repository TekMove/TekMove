"use client"

import { useId } from "react"

import { buttonVariants } from "@/components/ui/button"
import { ENGLISH_TIERS, formatEuros } from "@/lib/destinations"
import {
  BUDGET_OPTIONS,
  countActiveFilters,
  distinctValues,
  EMPTY_FILTERS,
  type DestinationFilters,
} from "@/lib/filters"
import type { MapDestination } from "@/lib/types"

type DestinationFiltersFormProps = {
  destinations: MapDestination[]
  filters: DestinationFilters
  onChange: (filters: DestinationFilters) => void
}

const CONTROL =
  "h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground"
const LABEL = "mb-1 block text-sm font-semibold"

const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 })

/*
 * Formulaire de filtres. Chaque champ a un libellé visible ; le résultat s'applique
 * immédiatement (pas de bouton « Valider ») et le nombre de destinations est annoncé
 * par la zone de statut du parent.
 */
export function DestinationFiltersForm({ destinations, filters, onChange }: DestinationFiltersFormProps) {
  const id = useId()
  const set = <K extends keyof DestinationFilters>(key: K, value: DestinationFilters[K]) =>
    onChange({ ...filters, [key]: value })

  const continents = distinctValues(destinations.map((d) => d.continent))
  // Les pays proposés suivent le continent choisi
  const countries = distinctValues(
    destinations.filter((d) => !filters.continent || d.continent === filters.continent).map((d) => d.country),
  )
  const languages = distinctValues(destinations.map((d) => d.language))
  const active = countActiveFilters(filters)

  return (
    <form role="search" aria-label="Filtrer les destinations" onSubmit={(event) => event.preventDefault()}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor={`${id}-search`} className={LABEL}>
            Rechercher
          </label>
          <input
            id={`${id}-search`}
            type="search"
            value={filters.search}
            onChange={(event) => set("search", event.target.value)}
            placeholder="Nom, ville ou pays"
            autoComplete="off"
            className={CONTROL}
          />
        </div>

        <div>
          <label htmlFor={`${id}-continent`} className={LABEL}>
            Continent
          </label>
          <select
            id={`${id}-continent`}
            value={filters.continent}
            // Un pays d'un autre continent n'aurait plus de sens : on le réinitialise
            onChange={(event) => onChange({ ...filters, continent: event.target.value, country: "" })}
            className={CONTROL}
          >
            <option value="">Tous les continents</option>
            {continents.map((continent) => (
              <option key={continent}>{continent}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${id}-country`} className={LABEL}>
            Pays
          </label>
          <select
            id={`${id}-country`}
            value={filters.country}
            onChange={(event) => set("country", event.target.value)}
            className={CONTROL}
          >
            <option value="">Tous les pays</option>
            {countries.map((country) => (
              <option key={country}>{country}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${id}-language`} className={LABEL}>
            Langue d’enseignement
          </label>
          <select
            id={`${id}-language`}
            value={filters.language}
            onChange={(event) => set("language", event.target.value)}
            className={CONTROL}
          >
            <option value="">Toutes les langues</option>
            {languages.map((language) => (
              <option key={language}>{language}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${id}-english`} className={LABEL}>
            Niveau d’anglais requis
          </label>
          <select
            id={`${id}-english`}
            value={filters.maxEnglishTier}
            onChange={(event) => set("maxEnglishTier", Number(event.target.value))}
            aria-describedby={`${id}-english-hint`}
            className={CONTROL}
          >
            <option value={0}>Tous les niveaux</option>
            {ENGLISH_TIERS.map((t) => (
              <option key={t.tier} value={t.tier}>
                Au plus IELTS {decimal.format(t.ielts)} / TOEIC {t.toeic}
              </option>
            ))}
          </select>
          <p id={`${id}-english-hint`} className="mt-1 text-sm text-muted-foreground">
            Choisissez votre niveau : seules les destinations accessibles restent affichées.
          </p>
        </div>

        <div>
          <label htmlFor={`${id}-budget`} className={LABEL}>
            Coût de la vie mensuel
          </label>
          <select
            id={`${id}-budget`}
            value={filters.maxMonthlyCost}
            onChange={(event) => set("maxMonthlyCost", Number(event.target.value))}
            className={CONTROL}
          >
            <option value={0}>Sans limite</option>
            {BUDGET_OPTIONS.map((budget) => (
              <option key={budget} value={budget}>
                Au plus {formatEuros(budget)} par mois
              </option>
            ))}
          </select>
        </div>
      </div>

      {active > 0 && (
        <button
          type="button"
          onClick={() => onChange(EMPTY_FILTERS)}
          className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-4`}
        >
          Réinitialiser les filtres ({active})
        </button>
      )}
    </form>
  )
}
