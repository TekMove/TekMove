import { screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import UniversityPage, { generateMetadata } from "@/app/destinations/[slug]/page"
import DestinationsPage from "@/app/destinations/page"
import Home from "@/app/page"
import SourcesPage from "@/app/sources/page"
import { SessionProvider } from "@/components/auth/session-provider"
import { getUniversities } from "@/lib/api"
import { university, UNIVERSITIES } from "@/test/fixtures"
import { NOT_FOUND_ERROR } from "@/test/navigation"
import { renderServer } from "@/test/render"

vi.mock("@/lib/api", () => ({ getUniversities: vi.fn() }))
vi.mock("@/components/map/destinations-explorer", () => ({
  DestinationsExplorer: ({ destinations }: { destinations: { name: string }[] }) => (
    <ul aria-label="explorateur">{destinations.map((d) => <li key={d.name}>{d.name}</li>)}</ul>
  ),
}))
const mocked = vi.mocked(getUniversities)

const params = (slug: string) => ({ params: Promise.resolve({ slug }) }) as Parameters<typeof UniversityPage>[0]
/* La fiche contient le raccourci « Modifier la fiche » des administrateurs, qui lit la session */
const renderUniversity = async (slug: string) =>
  renderServer(<SessionProvider>{await UniversityPage(params(slug))}</SessionProvider>)

beforeEach(() => {
  mocked.mockReset()
})

describe("accueil", () => {
  it("assemble les sections", async () => {
    mocked.mockResolvedValue(UNIVERSITIES)
    await renderServer(
      <SessionProvider>
        <Home />
      </SessionProvider>,
    )
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Comment ça marche" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Quelques destinations" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Questions fréquentes" })).toBeInTheDocument()
  })
})

describe("page Destinations", () => {
  it("transmet les destinations converties à l'explorateur", async () => {
    mocked.mockResolvedValue(UNIVERSITIES)
    await renderServer(await DestinationsPage())
    expect(within(screen.getByRole("list", { name: "explorateur" })).getAllByRole("listitem")).toHaveLength(UNIVERSITIES.length)
  })

  it("prévient quand l'API ne répond pas", async () => {
    mocked.mockResolvedValue(null)
    await renderServer(await DestinationsPage())
    expect(screen.getByText(/momentanément indisponibles/)).toBeInTheDocument()
  })
})

describe("fiche université", () => {
  it("présente toutes les rubriques, données fictives signalées", async () => {
    mocked.mockResolvedValue([
      university({
        fees: 1200,
        costFood: null,
        photos: [
          { id: "p1", url: "https://x/campus.jpg", alt: "Campus", license: "CC BY 4.0", author: "A", credit: null },
          { id: "p2", url: "https://x/ville.jpg", alt: "Ville", license: null, author: null, credit: null },
        ],
        modules: [
          { id: "m1", name: "Réseaux informatiques", code: "RES312", description: "Protocoles TCP/IP.", ECTS: 5 },
          { id: "m2", name: "Cryptographie appliquée", code: "CYB401", description: "Chiffrement et signatures.", ECTS: 6 },
        ],
      }),
    ])
    await renderUniversity("university-of-tokyo")

    expect(screen.getByRole("heading", { level: 1, name: "University of Tokyo" })).toBeInTheDocument()
    expect(screen.getByText("Tokyo, Japon · Asie")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Ajouter à mes vœux" })).toHaveAttribute("href", "/etudiant/voeux?ajout=uni-tokyo")
    expect(screen.getByText("Le campus")).toBeInTheDocument()
    expect(screen.getByText("La ville")).toBeInTheDocument()
    expect(screen.getByRole("img", { name: "Ville" })).toBeInTheDocument()

    const costs = screen.getByRole("table", { name: /Coût de la vie mensuel estimé à Tokyo/ })
    expect(within(costs).getAllByRole("row")[1]).toHaveTextContent("Non renseigné")
    expect(within(costs).getAllByRole("row")[3]).toHaveTextContent(/Total par mois1\s050\s€/)

    const modules = screen.getByRole("region", { name: "Modules proposés Fictif" })
    expect(modules).toHaveTextContent("Modules ouverts aux étudiants en échange, 11 crédits ECTS au total")
    expect(within(modules).getByRole("link", { name: "glossaire" })).toHaveAttribute("href", "/aide#glossaire")
    expect(within(modules).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Cryptographie appliquée",
      "Réseaux informatiques",
    ])
    expect(within(modules).getByText("Code CYB401, 6 crédits ECTS")).toBeInTheDocument()
    expect(within(modules).getByText("Chiffrement et signatures.")).toBeInTheDocument()

    expect(screen.getByRole("link", { name: "Site officiel" })).toHaveAttribute("href", "https://www.u-tokyo.ac.jp/")
    expect(screen.getByText(/\(identité, coordonnées, consulté le 20 octobre 2026\)/)).toBeInTheDocument()

    const conditions = screen.getByRole("region", { name: "Conditions d’accès Fictif" })
    expect(conditions).toHaveTextContent("3,5 sur 4")
    expect(conditions).toHaveTextContent("IELTS 6,5")
    const pratique = screen.getByRole("region", { name: "Infos pratiques Fictif" })
    expect(pratique).toHaveTextContent("5 mois")
    expect(pratique).toHaveTextContent("Du 1 septembre 2027 au 31 janvier 2028")
    expect(pratique).toHaveTextContent(/1\s200\s€/)
    expect(screen.queryByRole("link", { name: /Modifier la fiche/ })).not.toBeInTheDocument()
  })

  it("signale des frais de scolarité non renseignés", async () => {
    mocked.mockResolvedValue([university({ fees: null })])
    await renderUniversity("university-of-tokyo")
    expect(screen.getByRole("region", { name: "Infos pratiques Fictif" })).toHaveTextContent("Frais de scolaritéNon renseigné")
  })

  it("sans photo, sans source, sans frais et sans total connu", async () => {
    mocked.mockResolvedValue([university({ photos: undefined, sources: null, fees: 0, totalMonthlyCost: null })])
    await renderUniversity("university-of-tokyo")
    expect(screen.queryByRole("heading", { name: "Photos" })).not.toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Sources" })).not.toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: /Modules proposés/ })).not.toBeInTheDocument()
    expect(screen.getByText("Aucun")).toBeInTheDocument()
    expect(within(screen.getByRole("table")).getAllByRole("row")[3]).toHaveTextContent("Non renseigné")
  })

  it("répond « introuvable » pour un slug inconnu", async () => {
    mocked.mockResolvedValue(UNIVERSITIES)
    await expect(UniversityPage(params("atlantis"))).rejects.toThrow(NOT_FOUND_ERROR)
  })

  it("prévient quand l'API ne répond pas", async () => {
    mocked.mockResolvedValue(null)
    await renderUniversity("university-of-tokyo")
    expect(screen.getByText(/momentanément indisponibles/)).toBeInTheDocument()
  })

  it("donne un titre et une description à la page", async () => {
    mocked.mockResolvedValue(UNIVERSITIES)
    await expect(generateMetadata(params("university-of-tokyo"))).resolves.toEqual({
      title: "University of Tokyo",
      description: expect.stringContaining("University of Tokyo, Tokyo (Japon)"),
    })
    await expect(generateMetadata(params("atlantis"))).resolves.toEqual({ title: "Destination introuvable" })
    mocked.mockResolvedValue(null)
    await expect(generateMetadata(params("university-of-tokyo"))).resolves.toEqual({ title: "Destination introuvable" })
  })
})

describe("page Sources", () => {
  it("regroupe les sources et crédits photo par continent", async () => {
    mocked.mockResolvedValue([
      ...UNIVERSITIES.filter((u) => u.continent !== "OCEANIA"),
      university({
        id: "uni-auckland",
        name: "University of Auckland",
        city: "Auckland",
        country: "New Zealand",
        continent: "OCEANIA",
        sources: undefined,
        photos: [
          { id: "a1", url: "https://commons.wikimedia.org/wiki/Special:FilePath/A.jpg", alt: "Campus", license: "Public domain", author: null, credit: null },
          { id: "a2", url: "https://images.example.org/b.jpg", alt: "Ville", license: null, author: "B", credit: "https://www.example.org/b" },
        ],
      }),
    ])
    await renderServer(<SourcesPage />)
    expect(screen.getByRole("heading", { level: 1, name: "Sources des données" })).toBeInTheDocument()
    expect(screen.getAllByRole("rowheader")).toHaveLength(7)
    expect(screen.getByRole("rowheader", { name: "Modules proposés" }).closest("tr")).toHaveTextContent("Fictif")

    const europe = screen.getByRole("region", { name: "Europe (1)" })
    expect(within(europe).getByText("Sources en cours de saisie.")).toBeInTheDocument()

    const asia = screen.getByRole("region", { name: "Asie (1)" })
    expect(within(asia).getByRole("link", { name: "Site officiel" })).toBeInTheDocument()
    expect(within(asia).getByText(/Photo du campus : Jane Doe/)).toBeInTheDocument()
    expect(within(asia).getByRole("link", { name: "CC BY-SA 4.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/4.0/deed.fr")

    const oceania = screen.getByRole("region", { name: "Océanie (1)" })
    expect(oceania).toHaveTextContent("Photo du campus : auteur inconnu, Public domain, via Wikimedia Commons")
    expect(oceania).toHaveTextContent("Photo de la ville : B, licence non précisée, via example.org")
    expect(within(oceania).getByRole("link", { name: "Wikimedia Commons" })).toHaveAttribute("href", "https://commons.wikimedia.org/wiki/Special:FilePath/A.jpg")
    expect(within(oceania).getByRole("link", { name: "example.org" })).toHaveAttribute("href", "https://www.example.org/b")
  })

  it("omet un continent sans université", async () => {
    mocked.mockResolvedValue([university()])
    await renderServer(<SourcesPage />)
    expect(screen.getByRole("region", { name: "Asie (1)" })).toBeInTheDocument()
    expect(screen.queryByRole("region", { name: /Europe/ })).not.toBeInTheDocument()
  })

  it("prévient quand l'API ne répond pas", async () => {
    mocked.mockResolvedValue(null)
    await renderServer(<SourcesPage />)
    expect(screen.getByText(/La liste des sources est momentanément indisponible/)).toBeInTheDocument()
  })
})
