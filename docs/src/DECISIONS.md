# Décisions d'architecture (ADR)

Ce journal rassemble les décisions d'architecture de TekMove. Chaque décision suit le même plan : le **contexte** qui l'a rendue nécessaire, les **options envisagées**, le **choix retenu** et ses **conséquences** pour le projet.

Le détail technique de chaque brique est dans [Architecture](./ARCHITECTURE.md), [CI/CD](./CICD.md), [Déploiement](./DEPLOYMENT.md) et [Sources des données](./SOURCES.md).

| N° | Décision | Domaine |
|---|---|---|
| [ADR-01](#adr-01--une-api-commune-au-site-web-et-à-lapplication-mobile) | Une API commune au site web et à l'application mobile | Architecture |
| [ADR-02](#adr-02--nodejs-et-fastify-pour-lapi) | Node.js et Fastify pour l'API | Back-end |
| [ADR-03](#adr-03--prisma-et-zod-pour-laccès-aux-données-et-la-validation) | Prisma et Zod pour l'accès aux données et la validation | Back-end |
| [ADR-04](#adr-04--postgresql-comme-base-de-données) | PostgreSQL comme base de données | Données |
| [ADR-05](#adr-05--nextjs-pour-le-site-web) | Next.js pour le site web | Front-end |
| [ADR-06](#adr-06--leaflet-et-openstreetmap-pour-la-carte) | Leaflet et OpenStreetMap pour la carte | Front-end |
| [ADR-07](#adr-07--application-mobile-native-en-swift) | Application mobile native en Swift | Mobile |
| [ADR-08](#adr-08--notifications-push-par-apns-sans-service-tiers) | Notifications push par APNs, sans service tiers | Mobile |
| [ADR-09](#adr-09--sessions-côté-serveur-dans-un-cookie-httponly) | Sessions côté serveur dans un cookie httpOnly | Sécurité |
| [ADR-10](#adr-10--deux-algorithmes-daffectation-comparables-et-reproductibles) | Deux algorithmes d'affectation, comparables et reproductibles | Métier |
| [ADR-11](#adr-11--configurations-de-règles-versionnées) | Configurations de règles versionnées | Métier |
| [ADR-12](#adr-12--un-jeu-de-données-json-réel-et-fictif-séparés) | Un jeu de données JSON, réel et fictif séparés | Données |
| [ADR-13](#adr-13--orchestration-multi-conteneurs-derrière-nginx) | Orchestration multi-conteneurs derrière Nginx | Infrastructure |
| [ADR-14](#adr-14--github-actions-pour-lintégration-et-le-déploiement-continus) | GitHub Actions pour l'intégration et le déploiement continus | Infrastructure |
| [ADR-15](#adr-15--accessibilité-wcag-22-aa-vérifiée-automatiquement) | Accessibilité WCAG 2.2 AA, vérifiée automatiquement | Qualité |
| [ADR-16](#adr-16--documentation-en-mdbook-servie-avec-la-plateforme) | Documentation en mdBook, servie avec la plateforme | Documentation |
| [ADR-17](#adr-17--des-tours-successifs-pour-affecter-chaque-étudiant) | Des tours successifs pour affecter chaque étudiant | Métier |
| [ADR-18](#adr-18--photos-des-universités--sous-licence-libre-et-toujours-sourcées) | Photos des universités : sous licence libre et toujours sourcées | Données |
| [ADR-19](#adr-19--supprimer-une-université-supprime-les-simulations-non-publiées-qui-lutilisent) | Supprimer une université supprime les simulations non publiées qui l'utilisent | Métier |
| [ADR-20](#adr-20--ladministrateur-lance-les-tours-un-par-un) | L'administrateur lance les tours un par un | Métier |

---

## ADR-01 : Une API commune au site web et à l'application mobile

* **Contexte** : TekMove a deux interfaces, un site web (étudiants et administration) et une application mobile pour les étudiants. Les deux affichent les mêmes destinations, les mêmes vœux et le même résultat d'affectation, et doivent appliquer les mêmes règles (verrouillage des vœux après publication, droits par rôle).
* **Options envisagées** :
  * mettre la logique métier dans le site, avec les routes d'API intégrées à Next.js ;
  * une API REST indépendante, consommée par le site et par l'application.
* **Choix retenu** : une API REST indépendante (dossier `back-end/`), exposée sous `/api`, que le site web et l'application mobile appellent de la même façon.
* **Conséquences** :
  * une seule source de vérité : les règles métier et les contrôles d'accès sont écrits une fois, dans l'API ;
  * le contrat de l'API est documenté automatiquement (Swagger sur `/docs`), ce qui permet de développer le site et l'application en parallèle ;
  * deux services Node.js à construire et à déployer au lieu d'un.

## ADR-02 : Node.js et Fastify pour l'API

* **Contexte** : l'API doit exposer des routes REST typées, valider chaque entrée, documenter ses routes et exécuter les algorithmes d'affectation sur 1000 étudiants et 100 universités.
* **Options envisagées** : Express, NestJS ou Fastify, sur Node.js ; un autre langage (Python, Java) pour le back-end.
* **Choix retenu** : Node.js avec **Fastify**, en TypeScript. Le code suit des couches **Routes → Schémas Zod → Contrôleurs → Services → Prisma**.
* **Conséquences** :
  * un seul langage, TypeScript, sur le site et l'API : l'équipe passe de l'un à l'autre sans changer d'outils ;
  * Fastify génère la documentation Swagger à partir des schémas déclarés sur les routes, sans la maintenir à la main ;
  * plus léger que NestJS, mais l'organisation en couches est une convention de l'équipe, pas imposée par le framework.

## ADR-03 : Prisma et Zod pour l'accès aux données et la validation

* **Contexte** : le modèle de données compte 14 modèles (utilisateurs, universités, vœux, règles, simulations…). Les entrées de l'API doivent être validées (types, bornes, cohérence entre champs) avant d'atteindre la base.
* **Options envisagées** : SQL écrit à la main, un autre ORM (TypeORM, Drizzle) ; Joi ou Yup pour la validation.
* **Choix retenu** : **Prisma** comme ORM (schéma dans `schema.prisma`, migrations versionnées dans `prisma/migrations/`) et **Zod** pour valider les entrées et décrire les réponses. Un membre de l'équipe connaissait déjà ces deux outils.
* **Conséquences** :
  * les types TypeScript des requêtes sont générés depuis le schéma Prisma, et ceux des corps de requête depuis les schémas Zod ;
  * chaque évolution du modèle passe par une migration, appliquée au démarrage du conteneur de l'API (`prisma migrate deploy`) ;
  * le client Prisma doit être généré (`prisma generate`) avant de compiler ou de tester l'API.

## ADR-04 : PostgreSQL comme base de données

* **Contexte** : les données sont très liées (un étudiant a 5 vœux ordonnés, une simulation produit un résultat par étudiant, une configuration de règles référence des critères). Certaines données sont semi-structurées : valeurs de critères de types variés, sources d'une université, instantané des données d'une simulation.
* **Options envisagées** : PostgreSQL, MySQL, MongoDB.
* **Choix retenu** : **PostgreSQL 18**, avec des colonnes `JsonB` pour les données semi-structurées.
* **Conséquences** :
  * contraintes d'intégrité en base (clés étrangères, unicité d'un rang de vœu par étudiant, suppression en cascade) ;
  * transactions pour les opérations sensibles : enregistrement des vœux, création d'une simulation et de ses résultats, chargement des données de démonstration ;
  * la base tourne dans un conteneur avec un volume persistant (`pgdata`).

## ADR-05 : Next.js pour le site web

* **Contexte** : le site sert des pages publiques (accueil, carte, fiches des 100 universités, sources) et deux espaces connectés (étudiant et administration). Il doit être accessible (WCAG 2.2 AA) et afficher vite les pages publiques.
* **Options envisagées** : une application React classique rendue dans le navigateur (Vite), Next.js, Nuxt (Vue).
* **Choix retenu** : **Next.js** (App Router) avec React, TypeScript, Tailwind CSS et des composants shadcn/ui (Base UI). Les données publiques sont lues par le serveur Next.js ; les données d'un utilisateur connecté sont lues dans le navigateur, avec le cookie de session.
* **Conséquences** :
  * les pages publiques arrivent déjà remplies : elles s'affichent sans attendre le JavaScript, et sont lisibles par les lecteurs d'écran et les moteurs de recherche ;
  * React et TypeScript, comme l'API : mêmes outils pour toute l'équipe ;
  * Next.js évolue vite et change ses conventions d'une version majeure à l'autre : chaque mise à jour doit être vérifiée.

## ADR-06 : Leaflet et OpenStreetMap pour la carte

* **Contexte** : la page Destinations affiche les 100 universités sur une carte du monde, avec des filtres.
* **Options envisagées** : Google Maps ou Mapbox (clé d'API, conditions commerciales) ; Leaflet avec les tuiles OpenStreetMap.
* **Choix retenu** : **Leaflet** (et `leaflet.markercluster` pour regrouper les épingles proches) avec les tuiles **OpenStreetMap**.
* **Conséquences** :
  * bibliothèques libres, ni clé d'API ni compte à créer ;
  * attribution « © contributeurs OpenStreetMap » affichée, et usage modéré des tuiles, selon la politique d'OpenStreetMap ;
  * les tuiles sont des images, illisibles par un lecteur d'écran : chaque épingle est un bouton nommé, et une **vue Liste** donne les mêmes informations avec les mêmes filtres.

## ADR-07 : Application mobile native en Swift

* **Contexte** : les étudiants doivent pouvoir suivre leur mobilité depuis leur téléphone, et être prévenus quand le résultat de l'affectation est publié.
* **Options envisagées** :
  * le site web seul, dont la mise en page s'adapte aux petits écrans ;
  * une application multiplateforme (React Native, Flutter) ;
  * une application native iOS en **Swift**.
* **Choix retenu** : une application native iOS en Swift, qui appelle la même API que le site (voir [ADR-01](#adr-01--une-api-commune-au-site-web-et-à-lapplication-mobile)). Elle est dans un autre dépôt, [TekMove Mobile](https://github.com/TekMove/TekMoveMobile).
* **Conséquences** :
  * accès direct aux fonctions d'iOS : notifications push, VoiceOver, tailles de texte dynamiques ;
  * pas d'application Android : sur Android, on utilise le site web, qui s'adapte aux petits écrans. Le modèle `PushToken` prévoit déjà les deux plateformes (`IOS`, `ANDROID`) ;
  * deux bases de code d'interface (Next.js et Swift) pour les fonctions étudiantes.

## ADR-08 : Notifications push par APNs, sans service tiers

* **Contexte** : à la publication d'une simulation, les étudiants doivent recevoir une notification « Résultats disponibles » sur leur iPhone.
* **Options envisagées** : un service tiers (Firebase Cloud Messaging), une bibliothèque Node.js pour APNs, ou un appel direct au service de notifications d'Apple (APNs).
* **Choix retenu** : un client APNs écrit dans l'API (`src/lib/apns.ts`) avec les modules de Node.js (`node:http2` et `node:crypto`). L'application enregistre le jeton de l'appareil (`POST /api/me/push-tokens`), et la publication d'une simulation envoie la notification à tous les iPhone d'étudiants enregistrés.
* **Conséquences** :
  * aucune dépendance ni service tiers : les jetons des appareils ne quittent pas la plateforme, sauf vers Apple ;
  * un jeton refusé par Apple (appareil désinscrit, code 410) est supprimé ;
  * la clé APNs se configure par des variables d'environnement (`APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_BUNDLE_ID`, `APNS_PRIVATE_KEY`, `APNS_ENVIRONMENT`) ; sans elles, aucune notification n'est envoyée.

## ADR-09 : Sessions côté serveur dans un cookie httpOnly

* **Contexte** : étudiants et administrateurs se connectent par e-mail et mot de passe. Les droits dépendent du rôle (`STUDENT` ou `ADMIN`), et une session doit pouvoir être fermée, par exemple quand le mot de passe change.
* **Options envisagées** : des jetons JWT sans état, gardés par le client ; des sessions enregistrées en base, désignées par un jeton aléatoire.
* **Choix retenu** : des **sessions en base**. Le jeton est envoyé dans un cookie `httpOnly`, `SameSite=Lax`, limité au chemin `/api` et valable 24 heures ; la base ne garde que son empreinte SHA-256. Les mots de passe sont hachés avec **argon2id**.
* **Conséquences** :
  * le JavaScript du site ne peut pas lire le cookie, ce qui limite l'effet d'une faille XSS ;
  * une session se ferme côté serveur : changer un mot de passe ferme les sessions du compte ;
  * le site et l'API doivent partager la même origine pour que le cookie soit envoyé : c'est le rôle de Nginx (voir [ADR-13](#adr-13--orchestration-multi-conteneurs-derrière-nginx)) ;
  * les tentatives de connexion sont limitées par adresse IP (10 par minute par défaut), et une adresse inconnue prend le même temps de vérification qu'une adresse connue, pour ne pas révéler quels comptes existent.

## ADR-10 : Deux algorithmes d'affectation, comparables et reproductibles

* **Contexte** : l'affectation répartit les étudiants dans les places des universités selon leurs vœux et leur classement. L'administration doit pouvoir comprendre, comparer et justifier un résultat avant de le publier.
* **Options envisagées** :
  * un seul algorithme ;
  * **Gale-Shapley** (acceptation différée) : affectation stable, sans paire bloquante ;
  * **Boston** (acceptation immédiate) : favorise les premiers vœux, mais peut laisser des paires bloquantes.
* **Choix retenu** : les **deux algorithmes**, au choix de l'administration pour chaque simulation. Chaque simulation est reproductible : une graine (`seed`) fixe les tirages au sort, et des empreintes des données d'entrée et du résultat (`inputChecksum`, `resultChecksum`) permettent de rejouer une simulation et de vérifier le résultat.
* **Conséquences** :
  * l'administration compare deux simulations (taux de premiers vœux, rang moyen, paires bloquantes) avant d'en publier une seule ;
  * chaque étudiant reçoit une explication par vœu (obtenu, non obtenu et pourquoi) ;
  * les propriétés sont vérifiées par des tests : aucune paire bloquante avec Gale-Shapley sur 50 instances aléatoires, et au moins autant de premiers vœux avec Boston qu'avec Gale-Shapley sur 20 instances.

## ADR-11 : Configurations de règles versionnées

* **Contexte** : l'administration règle le classement des étudiants (poids des critères, seuils éliminatoires, bonus, départage). Une simulation doit rester explicable même si les règles changent ensuite.
* **Options envisagées** : modifier la configuration en place ; créer une nouvelle version à chaque modification.
* **Choix retenu** : chaque modification crée une **nouvelle version** de la configuration (même `lineageId`, `version` incrémentée) et archive la précédente (`isHistorical`). Une simulation garde la version exacte qu'elle a utilisée.
* **Conséquences** :
  * le résultat d'une ancienne simulation reste lié aux règles qui l'ont produit ;
  * un critère utilisé par une configuration ne peut pas être supprimé : il se désactive (`enabled: false`) ;
  * la base garde l'historique de toutes les versions.

## ADR-12 : Un jeu de données JSON, réel et fictif séparés

* **Contexte** : il faut 100 universités partenaires crédibles et 1000 étudiants pour tester l'affectation, sans données personnelles réelles et sans laisser croire à de vrais partenariats.
* **Options envisagées** : saisir les universités dans l'interface d'administration ; un fichier versionné, chargé au démarrage.
* **Choix retenu** :
  * un fichier **`universities.json`**, validé par un schéma JSON (`universities-schema.json`) et chargé en base au premier démarrage, quand la base est vide ;
  * des données **réelles et sourcées** (identité, coordonnées, descriptif, coût de la vie, photos sous licence libre) et des données **fictives et cohérentes** (places, GPA minimum, niveau d'anglais, période, frais, modules), signalées « Fictif » sur le site ;
  * des étudiants **générés** par l'API, de façon reproductible : même graine (`SEED`), mêmes étudiants, avec des scénarios de tension (`BASELINE`, `OVERSUBSCRIBED`, `LOW_ENGLISH`, `LOW_GPA`).
* **Conséquences** :
  * le jeu de données se relit et se corrige dans une pull request, et l'éditeur le valide pendant la saisie ;
  * chaque donnée réelle a sa source, affichée sur la page `/sources` du site ;
  * aucune donnée personnelle réelle ; un ajout de champ doit être reporté dans le schéma JSON, le modèle Prisma, les schémas Zod et les types du site.

## ADR-13 : Orchestration multi-conteneurs derrière Nginx

* **Contexte** : faire cohabiter un frontend Next.js, un backend Fastify et une base PostgreSQL avec une origine unique côté navigateur et un démarrage ordonné.
* **Options envisagées** : exécution directe sur la machine hôte sans conteneurs, ou conteneurisation via Docker Compose avec reverse proxy Nginx.
* **Choix retenu** : Docker Compose avec services `db`, `backend`, `frontend`, `mdbook` et `proxy`, et routage `/api` et `/docs` vers le backend, `/mdbook` vers la documentation et `/` vers le frontend.
* **Conséquences** : environnement reproductible et isolation réseau/stockage ; nécessite de configurer les variables d'environnement et de respecter la dépendance `service_healthy` sur `db`.

## ADR-14 : GitHub Actions pour l'intégration et le déploiement continus

* **Contexte** : plusieurs personnes travaillent en parallèle sur l'API, le site et la documentation. Chaque modification doit être vérifiée, et la production doit suivre la branche `main` sans manipulation manuelle.
* **Options envisagées** : vérifications et déploiement à la main ; une plateforme de CI/CD externe ; GitHub Actions, intégré au dépôt.
* **Choix retenu** : **GitHub Actions**, avec un workflow par rôle :
  * lint, typage et tests de l'API et du site sur chaque pull request ;
  * tests de bout en bout sur la plateforme complète, dans un vrai navigateur, sur chaque pull request ;
  * images Docker publiées sur le registre de GitHub (GHCR) ;
  * déploiement par un runner auto-hébergé à chaque fusion sur `main` ;
  * analyse d'accessibilité des pages publiques.

  Les branches suivent le flux `branche d'issue → dev → main` (voir [Contributing](./CONTRIBUTING.md)).
* **Conséquences** :
  * une pull request dont le lint, le typage ou les tests échouent ne peut pas être fusionnée dans `dev` ni dans `main` ; les tests de l'API et du site échouent sous 95 % de couverture ;
  * `main` contient toujours la version déployée ;
  * les secrets de production sont stockés dans l'environnement GitHub, pas dans le dépôt.

## ADR-15 : Accessibilité WCAG 2.2 AA, vérifiée automatiquement

* **Contexte** : la plateforme doit être utilisable par toutes et tous, y compris au clavier et au lecteur d'écran. Le référentiel visé est le niveau AA des WCAG 2.2 (le RGAA en France).
* **Options envisagées** : vérifier l'accessibilité à la main avant chaque livraison ; l'intégrer aux outils et à la CI.
* **Choix retenu** : l'accessibilité est vérifiée par la CI à plusieurs niveaux :
  * les contrastes des couleurs de la charte (`npm run check:contrast`) ;
  * les tests du site, qui trouvent les éléments par leur rôle et leur nom accessible ;
  * le GitHub Accessibility Scanner (axe-core) sur les pages publiques.
* **Conséquences** :
  * une couleur non conforme ou un champ sans libellé fait échouer la CI ;
  * des choix d'interface en découlent : vue Liste à côté de la carte, boutons « Monter » et « Descendre » au lieu du glisser-déposer, erreurs de formulaire reliées à leur champ ;
  * le détail est dans l'[Audit d'accessibilité](./ACCESSIBILITY_AUDIT.md), et la déclaration publique sur la page `/accessibilite`.

## ADR-16 : Documentation en mdBook, servie avec la plateforme

* **Contexte** : la documentation (guides utilisateur, architecture, déploiement, données, décisions) doit rester à jour avec le code et être consultable sans accès au dépôt.
* **Options envisagées** : un wiki externe ; des fichiers Markdown seuls dans le dépôt ; un site de documentation généré depuis ces fichiers.
* **Choix retenu** : des fichiers Markdown dans `docs/src/`, transformés en site par **mdBook** (avec les diagrammes Mermaid) et servis sur `/mdbook` par un conteneur de la plateforme. La référence des routes de l'API reste générée par Swagger, sur `/docs`.
* **Conséquences** :
  * la documentation se modifie dans la même pull request que le code qu'elle décrit ;
  * elle est déployée en même temps que la plateforme ;
  * les liens entre pages doivent être relatifs au dossier `docs/src/`.

## ADR-17 : Des tours successifs pour affecter chaque étudiant

> **Modifiée par [ADR-20](#adr-20--ladministrateur-lance-les-tours-un-par-un)** : les tours décrits ici restent les mêmes, mais ne s'enchaînent plus automatiquement.

* **Contexte** : une simulation ne traitait que les vœux des étudiants. Avec 924 places pour 1000 étudiants et des conditions d'accès (GPA, anglais) que beaucoup ne remplissent pas, environ un tiers des étudiants restait sans affectation. Or chaque étudiant doit partir. Dans une campagne réelle, un étudiant refusé partout formule de nouveaux vœux, puis il est réparti sur les places restantes.
* **Options envisagées** :
  * relancer des simulations à la main, une par tour, jusqu'à ce que tout le monde soit affecté ;
  * un seul lancement qui enchaîne les tours automatiquement ;
  * pour les tours suivants : réutiliser les vœux du tour 1, ou générer de nouveaux vœux parmi les universités qui ont encore des places ;
  * garder 924 places, ou en offrir plus que d'étudiants ;
  * pour les étudiants éliminés par un seuil de règle : les laisser sans affectation, les traiter comme les autres, ou les placer après tous les autres.
* **Choix retenu** : **un seul lancement** enchaîne les tours. Le tour 1 traite les vœux des étudiants. Les tours suivants génèrent jusqu'à 5 **nouveaux vœux** par étudiant sans place, parmi les universités qui ont encore des places et dont il remplit les conditions, et exécutent le même algorithme. Un tour suivant **répartit les étudiants restants** sur les places libres aux conditions les plus proches de leur profil. Les étudiants **éliminés par un seuil de règle** ne peuvent obtenir aucun vœu ; ils sont **placés tout à la fin**, après tous les autres, sur les places encore libres, de la même façon. Le seuil garde ainsi son effet, passer après les autres, sans laisser d'étudiant sans place. Les places de démonstration passent à **1100** (`3 + (3,8 − GPA) × 15` par université) : chaque étudiant est affecté, quel que soit l'algorithme.
* **Conséquences** :
  * chaque simulation enregistre le résumé de chaque tour (`AlgorithmRun.rounds`) et le tour de chaque affectation (`AssignmentResult.round`) ; l'administration voit la part des étudiants affectés à chaque tour, et l'étudiant une explication tour par tour ;
  * le taux de premiers vœux et le rang moyen portent sur le tour 1 ; le taux de non-affectés porte sur tous les tours ;
  * dans ces deux tours de placement, des étudiants reçoivent une université dont ils ne remplissent pas toutes les conditions : leur nombre est affiché dans le détail du tour, et l'étudiant voit les conditions concernées ;
  * un étudiant ne reste sans affectation que s'il n'y a plus de place libre, c'est-à-dire avec moins de places que d'étudiants ;
  * une migration Prisma ajoute les deux colonnes, reprend les anciennes simulations comme un seul tour et met à jour les places ; rejouées, les simulations enregistrées avant elle ne donnaient plus un résultat identique, puisque l'algorithme avait changé (ce n'est plus le cas depuis l'[ADR-20](#adr-20--ladministrateur-lance-les-tours-un-par-un)) ;
  * la réponse de `GET /api/me/assignment` change pour l'application mobile : `assignment.rank` peut valoir `null` (tours de placement), `assignment.round` et `assignment.kind` (`INITIAL_WISHES`, `NEW_WISHES`, `REMAINING_SEATS` ou `ELIMINATED_STUDENTS`) sont ajoutés, et chaque vœu porte son tour (`round`) ;
  * le résultat reste reproductible : les nouveaux vœux sont tirés avec la graine de la simulation.

## ADR-18 : Photos des universités : sous licence libre et toujours sourcées

* **Contexte** : l'administration peut ajouter et modifier les universités depuis le site, photos comprises. Les 200 photos du jeu de données viennent de Wikimedia Commons, avec un auteur et une licence vérifiés sur la page de chaque fichier (voir [Sources des données](./SOURCES.md#photos)). Le sujet demande des photos sous licence libre, avec auteur, licence et texte alternatif, et interdit celles prises sur un moteur de recherche ou sur le site d'une université. Une première version du formulaire n'acceptait que Wikimedia Commons : la revue de code a jugé cette limite trop stricte, car de bonnes photos libres sont publiées ailleurs.
* **Options envisagées** :
  * un lien vers n'importe quelle image, avec un crédit facultatif ;
  * un lien et le nom de l'auteur, sans la licence ;
  * un lien vers n'importe quelle image, avec la page source, l'auteur et la licence obligatoires ;
  * Wikimedia Commons uniquement, avec l'auteur et la licence remplis depuis Commons ;
  * le téléversement des photos sur le serveur.
* **Choix retenu** : **une photo peut venir d'un autre site que Commons, à condition d'être sous licence libre et sourcée**. Les moteurs de recherche et les sites des universités restent interdits. Le lien de l'image, la page source, l'auteur, la licence et le texte alternatif sont obligatoires, dans le formulaire comme dans l'API. La licence reste demandée en plus du lien et de l'auteur : ceux-ci prouvent d'où vient la photo, pas que son auteur autorise à la réutiliser. Wikimedia Commons garde un traitement à part, plus rapide : l'administrateur colle la page du fichier (ou un lien de Wikipédia ou de `upload.wikimedia.org`), le site en déduit l'image et la page source, et le bouton « Remplir depuis Wikimedia Commons » lit l'auteur et la licence dans l'API publique de Commons (`extmetadata` : `Artist`, `LicenseShortName`). L'API vérifie alors que les deux liens désignent le même fichier.
* **Conséquences** :
  * chaque photo a un crédit vérifiable, affiché comme ceux du jeu de données, avec le nom du site d'origine ;
  * hors de Commons, rien ne garantit automatiquement que la licence est libre ou bien recopiée : c'est à l'administrateur de le vérifier sur la page source, et le guide le lui rappelle ;
  * le formulaire et l'API ne bloquent pas les liens d'un moteur de recherche ou du site d'une université : le formulaire, la page d'aide et le guide rappellent qu'ils sont interdits ;
  * c'est compatible avec la licence du projet (PolyForm Strict) : les photos ne sont pas dans le dépôt et gardent leur propre licence (voir [Licence des photos et licence du projet](./SOURCES.md#licence-des-photos-et-licence-du-projet)) ;
  * aucun fichier n'est stocké ni téléversé sur le serveur, et l'API ne télécharge pas les images : le navigateur du visiteur les charge depuis leur site d'origine, qui voit donc sa requête ;
  * une photo disparaît de la fiche si son site la supprime, la déplace ou interdit son affichage ailleurs. Le formulaire montre un aperçu et prévient quand l'image ne s'affiche pas ;
  * les photos de Commons sont chargées en miniature ; les autres le sont à la taille du lien fourni ;
  * le pré-remplissage dépend de l'API de Commons, appelée depuis le navigateur de l'administrateur ; si elle ne répond pas, l'auteur et la licence se saisissent à la main ;
  * la légende (`caption`) n'est pas saisie dans le formulaire, car le site ne l'affiche pas ; celle des photos du jeu de données est conservée.

## ADR-19 : Supprimer une université supprime les simulations non publiées qui l'utilisent

* **Contexte** : une université est référencée par les vœux des étudiants (un rang unique par étudiant), par les résultats d'affectation (supprimés en cascade par la base) et par l'instantané de chaque simulation (`inputSnapshot`), qui permet de la rejouer. Jusqu'ici, la suppression était refusée dès qu'un étudiant y était affecté dans une simulation, même non publiée, et laissait un trou dans le rang des vœux. Une simulation privée d'une partie de ses résultats serait incohérente : étudiants manquants, rejeu impossible.
* **Options envisagées** :
  * refuser la suppression dès qu'une simulation ou un vœu utilise l'université ;
  * masquer l'université sans la supprimer (suppression logique) ;
  * supprimer aussi les simulations non publiées qui l'utilisent, retirer les vœux qui la citent, et refuser tant que la simulation publiée l'utilise.
* **Choix retenu** : la **troisième option**. Avant de confirmer, l'administrateur voit ce que la suppression entraîne (`GET /api/universities/:id/deletion-impact`) : le nombre de simulations non publiées supprimées et le nombre d'étudiants qui perdent ce vœu. Une transaction supprime ces simulations, les vœux et l'université, puis fait remonter d'un rang les vœux suivants de chaque étudiant concerné. La suppression est refusée (`409`) tant que la simulation publiée utilise l'université.
* **Conséquences** :
  * l'administrateur peut retirer une université à tout moment de la campagne, sauf pendant la publication de résultats qui l'utilisent ;
  * les résultats publiés ne changent jamais sous les yeux des étudiants : il faut d'abord retirer la publication ;
  * les simulations supprimées ne peuvent pas être retrouvées : il faut les relancer ;
  * un étudiant qui perd un vœu garde les autres dans le même ordre, et peut en ajouter un tant que les résultats ne sont pas publiés ;
  * pas de suppression logique : aucune université « archivée » à filtrer dans chaque requête.

## ADR-20 : L'administrateur lance les tours un par un

* **Contexte** : depuis l'[ADR-17](#adr-17--des-tours-successifs-pour-affecter-chaque-étudiant), un seul lancement enchaînait tous les tours. L'administrateur découvrait le résultat final sans avoir vu qui obtenait un de ses vœux au tour 1, ni choisi de passer aux tours suivants, alors que ceux-ci reposent sur des vœux tirés au sort par la plateforme, puis sur une répartition des places restantes.
* **Options envisagées** :
  * garder l'enchaînement automatique ;
  * un bouton par tour, l'administrateur voyant le résultat de chacun avant de lancer le suivant ;
  * rouvrir la saisie des vœux entre deux tours, pour que les étudiants sans affectation choisissent eux-mêmes leurs nouveaux vœux ;
  * autoriser, ou non, la publication d'une simulation dont il reste des tours.
* **Choix retenu** : **un bouton par tour**. Créer une simulation joue le tour 1 ; la page de la simulation montre les étudiants affectés à ce tour, décrit le suivant et propose de le lancer (`POST /api/assignment-runs/:id/rounds`). La nature et l'ordre des tours restent ceux de l'ADR-17, nouveaux vœux tirés au sort compris. Une simulation ne peut être **publiée qu'une fois tous ses tours lancés**, pour que chaque étudiant soit affecté et qu'un résultat publié ne change plus.
* **Conséquences** :
  * l'administrateur suit la campagne étape par étape, et peut s'arrêter puis reprendre plus tard : la simulation est conservée « en cours » ;
  * jouer un tour recalcule les précédents à partir des entrées figées et de la graine, ce qui donne le même résultat : aucune affectation déjà obtenue ne change, et le résultat final est identique à celui de l'enchaînement automatique ;
  * modifier un étudiant, une règle ou une université entre deux tours est sans effet sur une simulation en cours ; il faut en lancer une nouvelle ;
  * le rejeu joue le nombre de tours enregistré : les simulations antérieures à l'ADR-17, qui n'avaient qu'un tour, se rejouent donc à nouveau à l'identique ;
  * une migration Prisma ajoute `AlgorithmRun.nextRound` (type du prochain tour, `null` quand la simulation est terminée) ; les simulations déjà enregistrées sont considérées comme terminées ;
  * rien ne change pour les étudiants ni pour l'application mobile, qui ne voient que des résultats publiés, donc complets ;
  * les étudiants ne choisissent toujours pas leurs nouveaux vœux eux-mêmes : cela demanderait une période de saisie entre deux tours.
