import type { ApiContinent, ApiPhoto, ApiUniversity, Continent, DestinationSummary, Photo } from "@/lib/types"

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

/* Special:FilePath accepte ?width= et redirige vers une miniature : on évite de charger l'original. */
const PHOTO_WIDTH = 960

export function toPhoto(photo: ApiPhoto): Photo {
  const license = photo.license ?? "Licence non précisée"
  return {
    src: `${photo.url}?width=${PHOTO_WIDTH}`,
    alt: photo.alt,
    author: photo.author ?? "Auteur inconnu",
    license,
    licenseUrl: licenseUrl(license),
    sourceUrl: photo.credit ?? photo.url,
    sourceName: "Wikimedia Commons",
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
