"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useId, useMemo, useRef, useState } from "react"

import { buttonVariants } from "@/components/ui/button"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { apiFetch, ApiError } from "@/lib/api-client"
import { CONTINENT_LABELS, countryLabel, englishLevelLabel, slugify } from "@/lib/destinations"
import type { ApiContinent, ApiMyWishes, ApiUniversity } from "@/lib/types"
import { useApi } from "@/lib/use-api"

const WISH_COUNT = 5
const CONTINENT_ORDER: ApiContinent[] = ["EUROPE", "ASIA", "AFRICA", "NORTH_AMERICA", "SOUTH_AMERICA", "OCEANIA"]
const collator = new Intl.Collator("fr")
const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 })

/* Charge les universités et les vœux, puis affiche l'éditeur (ou la lecture seule si verrouillé). */
export function WishesEditor() {
  const universities = useApi<ApiUniversity[]>("/universities")
  const wishes = useApi<ApiMyWishes>("/me/wishes")
  const addId = useSearchParams().get("ajout")

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1>Mes vœux</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        Classez 5 universités, de la plus souhaitée (vœu n° 1) à la moins souhaitée. Vos vœux sont
        examinés dans cet ordre : classez-les selon vos vraies préférences.
      </p>

      <div className="mt-8">
        {(universities.loading || wishes.loading) && <LoadingState label="Chargement de vos vœux…" />}
        {universities.error && <ErrorState error={universities.error} onRetry={universities.reload} />}
        {wishes.error && <ErrorState error={wishes.error} onRetry={wishes.reload} />}
        {universities.data && wishes.data && (
          wishes.data.locked ? (
            <LockedWishes wishes={wishes.data} />
          ) : (
            <WishesForm
              universities={universities.data}
              initial={wishes.data}
              addId={addId}
              onSaved={wishes.reload}
            />
          )
        )}
      </div>
    </div>
  )
}

function LockedWishes({ wishes }: { wishes: ApiMyWishes }) {
  return (
    <>
      <p className="rounded-lg border border-border bg-surface p-4">
        Les résultats ont été publiés : vos vœux ne peuvent plus être modifiés.{" "}
        <Link href="/etudiant/resultat" className="link">
          Voir mon résultat
        </Link>
      </p>
      <ol className="mt-6 space-y-2">
        {[...wishes.wishes]
          .sort((a, b) => a.rank - b.rank)
          .map((wish) => (
            <li key={wish.id} className="rounded-lg border border-border p-4">
              <span className="font-semibold">Vœu n° {wish.rank} :</span> {wish.university.name},{" "}
              {wish.university.city} ({countryLabel(wish.university.country)})
            </li>
          ))}
      </ol>
    </>
  )
}

type WishesFormProps = {
  universities: ApiUniversity[]
  initial: ApiMyWishes
  addId: string | null
  onSaved: () => void
}

function initialSlots(initial: ApiMyWishes, addId: string | null, universities: ApiUniversity[]) {
  const slots = Array.from({ length: WISH_COUNT }, (_, index) => initial.wishes.find((w) => w.rank === index + 1)?.universityId ?? "")
  // Arrivée depuis une fiche université (« Ajouter à mes vœux ») : première place libre
  if (addId && universities.some((u) => u.id === addId) && !slots.includes(addId)) {
    const free = slots.indexOf("")
    if (free !== -1) slots[free] = addId
  }
  return slots
}

function WishesForm({ universities, initial, addId, onSaved }: WishesFormProps) {
  const id = useId()
  const [slots, setSlots] = useState(() => initialSlots(initial, addId, universities))
  const [errors, setErrors] = useState<Record<number, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)

  const byId = useMemo(() => new Map(universities.map((u) => [u.id, u])), [universities])
  const grouped = useMemo(
    () =>
      CONTINENT_ORDER.map((continent) => ({
        continent,
        items: universities.filter((u) => u.continent === continent).sort((a, b) => collator.compare(a.name, b.name)),
      })),
    [universities],
  )

  const addedName = addId ? byId.get(addId)?.name : undefined
  const addedPlaced = addId ? slots.includes(addId) : false

  const update = (next: string[]) => {
    setSlots(next)
    setSaved(false)
  }
  const move = (index: number, delta: number) => {
    const next = [...slots]
    ;[next[index], next[index + delta]] = [next[index + delta], next[index]]
    update(next)
  }

  const validate = () => {
    const found: Record<number, string> = {}
    slots.forEach((universityId, index) => {
      if (!universityId) found[index] = `Choisissez une université pour le vœu n° ${index + 1}.`
      else if (slots.indexOf(universityId) !== index)
        found[index] = `Cette université est déjà votre vœu n° ${slots.indexOf(universityId) + 1}. Choisissez-en une autre.`
    })
    return found
  }

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const found = validate()
    setErrors(found)
    setFormError(null)
    setSaved(false)
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setPending(true)
    try {
      await apiFetch("/me/wishes", {
        method: "PUT",
        body: JSON.stringify({ wishes: slots.map((universityId, index) => ({ universityId, rank: index + 1 })) }),
      })
      setSaved(true)
      onSaved()
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.status === 409
          ? "Les résultats viennent d’être publiés : vos vœux ne peuvent plus être modifiés. Rechargez la page."
          : error instanceof ApiError
            ? error.message
            : ApiError.frenchMessage(0),
      )
      requestAnimationFrame(() => summaryRef.current?.focus())
    } finally {
      setPending(false)
    }
  }

  const errorEntries = Object.entries(errors)

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending}>
      {addId && addedName && (
        <p role="status" className="mb-6 rounded-lg border border-border bg-surface p-4">
          {addedPlaced
            ? `${addedName} a été ajoutée à vos vœux. Vérifiez son rang, puis enregistrez.`
            : `Pour ajouter ${addedName}, remplacez l’un de vos 5 vœux.`}
        </p>
      )}

      {(errorEntries.length > 0 || formError) && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="mb-6 rounded-lg border-2 border-error p-4 text-error">
          <p className="font-semibold">Vos vœux n’ont pas été enregistrés :</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {errorEntries.map(([index, message]) => (
              <li key={index}>
                <a href={`#${id}-voeu-${index}`} className="underline">
                  {message}
                </a>
              </li>
            ))}
            {formError && <li>{formError}</li>}
          </ul>
        </div>
      )}

      <ol className="space-y-4">
        {slots.map((universityId, index) => {
          const selected = universityId ? byId.get(universityId) : undefined
          const error = errors[index]
          return (
            <li key={index} className="rounded-xl border border-border p-4">
              <label htmlFor={`${id}-voeu-${index}`} className="block font-semibold">
                Vœu n° {index + 1}
              </label>
              <select
                id={`${id}-voeu-${index}`}
                value={universityId}
                onChange={(event) => {
                  const next = [...slots]
                  next[index] = event.target.value
                  update(next)
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={[error && `${id}-voeu-${index}-erreur`, selected && `${id}-voeu-${index}-infos`].filter(Boolean).join(" ") || undefined}
                className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-base aria-invalid:border-2 aria-invalid:border-error"
              >
                <option value="">Choisir une université…</option>
                {grouped.map(({ continent, items }) => (
                  <optgroup key={continent} label={CONTINENT_LABELS[continent]}>
                    {items.map((u) => (
                      <option key={u.id} value={u.id} disabled={u.id !== universityId && slots.includes(u.id)}>
                        {u.name} ({u.city}, {countryLabel(u.country)})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {error && (
                <p id={`${id}-voeu-${index}-erreur`} className="mt-1 text-sm text-error">
                  Erreur : {error}
                </p>
              )}
              {selected && (
                <p id={`${id}-voeu-${index}-infos`} className="mt-2 text-sm text-muted-foreground">
                  Conditions : GPA minimum {decimal.format(selected.minGpa)}, anglais{" "}
                  {englishLevelLabel(selected.requiredEnglishLevelType, selected.requiredEnglishLevelScore)},{" "}
                  {selected.placesAvailable} places.{" "}
                  <Link href={`/destinations/${slugify(selected.name)}`} className="link">
                    Voir la fiche<span className="sr-only"> de {selected.name}</span>
                  </Link>
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Monter<span className="sr-only"> le vœu n° {index + 1}</span>
                </button>
                <button
                  type="button"
                  disabled={index === WISH_COUNT - 1}
                  onClick={() => move(index, 1)}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Descendre<span className="sr-only"> le vœu n° {index + 1}</span>
                </button>
                <button
                  type="button"
                  disabled={!universityId}
                  onClick={() => {
                    const next = [...slots]
                    next[index] = ""
                    update(next)
                  }}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  Retirer<span className="sr-only"> le vœu n° {index + 1}</span>
                </button>
              </div>
            </li>
          )
        })}
      </ol>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className={buttonVariants({ size: "lg" })}>
          {pending ? "Enregistrement…" : "Enregistrer mes vœux"}
        </button>
        <p role="status" className="font-semibold text-success">
          {saved ? "Vos vœux sont enregistrés." : ""}
        </p>
      </div>
    </form>
  )
}
