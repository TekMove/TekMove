"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"

import { ErrorState, LoadingState } from "@/components/ui/status"
import { ALGORITHM_LABELS, formatDateTime, formatDelta, formatNumber, formatPercent, obtainedLabel } from "@/lib/admin"
import type { ApiAssignmentRun, ApiComparison, RoundKind } from "@/lib/admin-types"
import { useApi } from "@/lib/use-api"

const title = (run: ApiAssignmentRun) =>
  `${ALGORITHM_LABELS[run.algorithm].split(" (")[0]} · ${run.configuration.name} v${run.configuration.version}`

/* Mode « et si » : deux simulations côte à côte, avec les écarts (B − A) */
export function RunComparison() {
  const params = useSearchParams()
  const left = params.get("gauche")
  const right = params.get("droite")
  const comparison = useApi<ApiComparison>(left && right ? `/assignment-runs/comparison?left=${left}&right=${right}&limit=50` : null)

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <nav aria-label="Fil d’Ariane" className="text-sm">
        <Link href="/admin/simulations" className="link">Simulations</Link>
        <span aria-hidden="true"> ›</span> <span aria-current="page">Comparaison</span>
      </nav>
      <h1 className="mt-3">Comparaison « et si »</h1>

      {(!left || !right) && (
        <p className="mt-6">
          Choisissez deux simulations à comparer depuis la{" "}
          <Link href="/admin/simulations" className="link">page des simulations</Link>.
        </p>
      )}
      {comparison.loading && <LoadingState label="Comparaison en cours…" />}
      {comparison.error && <ErrorState error={comparison.error} onRetry={comparison.reload} />}
      {comparison.data && <ComparisonView data={comparison.data} />}
    </div>
  )
}

const firstRoundShare = (run: ApiAssignmentRun) =>
  ((run.rounds.find((round) => round.kind === "INITIAL_WISHES")?.assigned ?? 0) / Math.max(run.studentCount, 1)) * 100
const placedIn = (run: ApiAssignmentRun, kind: RoundKind) => run.rounds.find((round) => round.kind === kind)?.assigned ?? 0
const remainingSeats = (run: ApiAssignmentRun) => placedIn(run, "REMAINING_SEATS")
const eliminatedStudents = (run: ApiAssignmentRun) => placedIn(run, "ELIMINATED_STUDENTS")

function ComparisonView({ data }: { data: ApiComparison }) {
  const { left, right, delta } = data
  const rows: [string, string, string, string][] = [
    ["Étudiants affectés", formatNumber(left.successfulAssignments), formatNumber(right.successfulAssignments), formatDelta(delta.successfulAssignments)],
    ["Non affectés", formatPercent(left.nonAssignedPercentage), formatPercent(right.nonAssignedPercentage), `${formatDelta(delta.nonAssignedPercentage)} pt`],
    ["Tours lancés", formatNumber(left.rounds.length), formatNumber(right.rounds.length), formatDelta(right.rounds.length - left.rounds.length)],
    [
      "Affectés au tour 1",
      formatPercent(firstRoundShare(left)),
      formatPercent(firstRoundShare(right)),
      `${formatDelta(Math.round((firstRoundShare(right) - firstRoundShare(left)) * 10) / 10)} pt`,
    ],
    [
      "Répartis sur les places restantes",
      formatNumber(remainingSeats(left)),
      formatNumber(remainingSeats(right)),
      formatDelta(remainingSeats(right) - remainingSeats(left)),
    ],
    [
      "Écartés par un seuil, placés en dernier",
      formatNumber(eliminatedStudents(left)),
      formatNumber(eliminatedStudents(right)),
      formatDelta(eliminatedStudents(right) - eliminatedStudents(left)),
    ],
    ["Premiers vœux obtenus (tour 1)", formatPercent(left.firstChoicePercentage), formatPercent(right.firstChoicePercentage), `${formatDelta(delta.firstChoicePercentage)} pt`],
    [
      "Rang moyen obtenu (tour 1)",
      left.averageRank === null ? "—" : formatNumber(left.averageRank),
      right.averageRank === null ? "—" : formatNumber(right.averageRank),
      delta.averageRank === null ? "—" : formatDelta(delta.averageRank),
    ],
    ["Paires bloquantes (instabilité)", formatNumber(left.blockingPairCount), formatNumber(right.blockingPairCount), formatDelta(delta.blockingPairCount)],
    ["Temps de calcul", `${formatNumber(left.durationMs)} ms`, `${formatNumber(right.durationMs)} ms`, `${formatDelta(delta.durationMs)} ms`],
  ]
  const running = [left, right].flatMap((run, index) => (run.nextRound ? [{ run, name: index === 0 ? "A" : "B" }] : []))
  const changedUniversities = data.universities.filter((u) => u.delta !== 0)

  return (
    <>
      <p className={data.sameInput ? "mt-4 rounded-lg border border-border bg-surface p-4" : "mt-4 rounded-lg border-2 border-error p-4"}>
        {data.sameInput
          ? "Les deux simulations portent sur la même population (mêmes étudiants, mêmes vœux) : les écarts viennent uniquement de l’algorithme ou des règles."
          : "Attention : les deux simulations ne portent pas sur la même population. Pour une comparaison « et si », lancez la seconde en reprenant la population de la première."}
      </p>

      {running.map(({ run, name }) => (
        <p key={name} className="mt-4 rounded-lg border-2 border-error p-4">
          Attention : la simulation {name} est en cours, ses chiffres changeront aux prochains tours.{" "}
          <Link href={`/admin/simulations/${run.id}`} className="link">
            Ouvrir la simulation {name} pour lancer le tour {run.rounds.length + 1}
          </Link>
        </p>
      ))}

      <section aria-labelledby="indicateurs-titre" className="mt-8">
        <h2 id="indicateurs-titre">Indicateurs</h2>
        <div className="relative mt-4 overflow-x-auto rounded-xl border border-border" role="region" tabIndex={0} aria-labelledby="indicateurs-titre">
          <table className="w-full min-w-[40rem] border-collapse text-left">
            <caption className="sr-only">Indicateurs des simulations A et B, et écart de B par rapport à A</caption>
            <thead className="bg-surface text-sm">
              <tr>
                <th scope="col" className="px-4 py-3">Indicateur</th>
                <th scope="col" className="px-4 py-3">
                  A : {title(left)}
                  <span className="block font-normal text-muted-foreground">{formatDateTime(left.startedAt)}</span>
                </th>
                <th scope="col" className="px-4 py-3">
                  B : {title(right)}
                  <span className="block font-normal text-muted-foreground">{formatDateTime(right.startedAt)}</span>
                </th>
                <th scope="col" className="px-4 py-3">Écart (B − A)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, a, b, d]) => (
                <tr key={label} className="border-t border-border">
                  <th scope="row" className="px-4 py-3 font-normal">{label}</th>
                  <td className="px-4 py-3">{a}</td>
                  <td className="px-4 py-3">{b}</td>
                  <td className="px-4 py-3 font-semibold">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Stabilité : A est {left.isStable ? "stable" : "instable"}, B est {right.isStable ? "stable" : "instable"} (une affectation est
          stable s’il n’existe aucune paire étudiant–université qui préféreraient toutes deux être ensemble).
        </p>
      </section>

      <section aria-labelledby="universites-titre" className="mt-10">
        <h2 id="universites-titre">Universités dont le nombre d’affectés change</h2>
        {changedUniversities.length === 0 ? (
          <p className="mt-4 text-muted-foreground">Aucune : chaque université a le même nombre d’affectés.</p>
        ) : (
          <div className="relative mt-4 max-h-[24rem] overflow-auto rounded-xl border border-border" role="region" tabIndex={0} aria-labelledby="universites-titre">
            <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
              <caption className="sr-only">Affectés par université dans A et B</caption>
              <thead className="sticky top-0 bg-surface">
                <tr>
                  <th scope="col" className="px-3 py-2">Université</th>
                  <th scope="col" className="px-3 py-2 text-right">A</th>
                  <th scope="col" className="px-3 py-2 text-right">B</th>
                  <th scope="col" className="px-3 py-2 text-right">Écart</th>
                </tr>
              </thead>
              <tbody>
                {changedUniversities.map((u) => (
                  <tr key={u.universityId} className="border-t border-border">
                    <th scope="row" className="px-3 py-2 font-normal">{u.name ?? "Université supprimée"}</th>
                    <td className="px-3 py-2 text-right">{u.leftAssigned}</td>
                    <td className="px-3 py-2 text-right">{u.rightAssigned}</td>
                    <td className="px-3 py-2 text-right font-semibold">{formatDelta(u.delta)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="etudiants-titre" className="mt-10">
        <h2 id="etudiants-titre">Étudiants dont l’affectation change</h2>
        <p className="mt-2">
          {data.changedStudents.total} étudiant{data.changedStudents.total > 1 ? "s" : ""}
          {data.changedStudents.total > data.changedStudents.items.length ? ` (les ${data.changedStudents.items.length} premiers sont affichés)` : ""}.
        </p>
        {data.changedStudents.items.length > 0 && (
          <div className="relative mt-4 max-h-[28rem] overflow-auto rounded-xl border border-border" role="region" tabIndex={0} aria-labelledby="etudiants-titre">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <caption className="sr-only">Affectation de chaque étudiant dans A et dans B</caption>
              <thead className="sticky top-0 bg-surface">
                <tr>
                  <th scope="col" className="px-3 py-2">Étudiant</th>
                  <th scope="col" className="px-3 py-2">Dans A</th>
                  <th scope="col" className="px-3 py-2">Dans B</th>
                </tr>
              </thead>
              <tbody>
                {data.changedStudents.items.map((s) => (
                  <tr key={s.studentProfileId} className="border-t border-border">
                    <th scope="row" className="px-3 py-2 font-normal">
                      {s.name ?? "Étudiant supprimé"} <span className="block text-muted-foreground">{s.email}</span>
                    </th>
                    <td className="px-3 py-2">{s.left ? `${s.left.universityName} (${obtainedLabel(s.left.round, s.left.rank)})` : "Non affecté"}</td>
                    <td className="px-3 py-2">{s.right ? `${s.right.universityName} (${obtainedLabel(s.right.round, s.right.rank)})` : "Non affecté"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
