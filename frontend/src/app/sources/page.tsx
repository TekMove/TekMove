import type { Metadata } from "next"
import { Suspense } from "react"

import { getUniversities } from "@/lib/api"
import { CONTINENT_LABELS, countryLabel, licenseUrl, photoSource } from "@/lib/destinations"
import { FICTIVE_NOTICE } from "@/lib/constants"
import type { ApiContinent, ApiSourceField, ApiUniversity } from "@/lib/types"

export const metadata: Metadata = {
  title: "Sources des données",
  description:
    "D’où viennent les données des universités partenaires, ce qui est réel et ce qui est fictif, et les crédits des photos.",
}

/* Ce tableau reprend la fiche université du sujet : nature de chaque rubrique. */
const DATA_NATURE = [
  { rubric: "Identité", content: "Nom, ville, pays, coordonnées GPS", nature: "Réel, sourcé" },
  { rubric: "Photos", content: "Campus et ville, sous licence libre, avec auteur et licence", nature: "Réel, crédité" },
  { rubric: "Descriptif", content: "Présentation, domaines, langue d’enseignement, vie locale", nature: "Réel, rédigé par l’équipe à partir de sources" },
  { rubric: "Coût de la vie", content: "Logement, alimentation, transport, estimation mensuelle", nature: "Estimation réelle, sourcée" },
  { rubric: "Modules proposés", content: "Intitulé, code, description et crédits ECTS des modules ouverts aux étudiants en échange", nature: "Fictif" },
  { rubric: "Conditions d’accès", content: "Nombre de places, GPA minimum, niveau d’anglais minimum", nature: "Fictif" },
  { rubric: "Infos pratiques", content: "Durée du séjour, période, frais éventuels", nature: "Fictif" },
]

const FIELD_LABELS: Record<ApiSourceField, string> = {
  IDENTITY: "identité",
  COORDINATES: "coordonnées",
  DESCRIPTION: "descriptif",
  COST_OF_LIVING: "coût de la vie",
}

const CONTINENT_ORDER: ApiContinent[] = [
  "EUROPE",
  "ASIA",
  "AFRICA",
  "NORTH_AMERICA",
  "SOUTH_AMERICA",
  "OCEANIA",
]

const dateFormatter = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" })

function UniversitySources({ university }: { university: ApiUniversity }) {
  const sources = university.sources ?? []
  const photos = university.photos ?? []

  return (
    <li className="rounded-xl border border-border p-4">
      <h4 className="text-base">
        {university.name}{" "}
        <span className="font-normal text-muted-foreground">
          ({university.city}, {countryLabel(university.country)})
        </span>
      </h4>

      {sources.length > 0 ? (
        <ul role="list" className="mt-2 space-y-1">
          {sources.map((source) => (
            <li key={source.url}>
              <a href={source.url} className="link">
                {source.title}
              </a>{" "}
              <span className="text-muted-foreground">
                ({source.fields.map((field) => FIELD_LABELS[field]).join(", ")}, consulté le{" "}
                {dateFormatter.format(new Date(source.accessedAt))})
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted-foreground">Sources en cours de saisie.</p>
      )}

      {photos.map((photo, index) => {
        const url = photo.license ? licenseUrl(photo.license) : undefined
        const { sourceUrl, sourceName } = photoSource(photo)
        return (
          <p key={photo.id} className="mt-2 text-sm">
            {/* Convention du jeu de données : photos[0] = campus, photos[1] = ville */}
            {index === 0 ? "Photo du campus" : "Photo de la ville"} : {photo.author ?? "auteur inconnu"},{" "}
            {url ? (
              <a href={url} className="link">
                {photo.license}
              </a>
            ) : (
              (photo.license ?? "licence non précisée")
            )}
            , via{" "}
            <a href={sourceUrl} className="link">
              {sourceName}
            </a>
          </p>
        )
      })}
    </li>
  )
}

async function SourcesByUniversity() {
  const universities = await getUniversities()

  if (!universities) {
    return (
      <p className="mt-4 text-muted-foreground">
        La liste des sources est momentanément indisponible. Réessayez dans quelques instants.
      </p>
    )
  }

  return (
    <div className="mt-6 space-y-10">
      {CONTINENT_ORDER.map((continent) => {
        const group = universities.filter((u) => u.continent === continent)
        if (group.length === 0) return null
        return (
          <section key={continent} aria-labelledby={`continent-${continent}`}>
            <h3 id={`continent-${continent}`}>
              {CONTINENT_LABELS[continent]}{" "}
              <span className="font-normal text-muted-foreground">({group.length})</span>
            </h3>
            <ul role="list" className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {group.map((university) => (
                <UniversitySources key={university.id} university={university} />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

export default function SourcesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14">
      <h1>Sources des données</h1>
      <p className="mt-4 max-w-3xl text-lg text-muted-foreground">
        {FICTIVE_NOTICE}. ECCSYS est une école fictive : les universités sont réelles, mais aucun
        accord d’échange n’existe. Cette page indique, pour chaque donnée, si elle est réelle ou
        fictive, et d’où elle vient.
      </p>

      <section aria-labelledby="reel-fictif" className="mt-12">
        <h2 id="reel-fictif">Ce qui est réel, ce qui est fictif</h2>
        <div className="relative mt-6 overflow-x-auto" role="region" tabIndex={0} aria-labelledby="reel-fictif">
          <table className="w-full min-w-[36rem] border-collapse text-left">
            <caption className="sr-only">Nature des données de chaque rubrique d’une fiche université</caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-2 pr-4">Rubrique</th>
                <th scope="col" className="py-2 pr-4">Contenu</th>
                <th scope="col" className="py-2">Nature</th>
              </tr>
            </thead>
            <tbody>
              {DATA_NATURE.map((row) => (
                <tr key={row.rubric} className="border-b border-border">
                  <th scope="row" className="py-2 pr-4 font-semibold">{row.rubric}</th>
                  <td className="py-2 pr-4">{row.content}</td>
                  <td className="py-2">{row.nature}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="mt-6 max-w-3xl list-disc space-y-2 pl-5">
          <li>
            Les données fictives restent cohérentes : une université très sélective a peu de places
            et des seuils élevés.
          </li>
          <li>
            Les modules proposés sont inventés : ils ne reprennent pas le catalogue réel des universités.
          </li>
          <li>
            Les 1000 étudiants sont générés automatiquement : aucune donnée personnelle réelle n’est
            utilisée.
          </li>
          <li>
            Aucun logo d’université n’est affiché (ce sont des marques déposées). Les photos sont sous
            licence libre ou dans le domaine public : l’auteur, la licence et la page source de chacune
            sont indiqués plus bas.
          </li>
        </ul>
      </section>

      <section aria-labelledby="illustrations" className="mt-12">
        <h2 id="illustrations">Illustrations du site</h2>
        <p className="mt-4 max-w-3xl">
          La carte du monde en points de l’accueil est dessinée à partir des données de{" "}
          <a href="https://www.naturalearthdata.com/" className="link">
            Natural Earth
          </a>{" "}
          (domaine public). Le fond de la carte des destinations vient d’
          <a href="https://www.openstreetmap.org/copyright" className="link">
            OpenStreetMap
          </a>{" "}
          (© contributeurs OpenStreetMap, licence ODbL), affiché avec la bibliothèque libre{" "}
          <a href="https://leafletjs.com/" className="link">
            Leaflet
          </a>
          .
        </p>
      </section>

      <section aria-labelledby="par-universite" className="mt-12">
        <h2 id="par-universite">Sources et crédits photo par université</h2>
        <Suspense fallback={<p className="mt-4 text-muted-foreground">Chargement des sources…</p>}>
          <SourcesByUniversity />
        </Suspense>
      </section>
    </div>
  )
}
