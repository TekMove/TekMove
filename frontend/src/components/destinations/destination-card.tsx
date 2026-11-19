import Link from "next/link"

import { DestinationPhoto } from "@/components/destinations/destination-photo"
import type { DestinationSummary } from "@/lib/types"

export function DestinationCard({ destination }: { destination: DestinationSummary }) {
  return (
    <article className="relative h-full overflow-hidden rounded-xl border border-border bg-card break-words">
      {/* Légende d'au moins 3 lignes (unité lh : suit la taille du texte) : les noms des cartes voisines restent alignés */}
      <DestinationPhoto photo={destination.photo} placeholderLabel={destination.city} captionClassName="min-h-[calc(3lh+1rem)]" />
      <div className="p-4">
        <h3 className="text-lg">
          {/* Lien étendu à toute la carte : un seul lien par carte pour le clavier et les lecteurs d'écran */}
          <Link
            href={`/destinations/${destination.slug}`}
            className="rounded-sm after:absolute after:inset-0 hover:underline"
          >
            {destination.name}
          </Link>
        </h3>
        <p className="mt-1 text-muted-foreground">
          {destination.city}, {destination.country}
        </p>
        <p className="text-sm text-subtle">{destination.continent}</p>
      </div>
    </article>
  )
}
