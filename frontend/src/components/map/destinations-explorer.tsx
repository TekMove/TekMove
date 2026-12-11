"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { DestinationFiltersForm } from "@/components/destinations/destination-filters"
import { DestinationList } from "@/components/destinations/destination-list"
import { DestinationPanel } from "@/components/map/destination-panel"
import { EMPTY_FILTERS, filterDestinations, type DestinationFilters } from "@/lib/filters"
import type { MapDestination } from "@/lib/types"
import { cn } from "@/lib/utils"

// Leaflet a besoin de `window` : la carte n'est rendue que dans le navigateur.
const WorldMap = dynamic(() => import("@/components/map/world-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-surface text-muted-foreground">
      Chargement de la carte…
    </div>
  ),
})

type View = "carte" | "liste"

const collator = new Intl.Collator("fr")

/** Remet le focus sur l'épingle (ou sur la carte si elle est dans un groupe). */
function focusMarker(slug: string) {
  const pin = document.querySelector<HTMLElement>(`.map-pin[data-slug="${CSS.escape(slug)}"]`)
  ;(pin ?? document.querySelector<HTMLElement>(".world-map"))?.focus({ preventScroll: true })
}

/*
 * Page « Destinations » : panneau latéral (titre, choix carte/liste, filtres, fiche résumée)
 * et, sur le reste de l'écran, la carte ou la liste. Les deux vues partagent les mêmes filtres.
 *
 * La fiche s'affiche dans le panneau, jamais par-dessus la carte : un élément flottant
 * pourrait masquer l'épingle qui a le focus (WCAG 2.4.11).
 */
export function DestinationsExplorer({ destinations }: { destinations: MapDestination[] }) {
  const [view, setView] = useState<View>("carte")
  const [filters, setFilters] = useState<DestinationFilters>(EMPTY_FILTERS)
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const filtersRef = useRef<HTMLDetailsElement>(null)

  // Sur petit écran, les filtres sont repliés au chargement : sinon la carte arrive tout en bas.
  // (Dépliés par défaut dans le HTML, pour rester utilisables avant l'exécution du JavaScript.)
  useEffect(() => {
    if (filtersRef.current && window.matchMedia("(max-width: 1023px)").matches) filtersRef.current.open = false
  }, [])

  const filtered = useMemo(
    () => filterDestinations(destinations, filters).sort((a, b) => collator.compare(a.name, b.name)),
    [destinations, filters],
  )
  const visibleSlugs = useMemo(() => filtered.map((d) => d.slug), [filtered])
  // Une fiche écartée par les filtres se ferme d'elle-même
  const selected = view === "carte" ? filtered.find((d) => d.slug === selectedSlug) : undefined

  const close = useCallback(() => {
    if (selectedSlug) focusMarker(selectedSlug)
    setSelectedSlug(null)
  }, [selectedSlug])

  const showOnMap = useCallback((slug: string) => {
    setView("carte")
    setSelectedSlug(slug)
  }, [])

  // À l'ouverture d'une fiche, le focus va sur son titre : la fiche est lue, et Échap ou
  // « Fermer » ramènent sur l'épingle. Sur mobile, cela fait aussi défiler jusqu'à la fiche.
  useEffect(() => {
    if (selected) document.getElementById("fiche-titre")?.focus()
  }, [selected])

  // Échap ferme la fiche ouverte
  useEffect(() => {
    if (!selectedSlug) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [selectedSlug, close])

  const viewButton = (value: View, label: string) => (
    <button
      type="button"
      aria-pressed={view === value}
      onClick={() => setView(value)}
      className={cn(
        "h-11 flex-1 rounded-md px-4 font-semibold transition-colors",
        view === value ? "bg-navy text-on-navy" : "text-foreground hover:bg-background",
      )}
    >
      {label}
    </button>
  )

  return (
    // grid-rows-[minmax(0,1fr)] : la ligne prend la hauteur de la grille au lieu de s'étirer
    // à la hauteur du contenu (sinon, en vue liste, le tableau déborde sous le pied de page).
    // Chaque colonne défile alors à l'intérieur de l'écran (overflow-y-auto).
    <div className="lg:grid lg:h-[calc(100dvh-6.8125rem)] lg:min-h-[36rem] lg:grid-cols-[25rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      <div className="relative space-y-6 border-border px-4 py-6 lg:overflow-y-auto lg:border-r lg:px-6">
        <div>
          <h1 className="text-3xl lg:text-4xl">Destinations</h1>
          <p className="mt-2 text-muted-foreground">
            Les {destinations.length} universités partenaires, sur une carte ou dans une liste, avec les mêmes filtres.
          </p>
        </div>

        <div role="group" aria-label="Affichage" className="flex gap-1 rounded-lg bg-surface p-1">
          {viewButton("carte", "Carte")}
          {viewButton("liste", "Liste")}
        </div>

        <details ref={filtersRef} open className="group rounded-xl border border-border">
          <summary className="cursor-pointer list-none rounded-xl px-4 py-3 font-semibold marker:hidden">
            <span aria-hidden="true" className="mr-2 inline-block transition-transform group-open:rotate-90">
              ›
            </span>
            Filtres
          </summary>
          <div className="border-t border-border px-4 py-4">
            <DestinationFiltersForm destinations={destinations} filters={filters} onChange={setFilters} />
          </div>
        </details>

        <p role="status" className="font-semibold">
          {filtered.length === 0
            ? "Aucune destination ne correspond à ces filtres."
            : `${filtered.length} destination${filtered.length > 1 ? "s" : ""} sur ${destinations.length}`}
        </p>

        {view === "carte" && (
          <div id="fiche-destination">
            <DestinationPanel destination={selected} onClose={close} />
          </div>
        )}
      </div>

      <div className="relative">
        {/* La carte reste montée en vue liste (masquée), pour garder le zoom et la position */}
        <div className={cn("h-[28rem] lg:h-full", view !== "carte" && "hidden")}>
          <p id="carte-aide" className="sr-only">
            Chaque université est un bouton. Parcourez-les avec Tab et ouvrez une fiche avec Entrée ou
            Espace. Quand la carte elle-même a le focus, les flèches la déplacent et les touches plus et
            moins zooment. La vue Liste présente les mêmes informations.
          </p>
          <WorldMap
            destinations={destinations}
            visibleSlugs={visibleSlugs}
            selectedSlug={selectedSlug}
            onSelect={setSelectedSlug}
            active={view === "carte"}
            describedBy="carte-aide"
          />
        </div>

        {view === "liste" && (
          <div className="relative px-4 pb-8 lg:h-full lg:overflow-y-auto lg:p-6">
            <h2 className="sr-only">Liste des destinations</h2>
            <DestinationList destinations={filtered} onShowOnMap={showOnMap} />
          </div>
        )}
      </div>
    </div>
  )
}
