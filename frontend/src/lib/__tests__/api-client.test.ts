import { describe, expect, it, vi } from "vitest"

import { apiFetch, ApiError } from "@/lib/api-client"
import { httpError, mockApi, networkError, noContent } from "@/test/api"

describe("ApiError", () => {
  it.each([
    [0, /injoignable/],
    [400, /pas valides/],
    [401, /session a expiré/],
    [403, /pas accès/],
    [404, /introuvable/],
    [409, /état actuel/],
    [429, /Trop de tentatives/],
    [500, /erreur est survenue/],
  ])("traduit le code %i en français", (status, message) => {
    const error = new ApiError(status, "detail")
    expect(error.message).toMatch(message)
    expect(error.status).toBe(status)
    expect(error.detail).toBe("detail")
    expect(error.name).toBe("ApiError")
  })
})

describe("apiFetch", () => {
  it("appelle /api sur la même origine et renvoie le JSON", async () => {
    const api = mockApi({ "GET /rules": [{ id: "r1" }] })
    await expect(apiFetch("/rules")).resolves.toEqual([{ id: "r1" }])
    expect(api.fetch).toHaveBeenCalledWith(
      "/api/rules",
      expect.objectContaining({ credentials: "same-origin", headers: { Accept: "application/json" } }),
    )
  })

  it("ajoute Content-Type quand un corps est envoyé, et garde les en-têtes fournis", async () => {
    const api = mockApi({ "POST /rules": { id: "r2" } })
    await apiFetch("/rules", { method: "POST", body: JSON.stringify({ name: "x" }), headers: { "X-Test": "1" } })
    expect(api.fetch.mock.calls[0][1]?.headers).toEqual({
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Test": "1",
    })
    expect(api.calls("POST /rules")).toEqual([{ name: "x" }])
  })

  it("renvoie undefined pour une réponse 204", async () => {
    mockApi({ "DELETE /rules/r1": noContent() })
    await expect(apiFetch("/rules/r1", { method: "DELETE" })).resolves.toBeUndefined()
  })

  it("lève une ApiError avec le message du back-end", async () => {
    mockApi({ "GET /rules": httpError(404, "Rule not found") })
    await expect(apiFetch("/rules")).rejects.toMatchObject({ status: 404, detail: "Rule not found" })
  })

  it("se rabat sur le statusText quand le corps n'est pas du JSON, et journalise les erreurs 5xx", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.stubGlobal("fetch", vi.fn(async () => new Response("oops", { status: 503, statusText: "Service Unavailable" })))
    await expect(apiFetch("/rules", { method: "PUT" })).rejects.toMatchObject({ status: 503, detail: "Service Unavailable" })
    expect(log).toHaveBeenCalledWith(expect.stringContaining("PUT /api/rules : 503"))
  })

  it("transforme une erreur réseau en ApiError de statut 0", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    mockApi({ "GET /rules": networkError() })
    const error = await apiFetch("/rules").catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 0 })
    expect(log).toHaveBeenCalledWith(expect.stringContaining("GET /api/rules : réseau"), expect.anything())
  })
})
