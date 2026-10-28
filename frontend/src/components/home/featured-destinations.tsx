import Link from "next/link"

import { DestinationCard } from "@/components/destinations/destination-card"
import { featuredDestinations } from "@/lib/fixtures/destinations"

export function FeaturedDestinations() {
  return (
    <section
      aria-labelledby="destinations-title"
      className="mx-auto max-w-6xl px-4 pb-14"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id="destinations-title">Quelques destinations</h2>
        <Link href="/destinations" className="link font-medium">
          Voir les 100 destinations
        </Link>
      </div>
      <ul role="list" className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {featuredDestinations.map((destination) => (
          <li key={destination.slug}>
            <DestinationCard destination={destination} />
          </li>
        ))}
      </ul>
    </section>
  )
}
