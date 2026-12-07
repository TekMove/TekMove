import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }))

import { getUniversities } from "@/lib/api"
import { university } from "@/test/fixtures"

describe("getUniversities (lecture côté serveur)", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {})
  })

  it("lit /api/universities sur le back-end", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([university()]), { status: 200 }))
    vi.stubGlobal("fetch", fetchMock)
    await expect(getUniversities()).resolves.toEqual([university()])
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3000/api/universities", expect.anything())
  })

  it("renvoie null si l'API répond une erreur", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })))
    await expect(getUniversities()).resolves.toBeNull()
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("a répondu 500"))
  })

  it("renvoie null si l'API est injoignable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("ECONNREFUSED"))))
    await expect(getUniversities()).resolves.toBeNull()
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("injoignable"), expect.anything())
  })
})
