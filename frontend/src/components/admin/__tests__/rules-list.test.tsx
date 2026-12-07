import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { RulesList } from "@/components/admin/rules-list"
import { httpError, mockApi, networkError, noContent } from "@/test/api"
import { CRITERIA, ruleConfig } from "@/test/fixtures"

const simple = ruleConfig({
  id: "r2",
  name: "Simple",
  description: null,
  version: 1,
  criterionWeights: [{ criterionId: "c-supprime", weight: 1, minThreshold: null, maxThreshold: null, isPenalty: false }],
  bonuses: [{ criterionId: "c-asso", operator: "LTE", threshold: 1, points: 0.5 }],
  tieBreakers: [],
})

async function renderList(routes = {}) {
  const api = mockApi({ "GET /rules": [ruleConfig(), simple], "GET /criteria": CRITERIA, ...routes })
  render(<RulesList />)
  await screen.findAllByRole("listitem")
  return api
}

const card = (name: string) => screen.getByRole("heading", { level: 2, name: new RegExp(name) }).closest("li")!

describe("RulesList", () => {
  it("annonce le chargement et propose de créer une configuration", () => {
    mockApi({ "GET /rules": [], "GET /criteria": [] })
    render(<RulesList />)
    expect(screen.getByText("Chargement des règles…")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Nouvelle configuration" })).toHaveAttribute("href", "/admin/regles/nouvelle")
  })

  it("résume chaque configuration de façon lisible", async () => {
    await renderList()
    const merite = card("Mérite académique")
    expect(merite).toHaveTextContent("version 2")
    expect(merite).toHaveTextContent("Priorité au GPA")
    expect(merite).toHaveTextContent("GPA (moyenne sur 4) : poids 5, seuil minimum 2,5")
    expect(merite).toHaveTextContent("Absences : poids 1,5 (malus), seuil maximum 10")
    expect(merite).toHaveTextContent("Vie associative (sur 5) supérieur ou égal à 4 : +2 points")
    const ties = within(merite).getAllByRole("listitem").slice(-2).map((li) => li.textContent)
    expect(ties).toEqual(["GPA (moyenne sur 4) (la valeur la plus haute l’emporte)", "Score TOEIC (la valeur la plus basse l’emporte)"])
    expect(within(merite).getByRole("link", { name: /Modifier ?Mérite/ })).toHaveAttribute("href", "/admin/regles/r1")
    expect(within(merite).getByRole("link", { name: /Dupliquer ?Mérite/ })).toHaveAttribute("href", "/admin/regles/nouvelle?depuis=r1")

    const other = card("Simple")
    expect(other).toHaveTextContent("Critère supprimé : poids 1")
    expect(other).toHaveTextContent("inférieur ou égal à 1 : +0,5 point")
    expect(other).toHaveTextContent("Aucun critère de départage.")
  })

  it("signale l'absence de bonus", async () => {
    await renderList({ "GET /rules": [ruleConfig({ bonuses: [] })] })
    expect(screen.getByText("Aucun bonus.")).toBeInTheDocument()
  })

  it("le bouton Supprimer est visible, nommé avec la configuration, et accompagné d'une icône décorative", async () => {
    await renderList()
    const button = within(card("Simple")).getByRole("button", { name: /Supprimer ?Simple/ })
    expect(button).toHaveClass("bg-error", "text-white")
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true")
  })

  it("affiche l'historique des versions à la demande", async () => {
    await renderList({
      "GET /rules/r1/versions": [
        ruleConfig({ id: "r1-v1", version: 1, isHistorical: true }),
        ruleConfig({ version: 2 }),
      ],
    })
    const toggle = within(card("Mérite")).getByRole("button", { name: /Historique des versions/ })
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-expanded", "true")
    expect(toggle).toHaveTextContent("Masquer l’historique")
    const items = await within(card("Mérite")).findAllByText(/^Version \d/)
    expect(items.map((el) => el.parentElement!.textContent)).toEqual([
      expect.stringMatching(/^Version 2 \(en vigueur\) · /),
      expect.stringMatching(/^Version 1 · /),
    ])
    await userEvent.click(toggle)
    expect(within(card("Mérite")).queryByText(/^Version 1/)).not.toBeInTheDocument()
  })

  it("affiche une erreur de l'historique", async () => {
    await renderList({ "GET /rules/r1/versions": httpError(500) })
    await userEvent.click(within(card("Mérite")).getByRole("button", { name: /Historique/ }))
    expect(await screen.findByRole("alert")).toBeInTheDocument()
  })

  it("ne supprime rien sans confirmation", async () => {
    const api = await renderList()
    vi.spyOn(window, "confirm").mockReturnValue(false)
    await userEvent.click(within(card("Simple")).getByRole("button", { name: /Supprimer/ }))
    expect(window.confirm).toHaveBeenCalledWith("Supprimer la configuration « Simple » ?")
    expect(api.calls("DELETE /rules/r2")).toHaveLength(0)
  })

  it("supprime après confirmation, l'annonce et recharge la liste", async () => {
    const api = await renderList({ "DELETE /rules/r2": noContent() })
    api.set("GET /rules", [ruleConfig()])
    vi.spyOn(window, "confirm").mockReturnValue(true)
    await userEvent.click(within(card("Simple")).getByRole("button", { name: /Supprimer/ }))
    expect(await screen.findByText("Configuration « Simple » supprimée.")).toHaveAttribute("role", "status")
    await waitFor(() => expect(screen.queryByRole("heading", { name: /Simple/ })).not.toBeInTheDocument())
  })

  it.each([
    [httpError(409), "« Simple » a servi à des simulations"],
    [httpError(403), "Vous n’avez pas accès à cette action."],
    [networkError(), "Le serveur est injoignable"],
  ])("explique un refus de suppression", async (reply, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    await renderList({ "DELETE /rules/r2": reply })
    vi.spyOn(window, "confirm").mockReturnValue(true)
    await userEvent.click(within(card("Simple")).getByRole("button", { name: /Supprimer/ }))
    expect(await screen.findByRole("alert")).toHaveTextContent(message)
  })

  it("traite une erreur inattendue comme une coupure réseau", async () => {
    const api = await renderList()
    vi.spyOn(window, "confirm").mockReturnValue(true)
    api.fetch.mockImplementationOnce(async () => ({ ok: true, status: 200, json: () => { throw "boom" } }) as unknown as Response)
    await userEvent.click(within(card("Simple")).getByRole("button", { name: /Supprimer/ }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Le serveur est injoignable")
  })

  it("affiche les erreurs de chargement", async () => {
    mockApi({ "GET /rules": httpError(500), "GET /criteria": httpError(403) })
    render(<RulesList />)
    expect(await screen.findAllByRole("alert")).toHaveLength(2)
  })
})
