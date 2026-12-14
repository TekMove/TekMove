import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Activity } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { UniversityEditor } from "@/components/admin/university-editor"
import { deferred, httpError, mockApi, networkError, noContent } from "@/test/api"
import { university } from "@/test/fixtures"
import { router, setLocation } from "@/test/navigation"

/* Les libellés des champs obligatoires se terminent par un astérisque visuel */
const field = (label: string) => screen.getByLabelText(new RegExp(`^${label}( \\*)?$`))
const campus = () => screen.getByRole("group", { name: "Photo du campus" })
const city = () => screen.getByRole("group", { name: "Photo de la ville" })
const commonsReply = (extmetadata: object) => ({ query: { pages: [{ imageinfo: [{ extmetadata }] }] } })

/* Saisie directe (fireEvent) : le formulaire est long, la frappe touche par touche ralentirait la suite */
const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })

async function fillEssentials() {
  type("Nom de l’université", "Université de Lyon")
  type("Ville", "Lyon")
  await userEvent.selectOptions(field("Pays"), "France")
  type("Latitude du campus", "45,76")
  type("Longitude du campus", "4,83")
  type("Présentation de l’université", "Grande université publique.")
  await userEvent.selectOptions(field("Langue des cours pour les étudiants en échange"), "FR")
  type("Nombre de places", "6")
  type("GPA minimum", "3,2")
  await userEvent.selectOptions(field("Test d’anglais exigé"), "TOEIC")
  type("Score TOEIC minimum", "785")
  type("Durée \\(en mois\\)", "5")
  type("Début du séjour", "2027-09-01")
  type("Fin du séjour", "2028-01-31")
}

async function renderExisting(routes = {}) {
  const api = mockApi({ "GET /universities/uni-tokyo": university(), ...routes })
  render(<UniversityEditor id="uni-tokyo" />)
  await screen.findByDisplayValue("University of Tokyo")
  return api
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("UniversityEditor : ajout", () => {
  it("crée une université à partir des seuls champs essentiels", async () => {
    const api = mockApi({ "POST /universities": university({ id: "uni-lyon", name: "Université de Lyon" }) })
    render(<UniversityEditor />)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ajouter une université")
    expect(screen.getByRole("link", { name: "Universités" })).toHaveAttribute("href", "/admin/universites")
    expect(field("Nom de l’université")).toBeRequired()
    expect(field("Frais de scolarité pour le séjour")).not.toBeRequired()

    await fillEssentials()
    expect(field("Continent")).toHaveValue("EUROPE")
    expect(screen.getByRole("link", { name: /Vérifier l’emplacement sur OpenStreetMap/ })).toHaveAttribute(
      "href",
      "https://www.openstreetmap.org/?mlat=45.76&mlon=4.83#map=16/45.76/4.83",
    )
    expect(screen.getByText(/calculé quand les trois coûts sont renseignés/)).toBeInTheDocument()
    type("Logement, par mois", "500")
    type("Alimentation, par mois", "250")
    await userEvent.type(field("Transport, par mois"), "40")
    expect(screen.getByText("Total par mois :").parentElement).toHaveTextContent(/790\s€/)

    await userEvent.click(screen.getByRole("button", { name: "Ajouter l’université" }))
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/admin/universites/uni-lyon?ajout=1"))
    expect(api.calls("POST /universities")[0]).toMatchObject({
      name: "Université de Lyon",
      country: "France",
      continent: "EUROPE",
      latitude: 45.76,
      requiredEnglishLevelType: "TOEIC",
      requiredEnglishLevelScore: 785,
      costFood: 250,
      fees: null,
      photos: [],
      modules: [],
      sources: [],
    })
  })

  it("relie chaque erreur à son champ et place le focus sur le récapitulatif", async () => {
    const api = mockApi({})
    render(<UniversityEditor />)
    await userEvent.click(screen.getByRole("button", { name: "Ajouter l’université" }))

    const summary = screen.getByRole("alert")
    await waitFor(() => expect(summary).toHaveFocus())
    expect(summary).toHaveTextContent("L’université n’a pas été enregistrée")
    const link = within(summary).getByRole("link", { name: "Saisissez le nom de l’université." })
    expect(link.getAttribute("href")).toBe(`#${field("Nom de l’université").id}`)
    expect(field("Nom de l’université")).toHaveAttribute("aria-invalid", "true")
    expect(field("Nom de l’université")).toHaveAccessibleDescription("Erreur : Saisissez le nom de l’université.")
    expect(field("GPA minimum")).toHaveAccessibleDescription(/^Sur 4, par exemple 3,2\. Erreur : Le GPA minimum/)
    expect(api.fetch).not.toHaveBeenCalled()
  })

  it("propose un pays hors liste et une exigence d'anglais facultative", async () => {
    render(<UniversityEditor />)
    await userEvent.selectOptions(field("Pays"), "AUTRE")
    expect(field("Nom du pays")).toHaveAccessibleDescription("Il s’affiche tel quel sur le site.")
    expect(field("Continent")).toHaveValue("")
    await userEvent.selectOptions(field("Test d’anglais exigé"), "IELTS")
    expect(field("Score IELTS minimum")).toHaveAccessibleDescription("De 0 à 9, par exemple 6,5.")
    await userEvent.selectOptions(field("Test d’anglais exigé"), "NONE")
    expect(screen.queryByLabelText(/Score .* minimum/)).not.toBeInTheDocument()
  })

  it("indique l'enregistrement en cours, puis vide le formulaire pour le prochain ajout", async () => {
    const pending = deferred()
    mockApi({ "POST /universities": pending.reply })
    render(<UniversityEditor />)
    await fillEssentials()
    await userEvent.click(screen.getByRole("button", { name: "Ajouter l’université" }))
    expect(screen.getByRole("button", { name: "Enregistrement…" })).toBeDisabled()
    pending.resolve(university({ id: "uni-lyon" }))
    await waitFor(() => expect(router.push).toHaveBeenCalled())
    // Next garde la page d'ajout en mémoire : elle doit être vierge si l'on y revient
    expect(field("Nom de l’université")).toHaveValue("")
    expect(screen.getByRole("button", { name: "Ajouter l’université" })).toBeEnabled()
  })

  it("n'affiche pas « Université ajoutée » sur la page d'ajout", () => {
    setLocation("/admin/universites/nouvelle", "ajout=1")
    render(<UniversityEditor />)
    expect(screen.queryByText(/Université ajoutée/)).not.toBeInTheDocument()
  })

  it("signale un nom déjà pris sur le champ du nom", async () => {
    mockApi({ "POST /universities": httpError(409) })
    render(<UniversityEditor />)
    await fillEssentials()
    await userEvent.click(screen.getByRole("button", { name: "Ajouter l’université" }))
    expect(await screen.findByRole("link", { name: /Une université porte déjà ce nom/ })).toBeInTheDocument()
    expect(field("Nom de l’université")).toHaveAttribute("aria-invalid", "true")
  })

  it("affiche les autres erreurs du serveur", async () => {
    mockApi({ "POST /universities": httpError(400, "body/name invalid") })
    render(<UniversityEditor />)
    await fillEssentials()
    await userEvent.click(screen.getByRole("button", { name: "Ajouter l’université" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Certaines informations envoyées ne sont pas valides. (body/name invalid)")
  })
})

describe("UniversityEditor : modification", () => {
  it("préremplit la fiche, enregistre et propose de voir la fiche publique", async () => {
    setLocation("/admin/universites/uni-tokyo", "ajout=1")
    const api = await renderExisting({ "PATCH /universities/uni-tokyo": university({ name: "Tokyo University", placesAvailable: 9 }) })
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Modifier une université")
    expect(screen.getByText(/Université ajoutée : elle est visible sur le site/)).toBeInTheDocument()
    expect(field("Pays")).toHaveValue("Japan")
    expect(field("Score IELTS minimum")).toHaveValue("6,5")
    expect(within(campus()).getByLabelText("Auteur")).toHaveValue("Jane Doe")

    await userEvent.clear(field("Nombre de places"))
    await userEvent.type(field("Nombre de places"), "9")
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer les modifications" }))

    expect(await screen.findByText(/Modifications enregistrées : elles sont visibles sur le site/)).toBeInTheDocument()
    expect(api.calls("PATCH /universities/uni-tokyo")[0]).toMatchObject({
      placesAvailable: 9,
      photos: [
        {
          url: "https://commons.wikimedia.org/wiki/Special:FilePath/Tokyo.jpg",
          credit: "https://commons.wikimedia.org/wiki/File:Tokyo.jpg",
          author: "Jane Doe",
        },
      ],
    })
    expect(screen.getAllByRole("link", { name: "Voir la fiche publique" })[0]).toHaveAttribute("href", "/destinations/tokyo-university")
  })

  it("efface le message de réussite quand Next cache la page, mais garde le brouillon", async () => {
    mockApi({ "GET /universities/uni-tokyo": university(), "PATCH /universities/uni-tokyo": university() })
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <UniversityEditor id="uni-tokyo" />
      </Activity>
    )
    const { rerender } = render(page("visible"))
    await screen.findByDisplayValue("University of Tokyo")
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer les modifications" }))
    expect(await screen.findByText(/Modifications enregistrées/)).toBeInTheDocument()
    type("Nombre de places", "12")

    rerender(page("hidden"))
    rerender(page("visible"))
    expect(screen.queryByText(/Modifications enregistrées/)).not.toBeInTheDocument()
    expect(field("Nombre de places")).toHaveValue("12")
  })

  it("affiche une erreur de chargement", async () => {
    mockApi({ "GET /universities/uni-tokyo": httpError(404) })
    render(<UniversityEditor id="uni-tokyo" />)
    expect(await screen.findByRole("alert")).toHaveTextContent("L’élément demandé est introuvable.")
  })

  it("supprime l'université après confirmation et revient à la liste", async () => {
    await renderExisting({
      "GET /universities/uni-tokyo/deletion-impact": { publishedRun: null, simulations: 2, students: 5 },
      "DELETE /universities/uni-tokyo": noContent(),
    })
    vi.spyOn(window, "confirm").mockReturnValue(true)
    await userEvent.click(screen.getByRole("button", { name: "Supprimer l’université" }))
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/admin/universites?suppression=University%20of%20Tokyo"))
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining("5 étudiants l’ont dans leurs vœux"))
  })

  it("explique un refus de suppression, ou ne fait rien après une annulation", async () => {
    const api = await renderExisting({
      "GET /universities/uni-tokyo/deletion-impact": { publishedRun: { id: "run-1", algorithm: "BOSTON", startedAt: "2026-12-01T10:00:00.000Z" }, simulations: 0, students: 0 },
    })
    await userEvent.click(screen.getByRole("button", { name: "Supprimer l’université" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("retirez d’abord la publication")

    api.set("GET /universities/uni-tokyo/deletion-impact", { publishedRun: null, simulations: 0, students: 0 })
    vi.spyOn(window, "confirm").mockReturnValue(false)
    await userEvent.click(screen.getByRole("button", { name: "Supprimer l’université" }))
    await waitFor(() => expect(window.confirm).toHaveBeenCalled())
    expect(router.push).not.toHaveBeenCalled()
  })
})

describe("UniversityEditor : photos, modules et sources", () => {
  const LINK = "https://commons.wikimedia.org/wiki/File:Lyon_Fourvière.jpg"

  it("remplit l'auteur et la licence depuis Wikimedia Commons et montre un aperçu", async () => {
    mockApi({ "GET /w/api.php": commonsReply({ Artist: { value: "<a href='#'>Ana</a>" }, LicenseShortName: { value: "CC BY 4.0" } }) })
    render(<UniversityEditor />)
    await userEvent.type(within(city()).getByLabelText("Lien de l’image"), LINK)
    expect(within(city()).getByText("Aperçu")).toBeInTheDocument()
    // La page source est déduite du lien : rien à saisir
    expect(within(city()).queryByLabelText("Page source")).not.toBeInTheDocument()
    expect(within(city()).getByRole("link", { name: /page du fichier sur Wikimedia Commons/ })).toHaveAttribute(
      "href",
      "https://commons.wikimedia.org/wiki/File:Lyon_Fourvi%C3%A8re.jpg",
    )
    await userEvent.click(within(city()).getByRole("button", { name: /Remplir depuis Wikimedia Commons/ }))
    expect(await within(city()).findByText("Auteur et licence remplis depuis Wikimedia Commons : vérifiez-les.")).toBeInTheDocument()
    expect(within(city()).getByLabelText("Auteur")).toHaveValue("Ana")
    expect(within(city()).getByLabelText("Licence")).toHaveValue("CC BY 4.0")
  })

  it.each([
    ["un lien qui n'est pas un fichier de Commons", "https://example.com/a.jpg", null, "Ce lien ne désigne pas un fichier image de Wikimedia Commons"],
    ["un fichier absent de Commons", LINK, { query: { pages: [{ missing: true }] } }, "Ce fichier n’existe pas sur Wikimedia Commons"],
    ["une licence inconnue", LINK, commonsReply({ Artist: { value: "Ana" } }), "Wikimedia Commons ne donne pas l’auteur ou la licence"],
    ["une panne de Commons", LINK, networkError(), "Wikimedia Commons ne répond pas"],
  ])("explique le pré-remplissage impossible : %s", async (_, link, reply, message) => {
    mockApi(reply ? { "GET /w/api.php": reply } : {})
    render(<UniversityEditor />)
    await userEvent.type(within(campus()).getByLabelText("Lien de l’image"), link)
    await userEvent.click(within(campus()).getByRole("button", { name: /Remplir depuis Wikimedia Commons/ }))
    expect(await within(campus()).findByText(new RegExp(message))).toBeInTheDocument()
  })

  it("accepte une photo d'un autre site, avec sa page source", async () => {
    const api = await renderExisting({ "PATCH /universities/uni-tokyo": university() })
    const link = within(campus()).getByLabelText("Lien de l’image")
    await userEvent.clear(link)
    await userEvent.type(link, "https://images.example.org/tokyo.jpg")
    expect(within(campus()).queryByText("Aperçu")).not.toBeInTheDocument()
    await userEvent.type(within(campus()).getByLabelText("Page source"), "https://www.example.org/photos/tokyo")
    expect(campus().querySelector("img")).toHaveAttribute("src", "https://images.example.org/tokyo.jpg")
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer les modifications" }))

    await screen.findByText(/Modifications enregistrées/)
    expect((api.calls("PATCH /universities/uni-tokyo")[0] as { photos: unknown[] }).photos[0]).toMatchObject({
      url: "https://images.example.org/tokyo.jpg",
      credit: "https://www.example.org/photos/tokyo",
    })
  })

  it("prévient quand le lien ne mène pas à une image, sans retirer la place de l'aperçu", async () => {
    render(<UniversityEditor />)
    // Place réservée dès le départ : l'arrivée de l'aperçu ne doit pas décaler la page pendant un clic
    expect(within(campus()).getByText("Aperçu : aucune image")).toBeInTheDocument()
    await userEvent.type(within(campus()).getByLabelText("Lien de l’image"), "https://www.example.org/photos")
    await userEvent.tab()
    fireEvent.error(campus().querySelector("img")!)
    expect(within(campus()).getByText(/^L’image ne s’affiche pas : vérifiez que le lien mène à l’image elle-même/)).toBeInTheDocument()
    expect(within(campus()).getByText("Aperçu : aucune image")).toBeInTheDocument()
  })

  it("retire une photo et rend le focus au champ du lien", async () => {
    await renderExisting()
    await userEvent.click(within(campus()).getByRole("button", { name: "Retirer la photo du campus" }))
    const link = within(campus()).getByLabelText("Lien de l’image")
    expect(link).toHaveValue("")
    expect(link).toHaveFocus()
    expect(within(campus()).queryByRole("button", { name: "Retirer la photo du campus" })).not.toBeInTheDocument()
  })

  it("ajoute, remplit et retire des modules et des sources", async () => {
    const api = await renderExisting({ "PATCH /universities/uni-tokyo": university() })
    await userEvent.click(screen.getByRole("button", { name: "Ajouter un module" }))
    const moduleRow = screen.getByText("Module n° 1").closest("li")!
    await userEvent.type(within(moduleRow).getByLabelText("Nom"), "Réseaux")
    await userEvent.type(within(moduleRow).getByLabelText("Code"), "RES312")
    await userEvent.type(within(moduleRow).getByLabelText("Crédits ECTS"), "5")
    await userEvent.type(within(moduleRow).getByLabelText("Description"), "TCP/IP.")

    const source = screen.getByText("Source n° 1").closest("li")!
    await userEvent.click(within(source).getByLabelText("Présentation"))
    await userEvent.click(within(source).getByLabelText("Identité (nom, ville, pays)"))
    await userEvent.type(within(source).getByLabelText("Titre"), " (accueil)")

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer les modifications" }))
    await waitFor(() => expect(api.calls("PATCH /universities/uni-tokyo")).toHaveLength(1))
    expect(api.calls("PATCH /universities/uni-tokyo")[0]).toMatchObject({
      modules: [{ name: "Réseaux", code: "RES312", ECTS: 5, description: "TCP/IP." }],
      sources: [{ title: "Site officiel (accueil)", fields: ["COORDINATES", "DESCRIPTION"] }],
    })

    // La réponse du serveur (sans module) remplace le formulaire
    await screen.findByText(/Modifications enregistrées/)
    await userEvent.click(screen.getByRole("button", { name: "Ajouter un module" }))
    await userEvent.click(screen.getByRole("button", { name: "Retirer le module n° 1" }))
    expect(screen.queryByText("Module n° 1")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Ajouter un module" })).toHaveFocus()
    await userEvent.click(screen.getByRole("button", { name: "Retirer la source n° 1" }))
    expect(screen.getByRole("button", { name: "Ajouter une source" })).toHaveFocus()
    await userEvent.click(screen.getByRole("button", { name: "Ajouter une source" }))
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer les modifications" }))
    const fields = await screen.findByRole("group", { name: "Informations justifiées" })
    expect(fields).toHaveAccessibleDescription("Erreur : Source n° 1 : cochez au moins une information qu’elle justifie.")
  })
})
