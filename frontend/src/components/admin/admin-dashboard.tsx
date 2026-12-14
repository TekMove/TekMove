"use client"

import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { ALGORITHM_LABELS, formatDateTime, formatNumber, formatPercent } from "@/lib/admin"
import type { ApiAssignmentRun, ApiWishDemand } from "@/lib/admin-types"
import { countryLabel } from "@/lib/destinations"
import { useApi } from "@/lib/use-api"

const TOP = 15

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border p-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-heading text-3xl font-bold text-navy">{value}</dd>
      {hint && <dd className="mt-1 text-sm text-muted-foreground">{hint}</dd>}
    </div>
  )
}

export function AdminDashboard() {
  const demand = useApi<ApiWishDemand>("/statistics/wishes")
  const runs = useApi<ApiAssignmentRun[]>("/assignment-runs")
  const published = runs.data?.find((run) => run.publishedAt)
  const latest = runs.data?.slice(0, 3)

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1>Tableau de bord</h1>

      {demand.loading && <LoadingState label="Chargement des statistiques…" />}
      {demand.error && <ErrorState error={demand.error} onRetry={demand.reload} />}
      {demand.data && (
        <>
          <dl className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Étudiants" value={formatNumber(demand.data.totalStudents)} />
            <Stat label="Places proposées" value={formatNumber(demand.data.totalCapacity)} hint="Somme des places de toutes les universités" />
            <Stat
              label="Places par étudiant"
              value={formatNumber(demand.data.totalCapacity / Math.max(demand.data.totalStudents, 1))}
              hint={demand.data.totalCapacity < demand.data.totalStudents ? "Moins de places que d’étudiants" : undefined}
            />
            <Stat
              label="Résultats"
              value={published ? "Publiés" : "Non publiés"}
              hint={published ? `Le ${formatDateTime(published.publishedAt!)}` : "Les vœux restent modifiables"}
            />
          </dl>

          <section aria-labelledby="demande-titre" className="mt-12">
            <h2 id="demande-titre">Destinations les plus demandées</h2>
            <p className="mt-2 text-muted-foreground">
              Taux de demande = premiers vœux reçus ÷ places. Au-delà de 1, la destination est surdemandée dès le premier vœu.
            </p>
            <div className="relative mt-4 overflow-x-auto rounded-xl border border-border" role="region" tabIndex={0} aria-labelledby="demande-titre">
              <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
                <caption className="sr-only">
                  Les {TOP} destinations au plus fort taux de demande, triées par taux décroissant
                </caption>
                <thead className="bg-surface">
                  <tr>
                    <th scope="col" className="px-4 py-3">Université</th>
                    <th scope="col" className="px-4 py-3 text-right">Places</th>
                    <th scope="col" className="px-4 py-3 text-right">1ers vœux</th>
                    <th scope="col" className="px-4 py-3 text-right">Vœux (tous rangs)</th>
                    <th scope="col" className="px-4 py-3 text-right">Taux de demande</th>
                  </tr>
                </thead>
                <tbody>
                  {demand.data.universities.slice(0, TOP).map((u) => (
                    <tr key={u.universityId} className="border-t border-border">
                      <th scope="row" className="px-4 py-2 font-semibold">
                        {u.name} <span className="font-normal text-muted-foreground">({countryLabel(u.country)})</span>
                      </th>
                      <td className="px-4 py-2 text-right">{u.capacity}</td>
                      <td className="px-4 py-2 text-right">{u.firstChoiceDemand}</td>
                      <td className="px-4 py-2 text-right">{u.totalDemand}</td>
                      <td className="px-4 py-2 text-right font-semibold">
                        {u.demandRatio === null ? "—" : formatNumber(u.demandRatio)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section aria-labelledby="simulations-titre" className="mt-12">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 id="simulations-titre">Dernières simulations</h2>
          <Link href="/admin/simulations" className="link font-medium">
            Lancer ou comparer des simulations
          </Link>
        </div>
        {runs.loading && <LoadingState />}
        {runs.error && <ErrorState error={runs.error} onRetry={runs.reload} />}
        {runs.data && runs.data.length === 0 && (
          <p className="mt-4 text-muted-foreground">Aucune simulation pour l’instant.</p>
        )}
        {latest && latest.length > 0 && (
          <ul role="list" className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {latest.map((run) => (
              <li key={run.id} className="rounded-xl border border-border p-5">
                <p className="font-semibold">{ALGORITHM_LABELS[run.algorithm]}</p>
                <p className="text-sm text-muted-foreground">
                  {run.configuration.name} v{run.configuration.version} · {formatDateTime(run.startedAt)}
                </p>
                <p className="mt-3">
                  {formatPercent(run.firstChoicePercentage)} de premiers vœux, {formatPercent(run.nonAssignedPercentage)} de
                  non-affectés
                  {run.publishedAt && <strong className="block">Publiée</strong>}
                </p>
                <Link href={`/admin/simulations/${run.id}`} className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-3`}>
                  Détails<span className="sr-only"> de la simulation {ALGORITHM_LABELS[run.algorithm]} du {formatDateTime(run.startedAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
