import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { AccountLink } from "@/components/auth/account-link"
import { httpError, mockApi } from "@/test/api"
import { admin } from "@/test/fixtures"
import { renderWithSession } from "@/test/render"

describe("AccountLink", () => {
  it("propose de se connecter aux visiteurs", async () => {
    mockApi({ "GET /auth/me": httpError(401) })
    renderWithSession(<AccountLink />)
    expect(await screen.findByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/login")
  })

  it("mène à l'espace de l'utilisateur connecté", async () => {
    mockApi({ "GET /auth/me": admin() })
    renderWithSession(<AccountLink size="lg" />)
    expect(await screen.findByRole("link", { name: "Mon espace" })).toHaveAttribute("href", "/admin")
  })
})
