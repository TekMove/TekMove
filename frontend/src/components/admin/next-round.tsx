"use client"

import Link from "next/link"
import { useLayoutEffect, useRef, useState } from "react"

import { buttonVariants } from "@/components/ui/button"
import { ROUND_KIND_DESCRIPTIONS, ROUND_KIND_LABELS, formatNumber } from "@/lib/admin"
import type { ApiAssignmentRun } from "@/lib/admin-types"
import { apiFetch, ApiError } from "@/lib/api-client"

const assignedLabel = (count: number) => `${formatNumber(count)} étudiant${count > 1 ? "s" : ""} affecté${count > 1 ? "s" : ""}`
const unassignedLabel = (count: number) =>
  count > 1 ? `${formatNumber(count)} étudiants sont sans affectation` : `${count} étudiant est sans affectation`

type Props = {
  run: ApiAssignmentRun
  onPlayed: (run: ApiAssignmentRun) => void
  /** Le tour a déjà été lancé ailleurs : la page doit relire la simulation */
  onOutdated: () => void
}

/*
 * Les tours se lancent un par un : bilan du dernier tour, description du suivant et bouton qui le lance.
 * Quand il ne reste aucun tour, la simulation est terminée et peut être publiée.
 */
export function NextRound({ run, onPlayed, onOutdated }: Props) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const unassigned = run.studentCount - run.successfulAssignments
  const last = run.rounds.at(-1)
  const next = run.rounds.length + 1

  // Next garde la page visitée montée mais cachée : une erreur passée ne doit pas réapparaître au retour
  useLayoutEffect(() => () => setError(null), [])

  const launch = async () => {
    setError(null)
    setPending(true)
    try {
      onPlayed(await apiFetch<ApiAssignmentRun>(`/assignment-runs/${run.id}/rounds`, { method: "POST" }))
      // Le titre donne le bilan du tour : il est lu par les lecteurs d'écran, et le bouton suivant vient juste après
      requestAnimationFrame(() => titleRef.current?.focus())
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError("Ce tour vient d’être lancé depuis une autre page : la simulation a été rechargée.")
        onOutdated()
      } else {
        setError(err instanceof ApiError ? err.message : ApiError.frenchMessage(0))
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby="prochain-tour-titre" className="mt-8 rounded-xl border-2 border-navy p-6">
      <h2 id="prochain-tour-titre" ref={titleRef} tabIndex={-1} className="text-xl">
        {last ? `Tour ${last.round} terminé : ${assignedLabel(last.assigned)}` : "Aucun tour joué"}
      </h2>

      {run.nextRound ? (
        <>
          <p className="mt-2 max-w-3xl">
            {unassignedLabel(unassigned)} sur {formatNumber(run.studentCount)}. Les étudiants affectés à ce tour sont listés plus
            bas ; leur affectation ne changera plus.
          </p>
          <h3 className="mt-5 text-lg">Tour {next} : {ROUND_KIND_LABELS[run.nextRound]}</h3>
          <p className="mt-2 max-w-3xl">{ROUND_KIND_DESCRIPTIONS[run.nextRound]}</p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button type="button" disabled={pending} aria-busy={pending} onClick={() => void launch()} className={buttonVariants({ size: "lg" })}>
              {pending ? "Calcul en cours…" : `Lancer le tour ${next}`}
            </button>
            {pending && <p role="status">Calcul du tour {next} en cours…</p>}
          </div>
        </>
      ) : (
        <p className="mt-2 max-w-3xl">
          {unassigned > 0
            ? `Il ne reste aucun tour à lancer : ${unassignedLabel(unassigned)}.`
            : "Il ne reste aucun tour à lancer : tous les étudiants sont affectés."}{" "}
          {run.publishedAt ? (
            "Cette simulation est publiée : les étudiants voient leur résultat."
          ) : (
            <>
              Vous pouvez publier cette simulation depuis la{" "}
              <Link href="/admin/simulations" className="link">liste des simulations</Link>.
            </>
          )}
        </p>
      )}
      {error && <p role="alert" className="mt-4 rounded-lg border-2 border-error p-3 text-error">{error}</p>}
    </section>
  )
}
