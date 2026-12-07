import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"

import { DestinationCard } from "@/components/destinations/destination-card"
import { DestinationFiltersForm } from "@/components/destinations/destination-filters"
import { DestinationList } from "@/components/destinations/destination-list"
import { DestinationPhoto } from "@/components/destinations/destination-photo"
import { FictionBadge } from "@/components/destinations/fiction-badge"
import { EMPTY_FILTERS, type DestinationFilters } from "@/lib/filters"
import type { Photo } from "@/lib/types"
import { destination } from "@/test/fixtures"

const photo: Photo = {
  src: "https://x/campus.jpg?width=960",
  alt: "Campus de Hongo",
  author: "Jane Doe",
  license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.fr",
  sourceUrl: "https://commons.wikimedia.org/wiki/File:Campus.jpg",
  sourceName: "Wikimedia Commons",
}

const tokyo = destination()
const paris = destination({ slug: "sorbonne", name: "Sorbonne Université", city: "Paris", country: "France", continent: "Europe", language: "Français", monthlyCost: null, englishLevel: "Non exigé" })
const lyon = destination({ slug: "lyon", name: "Université de Lyon", city: "Lyon", country: "France", continent: "Europe", language: "Français" })
const osaka = destination({ slug: "osaka", name: "Osaka University", city: "Osaka", country: "Japon", continent: "Asie" })

describe("DestinationPhoto", () => {
  it("affiche la photo avec son texte alternatif et ses crédits complets", () => {
    render(<DestinationPhoto photo={photo} placeholderLabel="Tokyo" />)
    expect(screen.getByRole("img", { name: "Campus de Hongo" })).toBeInTheDocument()
    const caption = screen.getByRole("figure")
    expect(caption).toHaveTextContent("Photo : Jane Doe, CC BY-SA 4.0, via Wikimedia Commons")
    expect(within(caption).getByRole("link", { name: "CC BY-SA 4.0" })).toHaveAttribute("href", photo.licenseUrl)
    expect(within(caption).getByRole("link", { name: "Wikimedia Commons" })).toHaveAttribute("href", photo.sourceUrl)
  })

  it("n'invente pas de lien pour une licence sans texte (domaine public)", () => {
    render(<DestinationPhoto photo={{ ...photo, license: "Public domain", licenseUrl: undefined }} placeholderLabel="Tokyo" />)
    expect(screen.queryByRole("link", { name: "Public domain" })).not.toBeInTheDocument()
    expect(screen.getByRole("figure")).toHaveTextContent("Public domain")
  })

  it("affiche un encart décoratif en l'absence de photo", () => {
    const { container } = render(<DestinationPhoto placeholderLabel="Tokyo" />)
    expect(container.firstChild).toHaveAttribute("aria-hidden", "true")
    expect(container).toHaveTextContent("Photo à venir : Tokyo")
  })
})

describe("DestinationCard", () => {
  it("n'a qu'un lien, vers la fiche", () => {
    render(<DestinationCard destination={{ ...tokyo, photo: undefined }} />)
    const links = screen.getAllByRole("link")
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAttribute("href", "/destinations/university-of-tokyo")
    expect(screen.getByRole("article")).toHaveTextContent("Tokyo, Japon")
  })
})

describe("FictionBadge", () => {
  it("porte le sens par le texte", () => {
    render(<FictionBadge />)
    expect(screen.getByText("Fictif")).toBeInTheDocument()
  })
})

describe("DestinationList", () => {
  it("ne rend rien sans destination", () => {
    const { container } = render(<DestinationList destinations={[]} onShowOnMap={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it("présente un tableau avec en-têtes, et un bouton pour voir chaque destination sur la carte", async () => {
    const onShowOnMap = vi.fn()
    render(<DestinationList destinations={[tokyo, paris]} onShowOnMap={onShowOnMap} />)
    const table = screen.getByRole("table", { name: /Destinations correspondant aux filtres/ })
    expect(within(table).getAllByRole("columnheader")).toHaveLength(7)
    const rows = within(table).getAllByRole("row").slice(1)
    expect(rows[0]).toHaveTextContent(/1\s050\s€\s\/ mois/)
    expect(rows[1]).toHaveTextContent("Non renseigné")
    expect(within(rows[0]).getByRole("rowheader")).toHaveTextContent("University of Tokyo")
    await userEvent.click(within(rows[1]).getByRole("button", { name: /Voir sur la carte/ }))
    expect(onShowOnMap).toHaveBeenCalledWith("sorbonne")
  })
})

function FiltersHarness({ onChange }: { onChange: (f: DestinationFilters) => void }) {
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  return (
    <DestinationFiltersForm
      destinations={[tokyo, paris, lyon, osaka]}
      filters={filters}
      onChange={(next) => {
        onChange(next)
        setFilters(next)
      }}
    />
  )
}

describe("DestinationFiltersForm", () => {
  it("chaque champ a un libellé visible et les listes sont triées", () => {
    render(<FiltersHarness onChange={vi.fn()} />)
    expect(screen.getByRole("search", { name: "Filtrer les destinations" })).toBeInTheDocument()
    const continent = screen.getByLabelText("Continent")
    expect(within(continent).getAllByRole("option").map((o) => o.textContent)).toEqual(["Tous les continents", "Asie", "Europe"])
    expect(screen.getByLabelText("Niveau d’anglais requis")).toHaveAccessibleDescription(/seules les destinations accessibles/)
    expect(within(screen.getByLabelText("Coût de la vie mensuel")).getAllByRole("option")).toHaveLength(7)
    expect(screen.queryByRole("button", { name: /Réinitialiser/ })).not.toBeInTheDocument()
  })

  it("applique chaque filtre immédiatement, et réinitialise le pays quand le continent change", async () => {
    const onChange = vi.fn()
    render(<FiltersHarness onChange={onChange} />)
    await userEvent.type(screen.getByLabelText("Rechercher"), "a")
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_FILTERS, search: "a" })

    await userEvent.selectOptions(screen.getByLabelText("Pays"), "France")
    await userEvent.selectOptions(screen.getByLabelText("Continent"), "Asie")
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ continent: "Asie", country: "" }))
    // Les pays proposés suivent le continent choisi
    expect(within(screen.getByLabelText("Pays")).getAllByRole("option").map((o) => o.textContent)).toEqual(["Tous les pays", "Japon"])

    await userEvent.selectOptions(screen.getByLabelText("Langue d’enseignement"), "Anglais")
    await userEvent.selectOptions(screen.getByLabelText("Niveau d’anglais requis"), "3")
    await userEvent.selectOptions(screen.getByLabelText("Coût de la vie mensuel"), "1200")
    expect(onChange).toHaveBeenLastCalledWith({ search: "a", continent: "Asie", country: "", language: "Anglais", maxEnglishTier: 3, maxMonthlyCost: 1200 })

    await userEvent.click(screen.getByRole("button", { name: "Réinitialiser les filtres (5)" }))
    expect(onChange).toHaveBeenLastCalledWith(EMPTY_FILTERS)
  })

  it("n'envoie pas le formulaire avec Entrée", async () => {
    render(<FiltersHarness onChange={vi.fn()} />)
    await userEvent.type(screen.getByLabelText("Rechercher"), "tokyo{Enter}")
    expect(screen.getByLabelText("Rechercher")).toHaveValue("tokyo")
  })
})
