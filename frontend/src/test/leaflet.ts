import { vi } from "vitest"

/*
 * Faux Leaflet (et Leaflet.markercluster) pour tester world-map.tsx sous jsdom, qui ne fait
 * aucune mise en page. Une épingle ajoutée à la carte reçoit un élément DOM, sauf si elle est
 * « dans un groupe » (fake.clustered) : comme Leaflet, getElement() renvoie alors undefined.
 */
type Handler = (...args: unknown[]) => void

export function createFakeLeaflet() {
  const state = {
    maps: [] as FakeMap[],
    clusters: [] as FakeCluster[],
    markers: [] as FakeMarker[],
    /** Épingles cachées dans un groupe (pas d'élément DOM) */
    clustered: new Set<string>(),
  }

  class FakeMarker {
    element: HTMLElement | undefined
    handlers = new Map<string, Handler[]>()
    tooltip: string | undefined
    zIndex = 0
    constructor(public latLng: [number, number], public options: { icon: { html: string; className: string } }) {}
    bindTooltip(text: string) {
      this.tooltip = text
      return this
    }
    on(event: string, handler: Handler) {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler])
      return this
    }
    fire(event: string) {
      this.handlers.get(event)?.forEach((handler) => handler())
    }
    getElement() {
      return this.element
    }
    getLatLng() {
      return { lat: this.latLng[0], lng: this.latLng[1] }
    }
    setZIndexOffset(value: number) {
      this.zIndex = value
    }
  }

  class FakeCluster {
    layers: FakeMarker[] = []
    handlers = new Map<string, Handler>()
    map: FakeMap | undefined
    constructor(public options: { iconCreateFunction: (cluster: { getChildCount: () => number }) => { html: string } }) {}
    on(event: string, handler: Handler) {
      this.handlers.set(event, handler)
    }
    clearLayers() {
      this.layers.forEach((marker) => {
        marker.element?.remove()
        marker.element = undefined
      })
      this.layers = []
    }
    addLayers(markers: FakeMarker[]) {
      this.layers = markers
      for (const marker of markers) {
        const tooltip = marker.tooltip ?? ""
        if (state.clustered.has(tooltip) || !this.map) continue
        const element = document.createElement("div")
        element.className = marker.options.icon.className
        element.tabIndex = 0
        element.innerHTML = marker.options.icon.html
        element.addEventListener("click", () => marker.fire("click"))
        this.map.container.appendChild(element)
        marker.element = element
        marker.fire("add")
      }
    }
    hasLayer(marker: FakeMarker) {
      return this.layers.includes(marker)
    }
    zoomToShowLayer = vi.fn()
  }

  class FakeMap {
    onceHandlers = new Map<string, Handler>()
    fitBounds = vi.fn()
    invalidateSize = vi.fn()
    panInside = vi.fn()
    remove = vi.fn()
    attributionControl = { setPrefix: vi.fn() }
    constructor(public container: HTMLElement, public options: Record<string, unknown>) {
      // Comme Leaflet : le conteneur de la carte est focusable
      container.tabIndex = 0
    }
    addLayer(cluster: FakeCluster) {
      cluster.map = this
      cluster.addLayers(cluster.layers)
    }
    once(event: string, handler: Handler) {
      this.onceHandlers.set(event, handler)
    }
  }

  const L = {
    latLngBounds: vi.fn((...corners: unknown[]) => ({ corners })),
    map: vi.fn((container: HTMLElement, options: Record<string, unknown>) => {
      const map = new FakeMap(container, options)
      state.maps.push(map)
      return map
    }),
    control: { zoom: vi.fn(() => ({ addTo: vi.fn() })) },
    tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
    markerClusterGroup: vi.fn((options: FakeCluster["options"]) => {
      const cluster = new FakeCluster(options)
      state.clusters.push(cluster)
      return cluster
    }),
    divIcon: vi.fn((options: unknown) => options),
    marker: vi.fn((latLng: [number, number], options: FakeMarker["options"]) => {
      const marker = new FakeMarker(latLng, options)
      state.markers.push(marker)
      return marker
    }),
  }

  return { L, state }
}
