# Audit d'accessibilité

Ce document décrit les contrôles d'accessibilité en place sur le site web TekMove : ceux qui tournent en intégration continue (CI), l'[audit manuel](#audit-manuel), et les [fonctionnalités d'accessibilité](#fonctionnalités-daccessibilité) du site.

Pour savoir comment tester une page et quelles règles suivre en codant, voir le [Guide d'accessibilité web](./ACCESSIBILITY_GUIDE.md).

Le référentiel est le niveau **AA** des [WCAG 2.2](https://www.w3.org/TR/WCAG22/), transposé en France par le [RGAA](https://accessibilite.numerique.gouv.fr/). La synthèse publique est la déclaration d'accessibilité du site, page `/accessibilite` ([`frontend/src/app/accessibilite/page.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/accessibilite/page.tsx)).

## Vue d'ensemble

| Contrôle | Outil | Workflow | Déclencheur | Effet d'un problème |
|---|---|---|---|---|
| [Analyse des pages](#analyse-des-pages-github-accessibility-scanner) | GitHub Accessibility Scanner (moteur axe-core) | `frontend-accessibility.yml` | Push sur `main` | Une issue GitHub par règle non respectée |
| [Contrastes de la charte](#contrastes-de-la-charte) | `npm run check:contrast` | `frontend-ci.yml` | Pull request, push sur `main` et `dev` | Le job échoue |
| [Tests des composants](#tests-des-composants) | Vitest et Testing Library | `frontend-ci.yml` | Pull request, push sur `main` et `dev` | Le job échoue |
| [Parcours de bout en bout](#parcours-de-bout-en-bout) | Playwright et axe-core | `e2e.yml` | Pull request, push sur `main` et `dev` | Le job échoue |
| [Lint](#lint) | ESLint, règles `jsx-a11y` | `frontend-ci.yml` | Pull request, push sur `main` et `dev` | Un avertissement dans le log (le job n'échoue pas) |
| [Audit manuel](#audit-manuel) | Clavier et arbre d'accessibilité du navigateur | Aucun | À la main | Une correction à faire |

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
| Les erreurs de formulaire sont reliées à leur champ (`aria-invalid`, description accessible), et le récapitulatif des erreurs reçoit le focus | [`login-form.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/auth/__tests__/login-form.test.tsx), [`rule-editor.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/__tests__/rule-editor.test.tsx), [`criteria-manager.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/__tests__/criteria-manager.test.tsx), [`university-editor.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/__tests__/university-editor.test.tsx), [`wishes-editor.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/student/__tests__/wishes-editor.test.tsx) |
| Carte : chaque épingle est un bouton nommé ; la fiche ouverte reçoit le focus, se ferme avec Échap et rend le focus à l'épingle ; le nombre de destinations est annoncé ; la vue Liste garde les mêmes filtres | [`destinations-explorer.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/map/__tests__/destinations-explorer.test.tsx) |
| Les vœux se réordonnent avec des boutons « Monter » et « Descendre », et l'enregistrement est annoncé | [`wishes-editor.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/student/__tests__/wishes-editor.test.tsx) |
| Les photos ont un texte alternatif ; les éléments décoratifs (illustrations, icônes) sont masqués aux lecteurs d'écran | [`destinations.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/destinations/__tests__/destinations.test.tsx), [`logo.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/brand/__tests__/logo.test.tsx), [`criteria-manager.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/__tests__/criteria-manager.test.tsx) |
| Les chargements sont annoncés | [`layout.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/layout/__tests__/layout.test.tsx), [`wishes-editor.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/student/__tests__/wishes-editor.test.tsx) |
| La page courante est signalée dans la navigation | [`layout.test.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/layout/__tests__/layout.test.tsx) |

La façon d'écrire ces tests est décrite dans le [README du front](https://github.com/TekMove/TekMove/blob/main/frontend/README.md#écrire-un-test).

## Parcours de bout en bout

**Commande :** `npm run test:e2e` (dans `frontend/`) · **Workflow :** `e2e.yml`

Les tests de bout en bout jouent des parcours dans un vrai navigateur, avec un compte connecté. Ils analysent avec axe-core (règles WCAG 2.2 A et AA) des pages que le scanner ne peut pas ouvrir :

- la liste des universités de l'administration ;
- le formulaire d'une université, vide avec ses erreurs, puis enregistré ;
- la page d'une simulation, après son premier tour ;
- le résultat d'un étudiant.

Ils vérifient aussi que le focus va sur le récapitulatif des erreurs d'un formulaire, et sur le bilan de chaque tour lancé.

## Lint

**Commande :** `npm run lint` (dans `frontend/`) · **Workflow :** `frontend-ci.yml`, étape « Lint »

La configuration `eslint-config-next/core-web-vitals` active six règles du plugin `jsx-a11y` : `alt-text` (texte alternatif des images), et `aria-props`, `aria-proptypes`, `aria-unsupported-elements`, `role-has-required-aria-props`, `role-supports-aria-props` (attributs ARIA valides et adaptés au rôle). Ce sont des **avertissements** : ils s'affichent dans le log de la CI mais ne la font pas échouer.

## Audit manuel

| Partie | État | Date |
|---|---|---|
| [Au clavier](#au-clavier) | Fait | 15 décembre 2026 |
| [Compatibilité avec les lecteurs d'écran](#compatibilité-avec-les-lecteurs-décran) | Vérifiée dans le code et l'arbre d'accessibilité, sans lecteur d'écran réel | 15 décembre 2026 |

### Méthode

L'audit a été mené avec Claude Code sur la plateforme des tests de bout en bout (Chromium 156, fenêtre de 1280 × 720). De vraies frappes de touches ont été envoyées au navigateur par un script, sans souris, et l'élément qui avait le focus a été relevé après chaque frappe.

- **Pages :** les 22 pages du site (7 publiques, 3 de l'espace étudiant, 12 de l'administration), parcourues avec Tab du début à la fin.
- **Parcours :** connexion avec erreurs, carte et filtres, classement des vœux, critères, règles, simulations (lancer, publier, supprimer), universités (rechercher, ajouter, supprimer).
- **Affichage :** 14 pages à 320 px de large et à l'équivalent d'un zoom de 200 %, avec l'espacement de texte du critère 1.4.12.
- **Informations transmises aux lecteurs d'écran :** rôle, nom, description et état de chaque élément, lus dans l'arbre d'accessibilité de Chromium.

Limites : un seul navigateur a été utilisé, les tuiles de la carte étaient remplacées par un fond uni, et l'arbre d'accessibilité ne dit pas ce qu'un lecteur d'écran prononce réellement.

### Au clavier

**Ce qui fonctionne**

- Aucun piège au clavier : sur les 22 pages, Tab va du premier au dernier élément.
- Tous les éléments atteints ont un nom et l'anneau de focus de 3 px.
- Le lien d'évitement est le premier élément et mène au contenu.
- Les formulaires de connexion, de vœux, de règles et d'université placent le focus sur le récapitulatif des erreurs, dont les liens mènent aux champs.
- Sur la carte, la fiche ouverte reçoit le focus ; Échap et « Fermer » le rendent à l'épingle.
- Après chaque tour de simulation, le focus va sur le bilan du tour.
- Aucune page testée ne défile horizontalement à 320 px ni à 200 %.
- Un seul `<h1>` par page, aucun saut de niveau de titre, aucune image sans attribut `alt`.

### Compatibilité avec les lecteurs d'écran

Le site est **conçu pour être compatible** avec les lecteurs d'écran (NVDA, VoiceOver…). Un lecteur d'écran s'appuie sur la structure et les textes de la page, et le site les fournit :

| Moyen mis en place | Ce que le lecteur d'écran en fait | Vérifié par |
|---|---|---|
| Textes alternatifs des photos, décorations masquées | Décrit les photos et ignore le reste | Tests des composants, axe-core, audit manuel |
| Titres hiérarchisés, un seul `<h1>` par page | Permet de passer d'un titre à l'autre | Audit manuel |
| Régions, navigation et sections nommées | Permet d'aller directement à une partie de la page | Audit manuel |
| Nom et rôle de chaque lien, bouton et champ | Annonce à quoi sert l'élément | Tests des composants, axe-core, audit manuel |
| Erreurs reliées à leur champ | Lit l'erreur en arrivant sur le champ | Tests des composants, audit manuel |
| Légendes et en-têtes de tableaux | Situe chaque cellule | Audit manuel |
| Messages d'état (`role="status"`, `role="alert"`) | Annonce un résultat sans déplacer le focus | Tests des composants, audit manuel |
| Langue de la page (`lang="fr"`) | Choisit la bonne voix | axe-core, audit manuel |

**Ce que la CI vérifie.** Elle ne lance pas de lecteur d'écran. Elle contrôle les informations qu'il utilise : les tests des composants cherchent les éléments par leur rôle et leur nom accessible, et axe-core vérifie les règles WCAG dans un vrai navigateur.

**Limite.** L'équipe ne dispose pas de lecteur d'écran : le site n'a pas été écouté avec NVDA ou VoiceOver.

## Fonctionnalités d'accessibilité

Les fonctionnalités suivantes sont en place sur le site. Les contrôles automatiques décrits plus haut les vérifient en partie ; la page `/accessibilite` en donne la version destinée aux utilisateurs.

### Navigation au clavier

| Fonctionnalité | Détail | Où |
|---|---|---|
| Lien d'évitement | Premier élément de chaque page : « Aller au contenu principal », vers la balise `<main id="contenu">` | [`skip-link.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/layout/skip-link.tsx), [`layout.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/layout.tsx) |
| Focus visible | Anneau `outline` de 3 px sur tout élément qui reçoit le focus clavier (une ombre disparaîtrait en mode contraste élevé) | [`globals.css`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/globals.css), règle `:focus-visible` |
| Carte au clavier | Chaque université est un bouton : Tab pour passer de l'une à l'autre, Entrée ou Espace pour ouvrir sa fiche résumée. Une aide, lue par les lecteurs d'écran, décrit ces commandes et celles de la carte (flèches, plus et moins) | [`world-map.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/map/world-map.tsx), [`destinations-explorer.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/map/destinations-explorer.tsx) |
| Fiche résumée de la carte | Elle reçoit le focus à l'ouverture, se ferme avec Échap, puis rend le focus à l'épingle | [`destinations-explorer.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/map/destinations-explorer.tsx) |
| Réordonner sans glisser-déposer | Les vœux et les critères de départage se déplacent avec des boutons « Monter » et « Descendre », qui annoncent le numéro de l'élément | [`wishes-editor.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/student/wishes-editor.tsx), [`rule-editor.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/rule-editor.tsx) |
| Tableaux larges | Le cadre qui défile horizontalement est atteignable au clavier (`tabIndex={0}`) et nommé (`role="region"`) | [`destination-list.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/destinations/destination-list.tsx), page `/sources`, tableaux de l'administration |

### Lecteurs d'écran

| Fonctionnalité | Détail | Où |
|---|---|---|
| Langue | Page déclarée en français (`<html lang="fr">`), pour que le lecteur d'écran prenne la bonne voix | [`layout.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/layout.tsx) |
| Structure | Titres hiérarchisés, sections nommées par leur titre (`aria-labelledby`), fil d'Ariane, page courante signalée (`aria-current`) | Toutes les pages |
| Tableaux | Légende (`<caption>`) et en-têtes de lignes et de colonnes (`scope`) | Coût de la vie, sources, administration |
| Vue Liste | Les 100 destinations, avec les mêmes informations et les mêmes filtres que la carte | [`destination-list.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/destinations/destination-list.tsx) |
| Groupes d'épingles | Annoncés « Groupe de N universités : zoomer pour les afficher » | [`world-map.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/map/world-map.tsx) |
| Images | Texte alternatif en français pour chaque photo ; logo et illustrations décoratives ignorés (`alt=""`, `aria-hidden`) | [`destination-photo.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/destinations/destination-photo.tsx), [`logo.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/brand/logo.tsx) |
| Messages d'état | Chargements, enregistrements et nombre de résultats annoncés sans déplacer le focus (`role="status"`) | [`status.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/ui/status.tsx), [`page-loading.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/layout/page-loading.tsx) |

### Formulaires

| Fonctionnalité | Détail | Où |
|---|---|---|
| Libellés | Chaque champ a un libellé visible, et une aide de saisie reliée au champ quand c'est utile | Tous les formulaires |
| Erreurs | Message explicite avec une suggestion de correction, relié au champ (`aria-invalid`, `aria-describedby`) | [`login-form.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/auth/login-form.tsx), [`rule-editor.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/rule-editor.tsx), [`criteria-manager.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/criteria-manager.tsx), [`university-editor.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/university-editor.tsx), [`wishes-editor.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/student/wishes-editor.tsx) |
| Récapitulatif des erreurs | Liste des erreurs en haut du formulaire, qui reçoit le focus ; chaque erreur est un lien vers son champ | [`login-form.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/auth/login-form.tsx), [`rule-editor.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/rule-editor.tsx), [`wishes-editor.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/student/wishes-editor.tsx), [`student-generator.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/admin/student-generator.tsx) |

### Affichage

| Fonctionnalité | Détail | Où |
|---|---|---|
| Contrastes | Toutes les couleurs de la charte respectent les seuils AA, vérifiés en CI (voir [Contrastes de la charte](#contrastes-de-la-charte)) | [`globals.css`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/globals.css) |
| Pas d'information par la couleur seule | Badges écrits (« Fictif », « Publiée »), issue des vœux écrite (« Obtenu », « Non obtenu »), épingle sélectionnée agrandie et pas seulement recolorée | [`fiction-badge.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/destinations/fiction-badge.tsx), [`student.ts`](https://github.com/TekMove/TekMove/blob/main/frontend/src/lib/student.ts), [`globals.css`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/globals.css) |
| Tailles des cibles | Boutons de 44 px de haut (`min-h-11`), épingles de 28 × 38 px, groupes d'épingles de 42 × 42 px | [`button.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/ui/button.tsx), [`world-map.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/map/world-map.tsx) |
| Redimensionnement | Grilles qui passent sur une colonne et tableaux dans un cadre défilant : la page ne défile pas horizontalement à 320 px de large ni au zoom de 200 % | Règle suivie dans tout le front (voir le README du front) |
| Animations réduites | Animations coupées si le système le demande (`prefers-reduced-motion`) | [`globals.css`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/globals.css) |

### Aide

| Fonctionnalité | Détail | Où |
|---|---|---|
| Glossaire | Définition des sigles et termes du site (GPA, IELTS, TOEIC, ECTS, vœu, simulation…) | Page `/aide`, [`help.ts`](https://github.com/TekMove/TekMove/blob/main/frontend/src/lib/help.ts) |
| Questions fréquentes | Réponses dépliables (`<details>`), dont l'état est annoncé | Page `/aide` |

Les règles à suivre en écrivant du code sont dans la section « Accessibilité » du [README du front](https://github.com/TekMove/TekMove/blob/main/frontend/README.md#accessibilité-wcag-22-aa).

## Limites connues

| Limite | Détail |
|---|---|
| Couverture du scanner | Les pages qui demandent une connexion (espace étudiant, espace administration) et la page de connexion ne sont pas analysées par le scanner. Leurs composants sont couverts par les tests du front, et quatre de ces pages par les [parcours de bout en bout](#parcours-de-bout-en-bout). |
| Fond de la carte | Les tuiles OpenStreetMap sont des images : les noms de lieux ne sont pas lisibles par un lecteur d'écran. Les informations utiles sont dans les boutons des épingles et dans la vue Liste. |
| Confirmations de l'administration | Supprimer et publier utilisent la boîte de confirmation native du navigateur (`window.confirm`). |
| Grands tableaux sur mobile | La liste des destinations et les tableaux de l'administration défilent horizontalement dans leur cadre (exception prévue par le critère 1.4.10). |

## Lancer les contrôles en local

Dans `frontend/` :

```bash
npm run check:contrast   # contrastes de la charte
npm test                 # tests du front (npm run test:coverage pour le seuil de 95 %)
npm run lint             # lint, avec les règles jsx-a11y
npm run test:e2e         # parcours de bout en bout, avec Docker
```

Le GitHub Accessibility Scanner est une action GitHub : il ne tourne qu'en CI.
