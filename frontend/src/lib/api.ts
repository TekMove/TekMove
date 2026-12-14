import { connection } from "next/server"

import type { ApiUniversity } from "@/lib/types"

/*
 * Lecture des données publiques depuis le serveur Next.js (composants serveur).
 * URL du back-end : http://localhost:3000 en local, http://backend:3000 dans Docker Compose.
 * Les données propres à un utilisateur (vœux, résultat, administration) passent par
 * lib/api-client.ts, depuis le navigateur, avec le cookie de session.
 */
const API_URL = process.env.API_URL ?? "http://localhost:3000"

async function getPublic<T>(path: string): Promise<T | null> {
  // Lecture à chaque requête, jamais au build : l'API n'est pas joignable pendant `next build`
  await connection()
  try {
    const response = await fetch(`${API_URL}/api${path}`, { headers: { Accept: "application/json" } })
    if (!response.ok) {
      console.error(`[api] GET /api${path} a répondu ${response.status} (API_URL=${API_URL})`)
      return null
    }
    return (await response.json()) as T
  } catch (error) {
    console.error(`[api] API injoignable à ${API_URL} : vérifiez que le back-end tourne.`, error)
    return null
  }
}

/** Toutes les universités, avec leurs photos et leurs sources. `null` si l'API ne répond pas. */
export function getUniversities() {
  return getPublic<ApiUniversity[]>("/universities")
}
