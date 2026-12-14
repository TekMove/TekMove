import { hasThumbnails, isCommonsAddress } from "@/lib/commons"
import type {
  ApiContinent,
  ApiPhoto,
  ApiUniversity,
  Continent,
  DestinationSummary,
  MapDestination,
  Photo,
} from "@/lib/types"

/* Codes de langue du jeu de données → libellés affichés */
const LANGUAGE_LABELS: Record<string, string> = {
  DE: "Allemand",
  EN: "Anglais",
  ES: "Espagnol",
  FR: "Français",
  IT: "Italien",
  PT: "Portugais",
}

export function languageLabel(code: string) {
  return LANGUAGE_LABELS[code] ?? code
}

const decimalFormatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 })
const euroFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
})

/** 1191 → « 1 191 € » (espace fine remplacée par une espace insécable, trop étroite avec Inter) */
export function formatEuros(amount: number) {
  return euroFormatter.format(amount).replace(/ /g, " ")
}

/*
 * Paliers d'exigence en anglais, communs aux deux tests (voir docs/SOURCES.md, « Données fictives »).
 * Ils servent au filtre « niveau d'anglais requis » de la carte et de la liste.
 */
export const ENGLISH_TIERS = [
  { tier: 1, ielts: 5.5, toeic: 700 },
  { tier: 2, ielts: 6, toeic: 750 },
  { tier: 3, ielts: 6.5, toeic: 800 },
  { tier: 4, ielts: 7, toeic: 850 },
  { tier: 5, ielts: 7.5, toeic: 900 },
] as const

/** Palier d'une exigence : le plus haut palier dont le seuil est atteint (0 si non exigé). */
export function englishTier(type: string, score: number | null) {
  if (score === null) return 0
  const tiers = ENGLISH_TIERS.filter((t) => score >= (type === "IELTS" ? t.ielts : t.toeic))
  return tiers.at(-1)?.tier ?? 0
}

/** « TOEIC 800 », « IELTS 6,5 », ou « Non exigé » */
export function englishLevelLabel(type: string, score: number | null) {
  return score === null ? "Non exigé" : `${type} ${decimalFormatter.format(score)}`
}

export const CONTINENT_LABELS: Record<ApiContinent, Continent> = {
  EUROPE: "Europe",
  ASIA: "Asie",
  AFRICA: "Afrique",
  NORTH_AMERICA: "Amérique du Nord",
  SOUTH_AMERICA: "Amérique du Sud",
  OCEANIA: "Océanie",
}

/* Le jeu de données est en anglais ; le site est en français. */
const COUNTRY_LABELS: Record<string, string> = {
  Argentina: "Argentine",
  Australia: "Australie",
  Austria: "Autriche",
  Belgium: "Belgique",
  Brazil: "Brésil",
  Canada: "Canada",
  Chile: "Chili",
  China: "Chine",
  Colombia: "Colombie",
  "Czech Republic": "République tchèque",
  Denmark: "Danemark",
  Egypt: "Égypte",
  Estonia: "Estonie",
  Finland: "Finlande",
  France: "France",
  Germany: "Allemagne",
  Greece: "Grèce",
  "Hong Kong": "Hong Kong",
  Hungary: "Hongrie",
  India: "Inde",
  Indonesia: "Indonésie",
  Ireland: "Irlande",
  Israel: "Israël",
  Italy: "Italie",
  Japan: "Japon",
  Lebanon: "Liban",
  Malaysia: "Malaisie",
  Mexico: "Mexique",
  Morocco: "Maroc",
  Netherlands: "Pays-Bas",
  "New Zealand": "Nouvelle-Zélande",
  Norway: "Norvège",
  Peru: "Pérou",
  Poland: "Pologne",
  Portugal: "Portugal",
  Senegal: "Sénégal",
  Singapore: "Singapour",
  "South Africa": "Afrique du Sud",
  "South Korea": "Corée du Sud",
  Spain: "Espagne",
  Sweden: "Suède",
  Switzerland: "Suisse",
  Taiwan: "Taïwan",
  Thailand: "Thaïlande",
  "United Kingdom": "Royaume-Uni",
  "United States": "États-Unis",
  Vietnam: "Viêt Nam",
}

export function countryLabel(country: string) {
  return COUNTRY_LABELS[country] ?? country
}

/* Continent des pays du jeu de données : prérempli dans le formulaire d'une université */
export const COUNTRY_CONTINENTS: Record<string, ApiContinent> = {
  Argentina: "SOUTH_AMERICA",
  Australia: "OCEANIA",
  Austria: "EUROPE",
  Belgium: "EUROPE",
  Brazil: "SOUTH_AMERICA",
  Canada: "NORTH_AMERICA",
  Chile: "SOUTH_AMERICA",
  China: "ASIA",
  Colombia: "SOUTH_AMERICA",
  "Czech Republic": "EUROPE",
  Denmark: "EUROPE",
  Egypt: "AFRICA",
  Estonia: "EUROPE",
  Finland: "EUROPE",
  France: "EUROPE",
  Germany: "EUROPE",
  Greece: "EUROPE",
  "Hong Kong": "ASIA",
  Hungary: "EUROPE",
  India: "ASIA",
  Indonesia: "ASIA",
  Ireland: "EUROPE",
  Israel: "ASIA",
  Italy: "EUROPE",
  Japan: "ASIA",
  Lebanon: "ASIA",
  Malaysia: "ASIA",
  Mexico: "NORTH_AMERICA",
  Morocco: "AFRICA",
  Netherlands: "EUROPE",
  "New Zealand": "OCEANIA",
  Norway: "EUROPE",
  Peru: "SOUTH_AMERICA",
  Poland: "EUROPE",
  Portugal: "EUROPE",
  Senegal: "AFRICA",
  Singapore: "ASIA",
  "South Africa": "AFRICA",
  "South Korea": "ASIA",
  Spain: "EUROPE",
  Sweden: "EUROPE",
  Switzerland: "EUROPE",
  Taiwan: "ASIA",
  Thailand: "ASIA",
  "United Kingdom": "EUROPE",
  "United States": "NORTH_AMERICA",
  Vietnam: "ASIA",
}

/** Pays proposés dans le formulaire (nom anglais enregistré, libellé français affiché), triés en français */
export const COUNTRY_OPTIONS = Object.entries(COUNTRY_LABELS)
  .map(([value, label]) => ({ value, label }))
  .sort((a, b) => a.label.localeCompare(b.label, "fr"))

/** Langues des cours proposées dans le formulaire, triées en français */
export const LANGUAGE_OPTIONS = Object.entries(LANGUAGE_LABELS)
  .map(([code, label]) => ({ code, label }))
  .sort((a, b) => a.label.localeCompare(b.label, "fr"))

export function slugify(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
}

/** « CC BY-SA 3.0 de » → https://creativecommons.org/licenses/by-sa/3.0/de/deed.fr */
export function licenseUrl(license: string): string | undefined {
  if (license === "CC0") return "https://creativecommons.org/publicdomain/zero/1.0/deed.fr"
  if (license === "FAL") return "https://artlibre.org/licence/lal/"
  if (license === "KOGL Type 1") return "https://www.kogl.or.kr/info/licenseTypeEn.do"
  const match = /^CC (BY(?:-SA)?) (\d\.\d)(?: ([a-z]{2}))?$/.exec(license)
  if (!match) return undefined
  const [, type, version, port] = match
  return `https://creativecommons.org/licenses/${type.toLowerCase()}/${version}/${port ? `${port}/` : ""}deed.fr`
}

/* Sur Commons, Special:FilePath accepte ?width= et redirige vers une miniature : on évite de charger l'original. */
const PHOTO_WIDTH = 960

/** Page qui présente la photo, et nom du site : « Wikimedia Commons », « unsplash.com »… */
export function photoSource({ credit, url }: Pick<ApiPhoto, "credit" | "url">) {
  const sourceUrl = credit ?? url
  return {
    sourceUrl,
    sourceName: isCommonsAddress(sourceUrl) ? "Wikimedia Commons" : new URL(sourceUrl).hostname.replace(/^www\./, ""),
  }
}

export function toPhoto(photo: ApiPhoto): Photo {
  const license = photo.license ?? "Licence non précisée"
  return {
    src: hasThumbnails(photo.url) ? `${photo.url}?width=${PHOTO_WIDTH}` : photo.url,
    alt: photo.alt,
    author: photo.author ?? "Auteur inconnu",
    license,
    licenseUrl: licenseUrl(license),
    ...photoSource(photo),
  }
}

export function toMapDestination(university: ApiUniversity): MapDestination {
  const photo = university.photos?.[0]
  return {
    slug: slugify(university.name),
    name: university.name,
    city: university.city,
    country: countryLabel(university.country),
    continent: CONTINENT_LABELS[university.continent],
    lat: university.latitude,
    lon: university.longitude,
    language: languageLabel(university.language),
    placesAvailable: university.placesAvailable,
    englishLevel: englishLevelLabel(university.requiredEnglishLevelType, university.requiredEnglishLevelScore),
    englishTier: englishTier(university.requiredEnglishLevelType, university.requiredEnglishLevelScore),
    monthlyCost: university.totalMonthlyCost,
    photo: photo ? toPhoto(photo) : undefined,
  }
}

export function toDestinationSummary(university: ApiUniversity): DestinationSummary {
  const photo = university.photos?.[0]
  return {
    slug: slugify(university.name),
    name: university.name,
    city: university.city,
    country: countryLabel(university.country),
    continent: CONTINENT_LABELS[university.continent],
    lat: university.latitude,
    lon: university.longitude,
    photo: photo ? toPhoto(photo) : undefined,
  }
}
