import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { AdminDashboard } from "@/components/admin/admin-dashboard"
import type { ApiWishDemand } from "@/lib/admin-types"
import { httpError, mockApi } from "@/test/api"
import { run } from "@/test/fixtures"

const demand = (overrides: Partial<ApiWishDemand> = {}): ApiWishDemand => ({
  totalStudents: 1000,
  totalCapacity: 800,
  universities: Array.from({ length: 16 }, (_, i) => ({
    universityId: `u${i}`,
    name: `Université ${i}`,
    country: "Japan",
    capacity: 4,
    firstChoiceDemand: 10 - i,
    totalDemand: 30,
    demandRatio: i === 1 ? null : 2.5,
  })),
  ...overrides,
})

describe("AdminDashboard", () => {
  it("présente les chiffres clés et les 15 destinations les plus demandées", async () => {
    mockApi({ "GET /statistics/wishes": demand(), "GET /assignment-runs": [] })
    render(<AdminDashboard />)
    expect(screen.getByText("Chargement des statistiques…")).toBeInTheDocument()

    expect(await screen.findByText("Places par étudiant")).toBeInTheDocument()
    expect(screen.getByText("0,8")).toBeInTheDocument()
    expect(screen.getByText("Moins de places que d’étudiants")).toBeInTheDocument()
    expect(screen.getByText("Non publiés")).toBeInTheDocument()
    expect(screen.getByText("Les vœux restent modifiables")).toBeInTheDocument()

    const table = screen.getByRole("table", { name: /15 destinations/ })
    const rows = within(table).getAllByRole("row").slice(1)
    expect(rows).toHaveLength(15)
    expect(rows[0]).toHaveTextContent("Université 0 (Japon)")
    expect(rows[1]).toHaveTextContent("—")
    expect(await screen.findByText("Aucune simulation pour l’instant.")).toBeInTheDocument()
  })

  it("indique la publication et liste les 3 dernières simulations", async () => {
    mockApi({
      "GET /statistics/wishes": demand({ totalStudents: 0, totalCapacity: 10 }),
      "GET /assignment-runs": [
        run({ id: "a", publishedAt: "2026-12-01T14:00:00.000Z" }),
        run({ id: "b", algorithm: "BOSTON" }),
        run({ id: "c" }),
        run({ id: "d" }),
      ],
    })
    render(<AdminDashboard />)
    expect(await screen.findByText("Publiés")).toBeInTheDocument()
    expect(screen.getByText(/^Le 1 déc\. 2026/)).toBeInTheDocument()
    expect(screen.queryByText("Moins de places que d’étudiants")).not.toBeInTheDocument()

    const runs = within(screen.getByRole("region", { name: "Dernières simulations" })).getAllByRole("listitem")
    expect(runs).toHaveLength(3)
    expect(runs[0]).toHaveTextContent("Publiée")
    expect(runs[0]).toHaveTextContent("40,9 % de premiers vœux, 5 % de non-affectés")
    expect(runs[1]).toHaveTextContent("Boston (acceptation immédiate)")
    expect(within(runs[1]).getByRole("link", { name: /Détails/ })).toHaveAttribute("href", "/admin/simulations/b")
  })

  it("affiche les erreurs de chargement", async () => {
    mockApi({ "GET /statistics/wishes": httpError(403), "GET /assignment-runs": httpError(500) })
    render(<AdminDashboard />)
    expect(await screen.findAllByRole("alert")).toHaveLength(2)
  })
})
