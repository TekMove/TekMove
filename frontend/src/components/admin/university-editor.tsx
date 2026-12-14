"use client"

import Image from "next/image"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react"

import { buttonVariants } from "@/components/ui/button"
import { CONTROL, ERROR, HINT, LABEL } from "@/components/ui/form"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { apiFetch, ApiError } from "@/lib/api-client"
import { commonsFile, fetchCommonsMetadata } from "@/lib/commons"
import {
  CONTINENT_LABELS,
  COUNTRY_CONTINENTS,
  COUNTRY_OPTIONS,
  formatEuros,
  LANGUAGE_OPTIONS,
  slugify,
} from "@/lib/destinations"
import { deleteUniversity } from "@/lib/university-deletion"
import {
  emptyModule,
  emptyPhoto,
  emptySource,
  ENGLISH_SCALES,
  isSecureAddress,
  monthlyTotal,
  OTHER_COUNTRY,
  PHOTO_LABELS,
  SOURCE_FIELD_OPTIONS,
  toBody,
  toForm,
  type EnglishChoice,
  type ModuleRow,
  type PhotoRow,
  type SourceRow,
  type UniversityForm,
} from "@/lib/university-form"
import type { ApiContinent, ApiUniversity } from "@/lib/types"
import { useApi } from "@/lib/use-api"

/*
 * Fiche d'une université, sans code : ajout (POST) ou modification (PATCH, `id` fourni).
 * Champs essentiels obligatoires ; frais, coûts, photos, modules et sources facultatifs.
 */
export function UniversityEditor({ id }: { id?: string }) {
  const university = useApi<ApiUniversity>(id ? `/universities/${id}` : null)
  // `?ajout=1` n'a de sens que sur la fiche créée : la page d'ajout, gardée en mémoire par Next, l'ignore
  const added = useSearchParams().get("ajout") === "1" && Boolean(id)
  const title = id ? "Modifier une université" : "Ajouter une université"

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <nav aria-label="Fil d’Ariane" className="text-sm">
        <Link href="/admin/universites" className="link">Universités</Link>
        <span aria-hidden="true"> ›</span> <span aria-current="page">{title}</span>
      </nav>
      <h1 className="mt-3">{title}</h1>
      <div className="mt-6">
        {university.loading && <LoadingState label="Chargement de l’université…" />}
        {university.error && <ErrorState error={university.error} onRetry={university.reload} />}
        {(!id || university.data) && <UniversityFormView id={id} university={university.data} added={added} />}
      </div>
    </div>
  )
}

type FieldProps = {
  name: string
  label: string
  required?: boolean
  hint?: ReactNode
  errors: Record<string, string>
  fieldId: (key: string) => string
  className?: string
  children: (control: { id: string; "aria-describedby"?: string; "aria-invalid": boolean; required?: boolean }) => ReactNode
}

/* Libellé, champ, aide et erreur reliés entre eux ; l'astérisque visuel double l'attribut required */
function Field({ name, label, required, hint, errors, fieldId, className, children }: FieldProps) {
  const id = fieldId(name)
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = errors[name] ? `${id}-error` : undefined
  return (
    <div className={className}>
      <label htmlFor={id} className={LABEL}>
        {label}
        {required && <span aria-hidden="true" className="text-error"> *</span>}
      </label>
      {children({
        id,
        "aria-describedby": [hintId, errorId].filter(Boolean).join(" ") || undefined,
        "aria-invalid": Boolean(errors[name]),
        required,
      })}
      {hint && <p id={hintId} className={HINT}>{hint}</p>}
      {errorId && <p id={errorId} className={ERROR}>Erreur : {errors[name]}</p>}
    </div>
  )
}

const TEXTAREA = "w-full rounded-md border border-input bg-background p-3 text-base aria-invalid:border-2 aria-invalid:border-error"
const SECTION_TITLE = "text-xl"

/*
 * Aperçu d'une photo : signale tout de suite un lien qui ne mène pas à une image.
 * Sa place est réservée même sans image : l'aperçu s'affiche quand on quitte le champ du lien, et s'il
 * décalait la page à ce moment-là, le clic en cours (sur « Enregistrer », par exemple) manquerait son bouton.
 */
function PhotoPreview({ src, onBroken }: { src: string | null; onBroken: () => void }) {
  const [broken, setBroken] = useState<string | null>(null)
  const shown = src !== broken && src
  return (
    <figure>
      <div className="h-[135px] w-[240px] overflow-hidden rounded-md border border-dashed border-border bg-surface">
        {shown && (
          <Image
            key={shown}
            src={shown}
            alt=""
            width={240}
            height={135}
            unoptimized
            onError={() => {
              setBroken(shown)
              onBroken()
            }}
            className="size-full object-cover"
          />
        )}
      </div>
      <figcaption className={HINT}>{shown ? "Aperçu" : "Aperçu : aucune image"}</figcaption>
    </figure>
  )
}

type FormViewProps = { id?: string; university?: ApiUniversity; added: boolean }

function UniversityFormView({ id, university, added }: FormViewProps) {
  const uid = useId()
  const router = useRouter()
  const [form, setForm] = useState(() => toForm(university))
  const [savedName, setSavedName] = useState(university?.name ?? "")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [photoStatus, setPhotoStatus] = useState(["", ""])
  // Lien de l'aperçu hors Commons : relevé à la sortie du champ, pour ne pas charger une adresse à moitié tapée
  const [previewLinks, setPreviewLinks] = useState(() => form.photos.map((photo) => photo.link))
  const summaryRef = useRef<HTMLDivElement>(null)
  const addModuleRef = useRef<HTMLButtonElement>(null)
  const addSourceRef = useRef<HTMLButtonElement>(null)

  /*
   * Next garde les pages visitées montées mais cachées (Activity) : un message de réussite
   * ne doit pas réapparaître quand on revient sur la fiche. Le brouillon, lui, est conservé.
   */
  useLayoutEffect(() => () => setMessage(null), [])

  const fieldId = (key: string) => `${uid}-${key}`
  const set = (patch: Partial<UniversityForm>) => setForm((current) => ({ ...current, ...patch }))
  const field = { errors, fieldId }
  const publicPage = `/destinations/${slugify(savedName)}`

  const showErrors = (found: Record<string, string>, general: string | null = null) => {
    setErrors(found)
    setFormError(general)
    requestAnimationFrame(() => summaryRef.current?.focus())
  }

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setMessage(null)
    const { body, errors: found } = toBody(form)
    if (!body) return showErrors(found)
    setErrors({})
    setFormError(null)
    setPending(true)
    try {
      const saved = await apiFetch<ApiUniversity>(id ? `/universities/${id}` : "/universities", {
        method: id ? "PATCH" : "POST",
        body: JSON.stringify(body),
      })
      if (!id) {
        // Formulaire vidé : au prochain « Ajouter une université », on repart d'une fiche vierge
        setForm(toForm())
        setPhotoStatus(["", ""])
        setPending(false)
        router.push(`/admin/universites/${saved.id}?ajout=1`)
        return
      }
      setForm(toForm(saved))
      setSavedName(saved.name)
      setMessage("Modifications enregistrées : elles sont visibles sur le site.")
    } catch (error) {
      if (error instanceof ApiError && error.status === 409)
        showErrors({ name: "Une université porte déjà ce nom, ou un nom très proche : choisissez-en un autre." })
      else showErrors({}, error instanceof ApiError ? `${error.message} (${error.detail})` : ApiError.frenchMessage(0))
    }
    setPending(false)
  }

  const onDelete = async () => {
    setMessage(null)
    const outcome = await deleteUniversity({ id: id!, name: savedName })
    if (outcome.status === "deleted") router.push(`/admin/universites?suppression=${encodeURIComponent(savedName)}`)
    else if (outcome.status === "blocked" || outcome.status === "failed") showErrors({}, outcome.message)
  }

  /* Photos */
  const setPhoto = (index: number, patch: Partial<PhotoRow>) =>
    setForm((current) => {
      const photos = [...current.photos] as UniversityForm["photos"]
      photos[index] = { ...photos[index], ...patch }
      return { ...current, photos }
    })
  const setStatus = (index: number, status: string) =>
    setPhotoStatus((current) => current.map((value, i) => (i === index ? status : value)))

  const prefill = async (index: number) => {
    const file = commonsFile(form.photos[index].link)
    if (!file)
      return setStatus(index, "Ce lien ne désigne pas un fichier image de Wikimedia Commons : indiquez vous-même la page source, l’auteur et la licence.")
    setStatus(index, "Lecture de Wikimedia Commons…")
    try {
      const metadata = await fetchCommonsMetadata(file)
      if (!metadata) return setStatus(index, "Ce fichier n’existe pas sur Wikimedia Commons : vérifiez le lien.")
      setForm((current) => {
        const photos = [...current.photos] as UniversityForm["photos"]
        const photo = photos[index]
        photos[index] = { ...photo, author: metadata.author || photo.author, license: metadata.license || photo.license }
        return { ...current, photos }
      })
      setStatus(
        index,
        metadata.author && metadata.license
          ? "Auteur et licence remplis depuis Wikimedia Commons : vérifiez-les."
          : "Wikimedia Commons ne donne pas l’auteur ou la licence de ce fichier : complétez-les à partir de sa page.",
      )
    } catch {
      setStatus(index, "Wikimedia Commons ne répond pas : saisissez l’auteur et la licence à partir de la page du fichier.")
    }
  }

  /* Modules et sources */
  const setModule = (key: string, patch: Partial<ModuleRow>) =>
    set({ modules: form.modules.map((row) => (row.key === key ? { ...row, ...patch } : row)) })
  const setSource = (key: string, patch: Partial<SourceRow>) =>
    set({ sources: form.sources.map((row) => (row.key === key ? { ...row, ...patch } : row)) })

  const total = monthlyTotal(form)
  const latitude = Number(form.latitude.replace(",", "."))
  const longitude = Number(form.longitude.replace(",", "."))
  const located = form.latitude.trim() && form.longitude.trim() && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
  const commonsSearch = `https://commons.wikimedia.org/w/index.php?${new URLSearchParams({
    search: [form.name, form.city].filter((value) => value.trim()).join(" "),
    title: "Special:MediaSearch",
    type: "image",
  })}`
  const errorEntries = Object.entries(errors)

  const text = (
    name: "name" | "city" | "otherCountry" | "latitude" | "longitude" | "places" | "minGpa" | "englishScore" | "durationMonths" | "fees" | "costAccommodation" | "costFood" | "costTransport",
    label: string,
    options: { required?: boolean; hint?: ReactNode; decimal?: boolean; className?: string } = {},
  ) => (
    <Field name={name} label={label} required={options.required} hint={options.hint} className={options.className} {...field}>
      {(control) => (
        <input
          {...control}
          value={form[name]}
          inputMode={options.decimal ? "decimal" : undefined}
          autoComplete="off"
          maxLength={255}
          onChange={(event) => set({ [name]: event.target.value })}
          className={CONTROL}
        />
      )}
    </Field>
  )

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending} className="space-y-10">
      {added && (
        <p role="status" className="rounded-lg border-2 border-success p-4 font-semibold">
          Université ajoutée : elle est visible sur le site.{" "}
          <Link href={publicPage} className="link">Voir sa fiche</Link>
        </p>
      )}
      {university && (
        <p>
          Fiche de <strong>{savedName}</strong> ·{" "}
          <Link href={publicPage} className="link">Voir la fiche publique</Link>
        </p>
      )}
      <p className="text-muted-foreground">
        Les champs marqués d’un astérisque (<span aria-hidden="true">*</span>
        <span className="sr-only">astérisque</span>) sont obligatoires. Les autres peuvent rester vides et être
        complétés plus tard. Les simulations déjà lancées gardent les données du moment de leur calcul.
      </p>

      {(errorEntries.length > 0 || formError) && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-lg border-2 border-error p-4 text-error">
          <p className="font-semibold">L’université n’a pas été enregistrée :</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {errorEntries.map(([key, error]) => (
              <li key={key}>
                <a href={`#${fieldId(key)}`} className="underline">{error}</a>
              </li>
            ))}
            {formError && <li>{formError}</li>}
          </ul>
        </div>
      )}

      <section aria-labelledby={fieldId("identite")} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <h2 id={fieldId("identite")} className={`${SECTION_TITLE} sm:col-span-2`}>Identité et emplacement</h2>
        {text("name", "Nom de l’université", { required: true, className: "sm:col-span-2" })}
        {text("city", "Ville", { required: true })}
        <Field name="country" label="Pays" required hint="Le continent est rempli d’après le pays." {...field}>
          {(control) => (
            <select
              {...control}
              value={form.country}
              onChange={(event) => {
                const country = event.target.value
                set({ country, continent: COUNTRY_CONTINENTS[country] ?? form.continent })
              }}
              className={CONTROL}
            >
              <option value="">Choisir…</option>
              {COUNTRY_OPTIONS.map((country) => <option key={country.value} value={country.value}>{country.label}</option>)}
              <option value={OTHER_COUNTRY}>Autre pays…</option>
            </select>
          )}
        </Field>
        {form.country === OTHER_COUNTRY &&
          text("otherCountry", "Nom du pays", { required: true, hint: "Il s’affiche tel quel sur le site." })}
        <Field name="continent" label="Continent" required {...field}>
          {(control) => (
            <select {...control} value={form.continent} onChange={(event) => set({ continent: event.target.value as ApiContinent | "" })} className={CONTROL}>
              <option value="">Choisir…</option>
              {(Object.keys(CONTINENT_LABELS) as ApiContinent[]).map((continent) => (
                <option key={continent} value={continent}>{CONTINENT_LABELS[continent]}</option>
              ))}
            </select>
          )}
        </Field>
        {text("latitude", "Latitude du campus", {
          required: true,
          decimal: true,
          hint: "En degrés décimaux, négative au sud : par exemple 45,76 pour Lyon. Elle place l’université sur la carte.",
        })}
        {text("longitude", "Longitude du campus", {
          required: true,
          decimal: true,
          hint: "En degrés décimaux, négative à l’ouest : par exemple 4,83 pour Lyon.",
        })}
        {located && (
          <p className="sm:col-span-2">
            <a
              href={`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`}
              target="_blank"
              rel="noreferrer"
              className="link"
            >
              Vérifier l’emplacement sur OpenStreetMap<span className="sr-only"> (nouvel onglet)</span>
            </a>
          </p>
        )}
      </section>

      <section aria-labelledby={fieldId("presentation")} className="grid grid-cols-1 gap-5">
        <h2 id={fieldId("presentation")} className={SECTION_TITLE}>Présentation</h2>
        <Field name="description" label="Présentation de l’université" required hint="Quelques phrases : l’établissement, ses points forts, la ville." {...field}>
          {(control) => (
            <textarea {...control} value={form.description} rows={5} maxLength={5000} onChange={(event) => set({ description: event.target.value })} className={TEXTAREA} />
          )}
        </Field>
        <Field name="language" label="Langue des cours pour les étudiants en échange" required {...field}>
          {(control) => (
            <select {...control} value={form.language} onChange={(event) => set({ language: event.target.value })} className={CONTROL}>
              <option value="">Choisir…</option>
              {LANGUAGE_OPTIONS.map((language) => <option key={language.code} value={language.code}>{language.label}</option>)}
            </select>
          )}
        </Field>
      </section>

      <section aria-labelledby={fieldId("conditions")} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <h2 id={fieldId("conditions")} className={`${SECTION_TITLE} sm:col-span-2`}>Conditions d’accès</h2>
        {text("places", "Nombre de places", { required: true })}
        {text("minGpa", "GPA minimum", { required: true, decimal: true, hint: "Sur 4, par exemple 3,2." })}
        <Field name="english" label="Test d’anglais exigé" required {...field}>
          {(control) => (
            <select {...control} value={form.english} onChange={(event) => set({ english: event.target.value as EnglishChoice })} className={CONTROL}>
              <option value="">Choisir…</option>
              <option value="NONE">Non exigé</option>
              <option value="IELTS">IELTS</option>
              <option value="TOEIC">TOEIC</option>
            </select>
          )}
        </Field>
        {(form.english === "IELTS" || form.english === "TOEIC") &&
          text("englishScore", `Score ${form.english} minimum`, {
            required: true,
            decimal: true,
            hint: `De ${ENGLISH_SCALES[form.english].min} à ${ENGLISH_SCALES[form.english].max}, par exemple ${ENGLISH_SCALES[form.english].example}.`,
          })}
      </section>

      <section aria-labelledby={fieldId("sejour")} className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <h2 id={fieldId("sejour")} className={`${SECTION_TITLE} sm:col-span-3`}>Séjour</h2>
        {text("durationMonths", "Durée (en mois)", { required: true })}
        <Field name="periodStart" label="Début du séjour" required {...field}>
          {(control) => <input {...control} type="date" value={form.periodStart} onChange={(event) => set({ periodStart: event.target.value })} className={CONTROL} />}
        </Field>
        <Field name="periodEnd" label="Fin du séjour" required {...field}>
          {(control) => <input {...control} type="date" value={form.periodEnd} onChange={(event) => set({ periodEnd: event.target.value })} className={CONTROL} />}
        </Field>
      </section>

      <section aria-labelledby={fieldId("couts")} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <h2 id={fieldId("couts")} className={`${SECTION_TITLE} sm:col-span-2`}>Frais et coût de la vie (facultatif)</h2>
        <p className={`${HINT} sm:col-span-2`}>Montants en euros. Un champ vide s’affiche « Non renseigné ».</p>
        {text("fees", "Frais de scolarité pour le séjour", { decimal: true, hint: "0 si l’échange est sans frais.", className: "sm:col-span-2" })}
        {text("costAccommodation", "Logement, par mois", { decimal: true })}
        {text("costFood", "Alimentation, par mois", { decimal: true })}
        {text("costTransport", "Transport, par mois", { decimal: true })}
        <p className="self-end sm:pb-3">
          <strong>Total par mois :</strong>{" "}
          {total === null ? "calculé quand les trois coûts sont renseignés" : formatEuros(total)}
        </p>
      </section>

      <section aria-labelledby={fieldId("photos")}>
        <h2 id={fieldId("photos")} className={SECTION_TITLE}>Photos (facultatif)</h2>
        <p className={HINT}>
          Les photos doivent être sous licence libre (Creative Commons, domaine public…) et sourcées. Celles prises sur
          un moteur de recherche (Google Images…) ou sur le site d’une université sont interdites. Pour chaque photo ajoutée, le lien, la page source, le texte alternatif, l’auteur et la
          licence sont obligatoires. Avec un lien de Wikimedia Commons, la page source est trouvée automatiquement et
          « Remplir depuis Wikimedia Commons » complète l’auteur et la licence.
        </p>
        <p className="mt-2">
          <a href={commonsSearch} target="_blank" rel="noreferrer" className="link">
            Chercher des photos sur Wikimedia Commons<span className="sr-only"> (nouvel onglet)</span>
          </a>
        </p>
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {form.photos.map((photo, index) => {
            const file = commonsFile(photo.link)
            const filled = [photo.link, photo.source, photo.alt, photo.author, photo.license].some((value) => value.trim())
            const preview = file ? `${file.url}?width=480` : previewLinks[index] === photo.link && isSecureAddress(photo.link) ? photo.link.trim() : null
            const key = (name: string) => `photo-${index}-${name}`
            return (
              <fieldset key={index} className="space-y-4 rounded-lg border border-border p-4">
                <legend className="px-1 font-semibold">{PHOTO_LABELS[index]}</legend>
                <Field
                  name={key("link")}
                  label="Lien de l’image"
                  hint="Clic droit sur l’image, puis « Copier l’adresse de l’image ». Sur Wikimedia Commons, l’adresse de la page du fichier suffit."
                  {...field}
                >
                  {(control) => (
                    <input
                      {...control}
                      type="url"
                      value={photo.link}
                      maxLength={2000}
                      autoComplete="off"
                      onBlur={() => setPreviewLinks(form.photos.map((current) => current.link))}
                      onChange={(event) => {
                        setPhoto(index, { link: event.target.value, caption: null })
                        setStatus(index, "")
                      }}
                      className={CONTROL}
                    />
                  )}
                </Field>
                <button type="button" onClick={() => void prefill(index)} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Remplir depuis Wikimedia Commons<span className="sr-only"> : {PHOTO_LABELS[index].toLowerCase()}</span>
                </button>
                <p role="status" className="text-sm">{photoStatus[index]}</p>
                <PhotoPreview
                  src={preview}
                  onBroken={() =>
                    setStatus(index, "L’image ne s’affiche pas : vérifiez que le lien mène à l’image elle-même, et non à une page, et que son site autorise son affichage ailleurs.")
                  }
                />
                {file ? (
                  <p>
                    <span className="font-semibold">Page source :</span>{" "}
                    <a href={file.credit} target="_blank" rel="noreferrer" className="link">
                      page du fichier sur Wikimedia Commons<span className="sr-only"> (nouvel onglet)</span>
                    </a>
                  </p>
                ) : (
                  <Field name={key("source")} label="Page source" hint="Page web qui présente la photo, avec son auteur et sa licence." {...field}>
                    {(control) => (
                      <input
                        {...control}
                        type="url"
                        value={photo.source}
                        maxLength={2000}
                        autoComplete="off"
                        onChange={(event) => setPhoto(index, { source: event.target.value })}
                        className={CONTROL}
                      />
                    )}
                  </Field>
                )}
                <Field name={key("alt")} label="Texte alternatif" hint="Ce que montre la photo, pour les personnes qui ne la voient pas." {...field}>
                  {(control) => (
                    <input {...control} value={photo.alt} maxLength={300} onChange={(event) => setPhoto(index, { alt: event.target.value })} className={CONTROL} />
                  )}
                </Field>
                <Field name={key("author")} label="Auteur" {...field}>
                  {(control) => (
                    <input {...control} value={photo.author} maxLength={300} onChange={(event) => setPhoto(index, { author: event.target.value })} className={CONTROL} />
                  )}
                </Field>
                <Field name={key("license")} label="Licence" hint="Par exemple CC BY-SA 4.0, CC0 ou Domaine public." {...field}>
                  {(control) => (
                    <input {...control} value={photo.license} maxLength={100} onChange={(event) => setPhoto(index, { license: event.target.value })} className={CONTROL} />
                  )}
                </Field>
                {filled && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhoto(index, emptyPhoto())
                      setStatus(index, "")
                      document.getElementById(fieldId(key("link")))?.focus()
                    }}
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                  >
                    Retirer la {PHOTO_LABELS[index].toLowerCase()}
                  </button>
                )}
              </fieldset>
            )
          })}
        </div>
      </section>

      <section aria-labelledby={fieldId("modules")}>
        <h2 id={fieldId("modules")} className={SECTION_TITLE}>Modules proposés (facultatif)</h2>
        <p className={HINT}>Cours ouverts aux étudiants en échange.</p>
        <ul role="list" className="mt-4 space-y-4">
          {form.modules.map((module, index) => {
            const key = (name: string) => `module-${module.key}-${name}`
            return (
              <li key={module.key} className="grid grid-cols-1 gap-4 rounded-lg border border-border p-4 sm:grid-cols-4">
                <p className="font-semibold sm:col-span-4">Module n° {index + 1}</p>
                <Field name={key("name")} label="Nom" className="sm:col-span-2" {...field}>
                  {(control) => <input {...control} value={module.name} maxLength={200} onChange={(event) => setModule(module.key, { name: event.target.value })} className={CONTROL} />}
                </Field>
                <Field name={key("code")} label="Code" {...field}>
                  {(control) => <input {...control} value={module.code} maxLength={50} onChange={(event) => setModule(module.key, { code: event.target.value })} className={CONTROL} />}
                </Field>
                <Field name={key("ects")} label="Crédits ECTS" {...field}>
                  {(control) => <input {...control} value={module.ects} inputMode="numeric" onChange={(event) => setModule(module.key, { ects: event.target.value })} className={CONTROL} />}
                </Field>
                <Field name={key("description")} label="Description" className="sm:col-span-4" {...field}>
                  {(control) => (
                    <textarea {...control} value={module.description} rows={3} maxLength={5000} onChange={(event) => setModule(module.key, { description: event.target.value })} className={TEXTAREA} />
                  )}
                </Field>
                <button
                  type="button"
                  onClick={() => {
                    set({ modules: form.modules.filter((row) => row.key !== module.key) })
                    addModuleRef.current?.focus()
                  }}
                  className={`${buttonVariants({ variant: "ghost", size: "sm" })} justify-self-start sm:col-span-4`}
                >
                  Retirer le module n° {index + 1}
                </button>
              </li>
            )
          })}
        </ul>
        <button
          ref={addModuleRef}
          type="button"
          onClick={() => set({ modules: [...form.modules, emptyModule()] })}
          className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-3`}
        >
          Ajouter un module
        </button>
      </section>

      <section aria-labelledby={fieldId("sources")}>
        <h2 id={fieldId("sources")} className={SECTION_TITLE}>Sources (facultatif)</h2>
        <p className={HINT}>Pages qui justifient les informations réelles de la fiche. Elles sont citées sur la fiche et sur la page Sources.</p>
        <ul role="list" className="mt-4 space-y-4">
          {form.sources.map((source, index) => {
            const key = (name: string) => `source-${source.key}-${name}`
            return (
              <li key={source.key} className="grid grid-cols-1 gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
                <p className="font-semibold sm:col-span-2">Source n° {index + 1}</p>
                <Field name={key("title")} label="Titre" className="sm:col-span-2" {...field}>
                  {(control) => <input {...control} value={source.title} maxLength={300} onChange={(event) => setSource(source.key, { title: event.target.value })} className={CONTROL} />}
                </Field>
                <Field name={key("url")} label="Adresse de la page" {...field}>
                  {(control) => <input {...control} type="url" value={source.url} onChange={(event) => setSource(source.key, { url: event.target.value })} className={CONTROL} />}
                </Field>
                <Field name={key("accessedAt")} label="Consultée le" {...field}>
                  {(control) => <input {...control} type="date" value={source.accessedAt} onChange={(event) => setSource(source.key, { accessedAt: event.target.value })} className={CONTROL} />}
                </Field>
                <fieldset
                  id={fieldId(key("fields"))}
                  tabIndex={-1}
                  aria-describedby={errors[key("fields")] ? fieldId(`${key("fields")}-error`) : undefined}
                  className="sm:col-span-2"
                >
                  <legend className="font-semibold">Informations justifiées</legend>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {SOURCE_FIELD_OPTIONS.map((option) => (
                      <label key={option.value} className="flex cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          checked={source.fields.includes(option.value)}
                          onChange={(event) =>
                            setSource(source.key, {
                              fields: event.target.checked
                                ? [...source.fields, option.value]
                                : source.fields.filter((value) => value !== option.value),
                            })
                          }
                          className="size-5"
                        />
                        {option.label}
                      </label>
                    ))}
                  </div>
                  {errors[key("fields")] && <p id={fieldId(`${key("fields")}-error`)} className={ERROR}>Erreur : {errors[key("fields")]}</p>}
                </fieldset>
                <button
                  type="button"
                  onClick={() => {
                    set({ sources: form.sources.filter((row) => row.key !== source.key) })
                    addSourceRef.current?.focus()
                  }}
                  className={`${buttonVariants({ variant: "ghost", size: "sm" })} justify-self-start sm:col-span-2`}
                >
                  Retirer la source n° {index + 1}
                </button>
              </li>
            )
          })}
        </ul>
        <button
          ref={addSourceRef}
          type="button"
          onClick={() => set({ sources: [...form.sources, emptySource()] })}
          className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-3`}
        >
          Ajouter une source
        </button>
      </section>

      <div className="space-y-4 border-t border-border pt-6">
        <p role="status" className="font-semibold text-success">
          {message}
          {message && (
            <>
              {" "}
              <Link href={publicPage} className="link">Voir la fiche publique</Link>
            </>
          )}
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={pending} className={buttonVariants({ size: "lg" })}>
            {pending ? "Enregistrement…" : id ? "Enregistrer les modifications" : "Ajouter l’université"}
          </button>
          <Link href="/admin/universites" className={buttonVariants({ variant: "outline", size: "lg" })}>
            {id ? "Retour à la liste" : "Annuler"}
          </Link>
          {id && (
            <button type="button" onClick={() => void onDelete()} className={buttonVariants({ variant: "destructive", size: "lg" })}>
              Supprimer l’université
            </button>
          )}
        </div>
      </div>
    </form>
  )
}
