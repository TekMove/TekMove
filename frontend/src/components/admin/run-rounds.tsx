import { ROUND_KIND_DESCRIPTIONS, ROUND_KIND_LABELS, formatNumber, formatPercent } from "@/lib/admin"
import type { ApiAssignmentRun, ApiRoundSummary } from "@/lib/admin-types"

const plural = (count: number, word: string) => `${formatNumber(count)} ${word}${count > 1 ? "s" : ""}`
const share = (count: number, total: number) => formatPercent((count / Math.max(total, 1)) * 100)

/*
 * Affectation tour par tour : les tours déjà lancés par l'administrateur (le suivant se lance dans NextRound).
 * Tableau récapitulatif (part des étudiants affectés à chaque tour), puis le détail de chaque tour.
 */
export function RunRounds({ run }: { run: ApiAssignmentRun }) {
  const unassigned = run.studentCount - run.successfulAssignments
  const cumulative = run.rounds.map((_, index) =>
    run.rounds.slice(0, index + 1).reduce((sum, round) => sum + round.assigned, 0),
  )

  return (
    <section aria-labelledby="tours-titre" className="mt-10">
      <h2 id="tours-titre" className="text-xl">Affectation tour par tour</h2>
      <p className="mt-2 max-w-3xl text-muted-foreground">
        {run.nextRound
          ? `${plural(run.rounds.length, "tour")} ${run.rounds.length > 1 ? "lancés" : "lancé"} pour l’instant.`
          : `Simulation terminée en ${plural(run.rounds.length, "tour")}.`}{" "}
        Les vœux des étudiants passent d’abord, puis de nouveaux vœux parmi les universités qui ont encore des places, puis la
        répartition sur les places restantes. Les étudiants écartés par un seuil éliminatoire sont placés tout à la fin, sur
        les places encore libres.
      </p>

      <div className="relative mt-4 overflow-x-auto rounded-xl border border-border" role="region" tabIndex={0} aria-labelledby="tours-titre">
        <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
          <caption className="sr-only">Étudiants affectés à chaque tour, en nombre et en part de l’ensemble des étudiants</caption>
          <thead className="bg-surface">
            <tr>
              <th scope="col" className="px-3 py-2">Tour</th>
              <th scope="col" className="px-3 py-2">Déroulement</th>
              <th scope="col" className="px-3 py-2 text-right">Participants</th>
              <th scope="col" className="px-3 py-2 text-right">Affectés</th>
              <th scope="col" className="px-3 py-2 text-right">Part des étudiants</th>
              <th scope="col" className="px-3 py-2 text-right">Part cumulée</th>
            </tr>
          </thead>
          <tbody>
            {run.rounds.map((round, index) => (
              <tr key={round.round} className="border-t border-border">
                <th scope="row" className="px-3 py-2">Tour {round.round}</th>
                <td className="px-3 py-2">{ROUND_KIND_LABELS[round.kind]}</td>
                <td className="px-3 py-2 text-right">{formatNumber(round.participants)}</td>
                <td className="px-3 py-2 text-right">{formatNumber(round.assigned)}</td>
                <td className="px-3 py-2 text-right">{share(round.assigned, run.studentCount)}</td>
                <td className="px-3 py-2 text-right">{share(cumulative[index], run.studentCount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-border">
              <th scope="row" className="px-3 py-2">{run.nextRound ? "À ce stade" : "Fin"}</th>
              <td className="px-3 py-2">Non affectés</td>
              <td className="px-3 py-2 text-right">—</td>
              <td className="px-3 py-2 text-right">{formatNumber(unassigned)}</td>
              <td className="px-3 py-2 text-right">{share(unassigned, run.studentCount)}</td>
              <td className="px-3 py-2 text-right">—</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <h3 className="mt-8 text-lg">Détail de chaque tour</h3>
      <div className="mt-3 space-y-3">
        {run.rounds.map((round) => (
          <RoundDetail key={round.round} round={round} />
        ))}
      </div>
    </section>
  )
}

function RoundDetail({ round }: { round: ApiRoundSummary }) {
  const absent = round.unassignedBefore - round.participants
  const figures: [string, string][] = [
    ["Sans affectation au début du tour", formatNumber(round.unassignedBefore)],
    ["Participants", formatNumber(round.participants)],
    ["Affectés", `${formatNumber(round.assigned)} (${share(round.assigned, round.participants)} des participants)`],
    ["Places libres au début du tour", formatNumber(round.seatsBefore)],
    ["Places libres à la fin du tour", formatNumber(round.seatsBefore - round.assigned)],
  ]

  return (
    <details className="rounded-xl border border-border">
      <summary className="min-h-12 cursor-pointer rounded-xl px-4 py-3 font-semibold">
        Tour {round.round} : {ROUND_KIND_LABELS[round.kind]}, {plural(round.assigned, "étudiant")}{" "}
        {round.assigned > 1 ? "affectés" : "affecté"}
      </summary>
      <div className="border-t border-border px-4 py-4">
        <p className="max-w-3xl">{ROUND_KIND_DESCRIPTIONS[round.kind]}</p>
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {figures.map(([label, value]) => (
            <div key={label} className="rounded-lg bg-surface p-3">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-semibold">{value}</dd>
            </div>
          ))}
        </dl>

        {round.kind === "NEW_WISHES" && absent > 0 && (
          <p className="mt-4 max-w-3xl">
            {plural(absent, "étudiant")} sans affectation {absent > 1 ? "n’ont" : "n’a"} pas participé : aucune université ayant encore
            des places ne correspondait à {absent > 1 ? "leur" : "son"} profil, ou {absent > 1 ? "ils sont écartés" : "il est écarté"} par
            un seuil éliminatoire.
          </p>
        )}
        {(round.kind === "REMAINING_SEATS" || round.kind === "ELIMINATED_STUDENTS") && (
          <p className="mt-4 max-w-3xl">
            {plural(round.outsideConditions, "étudiant")} {round.outsideConditions > 1 ? "ont" : "a"} reçu une place sans remplir toutes
            les conditions d’accès de l’université (GPA ou niveau d’anglais) : il ne restait plus de place dans une université dont{" "}
            {round.outsideConditions > 1 ? "ils remplissent" : "il remplit"} les conditions.
          </p>
        )}

        {round.rankDistribution.length > 0 && (
          <table className="mt-4 w-full max-w-md border-collapse text-left text-sm">
            <caption className="text-left font-semibold">Tour {round.round} : affectés selon le rang du vœu obtenu</caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-2">Rang du vœu</th>
                <th scope="col" className="py-2 text-right">Étudiants</th>
                <th scope="col" className="py-2 text-right">Part des affectés du tour</th>
              </tr>
            </thead>
            <tbody>
              {round.rankDistribution.map(({ rank, count }) => (
                <tr key={rank} className="border-b border-border">
                  <th scope="row" className="py-2 font-normal">Vœu n° {rank}</th>
                  <td className="py-2 text-right">{formatNumber(count)}</td>
                  <td className="py-2 text-right">{share(count, round.assigned)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </details>
  )
}
