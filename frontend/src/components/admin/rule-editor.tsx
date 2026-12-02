"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useId, useRef, useState } from "react"

import { buttonVariants } from "@/components/ui/button"
import { CONTROL, ERROR, HINT, LABEL } from "@/components/ui/form"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { DIRECTION_LABELS, OPERATOR_LABELS } from "@/lib/admin"
import type { ApiRuleConfiguration, BonusOperator, TieBreakDirection } from "@/lib/admin-types"
import { apiFetch, ApiError } from "@/lib/api-client"
import { rowKey, toBody, toForm, type RuleForm } from "@/lib/rules"
import { criterionLabel } from "@/lib/student"
import type { ApiCriterion } from "@/lib/types"
import { useApi } from "@/lib/use-api"

/*
 * Éditeur de configuration de règles.
 * - `id` fourni : modification (PATCH, qui crée une nouvelle version) ;
 * - sinon : création (POST), éventuellement à partir d'une copie (?depuis=<id>).
 */
export function RuleEditor({ id }: { id?: string }) {
  const sourceId = useSearchParams().get("depuis")
  const configId = id ?? sourceId
  const criteria = useApi<ApiCriterion[]>("/criteria")
  const source = useApi<ApiRuleConfiguration>(configId ? `/rules/${configId}` : null)

  const title = id ? "Modifier la configuration" : "Nouvelle configuration"
  const ready = criteria.data && (!configId || source.data)

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <nav aria-label="Fil d’Ariane" className="text-sm">
        <Link href="/admin/regles" className="link">Règles d’affectation</Link>
        <span aria-hidden="true"> ›</span> <span aria-current="page">{title}</span>
      </nav>
      <h1 className="mt-3">{title}</h1>
      <div className="mt-6">
        {(criteria.loading || source.loading) && <LoadingState label="Chargement de la configuration…" />}
        {criteria.error && <ErrorState error={criteria.error} onRetry={criteria.reload} />}
        {source.error && <ErrorState error={source.error} onRetry={source.reload} />}
        {ready && (
          <RuleFormView
            id={id}
            initial={toForm(criteria.data!, source.data, Boolean(sourceId && !id))}
            criteria={criteria.data!}
            version={id ? source.data?.version : undefined}
            historical={id ? source.data?.isHistorical : false}
          />
        )}
      </div>
    </div>
  )
}

type FormViewProps = {
  id?: string
  initial: RuleForm
  criteria: ApiCriterion[]
  version?: number
  historical?: boolean
}

function RuleFormView({ id, initial, criteria, version, historical }: FormViewProps) {
  const uid = useId()
  const router = useRouter()
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)

  const byId = new Map(criteria.map((c) => [c.id, c]))
  const label = (criterionId: string) => {
    const c = byId.get(criterionId)
    return c ? `${criterionLabel(c)}${c.enabled ? "" : " (désactivé)"}` : "Critère"
  }
  const set = (patch: Partial<RuleForm>) => setForm((f) => ({ ...f, ...patch }))
  const fieldId = (key: string) => `${uid}-${key}`

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const { body, errors: found } = toBody(form)
    setErrors(found)
    setFormError(null)
    if (!body) {
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setPending(true)
    try {
      await apiFetch<ApiRuleConfiguration>(id ? `/rules/${id}` : "/rules", {
        method: id ? "PATCH" : "POST",
        body: JSON.stringify(body),
      })
      router.push("/admin/regles")
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.status === 409
          ? "Cette version n’est plus la plus récente : rechargez la page avant de modifier."
          : error instanceof ApiError
            ? `${error.message} (${error.detail})`
            : ApiError.frenchMessage(0),
      )
      requestAnimationFrame(() => summaryRef.current?.focus())
      setPending(false)
    }
  }

  const errorEntries = Object.entries(errors)
  const describe = (key: string, hint?: string) => (errors[key] ? fieldId(`${key}-error`) : hint)

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending} className="space-y-10">
      {historical && (
        <p role="note" className="rounded-lg border-2 border-error p-4">
          Cette version n’est plus en vigueur : elle ne peut pas être modifiée.
        </p>
      )}
      {version !== undefined && !historical && (
        <p className="rounded-lg border border-border bg-surface p-4">
          Version actuelle : {version}. L’enregistrement créera la version {version + 1} ; la version {version} reste
          disponible pour rejouer les simulations qui l’ont utilisée.
        </p>
      )}

      {(errorEntries.length > 0 || formError) && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-lg border-2 border-error p-4 text-error">
          <p className="font-semibold">La configuration n’a pas été enregistrée :</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {errorEntries.map(([key, message]) => (
              <li key={key}>
                <a href={`#${fieldId(key)}`} className="underline">{message}</a>
              </li>
            ))}
            {formError && <li>{formError}</li>}
          </ul>
        </div>
      )}

      <section aria-labelledby={fieldId("general")} className="grid grid-cols-1 gap-5">
        <h2 id={fieldId("general")} className="text-xl">Présentation</h2>
        <div>
          <label htmlFor={fieldId("name")} className={LABEL}>Nom</label>
          <input
            id={fieldId("name")}
            value={form.name}
            maxLength={100}
            onChange={(event) => set({ name: event.target.value })}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={describe("name")}
            className={CONTROL}
          />
          {errors.name && <p id={fieldId("name-error")} className={ERROR}>Erreur : {errors.name}</p>}
        </div>
        <div>
          <label htmlFor={fieldId("description")} className={LABEL}>Description (facultatif)</label>
          <textarea
            id={fieldId("description")}
            value={form.description}
            maxLength={1000}
            rows={2}
            onChange={(event) => set({ description: event.target.value })}
            className="w-full rounded-md border border-input bg-background p-3"
          />
        </div>
      </section>

      <fieldset id={fieldId("weights")} tabIndex={-1} aria-describedby={fieldId("weights-hint")}>
        <legend className="font-heading text-xl font-bold text-navy">Pondérations et seuils éliminatoires</legend>
        <p id={fieldId("weights-hint")} className={HINT}>
          Le score est la somme des valeurs pondérées. Un étudiant sous le seuil minimal (ou au-dessus du
          seuil maximal) d’un critère est écarté. Un malus fait baisser le score quand la valeur augmente
          (absences, par exemple).
        </p>
        {errors.weights && <p className={ERROR}>Erreur : {errors.weights}</p>}
        <ul role="list" className="mt-4 space-y-3">
          {form.weights.map((w, index) => {
            const update = (patch: Partial<typeof w>) =>
              set({ weights: form.weights.map((row, i) => (i === index ? { ...row, ...patch } : row)) })
            const weightKey = `weight-${w.criterionId}`
            const thresholdKey = `threshold-${w.criterionId}`
            const isBoolean = byId.get(w.criterionId)?.dataType === "BOOLEAN"
            return (
              <li key={w.criterionId} className="rounded-lg border border-border p-4">
                <label className="flex cursor-pointer items-center gap-3 font-semibold">
                  <input type="checkbox" checked={w.used} onChange={(event) => update({ used: event.target.checked })} className="size-5" />
                  {label(w.criterionId)}
                </label>
                {w.used && (
                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor={fieldId(weightKey)} className="mb-1 block text-sm font-semibold">Poids</label>
                      <input
                        id={fieldId(weightKey)}
                        inputMode="decimal"
                        value={w.weight}
                        onChange={(event) => update({ weight: event.target.value })}
                        aria-invalid={Boolean(errors[weightKey])}
                        aria-describedby={describe(weightKey)}
                        className={CONTROL}
                      />
                      {errors[weightKey] && <p id={fieldId(`${weightKey}-error`)} className={ERROR}>Erreur : {errors[weightKey]}</p>}
                    </div>
                    {!isBoolean && (
                      <>
                        <div>
                          <label htmlFor={fieldId(thresholdKey)} className="mb-1 block text-sm font-semibold">Seuil minimal (facultatif)</label>
                          <input
                            id={fieldId(thresholdKey)}
                            inputMode="decimal"
                            value={w.min}
                            onChange={(event) => update({ min: event.target.value })}
                            aria-invalid={Boolean(errors[thresholdKey])}
                            aria-describedby={describe(thresholdKey)}
                            className={CONTROL}
                          />
                        </div>
                        <div>
                          <label htmlFor={fieldId(`${thresholdKey}-max`)} className="mb-1 block text-sm font-semibold">Seuil maximal (facultatif)</label>
                          <input
                            id={fieldId(`${thresholdKey}-max`)}
                            inputMode="decimal"
                            value={w.max}
                            onChange={(event) => update({ max: event.target.value })}
                            aria-invalid={Boolean(errors[thresholdKey])}
                            aria-describedby={describe(thresholdKey)}
                            className={CONTROL}
                          />
                        </div>
                        {errors[thresholdKey] && (
                          <p id={fieldId(`${thresholdKey}-error`)} className={`${ERROR} sm:col-span-3`}>Erreur : {errors[thresholdKey]}</p>
                        )}
                      </>
                    )}
                    <label className="flex cursor-pointer items-center gap-3 sm:col-span-3">
                      <input type="checkbox" checked={w.isPenalty} onChange={(event) => update({ isPenalty: event.target.checked })} className="size-5" />
                      Malus : une valeur plus élevée fait baisser le score
                    </label>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="font-heading text-xl font-bold text-navy">Bonus</legend>
        <p className={HINT}>Points ajoutés au score quand un critère dépasse (ou reste sous) un seuil.</p>
        <ul role="list" className="mt-4 space-y-3">
          {form.bonuses.map((b, index) => {
            const update = (patch: Partial<typeof b>) =>
              set({ bonuses: form.bonuses.map((row, i) => (i === index ? { ...row, ...patch } : row)) })
            const key = `bonus-${b.key}`
            return (
              <li key={b.key} className="rounded-lg border border-border p-4">
                <p className="font-semibold">Bonus n° {index + 1}</p>
                <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-4">
                  <div>
                    <label htmlFor={fieldId(key)} className="mb-1 block text-sm font-semibold">Critère</label>
                    <select
                      id={fieldId(key)}
                      value={b.criterionId}
                      onChange={(event) => update({ criterionId: event.target.value })}
                      aria-invalid={Boolean(errors[key])}
                      aria-describedby={describe(key)}
                      className={CONTROL}
                    >
                      <option value="">Choisir…</option>
                      {criteria.map((c) => <option key={c.id} value={c.id}>{label(c.id)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={fieldId(`${key}-op`)} className="mb-1 block text-sm font-semibold">Condition</label>
                    <select id={fieldId(`${key}-op`)} value={b.operator} onChange={(event) => update({ operator: event.target.value as BonusOperator })} className={CONTROL}>
                      {(Object.keys(OPERATOR_LABELS) as BonusOperator[]).map((op) => <option key={op} value={op}>{OPERATOR_LABELS[op]}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={fieldId(`${key}-threshold`)} className="mb-1 block text-sm font-semibold">Seuil</label>
                    <input id={fieldId(`${key}-threshold`)} inputMode="decimal" value={b.threshold} onChange={(event) => update({ threshold: event.target.value })} aria-invalid={Boolean(errors[key])} className={CONTROL} />
                  </div>
                  <div>
                    <label htmlFor={fieldId(`${key}-points`)} className="mb-1 block text-sm font-semibold">Points ajoutés</label>
                    <input id={fieldId(`${key}-points`)} inputMode="decimal" value={b.points} onChange={(event) => update({ points: event.target.value })} aria-invalid={Boolean(errors[key])} className={CONTROL} />
                  </div>
                </div>
                {errors[key] && <p id={fieldId(`${key}-error`)} className={ERROR}>Erreur : {errors[key]}</p>}
                <button
                  type="button"
                  onClick={() => set({ bonuses: form.bonuses.filter((_, i) => i !== index) })}
                  className={`${buttonVariants({ variant: "ghost", size: "sm" })} mt-2`}
                >
                  Retirer le bonus n° {index + 1}
                </button>
              </li>
            )
          })}
        </ul>
        <button
          type="button"
          onClick={() => set({ bonuses: [...form.bonuses, { key: rowKey(), criterionId: "", operator: "GTE", threshold: "", points: "" }] })}
          className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-3`}
        >
          Ajouter un bonus
        </button>
      </fieldset>

      <fieldset>
        <legend className="font-heading text-xl font-bold text-navy">Départage</legend>
        <p className={HINT}>À score égal, ces critères sont comparés dans l’ordre jusqu’à départager les candidats.</p>
        <ol className="mt-4 space-y-3">
          {form.ties.map((t, index) => {
            const update = (patch: Partial<typeof t>) =>
              set({ ties: form.ties.map((row, i) => (i === index ? { ...row, ...patch } : row)) })
            const move = (delta: number) => {
              const next = [...form.ties]
              ;[next[index], next[index + delta]] = [next[index + delta], next[index]]
              set({ ties: next })
            }
            const key = `tie-${t.key}`
            return (
              <li key={t.key} className="rounded-lg border border-border p-4">
                <p className="font-semibold">Critère de départage n° {index + 1}</p>
                <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor={fieldId(key)} className="mb-1 block text-sm font-semibold">Critère</label>
                    <select
                      id={fieldId(key)}
                      value={t.criterionId}
                      onChange={(event) => update({ criterionId: event.target.value })}
                      aria-invalid={Boolean(errors[key])}
                      aria-describedby={describe(key)}
                      className={CONTROL}
                    >
                      <option value="">Choisir…</option>
                      {criteria.map((c) => <option key={c.id} value={c.id}>{label(c.id)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={fieldId(`${key}-dir`)} className="mb-1 block text-sm font-semibold">Sens</label>
                    <select id={fieldId(`${key}-dir`)} value={t.direction} onChange={(event) => update({ direction: event.target.value as TieBreakDirection })} className={CONTROL}>
                      {(Object.keys(DIRECTION_LABELS) as TieBreakDirection[]).map((d) => <option key={d} value={d}>{DIRECTION_LABELS[d]}</option>)}
                    </select>
                  </div>
                </div>
                {errors[key] && <p id={fieldId(`${key}-error`)} className={ERROR}>Erreur : {errors[key]}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" disabled={index === 0} onClick={() => move(-1)} className={buttonVariants({ variant: "outline", size: "sm" })}>
                    Monter<span className="sr-only"> le critère de départage n° {index + 1}</span>
                  </button>
                  <button type="button" disabled={index === form.ties.length - 1} onClick={() => move(1)} className={buttonVariants({ variant: "outline", size: "sm" })}>
                    Descendre<span className="sr-only"> le critère de départage n° {index + 1}</span>
                  </button>
                  <button type="button" onClick={() => set({ ties: form.ties.filter((_, i) => i !== index) })} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                    Retirer<span className="sr-only"> le critère de départage n° {index + 1}</span>
                  </button>
                </div>
              </li>
            )
          })}
        </ol>
        <button
          type="button"
          disabled={form.ties.length >= 10}
          onClick={() => set({ ties: [...form.ties, { key: rowKey(), criterionId: "", direction: "DESC" }] })}
          className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-3`}
        >
          Ajouter un critère de départage
        </button>
      </fieldset>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || historical} className={buttonVariants({ size: "lg" })}>
          {pending ? "Enregistrement…" : id ? "Enregistrer une nouvelle version" : "Créer la configuration"}
        </button>
        <Link href="/admin/regles" className={buttonVariants({ variant: "outline", size: "lg" })}>
          Annuler
        </Link>
      </div>
    </form>
  )
}
