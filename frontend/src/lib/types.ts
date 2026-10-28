/*
 * Types PROVISOIRES, le temps d'avoir le schéma de données du back (#4) et la spec OpenAPI.
 * Ils seront remplacés par les types générés depuis l'API.
 */

export type Continent =
  | "Europe"
  | "Asie"
  | "Afrique"
  | "Amérique du Nord"
  | "Amérique du Sud"
  | "Océanie"

/** Sujet : photos sous licence libre, avec auteur, licence et texte alternatif. Aucun champ n'est optionnel. */
export type Photo = {
  src: string
  alt: string
  author: string
  license: string
  licenseUrl: string
  sourceUrl: string
  sourceName: string
}

export type DestinationSummary = {
  slug: string
  name: string
  city: string
  country: string
  continent: Continent
  lat: number
  lon: number
  photo?: Photo
}
