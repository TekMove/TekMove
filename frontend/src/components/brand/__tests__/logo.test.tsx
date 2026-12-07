import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { Logo } from "@/components/brand/logo"

describe("Logo", () => {
  it("rend le logo complet sur fond clair par défaut, avec un texte alternatif", () => {
    render(<Logo className="h-12" />)
    const logo = screen.getByRole("img", { name: "ECCSYS, accueil" })
    expect(logo.getAttribute("src")).toContain("eccsys-logo-light.png")
    expect(logo).toHaveClass("h-12")
  })

  it("choisit la variante compacte sur fond marine, et peut être décoratif", () => {
    const { container } = render(<Logo variant="compact" tone="marine" alt="" />)
    const img = container.querySelector("img")!
    expect(img.getAttribute("src")).toContain("eccsys-logo-compact-marine.png")
    expect(img).toHaveAttribute("alt", "")
  })
})
