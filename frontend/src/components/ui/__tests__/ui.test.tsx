import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { Button, buttonVariants } from "@/components/ui/button"
import { ChevronDownIcon, InfoIcon, TrashIcon } from "@/components/ui/icons"
import { ErrorState, LoadingState } from "@/components/ui/status"
import { ApiError } from "@/lib/api-client"

describe("Button", () => {
  it("rend un bouton natif avec les classes du variant", async () => {
    const onClick = vi.fn()
    render(<Button variant="destructive" size="sm" onClick={onClick}>Supprimer</Button>)
    const button = screen.getByRole("button", { name: "Supprimer" })
    expect(button).toHaveClass("bg-error", "text-white", "min-h-9")
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalled()
  })

  it("utilise le variant principal par défaut", () => {
    render(<Button>Valider</Button>)
    expect(screen.getByRole("button")).toHaveClass("bg-primary", "min-h-11")
  })

  it("garde la cible tactile de 44 px pour les tailles standard", () => {
    expect(buttonVariants()).toContain("min-h-11")
    expect(buttonVariants({ size: "lg" })).toContain("min-h-12")
    expect(buttonVariants({ size: "icon" })).toContain("size-11")
  })

  it("un lien-bouton garde la hauteur d'un lien", () => {
    expect(buttonVariants({ variant: "link" })).toContain("min-h-0")
  })
})

describe("icônes", () => {
  it("sont décoratives : ignorées des lecteurs d'écran et non focusables", () => {
    const { container } = render(
      <>
        <InfoIcon className="a" />
        <ChevronDownIcon />
        <TrashIcon />
      </>,
    )
    const icons = container.querySelectorAll("svg")
    expect(icons).toHaveLength(3)
    icons.forEach((icon) => {
      expect(icon).toHaveAttribute("aria-hidden", "true")
      expect(icon).toHaveAttribute("focusable", "false")
    })
    expect(icons[0]).toHaveClass("a")
  })
})

describe("états de chargement et d'erreur", () => {
  it("annonce le chargement", () => {
    render(<LoadingState />)
    expect(screen.getByRole("status")).toHaveTextContent("Chargement…")
  })

  it("annonce l'erreur en français et propose de réessayer", async () => {
    const onRetry = vi.fn()
    render(<ErrorState error={new ApiError(404, "x")} onRetry={onRetry} />)
    expect(screen.getByRole("alert")).toHaveTextContent("L’élément demandé est introuvable.")
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }))
    expect(onRetry).toHaveBeenCalled()
  })

  it("n'affiche pas le bouton sans action de reprise", () => {
    render(<ErrorState error={new ApiError(500, "x")} />)
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
})
