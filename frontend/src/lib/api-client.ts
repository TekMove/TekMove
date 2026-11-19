/*
 * Appels à l'API depuis le navigateur (composants client).
 * Toujours sur la même origine (/api/...) : le cookie de session httpOnly, posé par le back-end
 * et limité au chemin /api, est envoyé automatiquement. Les permissions sont vérifiées côté serveur.
 */

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    /** Message du back-end (en anglais), utile en développement */
    public readonly detail: string,
  ) {
    super(ApiError.frenchMessage(status))
    this.name = "ApiError"
  }

  /** Message affiché à l'utilisateur, en français, selon le code HTTP */
  static frenchMessage(status: number) {
    switch (status) {
      case 0:
        return "Le serveur est injoignable. Vérifiez votre connexion, puis réessayez."
      case 400:
        return "Certaines informations envoyées ne sont pas valides."
      case 401:
        return "Votre session a expiré. Reconnectez-vous."
      case 403:
        return "Vous n’avez pas accès à cette action."
      case 404:
        return "L’élément demandé est introuvable."
      case 409:
        return "Cette action est impossible dans l’état actuel des données."
      case 429:
        return "Trop de tentatives. Patientez une minute avant de réessayer."
      default:
        return "Une erreur est survenue sur le serveur. Réessayez dans quelques instants."
    }
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    })
  } catch (error) {
    console.error(`[api] ${init.method ?? "GET"} /api${path} : réseau`, error)
    throw new ApiError(0, String(error))
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null
    const detail = body?.message ?? response.statusText
    if (response.status >= 500) console.error(`[api] ${init.method ?? "GET"} /api${path} : ${response.status} ${detail}`)
    throw new ApiError(response.status, detail)
  }

  return response.status === 204 ? (undefined as T) : ((await response.json()) as T)
}
