"use client"

import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { countryLabel, slugify } from "@/lib/destinations"
import { formatScore, WISH_OUTCOME_LABELS, WISH_REASON_LABELS } from "@/lib/student"
import type { ApiMyAssignment } from "@/lib/types"
import { useApi } from "@/lib/use-api"
import { cn } from "@/lib/utils"

const dateFormatter = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" })

/* Contour et libellé de chaque issue : le sens est porté par le texte, la couleur ne fait qu'appuyer */
/* Motifs pour lesquels la comparaison avec le score du dernier admis explique le résultat */
const SCORE_REASONS = new Set(["CAPACITY_REACHED", "TIE_BREAK_LOST", "FILLED_IN_EARLIER_ROUND"])

/** « le vœu n° 1 », « les vœux n° 1 et 2 », « les vœux n° 1 à 3 » */
function previousWishes(rank: number) {
  if (rank === 2) return "le vœu n° 1 n’a pas été obtenu"
  if (rank === 3) return "les vœux n° 1 et 2 n’ont pas été obtenus"
  return `les vœux n° 1 à ${rank - 1} n’ont pas été obtenus`
}

const OUTCOME_STYLE = {
  OBTAINED: "border-success",
  NOT_OBTAINED: "border-error",
  NOT_NEEDED: "border-border",
} as const

export function AssignmentResult() {
  const { data, error, loading, reload } = useApi<ApiMyAssignment>("/me/assignment")

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1>Mon résultat</h1>
      <div className="mt-6">
        {loading && <LoadingState label="Chargement de votre résultat…" />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && <ResultContent data={data} />}
      </div>
    </div>
  )
}

function ResultContent({ data }: { data: ApiMyAssignment }) {
  if (data.status === "NOT_PUBLISHED") {
    return (
      <div className="rounded-xl border border-border bg-surface p-6">
        <p className="text-lg">Les résultats ne sont pas encore publiés.</p>
        <p className="mt-2 text-muted-foreground">
          D’ici là, vous pouvez encore modifier vos vœux. Après la publication, chaque résultat est
          expliqué ici, vœu par vœu.
        </p>
        <Link href="/etudiant/voeux" className={`${buttonVariants({ variant: "outline" })} mt-4`}>
          Voir mes vœux
        </Link>
      </div>
    )
  }

  const wishes = [...data.wishes].sort((a, b) => a.rank - b.rank)
  const assignedRank = data.assignment?.rank

  return (
    <>
      <section aria-labelledby="affectation-titre" className="rounded-xl border-2 border-navy p-6">
        <h2 id="affectation-titre" className="text-xl">
          {data.assignment ? "Votre affectation" : "Aucune affectation"}
        </h2>
        {data.assignment ? (
          <p className="mt-3 text-lg">
            Vous êtes affecté·e à <strong>{data.assignment.university.name}</strong> ({data.assignment.university.city},{" "}
            {countryLabel(data.assignment.university.country)}), votre vœu n° {data.assignment.rank}.
          </p>
        ) : (
          <p className="mt-3 text-lg">Aucun de vos 5 vœux n’a pu être retenu. Le détail est expliqué ci-dessous.</p>
        )}
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {data.score !== null && (
            <div>
              <dt className="inline text-muted-foreground">Votre score : </dt>
              <dd className="inline font-semibold">{formatScore(data.score)}</dd>
            </div>
          )}
          {data.publishedAt && (
            <div>
              <dt className="inline text-muted-foreground">Publié le : </dt>
              <dd className="inline">{dateFormatter.format(new Date(data.publishedAt))}</dd>
            </div>
          )}
        </dl>
        {data.assignment && (
          <Link
            href={`/destinations/${slugify(data.assignment.university.name)}`}
            className={`${buttonVariants({ variant: "outline" })} mt-4`}
          >
            Voir la fiche de {data.assignment.university.name}
          </Link>
        )}
      </section>

      <section aria-labelledby="explication-titre" className="mt-10">
        <h2 id="explication-titre">Explication, vœu par vœu</h2>
        <p className="mt-2 text-muted-foreground">
          {assignedRank && assignedRank > 1
            ? `Vos vœux sont examinés dans l’ordre. Voici pourquoi ${previousWishes(assignedRank)}, et pourquoi le vœu n° ${assignedRank} l’a été.`
            : assignedRank === 1
              ? "Vous avez obtenu votre premier vœu : les vœux suivants n’ont pas eu besoin d’être examinés."
              : "Vos vœux sont examinés dans l’ordre. Voici pourquoi chacun n’a pas été obtenu."}
        </p>

        <ol className="mt-6 space-y-4">
          {wishes.map((wish) => (
            <li key={wish.rank} className={cn("rounded-xl border-2 p-5", OUTCOME_STYLE[wish.outcome])}>
              <h3 className="text-lg">
                Vœu n° {wish.rank} : {wish.university.name}
              </h3>
              <p className="mt-1 font-semibold">{WISH_OUTCOME_LABELS[wish.outcome]}</p>

              {wish.outcome === "NOT_NEEDED" && (
                <p className="mt-2 text-muted-foreground">
                  Vous aviez déjà obtenu un vœu mieux classé : celui-ci n’a pas été examiné.
                </p>
              )}
              {wish.outcome === "OBTAINED" && (
                <p className="mt-2">
                  Vous remplissiez les conditions et votre score vous plaçait parmi les candidats retenus.
                </p>
              )}
              {wish.reasons.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {wish.reasons.map((reason) => (
                    <li key={reason}>{WISH_REASON_LABELS[reason]}</li>
                  ))}
                </ul>
              )}
              {wish.cutoffScore !== null &&
                data.score !== null &&
                (wish.outcome === "OBTAINED" || wish.reasons.some((reason) => SCORE_REASONS.has(reason))) && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Score du dernier candidat retenu : {formatScore(wish.cutoffScore)} · votre score :{" "}
                  {formatScore(data.score)}
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}
