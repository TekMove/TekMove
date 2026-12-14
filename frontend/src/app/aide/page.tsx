import type { Metadata } from "next"
import Link from "next/link"

import { ChevronDownIcon } from "@/components/ui/icons"
import { SCHOOL_NAME } from "@/lib/constants"
import { FAQ, GLOSSARY } from "@/lib/help"

export const metadata: Metadata = {
  title: "Aide et glossaire",
  description: `Guide pas à pas de la plateforme de mobilité ${SCHOOL_NAME} pour les étudiants et l’administration, questions fréquentes et glossaire.`,
}

const STUDENT_STEPS = [
  {
    title: "Explorer les destinations",
    text: "Ouvrez « Destinations » : les universités partenaires sont sur une carte du monde, ou dans une liste (bouton « Liste »). Filtrez par continent, pays, langue des cours, niveau d’anglais requis ou coût de la vie. Cliquez sur une épingle pour voir la fiche résumée.",
  },
  {
    title: "Consulter une fiche",
    text: "Chaque fiche présente l’université, la ville, le coût de la vie, les conditions d’accès (places, GPA et niveau d’anglais minimum), les dates, les photos et les sources. Les données marquées « Fictif » sont inventées pour le projet.",
  },
  {
    title: "Se connecter",
    text: "Cliquez sur « Se connecter » en haut de la page et saisissez l’adresse e-mail et le mot de passe fournis. Vous arrivez sur votre profil, avec votre dossier (GPA, anglais, vie associative).",
  },
  {
    title: "Saisir et modifier ses vœux",
    text: "Dans « Mes vœux », choisissez 5 universités, du vœu n° 1 (le plus souhaité) au vœu n° 5. Les boutons « Monter » et « Descendre » changent l’ordre. Depuis une fiche, « Ajouter à mes vœux » place l’université dans la première case libre. Pensez à cliquer sur « Enregistrer mes vœux ».",
  },
  {
    title: "Comprendre son résultat",
    text: "Après la publication, « Mon résultat » indique votre affectation et explique chaque vœu : obtenu, non obtenu (avec le motif) ou non examiné parce qu’un vœu mieux classé a été obtenu.",
  },
]

const ADMIN_STEPS = [
  {
    title: "Gérer les universités",
    text: "Dans « Universités », « Ajouter une université » et « Modifier » ouvrent un formulaire : les champs marqués d’un astérisque sont obligatoires, et les changements sont visibles tout de suite sur le site. Les photos doivent être sous licence libre, avec leur page source, leur auteur et leur licence ; celles d’un moteur de recherche ou du site d’une université sont interdites. « Supprimer » est définitif : une fenêtre indique d’abord les simulations et les vœux concernés.",
  },
  {
    title: "Configurer les règles",
    text: "« Règles » liste les configurations. « Modifier » permet de cocher les critères pris en compte, de régler leur poids, leurs seuils éliminatoires et les malus, d’ajouter des bonus et de classer les critères de départage. Chaque enregistrement crée une nouvelle version ; les anciennes restent dans l’historique.",
  },
  {
    title: "Ajouter un critère",
    text: "Dans « Critères », remplissez « Ajouter un critère » (nom, type, bornes), puis « Saisir les valeurs » : collez une ligne par étudiant, au format « e-mail;valeur ». Le critère apparaît ensuite dans l’éditeur de règles.",
  },
  {
    title: "Lancer et comparer des simulations",
    text: "Dans « Simulations », choisissez un algorithme (Gale-Shapley ou Boston), une configuration et une graine, puis « Lancer le tour 1 ». La page de la simulation montre les étudiants affectés à ce tour et propose de lancer le suivant, jusqu’à ce que chaque étudiant ait une place. Pour une comparaison « et si », lancez la seconde avec la population de la première, puis utilisez « Comparer » : les indicateurs et leurs écarts s’affichent côte à côte.",
  },
  {
    title: "Rejouer une affectation",
    text: "« Rejouer » recalcule une simulation avec les mêmes données, la même version des règles et la même graine, et vérifie que le résultat est identique.",
  },
  {
    title: "Publier les résultats",
    text: "« Publier » rend une simulation visible des étudiants et verrouille leurs vœux. Ce bouton apparaît une fois tous les tours lancés. Une seule simulation peut être publiée ; « Dépublier » rouvre les vœux.",
  },
  {
    title: "Lire les statistiques",
    text: "Le « Tableau de bord » donne le nombre d’étudiants et de places, et les destinations les plus demandées. Le détail d’une simulation montre la répartition par rang de vœu, le remplissage de chaque université et le résultat de chaque étudiant.",
  },
  {
    title: "Régénérer les étudiants",
    text: "Dans « Étudiants », choisissez le nombre, la graine et le scénario de tension (destinations surdemandées, cohorte faible en anglais…), cochez la confirmation, puis « Régénérer ». Les étudiants, leurs vœux et leurs résultats sont remplacés ; les règles et critères sont conservés.",
  },
]

const SECTIONS = [
  ["etudiants", "Guide pour les étudiants"],
  ["administration", "Guide pour l’administration"],
  ["faq", "Questions fréquentes"],
  ["glossaire", "Glossaire"],
  ["accessibilite", "Accessibilité"],
] as const

function Steps({ steps }: { steps: { title: string; text: string }[] }) {
  return (
    <ol className="mt-6 space-y-4">
      {steps.map((step, index) => (
        <li key={step.title} className="flex gap-4 rounded-xl border border-border p-5">
          <span aria-hidden="true" className="font-heading text-2xl font-bold text-primary-text">{index + 1}</span>
          <div className="min-w-0">
            <h3 className="text-lg">{step.title}</h3>
            <p className="mt-1">{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1>Aide et glossaire</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        Tout ce qu’il faut pour utiliser la plateforme sans aide, que vous soyez étudiant ou membre de
        l’administration.
      </p>

      <nav aria-labelledby="sommaire-aide" className="mt-8 rounded-xl border border-border bg-surface p-5">
        <h2 id="sommaire-aide" className="text-lg">Sommaire</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          {SECTIONS.map(([id, label]) => (
            <li key={id}><a href={`#${id}`} className="link">{label}</a></li>
          ))}
        </ol>
      </nav>

      <section id="etudiants" aria-labelledby="etudiants-titre" className="mt-12">
        <h2 id="etudiants-titre">Guide pour les étudiants</h2>
        <Steps steps={STUDENT_STEPS} />
      </section>

      <section id="administration" aria-labelledby="administration-titre" className="mt-12">
        <h2 id="administration-titre">Guide pour l’administration</h2>
        <Steps steps={ADMIN_STEPS} />
      </section>

      <section id="faq" aria-labelledby="faq-aide-titre" className="mt-12">
        <h2 id="faq-aide-titre">Questions fréquentes</h2>
        <div className="mt-6 space-y-3">
          {FAQ.map((item) => (
            <details key={item.question} className="group rounded-lg border border-border">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
                {item.question}
                <ChevronDownIcon className="size-5 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <p className="px-4 pb-4 text-muted-foreground">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="glossaire" aria-labelledby="glossaire-titre" className="mt-12">
        <h2 id="glossaire-titre">Glossaire</h2>
        <dl className="mt-6 divide-y divide-border rounded-xl border border-border">
          {GLOSSARY.map((entry) => (
            <div key={entry.term} className="grid grid-cols-1 gap-1 p-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4">
              <dt className="font-semibold">{entry.term}</dt>
              <dd>{entry.definition}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="accessibilite" aria-labelledby="accessibilite-titre" className="mt-12">
        <h2 id="accessibilite-titre">Accessibilité</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          <li>Tout le site s’utilise au clavier : Tab pour avancer, Maj + Tab pour reculer, Entrée ou Espace pour activer.</li>
          <li>Sur la carte, chaque épingle est un bouton ; le lien « Passer la carte » et la vue « Liste » offrent une alternative complète.</li>
          <li>Le site reste lisible au zoom de 200 % et sur téléphone, et réduit ses animations si votre système le demande.</li>
        </ul>
        <p className="mt-4">
          Niveau atteint, limites connues et actions prévues :{" "}
          <Link href="/accessibilite" className="link">déclaration d’accessibilité</Link>.
        </p>
      </section>
    </div>
  )
}
