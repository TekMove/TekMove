import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { AssignmentResult } from "@/components/student/assignment-result"
import type { ApiMyAssignment } from "@/lib/types"
import { httpError, mockApi } from "@/test/api"
import { assignment, summary, UNIVERSITIES } from "@/test/fixtures"

const [tokyo, sorbonne, cape, mcgill, chile] = UNIVERSITIES.map((u) => summary(u))
type Wish = ApiMyAssignment["wishes"][number]
const wish = (rank: number, university: Wish["university"], outcome: Wish["outcome"], reasons: Wish["reasons"] = [], cutoffScore: number | null = null, round = 1): Wish => ({ round, rank, university, outcome, reasons, cutoffScore })
const roundSection = (name: string) => screen.getByRole("region", { name })
const cards = (section: HTMLElement) => within(section).getAllByRole("listitem").filter((li) => li.querySelector("h4"))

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
    expect(screen.getByRole("heading", { level: 3, name: "Tour 1 : vos vœux" })).toBeInTheDocument()
    expect(screen.getByText("Vos vœux sont examinés dans l’ordre où vous les avez classés.")).toBeInTheDocument()
    const items = cards(roundSection("Tour 1 : vos vœux"))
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
        assignment: { rank, round: 1, kind: "INITIAL_WISHES", university: universities[rank - 1] },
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
    expect(screen.getByText("Aucun de vos vœux n’a pu être retenu. Le détail est expliqué ci-dessous.")).toBeInTheDocument()
    expect(screen.queryByText(/Publié le/)).not.toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.getByText(/Voici pourquoi chacun n’a pas été obtenu/)).toBeInTheDocument()

    const items = cards(screen.getByRole("region", { name: "Explication, vœu par vœu" }))
    expect(items[0]).toHaveTextContent("Toutes les places ont été attribuées")
    expect(items[0]).toHaveTextContent("Score du dernier candidat retenu : 14")
    expect(items[1]).toHaveTextContent("niveau d’anglais est inférieur")
    expect(items[1]).not.toHaveTextContent("Score du dernier candidat")
    expect(items[2]).toHaveTextContent("À score égal")
    expect(items[2]).toHaveTextContent("seuil éliminatoire")
    expect(items[3]).toHaveTextContent("Score du dernier candidat retenu : 13")
  })

  it("affectation au tour 2 : explique les vœux du tour 1, puis les nouveaux vœux", async () => {
    await renderResult(
      assignment({
        assignment: { rank: 2, round: 2, kind: "NEW_WISHES", university: cape },
        wishes: [
          wish(1, tokyo, "NOT_OBTAINED", ["CAPACITY_REACHED"], 14),
          wish(2, sorbonne, "NOT_OBTAINED", ["GPA_BELOW_MINIMUM"]),
          wish(3, mcgill, "NOT_NEEDED", [], null, 2),
          wish(1, chile, "NOT_OBTAINED", ["CAPACITY_REACHED"], 13, 2),
          wish(2, cape, "OBTAINED", [], 10, 2),
        ],
      }),
    )
    expect(screen.getByRole("region", { name: "Votre affectation" })).toHaveTextContent(
      `Vous êtes affecté·e à ${cape.name} (${cape.city}, Afrique du Sud), au tour 2, grâce à de nouveaux vœux (vœu n° 2 de ce tour).`,
    )
    expect(screen.getByText("Aucun de vos vœux n’a pu être retenu au tour 1. Voici pourquoi, tour par tour, jusqu’à votre affectation au tour 2.")).toBeInTheDocument()
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Tour 1 : vos vœux", "Tour 2 : nouveaux vœux"])
    expect(cards(roundSection("Tour 1 : vos vœux"))).toHaveLength(2)

    const second = roundSection("Tour 2 : nouveaux vœux")
    expect(second).toHaveTextContent(/de nouveaux vœux ont été formulés parmi les universités qui avaient encore des places/)
    const items = cards(second)
    expect(items.map((li) => li.querySelector("h4")?.textContent)).toEqual([`Vœu n° 1 : ${chile.name}`, `Vœu n° 2 : ${cape.name}`, `Vœu n° 3 : ${mcgill.name}`])
    expect(items[1]).toHaveTextContent("Vous remplissiez les conditions et votre score vous plaçait parmi les candidats retenus.")
  })

  it("répartition sur les places restantes : indique les conditions d'accès non remplies", async () => {
    await renderResult(
      assignment({
        assignment: { rank: null, round: 3, kind: "REMAINING_SEATS", university: chile },
        wishes: [
          wish(1, tokyo, "NOT_OBTAINED", ["GPA_BELOW_MINIMUM"]),
          wish(1, sorbonne, "NOT_OBTAINED", ["CAPACITY_REACHED"], 12, 2),
          wish(1, chile, "OBTAINED", ["GPA_BELOW_MINIMUM", "ENGLISH_BELOW_MINIMUM"], null, 3),
        ],
      }),
    )
    expect(screen.getByRole("region", { name: "Votre affectation" })).toHaveTextContent(
      `Vous êtes affecté·e à ${chile.name} (${chile.city}, Chili), au tour 3, lors de la répartition sur les places restantes.`,
    )
    const last = roundSection("Tour 3 : répartition sur les places restantes")
    expect(last).toHaveTextContent(/Aucune université dont vous remplissez les conditions d’accès n’avait encore de place/)
    const [card] = cards(last)
    expect(card.querySelector("h4")).toHaveTextContent(`Place attribuée : ${chile.name}`)
    expect(card).toHaveTextContent("Obtenu")
    expect(card).toHaveTextContent("Conditions d’accès de cette université que vous ne remplissez pas :")
    expect(within(card).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Votre GPA est inférieur au minimum demandé par l’université.",
      "Votre niveau d’anglais est inférieur au minimum demandé par l’université.",
    ])
    expect(card).not.toHaveTextContent("Vous remplissiez les conditions")
    expect(card).not.toHaveTextContent("Score du dernier candidat")
    expect(roundSection("Tour 2 : nouveaux vœux")).toBeInTheDocument()
    expect(screen.queryByText(/vous n’avez pas eu de nouveaux vœux/)).not.toBeInTheDocument()
  })

  it.each([
    [3, "Au tour 2, aucune université ayant encore des places ne correspondait à votre profil : vous n’avez pas eu de nouveaux vœux."],
    [4, "Aux tours 2 et 3, aucune université ayant encore des places ne correspondait à votre profil : vous n’avez pas eu de nouveaux vœux."],
    [5, "Aux tours 2 à 4, aucune université ayant encore des places ne correspondait à votre profil : vous n’avez pas eu de nouveaux vœux."],
  ])("affectation au tour %i sans nouveaux vœux : explique les tours sautés", async (round, text) => {
    await renderResult(
      assignment({
        assignment: { rank: null, round, kind: "REMAINING_SEATS", university: chile },
        wishes: [wish(1, tokyo, "NOT_OBTAINED", ["GPA_BELOW_MINIMUM"]), wish(1, chile, "OBTAINED", [], null, round)],
      }),
    )
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Tour 1 : vos vœux",
      `Tour ${round} : répartition sur les places restantes`,
    ])
    const [card] = cards(roundSection(`Tour ${round} : répartition sur les places restantes`))
    expect(card).not.toHaveTextContent("Conditions d’accès de cette université que vous ne remplissez pas")
    expect(card).toHaveTextContent("Vous remplissez les conditions d’accès de cette université.")
  })

  it("seuil éliminatoire : placement après tous les autres étudiants", async () => {
    await renderResult(
      assignment({
        assignment: { rank: null, round: 4, kind: "ELIMINATED_STUDENTS", university: cape },
        wishes: [
          wish(1, tokyo, "NOT_OBTAINED", ["RULE_THRESHOLD_NOT_MET"]),
          wish(2, sorbonne, "NOT_OBTAINED", ["RULE_THRESHOLD_NOT_MET", "GPA_BELOW_MINIMUM"]),
          wish(1, cape, "OBTAINED", [], null, 4),
        ],
      }),
    )
    expect(screen.getByRole("region", { name: "Votre affectation" })).toHaveTextContent(
      `Vous êtes affecté·e à ${cape.name} (${cape.city}, Afrique du Sud), au tour 4, sur une place restée libre après l’affectation des autres étudiants.`,
    )
    expect(screen.getByText("Comme vous n’atteignez pas un seuil éliminatoire, vous n’avez pas participé aux tours 2 et 3.")).toBeInTheDocument()
    const last = roundSection("Tour 4 : placement après un seuil éliminatoire")
    expect(last).toHaveTextContent(/Vous passez donc après tous les autres étudiants/)
    const [card] = cards(last)
    expect(card.querySelector("h4")).toHaveTextContent(`Place attribuée : ${cape.name}`)
    expect(card).toHaveTextContent("Vous remplissez les conditions d’accès de cette université.")
    expect(cards(roundSection("Tour 1 : vos vœux"))[0]).toHaveTextContent("seuil éliminatoire fixé par les règles")
  })

  it("n'affiche pas de score quand il est inconnu", async () => {
    await renderResult(assignment({ score: null, wishes: [wish(1, tokyo, "OBTAINED", [], 11)] }))
    expect(screen.queryByText(/Votre score/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Score du dernier candidat/)).not.toBeInTheDocument()
  })
})
