import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { RuleEditor } from "@/components/admin/rule-editor"
import { deferred, httpError, mockApi, networkError } from "@/test/api"
import { CRITERIA, ruleConfig } from "@/test/fixtures"
import { router, setLocation } from "@/test/navigation"

async function renderEditor(id?: string, routes = {}) {
  const api = mockApi({ "GET /criteria": CRITERIA, "GET /rules/r1": ruleConfig(), ...routes })
  render(<RuleEditor id={id} />)
  await screen.findByLabelText("Nom")
  return api
}

const weightRow = (label: string) => screen.getByRole("checkbox", { name: new RegExp(label) }).closest("li")!
const submitButton = () => screen.getByRole("button", { name: /Créer la configuration|Enregistrer une nouvelle version/ })
const unexpected = () => ({ ok: true, status: 200, json: () => { throw "boom" } }) as unknown as Response

describe("RuleEditor : chargement", () => {
  it("annonce le chargement, puis affiche le fil d'Ariane et un formulaire vide", async () => {
    const api = mockApi({ "GET /criteria": CRITERIA })
    render(<RuleEditor />)
    expect(screen.getByRole("status")).toHaveTextContent("Chargement de la configuration…")
    await screen.findByLabelText("Nom")
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Nouvelle configuration")
    expect(screen.getByRole("link", { name: "Règles d’affectation" })).toHaveAttribute("href", "/admin/regles")
    expect(screen.getByLabelText("Nom")).toHaveValue("")
    expect(screen.getAllByRole("checkbox").filter((c) => (c as HTMLInputElement).checked)).toHaveLength(0)
    expect(weightRow("Absences")).toHaveTextContent("Absences (désactivé)")
    expect(api.fetch).toHaveBeenCalledTimes(1)
  })

  it("affiche les erreurs de chargement", async () => {
    mockApi({ "GET /criteria": httpError(500), "GET /rules/r1": httpError(404) })
    render(<RuleEditor id="r1" />)
    expect(await screen.findAllByRole("alert")).toHaveLength(2)
  })

  it("préremplit une copie à partir de ?depuis=", async () => {
    setLocation("/admin/regles/nouvelle", "depuis=r1")
    await renderEditor()
    expect(screen.getByLabelText("Nom")).toHaveValue("Mérite académique (copie)")
    expect(screen.getByLabelText("Description (facultatif)")).toHaveValue("Priorité au GPA")
    expect(within(weightRow("GPA")).getByLabelText("Seuil minimal (facultatif)")).toHaveValue("2,5")
    expect(within(weightRow("Absences")).getByRole("checkbox", { name: /Malus/ })).toBeChecked()
    expect(screen.queryByText(/Version actuelle/)).not.toBeInTheDocument()
    expect(submitButton()).toHaveTextContent("Créer la configuration")
  })

  it("modifie une version en vigueur : annonce la version créée", async () => {
    await renderEditor("r1")
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Modifier la configuration")
    expect(screen.getByLabelText("Nom")).toHaveValue("Mérite académique")
    expect(screen.getByText(/Version actuelle : 2. L’enregistrement créera la version 3/)).toBeInTheDocument()
    expect(submitButton()).toHaveTextContent("Enregistrer une nouvelle version")
  })

  it("refuse de modifier une version historique", async () => {
    await renderEditor("r1", { "GET /rules/r1": ruleConfig({ isHistorical: true }) })
    expect(screen.getByRole("note")).toHaveTextContent("Cette version n’est plus en vigueur")
    expect(submitButton()).toBeDisabled()
    expect(screen.queryByText(/Version actuelle/)).not.toBeInTheDocument()
  })
})

describe("RuleEditor : formulaire", () => {
  it("affiche poids et seuils d'un critère coché, sans seuils pour un oui / non", async () => {
    await renderEditor()
    await userEvent.click(screen.getByRole("checkbox", { name: /GPA/ }))
    expect(within(weightRow("GPA")).getByLabelText("Poids")).toHaveValue("1")
    expect(within(weightRow("GPA")).getByLabelText("Seuil maximal (facultatif)")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("checkbox", { name: /Projet personnel/ }))
    expect(within(weightRow("Projet personnel")).getByLabelText("Poids")).toBeInTheDocument()
    expect(within(weightRow("Projet personnel")).queryByLabelText("Seuil minimal (facultatif)")).not.toBeInTheDocument()
  })

  it("signale chaque erreur, reliée à son champ, avec un récapitulatif focalisé", async () => {
    const api = await renderEditor()
    await userEvent.click(submitButton())
    let alert = screen.getByRole("alert")
    await waitFor(() => expect(alert).toHaveFocus())
    expect(alert).toHaveTextContent("Donnez un nom à la configuration")
    expect(alert).toHaveTextContent("Cochez au moins un critère")
    expect(screen.getByLabelText("Nom")).toHaveAccessibleDescription(/Erreur : Donnez un nom/)
    expect(within(alert).getAllByRole("link")[1]).toHaveAttribute("href", `#${screen.getByRole("group", { name: /Pondérations/ }).id}`)

    await userEvent.type(screen.getByLabelText("Nom"), "Test")
    await userEvent.click(screen.getByRole("checkbox", { name: /GPA/ }))
    const gpa = weightRow("GPA")
    await userEvent.clear(within(gpa).getByLabelText("Poids"))
    await userEvent.type(within(gpa).getByLabelText("Poids"), "abc")
    await userEvent.type(within(gpa).getByLabelText("Seuil minimal (facultatif)"), "3")
    await userEvent.type(within(gpa).getByLabelText("Seuil maximal (facultatif)"), "2")
    await userEvent.click(screen.getByRole("button", { name: "Ajouter un bonus" }))
    await userEvent.click(screen.getByRole("button", { name: "Ajouter un critère de départage" }))
    await userEvent.click(submitButton())

    alert = screen.getByRole("alert")
    expect(alert).toHaveTextContent("Le poids doit être un nombre entre 0 et 999,99.")
    expect(within(gpa).getByLabelText("Poids")).toHaveAttribute("aria-invalid", "true")
    expect(within(gpa).getByLabelText("Seuil minimal (facultatif)")).toHaveAccessibleDescription(/seuil minimal doit être inférieur/)
    expect(screen.getByRole("combobox", { name: "Critère", description: /Choisissez le critère du bonus/ })).toBeInTheDocument()
    expect(screen.getByRole("combobox", { name: "Critère", description: /Choisissez le critère de départage/ })).toBeInTheDocument()
    expect(api.calls("POST /rules")).toHaveLength(0)
  })

  it("crée une configuration complète et revient à la liste", async () => {
    const pending = deferred()
    const api = await renderEditor(undefined, { "POST /rules": pending.reply })
    await userEvent.type(screen.getByLabelText("Nom"), "Mérite")
    await userEvent.type(screen.getByLabelText("Description (facultatif)"), "Test")
    await userEvent.click(screen.getByRole("checkbox", { name: /GPA/ }))
    await userEvent.click(screen.getByRole("checkbox", { name: /Absences/ }))
    const abs = weightRow("Absences")
    await userEvent.clear(within(abs).getByLabelText("Poids"))
    await userEvent.type(within(abs).getByLabelText("Poids"), "0,5")
    await userEvent.type(within(abs).getByLabelText("Seuil maximal (facultatif)"), "10")
    await userEvent.click(within(abs).getByRole("checkbox", { name: /Malus/ }))

    await userEvent.click(screen.getByRole("button", { name: "Ajouter un bonus" }))
    await userEvent.selectOptions(screen.getAllByLabelText("Critère")[0], "c-asso")
    await userEvent.selectOptions(screen.getByLabelText("Condition"), "LTE")
    await userEvent.type(screen.getByLabelText("Seuil"), "2")
    await userEvent.type(screen.getByLabelText("Points ajoutés"), "1,5")

    await userEvent.click(screen.getByRole("button", { name: "Ajouter un critère de départage" }))
    await userEvent.click(screen.getByRole("button", { name: "Ajouter un critère de départage" }))
    const ties = screen.getAllByText(/^Critère de départage n°/).map((p) => p.closest("li")!)
    await userEvent.selectOptions(within(ties[0]).getByLabelText("Critère"), "c-gpa")
    await userEvent.selectOptions(within(ties[1]).getByLabelText("Critère"), "c-toeic")
    await userEvent.selectOptions(within(ties[1]).getByLabelText("Sens"), "ASC")
    // Le second passe en premier
    await userEvent.click(within(ties[1]).getByRole("button", { name: /Monter/ }))

    await userEvent.click(submitButton())
    expect(screen.getByRole("button", { name: "Enregistrement…" })).toBeDisabled()
    pending.resolve(ruleConfig())
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/admin/regles"))
    expect(api.calls("POST /rules")).toEqual([
      {
        name: "Mérite",
        description: "Test",
        criterionWeights: [
          { criterionId: "c-gpa", weight: 1, minThreshold: null, maxThreshold: null, isPenalty: false },
          { criterionId: "c-abs", weight: 0.5, minThreshold: null, maxThreshold: 10, isPenalty: true },
        ],
        bonuses: [{ criterionId: "c-asso", operator: "LTE", threshold: 2, points: 1.5 }],
        tieBreakers: [
          { criterionId: "c-toeic", direction: "ASC" },
          { criterionId: "c-gpa", direction: "DESC" },
        ],
      },
    ])
  })

  it("enregistre une nouvelle version par PATCH", async () => {
    const api = await renderEditor("r1", { "PATCH /rules/r1": ruleConfig({ version: 3 }) })
    await userEvent.click(submitButton())
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/admin/regles"))
    expect(api.calls("PATCH /rules/r1")[0]).toMatchObject({ name: "Mérite académique", tieBreakers: [{ criterionId: "c-gpa" }, { criterionId: "c-toeic" }] })
  })

  it("retire bonus et départages, déplace un départage vers le bas", async () => {
    await renderEditor("r1")
    expect(screen.getByText("Bonus n° 1")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Retirer le bonus n° 1" }))
    expect(screen.queryByText("Bonus n° 1")).not.toBeInTheDocument()

    const tie = (n: number) => screen.getByText(`Critère de départage n° ${n}`).closest("li")!
    expect(within(tie(1)).getByLabelText("Critère")).toHaveValue("c-gpa")
    expect(within(tie(1)).getByRole("button", { name: /Monter/ })).toBeDisabled()
    expect(within(tie(2)).getByRole("button", { name: /Descendre/ })).toBeDisabled()
    await userEvent.click(within(tie(1)).getByRole("button", { name: /Descendre/ }))
    expect(within(tie(1)).getByLabelText("Critère")).toHaveValue("c-toeic")
    await userEvent.click(within(tie(1)).getByRole("button", { name: /Retirer/ }))
    expect(screen.queryByText("Critère de départage n° 2")).not.toBeInTheDocument()
    // Décocher un critère masque ses réglages
    await userEvent.click(screen.getByRole("checkbox", { name: /GPA/ }))
    expect(within(weightRow("GPA")).queryByLabelText("Poids")).not.toBeInTheDocument()
  })

  it("limite le départage à 10 critères", async () => {
    await renderEditor()
    const add = screen.getByRole("button", { name: "Ajouter un critère de départage" })
    for (let i = 0; i < 10; i++) await userEvent.click(add)
    expect(add).toBeDisabled()
  })

  it.each([
    [httpError(409), "Cette version n’est plus la plus récente"],
    [httpError(400, "weight must be positive"), "Certaines informations envoyées ne sont pas valides. (weight must be positive)"],
    [networkError(), "Le serveur est injoignable"],
  ])("explique un échec d'enregistrement", async (reply, message) => {
    await renderEditor("r1", { "PATCH /rules/r1": reply })
    await userEvent.click(submitButton())
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(message)
    await waitFor(() => expect(alert).toHaveFocus())
    expect(submitButton()).toBeEnabled()
  })

  it("traite une erreur inattendue comme une coupure réseau", async () => {
    const api = await renderEditor("r1")
    api.fetch.mockImplementationOnce(async () => unexpected())
    await userEvent.click(submitButton())
    expect(await screen.findByRole("alert")).toHaveTextContent("Le serveur est injoignable")
  })
})
