"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useId, useLayoutEffect, useState } from "react"

import { buttonVariants } from "@/components/ui/button"
import { CONTROL, HINT, LABEL } from "@/components/ui/form"
import { TrashIcon } from "@/components/ui/icons"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { countryLabel, englishLevelLabel, slugify } from "@/lib/destinations"
import type { ApiUniversity } from "@/lib/types"
import { deleteUniversity } from "@/lib/university-deletion"
import { useApi } from "@/lib/use-api"

const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 })
const normalize = (value: string) => slugify(value).replaceAll("-", " ")

/* Universités partenaires : recherche, ajout, modification et suppression */
export function UniversitiesManager() {
  const id = useId()
  const universities = useApi<ApiUniversity[]>("/universities")
  const deleted = useSearchParams().get("suppression")
  const [search, setSearch] = useState("")
  const [message, setMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  // Suppression faite depuis la fiche : l'URL porte le nom (`?suppression=`), relu même si Next a gardé la page en mémoire
  const notice = message ?? (deleted ? `« ${deleted} » a été supprimée.` : null)

  // Page cachée par Next (Activity) : les messages ne doivent pas réapparaître au retour
  useLayoutEffect(
    () => () => {
      setMessage(null)
      setActionError(null)
    },
    [],
  )

  const remove = async (university: ApiUniversity) => {
    setMessage(null)
    setActionError(null)
    const outcome = await deleteUniversity(university)
    if (outcome.status === "deleted") {
      setMessage(`« ${university.name} » a été supprimée.`)
      universities.reload()
    } else if (outcome.status === "blocked" || outcome.status === "failed") setActionError(outcome.message)
  }

  const query = normalize(search)
  const shown = (universities.data ?? []).filter((university) =>
    normalize(`${university.name} ${university.city} ${university.country} ${countryLabel(university.country)}`).includes(query),
  )

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1>Universités</h1>
          <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
            Ajoutez, modifiez ou supprimez les universités partenaires. Les changements sont visibles tout de suite
            sur le site ; les simulations déjà lancées gardent les données du moment de leur calcul.
          </p>
        </div>
        <Link href="/admin/universites/nouvelle" className={buttonVariants()}>
          Ajouter une université
        </Link>
      </div>

      <p role="status" className="mt-4 font-semibold text-success">{notice ?? ""}</p>
      {actionError && <p role="alert" className="mt-2 rounded-lg border-2 border-error p-3 text-error">{actionError}</p>}

      <div className="mt-6">
        {universities.loading && <LoadingState label="Chargement des universités…" />}
        {universities.error && <ErrorState error={universities.error} onRetry={universities.reload} />}
        {universities.data && (
          <>
            <div className="max-w-md">
              <label htmlFor={`${id}-search`} className={LABEL}>Rechercher une université</label>
              <input
                id={`${id}-search`}
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-describedby={`${id}-count`}
                className={CONTROL}
              />
              <p id={`${id}-count`} className={HINT}>
                {shown.length} université{shown.length > 1 ? "s" : ""} sur {universities.data.length} · nom, ville ou pays
              </p>
            </div>
            <div className="relative mt-6 overflow-x-auto rounded-xl border border-border" role="region" tabIndex={0} aria-labelledby={`${id}-caption`}>
              <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
                <caption id={`${id}-caption`} className="sr-only">Universités partenaires, par ordre alphabétique</caption>
                <thead className="bg-surface">
                  <tr>
                    <th scope="col" className="px-3 py-3">Université</th>
                    <th scope="col" className="px-3 py-3 text-right">Places</th>
                    <th scope="col" className="px-3 py-3 text-right">GPA minimum</th>
                    <th scope="col" className="px-3 py-3">Anglais</th>
                    <th scope="col" className="px-3 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((university) => (
                    <tr key={university.id} className="border-t border-border align-top">
                      <th scope="row" className="px-3 py-3">
                        <span className="font-semibold">{university.name}</span>
                        <span className="block font-normal text-muted-foreground">
                          {university.city}, {countryLabel(university.country)}
                        </span>
                      </th>
                      <td className="px-3 py-3 text-right">{university.placesAvailable}</td>
                      <td className="px-3 py-3 text-right">{decimal.format(university.minGpa)}</td>
                      <td className="px-3 py-3">{englishLevelLabel(university.requiredEnglishLevelType, university.requiredEnglishLevelScore)}</td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-2">
                          <Link href={`/admin/universites/${university.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                            Modifier<span className="sr-only"> : {university.name}</span>
                          </Link>
                          <Link href={`/destinations/${slugify(university.name)}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                            Voir la fiche<span className="sr-only"> : {university.name}</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => void remove(university)}
                            className={buttonVariants({ variant: "ghost", size: "sm" })}
                          >
                            <TrashIcon />
                            Supprimer<span className="sr-only"> : {university.name}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
