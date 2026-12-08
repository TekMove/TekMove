import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { DestinationsExplorer } from "@/components/map/destinations-explorer"
import { destination } from "@/test/fixtures"

/* next/dynamic : chargement différé réel (React.lazy), avec l'écran d'attente fourni */
vi.mock("next/dynamic", async () => {
  const { lazy, Suspense, createElement } = await import("react")
  return {
    default: (loader: () => Promise<{ default: React.ComponentType }>, options: { loading: () => React.ReactNode }) => {
      const Lazy = lazy(loader)
      return (props: object) => createElement(Suspense, { fallback: options.loading() }, createElement(Lazy, props))
    },
  }
})

/* Carte simplifiée : une épingle-bouton par destination visible, comme le rendu Leaflet */
vi.mock("@/components/map/world-map", () => ({
  default: ({ destinations, visibleSlugs, selectedSlug, onSelect, active }: {
    destinations: { slug: string; name: string }[]
    visibleSlugs: string[]
    selectedSlug: string | null
    onSelect: (slug: string) => void
    active: boolean
  }) => (
    <div className="world-map" tabIndex={0} data-active={active} data-testid="carte">
      {destinations
        .filter((d) => visibleSlugs.includes(d.slug))
        .map((d) => (
          <button key={d.slug} type="button" className="map-pin" data-slug={d.slug} aria-pressed={d.slug === selectedSlug} onClick={() => onSelect(d.slug)}>
            {d.name}
          </button>
        ))}
    </div>
  ),
}))

const tokyo = destination()
const paris = destination({ slug: "sorbonne", name: "Sorbonne Université", city: "Paris", country: "France", continent: "Europe", language: "Français", monthlyCost: null })
const santiago = destination({ slug: "chile", name: "Universidad de Chile", city: "Santiago", country: "Chili", continent: "Amérique du Sud", language: "Espagnol" })
const DESTINATIONS = [tokyo, paris, santiago]

async function renderExplorer() {
  render(<DestinationsExplorer destinations={DESTINATIONS} />)
  await screen.findByTestId("carte")
}

describe("DestinationsExplorer", () => {
  it("affiche un écran d'attente pendant le chargement de la carte", () => {
    render(<DestinationsExplorer destinations={DESTINATIONS} />)
    expect(screen.getByText("Chargement de la carte…")).toBeInTheDocument()
  })

  it("annonce le nombre de destinations et invite à choisir une épingle", async () => {
    await renderExplorer()
    expect(screen.getByRole("status")).toHaveTextContent("3 destinations sur 3")
    expect(screen.getByRole("heading", { name: "Choisissez une destination" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Carte" })).toHaveAttribute("aria-pressed", "true")
  })

  it("garde les filtres dépliés sur grand écran, les replie sur petit écran", async () => {
    await renderExplorer()
    expect(document.querySelector("details")).toHaveAttribute("open")
    document.body.innerHTML = ""

    vi.mocked(window.matchMedia).mockReturnValue({ matches: true } as MediaQueryList)
    render(<DestinationsExplorer destinations={DESTINATIONS} />)
    expect(document.querySelector("details")).not.toHaveAttribute("open")
  })

  it("ouvre la fiche d'une épingle, y place le focus, puis la ferme en rendant le focus à l'épingle", async () => {
    await renderExplorer()
    await userEvent.click(screen.getByRole("button", { name: "Sorbonne Université" }))
    const title = await screen.findByRole("heading", { level: 2, name: "Sorbonne Université" })
    await waitFor(() => expect(title).toHaveFocus())

    const card = screen.getByRole("article")
    expect(card).toHaveTextContent("Paris, France · Europe")
    expect(card).toHaveTextContent("Non renseigné")
    expect(within(card).getAllByText("Fictif")).toHaveLength(2)
    expect(within(card).getByRole("link", { name: "Voir la fiche complète" })).toHaveAttribute("href", "/destinations/sorbonne")

    await userEvent.click(within(card).getByRole("button", { name: "Fermer" }))
    expect(screen.queryByRole("article")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Sorbonne Université" })).toHaveFocus()
  })

  it("ferme la fiche avec Échap, et ignore les autres touches", async () => {
    await renderExplorer()
    await userEvent.click(screen.getByRole("button", { name: "University of Tokyo" }))
    const card = await screen.findByRole("article")
    expect(card).toHaveTextContent(/1\s050\s€ par mois \(estimation\)/)
    await userEvent.keyboard("a")
    expect(screen.getByRole("article")).toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    expect(screen.queryByRole("article")).not.toBeInTheDocument()
  })

  it("rend le focus à la carte si l'épingle n'est plus affichée", async () => {
    await renderExplorer()
    await userEvent.click(screen.getByRole("button", { name: "Universidad de Chile" }))
    await screen.findByRole("article")
    document.querySelector(".map-pin[data-slug='chile']")!.remove()
    await userEvent.keyboard("{Escape}")
    expect(screen.getByTestId("carte")).toHaveFocus()
  })

  it("ferme d'elle-même une fiche écartée par les filtres", async () => {
    await renderExplorer()
    await userEvent.click(screen.getByRole("button", { name: "University of Tokyo" }))
    await screen.findByRole("article")
    await userEvent.selectOptions(screen.getByLabelText("Continent"), "Europe")
    expect(screen.queryByRole("article")).not.toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent("1 destination sur 3")
  })

  it("annonce l'absence de résultat", async () => {
    await renderExplorer()
    await userEvent.type(screen.getByLabelText("Rechercher"), "zzz")
    expect(screen.getByRole("status")).toHaveTextContent("Aucune destination ne correspond à ces filtres.")
  })

  it("passe en vue liste (triée par nom, mêmes filtres) puis revient sur la carte depuis une ligne", async () => {
    await renderExplorer()
    await userEvent.click(screen.getByRole("button", { name: "Liste" }))
    expect(screen.getByRole("button", { name: "Liste" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByTestId("carte")).toHaveAttribute("data-active", "false")
    expect(screen.queryByRole("heading", { name: "Choisissez une destination" })).not.toBeInTheDocument()

    const rows = within(screen.getByRole("table")).getAllByRole("rowheader")
    expect(rows.map((r) => r.textContent)).toEqual(["Sorbonne Université", "Universidad de Chile", "University of Tokyo"])

    await userEvent.click(screen.getByRole("button", { name: /Voir sur la carte ?: Universidad de Chile/ }))
    expect(screen.getByRole("button", { name: "Carte" })).toHaveAttribute("aria-pressed", "true")
    expect(await screen.findByRole("heading", { level: 2, name: "Universidad de Chile" })).toBeInTheDocument()
  })
})
