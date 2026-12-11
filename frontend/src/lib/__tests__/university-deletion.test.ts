import { afterEach, describe, expect, it, vi } from "vitest"

import { blockedMessage, deleteUniversity, deletionMessage } from "@/lib/university-deletion"
import { httpError, mockApi, noContent } from "@/test/api"

const lyon = { id: "uni-lyon", name: "Université de Lyon" }
const impact = (patch = {}) => ({ publishedRun: null, simulations: 0, students: 0, ...patch })

afterEach(() => {
  vi.restoreAllMocks()
})

describe("deletionMessage", () => {
  it("annonce les simulations et les vœux supprimés avec l'université", () => {
    expect(deletionMessage("Lyon", impact())).toBe("Supprimer « Lyon » ? Cette action est définitive.")
    expect(deletionMessage("Lyon", impact({ simulations: 1, students: 1 }))).toBe(
      "Supprimer « Lyon » ? Cette action est définitive.\n\n" +
        "1 simulation non publiée l’utilise : elle sera aussi supprimée.\n\n" +
        "1 étudiant l’a dans ses vœux : ce vœu sera retiré et les vœux suivants remonteront d’un rang.",
    )
    expect(deletionMessage("Lyon", impact({ simulations: 3, students: 12 }))).toContain(
      "3 simulations non publiées l’utilisent : elles seront aussi supprimées.\n\n12 étudiants l’ont dans leurs vœux",
    )
  })
})

describe("deleteUniversity", () => {
  const impactRoute = "GET /universities/uni-lyon/deletion-impact"

  it("supprime après confirmation", async () => {
    const api = mockApi({ [impactRoute]: impact({ simulations: 2 }), "DELETE /universities/uni-lyon": noContent() })
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true)
    await expect(deleteUniversity(lyon)).resolves.toEqual({ status: "deleted" })
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining("2 simulations non publiées"))
    expect(api.calls("DELETE /universities/uni-lyon")).toHaveLength(1)
  })

  it("ne supprime rien si l'administrateur annule", async () => {
    const api = mockApi({ [impactRoute]: impact() })
    vi.spyOn(window, "confirm").mockReturnValue(false)
    await expect(deleteUniversity(lyon)).resolves.toEqual({ status: "cancelled" })
    expect(api.calls("DELETE /universities/uni-lyon")).toHaveLength(0)
  })

  it("refuse tant que la simulation publiée l'utilise, sans demander de confirmation", async () => {
    mockApi({ [impactRoute]: impact({ publishedRun: { id: "run-1", algorithm: "GALE_SHAPLEY", startedAt: "2026-12-01T10:00:00.000Z" } }) })
    const confirm = vi.spyOn(window, "confirm")
    await expect(deleteUniversity(lyon)).resolves.toEqual({ status: "blocked", message: blockedMessage(lyon.name) })
    expect(confirm).not.toHaveBeenCalled()
  })

  it("traduit un refus du serveur ou une erreur", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true)
    mockApi({ [impactRoute]: impact(), "DELETE /universities/uni-lyon": httpError(409) })
    await expect(deleteUniversity(lyon)).resolves.toEqual({ status: "blocked", message: blockedMessage(lyon.name) })
    mockApi({ [impactRoute]: httpError(500) })
    await expect(deleteUniversity(lyon)).resolves.toEqual({
      status: "failed",
      message: "Une erreur est survenue sur le serveur. Réessayez dans quelques instants.",
    })
  })
})
