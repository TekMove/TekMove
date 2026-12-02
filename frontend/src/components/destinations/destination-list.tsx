import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { formatEuros } from "@/lib/destinations"
import type { MapDestination } from "@/lib/types"

type DestinationListProps = {
  destinations: MapDestination[]
  onShowOnMap: (slug: string) => void
}

/*
 * Vue liste, équivalente à la carte pour l'accessibilité : mêmes informations que la fiche
 * résumée, mêmes filtres. Un vrai tableau (légende, en-têtes de colonnes et de lignes) pour
 * que les lecteurs d'écran annoncent chaque cellule avec son en-tête. Sur petit écran, le
 * tableau défile horizontalement dans son cadre (exception prévue par WCAG 1.4.10).
 */
export function DestinationList({ destinations, onShowOnMap }: DestinationListProps) {
  if (destinations.length === 0) return null

  return (
    // `relative` : les textes masqués (sr-only, en position absolue) restent dans ce cadre qui
    // défile ; sinon ils en sortent et élargissent toute la page sur mobile.
    <div
      className="relative overflow-x-auto rounded-xl border border-border"
      role="region"
      tabIndex={0}
      aria-labelledby="liste-legende"
    >
      <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
        <caption id="liste-legende" className="sr-only">
          Destinations correspondant aux filtres, triées par nom
        </caption>
        <thead className="bg-surface">
          <tr>
            <th scope="col" className="px-4 py-3">Université</th>
            <th scope="col" className="px-4 py-3">Ville, pays</th>
            <th scope="col" className="px-4 py-3">Langue des cours</th>
            <th scope="col" className="px-4 py-3">Coût de la vie</th>
            <th scope="col" className="px-4 py-3">
              Anglais requis <span className="font-normal text-muted-foreground">(fictif)</span>
            </th>
            <th scope="col" className="px-4 py-3">
              Places <span className="font-normal text-muted-foreground">(fictif)</span>
            </th>
            <th scope="col" className="px-4 py-3">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {destinations.map((d) => (
            <tr key={d.slug} className="border-t border-border">
              <th scope="row" className="px-4 py-3 font-semibold">
                <Link href={`/destinations/${d.slug}`} className="link">
                  {d.name}
                </Link>
              </th>
              <td className="px-4 py-3">
                {d.city}, {d.country}
                <span className="block text-muted-foreground">{d.continent}</span>
              </td>
              <td className="px-4 py-3">{d.language}</td>
              <td className="px-4 py-3 whitespace-nowrap">
                {d.monthlyCost === null ? "Non renseigné" : `${formatEuros(d.monthlyCost)} / mois`}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">{d.englishLevel}</td>
              <td className="px-4 py-3">{d.placesAvailable}</td>
              <td className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => onShowOnMap(d.slug)}
                  className={`${buttonVariants({ variant: "outline", size: "sm" })} whitespace-nowrap`}
                >
                  Voir sur la carte<span className="sr-only"> : {d.name}</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
