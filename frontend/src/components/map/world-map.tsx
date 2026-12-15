"use client"

// Leaflet doit être importé avant l'extension : il expose window.L, qu'elle utilise.
import L from "leaflet"
import "leaflet.markercluster"
import "leaflet/dist/leaflet.css"
import "leaflet.markercluster/dist/MarkerCluster.css"
import { useEffect, useRef } from "react"

import type { MapDestination } from "@/lib/types"

/*
 * Carte Leaflet, chargée uniquement côté navigateur (voir destinations-explorer.tsx).
 * Fond : tuiles standard d'OpenStreetMap, sans clé d'API. Leur politique d'usage impose
 * l'attribution et un usage modéré : https://operations.osmfoundation.org/policies/tiles/
 * (pour une mise en production à fort trafic, prévoir un fournisseur de tuiles dédié).
 *
 * Les points proches sont regroupés (Leaflet.markercluster) : une bulle indique le nombre
 * d'universités, et un clic dessus zoome jusqu'à les séparer.
 *
 * Accessibilité :
 * - chaque épingle et chaque groupe est un bouton atteignable au clavier (Tab), activable avec
 *   Entrée ou Espace ; son nom accessible est un texte masqué à l'intérieur du bouton ;
 * - l'épingle sélectionnée change de taille et de couleur ;
 * - après un zoom sur un groupe, le focus revient sur la carte pour continuer avec Tab ;
 * - les animations sont coupées si l'utilisateur a demandé prefers-reduced-motion.
 */

type WorldMapProps = {
  /** Toutes les destinations : une épingle est créée pour chacune */
  destinations: MapDestination[]
  /** Destinations qui passent les filtres : seules celles-ci sont affichées */
  visibleSlugs: string[]
  selectedSlug: string | null
  onSelect: (slug: string) => void
  /** false quand la vue liste est affichée (la carte est alors masquée, sans être détruite) */
  active: boolean
  /** id du texte d'aide lu par les lecteurs d'écran en arrivant sur la carte */
  describedBy?: string
}

/* Cadrage par défaut : toutes les universités, de Vancouver à Wellington */
const START_BOUNDS = L.latLngBounds([-48, -128], [64, 178])
const WORLD_BOUNDS = L.latLngBounds([-75, -200], [85, 200])

/* Épingle : goutte cerclée de blanc, pointe sur la position exacte (couleur via CSS) */
const PIN_SVG =
  '<svg viewBox="0 0 28 38" aria-hidden="true" focusable="false"><path d="M14 1C6.8 1 1 6.8 1 14c0 9.6 13 23 13 23s13-13.4 13-23C27 6.8 21.2 1 14 1z" stroke="#fff" stroke-width="2"/><circle cx="14" cy="14" r="5" fill="#fff"/></svg>'

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
}

export default function WorldMap({
  destinations,
  visibleSlugs,
  selectedSlug,
  onSelect,
  active,
  describedBy,
}: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const clustersRef = useRef<L.MarkerClusterGroup | null>(null)
  const markersRef = useRef(new Map<string, L.Marker>())
  const onSelectRef = useRef(onSelect)
  const selectedRef = useRef(selectedSlug)
  const readyRef = useRef(false)

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  // Création de la carte et des épingles (une seule fois par jeu de données)
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const map = L.map(container, {
      center: [20, 20],
      zoom: 2,
      minZoom: 1,
      maxZoom: 16,
      zoomSnap: 0.5,
      maxBounds: WORLD_BOUNDS,
      maxBoundsViscosity: 1,
      worldCopyJump: false,
      zoomControl: false,
      zoomAnimation: !reduceMotion,
      fadeAnimation: !reduceMotion,
      markerZoomAnimation: !reduceMotion,
      keyboardPanDelta: 120,
    })
    mapRef.current = map

    L.control.zoom({ zoomInTitle: "Zoom avant", zoomOutTitle: "Zoom arrière" }).addTo(map)
    map.attributionControl.setPrefix('<a href="https://leafletjs.com/">Leaflet</a>')
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">contributeurs OpenStreetMap</a>',
    }).addTo(map)

    // Groupes d'épingles proches
    const clusters = L.markerClusterGroup({
      maxClusterRadius: 45,
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      animate: !reduceMotion,
      iconCreateFunction: (cluster) => {
        const count = cluster.getChildCount()
        return L.divIcon({
          className: "map-cluster",
          iconSize: [42, 42],
          html: `<span aria-hidden="true">${count}</span><span class="sr-only">Groupe de ${count} universités : zoomer pour les afficher</span>`,
        })
      },
    })
    clustersRef.current = clusters

    // Après un zoom sur un groupe, la bulle disparaît : on rend le focus à la carte
    clusters.on("clusterclick", () => {
      map.once("moveend", () => container.focus({ preventScroll: true }))
    })

    // Une épingle par université. Leaflet recrée l'élément quand une épingle sort d'un groupe :
    // l'état (data-slug, sélection) est donc réappliqué à chaque ajout.
    const markers = markersRef.current
    for (const destination of destinations) {
      const label = `${destination.name}, ${destination.city} (${destination.country})`
      const marker = L.marker([destination.lat, destination.lon], {
        icon: L.divIcon({
          className: "map-pin",
          iconSize: [28, 38],
          iconAnchor: [14, 37],
          html: `${PIN_SVG}<span class="sr-only">${escapeHtml(label)}</span>`,
        }),
        keyboard: true,
        riseOnHover: true,
      })
        .bindTooltip(destination.name, { direction: "top", offset: [0, -34] })
        .on("click", () => onSelectRef.current(destination.slug))
        .on("add", () => {
          const element = marker.getElement()
          if (!element) return
          const selected = destination.slug === selectedRef.current
          element.dataset.slug = destination.slug
          element.classList.toggle("is-selected", selected)
          element.setAttribute("aria-pressed", String(selected))
        })
      markers.set(destination.slug, marker)
    }
    map.addLayer(clusters)

    // Un bouton s'active avec Entrée et Espace. Leaflet ne gère ni l'un ni l'autre sur une épingle
    // sans popup ; markercluster gère déjà Entrée sur un groupe : on n'y ajoute qu'Espace.
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      const activates =
        (event.key === "Enter" && target.matches(".map-pin")) ||
        (event.key === " " && target.matches(".map-pin, .map-cluster"))
      if (activates) {
        event.preventDefault()
        target.click()
      }
    }
    container.addEventListener("keydown", onKeyDown)

    // La taille du conteneur n'est connue qu'après la mise en page (et change avec la fenêtre
    // ou au retour de la vue liste) : on recalcule, et on cadre au premier affichage.
    const observer = new ResizeObserver(() => {
      if (container.clientWidth === 0 || container.clientHeight === 0) return
      map.invalidateSize()
      if (!readyRef.current) {
        readyRef.current = true
        map.fitBounds(START_BOUNDS, { animate: false })
      }
    })
    observer.observe(container)

    return () => {
      observer.disconnect()
      container.removeEventListener("keydown", onKeyDown)
      markers.clear()
      map.remove()
      mapRef.current = null
      clustersRef.current = null
      readyRef.current = false
    }
  }, [destinations])

  // Filtres : on n'affiche que les épingles retenues, et on cadre sur elles
  useEffect(() => {
    const map = mapRef.current
    const clusters = clustersRef.current
    if (!map || !clusters) return
    const visible = visibleSlugs.flatMap((slug) => markersRef.current.get(slug) ?? [])
    clusters.clearLayers()
    clusters.addLayers(visible)
    if (!readyRef.current) return
    if (visible.length === 0 || visible.length === markersRef.current.size) {
      map.fitBounds(START_BOUNDS)
    } else {
      map.fitBounds(L.latLngBounds(visible.map((m) => m.getLatLng())), { padding: [60, 60], maxZoom: 7 })
    }
  }, [visibleSlugs, destinations])

  // Mise en avant de l'épingle sélectionnée ; si elle est dans un groupe, on zoome jusqu'à elle
  useEffect(() => {
    selectedRef.current = selectedSlug
    for (const [slug, marker] of markersRef.current) {
      const element = marker.getElement()
      if (!element) continue
      const selected = slug === selectedSlug
      element.classList.toggle("is-selected", selected)
      element.setAttribute("aria-pressed", String(selected))
      marker.setZIndexOffset(selected ? 1000 : 0)
    }
    const marker = selectedSlug ? markersRef.current.get(selectedSlug) : undefined
    const clusters = clustersRef.current
    if (active && marker && clusters?.hasLayer(marker) && !marker.getElement()) {
      mapRef.current?.invalidateSize()
      clusters.zoomToShowLayer(marker)
    } else if (active && marker?.getElement()) {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      mapRef.current?.panInside(marker.getLatLng(), { padding: [140, 70], animate: !reduceMotion })
    }
  }, [selectedSlug, active])

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Carte du monde des destinations"
      aria-describedby={describedBy}
      className="world-map h-full w-full"
    />
  )
}
