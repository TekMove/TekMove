"use client"

import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { countryLabel, slugify } from "@/lib/destinations"
import { formatScore, ROUND_EXPLANATIONS, ROUND_TITLES, WISH_OUTCOME_LABELS, WISH_REASON_LABELS } from "@/lib/student"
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

type Assignment = NonNullable<ApiMyAssignment["assignment"]>
type RoundKind = Assignment["kind"]

/** Fin de la phrase « Vous êtes affecté·e à … » selon le tour de l'affectation */
function assignmentDetail({ kind, rank, round }: Assignment) {
  if (kind === "INITIAL_WISHES") return `, votre vœu n° ${rank}.`
  if (kind === "NEW_WISHES") return `, au tour ${round}, grâce à de nouveaux vœux (vœu n° ${rank} de ce tour).`
  if (kind === "REMAINING_SEATS") return `, au tour ${round}, lors de la répartition sur les places restantes.`
  return `, au tour ${round}, sur une place restée libre après l’affectation des autres étudiants.`
}

/* Tours de placement : une place attribuée sans vœu, au plus près des conditions d'accès */
const isPlacement = (kind: RoundKind) => kind === "REMAINING_SEATS" || kind === "ELIMINATED_STUDENTS"

function introduction(assignment: ApiMyAssignment["assignment"]) {
  if (!assignment) return "Vos vœux sont examinés dans l’ordre. Voici pourquoi chacun n’a pas été obtenu."
  if (assignment.kind !== "INITIAL_WISHES")
    return `Aucun de vos vœux n’a pu être retenu au tour 1. Voici pourquoi, tour par tour, jusqu’à votre affectation au tour ${assignment.round}.`
  if (assignment.rank === 1) return "Vous avez obtenu votre premier vœu : les vœux suivants n’ont pas eu besoin d’être examinés."
  return `Vos vœux sont examinés dans l’ordre. Voici pourquoi ${previousWishes(assignment.rank ?? 1)}, et pourquoi le vœu n° ${assignment.rank} l’a été.`
}

/** Tours sans participation avant l'affectation : « au tour 2 », « aux tours 2 et 3 », « aux tours 2 à 4 » */
function skippedRounds(skipped: number[], kind: RoundKind) {
  const rounds =
    skipped.length === 1
      ? `au tour ${skipped[0]}`
      : skipped.length === 2
        ? `aux tours ${skipped[0]} et ${skipped[1]}`
        : `aux tours ${skipped[0]} à ${skipped[skipped.length - 1]}`
  if (kind === "ELIMINATED_STUDENTS")
    return `Comme vous n’atteignez pas un seuil éliminatoire, vous n’avez pas participé ${rounds}.`
  return `${rounds.charAt(0).toUpperCase()}${rounds.slice(1)}, aucune université ayant encore des places ne correspondait à votre profil : vous n’avez pas eu de nouveaux vœux.`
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

  const assignment = data.assignment
  const rounds = [...new Set(data.wishes.map((wish) => wish.round))].sort((a, b) => a - b)
  const skipped = assignment
    ? Array.from({ length: Math.max(assignment.round - 2, 0) }, (_, index) => index + 2).filter((round) => !rounds.includes(round))
    : []
  const kindOf = (round: number): RoundKind =>
    assignment?.round === round ? assignment.kind : round === 1 ? "INITIAL_WISHES" : "NEW_WISHES"

  return (
    <>
      <section aria-labelledby="affectation-titre" className="rounded-xl border-2 border-navy p-6">
        <h2 id="affectation-titre" className="text-xl">
          {assignment ? "Votre affectation" : "Aucune affectation"}
        </h2>
        {assignment ? (
          <p className="mt-3 text-lg">
            Vous êtes affecté·e à <strong>{assignment.university.name}</strong> ({assignment.university.city},{" "}
            {countryLabel(assignment.university.country)}){assignmentDetail(assignment)}
          </p>
        ) : (
          <p className="mt-3 text-lg">Aucun de vos vœux n’a pu être retenu. Le détail est expliqué ci-dessous.</p>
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
        {assignment && (
          <Link
            href={`/destinations/${slugify(assignment.university.name)}`}
            className={`${buttonVariants({ variant: "outline" })} mt-4`}
          >
            Voir la fiche de {assignment.university.name}
          </Link>
        )}
      </section>

      <section aria-labelledby="explication-titre" className="mt-10">
        <h2 id="explication-titre">Explication, vœu par vœu</h2>
        <p className="mt-2 text-muted-foreground">{introduction(assignment)}</p>
        {assignment && skipped.length > 0 && <p className="mt-2 text-muted-foreground">{skippedRounds(skipped, assignment.kind)}</p>}

        {rounds.map((round) => {
          const kind = kindOf(round)
          const wishes = data.wishes.filter((wish) => wish.round === round).sort((a, b) => a.rank - b.rank)
          return (
            <section key={round} aria-labelledby={`tour-${round}`} className="mt-8">
              <h3 id={`tour-${round}`} className="text-xl">
                Tour {round} : {ROUND_TITLES[kind]}
              </h3>
              <p className="mt-1 text-muted-foreground">{ROUND_EXPLANATIONS[kind]}</p>
              <ol className="mt-4 space-y-4">
                {wishes.map((wish) => (
                  <li key={wish.rank} className={cn("rounded-xl border-2 p-5", OUTCOME_STYLE[wish.outcome])}>
                    <h4 className="text-lg">
                      {isPlacement(kind) ? "Place attribuée" : `Vœu n° ${wish.rank}`} : {wish.university.name}
                    </h4>
                    <p className="mt-1 font-semibold">{WISH_OUTCOME_LABELS[wish.outcome]}</p>

                    {wish.outcome === "NOT_NEEDED" && (
                      <p className="mt-2 text-muted-foreground">
                        Vous aviez déjà obtenu un vœu mieux classé : celui-ci n’a pas été examiné.
                      </p>
                    )}
                    {wish.outcome === "OBTAINED" && !isPlacement(kind) && (
                      <p className="mt-2">
                        Vous remplissiez les conditions et votre score vous plaçait parmi les candidats retenus.
                      </p>
                    )}
                    {isPlacement(kind) && (
                      <p className="mt-2">
                        {wish.reasons.length > 0
                          ? "Conditions d’accès de cette université que vous ne remplissez pas :"
                          : "Vous remplissez les conditions d’accès de cette université."}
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
          )
        })}
      </section>
    </>
  )
}
