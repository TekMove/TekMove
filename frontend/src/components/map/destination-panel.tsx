import Link from "next/link"

import { DestinationPhoto } from "@/components/destinations/destination-photo"
import { buttonVariants } from "@/components/ui/button"
import { formatEuros } from "@/lib/destinations"
import type { MapDestination } from "@/lib/types"

type DestinationPanelProps = {
  destination: MapDestination | undefined
  onClose: () => void
}

/* Badge des données fictives : le sens est porté par le texte, pas par la couleur. */
function FictionBadge() {
  return (
    <span className="ml-2 rounded-sm bg-badge-fiction-bg px-1.5 py-0.5 text-xs font-semibold text-badge-fiction-text">
      Fictif
    </span>
  )
}

export function DestinationPanel({ destination, onClose }: DestinationPanelProps) {
  if (!destination) {
    return (
      <div className="rounded-xl border border-dashed border-input p-5">
        <h2 className="text-lg">Choisissez une destination</h2>
        <p className="mt-2 text-muted-foreground">
          Cliquez sur une épingle pour afficher la fiche résumée de l’université. Au clavier,
          parcourez les épingles avec Tab et ouvrez-les avec Entrée.
        </p>
      </div>
    )
  }

  return (
    <article aria-labelledby="fiche-titre" className="@container overflow-hidden rounded-xl border border-border bg-card">
      <DestinationPhoto photo={destination.photo} placeholderLabel={destination.city} />
      <div className="p-5">
        {/* tabIndex -1 : reçoit le focus à l'ouverture de la fiche (voir destinations-explorer.tsx) */}
        <h2 id="fiche-titre" tabIndex={-1} className="text-xl">
          {destination.name}
        </h2>
        <p className="mt-1 text-muted-foreground">
          {destination.city}, {destination.country} · {destination.continent}
        </p>

        {/* Côte à côte si la fiche fait au moins 20 rem (largeur relative à la taille du texte), sinon l'un sous l'autre */}
        <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-1 text-sm break-words @xs:grid-cols-[auto_minmax(0,1fr)] @xs:gap-y-2">
          <dt className="font-semibold">Langue des cours</dt>
          <dd>{destination.language}</dd>
          <dt className="font-semibold">Coût de la vie</dt>
          <dd>
            {destination.monthlyCost === null
              ? "Non renseigné"
              : `${formatEuros(destination.monthlyCost)} par mois (estimation)`}
          </dd>
          <dt className="font-semibold">Places</dt>
          <dd>
            {destination.placesAvailable}
            <FictionBadge />
          </dd>
          <dt className="font-semibold">Anglais requis</dt>
          <dd>
            {destination.englishLevel}
            <FictionBadge />
          </dd>
        </dl>

        <div className="mt-5 flex flex-wrap gap-3">
          <Link href={`/destinations/${destination.slug}`} className={buttonVariants()}>
            Voir la fiche complète
          </Link>
          <button type="button" onClick={onClose} className={buttonVariants({ variant: "outline" })}>
            Fermer
          </button>
        </div>
      </div>
    </article>
  )
}
