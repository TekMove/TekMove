import type { UniversityBody } from "@/lib/admin-types"
import { commonsFile, isCommonsAddress } from "@/lib/commons"
import { COUNTRY_OPTIONS } from "@/lib/destinations"
import { rowKey } from "@/lib/rules"
import type { ApiContinent, ApiSourceField, ApiUniversity, EnglishTest } from "@/lib/types"

/*
 * Formulaire d'une université (ajout et modification par l'administration).
 * L'état est fait de chaînes, pour laisser taper librement (virgule décimale comprise) ;
 * toBody() le vérifie et le convertit en corps d'API, avec des messages d'erreur en français.
 */

export type PhotoRow = {
  /** Lien de l'image, tel que collé ; sur Wikimedia Commons, la page du fichier suffit */
  link: string
  /** Page qui présente la photo, son auteur et sa licence ; déduite du lien sur Wikimedia Commons */
  source: string
  alt: string
  author: string
  license: string
  /** Légende d'origine, gardée tant que le fichier ne change pas (non affichée sur le site) */
  caption: string | null
}
export type ModuleRow = { key: string; name: string; code: string; ects: string; description: string }
export type SourceRow = { key: string; title: string; url: string; accessedAt: string; fields: ApiSourceField[] }

/** Valeur du choix « Autre pays » : le pays est alors saisi en toutes lettres */
export const OTHER_COUNTRY = "AUTRE"
/** "NONE" : pas d'exigence d'anglais */
export type EnglishChoice = "" | "NONE" | EnglishTest

export type UniversityForm = {
  name: string
  city: string
  country: string
  otherCountry: string
  continent: ApiContinent | ""
  latitude: string
  longitude: string
  description: string
  language: string
  places: string
  minGpa: string
  english: EnglishChoice
  englishScore: string
  /** Test enregistré quand l'anglais n'est pas exigé : le back-end garde toujours un type de test */
  englishTypeWhenNone: EnglishTest
  durationMonths: string
  periodStart: string
  periodEnd: string
  fees: string
  costAccommodation: string
  costFood: string
  costTransport: string
  /** Photo du campus, puis photo de la ville */
  photos: [PhotoRow, PhotoRow]
  modules: ModuleRow[]
  sources: SourceRow[]
}

/* Échelles des deux tests d'anglais (mêmes règles que le back-end) */
export const ENGLISH_SCALES: Record<EnglishTest, { min: number; max: number; step: number; example: string }> = {
  IELTS: { min: 0, max: 9, step: 0.5, example: "6,5" },
  TOEIC: { min: 10, max: 990, step: 5, example: "785" },
}

export const SOURCE_FIELD_OPTIONS: { value: ApiSourceField; label: string }[] = [
  { value: "IDENTITY", label: "Identité (nom, ville, pays)" },
  { value: "COORDINATES", label: "Coordonnées (latitude, longitude)" },
  { value: "DESCRIPTION", label: "Présentation" },
  { value: "COST_OF_LIVING", label: "Coût de la vie" },
]

export const PHOTO_LABELS = ["Photo du campus", "Photo de la ville"] as const

const str = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : String(value).replace(".", ",")

export const emptyPhoto = (): PhotoRow => ({ link: "", source: "", alt: "", author: "", license: "", caption: null })
export const emptyModule = (): ModuleRow => ({ key: rowKey(), name: "", code: "", ects: "", description: "" })
export const emptySource = (): SourceRow => ({ key: rowKey(), title: "", url: "", accessedAt: "", fields: [] })

/** Formulaire vide (ajout) ou rempli avec une université existante (modification) */
export function toForm(university?: ApiUniversity): UniversityForm {
  const knownCountry = !university || COUNTRY_OPTIONS.some(({ value }) => value === university.country)
  const photo = (index: number): PhotoRow => {
    const existing = university?.photos?.[index]
    const onCommons = existing && commonsFile(existing.url)
    return existing
      ? {
          link: onCommons ? (existing.credit ?? existing.url) : existing.url,
          source: onCommons ? "" : (existing.credit ?? ""),
          alt: existing.alt,
          author: existing.author ?? "",
          license: existing.license ?? "",
          caption: existing.caption ?? null,
        }
      : emptyPhoto()
  }
  return {
    name: university?.name ?? "",
    city: university?.city ?? "",
    country: university ? (knownCountry ? university.country : OTHER_COUNTRY) : "",
    otherCountry: knownCountry ? "" : university!.country,
    continent: university?.continent ?? "",
    latitude: str(university?.latitude),
    longitude: str(university?.longitude),
    description: university?.description ?? "",
    language: university?.language ?? "",
    places: str(university?.placesAvailable),
    minGpa: str(university?.minGpa),
    english: university ? (university.requiredEnglishLevelScore === null ? "NONE" : university.requiredEnglishLevelType) : "",
    englishScore: str(university?.requiredEnglishLevelScore),
    englishTypeWhenNone: university?.requiredEnglishLevelType ?? "IELTS",
    durationMonths: str(university?.durationMonths),
    periodStart: university?.periodStart.slice(0, 10) ?? "",
    periodEnd: university?.periodEnd.slice(0, 10) ?? "",
    fees: str(university?.fees),
    costAccommodation: str(university?.costAccommodation),
    costFood: str(university?.costFood),
    costTransport: str(university?.costTransport),
    photos: [photo(0), photo(1)],
    modules: (university?.modules ?? []).map((module) => ({
      key: rowKey(),
      name: module.name,
      code: module.code,
      ects: String(module.ECTS),
      description: module.description,
    })),
    sources: (university?.sources ?? []).map((source) => ({
      key: rowKey(),
      title: source.title,
      url: source.url,
      accessedAt: source.accessedAt.slice(0, 10),
      fields: [...source.fields],
    })),
  }
}

/** Nombre saisi (virgule ou point, espaces ignorées) ; null si vide, NaN si illisible */
const parse = (value: string) => {
  const compact = value.replace(/\s/g, "")
  return compact === "" ? null : Number(compact.replace(",", "."))
}

type NumberRule = { min: number; max: number; integer?: boolean; decimals?: number; step?: number }

/** Nombre valide selon la règle, sinon undefined */
function numberIn(value: string, { min, max, integer, decimals, step }: NumberRule) {
  const number = parse(value)
  if (number === null || !Number.isFinite(number) || number < min || number > max) return undefined
  if (integer && !Number.isInteger(number)) return undefined
  if (decimals !== undefined && Math.round(number * 10 ** decimals) / 10 ** decimals !== number) return undefined
  if (step !== undefined && Math.abs(number / step - Math.round(number / step)) > 1e-9) return undefined
  return number
}

const MAX_FEES = 99_999_999
const MAX_MONTHLY_COST = 999_999

/** Total mensuel affiché pendant la saisie : seulement si les trois coûts sont renseignés */
export function monthlyTotal(form: Pick<UniversityForm, "costAccommodation" | "costFood" | "costTransport">) {
  const costs = [form.costAccommodation, form.costFood, form.costTransport].map((cost) =>
    numberIn(cost, { min: 0, max: MAX_MONTHLY_COST }),
  )
  if (costs.some((cost) => cost === undefined)) return null
  return Math.round((costs as number[]).reduce((sum, cost) => sum + cost, 0) * 100) / 100
}

const isWebAddress = (value: string) => {
  try {
    return ["http:", "https:"].includes(new URL(value.trim()).protocol)
  } catch {
    return false
  }
}

/** Adresse en https d'un site public (même règle que le back-end pour les photos) */
export const isSecureAddress = (value: string) => isWebAddress(value) && /^https:\/\/[^/?#]+\.[^/?#]+/i.test(value.trim())

/**
 * Vérifie le formulaire et le convertit en corps d'API.
 * Les erreurs sont indexées par la clé du champ concerné, pour être reliées à lui.
 */
export function toBody(form: UniversityForm): { body?: UniversityBody; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const text = (key: "name" | "city" | "description", message: string) => {
    if (!form[key].trim()) errors[key] = message
    return form[key].trim()
  }
  const amount = (key: "fees" | "costAccommodation" | "costFood" | "costTransport", max: number) => {
    if (!form[key].trim()) return null
    const value = numberIn(form[key], { min: 0, max, decimals: 2 })
    if (value === undefined) errors[key] = "Le montant doit être un nombre positif en euros, ou rester vide."
    return value ?? null
  }

  const name = text("name", "Saisissez le nom de l’université.")
  const city = text("city", "Saisissez la ville.")
  if (!form.country) errors.country = "Choisissez le pays."
  else if (form.country === OTHER_COUNTRY && !form.otherCountry.trim())
    errors.otherCountry = "Saisissez le nom du pays, tel qu’il doit s’afficher sur le site."
  if (!form.continent) errors.continent = "Choisissez le continent."
  const latitude = numberIn(form.latitude, { min: -90, max: 90 })
  if (latitude === undefined) errors.latitude = "La latitude doit être un nombre entre -90 et 90, par exemple 45,76."
  const longitude = numberIn(form.longitude, { min: -180, max: 180 })
  if (longitude === undefined) errors.longitude = "La longitude doit être un nombre entre -180 et 180, par exemple 4,83."

  const description = text("description", "Saisissez la présentation de l’université.")
  if (!form.language) errors.language = "Choisissez la langue des cours."

  const places = numberIn(form.places, { min: 1, max: 100_000, integer: true })
  if (places === undefined) errors.places = "Le nombre de places doit être un nombre entier supérieur ou égal à 1."
  const minGpa = numberIn(form.minGpa, { min: 0, max: 4, decimals: 2 })
  if (minGpa === undefined) errors.minGpa = "Le GPA minimum doit être un nombre entre 0 et 4, avec au plus deux décimales, par exemple 3,2."
  let englishScore: number | null = null
  if (!form.english) errors.english = "Indiquez le test d’anglais exigé, ou « Non exigé »."
  else if (form.english !== "NONE") {
    const scale = ENGLISH_SCALES[form.english]
    const score = numberIn(form.englishScore, scale)
    if (score === undefined)
      errors.englishScore = `Le score ${form.english} va de ${scale.min} à ${scale.max} par pas de ${str(scale.step)}, par exemple ${scale.example}.`
    englishScore = score ?? null
  }

  const durationMonths = numberIn(form.durationMonths, { min: 1, max: 120, integer: true })
  if (durationMonths === undefined) errors.durationMonths = "La durée doit être un nombre entier de mois, entre 1 et 120."
  if (!form.periodStart) errors.periodStart = "Indiquez la date de début du séjour."
  if (!form.periodEnd) errors.periodEnd = "Indiquez la date de fin du séjour."
  else if (form.periodStart && form.periodEnd <= form.periodStart)
    errors.periodEnd = "La fin du séjour doit être après son début."

  const fees = amount("fees", MAX_FEES)
  const costAccommodation = amount("costAccommodation", MAX_MONTHLY_COST)
  const costFood = amount("costFood", MAX_MONTHLY_COST)
  const costTransport = amount("costTransport", MAX_MONTHLY_COST)

  const photos: UniversityBody["photos"] = []
  const filled = form.photos.map((photo) => [photo.link, photo.source, photo.alt, photo.author, photo.license].some((v) => v.trim()))
  form.photos.forEach((photo, index) => {
    if (!filled[index]) return
    const label = PHOTO_LABELS[index]
    const file = commonsFile(photo.link)
    const { url, credit } = file ?? { url: photo.link.trim(), credit: photo.source.trim() }
    if (!file) {
      if (!isSecureAddress(url)) errors[`photo-${index}-link`] = `${label} : collez le lien de l’image, qui commence par https://.`
      else if (isCommonsAddress(url))
        errors[`photo-${index}-link`] =
          `${label} : ce lien de Wikimedia Commons ne mène pas à une image. Copiez l’adresse de la page du fichier, par exemple https://commons.wikimedia.org/wiki/File:Nom.jpg.`
      if (!isSecureAddress(credit) || credit === url)
        errors[`photo-${index}-source`] =
          `${label} : collez l’adresse de la page où la photo est présentée avec son auteur et sa licence. Elle commence par https:// et diffère du lien de l’image.`
      else if (isCommonsAddress(credit))
        errors[`photo-${index}-source`] = `${label} : cette photo est sur Wikimedia Commons. Collez cette adresse dans « Lien de l’image », à la place du lien actuel.`
    }
    if (!photo.alt.trim()) errors[`photo-${index}-alt`] = `${label} : décrivez la photo pour les personnes qui ne la voient pas.`
    if (!photo.author.trim()) errors[`photo-${index}-author`] = `${label} : indiquez l’auteur de la photo.`
    if (!photo.license.trim()) errors[`photo-${index}-license`] = `${label} : indiquez la licence de la photo, par exemple CC BY-SA 4.0.`
    photos.push({
      url,
      credit,
      alt: photo.alt.trim(),
      author: photo.author.trim(),
      license: photo.license.trim(),
      caption: photo.caption,
    })
  })
  if (filled[1] && !filled[0])
    errors["photo-0-link"] = "La photo de la ville s’affiche après celle du campus : ajoutez d’abord la photo du campus."

  const modules = form.modules.map((module, index) => {
    const prefix = `module-${module.key}`
    const number = index + 1
    if (!module.name.trim()) errors[`${prefix}-name`] = `Module n° ${number} : saisissez son nom.`
    if (!module.code.trim()) errors[`${prefix}-code`] = `Module n° ${number} : saisissez son code, par exemple INF-101.`
    const ects = numberIn(module.ects, { min: 0, max: 60, integer: true })
    if (ects === undefined) errors[`${prefix}-ects`] = `Module n° ${number} : les crédits ECTS sont un nombre entier de 0 à 60.`
    if (!module.description.trim()) errors[`${prefix}-description`] = `Module n° ${number} : décrivez son contenu.`
    return { name: module.name.trim(), code: module.code.trim(), ECTS: ects ?? 0, description: module.description.trim() }
  })

  const sources = form.sources.map((source, index) => {
    const prefix = `source-${source.key}`
    const number = index + 1
    if (!source.title.trim()) errors[`${prefix}-title`] = `Source n° ${number} : saisissez son titre.`
    if (!isWebAddress(source.url))
      errors[`${prefix}-url`] = `Source n° ${number} : saisissez l’adresse de la page, qui commence par https://.`
    if (!source.accessedAt) errors[`${prefix}-accessedAt`] = `Source n° ${number} : indiquez la date de consultation.`
    if (source.fields.length === 0)
      errors[`${prefix}-fields`] = `Source n° ${number} : cochez au moins une information qu’elle justifie.`
    return { title: source.title.trim(), url: source.url.trim(), accessedAt: source.accessedAt, fields: source.fields }
  })

  if (Object.keys(errors).length > 0) return { errors }
  return {
    errors,
    body: {
      name,
      country: form.country === OTHER_COUNTRY ? form.otherCountry.trim() : form.country,
      city,
      latitude: latitude!,
      longitude: longitude!,
      continent: form.continent as ApiContinent,
      description,
      language: form.language,
      placesAvailable: places!,
      minGpa: minGpa!,
      requiredEnglishLevelType: form.english === "NONE" ? form.englishTypeWhenNone : (form.english as EnglishTest),
      requiredEnglishLevelScore: englishScore,
      durationMonths: durationMonths!,
      periodStart: `${form.periodStart}T00:00:00.000Z`,
      periodEnd: `${form.periodEnd}T00:00:00.000Z`,
      fees,
      costAccommodation,
      costFood,
      costTransport,
      photos,
      modules,
      sources,
    },
  }
}
