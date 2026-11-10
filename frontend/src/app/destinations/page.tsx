import type { Metadata } from "next"

import { DestinationsExplorer } from "@/components/map/destinations-explorer"
import { getUniversities } from "@/lib/api"
import { toMapDestination } from "@/lib/destinations"

export const metadata: Metadata = {
  title: "Destinations : carte et liste",
  description:
    "Les 100 universités partenaires sur une carte du monde interactive ou dans une liste, avec des filtres par continent, pays, langue, niveau d’anglais et coût de la vie.",
}

export default async function DestinationsPage() {
  const universities = await getUniversities()

  if (!universities) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <h1>Destinations</h1>
        <p className="mt-4 text-muted-foreground">
          Les destinations sont momentanément indisponibles. Réessayez dans quelques instants.
        </p>
      </div>
    )
  }

  // Pleine largeur : la carte occupe tout l'écran à côté du panneau de filtres
  return <DestinationsExplorer destinations={universities.map(toMapDestination)} />
}
