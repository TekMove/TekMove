import type { Metadata } from "next"
import Link from "next/link"

import { FICTIVE_NOTICE, SCHOOL_FULL_NAME, SCHOOL_NAME } from "@/lib/constants"

export const metadata: Metadata = {
  title: "Déclaration d’accessibilité",
  description: `Niveau d’accessibilité de la plateforme de mobilité ${SCHOOL_NAME}, limites connues et actions prévues.`,
}

/*
 * Déclaration d'accessibilité (sujet, bloc 03-A), sur le modèle de la déclaration RGAA.
 * À METTRE À JOUR après chaque audit : date, résultats, limites et actions.
 */
const LAST_UPDATE = "17 novembre 2026"

const AUTOMATED_PAGES = [
  "Accueil",
  "Destinations (carte et liste)",
  "Fiche d’une université",
  "Sources des données",
  "Connexion",
  "Espace étudiant : profil, vœux, résultat",
  "Espace administration : tableau de bord, règles, critères, simulations, comparaison, étudiants",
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
          <li><a href="#actions" className="link">Actions prévues</a></li>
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
          La plateforme web est <strong>partiellement conforme</strong> : les tests automatiques ne relèvent
          aucune non-conformité, mais l’audit manuel complet (parcours au clavier et au lecteur d’écran)
          n’a pas encore été réalisé. L’application mobile n’a pas encore été évaluée.
        </p>
      </section>

      <section aria-labelledby="resultats" className="mt-10">
        <h2 id="resultats">Résultats des tests</h2>
        <h3 className="mt-6">Tests automatiques</h3>
        <p className="mt-2">
          Outil : <a href="https://github.com/dequelabs/axe-core" className="link">axe-core</a> (règles WCAG 2.0, 2.1 et 2.2, niveaux A et AA),
          lancé dans un navigateur Chromium. Résultat : <strong>aucune violation</strong> sur les pages suivantes :
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {AUTOMATED_PAGES.map((page) => <li key={page}>{page}</li>)}
        </ul>
        <p className="mt-4">
          Contrôles complémentaires sur ces pages : aucune perte de contenu ni défilement horizontal à
          360 px de large, au zoom de 200 % et avec le texte seul agrandi à 200 % ; contrastes des couleurs
          de la charte vérifiés (34 paires conformes, texte courant au moins 4,5:1).
        </p>
        <h3 className="mt-6">Tests manuels</h3>
        <p className="mt-2">
          À réaliser : parcours complet au clavier seul, puis au lecteur d’écran (NVDA avec Firefox sous
          Windows, VoiceOver avec Safari sous macOS et iOS), sur le web et sur l’application mobile.
        </p>
      </section>

      <section aria-labelledby="fonctionnalites" className="mt-10">
        <h2 id="fonctionnalites">Fonctionnalités d’accessibilité</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          <li>Lien d’évitement « Aller au contenu » en début de page, et focus clavier toujours visible.</li>
          <li>
            Carte des destinations utilisable au clavier : chaque université est un bouton (Tab, puis Entrée
            ou Espace), un lien permet de passer la carte, et une <strong>vue Liste</strong> présente les mêmes
            informations avec les mêmes filtres.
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
          <li><strong>Application mobile :</strong> pas encore évaluée.</li>
        </ul>
      </section>

      <section aria-labelledby="actions" className="mt-10">
        <h2 id="actions">Actions prévues</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5">
          <li>Audit manuel au clavier et au lecteur d’écran (NVDA, VoiceOver) de toutes les pages du web.</li>
          <li>Audit complémentaire avec Lighthouse et WAVE, et intégration des tests axe à l’intégration continue.</li>
          <li>Audit de l’application mobile : VoiceOver, tailles de texte dynamiques, zones tactiles de 44 pt.</li>
          <li>Mise à jour de cette déclaration avec les résultats et le taux de conformité.</li>
        </ol>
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
