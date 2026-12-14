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
    const labels = rows.map((row) => within(row).getByRole("rowheader").textContent)
    expect(labels).toEqual([
      "Étudiants affectés",
      "Non affectés",
      "Tours lancés",
      "Affectés au tour 1",
      "Répartis sur les places restantes",
      "Écartés par un seuil, placés en dernier",
      "Premiers vœux obtenus (tour 1)",
      "Rang moyen obtenu (tour 1)",
      "Paires bloquantes (instabilité)",
      "Temps de calcul",
    ])
    expect(rows[0]).toHaveTextContent("+10")
    expect(rows[1]).toHaveTextContent("−1 pt")
    expect(rows[2]).toHaveTextContent("Tours lancés330")
    expect(rows[3]).toHaveTextContent("Affectés au tour 170 %70 %0 pt")
    expect(rows[4]).toHaveTextContent("Répartis sur les places restantes2202200")
    expect(rows[5]).toHaveTextContent("Écartés par un seuil, placés en dernier000")
    expect(rows[6]).toHaveTextContent("+5,5 pt")
    expect(rows[7]).toHaveTextContent("Rang moyen obtenu (tour 1)1,8——")
    expect(rows[9]).toHaveTextContent("0 ms")
    expect(screen.getByText(/A est stable, B est instable/)).toBeInTheDocument()
    expect(screen.getByText(/portent sur la même population/)).toBeInTheDocument()
  })

  it("prévient quand une simulation a encore des tours à lancer", async () => {
    setLocation("/admin/simulations/comparaison", "gauche=run-1&droite=run-2")
    mockApi({ [PATH]: comparison({ right: run({ id: "run-2", rounds: run().rounds.slice(0, 2), nextRound: "REMAINING_SEATS" }) }) })
    render(<RunComparison />)
    expect(await screen.findByText(/la simulation B est en cours, ses chiffres changeront aux prochains tours/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Ouvrir la simulation B pour lancer le tour 3" })).toHaveAttribute("href", "/admin/simulations/run-2")
    expect(screen.queryByText(/la simulation A est en cours/)).not.toBeInTheDocument()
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
    expect(students[0]).toHaveTextContent("University of Tokyo (tour 1, vœu n° 1)")
    expect(students[0]).toHaveTextContent("Non affecté")
    expect(students[1]).toHaveTextContent("Étudiant supprimé")
    expect(students[1]).toHaveTextContent("Gone (tour 3, places restantes)")
  })

  it("prévient quand les populations diffèrent, et quand rien ne change", async () => {
    setLocation("/admin/simulations/comparaison", "gauche=run-1&droite=run-2")
    mockApi({
      [PATH]: comparison({
        sameInput: false,
        left: run({ isStable: false }),
        right: run({
          id: "run-2",
          rounds: [...run().rounds, { ...run().rounds[2], round: 4, kind: "ELIMINATED_STUDENTS", assigned: 12 }],
        }),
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
    const rows = within(screen.getByRole("table", { name: /Indicateurs des simulations A et B/ })).getAllByRole("row")
    expect(rows[3]).toHaveTextContent("Tours lancés34+1")
    expect(rows[6]).toHaveTextContent("Écartés par un seuil, placés en dernier012+12")
    expect(screen.queryByRole("table", { name: /Affectation de chaque étudiant/ })).not.toBeInTheDocument()
  })

  it("affiche une erreur", async () => {
    setLocation("/admin/simulations/comparaison", "gauche=run-1&droite=run-2")
    mockApi({ [PATH]: httpError(404) })
    render(<RunComparison />)
    expect(await screen.findByRole("alert")).toHaveTextContent("introuvable")
  })
})
