import { vi } from "vitest"

/*
 * Faux routeur de next/navigation, partagé par tous les tests (branché dans setup.ts).
 * Un test règle l'URL courante avec setLocation(), puis vérifie router.push / router.replace.
 */
export const router = {
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
}

export const location = { pathname: "/", search: new URLSearchParams() }

export function setLocation(pathname: string, search = "") {
  location.pathname = pathname
  location.search = new URLSearchParams(search)
}

export function resetNavigation() {
  setLocation("/")
  Object.values(router).forEach((fn) => fn.mockReset())
}

/* Même comportement que Next : notFound() interrompt le rendu en levant une erreur */
export const NOT_FOUND_ERROR = "NEXT_HTTP_ERROR_FALLBACK;404"
