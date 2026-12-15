import type { Metadata } from "next"
import Link from "next/link"

import { FICTIVE_NOTICE, SCHOOL_FULL_NAME, SCHOOL_NAME } from "@/lib/constants"

export const metadata: Metadata = {
  title: "Déclaration d’accessibilité",
  description: `Niveau d’accessibilité de la plateforme de mobilité ${SCHOOL_NAME}, limites connues et actions prévues.`,
}

/*
 * Déclaration d'accessibilité (sujet, bloc 03-A), sur le modèle de la déclaration RGAA.
 * À METTRE À JOUR quand les contrôles changent : date, résultats et limites.
 */
const LAST_UPDATE = "15 décembre 2026"

/* Compte rendu détaillé de l'audit, dans la documentation mdbook (docs/src/ACCESSIBILITY_AUDIT.md) */
const AUDIT_REPORT_URL = "/mdbook/ACCESSIBILITY_AUDIT.html"

/* Pages analysées à chaque mise en production par le scanner de l'intégration continue */
const CI_SCANNED_PAGES = [
  "Accueil",
  "Destinations",
  "Fiche d’une université",
  "Sources des données",
  "Aide et glossaire",
  "Déclaration d’accessibilité",
]

export default function AccessibilityPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1>Déclaration d’accessibilité</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        {SCHOOL_FULL_NAME} ({SCHOOL_NAME}) s’engage à rendre sa plateforme de mobilité internationale
        accessible à toutes et à tous, y compris aux personnes en situation de handicap visuel, moteur,
        auditif ou cognitif. {FICTIVE_NOTICE} : {SCHOOL_NAME} est une école fictive.
      </p>
      <p className="mt-2 text-sm text-muted-foreground">Dernière mise à jour : {LAST_UPDATE}.</p>

      <nav aria-labelledby="sommaire" className="mt-8 rounded-xl border border-border bg-surface p-5">
        <h2 id="sommaire" className="text-lg">Sommaire</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li><a href="#conformite" className="link">État de conformité</a></li>
          <li><a href="#resultats" className="link">Résultats des tests</a></li>
          <li><a href="#fonctionnalites" className="link">Fonctionnalités d’accessibilité</a></li>
          <li><a href="#limites" className="link">Limites connues</a></li>
          <li><a href="#contact" className="link">Signaler un problème</a></li>
        </ol>
      </nav>

      <section aria-labelledby="conformite" className="mt-10">
        <h2 id="conformite">État de conformité</h2>
        <p className="mt-4">
          Le référentiel visé est le niveau <strong>AA</strong> des{" "}
          <a href="https://www.w3.org/TR/WCAG22/" className="link" lang="en">Web Content Accessibility Guidelines (WCAG) 2.2</a>, transposé en
          France par le{" "}
          <a href="https://accessibilite.numerique.gouv.fr/" className="link">RGAA</a>.
        </p>
        <p className="mt-4 rounded-lg border-2 border-navy p-4">
          La plateforme est <strong>partiellement conforme</strong> : sa conformité est vérifiée par des
          contrôles automatiques et par un audit manuel du site au clavier. Le site est conçu pour être
          compatible avec les lecteurs d’écran, mais il n’a pas été testé avec un lecteur d’écran réel.
          L’application iOS n’a pas fait l’objet d’un audit manuel.
        </p>
      </section>

      <section aria-labelledby="resultats" className="mt-10">
        <h2 id="resultats">Résultats des tests</h2>
        <p className="mt-4">
          Le détail de ces contrôles est dans le{" "}
          <a href={AUDIT_REPORT_URL} className="link">compte rendu d’audit d’accessibilité</a>.
        </p>
        <h3 className="mt-6">Analyse des pages</h3>
        <p className="mt-2">
          À chaque mise en production, le{" "}
          <a href="https://github.com/github/accessibility-scanner" className="link" lang="en">GitHub Accessibility Scanner</a>{" "}
          (moteur axe-core, règles WCAG) analyse les pages publiques suivantes et ouvre un ticket pour
          chaque règle non respectée :
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {CI_SCANNED_PAGES.map((page) => <li key={page}>{page}</li>)}
        </ul>
        <h3 className="mt-6">Contrastes</h3>
        <p className="mt-2">
          À chaque modification du code, un script vérifie les contrastes des couleurs de la charte :
          34 paires conformes, texte courant au moins 4,5:1, composants d’interface au moins 3:1.
        </p>
        <h3 className="mt-6">Tests des composants</h3>
        <p className="mt-2">
          À chaque modification du code, les tests de l’interface trouvent les éléments par leur rôle et
          leur nom accessible, comme un lecteur d’écran. Ils vérifient aussi le lien d’évitement, les
          erreurs de formulaire reliées à leur champ, le placement du focus et l’utilisation de la carte
          au clavier.
        </p>
        <h3 className="mt-6">Audit manuel au clavier</h3>
        <p className="mt-2">
          Le 15 décembre 2026, les 22 pages du site ont été parcourues au clavier, sans souris : aucun piège
          au clavier, et un focus visible sur chaque élément. Les informations transmises aux lecteurs
          d’écran (rôles, noms, descriptions) ont été contrôlées dans le navigateur.
        </p>
      </section>

      <section aria-labelledby="fonctionnalites" className="mt-10">
        <h2 id="fonctionnalites">Fonctionnalités d’accessibilité</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          <li>Lien d’évitement « Aller au contenu » en début de page, et focus clavier toujours visible.</li>
          <li>
            Carte des destinations utilisable au clavier : chaque université est un bouton (Tab, puis Entrée
            ou Espace), les commandes et les filtres sont placés avant la carte, et une <strong>vue Liste</strong>
            présente les mêmes informations avec les mêmes filtres.
          </li>
          <li>Titres hiérarchisés, régions nommées, tableaux avec en-têtes de lignes et de colonnes.</li>
          <li>Texte alternatif sur chaque photo ; les illustrations décoratives sont ignorées des lecteurs d’écran.</li>
          <li>
            Formulaires avec libellés visibles ; erreurs explicites, reliées au champ concerné, avec une
            suggestion de correction et un récapitulatif qui reçoit le focus.
          </li>
          <li>L’information n’est jamais portée par la couleur seule (badges « Fictif », issues des vœux, simulation publiée).</li>
          <li>Animations réduites si vous l’avez demandé dans votre système (<span lang="en">prefers-reduced-motion</span>).</li>
          <li>Cibles cliquables d’au moins 24 × 24 px, boutons de 44 px de haut.</li>
        </ul>
      </section>

      <section aria-labelledby="limites" className="mt-10">
        <h2 id="limites">Limites connues</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          <li>
            <strong>Fond de la carte :</strong> les tuiles OpenStreetMap sont des images (noms de lieux dans
            la langue locale, non lisibles par un lecteur d’écran). Les informations utiles sont reprises dans
            les boutons des épingles et dans la vue Liste.
          </li>
          <li>
            <strong>Langue :</strong> les noms des universités sont donnés dans leur langue d’origine, sans
            changement de langue signalé aux lecteurs d’écran.
          </li>
          <li>
            <strong>Grands tableaux sur mobile :</strong> la liste des destinations et les tableaux de
            l’administration défilent horizontalement dans leur cadre (exception prévue par le critère 1.4.10).
          </li>
          <li>
            <strong>Confirmations :</strong> certaines actions de l’administration (supprimer, publier)
            utilisent la boîte de confirmation native du navigateur.
          </li>
          <li>
            <strong>Pages connectées :</strong> l’analyse des pages ne couvre pas la connexion ni les espaces
            étudiant et administration ; leurs composants sont couverts par les tests de l’interface.
          </li>
        </ul>
      </section>

      <section aria-labelledby="contact" className="mt-10">
        <h2 id="contact">Signaler un problème</h2>
        <p className="mt-4">
          Si vous ne pouvez pas accéder à un contenu ou à un service, signalez-le à l’équipe du projet en
          décrivant le problème rencontré : la page, l’action tentée, le matériel et les logiciels utilisés
          (navigateur, lecteur d’écran). Projet pédagogique : il n’existe pas d’autre service à contacter.
        </p>
        <p className="mt-4">
          Consultez aussi l’<Link href="/aide" className="link">aide et le glossaire</Link>.
        </p>
      </section>
    </div>
  )
}
