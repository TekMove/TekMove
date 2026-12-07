import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { RunDetail } from "@/components/admin/run-detail"
import type { ApiRunResults, ApiRunStatistics } from "@/lib/admin-types"
import { httpError, mockApi } from "@/test/api"
import { run, summary } from "@/test/fixtures"

const stats = (overrides: Partial<ApiRunStatistics> = {}): ApiRunStatistics => ({
  studentCount: 10,
  assigned: 8,
  unassigned: 2,
  rankDistribution: [
    { rank: 1, count: 5 },
    { rank: 2, count: 3 },
  ],
  universities: [
    { universityId: "a", name: "Peu rempli", country: "France", capacity: 4, assigned: 1, fillRate: 25, firstChoiceDemand: 1, totalDemand: 2, demandRatio: 0.25 },
    { universityId: "b", name: "Plein", country: "Japan", capacity: 2, assigned: 2, fillRate: 100, firstChoiceDemand: 6, totalDemand: 9, demandRatio: 3 },
    { universityId: "c", name: "Sans place", country: "Chile", capacity: 0, assigned: 0, fillRate: null, firstChoiceDemand: 0, totalDemand: 0, demandRatio: null },
  ],
  ...overrides,
})

const results = (overrides: Partial<ApiRunResults> = {}): ApiRunResults => ({
  total: 45,
  page: 1,
  pageSize: 20,
  items: [
    { studentProfileId: "s1", name: "Alex Martin", email: "a@eccsys.com", score: 12.5, finalRank: 2, university: summary() },
    { studentProfileId: "s2", name: "Sam Petit", email: "s@eccsys.com", score: 3, finalRank: null, university: null },
  ],
  ...overrides,
})

function mock(routes = {}) {
  return mockApi({
    "GET /assignment-runs/run-1": run(),
    "GET /assignment-runs/run-1/statistics": stats(),
    "GET /assignment-runs/run-1/results": results(),
    ...routes,
  })
}

describe("RunDetail", () => {
  it("présente les indicateurs de la simulation", async () => {
    mock()
    render(<RunDetail id="run-1" />)
    expect(screen.getByText("Chargement de la simulation…")).toBeInTheDocument()
    expect(await screen.findByRole("heading", { level: 1, name: "Gale-Shapley (mariage stable)" })).toBeInTheDocument()
    expect(screen.getByText(/Mérite académique v2 · .* · graine 42$/)).toBeInTheDocument()
    expect(screen.getByText("Stable")).toBeInTheDocument()
    expect(screen.getByText("1,8")).toBeInTheDocument()
    expect(screen.getByText(/empreinte des données abcdef012345… · empreinte du résultat 0123456789ab…/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Simulations" })).toHaveAttribute("href", "/admin/simulations")
  })

  it("signale une simulation publiée et instable", async () => {
    mock({ "GET /assignment-runs/run-1": run({ publishedAt: "2026-12-01T14:00:00.000Z", isStable: false, blockingPairCount: 4, averageRank: null }) })
    render(<RunDetail id="run-1" />)
    expect(await screen.findByText(/· publiée$/)).toBeInTheDocument()
    expect(screen.getByText("4 paires bloquantes")).toBeInTheDocument()
    expect(screen.getByText("Rang moyen").nextSibling).toHaveTextContent("—")
  })

  it("répartit les étudiants par rang obtenu et trie les universités par remplissage", async () => {
    mock()
    render(<RunDetail id="run-1" />)
    const ranks = await screen.findByRole("table", { name: /selon le rang du vœu obtenu/ })
    const rows = within(ranks).getAllByRole("row").slice(1).map((r) => r.textContent)
    expect(rows).toEqual(["Vœu n° 1550 %", "Vœu n° 2330 %", "Non affectés220 %"])

    const fill = screen.getByRole("table", { name: /taux de remplissage/ })
    const names = within(fill).getAllByRole("rowheader").map((th) => th.textContent)
    expect(names).toEqual(["Plein (Japon)", "Peu rempli (France)", "Sans place (Chili)"])
    expect(within(fill).getAllByRole("row")[3]).toHaveTextContent("—")
  })

  it("évite la division par zéro pour une simulation vide", async () => {
    mock({ "GET /assignment-runs/run-1/statistics": stats({ studentCount: 0, unassigned: 0, rankDistribution: [{ rank: 1, count: 0 }] }) })
    render(<RunDetail id="run-1" />)
    const ranks = await screen.findByRole("table", { name: /selon le rang/ })
    expect(within(ranks).getAllByText("0 %")).toHaveLength(2)
  })

  it("affiche les erreurs de chargement", async () => {
    mock({
      "GET /assignment-runs/run-1": httpError(404),
      "GET /assignment-runs/run-1/statistics": httpError(404),
      "GET /assignment-runs/run-1/results": httpError(404),
    })
    render(<RunDetail id="run-1" />)
    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(3))
    expect(screen.queryByRole("navigation", { name: "Pages de résultats" })).not.toBeInTheDocument()
  })

  it("liste les résultats par étudiant, avec pagination", async () => {
    const api = mock()
    render(<RunDetail id="run-1" />)
    const table = await screen.findByRole("table", { name: "Résultats, page 1 sur 3" })
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent("University of Tokyo (vœu n° 2)")
    expect(within(table).getAllByRole("row")[2]).toHaveTextContent("Non affecté")
    expect(screen.getByText("45 étudiants")).toBeInTheDocument()

    const pages = screen.getByRole("navigation", { name: "Pages de résultats" })
    expect(within(pages).getByRole("button", { name: "Page précédente" })).toBeDisabled()
    await userEvent.click(within(pages).getByRole("button", { name: "Page suivante" }))
    expect(within(pages).getByText("Page 2 sur 3")).toBeInTheDocument()
    await waitFor(() => expect(api.calls("GET /assignment-runs/run-1/results?page=2&pageSize=20")).toHaveLength(1))
    await userEvent.click(within(pages).getByRole("button", { name: "Page précédente" }))
    expect(within(pages).getByText("Page 1 sur 3")).toBeInTheDocument()
  })

  it("filtre par nom et par situation, en revenant à la première page", async () => {
    const api = mock()
    render(<RunDetail id="run-1" />)
    await screen.findByRole("table", { name: /Résultats, page/ })
    await userEvent.click(screen.getByRole("button", { name: "Page suivante" }))
    await userEvent.type(screen.getByLabelText("Rechercher un étudiant"), "alex")
    await userEvent.selectOptions(screen.getByLabelText("Situation"), "UNASSIGNED")
    expect(screen.getByText("Page 1 sur 3")).toBeInTheDocument()
    await waitFor(() =>
      expect(api.calls("GET /assignment-runs/run-1/results?page=1&pageSize=20&search=alex&status=UNASSIGNED")).toHaveLength(1),
    )
  })

  it("au singulier et sans tableau quand la page est vide", async () => {
    mock({ "GET /assignment-runs/run-1/results": results({ total: 1, items: [] }) })
    render(<RunDetail id="run-1" />)
    expect(await screen.findByText("1 étudiant")).toBeInTheDocument()
    expect(screen.queryByRole("table", { name: /Résultats, page/ })).not.toBeInTheDocument()
    expect(screen.getByText("Page 1 sur 1")).toBeInTheDocument()
  })

  it("compte au moins une page même sans résultat", async () => {
    mock({ "GET /assignment-runs/run-1/results": results({ total: 0, items: [] }) })
    render(<RunDetail id="run-1" />)
    expect(await screen.findByText("Page 1 sur 1")).toBeInTheDocument()
    expect(screen.getByText("0 étudiant")).toBeInTheDocument()
  })
})
