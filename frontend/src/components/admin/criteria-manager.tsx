"use client"

import { useEffect, useId, useRef, useState } from "react"

import { buttonVariants } from "@/components/ui/button"
import { TrashIcon } from "@/components/ui/icons"
import { CONTROL, ERROR, HINT, LABEL } from "@/components/ui/form"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { DATA_TYPE_LABELS, formatNumber } from "@/lib/admin"
import type { ApiUser } from "@/lib/admin-types"
import { apiFetch, ApiError } from "@/lib/api-client"
import { criterionLabel } from "@/lib/student"
import type { ApiCriterion } from "@/lib/types"
import { useApi } from "@/lib/use-api"

/*
 * Critères du moteur de règles (sujet : « ajouter un nouveau critère sans modifier le code »).
 * Un critère ajouté ici devient utilisable dans les règles, puis on saisit ses valeurs par étudiant.
 */
export function CriteriaManager() {
  const criteria = useApi<ApiCriterion[]>("/criteria")
  const [message, setMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [valuesFor, setValuesFor] = useState<ApiCriterion | null>(null)

  const act = async (label: string, run: () => Promise<unknown>) => {
    setMessage(null)
    setActionError(null)
    try {
      await run()
      setMessage(label)
      criteria.reload()
    } catch (error) {
      setActionError(error instanceof ApiError ? error.message : ApiError.frenchMessage(0))
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1>Critères</h1>
      <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
        Les critères servent au calcul du score dans les règles d’affectation. Ajoutez-en un (projet
        personnel, absences…), saisissez ses valeurs, puis utilisez-le dans une configuration de règles.
      </p>

      <p role="status" className="mt-4 font-semibold text-success">
        {message ?? ""}
      </p>
      {actionError && (
        <p role="alert" className="mt-2 rounded-lg border-2 border-error p-3 text-error">
          {actionError}
        </p>
      )}

      <section aria-labelledby="liste-criteres" className="mt-6">
        <h2 id="liste-criteres">Critères existants</h2>
        {criteria.loading && <LoadingState />}
        {criteria.error && <ErrorState error={criteria.error} onRetry={criteria.reload} />}
        {criteria.data && (
          <div className="relative mt-4 overflow-x-auto rounded-xl border border-border" role="region" tabIndex={0} aria-labelledby="liste-criteres">
            <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
              <caption className="sr-only">Critères du moteur de règles</caption>
              <thead className="bg-surface">
                <tr>
                  <th scope="col" className="px-4 py-3">Critère</th>
                  <th scope="col" className="px-4 py-3">Type</th>
                  <th scope="col" className="px-4 py-3">Bornes</th>
                  <th scope="col" className="px-4 py-3">État</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {criteria.data.map((criterion) => (
                  <tr key={criterion.id} className="border-t border-border align-top">
                    <th scope="row" className="px-4 py-3">
                      <span className="font-semibold">{criterionLabel(criterion)}</span>
                      {criterion.nativeKey && <span className="ml-2 text-xs text-muted-foreground">(natif)</span>}
                      {criterion.description && (
                        <span className="block font-normal text-muted-foreground">{criterion.description}</span>
                      )}
                    </th>
                    <td className="px-4 py-3">{DATA_TYPE_LABELS[criterion.dataType]}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {criterion.dataType === "BOOLEAN"
                        ? "—"
                        : `${criterion.minValue === null ? "−∞" : formatNumber(criterion.minValue)} à ${criterion.maxValue === null ? "+∞" : formatNumber(criterion.maxValue)}`}
                    </td>
                    <td className="px-4 py-3">{criterion.enabled ? "Actif" : "Désactivé"}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {!criterion.nativeKey && (
                          <button
                            type="button"
                            onClick={() => setValuesFor(criterion)}
                            className={buttonVariants({ variant: "outline", size: "sm" })}
                          >
                            Saisir les valeurs<span className="sr-only"> de {criterion.name}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            void act(
                              `${criterion.name} : ${criterion.enabled ? "désactivé" : "activé"}.`,
                              () => apiFetch(`/criteria/${criterion.id}`, { method: "PATCH", body: JSON.stringify({ enabled: !criterion.enabled }) }),
                            )
                          }
                          className={buttonVariants({ variant: "outline", size: "sm" })}
                        >
                          {criterion.enabled ? "Désactiver" : "Activer"}<span className="sr-only"> {criterion.name}</span>
                        </button>
                        {!criterion.nativeKey && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Supprimer le critère « ${criterion.name} » et toutes ses valeurs ?`))
                                void act(`${criterion.name} : supprimé.`, () => apiFetch(`/criteria/${criterion.id}`, { method: "DELETE" }))
                            }}
                            className={buttonVariants({ variant: "destructive", size: "sm" })}
                          >
                            <TrashIcon />
                            Supprimer<span className="sr-only"> {criterion.name}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-sm text-muted-foreground">
          Les critères natifs (GPA, TOEIC, IELTS) ne peuvent pas être supprimés, seulement désactivés.
        </p>
      </section>

      {valuesFor && (
        <CriterionValuesForm
          key={valuesFor.id}
          criterion={valuesFor}
          onClose={() => setValuesFor(null)}
        />
      )}

      <NewCriterionForm onCreated={(name) => { setMessage(`Critère « ${name} » créé. Saisissez maintenant ses valeurs.`); criteria.reload() }} />
    </div>
  )
}

type NewErrors = { name?: string; bounds?: string }

function NewCriterionForm({ onCreated }: { onCreated: (name: string) => void }) {
  const id = useId()
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [dataType, setDataType] = useState<ApiCriterion["dataType"]>("INTEGER")
  const [min, setMin] = useState("")
  const [max, setMax] = useState("")
  const [errors, setErrors] = useState<NewErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const found: NewErrors = {}
    if (!name.trim()) found.name = "Saisissez un nom, par exemple « Projet personnel »."
    const minValue = dataType === "BOOLEAN" || min.trim() === "" ? null : Number(min)
    const maxValue = dataType === "BOOLEAN" || max.trim() === "" ? null : Number(max)
    if ((minValue !== null && Number.isNaN(minValue)) || (maxValue !== null && Number.isNaN(maxValue)))
      found.bounds = "Les bornes doivent être des nombres, par exemple 0 et 20."
    else if (minValue !== null && maxValue !== null && minValue > maxValue)
      found.bounds = "La borne minimale doit être inférieure ou égale à la borne maximale."
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length > 0) return
    setPending(true)
    try {
      await apiFetch("/criteria", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), description: description.trim(), dataType, minValue, maxValue, enabled: true }),
      })
      onCreated(name.trim())
      setName("")
      setDescription("")
      setMin("")
      setMax("")
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.status === 409
          ? "Un critère porte déjà ce nom. Choisissez-en un autre."
          : error instanceof ApiError
            ? error.message
            : ApiError.frenchMessage(0),
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby="nouveau-critere" className="mt-12 rounded-xl border border-border p-6">
      <h2 id="nouveau-critere" className="text-xl">
        Ajouter un critère
      </h2>
      <form noValidate onSubmit={onSubmit} aria-busy={pending} className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className={LABEL}>Nom</label>
          <input
            id={`${id}-name`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? `${id}-name-error` : undefined}
            className={CONTROL}
          />
          {errors.name && <p id={`${id}-name-error`} className={ERROR}>Erreur : {errors.name}</p>}
        </div>
        <div>
          <label htmlFor={`${id}-type`} className={LABEL}>Type de valeur</label>
          <select id={`${id}-type`} value={dataType} onChange={(event) => setDataType(event.target.value as ApiCriterion["dataType"])} className={CONTROL}>
            {(Object.keys(DATA_TYPE_LABELS) as ApiCriterion["dataType"][]).map((type) => (
              <option key={type} value={type}>{DATA_TYPE_LABELS[type]}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label htmlFor={`${id}-description`} className={LABEL}>Description</label>
          <input id={`${id}-description`} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} className={CONTROL} />
          <p className={HINT}>Par exemple : « Nombre de demi-journées d’absence injustifiée ».</p>
        </div>
        {dataType !== "BOOLEAN" && (
          <>
            <div>
              <label htmlFor={`${id}-min`} className={LABEL}>Valeur minimale (facultatif)</label>
              <input id={`${id}-min`} type="number" step="any" value={min} onChange={(event) => setMin(event.target.value)} aria-invalid={Boolean(errors.bounds)} aria-describedby={errors.bounds ? `${id}-bounds-error` : undefined} className={CONTROL} />
            </div>
            <div>
              <label htmlFor={`${id}-max`} className={LABEL}>Valeur maximale (facultatif)</label>
              <input id={`${id}-max`} type="number" step="any" value={max} onChange={(event) => setMax(event.target.value)} aria-invalid={Boolean(errors.bounds)} aria-describedby={errors.bounds ? `${id}-bounds-error` : undefined} className={CONTROL} />
            </div>
            {errors.bounds && <p id={`${id}-bounds-error`} className={`${ERROR} md:col-span-2`}>Erreur : {errors.bounds}</p>}
          </>
        )}
        {formError && <p role="alert" className="rounded-lg border-2 border-error p-3 text-error md:col-span-2">{formError}</p>}
        <div className="md:col-span-2">
          <button type="submit" disabled={pending} className={buttonVariants()}>
            {pending ? "Création…" : "Ajouter le critère"}
          </button>
        </div>
      </form>
    </section>
  )
}

/** « oui », « true », « 1 » → 1 ; « non », « false », « 0 » → 0 */
function parseValue(raw: string, criterion: ApiCriterion): number | boolean | null {
  const text = raw.trim().toLowerCase().replace(",", ".")
  if (criterion.dataType === "BOOLEAN") {
    if (["oui", "true", "1", "vrai"].includes(text)) return true
    if (["non", "false", "0", "faux"].includes(text)) return false
    return null
  }
  const value = Number(text)
  if (text === "" || Number.isNaN(value)) return null
  if (criterion.dataType === "INTEGER" && !Number.isInteger(value)) return null
  if (criterion.minValue !== null && value < criterion.minValue) return null
  if (criterion.maxValue !== null && value > criterion.maxValue) return null
  return value
}

function CriterionValuesForm({ criterion, onClose }: { criterion: ApiCriterion; onClose: () => void }) {
  const id = useId()
  const users = useApi<ApiUser[]>("/users")
  const [text, setText] = useState("")
  const [problems, setProblems] = useState<string[]>([])
  const [result, setResult] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)

  // À l'ouverture, le focus va sur ce bloc (il apparaît plus bas dans la page)
  useEffect(() => titleRef.current?.focus(), [])

  const expected =
    criterion.dataType === "BOOLEAN"
      ? "oui ou non"
      : `un nombre${criterion.dataType === "INTEGER" ? " entier" : ""}${criterion.minValue !== null ? ` d’au moins ${formatNumber(criterion.minValue)}` : ""}${criterion.maxValue !== null ? ` et d’au plus ${formatNumber(criterion.maxValue)}` : ""}`

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!users.data) return
    const byEmail = new Map(users.data.filter((u) => u.student).map((u) => [u.email.toLowerCase(), u.student!.id]))
    const values: { studentId: string; value: number | boolean }[] = []
    const found: string[] = []
    text.split(/\r?\n/).forEach((line, index) => {
      if (!line.trim()) return
      const [email = "", raw = ""] = line.split(/[;,\t]/)
      const studentId = byEmail.get(email.trim().toLowerCase())
      const value = parseValue(raw, criterion)
      if (!studentId) found.push(`Ligne ${index + 1} : aucun étudiant avec l’adresse « ${email.trim()} ».`)
      else if (value === null) found.push(`Ligne ${index + 1} : « ${raw.trim()} » n’est pas valide, attendu ${expected}.`)
      else values.push({ studentId, value })
    })
    if (values.length === 0 && found.length === 0) found.push("Collez au moins une ligne « e-mail ; valeur ».")
    setProblems(found)
    setResult(null)
    if (found.length > 0) return
    setPending(true)
    try {
      const saved = await apiFetch<{ count: number }>(`/criteria/${criterion.id}/values`, {
        method: "PUT",
        body: JSON.stringify({ values }),
      })
      setResult(`${saved.count} valeur${saved.count > 1 ? "s" : ""} enregistrée${saved.count > 1 ? "s" : ""} pour « ${criterion.name} ».`)
    } catch (error) {
      setProblems([error instanceof ApiError ? error.message : ApiError.frenchMessage(0)])
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby={`${id}-titre`} className="mt-10 rounded-xl border-2 border-navy p-6">
      <h2 id={`${id}-titre`} ref={titleRef} tabIndex={-1} className="text-xl">
        Valeurs du critère « {criterion.name} »
      </h2>
      <p className="mt-2">
        Une ligne par étudiant : l’adresse e-mail, un point-virgule, puis la valeur ({expected}). Les
        étudiants absents de la liste gardent leur valeur actuelle.
      </p>
      {users.loading && <LoadingState label="Chargement des étudiants…" />}
      {users.error && <ErrorState error={users.error} onRetry={users.reload} />}
      <form noValidate onSubmit={onSubmit} aria-busy={pending} className="mt-4">
        <label htmlFor={`${id}-values`} className={LABEL}>Valeurs</label>
        <textarea
          id={`${id}-values`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={8}
          placeholder={"student1@eccsys.com;12\nstudent2@eccsys.com;3"}
          aria-invalid={problems.length > 0}
          aria-describedby={problems.length > 0 ? `${id}-problems` : undefined}
          className="w-full rounded-md border border-input bg-background p-3 font-mono text-sm"
        />
        {problems.length > 0 && (
          <div id={`${id}-problems`} role="alert" className="mt-2 rounded-lg border-2 border-error p-3 text-sm text-error">
            <p className="font-semibold">Aucune valeur n’a été enregistrée :</p>
            <ul className="mt-1 list-disc pl-5">
              {problems.slice(0, 10).map((problem) => <li key={problem}>{problem}</li>)}
            </ul>
            {problems.length > 10 && <p className="mt-1">… et {problems.length - 10} autres lignes à corriger.</p>}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending || !users.data} className={buttonVariants()}>
            {pending ? "Enregistrement…" : "Enregistrer les valeurs"}
          </button>
          <button type="button" onClick={onClose} className={buttonVariants({ variant: "outline" })}>
            Fermer
          </button>
          <p role="status" className="font-semibold text-success">{result ?? ""}</p>
        </div>
      </form>
    </section>
  )
}
