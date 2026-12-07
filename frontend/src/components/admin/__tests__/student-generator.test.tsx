import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { StudentGenerator } from "@/components/admin/student-generator"
import { deferred, httpError, mockApi, networkError } from "@/test/api"
import { run, user } from "@/test/fixtures"

const USERS = [user(), user({ id: "u2" }), user({ id: "a", role: "ADMIN", student: null })]

async function renderGenerator(routes = {}) {
  const api = mockApi({ "GET /users": USERS, "GET /assignment-runs": [], ...routes })
  render(<StudentGenerator />)
  await screen.findByText(/étudiants dans la cohorte actuelle/)
  return api
}

const submit = () => userEvent.click(screen.getByRole("button", { name: "Régénérer les étudiants" }))

describe("StudentGenerator", () => {
  it("compte les étudiants (sans l'administrateur)", async () => {
    mockApi({ "GET /users": USERS, "GET /assignment-runs": [] })
    render(<StudentGenerator />)
    expect(screen.getByText("Comptage des étudiants…")).toBeInTheDocument()
    expect(await screen.findByText("2")).toBeInTheDocument()
    expect(screen.queryByRole("note")).not.toBeInTheDocument()
  })

  it("affiche l'erreur du comptage et du chargement des simulations", async () => {
    mockApi({ "GET /users": httpError(403), "GET /assignment-runs": httpError(500) })
    render(<StudentGenerator />)
    expect(await screen.findByText("Vous n’avez pas accès à cette action.")).toBeInTheDocument()
    expect(await screen.findByRole("alert")).toBeInTheDocument()
  })

  it("prévient quand une simulation est publiée", async () => {
    await renderGenerator({ "GET /assignment-runs": [run({ publishedAt: "2026-12-01T14:00:00.000Z" })] })
    const note = await screen.findByRole("note")
    expect(note).toHaveTextContent("Une simulation est publiée")
    expect(within(note).getByRole("link", { name: "Dépubliez-la d’abord" })).toHaveAttribute("href", "/admin/simulations")
  })

  it("le bouton destructif garde des aides reliées aux champs", async () => {
    await renderGenerator()
    expect(screen.getByRole("button", { name: "Régénérer les étudiants" })).toHaveClass("bg-error")
    expect(screen.getByLabelText("Nombre d’étudiants")).toHaveAccessibleDescription("Entre 1 et 5000. Le sujet demande 1000.")
    expect(screen.getByLabelText("Graine (seed)")).toHaveAccessibleDescription("Même graine, mêmes étudiants.")
  })

  it("exige des valeurs valides et la confirmation, avec un récapitulatif focalisé", async () => {
    const api = await renderGenerator()
    await userEvent.clear(screen.getByLabelText("Nombre d’étudiants"))
    await userEvent.type(screen.getByLabelText("Nombre d’étudiants"), "6000")
    await userEvent.clear(screen.getByLabelText("Graine (seed)"))
    await submit()

    const alert = screen.getByRole("alert")
    await waitFor(() => expect(alert).toHaveFocus())
    expect(within(alert).getAllByRole("link")).toHaveLength(3)
    expect(screen.getByLabelText("Nombre d’étudiants")).toHaveAccessibleDescription(/entre 1 et 5000/)
    expect(screen.getByLabelText("Graine (seed)")).toHaveAccessibleDescription(/entier positif/)
    expect(screen.getByRole("checkbox")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByRole("checkbox")).toHaveAccessibleDescription(/Cochez la case/)
    expect(api.calls("POST /student/generate")).toHaveLength(0)
  })

  it("génère la cohorte avec le scénario choisi, puis recompte", async () => {
    const pending = deferred()
    const api = await renderGenerator({ "POST /student/generate": pending.reply })
    api.set("GET /users", [...USERS, user({ id: "u3" })])
    await userEvent.click(screen.getByRole("radio", { name: /Cohorte faible en anglais/ }))
    await userEvent.click(screen.getByRole("checkbox"))
    await submit()
    expect(screen.getByRole("button", { name: "Génération en cours…" })).toBeDisabled()
    expect(screen.getByText(/cela peut prendre une minute/)).toBeInTheDocument()
    pending.resolve({ success: true, count: 1000 })

    expect(await screen.findByText("1000 étudiants générés (graine 42, scénario « Cohorte faible en anglais »).")).toBeInTheDocument()
    expect(api.calls("POST /student/generate")).toEqual([{ count: 1000, seed: 42, scenario: "LOW_ENGLISH" }])
    expect(screen.getByRole("checkbox")).not.toBeChecked()
    expect(await screen.findByText("3")).toBeInTheDocument()
  })

  it.each([
    [httpError(500), "Une erreur est survenue sur le serveur"],
    [networkError(), "Le serveur est injoignable"],
  ])("explique un échec de la génération", async (reply, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    await renderGenerator({ "POST /student/generate": reply })
    await userEvent.click(screen.getByRole("checkbox"))
    await submit()
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(message)
    await waitFor(() => expect(alert).toHaveFocus())
  })

  it("traite une erreur inattendue comme une coupure réseau", async () => {
    const api = await renderGenerator()
    api.fetch.mockImplementationOnce(async () => ({ ok: true, status: 200, json: () => { throw "boom" } }) as unknown as Response)
    await userEvent.click(screen.getByRole("checkbox"))
    await submit()
    expect(await screen.findByRole("alert")).toHaveTextContent("Le serveur est injoignable")
  })
})
