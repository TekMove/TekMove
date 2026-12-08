import "@testing-library/jest-dom/vitest"

import { cleanup } from "@testing-library/react"
import { afterEach, beforeEach, vi } from "vitest"

import { location, NOT_FOUND_ERROR, resetNavigation, router } from "@/test/navigation"

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => location.pathname,
  useSearchParams: () => location.search,
  notFound: () => {
    throw new Error(NOT_FOUND_ERROR)
  },
}))

/* API du navigateur absentes de jsdom (matchMedia : recréé à chaque test, voir beforeEach) */
const matchMedia = () =>
  vi.fn((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia

if (!globalThis.CSS?.escape) {
  globalThis.CSS = { ...globalThis.CSS, escape: (value: string) => value.replace(/["\\]/g, "\\$&") } as typeof CSS
}

beforeEach(() => {
  window.matchMedia = matchMedia()
  resetNavigation()
})

afterEach(() => {
  cleanup()
  // Le HTML des composants serveur (renderServer) n'est pas suivi par Testing Library
  document.body.innerHTML = ""
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
