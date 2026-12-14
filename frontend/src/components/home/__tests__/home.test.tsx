import { render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { SessionProvider } from "@/components/auth/session-provider"
import { AppAndFaq } from "@/components/home/app-and-faq"
import { FeaturedDestinations } from "@/components/home/featured-destinations"
import { Hero } from "@/components/home/hero"
import { HowItWorks } from "@/components/home/how-it-works"
import { WorldDots } from "@/components/home/world-dots"
import { getUniversities } from "@/lib/api"
import { university, UNIVERSITIES } from "@/test/fixtures"
import { renderServer } from "@/test/render"

vi.mock("@/lib/api", () => ({ getUniversities: vi.fn() }))
const mockedGetUniversities = vi.mocked(getUniversities)

beforeEach(() => {
  mockedGetUniversities.mockReset()
})

describe("Hero", () => {
  it("présente la campagne et place un point par université sur l'illustration", async () => {
    mockedGetUniversities.mockResolvedValue(UNIVERSITIES)
    const { container } = await renderServer(
      <SessionProvider>
        <Hero />
      </SessionProvider>,
    )
    // Nombres calculés : l'administration peut ajouter ou supprimer des universités
    const continents = new Set(UNIVERSITIES.map((u) => u.continent)).size
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      `Un semestre ailleurs. ${UNIVERSITIES.length} universités, ${continents} continents.`,
    )
    expect(screen.getByRole("link", { name: "Explorer les destinations" })).toHaveAttribute("href", "/destinations")
    expect(screen.getByRole("link", { name: "Se connecter" })).toBeInTheDocument()
    expect(container.querySelectorAll("[aria-hidden='true'] span")).toHaveLength(UNIVERSITIES.length)
  })

  it("affiche l'illustration sans points si l'API ne répond pas", async () => {
    mockedGetUniversities.mockResolvedValue(null)
    const { container } = await renderServer(
      <SessionProvider>
        <Hero />
      </SessionProvider>,
    )
    expect(container.querySelectorAll("[aria-hidden='true'] span")).toHaveLength(0)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Un semestre ailleurs\.$/)
  })

  it("accorde le titre au singulier", async () => {
    mockedGetUniversities.mockResolvedValue([university()])
    await renderServer(
      <SessionProvider>
        <Hero />
      </SessionProvider>,
    )
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Un semestre ailleurs. 1 université, 1 continent.")
  })
})

describe("WorldDots", () => {
  it("projette les coordonnées en pourcentages", () => {
    const { container } = render(<WorldDots points={[{ slug: "a", lat: 84, lon: -180 }, { slug: "b", lat: 13, lon: 0 }]} />)
    const [first, second] = container.querySelectorAll("span")
    expect(first).toHaveStyle({ left: "0%", top: "0%" })
    expect(second).toHaveStyle({ left: "50%", top: "50%" })
    expect(container.firstChild).toHaveAttribute("aria-hidden", "true")
  })
})

describe("FeaturedDestinations", () => {

  it("se rabat sur les quatre premières si une destination choisie manque", async () => {
    mockedGetUniversities.mockResolvedValue(UNIVERSITIES)
    await renderServer(<FeaturedDestinations />)
    const names = within(screen.getByRole("list")).getAllByRole("heading").map((h) => h.textContent)
    expect(names).toEqual(UNIVERSITIES.slice(0, 4).map((u) => u.name))
  })

  it("affiche les quatre destinations prévues quand elles existent", async () => {
    const featured = ["University of Melbourne", "University of Cape Town", "Universidad de Chile", "Dankook University"]
    mockedGetUniversities.mockResolvedValue([university({ name: "Autre" }), ...featured.map((name, i) => university({ id: `f${i}`, name }))])
    await renderServer(<FeaturedDestinations />)
    const headings = within(screen.getByRole("list")).getAllByRole("heading")
    expect(headings.map((h) => h.textContent)).toEqual(featured)
    expect(within(headings[0]).getByRole("link")).toHaveAttribute("href", "/destinations/university-of-melbourne")
  })

  it.each([[null], [[]]])("prévient quand les destinations sont indisponibles (%j)", async (value) => {
    mockedGetUniversities.mockResolvedValue(value)
    await renderServer(<FeaturedDestinations />)
    expect(screen.getByText(/momentanément indisponibles/)).toBeInTheDocument()
  })
})

describe("sections statiques de l'accueil", () => {
  it("décrit les quatre étapes", () => {
    render(<HowItWorks />)
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(4)
  })

  it("présente l'application et les trois premières questions de la FAQ", () => {
    render(<AppAndFaq />)
    expect(screen.getByRole("heading", { name: "L’application iOS" })).toBeInTheDocument()
    expect(document.querySelectorAll("details")).toHaveLength(3)
    expect(screen.getByRole("link", { name: "Toute l’aide et le glossaire" })).toHaveAttribute("href", "/aide")
  })
})
