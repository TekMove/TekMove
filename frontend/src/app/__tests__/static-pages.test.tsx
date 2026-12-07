import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import AccessibilityPage, { metadata as accessibilityMetadata } from "@/app/accessibilite/page"
import HelpPage from "@/app/aide/page"
import DestinationLoading from "@/app/destinations/[slug]/loading"
import DestinationsLoading from "@/app/destinations/loading"
import LoginPage, { metadata as loginMetadata } from "@/app/login/page"
import NotFound from "@/app/not-found"
import SourcesLoading from "@/app/sources/loading"
import { FAQ, GLOSSARY } from "@/lib/help"
import { httpError, mockApi } from "@/test/api"
import { renderWithSession } from "@/test/render"

describe("pages statiques", () => {
  it("aide : guides, FAQ complète et glossaire, avec un sommaire", () => {
    render(<HelpPage />)
    expect(screen.getByRole("heading", { level: 1, name: "Aide et glossaire" })).toBeInTheDocument()
    const sommaire = screen.getByRole("navigation", { name: "Sommaire" })
    within(sommaire).getAllByRole("link").forEach((link) => {
      expect(document.querySelector(link.getAttribute("href")!)).not.toBeNull()
    })
    expect(document.querySelectorAll("#faq details")).toHaveLength(FAQ.length)
    expect(screen.getAllByRole("term")).toHaveLength(GLOSSARY.length)
  })

  it("déclaration d'accessibilité : niveau visé, limites et contact", () => {
    render(<AccessibilityPage />)
    expect(screen.getByRole("heading", { level: 1, name: "Déclaration d’accessibilité" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Limites connues" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Signaler un problème" })).toBeInTheDocument()
    expect(accessibilityMetadata.title).toBeTruthy()
  })

  it("page introuvable : propose de revenir à l'accueil", () => {
    render(<NotFound />)
    expect(screen.getByRole("heading", { level: 1, name: "Page introuvable" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Retourner à l’accueil" })).toHaveAttribute("href", "/")
  })

  it("connexion : formulaire et mention des comptes fictifs", async () => {
    mockApi({ "GET /auth/me": httpError(401) })
    renderWithSession(<LoginPage />)
    expect(screen.getByRole("heading", { level: 1, name: "Connexion" })).toBeInTheDocument()
    expect(screen.getByText(/les comptes étudiants sont fictifs/)).toBeInTheDocument()
    expect(await screen.findByLabelText("Adresse e-mail")).toBeInTheDocument()
    expect(loginMetadata.title).toBe("Connexion")
  })

  it.each([
    ["destinations", DestinationsLoading],
    ["fiche", DestinationLoading],
    ["sources", SourcesLoading],
  ])("écran de chargement (%s)", (_, Loading) => {
    render(<Loading />)
    expect(screen.getByRole("status")).toHaveTextContent("Chargement des destinations…")
  })
})
