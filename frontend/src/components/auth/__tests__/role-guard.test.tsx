import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { RoleGuard } from "@/components/auth/role-guard"
import { useSession } from "@/components/auth/session-provider"
import { httpError, mockApi, noContent } from "@/test/api"
import { admin, student } from "@/test/fixtures"
import { router, setLocation } from "@/test/navigation"
import { renderWithSession } from "@/test/render"

function LogoutButton() {
  const { logout } = useSession()
  return <button type="button" onClick={() => void logout()}>Quitter</button>
}

describe("RoleGuard", () => {
  it("affiche un statut pendant la vérification de la session", () => {
    mockApi({ "GET /auth/me": student() })
    renderWithSession(<RoleGuard role="STUDENT">contenu</RoleGuard>)
    expect(screen.getByRole("status")).toHaveTextContent("Vérification de votre session…")
  })

  it("affiche le contenu pour le bon rôle", async () => {
    mockApi({ "GET /auth/me": student() })
    renderWithSession(<RoleGuard role="STUDENT">contenu protégé</RoleGuard>)
    expect(await screen.findByText("contenu protégé")).toBeInTheDocument()
  })

  it("renvoie un visiteur vers la connexion, avec la page de retour", async () => {
    setLocation("/etudiant/voeux")
    mockApi({ "GET /auth/me": httpError(401) })
    renderWithSession(<RoleGuard role="STUDENT">contenu</RoleGuard>)
    expect(await screen.findByText("Redirection vers la page de connexion…")).toBeInTheDocument()
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login?suite=%2Fetudiant%2Fvoeux"))
  })

  it("après une déconnexion volontaire, ne mémorise pas de page de retour", async () => {
    mockApi({ "GET /auth/me": student(), "POST /auth/logout": noContent() })
    renderWithSession(
      <>
        <LogoutButton />
        <RoleGuard role="STUDENT">contenu</RoleGuard>
      </>,
    )
    await screen.findByText("contenu")
    await userEvent.click(screen.getByRole("button", { name: "Quitter" }))
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"))
  })

  it.each([
    ["ADMIN" as const, student(), "à l’administration", "/etudiant"],
    ["STUDENT" as const, admin(), "aux étudiants", "/admin"],
  ])("refuse l'espace %s à un autre rôle", async (role, user, text, home) => {
    mockApi({ "GET /auth/me": user })
    renderWithSession(<RoleGuard role={role}>contenu</RoleGuard>)
    expect(await screen.findByRole("heading", { name: "Accès réservé" })).toBeInTheDocument()
    expect(screen.getByText(new RegExp(text))).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Aller à mon espace" })).toHaveAttribute("href", home)
    expect(screen.queryByText("contenu")).not.toBeInTheDocument()
  })
})
