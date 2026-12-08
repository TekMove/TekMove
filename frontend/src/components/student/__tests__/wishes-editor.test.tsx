import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { WishesEditor } from "@/components/student/wishes-editor"
import type { ApiMyWishes } from "@/lib/types"
import { deferred, httpError, mockApi, networkError, noContent, sequence } from "@/test/api"
import { summary, UNIVERSITIES } from "@/test/fixtures"
import { setLocation } from "@/test/navigation"

const [tokyo, sorbonne, cape, mcgill, chile, melbourne] = UNIVERSITIES

const myWishes = (ids: string[], locked = false): ApiMyWishes => ({
  locked,
  wishes: ids.map((id, index) => {
    const university = UNIVERSITIES.find((u) => u.id === id)!
    return { id: `w${index}`, universityId: id, rank: index + 1, university: summary(university) }
  }),
})

const FULL = [tokyo.id, sorbonne.id, cape.id, mcgill.id, chile.id]

async function renderEditor(wishes: ApiMyWishes, routes = {}) {
  const api = mockApi({ "GET /universities": UNIVERSITIES, "GET /me/wishes": wishes, ...routes })
  render(<WishesEditor />)
  await waitFor(() => expect(screen.queryByText("Chargement de vos vœux…")).not.toBeInTheDocument())
  return api
}

const slot = (rank: number) => screen.getByLabelText(`Vœu n° ${rank}`) as HTMLSelectElement
const values = () => [1, 2, 3, 4, 5].map((rank) => slot(rank).value)

describe("WishesEditor", () => {
  it("annonce le chargement", () => {
    mockApi({ "GET /universities": UNIVERSITIES, "GET /me/wishes": myWishes([]) })
    render(<WishesEditor />)
    expect(screen.getByRole("status")).toHaveTextContent("Chargement de vos vœux…")
  })

  it("affiche les erreurs de chargement", async () => {
    mockApi({ "GET /universities": httpError(500), "GET /me/wishes": httpError(401) })
    render(<WishesEditor />)
    expect(await screen.findAllByRole("alert")).toHaveLength(2)
  })

  it("montre les vœux en lecture seule une fois les résultats publiés", async () => {
    await renderEditor(myWishes([sorbonne.id, tokyo.id], true))
    expect(screen.getByRole("link", { name: "Voir mon résultat" })).toHaveAttribute("href", "/etudiant/resultat")
    const items = screen.getAllByRole("listitem")
    expect(items[0]).toHaveTextContent("Vœu n° 1 : Sorbonne Université, Paris (France)")
    expect(items[1]).toHaveTextContent("Vœu n° 2 : University of Tokyo, Tokyo (Japon)")
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument()
  })

  it("préremplit les vœux, groupe les universités par continent et désactive celles déjà choisies", async () => {
    await renderEditor(myWishes([tokyo.id, sorbonne.id]))
    expect(values()).toEqual([tokyo.id, sorbonne.id, "", "", ""])
    const groups = within(slot(3)).getAllByRole("group")
    expect(groups.map((g) => g.getAttribute("label"))).toEqual(["Europe", "Asie", "Afrique", "Amérique du Nord", "Amérique du Sud", "Océanie"])
    expect(within(slot(3)).getByRole("option", { name: /University of Tokyo/ })).toBeDisabled()
    expect(within(slot(1)).getByRole("option", { name: /University of Tokyo/ })).toBeEnabled()
    // Les conditions de l'université choisie sont reliées au champ
    expect(slot(1)).toHaveAccessibleDescription(/GPA minimum 3,5, anglais IELTS 6,5, 4 places/)
    expect(screen.getByRole("link", { name: /Voir la fiche ?de University of Tokyo/ })).toHaveAttribute("href", "/destinations/university-of-tokyo")
    expect(slot(3)).not.toHaveAttribute("aria-describedby")
    expect(screen.getByRole("button", { name: /Monter ?le vœu n° 1/ })).toBeDisabled()
    expect(screen.getByRole("button", { name: /Descendre ?le vœu n° 5/ })).toBeDisabled()
    expect(screen.getByRole("button", { name: /Retirer ?le vœu n° 3/ })).toBeDisabled()
  })

  it("monte, descend, remplace et retire des vœux", async () => {
    await renderEditor(myWishes([tokyo.id, sorbonne.id]))
    await userEvent.click(screen.getByRole("button", { name: /Monter ?le vœu n° 2/ }))
    expect(values().slice(0, 2)).toEqual([sorbonne.id, tokyo.id])
    await userEvent.click(screen.getByRole("button", { name: /Descendre ?le vœu n° 1/ }))
    expect(values().slice(0, 2)).toEqual([tokyo.id, sorbonne.id])
    await userEvent.selectOptions(slot(3), melbourne.id)
    expect(slot(3)).toHaveValue(melbourne.id)
    await userEvent.click(screen.getByRole("button", { name: /Retirer ?le vœu n° 1/ }))
    expect(values()).toEqual(["", sorbonne.id, melbourne.id, "", ""])
  })

  it("ajoute l'université venue d'une fiche dans la première case libre", async () => {
    setLocation("/etudiant/voeux", `ajout=${melbourne.id}`)
    await renderEditor(myWishes([tokyo.id]))
    expect(values()).toEqual([tokyo.id, melbourne.id, "", "", ""])
    expect(screen.getByText("University of Melbourne a été ajoutée à vos vœux. Vérifiez son rang, puis enregistrez.")).toBeInTheDocument()
  })

  it("demande de remplacer un vœu quand les 5 cases sont prises", async () => {
    setLocation("/etudiant/voeux", `ajout=${melbourne.id}`)
    await renderEditor(myWishes(FULL))
    expect(values()).toEqual(FULL)
    expect(screen.getByText("Pour ajouter University of Melbourne, remplacez l’un de vos 5 vœux.")).toBeInTheDocument()
  })

  it("ignore un identifiant inconnu ou déjà présent", async () => {
    setLocation("/etudiant/voeux", "ajout=inconnue")
    await renderEditor(myWishes([tokyo.id]))
    expect(values()).toEqual([tokyo.id, "", "", "", ""])
    expect(screen.queryByText(/ajoutée à vos vœux/)).not.toBeInTheDocument()
  })

  it("signale les cases vides et les doublons, reliés au champ, avec le focus sur le récapitulatif", async () => {
    const api = await renderEditor(myWishes([tokyo.id, tokyo.id]))
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer mes vœux" }))
    const alert = screen.getByRole("alert")
    await waitFor(() => expect(alert).toHaveFocus())
    expect(alert).toHaveTextContent("Cette université est déjà votre vœu n° 1. Choisissez-en une autre.")
    expect(within(alert).getAllByRole("link")).toHaveLength(4)
    expect(within(alert).getAllByRole("link")[0]).toHaveAttribute("href", `#${slot(2).id}`)
    expect(slot(3)).toHaveAttribute("aria-invalid", "true")
    expect(slot(3)).toHaveAccessibleDescription("Erreur : Choisissez une université pour le vœu n° 3.")
    expect(api.calls("PUT /me/wishes")).toHaveLength(0)
  })

  it("enregistre les 5 vœux dans l'ordre et l'annonce", async () => {
    const pending = deferred()
    const api = await renderEditor(myWishes(FULL), { "PUT /me/wishes": pending.reply })
    api.set("GET /me/wishes", myWishes(FULL))
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer mes vœux" }))
    expect(screen.getByRole("button", { name: "Enregistrement…" })).toBeDisabled()
    pending.resolve({ success: true })
    expect(await screen.findByText("Vos vœux sont enregistrés.")).toBeInTheDocument()
    expect(api.calls("PUT /me/wishes")).toEqual([{ wishes: FULL.map((universityId, index) => ({ universityId, rank: index + 1 })) }])
    // Une modification efface l'annonce
    await userEvent.click(screen.getByRole("button", { name: /Descendre ?le vœu n° 1/ }))
    expect(screen.queryByText("Vos vœux sont enregistrés.")).not.toBeInTheDocument()
  })

  it.each([
    [httpError(409), "Les résultats viennent d’être publiés"],
    [httpError(400), "Certaines informations envoyées ne sont pas valides."],
    [networkError(), "Le serveur est injoignable"],
  ])("explique un échec d'enregistrement", async (reply, message) => {
    await renderEditor(myWishes(FULL), { "PUT /me/wishes": sequence(reply, noContent()) })
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer mes vœux" }))
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(message)
    await waitFor(() => expect(alert).toHaveFocus())
  })

  it("traite une erreur inattendue comme une coupure réseau", async () => {
    const api = await renderEditor(myWishes(FULL))
    api.fetch.mockImplementationOnce(async () => ({ ok: true, status: 200, json: () => { throw "boom" } }) as unknown as Response)
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer mes vœux" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Le serveur est injoignable")
  })
})
