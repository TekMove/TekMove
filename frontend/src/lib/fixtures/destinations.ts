import type { DestinationSummary } from "@/lib/types"

/*
 * DONNÉES PROVISOIRES pour développer l'interface avant le jeu de données (#3).
 * - Universités réelles, sans logo (règle du sujet).
 * - Coordonnées approximatives : à vérifier et à sourcer (« chaque donnée réelle indique sa source »).
 * - Aucune photo tant qu'on n'a pas de photo sous licence libre avec auteur, licence et source.
 * Les trois premières apparaissent sur l'accueil, les six couvrent les six continents.
 */
export const sampleDestinations: DestinationSummary[] = [
  {
    slug: "university-of-melbourne",
    name: "University of Melbourne",
    city: "Melbourne",
    country: "Australie",
    continent: "Océanie",
    lat: -37.7963,
    lon: 144.9614,
  },
  {
    slug: "university-of-cape-town",
    name: "University of Cape Town",
    city: "Le Cap",
    country: "Afrique du Sud",
    continent: "Afrique",
    lat: -33.9577,
    lon: 18.4612,
  },
  {
    slug: "universidad-de-chile",
    name: "Universidad de Chile",
    city: "Santiago",
    country: "Chili",
    continent: "Amérique du Sud",
    lat: -33.4424,
    lon: -70.6511,
  },
  {
    slug: "technische-universitat-munchen",
    name: "Technische Universität München",
    city: "Munich",
    country: "Allemagne",
    continent: "Europe",
    lat: 48.1497,
    lon: 11.5679,
  },
  {
    slug: "university-of-tokyo",
    name: "The University of Tokyo",
    city: "Tokyo",
    country: "Japon",
    continent: "Asie",
    lat: 35.7126,
    lon: 139.762,
  },
  {
    slug: "mcgill-university",
    name: "McGill University",
    city: "Montréal",
    country: "Canada",
    continent: "Amérique du Nord",
    lat: 45.5048,
    lon: -73.5772,
  },
]

export const featuredDestinations = sampleDestinations.slice(0, 3)
