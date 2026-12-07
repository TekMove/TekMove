import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { StudentHome } from "@/components/student/student-home"
import type { ApiMyWishes, ApiStudentProfile } from "@/lib/types"
import { httpError, mockApi, sequence } from "@/test/api"
import { assignment, CRITERIA, student, summary, university, UNIVERSITIES } from "@/test/fixtures"

const profile: ApiStudentProfile = {
  id: "s1",
  user: student(),
  criterionValues: [
    { id: "v1", criterionId: "c-gpa", value: 3.42, criterion: CRITERIA[0] },
    { id: "v2", criterionId: "c-projet", value: 1, criterion: CRITERIA[4] },
  ],
}

const wishes = (overrides: Partial<ApiMyWishes> = {}): ApiMyWishes => ({
  locked: false,
  wishes: [
    { id: "w2", universityId: "uni-sorbonne", rank: 2, university: summary(UNIVERSITIES[1]) },
    { id: "w1", universityId: "uni-tokyo", rank: 1, university: summary(university()) },
  ],
  ...overrides,
})

describe("StudentHome", () => {
  it("présente le dossier, les vœux dans l'ordre et l'absence de résultat", async () => {
    mockApi({ "GET /me/profile": profile, "GET /me/wishes": wishes(), "GET /me/assignment": assignment({ status: "NOT_PUBLISHED", assignment: null }) })
    render(<StudentHome />)
    expect(screen.getByText("Chargement de votre profil…")).toBeInTheDocument()

    expect(await screen.findByText("Alex Martin · student1@eccsys.com")).toBeInTheDocument()
    const dossier = screen.getByRole("region", { name: "Mon dossier de candidature" })
    expect(within(dossier).getByText("GPA (moyenne sur 4)").nextSibling).toHaveTextContent("3,42")
    expect(within(dossier).getByText("Projet personnel").nextSibling).toHaveTextContent("Oui")

    const voeux = screen.getByRole("region", { name: "Mes vœux" })
    expect(within(voeux).getByText("2 vœux sur 5.")).toBeInTheDocument()
    expect(within(voeux).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["University of Tokyo", "Sorbonne Université"])
    expect(within(voeux).getByRole("link", { name: "Modifier mes vœux" })).toHaveAttribute("href", "/etudiant/voeux")

    const resultat = screen.getByRole("region", { name: "Mon résultat" })
    expect(await within(resultat).findByText("Les résultats ne sont pas encore publiés.")).toBeInTheDocument()
    expect(within(resultat).queryByRole("link")).not.toBeInTheDocument()
  })

  it("après publication : vœux verrouillés et affectation obtenue", async () => {
    mockApi({
      "GET /me/profile": profile,
      "GET /me/wishes": wishes({ locked: true, wishes: [wishes().wishes[1]] }),
      "GET /me/assignment": assignment(),
    })
    render(<StudentHome />)
    const voeux = screen.getByRole("region", { name: "Mes vœux" })
    expect(await within(voeux).findByText(/1 vœu sur 5 · résultats publiés, vœux verrouillés/)).toBeInTheDocument()
    expect(within(voeux).getByRole("link", { name: "Voir mes vœux" })).toBeInTheDocument()
    const resultat = screen.getByRole("region", { name: "Mon résultat" })
    expect(await within(resultat).findByText("University of Tokyo (vœu n° 1)")).toBeInTheDocument()
    expect(within(resultat).getByRole("link", { name: "Voir l’explication" })).toHaveAttribute("href", "/etudiant/resultat")
  })

  it("sans affectation et sans vœu", async () => {
    mockApi({
      "GET /me/profile": profile,
      "GET /me/wishes": wishes({ wishes: [] }),
      "GET /me/assignment": assignment({ status: "UNASSIGNED", assignment: null }),
    })
    render(<StudentHome />)
    expect(await screen.findByText("0 vœu sur 5.")).toBeInTheDocument()
    expect(await screen.findByText("Vous n’avez pas obtenu d’affectation.")).toBeInTheDocument()
  })

  it("affiche une erreur par bloc, et permet de réessayer", async () => {
    mockApi({
      "GET /me/profile": sequence(httpError(500), profile),
      "GET /me/wishes": httpError(403),
      "GET /me/assignment": httpError(404),
    })
    render(<StudentHome />)
    const alerts = await screen.findAllByRole("alert")
    expect(alerts).toHaveLength(3)
    await userEvent.click(within(alerts[0]).getByRole("button", { name: "Réessayer" }))
    expect(await screen.findByText("Alex Martin · student1@eccsys.com")).toBeInTheDocument()
  })
})
