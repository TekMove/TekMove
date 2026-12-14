import { screen, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { AdminEditLink } from "@/components/destinations/admin-edit-link"
import { httpError, mockApi } from "@/test/api"
import { admin, student } from "@/test/fixtures"
import { renderWithSession } from "@/test/render"

describe("AdminEditLink", () => {
  it("mène l'administration à la modification de la fiche", async () => {
    mockApi({ "GET /auth/me": admin() })
    renderWithSession(<AdminEditLink id="uni-tokyo" name="University of Tokyo" />)
    expect(await screen.findByRole("link", { name: /^Modifier la fiche ?de University of Tokyo$/ })).toHaveAttribute(
      "href",
      "/admin/universites/uni-tokyo",
    )
  })

  it.each([
    ["un étudiant", student()],
    ["un visiteur", httpError(401)],
  ])("reste caché pour %s", async (_, reply) => {
    const api = mockApi({ "GET /auth/me": reply })
    renderWithSession(<AdminEditLink id="uni-tokyo" name="University of Tokyo" />)
    await waitFor(() => expect(api.fetch).toHaveBeenCalled())
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })
})
