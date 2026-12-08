import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { AssignmentResult } from "@/components/student/assignment-result"
import type { ApiMyAssignment } from "@/lib/types"
import { httpError, mockApi } from "@/test/api"
import { assignment, summary, UNIVERSITIES } from "@/test/fixtures"

const [tokyo, sorbonne, cape, mcgill, chile] = UNIVERSITIES.map((u) => summary(u))
type Wish = ApiMyAssignment["wishes"][number]
const wish = (rank: number, university: Wish["university"], outcome: Wish["outcome"], reasons: Wish["reasons"] = [], cutoffScore: number | null = null): Wish => ({ rank, university, outcome, reasons, cutoffScore })

async function renderResult(data: ApiMyAssignment) {
  mockApi({ "GET /me/assignment": data })
  render(<AssignmentResult />)
  await screen.findByRole("heading", { level: 2, name: /affectation/i })
}

describe("AssignmentResult", () => {
  it("annonce le chargement puis les résultats non publiés", async () => {
    mockApi({ "GET /me/assignment": assignment({ status: "NOT_PUBLISHED", assignment: null, wishes: [] }) })
    render(<AssignmentResult />)
    expect(screen.getByRole("status")).toHaveTextContent("Chargement de votre résultat…")
    expect(await screen.findByText("Les résultats ne sont pas encore publiés.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Voir mes vœux" })).toHaveAttribute("href", "/etudiant/voeux")
  })

  it("affiche une erreur", async () => {
    mockApi({ "GET /me/assignment": httpError(401) })
    render(<AssignmentResult />)
    expect(await screen.findByRole("alert")).toHaveTextContent("Votre session a expiré")
  })

  it("premier vœu obtenu : les suivants n'ont pas été examinés", async () => {
    await renderResult(
      assignment({ wishes: [wish(2, sorbonne, "NOT_NEEDED"), wish(1, tokyo, "OBTAINED", [], 11)] }),
    )
    const section = screen.getByRole("region", { name: "Votre affectation" })
    expect(section).toHaveTextContent("Vous êtes affecté·e à University of Tokyo (Tokyo, Japon), votre vœu n° 1.")
    expect(section).toHaveTextContent("Votre score : 12,5")
    expect(section).toHaveTextContent(/Publié le : 1 décembre 2026/)
    expect(within(section).getByRole("link", { name: "Voir la fiche de University of Tokyo" })).toHaveAttribute("href", "/destinations/university-of-tokyo")

    expect(screen.getByText(/Vous avez obtenu votre premier vœu/)).toBeInTheDocument()
    const items = screen.getAllByRole("listitem")
    expect(items[0]).toHaveTextContent("Vœu n° 1 : University of Tokyo")
    expect(items[0]).toHaveTextContent("Obtenu")
    expect(items[0]).toHaveTextContent("Score du dernier candidat retenu : 11 · votre score : 12,5")
    expect(items[1]).toHaveTextContent("Non examiné")
    expect(items[1]).toHaveTextContent("Vous aviez déjà obtenu un vœu mieux classé")
  })

  it.each([
    [2, "le vœu n° 1 n’a pas été obtenu"],
    [3, "les vœux n° 1 et 2 n’ont pas été obtenus"],
    [4, "les vœux n° 1 à 3 n’ont pas été obtenus"],
  ])("vœu n° %i obtenu : explique pourquoi les précédents ne l'ont pas été", async (rank, text) => {
    const universities = [tokyo, sorbonne, cape, mcgill]
    await renderResult(
      assignment({
        assignment: { rank, university: universities[rank - 1] },
        wishes: universities.slice(0, rank).map((u, i) => (i + 1 === rank ? wish(i + 1, u, "OBTAINED") : wish(i + 1, u, "NOT_OBTAINED", ["GPA_BELOW_MINIMUM"]))),
      }),
    )
    expect(screen.getByText(new RegExp(`Voici pourquoi ${text}, et pourquoi le vœu n° ${rank} l’a été`))).toBeInTheDocument()
  })

  it("aucune affectation : motifs pour chaque vœu, et score de coupure seulement quand il explique le refus", async () => {
    await renderResult(
      assignment({
        status: "UNASSIGNED",
        assignment: null,
        publishedAt: null,
        wishes: [
          wish(1, tokyo, "NOT_OBTAINED", ["CAPACITY_REACHED"], 14),
          wish(2, sorbonne, "NOT_OBTAINED", ["ENGLISH_BELOW_MINIMUM"], 9),
          wish(3, cape, "NOT_OBTAINED", ["TIE_BREAK_LOST", "RULE_THRESHOLD_NOT_MET"], null),
          wish(4, mcgill, "NOT_OBTAINED", ["FILLED_IN_EARLIER_ROUND"], 13),
          wish(5, chile, "NOT_OBTAINED", ["GPA_BELOW_MINIMUM"]),
        ],
      }),
    )
    expect(screen.getByRole("heading", { name: "Aucune affectation" })).toBeInTheDocument()
    expect(screen.getByText(/Aucun de vos 5 vœux n’a pu être retenu/)).toBeInTheDocument()
    expect(screen.queryByText(/Publié le/)).not.toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.getByText(/Voici pourquoi chacun n’a pas été obtenu/)).toBeInTheDocument()

    const items = within(screen.getByRole("region", { name: "Explication, vœu par vœu" })).getAllByRole("listitem").filter((li) => li.querySelector("h3"))
    expect(items[0]).toHaveTextContent("Toutes les places ont été attribuées")
    expect(items[0]).toHaveTextContent("Score du dernier candidat retenu : 14")
    expect(items[1]).toHaveTextContent("niveau d’anglais est inférieur")
    expect(items[1]).not.toHaveTextContent("Score du dernier candidat")
    expect(items[2]).toHaveTextContent("À score égal")
    expect(items[2]).toHaveTextContent("seuil éliminatoire")
    expect(items[3]).toHaveTextContent("Score du dernier candidat retenu : 13")
  })

  it("n'affiche pas de score quand il est inconnu", async () => {
    await renderResult(assignment({ score: null, wishes: [wish(1, tokyo, "OBTAINED", [], 11)] }))
    expect(screen.queryByText(/Votre score/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Score du dernier candidat/)).not.toBeInTheDocument()
  })
})
