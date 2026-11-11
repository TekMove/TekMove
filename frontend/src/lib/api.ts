import dataset from "@/data/universities.json"
import { slugify } from "@/lib/destinations"
import type { ApiContinent, ApiSourceField, ApiUniversity } from "@/lib/types"

/*
 * SOURCE DES DONNÉES PROVISOIRE : le site lit une copie locale du jeu de données
 * (src/data/universities.json, recopiée depuis back-end/universities.json) tant que l'API
 * n'est pas branchée. Les composants appellent seulement `getUniversities()` :
 * pour passer à l'API, il suffira de remplacer le corps de cette fonction.
 */

/** Liste des 100 universités (identifiants dérivés du nom, comme le ferait la base). */
export async function getUniversities(): Promise<ApiUniversity[] | null> {
  return dataset.universities.map((university) => {
    const id = slugify(university.name)
    return {
      ...university,
      id,
      continent: university.continent as ApiContinent,
      requiredEnglishLevelType: university.requiredEnglishLevelType as "TOEIC" | "IELTS",
      photos: university.photos.map((photo, index) => ({ ...photo, id: `${id}-photo-${index}` })),
      sources: university.sources.map((source, index) => ({
        ...source,
        id: `${id}-source-${index}`,
        fields: source.fields as ApiSourceField[],
      })),
    }
  })
}

/*
 * EXEMPLE POUR LE FUTUR : appel à l'API une fois la base et les routes en place.
 * À mettre dans getUniversities() à la place de la lecture locale.
 *
 * import { connection } from "next/server"
 *
 * // Lu côté serveur uniquement : http://backend:3000 dans Docker, http://localhost:3000 en local.
 * const API_URL = process.env.API_URL ?? "http://localhost:3000"
 *
 * export async function getUniversities(): Promise<ApiUniversity[] | null> {
 *   await connection() // lecture à chaque requête, jamais au build (l'API n'y est pas joignable)
 *   try {
 *     const response = await fetch(`${API_URL}/api/universities`)
 *     if (!response.ok) {
 *       console.error(`[api] GET /api/universities a répondu ${response.status}`)
 *       return null
 *     }
 *     return (await response.json()) as ApiUniversity[]
 *   } catch (error) {
 *     console.error(`[api] API injoignable à ${API_URL} : vérifiez que le back-end tourne.`, error)
 *     return null // les pages affichent alors « momentanément indisponible »
 *   }
 * }
 *
 * Réponse probable de GET /api/universities (un élément), d'après le jeu de données :
 *
 * {
 *   "id": "5f0c…-uuid",
 *   "name": "University of Tokyo",
 *   "country": "Japan",
 *   "city": "Tokyo",
 *   "latitude": 35.7134,
 *   "longitude": 139.7623,
 *   "continent": "ASIA",
 *   "description": "Université nationale fondée en 1877, …",
 *   "language": "EN",
 *   "placesAvailable": 8,
 *   "minGpa": 3.4,
 *   "requiredEnglishLevelType": "TOEIC",
 *   "requiredEnglishLevelScore": 800,
 *   "durationMonths": 6,
 *   "periodStart": "2027-04-01T00:00:00.000Z",
 *   "periodEnd": "2027-09-30T00:00:00.000Z",
 *   "fees": 0,
 *   "costAccommodation": 724,
 *   "costFood": 399,
 *   "costTransport": 68,
 *   "totalMonthlyCost": 1191,
 *   "photos": [
 *     {
 *       "id": "…-uuid",
 *       "url": "https://commons.wikimedia.org/wiki/Special:FilePath/The_Yasuda_auditorium_in_the_University_of_Tokyo.jpg",
 *       "alt": "L'auditorium Yasuda de l'Université de Tokyo, …",
 *       "caption": "Yasuda Auditorium at the University of Tokyo",
 *       "license": "CC BY-SA 3.0",
 *       "author": "NShunsuke, Laichuan Yinfu",
 *       "credit": "https://commons.wikimedia.org/wiki/File:The_Yasuda_auditorium_in_the_University_of_Tokyo.jpg"
 *     }
 *   ],
 *   "sources": [
 *     {
 *       "id": "…-uuid",
 *       "fields": ["IDENTITY", "DESCRIPTION"],
 *       "title": "Wikipédia (en) : University of Tokyo",
 *       "url": "https://en.wikipedia.org/wiki/University_of_Tokyo",
 *       "accessedAt": "2026-11-05"
 *     }
 *   ]
 * }
 */
