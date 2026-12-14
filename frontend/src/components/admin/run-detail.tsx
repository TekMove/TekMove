"use client"

import Link from "next/link"
import { useId, useState } from "react"

import { NextRound } from "@/components/admin/next-round"
import { RunRounds } from "@/components/admin/run-rounds"
import { buttonVariants } from "@/components/ui/button"
import { CONTROL, LABEL } from "@/components/ui/form"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { ALGORITHM_LABELS, ROUND_KIND_LABELS, formatDateTime, formatNumber, formatPercent, obtainedLabel } from "@/lib/admin"
import type { ApiAssignmentRun, ApiRunResults, ApiRunStatistics } from "@/lib/admin-types"
import { countryLabel } from "@/lib/destinations"
import { useApi } from "@/lib/use-api"

const PAGE_SIZE = 20

export function RunDetail({ id }: { id: string }) {
  const run = useApi<ApiAssignmentRun>(`/assignment-runs/${id}`)
  const stats = useApi<ApiRunStatistics>(`/assignment-runs/${id}/statistics`)

  const onPlayed = (updated: ApiAssignmentRun) => {
    run.setData(updated)
    stats.reload()
  }
  const onOutdated = () => {
    run.reload()
    stats.reload()
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <nav aria-label="Fil d’Ariane" className="text-sm">
        <Link href="/admin/simulations" className="link">Simulations</Link>
        <span aria-hidden="true"> ›</span> <span aria-current="page">Détails</span>
      </nav>
      {run.loading && <LoadingState label="Chargement de la simulation…" />}
      {run.error && <ErrorState error={run.error} onRetry={run.reload} />}
      {run.data && (
        <>
          <h1 className="mt-3">{ALGORITHM_LABELS[run.data.algorithm]}</h1>
          <p className="mt-2 text-lg text-muted-foreground">
            {run.data.configuration.name} v{run.data.configuration.version} · {formatDateTime(run.data.startedAt)} · graine {run.data.seed}
            {run.data.publishedAt ? " · publiée" : ""}
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            {[
              ["Étudiants", formatNumber(run.data.studentCount)],
              ["Affectés", formatNumber(run.data.successfulAssignments)],
              ["Non affectés", formatPercent(run.data.nonAssignedPercentage)],
              ["1ers vœux (tour 1)", formatPercent(run.data.firstChoicePercentage)],
              ["Rang moyen (tour 1)", run.data.averageRank === null ? "—" : formatNumber(run.data.averageRank)],
              ["Stabilité", run.data.isStable ? "Stable" : `${run.data.blockingPairCount} paires bloquantes`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border p-4">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-xl font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">
            Calcul en {formatNumber(run.data.durationMs)} ms · empreinte des données {run.data.inputChecksum.slice(0, 12)}… · empreinte du
            résultat {run.data.resultChecksum.slice(0, 12)}…
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Les premiers vœux et le rang moyen portent sur les vœux des étudiants, c’est-à-dire le tour 1.
          </p>
          <NextRound run={run.data} onPlayed={onPlayed} onOutdated={onOutdated} />
          {/* Recréé à chaque tour, pour repartir sur le bon filtre : le tour qui vient d'être joué, ou tous à la fin */}
          <Results key={run.data.rounds.length} run={run.data} />
          <RunRounds run={run.data} />
        </>
      )}

      {stats.loading && <LoadingState label="Chargement des statistiques…" />}
      {stats.error && <ErrorState error={stats.error} onRetry={stats.reload} />}
      {stats.data && (
        <div className="mt-10">
          <section aria-labelledby="remplissage-titre">
            <h2 id="remplissage-titre" className="text-xl">Remplissage des universités</h2>
            <div className="relative mt-4 max-h-[28rem] overflow-auto rounded-xl border border-border" role="region" tabIndex={0} aria-labelledby="remplissage-titre">
              <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
                <caption className="sr-only">Places, étudiants affectés et taux de remplissage, du plus rempli au moins rempli</caption>
                <thead className="sticky top-0 bg-surface">
                  <tr>
                    <th scope="col" className="px-3 py-2">Université</th>
                    <th scope="col" className="px-3 py-2 text-right">Places</th>
                    <th scope="col" className="px-3 py-2 text-right">Affectés</th>
                    <th scope="col" className="px-3 py-2 text-right">Remplissage</th>
                    <th scope="col" className="px-3 py-2 text-right">1ers vœux</th>
                  </tr>
                </thead>
                <tbody>
                  {[...stats.data.universities]
                    .sort((a, b) => (b.fillRate ?? 0) - (a.fillRate ?? 0))
                    .map((u) => (
                      <tr key={u.universityId} className="border-t border-border">
                        <th scope="row" className="px-3 py-2 font-normal">
                          {u.name} <span className="text-muted-foreground">({countryLabel(u.country)})</span>
                        </th>
                        <td className="px-3 py-2 text-right">{u.capacity}</td>
                        <td className="px-3 py-2 text-right">{u.assigned}</td>
                        <td className="px-3 py-2 text-right">{u.fillRate === null ? "—" : formatPercent(u.fillRate)}</td>
                        <td className="px-3 py-2 text-right">{u.firstChoiceDemand}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function Results({ run: { id, rounds, nextRound } }: { run: ApiAssignmentRun }) {
  const uid = useId()
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("")
  // Simulation en cours : les étudiants affectés au dernier tour lancé ; simulation terminée : tous
  const [round, setRound] = useState(nextRound ? String(rounds.length) : "")
  const [page, setPage] = useState(1)
  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  if (search.trim()) query.set("search", search.trim())
  if (status) query.set("status", status)
  if (round) query.set("round", round)
  const results = useApi<ApiRunResults>(`/assignment-runs/${id}/results?${query}`)
  const pages = results.data ? Math.max(1, Math.ceil(results.data.total / PAGE_SIZE)) : 1

  return (
    <section aria-labelledby="resultats-titre" className="mt-12">
      <h2 id="resultats-titre">Résultats par étudiant</h2>
      <form role="search" aria-label="Filtrer les résultats" onSubmit={(event) => event.preventDefault()} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`${uid}-search`} className={LABEL}>Rechercher un étudiant</label>
          <input
            id={`${uid}-search`}
            type="search"
            value={search}
            placeholder="Nom ou e-mail"
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
            className={CONTROL}
          />
        </div>
        <div>
          <label htmlFor={`${uid}-status`} className={LABEL}>Situation</label>
          <select id={`${uid}-status`} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }} className={CONTROL}>
            <option value="">Tous</option>
            <option value="ASSIGNED">Affectés</option>
            <option value="UNASSIGNED">Non affectés</option>
          </select>
        </div>
        <div>
          <label htmlFor={`${uid}-round`} className={LABEL}>Tour d’affectation</label>
          <select id={`${uid}-round`} value={round} onChange={(event) => { setRound(event.target.value); setPage(1) }} className={CONTROL}>
            <option value="">Tous les tours</option>
            {rounds.map((r) => (
              <option key={r.round} value={r.round}>Tour {r.round} : {ROUND_KIND_LABELS[r.kind]}</option>
            ))}
          </select>
        </div>
      </form>

      <p role="status" className="mt-4 font-semibold">
        {results.data ? `${results.data.total} étudiant${results.data.total > 1 ? "s" : ""}` : ""}
      </p>
      {results.error && <ErrorState error={results.error} onRetry={results.reload} />}
      {results.data && results.data.items.length > 0 && (
        <div className="relative mt-2 overflow-x-auto rounded-xl border border-border" role="region" tabIndex={0} aria-labelledby="resultats-titre">
          <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
            <caption className="sr-only">Résultats, page {results.data.page} sur {pages}</caption>
            <thead className="bg-surface">
              <tr>
                <th scope="col" className="px-3 py-2">Étudiant</th>
                <th scope="col" className="px-3 py-2 text-right">Score</th>
                <th scope="col" className="px-3 py-2">Affectation</th>
              </tr>
            </thead>
            <tbody>
              {results.data.items.map((item) => (
                <tr key={item.studentProfileId} className="border-t border-border">
                  <th scope="row" className="px-3 py-2 font-normal">
                    {item.name} <span className="block text-muted-foreground">{item.email}</span>
                  </th>
                  <td className="px-3 py-2 text-right">{formatNumber(item.score)}</td>
                  <td className="px-3 py-2">
                    {item.university && item.round !== null
                      ? `${item.university.name} (${obtainedLabel(item.round, item.finalRank)})`
                      : "Non affecté"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {results.data && (
        <nav aria-label="Pages de résultats" className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>
            Page précédente
          </button>
          <span>Page {page} sur {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>
            Page suivante
          </button>
        </nav>
      )}
    </section>
  )
}
