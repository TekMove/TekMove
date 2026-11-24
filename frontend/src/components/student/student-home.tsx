"use client"

import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { criterionLabel, formatCriterionValue } from "@/lib/student"
import type { ApiMyAssignment, ApiMyWishes, ApiStudentProfile } from "@/lib/types"
import { useApi } from "@/lib/use-api"

const ASSIGNMENT_STATUS = {
  NOT_PUBLISHED: "Les résultats ne sont pas encore publiés.",
  ASSIGNED: "Vous avez obtenu une affectation.",
  UNASSIGNED: "Vous n’avez pas obtenu d’affectation.",
} as const

export function StudentHome() {
  const profile = useApi<ApiStudentProfile>("/me/profile")
  const wishes = useApi<ApiMyWishes>("/me/wishes")
  const assignment = useApi<ApiMyAssignment>("/me/assignment")

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1>Mon profil</h1>

      {profile.loading && <LoadingState label="Chargement de votre profil…" />}
      {profile.error && <ErrorState error={profile.error} onRetry={profile.reload} />}
      {profile.data && (
        <>
          <p className="mt-3 text-lg text-muted-foreground">
            {profile.data.user.name} · {profile.data.user.email}
          </p>

          <section aria-labelledby="dossier-titre" className="mt-8 rounded-xl border border-border p-6">
            <h2 id="dossier-titre" className="text-xl">
              Mon dossier de candidature
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Ces données, fictives et générées pour le projet, servent au calcul de votre score.
            </p>
            <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
              {profile.data.criterionValues.map((value) => (
                <div key={value.id}>
                  <dt className="text-sm text-muted-foreground">{criterionLabel(value.criterion)}</dt>
                  <dd className="text-xl font-semibold">{formatCriterionValue(value.criterion, value.value)}</dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      )}

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <section aria-labelledby="voeux-resume" className="rounded-xl border border-border p-6">
          <h2 id="voeux-resume" className="text-xl">
            Mes vœux
          </h2>
          {wishes.loading && <LoadingState />}
          {wishes.error && <ErrorState error={wishes.error} onRetry={wishes.reload} />}
          {wishes.data && (
            <>
              <p className="mt-2">
                {wishes.data.wishes.length} vœu{wishes.data.wishes.length > 1 ? "x" : ""} sur 5
                {wishes.data.locked ? " · résultats publiés, vœux verrouillés" : ""}.
              </p>
              {wishes.data.wishes.length > 0 && (
                <ol className="mt-3 list-decimal space-y-1 pl-5">
                  {[...wishes.data.wishes]
                    .sort((a, b) => a.rank - b.rank)
                    .map((wish) => (
                      <li key={wish.id}>{wish.university.name}</li>
                    ))}
                </ol>
              )}
              <Link href="/etudiant/voeux" className={`${buttonVariants({ variant: "outline" })} mt-4`}>
                {wishes.data.locked ? "Voir mes vœux" : "Modifier mes vœux"}
              </Link>
            </>
          )}
        </section>

        <section aria-labelledby="resultat-resume" className="rounded-xl border border-border p-6">
          <h2 id="resultat-resume" className="text-xl">
            Mon résultat
          </h2>
          {assignment.loading && <LoadingState />}
          {assignment.error && <ErrorState error={assignment.error} onRetry={assignment.reload} />}
          {assignment.data && (
            <>
              <p className="mt-2">{ASSIGNMENT_STATUS[assignment.data.status]}</p>
              {assignment.data.assignment && (
                <p className="mt-2 font-semibold">
                  {assignment.data.assignment.university.name} (vœu n° {assignment.data.assignment.rank})
                </p>
              )}
              {assignment.data.status !== "NOT_PUBLISHED" && (
                <Link href="/etudiant/resultat" className={`${buttonVariants({ variant: "outline" })} mt-4`}>
                  Voir l’explication
                </Link>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
