# ECCSYS — Front-end

Plateforme web de mobilité internationale d’ECCSYS (école fictive) : catalogue et carte des
destinations, espace étudiant (vœux, résultat expliqué) et espace administration (universités,
règles, critères, simulations, statistiques).

Next.js 16 (App Router, React 19), TypeScript, Tailwind CSS 4, Leaflet pour la carte.

## Lancer le front

### Avec toute la plateforme (recommandé)

Depuis la racine du dépôt : `docker compose up --build -d`, puis http://localhost. Voir le
[README principal](../README.md).

### En développement, contre une API locale

```bash
cp .env.example .env          # API_URL=http://localhost:3000
npm install
npm run dev -- -p 3001        # le back-end utilise déjà le port 3000
```

Ouvrez http://localhost:3001. Le back-end doit tourner (voir [back-end/README.md](../back-end/README.md)).
En local, Next.js relaie `/api` vers `API_URL` (réécriture dans [next.config.ts](next.config.ts)) ;
dans Docker, c’est nginx qui le fait.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` / `npm start` | Build et serveur de production |
| `npm test` | Tests de la logique et des composants (Vitest, Testing Library, jsdom), fichiers `src/**/__tests__/*.test.{ts,tsx}` |
| `npm run test:coverage` | Mêmes tests avec le rapport de couverture dans `coverage/` ; échoue sous 95 % (instructions, branches, fonctions ou lignes) |
| `npm run test:e2e` | Tests de bout en bout (Playwright) sur la plateforme complète, lancée avec Docker : voir [plus bas](#tests-de-bout-en-bout) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Vérification TypeScript |
| `npm run check:contrast` | Contrastes WCAG 2.2 AA des couleurs de la charte |

Lancer un seul fichier de test : `npx vitest run src/lib/__tests__/filters.test.ts`.

### Écrire un test

Les outils partagés sont dans [src/test/](src/test/) :

- [setup.ts](src/test/setup.ts) : matchers `jest-dom`, faux routeur `next/navigation` et nettoyage entre les tests ;
- [api.ts](src/test/api.ts) : `mockApi({ "GET /rules": [...] })` simule le back-end (`httpError()`, `noContent()`, `networkError()`, `deferred()`, `sequence()`) et `api.calls("POST /rules")` donne les corps envoyés ;
- [fixtures.ts](src/test/fixtures.ts) : données de test (universités, critères, règles, simulations…) ;
- [render.tsx](src/test/render.tsx) : `renderWithSession()` pour un composant qui lit la session, `renderServer()` pour un composant serveur asynchrone ;
- [navigation.ts](src/test/navigation.ts) : `setLocation("/etudiant/voeux", "ajout=1")` et le faux `router` ;
- [leaflet.ts](src/test/leaflet.ts) : faux Leaflet pour la carte (jsdom ne fait aucune mise en page).

Les tests interrogent la page comme un utilisateur ou un lecteur d'écran (rôles, noms et descriptions accessibles), ce qui vérifie aussi les libellés et les messages d'erreur reliés aux champs.

### Tests de bout en bout

Les tests précédents simulent l'API. Ceux de [e2e/](e2e/) jouent les parcours dans un vrai navigateur, avec le vrai site, la vraie API et PostgreSQL :

| Fichier | Parcours vérifiés |
|---|---|
| [universites.spec.ts](e2e/universites.spec.ts) | Ajouter, modifier et supprimer une université depuis l'administration : effet sur le site public et les vœux, erreurs du formulaire, photos, confirmation, suppression refusée si la simulation est publiée, accès refusé aux visiteurs et aux étudiants |
| [simulations.spec.ts](e2e/simulations.spec.ts) | Avec chaque algorithme : un étudiant choisit une université ajoutée, l'administration lance les tours un par un puis publie, et l'étudiant lit son résultat |

```bash
npx playwright install chromium                  # la première fois
npm run test:e2e                                 # tous les tests
npm run test:e2e -- e2e/universites.spec.ts      # un seul fichier
npm run test:e2e -- -g "même nom"                # un seul test, par son nom
npm run test:e2e -- --ui                         # pas à pas, dans l'interface de Playwright
npx playwright show-report                       # rapport du dernier lancement
```

- **Base à part** : [docker-compose.e2e.yml](../docker-compose.e2e.yml) démarre une seconde plateforme sur http://localhost:8088, avec une base en mémoire de 300 étudiants. Les données de développement ne sont jamais touchées, et les deux plateformes peuvent tourner en même temps.
- **Pour enchaîner les lancements**, laissez cette plateforme allumée, les tests la réutilisent : `docker compose -f docker-compose.yml -f docker-compose.e2e.yml up --build` à la racine du dépôt. Relancez cette commande après une modification du code.
- **Sans Internet** : les sites externes (photos, fond de carte, Wikimedia Commons) sont remplacés par des réponses fixes.
- **Écrire un test** : importez `test` depuis [support.ts](e2e/support.ts), qui fournit `admin` et `student` (accès direct à l'API pour préparer les données), `field()`, `answerDialog()` et `expectAccessible()` (analyse axe, WCAG 2.2 AA). Nommez les universités créées avec `testName()` : elles sont supprimées avant chaque test.

## Où se trouve quoi

```
src/
├── app/                     # Pages (une route = un dossier)
│   ├── destinations/        # Carte + liste, et fiche /destinations/[slug]
│   ├── login/               # Connexion
│   ├── etudiant/            # Espace étudiant : profil, vœux, résultat
│   ├── admin/               # Espace administration
│   ├── sources/ aide/ accessibilite/
├── components/              # Composants, rangés par domaine (admin, student, map, auth…)
└── lib/
    ├── api.ts               # Lecture des données publiques côté serveur
    ├── api-client.ts        # Appels à l’API depuis le navigateur (cookie de session)
    ├── use-api.ts           # Hook de chargement côté client
    ├── types.ts admin-types.ts   # Types des réponses de l’API
    ├── filters.ts rules.ts destinations.ts student.ts admin.ts help.ts
    └── university-form.ts university-deletion.ts commons.ts   # Fiches universités (administration)
```

- **Données publiques** (universités) : lues par le serveur Next.js (`lib/api.ts`), à chaque requête.
- **Données d’un utilisateur** (vœux, administration) : lues dans le navigateur (`lib/api-client.ts`).
  Le cookie de session est httpOnly et limité à `/api` : le front ne le lit jamais. Les permissions
  sont vérifiées par l’API ; `RoleGuard` n’est qu’un confort d’interface.

## Accessibilité (WCAG 2.2 AA)

Règles suivies dans tout le code :

- formulaires : libellé visible, erreur reliée au champ (`aria-describedby`), récapitulatif qui
  reçoit le focus, suggestion de correction ;
- focus toujours visible (règle globale dans `globals.css`), cibles d’au moins 24 px ;
- information jamais portée par la seule couleur ; contrastes vérifiés par `npm run check:contrast` ;
- tableaux larges dans un cadre qui défile (`relative overflow-x-auto`) ; grilles avec une colonne
  explicite (`grid-cols-1`) pour tenir au zoom de 200 % ;
- animations coupées si `prefers-reduced-motion`.

Les exemples de code et la méthode de test au clavier et au lecteur d’écran sont dans le
[guide d’accessibilité web](../docs/src/ACCESSIBILITY_GUIDE.md).

La déclaration publique est la page `/accessibilite`.
