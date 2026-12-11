import { screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import AdminCriteriaPage from "@/app/admin/criteres/page"
import AdminStudentsPage from "@/app/admin/etudiants/page"
import AdminLayout from "@/app/admin/layout"
import AdminPage from "@/app/admin/page"
import EditRulePage from "@/app/admin/regles/[id]/page"
import NewRulePage from "@/app/admin/regles/nouvelle/page"
import AdminRulesPage from "@/app/admin/regles/page"
import RunPage from "@/app/admin/simulations/[id]/page"
import ComparisonPage from "@/app/admin/simulations/comparaison/page"
import AdminRunsPage from "@/app/admin/simulations/page"
import EditUniversityPage from "@/app/admin/universites/[id]/page"
import NewUniversityPage from "@/app/admin/universites/nouvelle/page"
import AdminUniversitiesPage from "@/app/admin/universites/page"
import StudentLayout from "@/app/etudiant/layout"
import StudentPage from "@/app/etudiant/page"
import ResultPage from "@/app/etudiant/resultat/page"
import WishesPage from "@/app/etudiant/voeux/page"
import RootLayout, { metadata } from "@/app/layout"
import { mockApi } from "@/test/api"
import { admin, student } from "@/test/fixtures"
import { setLocation } from "@/test/navigation"
import { renderServer, renderWithSession } from "@/test/render"

vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "__variable_inter" }),
  Montserrat: () => ({ variable: "__variable_montserrat" }),
}))

/*
 * Les pages des espaces ne font qu'assembler un composant client (testé à part) : on vérifie
 * ici qu'elles rendent le bon composant. Rendu serveur : les données ne sont pas chargées.
 */
describe("pages de l'administration", () => {
  it.each([
    ["tableau de bord", AdminPage, "Tableau de bord"],
    ["critères", AdminCriteriaPage, "Critères"],
    ["étudiants", AdminStudentsPage, "Étudiants"],
    ["règles", AdminRulesPage, "Règles d’affectation"],
    ["simulations", AdminRunsPage, "Simulations"],
    ["nouvelle configuration", NewRulePage, "Nouvelle configuration"],
    ["comparaison", ComparisonPage, "Comparaison « et si »"],
    ["universités", AdminUniversitiesPage, "Universités"],
    ["ajout d'une université", NewUniversityPage, "Ajouter une université"],
  ])("%s", async (_, Page, title) => {
    await renderServer(<Page />)
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument()
  })

  it("modification d'une configuration : lit l'identifiant de l'URL", async () => {
    await renderServer(<EditRulePage params={Promise.resolve({ id: "r1" })} searchParams={Promise.resolve({})} />)
    expect(screen.getByRole("heading", { level: 1, name: "Modifier la configuration" })).toBeInTheDocument()
  })

  it("modification d'une université : lit l'identifiant de l'URL", async () => {
    await renderServer(<EditUniversityPage params={Promise.resolve({ id: "uni-tokyo" })} searchParams={Promise.resolve({})} />)
    expect(screen.getByRole("heading", { level: 1, name: "Modifier une université" })).toBeInTheDocument()
    expect(screen.getByText("Chargement de l’université…")).toBeInTheDocument()
  })

  it("détail d'une simulation : lit l'identifiant de l'URL", async () => {
    await renderServer(<RunPage params={Promise.resolve({ id: "run-1" })} searchParams={Promise.resolve({})} />)
    expect(screen.getByRole("link", { name: "Simulations" })).toBeInTheDocument()
    expect(screen.getByText("Chargement de la simulation…")).toBeInTheDocument()
  })
})

describe("pages de l'espace étudiant", () => {
  it.each([
    ["profil", StudentPage, "Mon profil"],
    ["vœux", WishesPage, "Mes vœux"],
    ["résultat", ResultPage, "Mon résultat"],
  ])("%s", async (_, Page, title) => {
    await renderServer(<Page />)
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument()
  })
})

describe("gabarits des espaces", () => {
  it("l'espace administration est gardé et a sa sous-navigation", async () => {
    setLocation("/admin")
    mockApi({ "GET /auth/me": admin() })
    renderWithSession(<AdminLayout params={Promise.resolve({})}><p>contenu admin</p></AdminLayout>)
    expect(await screen.findByText("contenu admin")).toBeInTheDocument()
    const nav = screen.getByRole("navigation", { name: "Espace administration" })
    expect(within(nav).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Tableau de bord",
      "Universités",
      "Règles",
      "Critères",
      "Simulations",
      "Étudiants",
    ])
  })

  it("l'espace étudiant est gardé et a sa sous-navigation", async () => {
    setLocation("/etudiant/voeux")
    mockApi({ "GET /auth/me": student() })
    renderWithSession(<StudentLayout params={Promise.resolve({})}><p>contenu étudiant</p></StudentLayout>)
    expect(await screen.findByText("contenu étudiant")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Mes vœux" })).toHaveAttribute("aria-current", "page")
  })
})

describe("gabarit racine", () => {
  it("déclare la langue, le lien d'évitement, l'en-tête, le contenu principal et le pied de page", async () => {
    const { html } = await renderServer(
      <RootLayout params={Promise.resolve({})}>
        <p>page</p>
      </RootLayout>,
    )
    expect(html).toMatch(/<html lang="fr" class="[^"]*__variable_inter __variable_montserrat/)
    expect(screen.getByRole("link", { name: "Aller au contenu principal" })).toBeInTheDocument()
    expect(screen.getByRole("banner")).toBeInTheDocument()
    expect(screen.getByRole("main")).toHaveTextContent("page")
    expect(screen.getByRole("main")).toHaveAttribute("id", "contenu")
    expect(screen.getByRole("contentinfo")).toBeInTheDocument()
    expect(metadata.title).toMatchObject({ template: "%s | ECCSYS" })
  })
})
