import { vi } from "vitest"

/*
 * Faux back-end pour les composants qui appellent /api (via lib/api-client.ts).
 * Les routes sont indexées par « MÉTHODE /chemin » (sans le préfixe /api), avec ou sans query string :
 *
 *   const api = mockApi({ "GET /rules": [config], "DELETE /rules/r1": noContent() })
 *   ...
 *   expect(api.calls("DELETE /rules/r1")).toHaveLength(1)
 *
 * Une route peut être une valeur (réponse 200 en JSON), une réponse construite avec
 * httpError() / noContent() / networkError() / deferred(), des réponses successives avec
 * sequence() (la dernière est répétée) ou une fonction qui reçoit le corps JSON envoyé.
 */
const RESPONSE = Symbol("response")
const SEQUENCE = Symbol("sequence")

type Built = { [RESPONSE]: true; status: number; body?: unknown; network?: boolean; pending?: Promise<unknown> }
type Reply = unknown
type Sequence = { [SEQUENCE]: Reply[] }
export type Route = Reply | Sequence | ((body: unknown) => Reply)

/** Réponses successives : la première au premier appel, etc. ; la dernière est répétée */
export const sequence = (...replies: Reply[]): Sequence => ({ [SEQUENCE]: replies })

export const httpError = (status: number, message = "error"): Built => ({ [RESPONSE]: true, status, body: { message } })
export const noContent = (): Built => ({ [RESPONSE]: true, status: 204 })
export const networkError = (): Built => ({ [RESPONSE]: true, status: 0, network: true })

/** Réponse qui n'arrive qu'à l'appel de resolve() : pour vérifier les états « en cours » */
export function deferred<T = unknown>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject, reply: { [RESPONSE]: true, status: 200, pending: promise } as Built }
}

const isBuilt = (value: unknown): value is Built => typeof value === "object" && value !== null && RESPONSE in value

export function mockApi(initial: Record<string, Route> = {}) {
  const routes = new Map(Object.entries(initial))
  const counters = new Map<string, number>()
  const log: { key: string; body: unknown }[] = []

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input).replace(/^https?:\/\/[^/]+/, "")
    const path = url.replace(/^\/api/, "")
    const method = init.method ?? "GET"
    const exact = `${method} ${path}`
    const key = routes.has(exact) ? exact : `${method} ${path.split("?")[0]}`
    const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined
    log.push({ key: exact, body })

    if (!routes.has(key)) throw new Error(`Route non simulée : ${exact}`)
    let route = routes.get(key)
    if (typeof route === "object" && route !== null && SEQUENCE in route) {
      const replies = (route as Sequence)[SEQUENCE]
      const index = counters.get(key) ?? 0
      counters.set(key, index + 1)
      route = replies[Math.min(index, replies.length - 1)]
    }
    const reply = typeof route === "function" ? (route as (body: unknown) => Reply)(body) : route
    if (isBuilt(reply)) {
      if (reply.network) throw new TypeError("Failed to fetch")
      const data = reply.pending ? await reply.pending : reply.body
      return new Response(reply.status === 204 ? null : JSON.stringify(data), {
        status: reply.status,
        headers: { "Content-Type": "application/json" },
      })
    }
    return new Response(JSON.stringify(reply), { status: 200, headers: { "Content-Type": "application/json" } })
  })
  vi.stubGlobal("fetch", fetchMock)

  return {
    fetch: fetchMock,
    /** Remplace ou ajoute une route en cours de test */
    set(key: string, route: Route) {
      routes.set(key, route)
      counters.delete(key)
    },
    /** Corps JSON des appels reçus pour « MÉTHODE /chemin?query » */
    calls(key: string) {
      return log.filter((entry) => entry.key === key || entry.key.split("?")[0] === key).map((entry) => entry.body)
    },
  }
}
