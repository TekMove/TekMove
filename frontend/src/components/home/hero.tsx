import Link from "next/link"
import { Suspense } from "react"

import { AccountLink } from "@/components/auth/account-link"
import { WorldDots } from "@/components/home/world-dots"
import { buttonVariants } from "@/components/ui/button"
import { InfoIcon } from "@/components/ui/icons"
import { getUniversities } from "@/lib/api"
import { slugify } from "@/lib/destinations"

/* Nombre réel d'universités et de continents : l'administration peut en ajouter ou en supprimer. */
async function DestinationsCount() {
  const universities = await getUniversities()
  if (!universities?.length) return null
  const continents = new Set(universities.map((u) => u.continent)).size
  const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`
  return ` ${plural(universities.length, "université")}, ${plural(continents, "continent")}.`
}

/* Un point par université ; carte vide si l'API ne répond pas (illustration décorative). */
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
            Un semestre ailleurs.
            <Suspense fallback={null}>
              <DestinationsCount />
            </Suspense>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Explorez les destinations partenaires, classez vos 5 vœux et consultez votre
            affectation, expliquée vœu par vœu : obtenu, ou pourquoi pas.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <AccountLink size="lg" />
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
