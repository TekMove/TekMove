import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { MapDestination } from "@/lib/types"
import { destination } from "@/test/fixtures"

const { L, state } = await vi.hoisted(async () => (await import("@/test/leaflet")).createFakeLeaflet())

vi.mock("leaflet", () => ({ default: L }))
vi.mock("leaflet.markercluster", () => ({}))

const { default: WorldMap } = await import("@/components/map/world-map")

const DESTINATIONS: MapDestination[] = [
  destination(),
  destination({ slug: "sorbonne", name: "Sorbonne <Université>", city: "Paris", country: "France", lat: 48.85, lon: 2.34 }),
  destination({ slug: "usp", name: "Universidade de São Paulo", city: "São Paulo", country: "Brésil", lat: -23.5, lon: -46.6 }),
]
const ALL = DESTINATIONS.map((d) => d.slug)

/* ResizeObserver contrôlé par le test : jsdom ne mesure rien */
let resize: () => void = () => {}
class FakeResizeObserver {
  constructor(callback: () => void) {
    resize = callback
  }
  observe = vi.fn()
  disconnect = vi.fn()
}

function setSize(element: HTMLElement, width: number, height: number) {
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true })
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true })
}

function renderMap(props: Partial<React.ComponentProps<typeof WorldMap>> = {}) {
  const onSelect = vi.fn()
  const allProps = { destinations: DESTINATIONS, visibleSlugs: ALL, selectedSlug: null, onSelect, active: true, describedBy: "aide", ...props }
  const view = render(<WorldMap {...allProps} />)
  const container = screen.getByRole("region", { name: "Carte du monde des destinations" })
  const map = state.maps.at(-1)!
  const cluster = state.clusters.at(-1)!
  const rerender = (next: Partial<typeof allProps>) => view.rerender(<WorldMap {...allProps} {...next} />)
  return { ...view, onSelect, container, map, cluster, rerender }
}

const pin = (slug: string) => document.querySelector<HTMLElement>(`.map-pin[data-slug="${slug}"]`)

beforeEach(() => {
  state.maps.length = 0
  state.clusters.length = 0
  state.markers.length = 0
  state.clustered.clear()
  vi.stubGlobal("ResizeObserver", FakeResizeObserver)
})

describe("WorldMap", () => {
  it("crée une région décrite par le texte d'aide, et une épingle accessible par université", () => {
    const { container, map } = renderMap()
    expect(container).toHaveAttribute("aria-describedby", "aide")
    expect(map.options).toMatchObject({ zoomAnimation: true, keyboardPanDelta: 120 })
    expect(L.control.zoom).toHaveBeenCalledWith({ zoomInTitle: "Zoom avant", zoomOutTitle: "Zoom arrière" })
    expect(document.querySelectorAll(".map-pin")).toHaveLength(3)
    // Le nom accessible est échappé : pas d'injection HTML depuis les données
    expect(pin("sorbonne")!.innerHTML).toContain("Sorbonne &lt;Université&gt;, Paris (France)")
    expect(pin("sorbonne")).toHaveAttribute("aria-pressed", "false")
  })

  it("coupe les animations si l'utilisateur le demande (prefers-reduced-motion)", () => {
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({ matches: query.includes("reduce") }) as MediaQueryList)
    const { map, cluster } = renderMap()
    expect(map.options).toMatchObject({ zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false })
    expect((cluster.options as unknown as { animate: boolean }).animate).toBe(false)
  })

  it("décrit chaque groupe d'épingles pour les lecteurs d'écran", () => {
    const { cluster } = renderMap()
    const icon = cluster.options.iconCreateFunction({ getChildCount: () => 7 })
    expect(icon.html).toContain("Groupe de 7 universités : zoomer pour les afficher")
  })

  it("sélectionne une université au clic, avec Entrée ou avec Espace, pas avec une autre touche", () => {
    const { onSelect } = renderMap()
    fireEvent.click(pin("usp")!)
    expect(onSelect).toHaveBeenLastCalledWith("usp")
    onSelect.mockClear()
    for (const key of ["Enter", " "]) {
      fireEvent.keyDown(pin("sorbonne")!, { key })
      expect(onSelect).toHaveBeenCalledExactlyOnceWith("sorbonne")
      onSelect.mockClear()
    }
    fireEvent.keyDown(pin("sorbonne")!, { key: "a" })
    fireEvent.keyDown(screen.getByRole("region"), { key: " " })
    expect(onSelect).not.toHaveBeenCalled()
  })

  it("rend le focus à la carte après un zoom sur un groupe", () => {
    const { map, cluster, container } = renderMap()
    cluster.handlers.get("clusterclick")!()
    map.onceHandlers.get("moveend")!()
    expect(container).toHaveFocus()
  })

  it("cadre la carte au premier affichage, quand sa taille est connue", () => {
    const { map, container } = renderMap()
    resize()
    expect(map.invalidateSize).not.toHaveBeenCalled()
    setSize(container, 800, 600)
    resize()
    resize()
    expect(map.invalidateSize).toHaveBeenCalledTimes(2)
    expect(map.fitBounds).toHaveBeenCalledTimes(1)
    expect(map.fitBounds).toHaveBeenCalledWith(expect.anything(), { animate: false })
  })

  it("n'affiche que les épingles filtrées et cadre sur elles", () => {
    const { map, container, rerender } = renderMap()
    setSize(container, 800, 600)
    resize()
    map.fitBounds.mockClear()

    rerender({ visibleSlugs: ["sorbonne", "usp"] })
    expect(document.querySelectorAll(".map-pin")).toHaveLength(2)
    expect(map.fitBounds).toHaveBeenLastCalledWith(expect.anything(), { padding: [60, 60], maxZoom: 7 })

    rerender({ visibleSlugs: [] })
    expect(document.querySelectorAll(".map-pin")).toHaveLength(0)
    expect(map.fitBounds).toHaveBeenLastCalledWith(expect.anything())

    rerender({ visibleSlugs: ["inconnue", ...ALL] })
    expect(map.fitBounds).toHaveBeenCalledTimes(3)
  })

  it("met en avant l'épingle sélectionnée et la rapproche du centre", () => {
    const { map, rerender } = renderMap()
    rerender({ selectedSlug: "usp" })
    expect(pin("usp")).toHaveClass("is-selected")
    expect(pin("usp")).toHaveAttribute("aria-pressed", "true")
    expect(state.markers[2].zIndex).toBe(1000)
    expect(pin("sorbonne")).not.toHaveClass("is-selected")
    expect(map.panInside).toHaveBeenCalledWith({ lat: -23.5, lng: -46.6 }, { padding: [140, 70], animate: true })
  })

  it("garde la sélection quand une épingle sort d'un groupe", () => {
    const { cluster } = renderMap({ selectedSlug: "usp" })
    act(() => cluster.addLayers([...cluster.layers]))
    expect(pin("usp")).toHaveAttribute("aria-pressed", "true")
  })

  it("zoome jusqu'à une épingle sélectionnée cachée dans un groupe", () => {
    state.clustered.add("Universidade de São Paulo")
    const { map, cluster, rerender } = renderMap()
    rerender({ selectedSlug: "usp" })
    expect(map.invalidateSize).toHaveBeenCalled()
    expect(cluster.zoomToShowLayer).toHaveBeenCalledWith(state.markers[2])
    expect(map.panInside).not.toHaveBeenCalled()
  })

  it("ne bouge pas la carte quand elle est masquée (vue liste)", () => {
    state.clustered.add("Universidade de São Paulo")
    const { map, cluster, rerender } = renderMap({ active: false })
    rerender({ active: false, selectedSlug: "usp" })
    rerender({ active: false, selectedSlug: "sorbonne" })
    expect(cluster.zoomToShowLayer).not.toHaveBeenCalled()
    expect(map.panInside).not.toHaveBeenCalled()
  })

  it("détruit la carte au démontage", () => {
    const { map, unmount } = renderMap()
    unmount()
    expect(map.remove).toHaveBeenCalled()
  })
})
