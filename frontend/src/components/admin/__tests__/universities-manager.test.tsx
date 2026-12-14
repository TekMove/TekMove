import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Activity } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { UniversitiesManager } from "@/components/admin/universities-manager"
import { httpError, mockApi, noContent, sequence } from "@/test/api"
import { UNIVERSITIES } from "@/test/fixtures"
import { setLocation } from "@/test/navigation"

const rows = () => within(screen.getByRole("table")).getAllByRole("row").slice(1)
const row = (name: string) => screen.getByRole("rowheader", { name: new RegExp(name) }).closest("tr")!

afterEach(() => {
  vi.restoreAllMocks()
})

describe("UniversitiesManager", () => {
  it("liste les universités avec leurs conditions et leurs actions", async () => {
    mockApi({ "GET /universities": UNIVERSITIES })
    render(<UniversitiesManager />)
    expect(screen.getByText("Chargement des universités…")).toBeInTheDocument()
    expect(await screen.findByRole("table", { name: "Universités partenaires, par ordre alphabétique" })).toBeInTheDocument()
    expect(rows()).toHaveLength(6)
    expect(row("University of Cape Town")).toHaveTextContent("Cape Town, Afrique du Sud")
    expect(row("University of Cape Town")).toHaveTextContent("TOEIC 800")
    expect(row("Universidad de Chile")).toHaveTextContent("Non exigé")
    expect(within(row("University of Tokyo")).getByRole("link", { name: /^Modifier ?: University of Tokyo$/ })).toHaveAttribute(
      "href",
      "/admin/universites/uni-tokyo",
    )
    expect(within(row("University of Tokyo")).getByRole("link", { name: /^Voir la fiche ?: University of Tokyo$/ })).toHaveAttribute(
      "href",
      "/destinations/university-of-tokyo",
    )
    expect(screen.getByRole("link", { name: "Ajouter une université" })).toHaveAttribute("href", "/admin/universites/nouvelle")
  })

  it("filtre par nom, ville ou pays (en français, sans accents)", async () => {
    mockApi({ "GET /universities": UNIVERSITIES })
    render(<UniversitiesManager />)
    const search = await screen.findByLabelText("Rechercher une université")
    expect(search).toHaveAccessibleDescription("6 universités sur 6 · nom, ville ou pays")
    await userEvent.type(search, "afrique du sud")
    expect(rows()).toHaveLength(1)
    await userEvent.clear(search)
    await userEvent.type(search, "montreal")
    expect(rows().map((r) => within(r).getByRole("rowheader").textContent)).toEqual(["McGill UniversityMontréal, Canada"])
    expect(search).toHaveAccessibleDescription("1 université sur 6 · nom, ville ou pays")
  })

  it("supprime une université après confirmation, puis recharge la liste", async () => {
    const api = mockApi({
      "GET /universities": sequence(UNIVERSITIES, UNIVERSITIES.slice(1)),
      "GET /universities/uni-tokyo/deletion-impact": { publishedRun: null, simulations: 1, students: 0 },
      "DELETE /universities/uni-tokyo": noContent(),
    })
    vi.spyOn(window, "confirm").mockReturnValue(true)
    render(<UniversitiesManager />)
    await userEvent.click(await screen.findByRole("button", { name: /^Supprimer ?: University of Tokyo$/ }))
    expect(await screen.findByText("« University of Tokyo » a été supprimée.")).toBeInTheDocument()
    await waitFor(() => expect(rows()).toHaveLength(5))
    expect(api.calls("DELETE /universities/uni-tokyo")).toHaveLength(1)
  })

  it("n'affiche plus le message au retour sur la page gardée en mémoire par Next", async () => {
    mockApi({
      "GET /universities": UNIVERSITIES,
      "GET /universities/uni-tokyo/deletion-impact": { publishedRun: null, simulations: 0, students: 0 },
      "DELETE /universities/uni-tokyo": noContent(),
    })
    vi.spyOn(window, "confirm").mockReturnValue(true)
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <UniversitiesManager />
      </Activity>
    )
    const { rerender } = render(page("visible"))
    await userEvent.click(await screen.findByRole("button", { name: /^Supprimer ?: University of Tokyo$/ }))
    expect(await screen.findByText("« University of Tokyo » a été supprimée.")).toBeInTheDocument()

    rerender(page("hidden"))
    rerender(page("visible"))
    expect(screen.queryByText(/a été supprimée/)).not.toBeInTheDocument()
  })

  it("explique pourquoi une université utilisée par la simulation publiée ne peut pas être supprimée", async () => {
    mockApi({
      "GET /universities": UNIVERSITIES,
      "GET /universities/uni-tokyo/deletion-impact": { publishedRun: { id: "run-1", algorithm: "BOSTON", startedAt: "2026-12-01T10:00:00.000Z" }, simulations: 0, students: 3 },
    })
    render(<UniversitiesManager />)
    await userEvent.click(await screen.findByRole("button", { name: /^Supprimer ?: University of Tokyo$/ }))
    expect(await screen.findByRole("alert")).toHaveTextContent("retirez d’abord la publication (page Simulations)")
  })

  it("ne fait rien si l'administrateur annule", async () => {
    const api = mockApi({ "GET /universities": UNIVERSITIES, "GET /universities/uni-tokyo/deletion-impact": { publishedRun: null, simulations: 0, students: 0 } })
    vi.spyOn(window, "confirm").mockReturnValue(false)
    render(<UniversitiesManager />)
    await userEvent.click(await screen.findByRole("button", { name: /^Supprimer ?: University of Tokyo$/ }))
    await waitFor(() => expect(window.confirm).toHaveBeenCalled())
    expect(api.calls("DELETE /universities/uni-tokyo")).toHaveLength(0)
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("annonce la suppression faite depuis la fiche (?suppression=)", async () => {
    setLocation("/admin/universites", "suppression=Universit%C3%A9+de+Lyon")
    mockApi({ "GET /universities": UNIVERSITIES })
    render(<UniversitiesManager />)
    expect(screen.getByText("« Université de Lyon » a été supprimée.")).toBeInTheDocument()
  })

  it("affiche une erreur de chargement", async () => {
    mockApi({ "GET /universities": httpError(500) })
    render(<UniversitiesManager />)
    expect(await screen.findByRole("alert")).toHaveTextContent("Une erreur est survenue sur le serveur")
  })
})
