import Link from "next/link"
import { Suspense } from "react"

import { DestinationCard } from "@/components/destinations/destination-card"
import { getUniversities } from "@/lib/api"
import { toDestinationSummary } from "@/lib/destinations"

/* Quatre destinations sur quatre continents différents. Repli sur les quatre premières si l'une manque. */
const FEATURED_NAMES = [
  "University of Melbourne",
  "University of Cape Town",
  "Universidad de Chile",
  "Dankook University",
]

async function FeaturedList() {
  const universities = await getUniversities()

  if (!universities || universities.length === 0) {
    return (
      <p className="mt-8 text-muted-foreground">
        Les destinations sont momentanément indisponibles. Réessayez dans quelques instants.
      </p>
    )
  }

  const featured = FEATURED_NAMES.map((name) => universities.find((u) => u.name === name)).filter(
    (u) => u !== undefined,
  )
  const destinations = (featured.length === FEATURED_NAMES.length ? featured : universities.slice(0, FEATURED_NAMES.length)).map(
    toDestinationSummary,
  )

  return (
    <ul role="list" className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {destinations.map((destination) => (
        <li key={destination.slug}>
          <DestinationCard destination={destination} />
        </li>
      ))}
    </ul>
  )
}

export function FeaturedDestinations() {
  return (
    <section
      aria-labelledby="destinations-title"
      className="mx-auto max-w-6xl px-4 pb-14"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id="destinations-title">Quelques destinations</h2>
        <Link href="/destinations" className="link font-medium">
          Voir toutes les destinations
        </Link>
      </div>
      <Suspense fallback={<p className="mt-8 text-muted-foreground">Chargement des destinations…</p>}>
        <FeaturedList />
      </Suspense>
    </section>
  )
}
