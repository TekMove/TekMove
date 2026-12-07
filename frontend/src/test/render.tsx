import { render, screen, type RenderOptions } from "@testing-library/react"
import type { ReactElement } from "react"
import { prerender } from "react-dom/static"

import { SessionProvider } from "@/components/auth/session-provider"

/*
 * Rendu d'un composant serveur (async, avec Suspense) comme le fait Next : HTML complet,
 * données attendues. Le HTML est placé dans le document, interrogeable avec `screen`.
 */
export async function renderServer(element: ReactElement) {
  const { prelude } = await prerender(element)
  const html = await new Response(prelude).text()
  const container = document.createElement("div")
  container.innerHTML = html
  document.body.appendChild(container)
  return { container, html }
}

/** Rendu dans le fournisseur de session réel : GET /api/auth/me doit être simulé (mockApi) */
export function renderWithSession(ui: ReactElement, options?: RenderOptions) {
  return render(<SessionProvider>{ui}</SessionProvider>, options)
}

export { screen }
