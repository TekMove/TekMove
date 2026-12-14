import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { AdminEditLink } from "@/components/destinations/admin-edit-link"
import { DestinationPhoto } from "@/components/destinations/destination-photo"
import { FictionBadge } from "@/components/destinations/fiction-badge"
import { buttonVariants } from "@/components/ui/button"
import { getUniversities } from "@/lib/api"
import {
  CONTINENT_LABELS,
  countryLabel,
  englishLevelLabel,
  formatEuros,
  languageLabel,
  slugify,
  toPhoto,
} from "@/lib/destinations"
import type { ApiSourceField } from "@/lib/types"

const SOURCE_FIELD_LABELS: Record<ApiSourceField, string> = {
  IDENTITY: "identité",
  COORDINATES: "coordonnées",
  DESCRIPTION: "descriptif",
  COST_OF_LIVING: "coût de la vie",
}

const dateFormatter = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" })
const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 })

async function findUniversity(slug: string) {
  const universities = await getUniversities()
  if (!universities) return { universities: null, university: undefined }
  return { universities, university: universities.find((u) => slugify(u.name) === slug) }
}

export async function generateMetadata({ params }: PageProps<"/destinations/[slug]">): Promise<Metadata> {
  const { slug } = await params
  const { university } = await findUniversity(slug)
  return university
    ? {
        title: university.name,
        description: `${university.name}, ${university.city} (${countryLabel(university.country)}) : présentation, modules proposés, coût de la vie, conditions d’accès et sources.`,
      }
    : { title: "Destination introuvable" }
}

/*
 * Fiche complète d'une université : toutes les rubriques de la fiche du sujet (bloc 02-B).
 * Les données fictives (conditions d'accès, infos pratiques) sont signalées comme telles.
 */
export default async function UniversityPage({ params }: PageProps<"/destinations/[slug]">) {
  const { slug } = await params
  const { universities, university } = await findUniversity(slug)

  if (!universities) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <h1>Destination</h1>
        <p className="mt-4 text-muted-foreground">
          Les destinations sont momentanément indisponibles. Réessayez dans quelques instants.
        </p>
      </div>
    )
  }
  if (!university) notFound()

  const photos = (university.photos ?? []).map(toPhoto)
  const modules = [...(university.modules ?? [])].sort((a, b) => a.name.localeCompare(b.name, "fr"))
  const totalCredits = modules.reduce((sum, module) => sum + module.ECTS, 0)
  const costs = [
    { label: "Logement (loyer et charges)", value: university.costAccommodation },
    { label: "Alimentation", value: university.costFood },
    { label: "Transport (abonnement mensuel)", value: university.costTransport },
  ]

  return (
    <article className="mx-auto max-w-6xl px-4 py-10">
      <nav aria-label="Fil d’Ariane" className="text-sm">
        <ol role="list" className="flex flex-wrap gap-x-2 text-muted-foreground">
          <li>
            <Link href="/destinations" className="link">
              Destinations
            </Link>
            <span aria-hidden="true"> ›</span>
          </li>
          <li aria-current="page">{university.name}</li>
        </ol>
      </nav>

      <header className="mt-4">
        <h1>{university.name}</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          {university.city}, {countryLabel(university.country)} · {CONTINENT_LABELS[university.continent]}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href={`/etudiant/voeux?ajout=${university.id}`} className={buttonVariants()}>
            Ajouter à mes vœux
          </Link>
          <Link href="/destinations" className={buttonVariants({ variant: "outline" })}>
            Retour à la carte et à la liste
          </Link>
          <AdminEditLink id={university.id} name={university.name} />
        </div>
      </header>

      {photos.length > 0 && (
        <section aria-labelledby="photos-titre" className="mt-10">
          <h2 id="photos-titre" className="sr-only">
            Photos
          </h2>
          <ul role="list" className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {photos.map((photo, index) => (
              <li key={photo.src} className="flex flex-col overflow-hidden rounded-xl border border-border">
                <p className="px-4 py-2 text-sm font-semibold">{index === 0 ? "Le campus" : "La ville"}</p>
                <DestinationPhoto photo={photo} placeholderLabel={university.city} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-10">
          <section aria-labelledby="presentation-titre">
            <h2 id="presentation-titre">Présentation</h2>
            <p className="mt-4 text-lg">{university.description}</p>
            <p className="mt-4">
              <strong>Langue des cours pour les étudiants en échange :</strong> {languageLabel(university.language)}
            </p>
          </section>

          {modules.length > 0 && (
            <section aria-labelledby="modules-titre">
              <h2 id="modules-titre">
                Modules proposés <FictionBadge />
              </h2>
              <p className="mt-2 text-muted-foreground">
                Modules ouverts aux étudiants en échange, {totalCredits} crédits ECTS au total (voir le{" "}
                <Link href="/aide#glossaire" className="link">
                  glossaire
                </Link>
                ).
              </p>
              <ul role="list" className="mt-4 space-y-4">
                {modules.map((module) => (
                  <li key={module.id} className="rounded-xl border border-border p-4">
                    <h3 className="text-base">{module.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Code {module.code}, {module.ECTS} crédits ECTS
                    </p>
                    <p className="mt-2">{module.description}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="cout-titre">
            <h2 id="cout-titre">Coût de la vie</h2>
            <p className="mt-2 text-muted-foreground">Estimation mensuelle pour une personne, en euros.</p>
            <table className="mt-4 w-full border-collapse text-left">
              <caption className="sr-only">Coût de la vie mensuel estimé à {university.city}</caption>
              <tbody>
                {costs.map((cost) => (
                  <tr key={cost.label} className="border-b border-border">
                    <th scope="row" className="py-2 pr-4 font-normal">
                      {cost.label}
                    </th>
                    <td className="py-2 text-right whitespace-nowrap">
                      {cost.value === null ? "Non renseigné" : formatEuros(cost.value)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" className="py-2 pr-4">
                    Total par mois
                  </th>
                  <td className="py-2 text-right font-semibold whitespace-nowrap">
                    {university.totalMonthlyCost === null ? "Non renseigné" : formatEuros(university.totalMonthlyCost)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </section>

          {university.sources && university.sources.length > 0 && (
            <section aria-labelledby="sources-titre">
              <h2 id="sources-titre">Sources</h2>
              <ul role="list" className="mt-4 space-y-2">
                {university.sources.map((source) => (
                  <li key={source.url}>
                    <a href={source.url} className="link">
                      {source.title}
                    </a>{" "}
                    <span className="text-muted-foreground">
                      ({source.fields.map((field) => SOURCE_FIELD_LABELS[field]).join(", ")}, consulté le{" "}
                      {dateFormatter.format(new Date(source.accessedAt))})
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside aria-label="Conditions et infos pratiques" className="space-y-6">
          <section aria-labelledby="conditions-titre" className="rounded-xl border border-border p-5">
            <h2 id="conditions-titre" className="text-xl">
              Conditions d’accès <FictionBadge />
            </h2>
            <dl className="mt-4 space-y-3">
              <div>
                <dt className="font-semibold">Places</dt>
                <dd>{university.placesAvailable}</dd>
              </div>
              <div>
                <dt className="font-semibold">GPA minimum</dt>
                <dd>{decimal.format(university.minGpa)} sur 4</dd>
              </div>
              <div>
                <dt className="font-semibold">Niveau d’anglais minimum</dt>
                <dd>{englishLevelLabel(university.requiredEnglishLevelType, university.requiredEnglishLevelScore)}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="pratique-titre" className="rounded-xl border border-border p-5">
            <h2 id="pratique-titre" className="text-xl">
              Infos pratiques <FictionBadge />
            </h2>
            <dl className="mt-4 space-y-3">
              <div>
                <dt className="font-semibold">Durée du séjour</dt>
                <dd>{university.durationMonths} mois</dd>
              </div>
              <div>
                <dt className="font-semibold">Période</dt>
                <dd>
                  Du {dateFormatter.format(new Date(university.periodStart))} au{" "}
                  {dateFormatter.format(new Date(university.periodEnd))}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Frais de scolarité</dt>
                <dd>
                  {university.fees === null ? "Non renseigné" : university.fees === 0 ? "Aucun" : formatEuros(university.fees)}
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </article>
  )
}
