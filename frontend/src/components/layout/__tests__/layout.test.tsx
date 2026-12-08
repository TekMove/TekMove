import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { PageLoading } from "@/components/layout/page-loading"
import { PedagogicalBanner } from "@/components/layout/pedagogical-banner"
import { SiteFooter } from "@/components/layout/site-footer"
import { SiteHeader } from "@/components/layout/site-header"
import { SkipLink } from "@/components/layout/skip-link"
import { SpaceNav } from "@/components/layout/space-nav"
import { httpError, mockApi, noContent } from "@/test/api"
import { admin } from "@/test/fixtures"
import { router, setLocation } from "@/test/navigation"
import { renderWithSession } from "@/test/render"

const LINKS = [
  { href: "/admin", label: "Tableau de bord" },
  { href: "/admin/regles", label: "Règles" },
  { href: "/admin/simulations", label: "Simulations" },
]

describe("éléments communs", () => {
  it("le lien d'évitement mène au contenu principal", () => {
    render(<SkipLink />)
    expect(screen.getByRole("link", { name: "Aller au contenu principal" })).toHaveAttribute("href", "#contenu")
  })

  it("la mention « partenariats fictifs » est affichée", () => {
    render(<PedagogicalBanner />)
    expect(screen.getByText(/Projet pédagogique : partenariats fictifs/)).toBeInTheDocument()
  })

  it("l'écran de chargement est annoncé", () => {
    render(<PageLoading label="Chargement des destinations…" />)
    expect(screen.getByRole("status")).toHaveTextContent("Chargement des destinations…")
  })

  it("le pied de page regroupe les liens d'information", () => {
    render(<SiteFooter />)
    const nav = screen.getByRole("navigation", { name: "Informations et aide" })
    expect(within(nav).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      "/accessibilite",
      "/sources",
      "/sources#par-universite",
      "/aide",
    ])
  })

  it("l'en-tête contient le logo, la navigation principale et la connexion", async () => {
    mockApi({ "GET /auth/me": httpError(401) })
    renderWithSession(<SiteHeader />)
    expect(screen.getByRole("link", { name: "ECCSYS, accueil" })).toHaveAttribute("href", "/")
    expect(within(screen.getByRole("navigation", { name: "Navigation principale" })).getAllByRole("link")).toHaveLength(4)
    expect(await screen.findByRole("link", { name: "Se connecter" })).toBeInTheDocument()
  })
})

describe("SpaceNav", () => {
  it("marque la page courante, et la rubrique parente d'une sous-page", async () => {
    setLocation("/admin/regles/r1")
    mockApi({ "GET /auth/me": admin() })
    renderWithSession(<SpaceNav label="Espace administration" links={LINKS} />)
    const nav = screen.getByRole("navigation", { name: "Espace administration" })
    expect(within(nav).getByRole("link", { name: "Règles" })).toHaveAttribute("aria-current", "true")
    expect(within(nav).getByRole("link", { name: "Tableau de bord" })).not.toHaveAttribute("aria-current")
    expect(await screen.findByText("admin@eccsys.com")).toBeInTheDocument()
  })

  it("le premier lien n'est actif que sur sa propre page", () => {
    setLocation("/admin")
    mockApi({ "GET /auth/me": admin() })
    renderWithSession(<SpaceNav label="Espace administration" links={LINKS} />)
    expect(screen.getByRole("link", { name: "Tableau de bord" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: "Règles" })).not.toHaveAttribute("aria-current")
  })

  it("déconnecte puis renvoie vers la page de connexion", async () => {
    setLocation("/admin")
    const api = mockApi({ "GET /auth/me": admin(), "POST /auth/logout": noContent() })
    renderWithSession(<SpaceNav label="Espace administration" links={LINKS} />)
    await userEvent.click(screen.getByRole("button", { name: "Se déconnecter" }))
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/login"))
    expect(api.calls("POST /auth/logout")).toHaveLength(1)
  })
})
