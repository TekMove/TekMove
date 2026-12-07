import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { afterLogin, homeForRole, SessionProvider, useSession } from "@/components/auth/session-provider"
import { httpError, mockApi, noContent } from "@/test/api"
import { admin, student } from "@/test/fixtures"

function Probe() {
  const { user, signedOut, login, logout, refresh } = useSession()
  return (
    <div>
      <p>{user === undefined ? "chargement" : user === null ? "anonyme" : user.name}</p>
      <p>{signedOut ? "déconnecté volontairement" : "session normale"}</p>
      <button type="button" onClick={() => void login("admin@eccsys.com", "secret")}>login</button>
      <button type="button" onClick={() => void logout()}>logout</button>
      <button type="button" onClick={() => void refresh()}>refresh</button>
    </div>
  )
}

describe("SessionProvider", () => {
  it("lit la session au chargement", async () => {
    mockApi({ "GET /auth/me": student() })
    render(<SessionProvider><Probe /></SessionProvider>)
    expect(screen.getByText("chargement")).toBeInTheDocument()
    expect(await screen.findByText("Alex Martin")).toBeInTheDocument()
  })

  it("considère l'utilisateur anonyme après une 401, sans bruit dans la console", async () => {
    const log = vi.spyOn(console, "error")
    mockApi({ "GET /auth/me": httpError(401) })
    render(<SessionProvider><Probe /></SessionProvider>)
    expect(await screen.findByText("anonyme")).toBeInTheDocument()
    expect(log).not.toHaveBeenCalled()
  })

  it("journalise une erreur inattendue", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    mockApi({ "GET /auth/me": httpError(500) })
    render(<SessionProvider><Probe /></SessionProvider>)
    expect(await screen.findByText("anonyme")).toBeInTheDocument()
    expect(log).toHaveBeenCalledWith("[session]", expect.anything())
  })

  it("connecte, déconnecte (même si l'API échoue) et relit la session", async () => {
    const api = mockApi({
      "GET /auth/me": httpError(401),
      "POST /auth/login": admin(),
      "POST /auth/logout": httpError(500),
    })
    vi.spyOn(console, "error").mockImplementation(() => {})
    render(<SessionProvider><Probe /></SessionProvider>)
    await screen.findByText("anonyme")

    await userEvent.click(screen.getByRole("button", { name: "login" }))
    expect(await screen.findByText("Camille Admin")).toBeInTheDocument()
    expect(api.calls("POST /auth/login")).toEqual([{ email: "admin@eccsys.com", password: "secret" }])

    await userEvent.click(screen.getByRole("button", { name: "logout" }))
    expect(await screen.findByText("anonyme")).toBeInTheDocument()
    expect(screen.getByText("déconnecté volontairement")).toBeInTheDocument()

    api.set("GET /auth/me", student())
    api.set("POST /auth/logout", noContent())
    await userEvent.click(screen.getByRole("button", { name: "refresh" }))
    expect(await screen.findByText("Alex Martin")).toBeInTheDocument()
  })

  it("refuse useSession hors du fournisseur", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    expect(() => render(<Probe />)).toThrow(/SessionProvider/)
  })
})

describe("homeForRole", () => {
  it("renvoie l'accueil de chaque espace", () => {
    expect(homeForRole("ADMIN")).toBe("/admin")
    expect(homeForRole("STUDENT")).toBe("/etudiant")
  })
})

describe("afterLogin", () => {
  it("renvoie vers la page demandée avant la connexion", () => {
    expect(afterLogin("STUDENT", "/etudiant/voeux?ajout=1")).toBe("/etudiant/voeux?ajout=1")
  })

  it("ignore une page de l'autre espace et renvoie vers l'espace du rôle", () => {
    expect(afterLogin("ADMIN", "/etudiant")).toBe("/admin")
    expect(afterLogin("STUDENT", "/admin/regles")).toBe("/etudiant")
  })

  it("refuse les redirections vers un autre site", () => {
    expect(afterLogin("STUDENT", "//exemple.com")).toBe("/etudiant")
    expect(afterLogin("STUDENT", "https://exemple.com")).toBe("/etudiant")
    expect(afterLogin("ADMIN", null)).toBe("/admin")
  })
})
