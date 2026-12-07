import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { CriteriaManager } from "@/components/admin/criteria-manager"
import { deferred, httpError, mockApi, networkError, noContent } from "@/test/api"
import { criterion, CRITERIA, user } from "@/test/fixtures"

const USERS = [
  user(),
  user({ id: "u2", email: "Student2@eccsys.com", student: { id: "s2" } }),
  user({ id: "u3", email: "admin@eccsys.com", role: "ADMIN", student: null }),
]

async function renderManager(routes = {}) {
  const api = mockApi({ "GET /criteria": CRITERIA, "GET /users": USERS, ...routes })
  render(<CriteriaManager />)
  await screen.findByRole("table")
  return api
}

const row = (name: string) => screen.getByRole("rowheader", { name: new RegExp(name) }).closest("tr")!
const unexpected = () => ({ ok: true, status: 200, json: () => { throw "boom" } }) as unknown as Response

describe("CriteriaManager : liste", () => {
  it("présente type, bornes et état de chaque critère", async () => {
    await renderManager()
    expect(row("GPA")).toHaveTextContent("Nombre décimal")
    expect(row("GPA")).toHaveTextContent("0 à 4")
    expect(row("GPA")).toHaveTextContent("(natif)")
    expect(row("Vie associative")).toHaveTextContent("Engagement associatif")
    expect(row("Absences")).toHaveTextContent("−∞ à +∞")
    expect(row("Absences")).toHaveTextContent("Désactivé")
    expect(row("Projet personnel")).toHaveTextContent("Oui / non")
    expect(row("Projet personnel")).toHaveTextContent("—")
    // Un critère natif ne peut pas être supprimé ni rempli à la main
    expect(within(row("GPA")).queryByRole("button", { name: /Supprimer/ })).not.toBeInTheDocument()
    expect(within(row("GPA")).queryByRole("button", { name: /Saisir/ })).not.toBeInTheDocument()
  })

  it("le bouton Supprimer est rouge, nommé avec le critère, avec une icône décorative", async () => {
    await renderManager()
    const button = within(row("Absences")).getByRole("button", { name: /Supprimer ?Absences/ })
    expect(button).toHaveClass("bg-error", "text-white")
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true")
  })

  it("active ou désactive un critère", async () => {
    const api = await renderManager({ "PATCH /criteria/c-abs": criterion(), "PATCH /criteria/c-gpa": criterion() })
    await userEvent.click(within(row("Absences")).getByRole("button", { name: /^Activer/ }))
    expect(await screen.findByText("Absences : activé.")).toBeInTheDocument()
    expect(api.calls("PATCH /criteria/c-abs")).toEqual([{ enabled: true }])
    await userEvent.click(within(row("GPA")).getByRole("button", { name: /^Désactiver/ }))
    expect(await screen.findByText("GPA : désactivé.")).toBeInTheDocument()
  })

  it("supprime un critère après confirmation seulement", async () => {
    const api = await renderManager({ "DELETE /criteria/c-abs": noContent() })
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false)
    await userEvent.click(within(row("Absences")).getByRole("button", { name: /Supprimer/ }))
    expect(api.calls("DELETE /criteria/c-abs")).toHaveLength(0)
    confirm.mockReturnValue(true)
    await userEvent.click(within(row("Absences")).getByRole("button", { name: /Supprimer/ }))
    expect(await screen.findByText("Absences : supprimé.")).toBeInTheDocument()
    expect(confirm).toHaveBeenCalledWith("Supprimer le critère « Absences » et toutes ses valeurs ?")
  })

  it("affiche l'erreur d'une action", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const api = await renderManager({ "PATCH /criteria/c-abs": httpError(403) })
    await userEvent.click(within(row("Absences")).getByRole("button", { name: /^Activer/ }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Vous n’avez pas accès")
    api.fetch.mockImplementationOnce(async () => unexpected())
    await userEvent.click(within(row("Absences")).getByRole("button", { name: /^Activer/ }))
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Le serveur est injoignable"))
  })

  it("affiche une erreur de chargement", async () => {
    mockApi({ "GET /criteria": httpError(500) })
    render(<CriteriaManager />)
    expect(await screen.findByRole("alert")).toBeInTheDocument()
  })
})

describe("CriteriaManager : nouveau critère", () => {
  const form = () => screen.getByRole("region", { name: "Ajouter un critère" })

  it("exige un nom, avec une erreur reliée au champ", async () => {
    await renderManager()
    await userEvent.click(within(form()).getByRole("button", { name: "Ajouter le critère" }))
    expect(within(form()).getByLabelText("Nom")).toHaveAttribute("aria-invalid", "true")
    expect(within(form()).getByLabelText("Nom")).toHaveAccessibleDescription(/Saisissez un nom/)
  })

  it("refuse une borne minimale supérieure à la maximale", async () => {
    await renderManager()
    await userEvent.type(within(form()).getByLabelText("Nom"), "Absences")
    await userEvent.type(within(form()).getByLabelText("Valeur minimale (facultatif)"), "10")
    await userEvent.type(within(form()).getByLabelText("Valeur maximale (facultatif)"), "2")
    await userEvent.click(within(form()).getByRole("button", { name: "Ajouter le critère" }))
    expect(within(form()).getByLabelText("Valeur maximale (facultatif)")).toHaveAccessibleDescription(/borne minimale doit être inférieure/)
  })

  it("refuse une borne qui n'est pas un nombre", async () => {
    await renderManager()
    await userEvent.type(within(form()).getByLabelText("Nom"), "Absences")
    // Défense contre un navigateur qui laisserait passer du texte dans un champ number
    const min = within(form()).getByLabelText("Valeur minimale (facultatif)")
    min.setAttribute("type", "text")
    await userEvent.type(min, "abc")
    await userEvent.click(within(form()).getByRole("button", { name: "Ajouter le critère" }))
    expect(within(form()).getByText(/Les bornes doivent être des nombres/)).toBeInTheDocument()
  })

  it("crée un critère et vide le formulaire", async () => {
    const pending = deferred()
    const api = await renderManager({ "POST /criteria": pending.reply })
    await userEvent.type(within(form()).getByLabelText("Nom"), "  Absences ")
    await userEvent.type(within(form()).getByLabelText("Description"), "Demi-journées")
    await userEvent.type(within(form()).getByLabelText("Valeur minimale (facultatif)"), "0")
    await userEvent.click(within(form()).getByRole("button", { name: "Ajouter le critère" }))
    expect(within(form()).getByRole("button", { name: "Création…" })).toBeDisabled()
    pending.resolve(criterion())
    expect(await screen.findByText("Critère « Absences » créé. Saisissez maintenant ses valeurs.")).toBeInTheDocument()
    expect(api.calls("POST /criteria")).toEqual([
      { name: "Absences", description: "Demi-journées", dataType: "INTEGER", minValue: 0, maxValue: null, enabled: true },
    ])
    expect(within(form()).getByLabelText("Nom")).toHaveValue("")
  })

  it("un critère oui / non n'a pas de bornes", async () => {
    const api = await renderManager({ "POST /criteria": criterion() })
    await userEvent.type(within(form()).getByLabelText("Nom"), "Projet")
    await userEvent.selectOptions(within(form()).getByLabelText("Type de valeur"), "BOOLEAN")
    expect(within(form()).queryByLabelText("Valeur minimale (facultatif)")).not.toBeInTheDocument()
    await userEvent.click(within(form()).getByRole("button", { name: "Ajouter le critère" }))
    await waitFor(() => expect(api.calls("POST /criteria")).toHaveLength(1))
    expect(api.calls("POST /criteria")[0]).toMatchObject({ dataType: "BOOLEAN", minValue: null, maxValue: null })
  })

  it.each([
    [httpError(409), "Un critère porte déjà ce nom"],
    [httpError(400), "Certaines informations envoyées ne sont pas valides."],
    [networkError(), "Le serveur est injoignable"],
  ])("explique un échec de création", async (reply, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    await renderManager({ "POST /criteria": reply })
    await userEvent.type(within(form()).getByLabelText("Nom"), "Absences")
    await userEvent.click(within(form()).getByRole("button", { name: "Ajouter le critère" }))
    expect(await within(form()).findByRole("alert")).toHaveTextContent(message)
  })

  it("traite une erreur inattendue comme une coupure réseau", async () => {
    const api = await renderManager()
    api.fetch.mockImplementationOnce(async () => unexpected())
    await userEvent.type(within(form()).getByLabelText("Nom"), "Absences")
    await userEvent.click(within(form()).getByRole("button", { name: "Ajouter le critère" }))
    expect(await within(form()).findByRole("alert")).toHaveTextContent("Le serveur est injoignable")
  })
})

describe("CriteriaManager : saisie des valeurs", () => {
  async function open(name: string, routes = {}) {
    const api = await renderManager(routes)
    await userEvent.click(within(row(name)).getByRole("button", { name: /Saisir les valeurs/ }))
    const title = screen.getByRole("heading", { name: `Valeurs du critère « ${name === "Vie associative" ? "Associative Skill" : name} »` })
    const section = title.closest("section")!
    return { api, title, section, textarea: within(section).getByLabelText("Valeurs") }
  }

  it("place le focus sur le bloc et explique le format attendu", async () => {
    const { title, section } = await open("Vie associative")
    expect(title).toHaveFocus()
    expect(section).toHaveTextContent("(un nombre entier d’au moins 0 et d’au plus 5)")
    expect(await within(section).findByRole("button", { name: "Enregistrer les valeurs" })).toBeEnabled()
  })

  it("décrit le format pour un nombre sans bornes et pour un oui / non", async () => {
    let { section } = await open("Absences")
    expect(section).toHaveTextContent("(un nombre entier)")
    await userEvent.click(within(row("Projet personnel")).getByRole("button", { name: /Saisir les valeurs/ }))
    section = screen.getByRole("heading", { name: /Projet personnel/ }).closest("section")!
    expect(section).toHaveTextContent("(oui ou non)")
  })

  it("signale chaque ligne invalide, sans rien enregistrer", async () => {
    const { api, section, textarea } = await open("Vie associative")
    await within(section).findByRole("button", { name: "Enregistrer les valeurs" })
    await userEvent.type(textarea, "inconnu@eccsys.com;3{Enter}student1@eccsys.com;9{Enter}student1@eccsys.com;2.5{Enter}{Enter}student2@eccsys.com;abc")
    await userEvent.click(within(section).getByRole("button", { name: "Enregistrer les valeurs" }))
    const alert = within(section).getByRole("alert")
    expect(alert).toHaveTextContent("Ligne 1 : aucun étudiant avec l’adresse « inconnu@eccsys.com ».")
    expect(alert).toHaveTextContent("Ligne 2 : « 9 » n’est pas valide")
    expect(alert).toHaveTextContent("Ligne 3 : « 2.5 » n’est pas valide")
    expect(alert).toHaveTextContent("Ligne 5 : « abc » n’est pas valide")
    expect(textarea).toHaveAttribute("aria-invalid", "true")
    expect(textarea).toHaveAccessibleDescription(/Aucune valeur n’a été enregistrée/)
    expect(api.calls("PUT /criteria/c-asso/values")).toHaveLength(0)
  })

  it("refuse une saisie vide et une valeur sous la borne minimale", async () => {
    const { section, textarea } = await open("Vie associative")
    await within(section).findByRole("button", { name: "Enregistrer les valeurs" })
    await userEvent.click(within(section).getByRole("button", { name: "Enregistrer les valeurs" }))
    expect(within(section).getByRole("alert")).toHaveTextContent("Collez au moins une ligne")
    await userEvent.type(textarea, "student1@eccsys.com;-1")
    await userEvent.click(within(section).getByRole("button", { name: "Enregistrer les valeurs" }))
    expect(within(section).getByRole("alert")).toHaveTextContent("« -1 » n’est pas valide")
  })

  it("limite le récapitulatif à 10 lignes", async () => {
    const { section, textarea } = await open("Vie associative")
    await within(section).findByRole("button", { name: "Enregistrer les valeurs" })
    await userEvent.click(textarea)
    await userEvent.paste(Array.from({ length: 12 }, (_, i) => `x${i}@eccsys.com;1`).join("\n"))
    await userEvent.click(within(section).getByRole("button", { name: "Enregistrer les valeurs" }))
    expect(within(within(section).getByRole("alert")).getAllByRole("listitem")).toHaveLength(10)
    expect(within(section).getByText("… et 2 autres lignes à corriger.")).toBeInTheDocument()
  })

  it("enregistre les valeurs (e-mail sans casse, séparateurs variés) et l'annonce", async () => {
    const { api, section, textarea } = await open("Vie associative", { "PUT /criteria/c-asso/values": { count: 2 } })
    await within(section).findByRole("button", { name: "Enregistrer les valeurs" })
    await userEvent.click(textarea)
    await userEvent.paste("STUDENT1@eccsys.com;4\r\nstudent2@eccsys.com\t0")
    await userEvent.click(within(section).getByRole("button", { name: "Enregistrer les valeurs" }))
    expect(await within(section).findByText("2 valeurs enregistrées pour « Associative Skill ».")).toBeInTheDocument()
    expect(api.calls("PUT /criteria/c-asso/values")).toEqual([{ values: [{ studentId: "s1", value: 4 }, { studentId: "s2", value: 0 }] }])
  })

  it("convertit oui / non pour un critère booléen, au singulier", async () => {
    const { api, section, textarea } = await open("Projet personnel", { "PUT /criteria/c-projet/values": { count: 1 } })
    await within(section).findByRole("button", { name: "Enregistrer les valeurs" })
    await userEvent.type(textarea, "student1@eccsys.com,Oui{Enter}student2@eccsys.com,faux")
    await userEvent.click(within(section).getByRole("button", { name: "Enregistrer les valeurs" }))
    expect(await within(section).findByText("1 valeur enregistrée pour « Projet personnel ».")).toBeInTheDocument()
    expect(api.calls("PUT /criteria/c-projet/values")[0]).toEqual({ values: [{ studentId: "s1", value: true }, { studentId: "s2", value: false }] })
  })

  it("refuse une valeur oui / non illisible, puis ferme le bloc", async () => {
    const { section, textarea } = await open("Projet personnel")
    await within(section).findByRole("button", { name: "Enregistrer les valeurs" })
    await userEvent.type(textarea, "student1@eccsys.com;peut-être")
    await userEvent.click(within(section).getByRole("button", { name: "Enregistrer les valeurs" }))
    expect(within(section).getByRole("alert")).toHaveTextContent("attendu oui ou non")
    await userEvent.click(within(section).getByRole("button", { name: "Fermer" }))
    expect(screen.queryByRole("heading", { name: /Valeurs du critère/ })).not.toBeInTheDocument()
  })

  it.each([
    [httpError(400), "Certaines informations envoyées ne sont pas valides."],
    [networkError(), "Le serveur est injoignable"],
  ])("affiche l'échec de l'enregistrement", async (reply, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const { section, textarea } = await open("Vie associative", { "PUT /criteria/c-asso/values": reply })
    await within(section).findByRole("button", { name: "Enregistrer les valeurs" })
    await userEvent.type(textarea, "student1@eccsys.com;1")
    await userEvent.click(within(section).getByRole("button", { name: "Enregistrer les valeurs" }))
    expect(await within(section).findByRole("alert")).toHaveTextContent(message)
  })

  it("traite une erreur inattendue comme une coupure réseau", async () => {
    const { api, section, textarea } = await open("Vie associative")
    await within(section).findByRole("button", { name: "Enregistrer les valeurs" })
    await userEvent.type(textarea, "student1@eccsys.com;1")
    api.fetch.mockImplementationOnce(async () => unexpected())
    await userEvent.click(within(section).getByRole("button", { name: "Enregistrer les valeurs" }))
    expect(await within(section).findByRole("alert")).toHaveTextContent("Le serveur est injoignable")
  })

  it("attend la liste des étudiants avant d'autoriser l'enregistrement", async () => {
    const users = deferred()
    const { section } = await open("Vie associative", { "GET /users": users.reply })
    expect(within(section).getByText("Chargement des étudiants…")).toBeInTheDocument()
    const button = within(section).getByRole("button", { name: "Enregistrer les valeurs" })
    expect(button).toBeDisabled()
    // Même envoyé par Entrée, le formulaire ne fait rien tant que la liste manque
    button.closest("form")!.requestSubmit()
    expect(within(section).queryByRole("alert")).not.toBeInTheDocument()
    users.resolve(USERS)
    await waitFor(() => expect(button).toBeEnabled())
  })

  it("affiche l'erreur de chargement des étudiants", async () => {
    const { section } = await open("Vie associative", { "GET /users": httpError(500) })
    expect(await within(section).findByRole("alert")).toBeInTheDocument()
  })
})
