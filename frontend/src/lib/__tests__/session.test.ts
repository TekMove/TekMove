import { describe, expect, it } from "vitest"

import { afterLogin } from "@/components/auth/session-provider"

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
  })
})
