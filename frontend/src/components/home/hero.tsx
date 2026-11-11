import Link from "next/link"
import { Suspense } from "react"

import { WorldDots } from "@/components/home/world-dots"
import { buttonVariants } from "@/components/ui/button"
import { InfoIcon } from "@/components/ui/icons"
import { getUniversities } from "@/lib/api"
import { slugify } from "@/lib/destinations"

/* Un point par université du jeu de données ; carte vide si l'API ne répond pas (illustration décorative). */
async function DestinationsMap() {
  const universities = (await getUniversities()) ?? []
  const points = universities.map((u) => ({ slug: slugify(u.name), lat: u.latitude, lon: u.longitude }))
  return <WorldDots points={points} />
}

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="bg-surface">
      <div className="mx-auto grid grid-cols-1 max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-20">
        <div>
          <p className="font-semibold text-primary-text">
            Campagne 2027–2028, élèves de 4e année
          </p>
          <h1 id="hero-title" className="mt-3">
            Un semestre ailleurs. 100 universités, 6 continents.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Explorez les destinations partenaires, retrouvez vos 5 vœux et consultez votre
            affectation, expliquée : quel critère, quel poids, quel écart.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/connexion" className={buttonVariants({ size: "lg" })}>
              Se connecter
            </Link>
            <Link href="/destinations" className={buttonVariants({ variant: "outline", size: "lg" })}>
              Explorer les destinations
            </Link>
          </div>
          <p className="mt-6 flex max-w-xl gap-2 text-sm text-muted-foreground">
            <InfoIcon className="mt-0.5 size-4 shrink-0" />
            <span>Les comptes étudiants sont fictifs : ils sont générés pour ce projet.</span>
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background p-4">
          <Suspense fallback={<WorldDots points={[]} />}>
            <DestinationsMap />
          </Suspense>
        </div>
      </div>
    </section>
  )
}
