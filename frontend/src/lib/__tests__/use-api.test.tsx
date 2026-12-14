import { act, renderHook, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { ApiError } from "@/lib/api-client"
import { useApi } from "@/lib/use-api"
import { deferred, httpError, mockApi, sequence } from "@/test/api"

describe("useApi", () => {
  it("charge la ressource puis expose les données", async () => {
    mockApi({ "GET /rules": [{ id: "r1" }] })
    const { result } = renderHook(() => useApi("/rules"))
    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.data).toEqual([{ id: "r1" }]))
    expect(result.current).toMatchObject({ loading: false, error: undefined })
  })

  it("expose une ApiError en cas d'échec", async () => {
    mockApi({ "GET /rules": httpError(403) })
    const { result } = renderHook(() => useApi("/rules"))
    await waitFor(() => expect(result.current.error).toBeInstanceOf(ApiError))
    expect(result.current.error?.status).toBe(403)
  })

  it("enveloppe une erreur inattendue dans une ApiError de statut 0", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => Promise.reject(new SyntaxError("bad json")) })))
    const { result } = renderHook(() => useApi("/rules"))
    await waitFor(() => expect(result.current.error?.status).toBe(0))
    expect(result.current.error?.detail).toContain("bad json")
  })

  it("ne fait aucune requête quand le chemin est null", () => {
    const api = mockApi()
    const { result } = renderHook(() => useApi(null))
    expect(result.current.loading).toBe(false)
    expect(api.fetch).not.toHaveBeenCalled()
  })

  it("setData() affiche la ressource renvoyée par un enregistrement, sans requête", async () => {
    const api = mockApi({ "GET /rules": [{ id: "r1" }] })
    const { result } = renderHook(() => useApi<{ id: string }[]>("/rules"))
    await waitFor(() => expect(result.current.loading).toBe(false))
    act(() => result.current.setData([{ id: "r2" }]))
    expect(result.current.data).toEqual([{ id: "r2" }])
    expect(api.calls("GET /rules")).toHaveLength(1)
  })

  it("reload() relance la requête", async () => {
    mockApi({ "GET /rules": sequence([{ id: "r1" }], [{ id: "r2" }]) })
    const { result } = renderHook(() => useApi("/rules"))
    await waitFor(() => expect(result.current.data).toEqual([{ id: "r1" }]))
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.data).toEqual([{ id: "r2" }]))
  })

  it("ignore une réponse ou une erreur arrivée après un changement de chemin", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const slow = deferred()
    const failing = deferred()
    mockApi({ "GET /a": slow.reply, "GET /b": failing.reply, "GET /c": [{ id: "c" }] })
    const { result, rerender } = renderHook(({ path }) => useApi(path), { initialProps: { path: "/a" } })
    rerender({ path: "/b" })
    rerender({ path: "/c" })
    await waitFor(() => expect(result.current.data).toEqual([{ id: "c" }]))
    await act(async () => {
      slow.resolve({ id: "a" })
      failing.reject(new Error("trop tard"))
    })
    expect(result.current).toMatchObject({ data: [{ id: "c" }], error: undefined })
  })
})
