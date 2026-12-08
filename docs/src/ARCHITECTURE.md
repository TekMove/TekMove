# Documentation Architecture

## Architecture

### Vue d'ensemble des composants et flux

Le système sépare l'interface web (Next.js), l'API (Fastify), la base de données (PostgreSQL) et un reverse proxy (Nginx) qui centralise l'exposition sur le port `80`.

```mermaid
flowchart LR
    Browser["Navigateur Web"] --> Proxy["Nginx (proxy:80)"]
    Mobile["App Mobile"] -.-> Proxy["Nginx (proxy:80)"]

    Proxy -- "/ ou routes UI" --> Web["Frontend Next.js (:3000)"]
    Proxy -- "/api, /docs" --> API["Backend Fastify (:3000)"]
    Proxy -- "/mdbook" --> MDBook["Documentation MDBook (:80)"]

    API -- "Prisma ORM" --> DB[("PostgreSQL 18 (:5432)")]
    API -. "Notifications push" .-> APNS["APNs / Push"]

```

Les flux principaux suivent les étapes suivantes :

* **Point d'entrée HTTP et reverse proxy** : le navigateur appelle le reverse proxy Nginx, qui redirige `/api` et `/docs` vers le conteneur backend interne `/mdbook` vers le conteneur de la documentation projet et `/` vers le conteneur frontend, permettant au navigateur d'échanger avec l'API sur la même origine.
* **Rendu et accès aux données** : le frontend Next.js peut lire les données publiques côté serveur, tandis que le backend Fastify persiste et interroge PostgreSQL via Prisma.
* **Pipeline d'affectation** : calcule le score et la priorité des étudiants, évalue l'éligibilité par voeu (incluant la correspondance entre TOEIC et IELTS), exécute `GALE_SHAPLEY` ou `BOSTON`, calcule les métriques, puis enregistre l'exécution et les résultats individuels.

### Technologies et justifications de stack

* **Backend** : Node.js avec **Fastify** pour la gestion des requêtes HTTP et la documentation Swagger (`/docs`), **Prisma** comme ORM (`schema.prisma`) et **Zod** pour la validation des entrées/sorties et contraintes métier. Prisma et Zod ont été retenus notamment grâce à l'expérience préalable d'un membre de l'équipe.
* **Frontend** : **Next.js** (App Router), React, TypeScript, Tailwind CSS et shadcn/ui pour structurer les pages et composants d'interface typés.
* **Base de données et infrastructure** : **PostgreSQL** pour sa fiabilité et sa rapidité, **Nginx** comme reverse proxy et **Docker Compose** pour l'orchestration des services.

### Architecture backend

Le backend est structuré en couches (**Routes → Schémas Zod → Contrôleurs → Services → Prisma**) :

* **Routes** : déclarent les endpoints HTTP et relient schémas de validation et contrôleurs.
* **Schémas (Zod)** : valident les structures d'entrée/sortie et règles de cohérence (par exemple `createRuleConfigurationBody`, `updateRuleConfigurationBody`, `ruleConfigurationSchema`).
* **Contrôleurs** : extraient les paramètres/requêtes typés, délèguent au service métier et formattent la réponse HTTP.
* **Services** : portent la logique métier et les transactions Prisma (contrôles d'existence, verrouillage des voeux après publication, versioning des configurations, rejeu, comparaison, gestion des erreurs).
* **Prisma** : assure le mapping objet-relationnel et l'exécution des requêtes sur PostgreSQL à partir de `schema.prisma`.

### Documentation des routes API

La documentation **Swagger** est générée automatiquement depuis les routes et schémas déclarés dans le backend et exposée sur `/docs` (ainsi que `http://localhost:3000/docs` en exposition locale).

---

## Modèle de données

La base PostgreSQL est définie dans `schema.prisma` autour de **14 modèles** et **9 énumérations** (`UserRole`, `Continent`, `EnglishScoreType`, `DevicePlatform`, `AssignmentAlgorithm`, `CriterionValueType`, `NativeCriterion`, `BonusOperator`, `TieBreakDirection`).

### Synthèse des modèles par domaine

| Domaine | Modèle | Rôle et relations clés |
| --- | --- | --- |
| **Utilisateurs & accès** | `User` | Compte (`email` unique, `passwordHash`, `name`, `role` : `STUDENT` / `ADMIN`) ; lié à `StudentProfile` (0..1), `Session` (0..n) et `PushToken` (0..n) |
| **Utilisateurs & accès** | `Session` | Session authentifiée (`tokenHash` unique, `expiresAt`) rattachée à `User` (cascade à la suppression) |
| **Utilisateurs & accès** | `PushToken` | Jeton de notification mobile (`token` unique, `platform` : `IOS` / `ANDROID`) rattaché à `User` |
| **Mobilité étudiante** | `StudentProfile` | Profil étudiant (1..1 avec `User`) ; porte `Wish`, `CriterionValue` et `AssignmentResult` |
| **Mobilité étudiante** | `Wish` | Vœu classé (`rank`) d'un `StudentProfile` pour une `University` ; unicité sur `(studentProfileId, universityId)` et `(studentProfileId, rank)` |
| **Destinations** | `University` | Établissement partenaire (`name` unique, localisation & `continent`, `placesAvailable`, `minGpa`, exigences d'anglais, durée/période, coûts et `sources` JSON) ; lié à `Photo`, `Module`, `Wish` et `AssignmentResult` |
| **Destinations** | `Module` | Module académique d'une `University` (`name`, `code`, `description`, `ECTS`, `universityId` indexé, cascade à la suppression de l'université) |
| **Destinations** | `Photo` | Visuel d'une `University` (`url`, `alt`, `caption`, `license`, `author`, `credit`) |
| **Moteur de règles** | `CriterionDefinition` | Définition d'un critère (`name` unique, `nativeKey` optionnel : `GPA` / `IELTS` / `TOEIC`, `dataType` : `BOOLEAN` / `INTEGER` / `FLOAT`, `enabled`, bornes `minValue`/`maxValue`) |
| **Moteur de règles** | `CriterionValue` | Valeur d'un critère (`value` en `JsonB`) pour un `StudentProfile` ; unique sur `(studentId, criterionId)` |
| **Moteur de règles** | `RuleConfiguration` | Version d'une règle (`lineageId`, `version`, `name`, `description`, `isHistorical`) ; regroupe pondérations, bonus et départages, et alimente `AlgorithmRun` |
| **Moteur de règles** | `RuleCriterionWeight` | Pondération d'un critère dans une `RuleConfiguration` (`weight`, `minThreshold`, `maxThreshold`, `isPenalty`) |
| **Moteur de règles** | `RuleBonus` | Bonus conditionnel dans une `RuleConfiguration` (`operator` : `GTE` / `LTE`, `threshold`, `points`) |
| **Moteur de règles** | `RuleTieBreaker` | Critère de départage ordonné (`position` unique par configuration, `direction` : `DESC` / `ASC`) |
| **Affectation** | `AlgorithmRun` | Exécution d'un algorithme (`GALE_SHAPLEY` / `BOSTON`) sur une `RuleConfiguration`, avec `seed`, empreintes (`inputChecksum`, `resultChecksum`), auto-relation `sourceRunId` (*what-if*), métriques et `AssignmentResult` |
| **Affectation** | `AssignmentResult` | Résultat d'affectation d'un `StudentProfile` pour un `AlgorithmRun` (`universityId` et `finalRank` optionnels, `score`, `explanation` JSON) |

### Diagramme relationnel

```mermaid
erDiagram
    User ||--o| StudentProfile : has
    User ||--o{ Session : has
    User ||--o{ PushToken : registers

    StudentProfile ||--o{ Wish : submits
    StudentProfile ||--o{ CriterionValue : has
    StudentProfile ||--o{ AssignmentResult : receives

    University ||--o{ Photo : illustrates
    University ||--o{ Module : offers
    University ||--o{ Wish : targeted_by
    University ||--o{ AssignmentResult : assigned_in

    CriterionDefinition ||--o{ CriterionValue : typed_by
    CriterionDefinition ||--o{ RuleCriterionWeight : weighted_in
    CriterionDefinition ||--o{ RuleBonus : evaluated_in
    CriterionDefinition ||--o{ RuleTieBreaker : breaks_ties_in

    RuleConfiguration ||--o{ RuleCriterionWeight : defines
    RuleConfiguration ||--o{ RuleBonus : defines
    RuleConfiguration ||--o{ RuleTieBreaker : defines
    RuleConfiguration ||--o{ AlgorithmRun : used_by

    AlgorithmRun ||--o{ AlgorithmRun : derives_what_if
    AlgorithmRun ||--o{ AssignmentResult : produces


```

---

## Moteur de règles

### Format de configuration

Une configuration de règles (`RuleConfiguration`) est versionnée par `lineageId` et `version` (`isHistorical` marquant les versions archivées) et s'appuie sur des `CriterionDefinition` (dont `enabled` contrôle la prise en compte lors des calculs) :

* **Pondérations (`criterionWeights` / `RuleCriterionWeight`)** : définissent le `weight` d'un critère, des seuils optionnels `minThreshold` et `maxThreshold` (qui éliminent un étudiant hors seuils) et `isPenalty` (qui soustrait la contribution au lieu de l'ajouter). Les valeurs numériques sont normalisées selon `[minValue, maxValue]` du critère et les booléens valent `1` ou `0`.
* **Bonus (`bonuses` / `RuleBonus`)** : ajoutent `points` lorsque la valeur du critère vérifie `operator` (`GTE` ou `LTE`) face à `threshold`.
* **Critères de départage (`tieBreakers` / `RuleTieBreaker`)** : ordonnés par `position` (unique par configuration), chacun précise une `direction` (`DESC` ou `ASC`) appliquée en cas d'égalité de score avant un tirage déterministe piloté par `seed`.

### Procédure d'ajout d'un critère

1. **Créer la définition (`CriterionDefinition`)** : déclarer le critère avec un nom unique, un `dataType` (`BOOLEAN`, `INTEGER`, `FLOAT`), ses bornes éventuelles (`minValue`, `maxValue` avec `minValue <= maxValue`), sa description et son état `enabled`. Les critères natifs (`nativeKey` : `GPA`, `IELTS`, `TOEIC`) ne peuvent pas être supprimés ni changer de `dataType`.
2. **Renseigner les valeurs étudiantes (`CriterionValue`)** : enregistrer les valeurs par étudiant (`upsertForStudent` / `batchUpsertForStudent`) ou en masse pour le critère (`upsertForCriterion`, avec validation de l'existence des profils étudiants, absence de doublons et cohérence du type/bornes via `criterionValueIssue`).
3. **Associer le critère à une configuration (`RuleConfiguration`)** : l'intégrer dans `criterionWeights`, `bonuses` ou `tieBreakers` d'une configuration active (générant une nouvelle version sous le même `lineageId` et archivant la version précédente). Si le critère est déjà utilisé par une configuration ou possède des valeurs étudiantes (lors d'une tentative de changement de type), la suppression ou modification bloquante renvoie une erreur de conflit (`ConflictError`) ; il convient alors de désactiver le critère (`enabled: false`).

---

## Algorithmes

### Principe et éligibilité

L'exécution (`runMatching` dans `index.ts`) s'articule autour de quatre phases :

1. **Classement (`rankStudents`)** : calcule le score et la priorité de chaque étudiant à partir des règles pondérées, pénalités, bonus (`GTE` / `LTE`), critères de départage (`ASC` / `DESC`) et d'un tirage déterministe piloté par `seed` en cas d'égalité persistante.
2. **Éligibilité (`buildEligibility`)** : détermine pour chaque voeu d'un étudiant les motifs éventuels d'inéligibilité (`RULE_THRESHOLD_NOT_MET` si éliminé par les règles, `GPA_BELOW_MINIMUM` si le GPA est absent ou inférieur à `minGpa`, `ENGLISH_BELOW_MINIMUM` si l'exigence de langue n'est pas satisfaite). Quand le score de l'étudiant provient d'un autre test (`TOEIC` vs `IELTS`), la comparaison s'appuie sur la grille **CEFR** (`A1` à `C2`, avec `TOEIC` jusqu'à `C1` et `IELTS` jusqu'à `C2`).
3. **Affectation (`galeShapley` ou `boston`)** :

* **`GALE_SHAPLEY`** : acceptation différée. Les étudiants libres postulent dans l'ordre de leurs voeux éligibles ; chaque université garde provisoirement les meilleurs candidats dans la limite de sa capacité et rejette le moins prioritaire si la capacité est dépassée, qui redevient libre. L'affectation est **stable**.
* **`BOSTON`** : acceptation immédiate par tours. Au tour `k`, les étudiants non encore affectés qui ont placé une université éligible en `k`-ième voeu postulent ; chaque université attribue définitivement ses places restantes aux meilleurs candidats et enregistre `filledAtRank` si elle atteint sa capacité. Il favorise davantage les premiers voeux mais peut générer des paires bloquantes.

4. **Évaluation et explication (`evaluation.ts`)** : calcule les métriques globales (`studentCount`, `successfulAssignments`, `firstChoicePercentage`, `nonAssignedPercentage`, `averageRank`, `blockingPairCount`, `isStable`) et produit pour chaque voeu un statut (`OBTAINED`, `NOT_NEEDED`, `NOT_OBTAINED`) ainsi que les raisons (`CAPACITY_REACHED`, `FILLED_IN_EARLIER_ROUND`, `TIE_BREAK_LOST` ou motifs d'inéligibilité).

### Complexité

TODO

### Protocole de test et résultats du comparatif

Les tests automatisés (`matching.test.ts` et `scoring.test.ts`) vérifient les propriétés suivantes :

* **Stabilité (`Gale-Shapley`)** : sur **50 instances aléatoires** (`seed = 1..50`, `300` étudiants, `25` universités), aucune paire bloquante n'est détectée (`blockingPairCount === 0`, `isStable === true`) et les capacités des universités sont respectées.
* **Premier choix vs stabilité (`Boston` vs `Gale-Shapley`)** : sur **20 instances aléatoires** (`seed = 1..20`), `Boston` obtient toujours un `firstChoicePercentage` supérieur ou égal à celui de `Gale-Shapley`, tout en pouvant laisser des paires bloquantes (par exemple `blockingPairCount = 1` sur le cas test à 3 étudiants et 2 universités avec raison `FILLED_IN_EARLIER_ROUND`, contre `blockingPairCount = 0` pour `Gale-Shapley`).
* **Reproductibilité** : pour une instance donnée (`seed = 7`) et un `seed` d'exécution fixé (`42`), `inputChecksum`, `resultChecksum` et `metrics` sont identiques d'une exécution à l'autre.

## Flux de données et Docker

### Docker Compose et Nginx

Le déploiement est orchestré par `docker-compose.yml` et `nginx.conf.template` :

* **`db`** (`postgres:18-alpine`) : persiste les données sur le volume `pgdata` (`/var/lib/postgresql`), expose `127.0.0.1:${POSTGRES_PORT:-5432}:5432`, vérifie sa disponibilité via `pg_isready` (`healthcheck`), redémarre sauf arrêt explicite (`restart: unless-stopped`) et appartient au réseau `backend`.
* **`backend`** (build `./back-end`) : attend `db` (`service_healthy`), écoute sur `0.0.0.0:3000`, expose `127.0.0.1:${PORT:-3000}:3000`, utilise le réseau `backend` et lit les variables d'environnement (`DATABASE_URL`, `TRUST_PROXY`, `LOGIN_RATE_LIMIT_MAX`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SEED`, `STUDENT_COUNT`, `SCENARIO`, `STUDENT_PASSWORD_SECRET`, `APNS_*`).
* **`frontend`** (build `./frontend`) : dépend de `backend`, écoute sur le port interne `3000`, et appartient aux réseaux `frontend` et `backend`.
* **`proxy`** (`nginx:alpine`) : monte `./nginx.conf.template` en `/etc/nginx/templates/default.conf.template:z`, expose le port `80:80`, dépend de `frontend` et `backend`, reçoit `API_URL=http://backend:3000` et appartient aux réseaux `frontend` et `backend`.
* **Réseaux et volumes** : réseaux `frontend` et `backend`, et volume nommé `pgdata`.
* **Routage Nginx** : `/api` et `/docs` sont dirigés vers `$API_URL` (`http://backend:3000`), tandis que `/` est dirigé vers `http://frontend:3000`.

Pour plus d'informations sur le déploiement, consultez [DEPLOYMENT.md](https://www.google.com/search?q=./DEPLOYMENT.md).

### Garde-fous applicatifs côté backend

* **Authentification (`auth.service.ts`)** : vérification avec hash factice en cas d'email inconnu (anti-énumération par timing), stockage du hash SHA-256 des jetons de session avec date d'expiration (`expiresAt`) et nettoyage des sessions expirées lors de la connexion.
* **Voeux (`wish.service.ts`)** : remplacement transactionnel des voeux d'un étudiant après vérification du profil, de l'existence des universités et de l'absence d'exécution publiée (`publishedAt !== null`, qui verrouille les voeux via `ConflictError`).
* **Exécutions et publication (`assignmentRun.service.ts`, `assignment.service.ts`)** : création transactionnelle de `AlgorithmRun` et `AssignmentResult` (depuis la base ou depuis le `inputSnapshot` d'une exécution `sourceRunId`), publication garantissant une seule exécution publiée à la fois, interdiction de supprimer une exécution publiée sans dépublication préalable, rejeu (`replay`) contrôlant `inputChecksum` et `resultChecksum`, comparaison (`compare`) entre deux exécutions et consultation du résultat publié côté étudiant (`findPublishedForUser`).
* **Initialisation des données (`demoData.service.ts`)** : `seedDemoData` réinitialise et peuple les données de démonstration dans une transaction (hachage des mots de passe étudiants par lots de `50`), `ensureAdminFromEnv` crée le compte administrateur si absent, et `seedIfEmpty` n'initialise que si la base est vide (`universities === 0 && users === 0`).

---

## Données externes

### Universités

Le fichier `universities.json` (associé à `./universities-schema.json`) répertorie les universités partenaires. Chaque entrée renseigne :

* **Localisation et identité** : `name`, `country`, `city`, `latitude`, `longitude`, `continent`.
* **Admission et calendrier** : `description`, `language`, `placesAvailable`, `minGpa`, `requiredEnglishLevelType` (`TOEIC` / `IELTS`), `requiredEnglishLevelScore`, `durationMonths`, `periodStart`, `periodEnd`.
* **Coûts** : `fees`, `costAccommodation`, `costFood`, `costTransport`, `totalMonthlyCost`.
* **Modules, médias et sources** : `modules` optionnels (`name`, `code`, `description`, `ECTS`), `photos` (`url`, `alt`, `caption`, `license`, `author`, `credit`) et `sources` (`fields`, `title`, `url`, `accessedAt`).

### Étudiants

La fonction `generateStudents` (`students-generator.ts`) génère un jeu d'étudiants déterministe à partir de `seed`, `count` et `scenario` :

* **Scénarios** :
* `BASELINE` : multiplicateurs à `1`, aucun continent priorisé (`trendingContinent: null`, `trendingBoost: 1`).
* `OVERSUBSCRIBED` : booste `NORTH_AMERICA` (`trendingBoost: 6`).
* `LOW_ENGLISH` : applique `englishLevelMultiplier: 0.88`.
* `LOW_GPA` : applique `gpaResultMultiplier: 0.9`.


* **Profil** : initialise `seedrandom(String(seed))`, crée `Student <index + 1>` (`student<index + 1>@eccsys.com`), génère un `gpa` normal borné `[2, 4]` (moyenne `3.3`, écart-type `0.35`, ajusté par `gpaResultMultiplier`), tire `IELTS` (`0.25`) ou `TOEIC` avec un score normal discrétisé ajusté par `englishLevelMultiplier`, et calcule `associativeSkill` (`0..5`) selon `ASSOCIATIVE_SKILL_SHARES` et `involvementMultiplier`.
* **Voeux** : trie les universités par `name`, retient jusqu'à `WISH_COUNT = 5` voeux distincts et pondère chaque destination selon sa popularité (`exp(normal(0, 0.5))` et `trendingBoost` si applicable), un tirage `0.5 + rng()`, l'écart au `minGpa` et le respect de `meetsEnglishRequirement` (facteur `1` si conforme, `0.15` sinon).

