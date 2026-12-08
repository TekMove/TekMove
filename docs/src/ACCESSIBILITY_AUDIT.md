# Audit d'accessibilité

Ce document décrit les contrôles d'accessibilité en place sur le site web TekMove : ceux qui tournent en intégration continue (CI), et les mesures d'accessibilité du code qu'ils vérifient.

Le référentiel est le niveau **AA** des [WCAG 2.2](https://www.w3.org/TR/WCAG22/), transposé en France par le [RGAA](https://accessibilite.numerique.gouv.fr/). La synthèse publique est la déclaration d'accessibilité du site, page `/accessibilite` ([`frontend/src/app/accessibilite/page.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/accessibilite/page.tsx)).

## Vue d'ensemble

| Contrôle | Outil | Workflow | Déclencheur | Effet d'un problème |
|---|---|---|---|---|
| [Analyse des pages](#analyse-des-pages-github-accessibility-scanner) | GitHub Accessibility Scanner (moteur axe-core) | `frontend-accessibility.yml` | Push sur `main` | Une issue GitHub par règle non respectée |
| [Contrastes de la charte](#contrastes-de-la-charte) | `npm run check:contrast` | `frontend-ci.yml` | Pull request, push sur `main` et `dev` | Le job échoue |
| [Tests des composants](#tests-des-composants) | Vitest et Testing Library | `frontend-ci.yml` | Pull request, push sur `main` et `dev` | Le job échoue |
| [Lint](#lint) | ESLint, règles `jsx-a11y` | `frontend-ci.yml` | Pull request, push sur `main` et `dev` | Un avertissement dans le log (le job n'échoue pas) |

## Analyse des pages (GitHub Accessibility Scanner)

**Workflow :** [`.github/workflows/frontend-accessibility.yml`](https://github.com/TekMove/TekMove/blob/main/.github/workflows/frontend-accessibility.yml)

Le [GitHub Accessibility Scanner](https://github.com/github/accessibility-scanner) ouvre les pages dans un vrai navigateur et les analyse avec axe-core : libellés des champs et des boutons, textes alternatifs, rôles et attributs ARIA, contrastes, hiérarchie des titres, langue de la page…

### Déroulement

1. **Démarrage de la plateforme.** Le workflow crée le `.env` à partir des secrets et variables de l'environnement GitHub `Deploy-Main-Proxmox`, puis lance la plateforme complète avec [`docker-compose.ci.yml`](https://github.com/TekMove/TekMove/blob/main/docker-compose.ci.yml) (base de données, back-end, front-end et nginx) et attend qu'elle soit prête (`--wait`). Les images du back-end et du front-end sont celles publiées sur GHCR avec l'étiquette `dev`.
2. **Diagnostic.** Il affiche l'état des conteneurs, leurs 100 dernières lignes de log, et la réponse de `http://localhost/`.
3. **Analyse.** Le scanner ouvre chaque page, attend que sa balise `<main>` soit affichée, puis l'analyse.

### Pages analysées

| Page | URL |
|---|---|
| Accueil | `/` |
| Destinations (carte et liste) | `/destinations` |
| Fiche d'une université | `/destinations/sorbonne-universite` |
| Sources des données | `/sources` |
| Aide et glossaire | `/aide` |
| Déclaration d'accessibilité | `/accessibilite` |

Le scanner ne se connecte pas : la page de connexion et les espaces étudiant et administration ne sont pas analysés. Pour ajouter une page, compléter `url_configs` dans le workflow.

### Résultats

Les résultats sont des **issues GitHub** dans le dépôt `TekMove/TekMove` :

| Réglage | Valeur | Effet |
|---|---|---|
| `group_by`, `open_grouped_issues` | `rule`, `true` | Une issue par règle axe non respectée, qui regroupe toutes les pages et tous les éléments concernés |
| `include_screenshots` | `true` | L'issue contient une capture d'écran de la page |
| `cache_key` | `cached_results-tekmove.json` | Les résultats précédents sont gardés : une règle déjà signalée n'ouvre pas une deuxième issue |
| `file_best_practice_issues`, `file_experimental_issues` | `false` | Seules les règles WCAG sont signalées, pas les bonnes pratiques ni les règles expérimentales d'axe |
| `skip_copilot_assignment` | `true` | Les issues ne sont pas assignées automatiquement à Copilot |

Une issue se corrige comme un bug : on corrige le code, puis le push suivant sur `main` refait l'analyse.

## Contrastes de la charte

**Commande :** `npm run check:contrast` (dans `frontend/`) · **Script :** [`frontend/scripts/check-contrast.mjs`](https://github.com/TekMove/TekMove/blob/main/frontend/scripts/check-contrast.mjs) · **Workflow :** `frontend-ci.yml`, étape « Check color contrast (WCAG 2.2 AA) »

Le script lit les couleurs de la charte directement dans [`frontend/src/app/globals.css`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/globals.css) (variables du bloc `:root`, et du bloc `.on-navy` pour les sections sur fond marine), puis calcule le contraste de chaque paire de couleurs utilisée par le site :

- **texte :** au moins 4,5:1 (WCAG 1.4.3) ;
- **composants d'interface** (bordures de champ, anneau de focus, marqueurs de la carte) : au moins 3:1 (WCAG 1.4.11).

Il vérifie 34 paires, toutes conformes. Si une couleur de `globals.css` change et fait passer une paire sous son seuil, le script sort en erreur et la CI échoue.

## Tests des composants

**Commande :** `npm run test:coverage` (dans `frontend/`) · **Workflow :** `frontend-ci.yml`, étape « Run tests with coverage »

Les tests du front (Vitest, Testing Library, jsdom) cherchent les éléments comme un lecteur d'écran : par leur **rôle** et leur **nom accessible** (`getByRole("button", { name: "…" })`, `getByLabelText("…")`). Un bouton sans nom, un champ sans libellé ou une image sans texte alternatif fait donc échouer le test qui l'utilise. La CI échoue aussi si la couverture passe sous 95 %.

Plusieurs tests vérifient directement des comportements d'accessibilité :

| Comportement vérifié | Tests |
|---|---|
| Le lien d'évitement mène au contenu principal (`#contenu`) | [`layout.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/layout/__tests__/layout.test.tsx) |
| Les erreurs de formulaire sont reliées à leur champ (`aria-invalid`, description accessible), et le récapitulatif des erreurs reçoit le focus | [`login-form.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/auth/__tests__/login-form.test.tsx), [`rule-editor.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/__tests__/rule-editor.test.tsx), [`criteria-manager.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/__tests__/criteria-manager.test.tsx), [`wishes-editor.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/student/__tests__/wishes-editor.test.tsx) |
| Carte : chaque épingle est un bouton nommé ; la fiche ouverte reçoit le focus, se ferme avec Échap et rend le focus à l'épingle ; le nombre de destinations est annoncé ; la vue Liste garde les mêmes filtres | [`destinations-explorer.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/map/__tests__/destinations-explorer.test.tsx) |
| Les vœux se réordonnent avec des boutons « Monter » et « Descendre », et l'enregistrement est annoncé | [`wishes-editor.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/student/__tests__/wishes-editor.test.tsx) |
| Les photos ont un texte alternatif ; les éléments décoratifs (illustrations, icônes) sont masqués aux lecteurs d'écran | [`destinations.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/destinations/__tests__/destinations.test.tsx), [`logo.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/brand/__tests__/logo.test.tsx), [`criteria-manager.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/__tests__/criteria-manager.test.tsx) |
| Les chargements sont annoncés | [`layout.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/layout/__tests__/layout.test.tsx), [`wishes-editor.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/student/__tests__/wishes-editor.test.tsx) |
| La page courante est signalée dans la navigation | [`layout.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/layout/__tests__/layout.test.tsx) |

La façon d'écrire ces tests est décrite dans le [README du front](https://github.com/TekMove/TekMove/blob/main/frontend/README.md#écrire-un-test).

## Lint

**Commande :** `npm run lint` (dans `frontend/`) · **Workflow :** `frontend-ci.yml`, étape « Lint »

La configuration `eslint-config-next/core-web-vitals` active six règles du plugin `jsx-a11y` : `alt-text` (texte alternatif des images), et `aria-props`, `aria-proptypes`, `aria-unsupported-elements`, `role-has-required-aria-props`, `role-supports-aria-props` (attributs ARIA valides et adaptés au rôle). Ce sont des **avertissements** : ils s'affichent dans le log de la CI mais ne la font pas échouer.

## Mesures d'accessibilité du code

Les contrôles ci-dessus portent sur les mesures suivantes, en place dans le front :

| Mesure | Où |
|---|---|
| Lien d'évitement « Aller au contenu principal », vers la balise `<main id="contenu">` | [`skip-link.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/layout/skip-link.tsx), [`layout.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/layout.tsx) |
| Focus clavier toujours visible : anneau `outline` de 3 px (et non une ombre, pour rester visible en mode contraste élevé) | [`globals.css`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/globals.css), règle `:focus-visible` |
| Animations coupées si le système le demande | [`globals.css`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/globals.css), `@media (prefers-reduced-motion)` |
| Boutons de 44 px de haut | [`button.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/ui/button.tsx), classe `min-h-11` |
| Carte utilisable au clavier (épingles en boutons), et vue Liste équivalente | [`components/map/`](https://github.com/TekMove/TekMove/tree/main/frontend/src/components/map) |
| Formulaires : libellés visibles, erreurs reliées au champ, récapitulatif qui reçoit le focus | [`login-form.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/auth/login-form.tsx), éditeurs de l'administration et des vœux |
| Messages d'état annoncés aux lecteurs d'écran (`role="status"`, `aria-live`) | [`status.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/ui/status.tsx), [`page-loading.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/layout/page-loading.tsx) |

Les règles à suivre en écrivant du code sont dans la section « Accessibilité » du [README du front](https://github.com/TekMove/TekMove/blob/main/frontend/README.md#accessibilité-wcag-22-aa).

## Limites connues

| Limite | Détail |
|---|---|
| Couverture du scanner | Les pages qui demandent une connexion (connexion, espace étudiant, espace administration) ne sont pas analysées par le scanner. Leurs composants sont couverts par les tests du front. |
| Fond de la carte | Les tuiles OpenStreetMap sont des images : les noms de lieux ne sont pas lisibles par un lecteur d'écran. Les informations utiles sont dans les boutons des épingles et dans la vue Liste. |
| Confirmations de l'administration | Supprimer et publier utilisent la boîte de confirmation native du navigateur (`window.confirm`). |
| Grands tableaux sur mobile | La liste des destinations et les tableaux de l'administration défilent horizontalement dans leur cadre (exception prévue par le critère 1.4.10). |

## Lancer les contrôles en local

Dans `frontend/` :

```bash
npm run check:contrast   # contrastes de la charte
npm test                 # tests du front (npm run test:coverage pour le seuil de 95 %)
npm run lint             # lint, avec les règles jsx-a11y
```

Le GitHub Accessibility Scanner est une action GitHub : il ne tourne qu'en CI.
