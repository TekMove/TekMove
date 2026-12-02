"use client"

import Link from "next/link"
import { useId, useRef, useState } from "react"

import { buttonVariants } from "@/components/ui/button"
import { CONTROL, ERROR, HINT, LABEL } from "@/components/ui/form"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { SCENARIO_LABELS } from "@/lib/admin"
import type { ApiAssignmentRun, ApiUser, Scenario } from "@/lib/admin-types"
import { apiFetch, ApiError } from "@/lib/api-client"
import { useApi } from "@/lib/use-api"

const MAX_COUNT = 5000

type Errors = { count?: string; seed?: string; confirm?: string }

/*
 * Régénération de la cohorte (POST /api/student/generate) : supprime tous les étudiants, leurs vœux
 * et leurs valeurs de critères, puis en génère de nouveaux. Compte admin, critères et règles conservés.
 */
export function StudentGenerator() {
  const id = useId()
  const users = useApi<ApiUser[]>("/users")
  const runs = useApi<ApiAssignmentRun[]>("/assignment-runs")
  const [count, setCount] = useState("1000")
  const [seed, setSeed] = useState("42")
  const [scenario, setScenario] = useState<Scenario>("BASELINE")
  const [confirmed, setConfirmed] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const summaryRef = useRef<HTMLDivElement>(null)

  const studentCount = users.data?.filter((u) => u.role === "STUDENT").length
  const published = runs.data?.find((run) => run.publishedAt)

  const validate = (): Errors => {
    const found: Errors = {}
    const n = Number(count)
    if (!count.trim() || !Number.isInteger(n) || n < 1 || n > MAX_COUNT)
      found.count = `Saisissez un nombre entier entre 1 et ${MAX_COUNT}, par exemple 1000.`
    const s = Number(seed)
    if (!seed.trim() || !Number.isInteger(s) || s < 0) found.seed = "Saisissez un nombre entier positif, par exemple 42."
    if (!confirmed) found.confirm = "Cochez la case pour confirmer que vous voulez remplacer tous les étudiants."
    return found
  }

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const found = validate()
    setErrors(found)
    setFormError(null)
    setDone(null)
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setPending(true)
    try {
      const result = await apiFetch<{ success: boolean; count: number }>("/student/generate", {
        method: "POST",
        body: JSON.stringify({ count: Number(count), seed: Number(seed), scenario }),
      })
      setDone(
        `${result.count} étudiants générés (graine ${seed}, scénario « ${SCENARIO_LABELS[scenario].label} »).`,
      )
      setConfirmed(false)
      users.reload()
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : ApiError.frenchMessage(0))
      requestAnimationFrame(() => summaryRef.current?.focus())
    } finally {
      setPending(false)
    }
  }

  const errorList = [errors.count, errors.seed, errors.confirm, formError].filter(Boolean)

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1>Étudiants</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        Les étudiants sont fictifs et générés de façon reproductible : la même graine produit
        toujours la même cohorte.
      </p>

      <p className="mt-4 rounded-lg border border-border bg-surface p-4">
        {users.loading ? (
          <LoadingState label="Comptage des étudiants…" />
        ) : users.error ? (
          users.error.message
        ) : (
          <>
            <strong>{studentCount}</strong> étudiants dans la cohorte actuelle.
          </>
        )}
      </p>

      <section aria-labelledby="generer-titre" className="mt-8 rounded-xl border border-border p-6">
        <h2 id="generer-titre" className="text-xl">
          Régénérer les étudiants
        </h2>
        <p className="mt-2">
          Supprime tous les étudiants, leurs vœux et leurs résultats, puis génère une nouvelle
          cohorte. Le compte administrateur, les critères et les règles sont conservés.
        </p>

        {published && (
          <p role="note" className="mt-4 rounded-lg border-2 border-error p-4">
            Une simulation est publiée ({new Date(published.publishedAt!).toLocaleString("fr-FR")}). Après la
            régénération, elle ne correspondrait plus à aucun étudiant : les nouveaux étudiants verraient
            leurs vœux verrouillés et un résultat vide.{" "}
            <Link href="/admin/simulations" className="link">
              Dépubliez-la d’abord
            </Link>
            .
          </p>
        )}

        <form noValidate onSubmit={onSubmit} aria-busy={pending} className="mt-6 space-y-6">
          {errorList.length > 0 && (
            <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-lg border-2 border-error p-4 text-error">
              <p className="font-semibold">La génération n’a pas été lancée :</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {errors.count && (
                  <li>
                    <a href={`#${id}-count`} className="underline">{errors.count}</a>
                  </li>
                )}
                {errors.seed && (
                  <li>
                    <a href={`#${id}-seed`} className="underline">{errors.seed}</a>
                  </li>
                )}
                {errors.confirm && (
                  <li>
                    <a href={`#${id}-confirm`} className="underline">{errors.confirm}</a>
                  </li>
                )}
                {formError && <li>{formError}</li>}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor={`${id}-count`} className={LABEL}>
                Nombre d’étudiants
              </label>
              <input
                id={`${id}-count`}
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_COUNT}
                value={count}
                onChange={(event) => setCount(event.target.value)}
                aria-invalid={Boolean(errors.count)}
                aria-describedby={errors.count ? `${id}-count-error` : `${id}-count-hint`}
                className={CONTROL}
              />
              {errors.count ? (
                <p id={`${id}-count-error`} className={ERROR}>Erreur : {errors.count}</p>
              ) : (
                <p id={`${id}-count-hint`} className={HINT}>Entre 1 et {MAX_COUNT}. Le sujet demande 1000.</p>
              )}
            </div>
            <div>
              <label htmlFor={`${id}-seed`} className={LABEL}>
                Graine (seed)
              </label>
              <input
                id={`${id}-seed`}
                type="number"
                inputMode="numeric"
                min={0}
                value={seed}
                onChange={(event) => setSeed(event.target.value)}
                aria-invalid={Boolean(errors.seed)}
                aria-describedby={errors.seed ? `${id}-seed-error` : `${id}-seed-hint`}
                className={CONTROL}
              />
              {errors.seed ? (
                <p id={`${id}-seed-error`} className={ERROR}>Erreur : {errors.seed}</p>
              ) : (
                <p id={`${id}-seed-hint`} className={HINT}>Même graine, mêmes étudiants.</p>
              )}
            </div>
          </div>

          <fieldset>
            <legend className="font-semibold">Scénario</legend>
            <div className="mt-2 space-y-2">
              {(Object.keys(SCENARIO_LABELS) as Scenario[]).map((value) => (
                <label key={value} className="flex cursor-pointer gap-3 rounded-lg border border-border p-3 has-checked:border-2 has-checked:border-navy">
                  <input
                    type="radio"
                    name={`${id}-scenario`}
                    value={value}
                    checked={scenario === value}
                    onChange={() => setScenario(value)}
                    className="mt-1 size-5 shrink-0"
                  />
                  <span className="min-w-0">
                    <span className="font-semibold">{SCENARIO_LABELS[value].label}</span>
                    <span className="block text-sm text-muted-foreground">{SCENARIO_LABELS[value].description}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label className="flex cursor-pointer gap-3">
              <input
                id={`${id}-confirm`}
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                aria-invalid={Boolean(errors.confirm)}
                aria-describedby={errors.confirm ? `${id}-confirm-error` : undefined}
                className="mt-1 size-5 shrink-0"
              />
              <span>Je comprends que tous les étudiants actuels, leurs vœux et leurs résultats seront supprimés.</span>
            </label>
            {errors.confirm && (
              <p id={`${id}-confirm-error`} className={ERROR}>Erreur : {errors.confirm}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" disabled={pending} className={buttonVariants({ variant: "destructive", size: "lg" })}>
              {pending ? "Génération en cours…" : "Régénérer les étudiants"}
            </button>
            <p role="status" className="font-semibold">
              {pending ? "Génération en cours : cela peut prendre une minute pour 1000 étudiants." : done ?? ""}
            </p>
          </div>
        </form>
      </section>

      {runs.error && <div className="mt-6"><ErrorState error={runs.error} onRetry={runs.reload} /></div>}
    </div>
  )
}
