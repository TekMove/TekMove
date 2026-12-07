import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { LoginForm } from "@/components/auth/login-form"
import { httpError, mockApi, networkError, noContent } from "@/test/api"
import { admin, student } from "@/test/fixtures"
import { router } from "@/test/navigation"
import { renderWithSession } from "@/test/render"

async function renderForm(routes = {}) {
  const api = mockApi({ "GET /auth/me": httpError(401), ...routes })
  renderWithSession(<LoginForm />)
  await screen.findByLabelText("Adresse e-mail")
  return api
}

describe("LoginForm", () => {
  it("relie l'aide au champ e-mail", async () => {
    await renderForm()
    expect(screen.getByLabelText("Adresse e-mail")).toHaveAccessibleDescription("Par exemple student1@eccsys.com")
  })

  it("signale les champs vides, reliés au champ, et place le focus sur le récapitulatif", async () => {
    await renderForm()
    await userEvent.click(screen.getByRole("button", { name: "Se connecter" }))

    const alert = screen.getByRole("alert")
    expect(alert).toHaveTextContent("La connexion n’a pas abouti")
    await waitFor(() => expect(alert).toHaveFocus())
    expect(screen.getByLabelText("Adresse e-mail")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByLabelText("Adresse e-mail")).toHaveAccessibleDescription(/Saisissez votre adresse e-mail/)
    expect(screen.getByLabelText("Mot de passe")).toHaveAccessibleDescription("Erreur : Saisissez votre mot de passe.")
    // Les liens du récapitulatif mènent aux champs
    const links = screen.getAllByRole("link")
    expect(links[0]).toHaveAttribute("href", `#${screen.getByLabelText("Adresse e-mail").id}`)
    expect(links[1]).toHaveAttribute("href", `#${screen.getByLabelText("Mot de passe").id}`)
  })

  it("signale une adresse e-mail mal formée", async () => {
    await renderForm()
    await userEvent.type(screen.getByLabelText("Adresse e-mail"), "student1@eccsys")
    await userEvent.type(screen.getByLabelText("Mot de passe"), "x")
    await userEvent.click(screen.getByRole("button", { name: "Se connecter" }))
    expect(screen.getByRole("alert")).toHaveTextContent("Cette adresse e-mail est incomplète")
  })

  it("affiche ou masque le mot de passe", async () => {
    await renderForm()
    const toggle = screen.getByRole("button", { name: /^Afficher ?le mot de passe$/ })
    expect(screen.getByLabelText("Mot de passe")).toHaveAttribute("type", "password")
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-pressed", "true")
    expect(toggle).toHaveAccessibleName(/^Masquer ?le mot de passe$/)
    expect(screen.getByLabelText("Mot de passe")).toHaveAttribute("type", "text")
  })

  it("connecte puis redirige vers la page demandée", async () => {
    window.history.pushState({}, "", "/login?suite=/etudiant/voeux")
    const api = await renderForm({ "POST /auth/login": student() })
    await userEvent.type(screen.getByLabelText("Adresse e-mail"), "  student1@eccsys.com ")
    await userEvent.type(screen.getByLabelText("Mot de passe"), "Secret1!")
    await userEvent.click(screen.getByRole("button", { name: "Se connecter" }))
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/etudiant/voeux"))
    expect(api.calls("POST /auth/login")).toEqual([{ email: "student1@eccsys.com", password: "Secret1!" }])
    window.history.pushState({}, "", "/")
  })

  it.each([
    [httpError(401), "L’adresse e-mail ou le mot de passe est incorrect"],
    [httpError(429), "Trop de tentatives"],
    [networkError(), "Le serveur est injoignable"],
  ])("explique un échec de connexion", async (reply, message) => {
    await renderForm({ "POST /auth/login": reply })
    await userEvent.type(screen.getByLabelText("Adresse e-mail"), "student1@eccsys.com")
    await userEvent.type(screen.getByLabelText("Mot de passe"), "faux")
    await userEvent.click(screen.getByRole("button", { name: "Se connecter" }))
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(message)
    await waitFor(() => expect(alert).toHaveFocus())
    expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled()
  })

  it("traite une erreur qui n'est pas une ApiError comme une coupure réseau", async () => {
    const api = await renderForm()
    api.fetch.mockImplementationOnce(async () => ({ ok: true, status: 200, json: () => { throw "boom" } }) as unknown as Response)
    await userEvent.type(screen.getByLabelText("Adresse e-mail"), "student1@eccsys.com")
    await userEvent.type(screen.getByLabelText("Mot de passe"), "x")
    await userEvent.click(screen.getByRole("button", { name: "Se connecter" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Le serveur est injoignable")
  })

  it("propose d'aller à son espace ou de se déconnecter quand on est déjà connecté", async () => {
    const api = mockApi({ "GET /auth/me": admin(), "POST /auth/logout": noContent() })
    renderWithSession(<LoginForm />)
    expect(await screen.findByText(/Vous êtes connecté en tant que/)).toHaveTextContent("Camille Admin (admin@eccsys.com)")
    expect(screen.getByRole("link", { name: "Aller à mon espace" })).toHaveAttribute("href", "/admin")
    await userEvent.click(screen.getByRole("button", { name: "Se déconnecter" }))
    expect(await screen.findByLabelText("Adresse e-mail")).toBeInTheDocument()
    expect(api.calls("POST /auth/logout")).toHaveLength(1)
  })
})
