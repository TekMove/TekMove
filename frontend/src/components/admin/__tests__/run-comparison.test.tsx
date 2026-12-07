import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { RunComparison } from "@/components/admin/run-comparison"
import { httpError, mockApi } from "@/test/api"
import { comparison, run } from "@/test/fixtures"
import { setLocation } from "@/test/navigation"

const PATH = "GET /assignment-runs/comparison?left=run-1&right=run-2&limit=50"

describe("RunComparison", () => {
  it("invite à choisir deux simulations quand l'URL n'en donne pas", () => {
    const api = mockApi()
    render(<RunComparison />)
    expect(screen.getByRole("link", { name: "page des simulations" })).toHaveAttribute("href", "/admin/simulations")
    expect(api.fetch).not.toHaveBeenCalled()
  })

  it("compare les indicateurs côte à côte, avec l'écart B − A", async () => {
    setLocation("/admin/simulations/comparaison", "gauche=run-1&droite=run-2")
    mockApi({ [PATH]: comparison() })
    render(<RunComparison />)
    expect(screen.getByText("Comparaison en cours…")).toBeInTheDocument()

    const table = await screen.findByRole("table", { name: /Indicateurs des simulations A et B/ })
    expect(within(table).getAllByRole("columnheader")[1]).toHaveTextContent("A : Gale-Shapley · Mérite académique v2")
    expect(within(table).getAllByRole("columnheader")[2]).toHaveTextContent("B : Boston · Mérite académique v2")
    const rows = within(table).getAllByRole("row").slice(1)
    expect(rows[0]).toHaveTextContent("+10")
    expect(rows[1]).toHaveTextContent("+5,5 pt")
    expect(rows[2]).toHaveTextContent("−1 pt")
    expect(rows[3]).toHaveTextContent("Rang moyen obtenu1,8——")
    expect(rows[5]).toHaveTextContent("0 ms")
    expect(screen.getByText(/A est stable, B est instable/)).toBeInTheDocument()
    expect(screen.getByText(/portent sur la même population/)).toBeInTheDocument()
  })

  it("liste les universités et les étudiants dont l'affectation change", async () => {
    setLocation("/admin/simulations/comparaison", "gauche=run-1&droite=run-2")
    mockApi({ [PATH]: comparison() })
    render(<RunComparison />)
    const universities = await screen.findByRole("table", { name: "Affectés par université dans A et B" })
    const names = within(universities).getAllByRole("rowheader").map((th) => th.textContent)
    expect(names).toEqual(["University of Tokyo", "Université supprimée"])
    expect(within(universities).getAllByRole("row")[1]).toHaveTextContent("−1")

    expect(screen.getByText("3 étudiants (les 2 premiers sont affichés).")).toBeInTheDocument()
    const students = within(screen.getByRole("table", { name: /Affectation de chaque étudiant/ })).getAllByRole("row").slice(1)
    expect(students[0]).toHaveTextContent("University of Tokyo (vœu n° 1)")
    expect(students[0]).toHaveTextContent("Non affecté")
    expect(students[1]).toHaveTextContent("Étudiant supprimé")
    expect(students[1]).toHaveTextContent("Gone (vœu n° 2)")
  })

  it("prévient quand les populations diffèrent, et quand rien ne change", async () => {
    setLocation("/admin/simulations/comparaison", "gauche=run-1&droite=run-2")
    mockApi({
      [PATH]: comparison({
        sameInput: false,
        left: run({ isStable: false }),
        right: run({ id: "run-2" }),
        delta: { successfulAssignments: 0, firstChoicePercentage: 0, nonAssignedPercentage: 0, averageRank: -0.2, blockingPairCount: 0, durationMs: 3 },
        universities: [],
        changedStudents: { total: 0, items: [] },
      }),
    })
    render(<RunComparison />)
    expect(await screen.findByText(/ne portent pas sur la même population/)).toBeInTheDocument()
    expect(screen.getByText(/A est instable, B est stable/)).toBeInTheDocument()
    expect(screen.getByText("Aucune : chaque université a le même nombre d’affectés.")).toBeInTheDocument()
    expect(screen.getByText("0 étudiant.")).toBeInTheDocument()
    expect(screen.getByText("−0,2")).toBeInTheDocument()
    expect(screen.queryByRole("table", { name: /Affectation de chaque étudiant/ })).not.toBeInTheDocument()
  })

  it("affiche une erreur", async () => {
    setLocation("/admin/simulations/comparaison", "gauche=run-1&droite=run-2")
    mockApi({ [PATH]: httpError(404) })
    render(<RunComparison />)
    expect(await screen.findByRole("alert")).toHaveTextContent("introuvable")
  })
})
