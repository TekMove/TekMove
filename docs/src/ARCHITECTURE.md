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
* **Pipeline d'affectation** : calcule le score et la priorité des étudiants, évalue l'éligibilité par voeu (incluant la correspondance entre TOEIC et IELTS), exécute `GALE_SHAPLEY` ou `BOSTON` en tours successifs, lancés un par un par l'administrateur jusqu'à ce que chaque étudiant soit affecté, calcule les métriques, puis enregistre l'exécution, le résumé de chaque tour et les résultats individuels.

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

La base PostgreSQL est définie dans `schema.prisma` autour de **14 modèles** et **10 énumérations** (`UserRole`, `Continent`, `EnglishScoreType`, `DevicePlatform`, `AssignmentRoundKind`, `AssignmentAlgorithm`, `CriterionValueType`, `NativeCriterion`, `BonusOperator`, `TieBreakDirection`).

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
| **Affectation** | `AlgorithmRun` | Exécution d'un algorithme (`GALE_SHAPLEY` / `BOSTON`) sur une `RuleConfiguration`, avec `seed`, empreintes (`inputChecksum`, `resultChecksum`), auto-relation `sourceRunId` (*what-if*), métriques, `rounds` (JSON, résumé de chaque tour joué), `nextRound` (type du prochain tour à lancer, `null` quand l'exécution est terminée) et `AssignmentResult` |
| **Affectation** | `AssignmentResult` | Résultat d'affectation d'un `StudentProfile` pour un `AlgorithmRun` (`universityId`, `finalRank` et `round` optionnels, `score`, `explanation` JSON) |

La migration `20261210120000_assignment_rounds` ajoute `AlgorithmRun.rounds` et `AssignmentResult.round`. Elle reprend les exécutions enregistrées avant elle comme un seul tour (`INITIAL_WISHES`, résultats affectés au tour 1), et passe les places des universités de démonstration à la règle décrite dans [Sources des données](./SOURCES.md), sans toucher aux nombres de places modifiés par un administrateur. La migration `20261214120000_assignment_next_round` ajoute l'énumération `AssignmentRoundKind` et la colonne `AlgorithmRun.nextRound`. Les exécutions enregistrées avant elle gardent `nextRound = null` : elles sont considérées comme terminées. Comme toutes les migrations, elles s'appliquent au démarrage du conteneur backend (`prisma migrate deploy`).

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

L'exécution (`runMatching` dans `index.ts`) classe les étudiants, puis joue le nombre demandé de **tours d'affectation** (`roundCount`, `assignInRounds` dans `rounds.ts`, voir [Tours successifs](#tours-successifs)). Chaque tour de vœux s'articule autour de quatre phases :

1. **Classement (`rankStudents`)** : calcule le score et la priorité de chaque étudiant à partir des règles pondérées, pénalités, bonus (`GTE` / `LTE`), critères de départage (`ASC` / `DESC`) et d'un tirage déterministe piloté par `seed` en cas d'égalité persistante.
2. **Éligibilité (`buildEligibility`)** : détermine pour chaque voeu d'un étudiant les motifs éventuels d'inéligibilité (`RULE_THRESHOLD_NOT_MET` si éliminé par les règles, `GPA_BELOW_MINIMUM` si le GPA est absent ou inférieur à `minGpa`, `ENGLISH_BELOW_MINIMUM` si l'exigence de langue n'est pas satisfaite). Quand le score de l'étudiant provient d'un autre test (`TOEIC` vs `IELTS`), la comparaison s'appuie sur la grille **CEFR** (`A1` à `C2`, avec `TOEIC` jusqu'à `C1` et `IELTS` jusqu'à `C2`).
3. **Affectation (`galeShapley` ou `boston`)**, sur les places encore libres au début du tour :

* **`GALE_SHAPLEY`** : acceptation différée. Les étudiants libres postulent dans l'ordre de leurs voeux éligibles ; chaque université garde provisoirement les meilleurs candidats dans la limite de sa capacité et rejette le moins prioritaire si la capacité est dépassée, qui redevient libre. L'affectation est **stable**.
* **`BOSTON`** : acceptation immédiate par étapes. À l'étape `k`, les étudiants non encore affectés qui ont placé une université éligible en `k`-ième voeu postulent ; chaque université attribue définitivement ses places restantes aux meilleurs candidats et enregistre `filledAtRank` si elle atteint sa capacité. Il favorise davantage les premiers voeux mais peut générer des paires bloquantes.

4. **Évaluation et explication (`evaluation.ts`)** : produit pour chaque voeu du tour un statut (`OBTAINED`, `NOT_NEEDED`, `NOT_OBTAINED`), le numéro du tour (`round`) ainsi que les raisons (`CAPACITY_REACHED`, `FILLED_IN_EARLIER_ROUND`, `TIE_BREAK_LOST` ou motifs d'inéligibilité), et compte les paires bloquantes du tour.

> [!NOTE]
> Les « étapes » de l'algorithme Boston (un rang de voeu après l'autre) ne sont pas les « tours » d'affectation décrits ci-dessous : chaque tour de vœux exécute l'algorithme choisi en entier.

### Tours successifs

L'administrateur lance les tours **un par un**. Il existe quatre types de tours, joués dans cet ordre et numérotés à partir de 1 :

| Tour | Type (`kind`) | Participants | Déroulement |
|---|---|---|---|
| 1 | `INITIAL_WISHES` | Tous les étudiants | L'algorithme choisi affecte les étudiants selon leurs voeux, sur toutes les places. |
| 2 et suivants | `NEW_WISHES` | Étudiants sans place, non éliminés par un seuil de règle | Chaque participant reçoit jusqu'à `5` nouveaux voeux (`NEW_WISHES_PER_ROUND`), tirés sans remise parmi les universités qui ont encore des places, dont il remplit les conditions d'accès (GPA et anglais) et qu'il n'a pas déjà demandées. Le tirage est pondéré par la popularité (`1 +` nombre de voeux reçus par l'université au tour 1) et piloté par `seedrandom("<seed>:round:<k>")`, dans l'ordre des étudiants. L'algorithme choisi affecte ces voeux sur les places restantes. |
| Après les tours de voeux | `REMAINING_SEATS` | Étudiants encore sans place, non éliminés | Traités du meilleur score au plus faible : chacun reçoit la place libre dont les conditions d'accès sont les plus proches de son profil (le moins de conditions non remplies, puis le plus petit écart de GPA, puis le plus petit écart de niveau d'anglais en niveaux CECRL, puis l'ordre des universités). |
| En dernier | `ELIMINATED_STUDENTS` | Étudiants éliminés par un seuil de règle (`RULE_THRESHOLD_NOT_MET`) | Traités après tous les autres, du meilleur score au plus faible, sur les places encore libres, avec le même choix des conditions les plus proches. |

Les tours de voeux s'arrêtent dès qu'aucun étudiant n'a d'université possible, et au plus tard au tour `10` (`MAX_WISH_ROUNDS`). Chaque tour de voeux affecte au moins un étudiant : un étudiant qui participe a au moins un voeu éligible dans une université qui a encore des places. Les tours `REMAINING_SEATS` et `ELIMINATED_STUDENTS`, appelés **tours de placement**, n'ont lieu que s'il reste des étudiants concernés et des places libres ; ils partagent le même code (`placeOnFreeSeats`).

**Lancement tour par tour :**

* `POST /api/assignment-runs` crée l'exécution et joue le tour 1. `POST /api/assignment-runs/:id/rounds` joue le tour suivant. Après chaque tour, `nextRound` donne le type du prochain, ou `null` quand il n'en reste aucun ; `completedAt` est alors renseigné.
* **Un tour ne modifie jamais les précédents.** Jouer le tour `n` recalcule les tours `1` à `n` à partir des entrées figées (`inputSnapshot`) et de la `seed` : les `n − 1` premiers donnent le même résultat, puisque l'algorithme est déterministe. Les étudiants, voeux, règles ou universités modifiés entre deux tours ne changent donc pas une exécution en cours. Le résultat final est le même que si tous les tours avaient été joués d'un coup.
* **Deux lancements simultanés ne jouent qu'un tour** : la mise à jour porte sur `resultChecksum`, et le second lancement reçoit un `409` si l'exécution a changé depuis sa lecture. Lancer un tour quand il n'en reste aucun donne aussi un `409`.
* **La publication attend le dernier tour** : `POST /api/assignment-runs/:id/publication` répond `409` tant que `nextRound` n'est pas `null`. Un résultat publié ne change donc plus.
* **Le rejeu** (`replay`) joue le même nombre de tours que l'exécution enregistrée, terminée ou non.

Règles à retenir :

* **Seuils de règle** : un étudiant éliminé par un seuil ne peut obtenir aucun voeu. Il participe au tour 1, où tous ses voeux sont `NOT_OBTAINED` avec le motif `RULE_THRESHOLD_NOT_MET`, ne reçoit pas de nouveaux voeux et n'est placé qu'au tour `ELIMINATED_STUDENTS`, une fois tous les autres étudiants servis. Le seuil ne le prive donc pas d'une place : il le fait passer après tout le monde.
* **Affectation hors conditions** : dans les tours de placement, un étudiant peut recevoir une université dont il ne remplit pas toutes les conditions d'accès. Son explication liste alors ces conditions (`GPA_BELOW_MINIMUM`, `ENGLISH_BELOW_MINIMUM`) sur la ligne `OBTAINED`, avec `rank = 1` et `cutoffScore = null` ; `AssignmentResult.finalRank` vaut `null`. Le motif `RULE_THRESHOLD_NOT_MET` n'y figure pas et n'entre pas dans le choix de la place : il concerne l'étudiant, pas l'université.
* **Métriques** : `successfulAssignments` et `nonAssignedPercentage` portent sur tous les tours joués. `firstChoicePercentage` et `averageRank` portent sur les voeux des étudiants, c'est-à-dire le tour 1. `blockingPairCount` additionne les paires bloquantes de chaque tour de voeux (toujours `0` avec Gale-Shapley).
* **Résumé par tour** : `AlgorithmRun.rounds` contient un objet par tour joué : `round`, `kind`, `unassignedBefore` (étudiants sans place au début du tour), `participants`, `assigned`, `seatsBefore` (places libres au début du tour), `rankDistribution` (affectés selon le rang du voeu obtenu dans le tour, vide pour les tours de placement) et `outsideConditions` (affectés sans remplir toutes les conditions d'accès, tours de placement).

### Comportement des algorithmes

#### Garanties communes

Quel que soit l'algorithme choisi :

* **Chaque étudiant est placé** dès que le nombre total de places est au moins égal au nombre d'étudiants (`1100` places pour `1000` étudiants dans le scénario de référence). Les tours de placement donnent une place libre à chaque étudiant restant, et il en reste toujours une, puisque chaque place attribuée l'a été à un étudiant différent. Avec moins de places que d'étudiants, toutes les places sont attribuées ; les étudiants éliminés par un seuil, qui passent en dernier, sont alors les premiers à rester sans affectation.
* **Capacités respectées** : une université ne reçoit jamais plus d'étudiants que `placesAvailable`.
* **Conditions respectées dans les tours de voeux** : un étudiant n'obtient un voeu que s'il remplit les conditions d'accès de l'université et n'est pas éliminé par un seuil. Seuls les tours de placement peuvent affecter hors conditions, et l'explication le signale.
* **Ordre de passage** : voeux, puis nouveaux voeux, puis places restantes, puis étudiants éliminés par un seuil. Une affectation est définitive : chaque tour ne porte que sur les places restées libres.
* **Placement identique** : les tours de placement ne dépendent pas de l'algorithme. Les deux algorithmes n'y diffèrent que par les étudiants et les places que leurs tours de voeux ont laissés.
* **Reproductibilité** : la même `seed` et les mêmes données donnent les mêmes voeux tirés et le même résultat ; le rejeu le vérifie avec `resultChecksum`.

#### Différences entre Gale-Shapley et Boston

| | `GALE_SHAPLEY` | `BOSTON` |
|---|---|---|
| Attribution d'une place | Provisoire jusqu'à la fin du tour : un étudiant plus prioritaire peut la reprendre. | Définitive dès l'étape où l'étudiant postule. |
| Stabilité | Stable : aucune paire bloquante (`blockingPairCount = 0`). | Peut créer des paires bloquantes : un étudiant perd une université remplie à une étape antérieure par des étudiants moins prioritaires qui l'avaient placée plus haut dans leurs voeux (motif `FILLED_IN_EARLIER_ROUND`). |
| Premiers voeux | Jamais plus de premiers voeux obtenus que Boston. | Le plus de premiers voeux possible : à l'étape 1, chaque université donne ses places aux étudiants qui l'ont demandée en premier. Le rang moyen du voeu obtenu est aussi plus faible dans les mesures ci-dessous. |
| Tours suivants | Dans les mesures ci-dessous, un peu plus d'étudiants affectés au tour 1. | Dans les mesures ci-dessous, un peu moins d'étudiants affectés au tour 1, donc un peu plus d'étudiants dans les tours suivants. |

#### Mesures

Base de démonstration : `1000` étudiants du scénario de référence, `1100` places, graine `42`.

Configuration par défaut, sans seuil éliminatoire :

| Indicateur | Gale-Shapley | Boston |
|---|---|---|
| Affectés au tour 1 (voeux) | 68,9 % | 67,3 % |
| Affectés au tour 2 (nouveaux voeux) | 3,2 % | 3,6 % |
| Placés sur les places restantes (tour 3) | 27,9 % | 29,1 % |
| Étudiants affectés | 100 % | 100 % |
| Premier voeu obtenu | 44,6 % | 52,8 % |
| Rang moyen du voeu obtenu (tour 1) | 1,65 | 1,41 |
| Paires bloquantes | 0 | 249 |

Règle unique sur le GPA avec un seuil éliminatoire minimum de `3,0`, qui écarte `188` étudiants :

| Indicateur | Gale-Shapley | Boston |
|---|---|---|
| Affectés au tour 1 (voeux) | 66,5 % | 64,1 % |
| Affectés par de nouveaux voeux | 3,3 % (tours 2 et 3) | 3,1 % (tour 2) |
| Placés sur les places restantes | 11,4 % (tour 4) | 14 % (tour 3) |
| Écartés par le seuil, placés en dernier | 18,8 % (tour 5) | 18,8 % (tour 4) |
| Étudiants affectés | 100 % | 100 % |
| Premier voeu obtenu | 43,4 % | 51 % |
| Rang moyen du voeu obtenu (tour 1) | 1,63 | 1,39 |
| Paires bloquantes | 0 | 176 |

Dans ces mesures, tous les étudiants des tours de placement ont reçu une université dont ils ne remplissent pas toutes les conditions d'accès : un étudiant qui remplissait les conditions d'une université encore libre l'a obtenue par un nouveau voeu. Les valeurs varient légèrement d'une base à l'autre, car les identifiants des étudiants (qui fixent leur ordre et le tirage au sort des égalités) sont générés à l'initialisation.

### Complexité

Notations, avec les valeurs du scénario de référence :

| Symbole | Signification | Valeur |
|---|---|---|
| `S` | Étudiants | `1000` |
| `U` | Universités | `100` |
| `V` | Voeux par étudiant, dans un tour | `5` |
| `C` | Places de la plus grande université | `18` |
| `K` | Règles, bonus et critères de départage de la configuration | `7` |
| `T` | Tours de voeux joués | `2`, au plus `10` (`MAX_WISH_ROUNDS`) |

#### Les deux algorithmes

Coût d'un tour de voeux, dans le pire cas :

| | `GALE_SHAPLEY` | `BOSTON` |
|---|---|---|
| Temps | `O(S × V × C)` | `O(S × V × log S)` |
| Mémoire | `O(S)` | `O(S)` |
| Voeux examinés au tour 1, sur `5000` | environ `2700` | environ `2600` |

* **Gale-Shapley** : un étudiant ne demande jamais deux fois la même université, il y a donc au plus `S × V` demandes. Pour chacune, l'université insère l'étudiant dans sa liste triée par priorité : la position se trouve en `O(log C)` par dichotomie, puis l'insertion décale au plus `C` étudiants. Le moins prioritaire est toujours le dernier de la liste, il se retire donc en temps constant.
* **Boston** : il y a `V` étapes, une par rang de voeu. Chacune parcourt les `S` étudiants, puis trie les candidats de chaque université, soit au plus `S` étudiants à trier par étape.

Les deux algorithmes s'arrêtent donc toujours. Avec `5` voeux et des universités de `18` places au plus, leur temps est presque proportionnel au nombre d'étudiants.

#### L'exécution complète

L'algorithme n'est qu'une partie du calcul. Les autres étapes sont communes aux deux :

| Étape | Fonction | Temps (pire cas) | Fréquence |
|---|---|---|---|
| Classement des étudiants | `rankStudents` | `O(S × K × log S)` | Une fois |
| Éligibilité des voeux | `buildEligibility` | `O(S × V)` | Chaque tour de voeux |
| Affectation | `galeShapley` ou `boston` | Voir ci-dessus | Chaque tour de voeux |
| Explications et paires bloquantes | `evaluateMatching` | `O(S × V)` | Chaque tour de voeux |
| Tirage des nouveaux voeux | `drawNewWishes` | `O(S × U)` | Après chaque tour de voeux, sauf le dixième |
| Tour de placement | `placeOnFreeSeats` | `O(S × log S + S × U)` | Au plus deux fois |

* **Paires bloquantes** : elles se comptent en comparant chaque étudiant au dernier admis de chacune des universités qu'il préfère, sans comparer les étudiants deux à deux.
* **Nouveaux voeux et placement** : chaque étudiant sans place est comparé aux universités. Ce sont les seules étapes qui dépendent de `U`. Le tirage a lieu dès la fin du tour précédent, pour annoncer le type du tour suivant (`nextRound`).
* **Total** : `V`, `C` et `K` restent petits et `T` ne dépasse pas `10`. Le temps évolue donc en `O(S × log S + S × U)`, quel que soit l'algorithme.
* **Mémoire** : `O(S × (U + V × T))`, pour les universités accessibles à chaque étudiant sans place et les explications de chaque tour.
* **Lancement tour par tour** : jouer le tour `n` recalcule les tours `1` à `n`. Une exécution compte au plus `12` tours (`10` de voeux et `2` de placement), ce qui borne ce surcoût.

### Temps de calcul

#### Ce que mesure `durationMs`

Le temps affiché dans l'administration est `AlgorithmRun.durationMs`, en millisecondes. Il est mesuré par `runMatching` avec `performance.now()`.

* **Inclus** : le classement des étudiants et tous les tours joués, y compris le tirage qui annonce le tour suivant.
* **Exclus** : la lecture et l'écriture en base, la validation des données et le calcul des empreintes (`inputChecksum`, `resultChecksum`).
* **Valeur enregistrée** : celle du dernier lancement. Comme chaque lancement recalcule les tours précédents, elle couvre les tours `1` à `n` et augmente avec le nombre de tours. Deux simulations ne se comparent donc sur ce point qu'avec tous leurs tours lancés.

#### Temps pour 1000 étudiants

Données des [mesures précédentes](#mesures) : `1000` étudiants du scénario de référence, `100` universités, `1100` places, graine `42`. Chaque cellule donne la médiane, puis entre parenthèses le temps sous lequel restent 95 % des exécutions.

| Configuration | Tours joués | Gale-Shapley | Boston |
|---|---|---|---|
| Par défaut | Tour 1 | 13,1 ms (16,0) | 13,4 ms (16,2) |
| Par défaut | Tous | **19,6 ms** (26,0) | **20,5 ms** (28,8) |
| Seuil de GPA à `3,0` | Tour 1 | 9,9 ms (11,7) | 10,2 ms (11,8) |
| Seuil de GPA à `3,0` | Tous | 17,5 ms (24,3) | 18,3 ms (21,3) |

**Les deux algorithmes prennent le même temps, à environ 1 ms près** : le temps de calcul n'est pas un critère pour choisir entre eux. Boston est un peu plus long au total alors que son affectation est plus rapide, car il laisse plus d'étudiants sans place au tour 1.

Répartition des étapes, avec la configuration par défaut (médianes) :

| Étape | Gale-Shapley | Boston |
|---|---|---|
| Classement des étudiants | 4,1 ms | 4,1 ms |
| Éligibilité des voeux (tour 1) | 1,1 ms | 1,1 ms |
| **Affectation seule (tour 1)** | **0,6 ms** | **0,5 ms** |
| Explications et paires bloquantes (tour 1) | 0,5 ms | 0,5 ms |
| Recherche des universités accessibles aux étudiants sans place | 5,6 ms | 5,8 ms |
| Tour de placement | 6,4 ms | 6,6 ms |

L'essentiel du temps va au classement et à la comparaison des étudiants sans place avec les universités, et non à l'algorithme lui-même.

#### Évolution avec le nombre d'étudiants

Même configuration par défaut, tous les tours joués, `100` universités dont les places augmentent dans la même proportion que les étudiants (médianes) :

| Étudiants | Gale-Shapley | Boston |
|---|---|---|
| `1000` | 19,1 ms | 19,9 ms |
| `2000` | 38,8 ms | 40,8 ms |
| `4000` | 82,6 ms | 85,6 ms |
| `8000` | 175,0 ms | 178,8 ms |

Le temps fait un peu plus que doubler quand le nombre d'étudiants double, ce qui correspond à la complexité annoncée.

#### Temps observé dans l'application

Les mêmes simulations lancées par l'API, sur une base PostgreSQL locale, donnent des `durationMs` un peu plus élevés :

| Lancement | `durationMs` | Réponse complète de l'API |
|---|---|---|
| Tour 1 | 16 à 24 ms | 0,2 à 0,3 s |
| Dernier tour | 24 à 38 ms | 0,2 à 0,3 s |

La première simulation après un démarrage du serveur est plus lente (environ 30 ms au tour 1, 40 ms au dernier), le temps que Node.js optimise le code. L'attente de l'administrateur vient donc surtout de la base de données et de la préparation des données, pas du calcul.

#### Protocole de mesure

* **Machine** : Intel Core i7-13650HX, Linux sous WSL2, Node.js 22.23. Les valeurs changent d'une machine à l'autre ; les rapports entre elles sont plus parlants que les valeurs elles-mêmes.
* **Temps pour 1000 étudiants** : `runMatching` appelé directement, sans base de données, `500` fois par cas après `100` exécutions de mise en route. Les deux algorithmes tournent en alternance dans le même processus, sur les mêmes données.
* **Évolution** : même méthode, `100` mesures par cas.
* **Application** : `24` simulations complètes par algorithme, sur deux démarrages du serveur, un par algorithme lancé en premier.
* **Pour vérifier sur une autre machine** : lancer tous les tours d'une simulation, puis utiliser **Rejouer** plusieurs fois. Chaque rejeu recalcule la même affectation et affiche son propre temps (`POST /api/assignment-runs/:id/replay`).

### Protocole de test et résultats du comparatif

Les tests automatisés (`matching.test.ts` et `scoring.test.ts`) vérifient les propriétés suivantes :

* **Stabilité (`Gale-Shapley`)** : sur **50 instances aléatoires** (`seed = 1..50`, `300` étudiants, `25` universités), aucune paire bloquante n'est détectée (`blockingPairCount === 0`, `isStable === true`) et les capacités des universités sont respectées.
  * Un second comptage, écrit dans le test à partir de la définition d'une paire bloquante et non avec le code de l'algorithme, donne aussi zéro sur 20 instances, et trouve bien des paires bloquantes avec `Boston`.
  * Quand une université ouvre des places, aucun étudiant n'obtient un moins bon voeu au tour 1 (20 instances).
* **Premier choix vs stabilité (`Boston` vs `Gale-Shapley`)** : sur **20 instances aléatoires** (`seed = 1..20`), `Boston` obtient toujours un `firstChoicePercentage` supérieur ou égal à celui de `Gale-Shapley`, tout en pouvant laisser des paires bloquantes (par exemple `blockingPairCount = 1` sur le cas test à 3 étudiants et 2 universités avec raison `FILLED_IN_EARLIER_ROUND`, contre `blockingPairCount = 0` pour `Gale-Shapley`).
* **Reproductibilité** : pour une instance donnée (`seed = 7`) et un `seed` d'exécution fixé (`42`), `inputChecksum`, `resultChecksum`, `metrics`, `rounds` et les résultats individuels sont identiques d'une exécution à l'autre.
* **Tours successifs** :
  * avec plus de places que d'étudiants (20 instances de `120` étudiants, les deux algorithmes), tous les étudiants sont affectés et `nonAssignedPercentage === 0` ;
  * avec moins de places que d'étudiants (10 instances de `400` étudiants), toutes les places sont attribuées ;
  * les nouveaux voeux ne portent que sur des universités éligibles, avec des places libres et pas encore demandées ;
  * au tour `REMAINING_SEATS`, l'étudiant reçoit l'université aux conditions les plus proches, avec les conditions non remplies dans son explication ;
  * un étudiant éliminé par un seuil de règle n'obtient aucun voeu et n'est placé qu'au tour `ELIMINATED_STUDENTS`, après tous les autres, sur l'université aux conditions les plus proches ;
  * un étudiant ne reste sans affectation que lorsqu'il n'y a plus de place libre ;
  * joués un par un (20 instances, les deux algorithmes), les tours donnent le même résultat que joués d'un coup, chaque tour est du type annoncé par `nextRound`, et aucune affectation déjà obtenue ne change ;
  * pour chaque exécution, une seule ligne `OBTAINED` par étudiant affecté, dans le tour où il est affecté, des tours numérotés de 1 à n, et une somme des affectés par tour égale à `successfulAssignments`.
* **API** (`api.test.ts`) : un lancement joue un seul tour, même pour deux lancements simultanés ; la publication est refusée tant qu'il reste un tour ; une fois tous les tours lancés, la simulation sur la base de test affecte tous les étudiants, le filtre `round` des résultats renvoie exactement les affectés de chaque tour, et le résultat publié côté étudiant contient ses 5 voeux du tour 1 et une seule ligne `OBTAINED`.
* **Universités et simulations** (`api.test.ts`) : une université ajoutée ou modifiée ne compte que dans les simulations lancées ensuite ; les précédentes gardent leurs données et se rejouent à l'identique ; la supprimer ne retire que les simulations qui l'utilisent.
* **Bout en bout** (`frontend/e2e/`) : avec chaque algorithme, un étudiant qui met en premier voeu une université ajoutée par l'administration l'obtient, et la somme des affectés de chaque tour est égale au nombre d'étudiants.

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
* **Exécutions et publication (`assignmentRun.service.ts`, `assignment.service.ts`)** : création transactionnelle de `AlgorithmRun` et `AssignmentResult` (depuis la base ou depuis le `inputSnapshot` d'une exécution `sourceRunId`), lancement des tours un par un (`launchNextRound`, voir [Tours successifs](#tours-successifs)), publication réservée aux exécutions terminées et garantissant une seule exécution publiée à la fois, interdiction de supprimer une exécution publiée sans dépublication préalable, rejeu (`replay`) contrôlant `inputChecksum` et `resultChecksum`, filtre des résultats par tour (`round`), comparaison (`compare`) entre deux exécutions et consultation du résultat publié côté étudiant (`findPublishedForUser`).
* **Universités (`university.service.ts`, `university.schema.ts`)** : l'administration ajoute (`POST /api/universities`), modifie (`PATCH /api/universities/:id`) et supprime (`DELETE /api/universities/:id`) les universités. Les contrôles :
  * **champs essentiels** obligatoires à l'ajout : identité, coordonnées, `continent`, présentation, langue, places, `minGpa`, exigence d'anglais, durée et période. Frais, coûts, photos, modules et sources sont facultatifs ; `null` vide un champ facultatif ;
  * **cohérence** : `periodEnd` après `periodStart`, score d'anglais dans l'échelle et au pas du test (IELTS de `0` à `9` par `0,5`, TOEIC de `10` à `990` par `5`), sinon `400` ;
  * **nom unique à l'adresse près** : deux noms qui donnent la même adresse publique (`slugify`, `back-end/src/utils/slug.ts`, même règle que le site) sont refusés (`409`), un nom sans lettre ni chiffre aussi (`400`) ;
  * **`totalMonthlyCost` calculé** par l'API : la somme des trois coûts mensuels, ou `null` s'il en manque un ; il n'est plus accepté en entrée ;
  * **photos sourcées** (au plus deux, campus puis ville) : `url` (l'image), `credit` (la page source), `alt`, `author` et `license` obligatoires. Les deux liens sont en `https` et différents l'un de l'autre. Ils peuvent venir d'un autre site que Wikimedia Commons, mais pas d'un moteur de recherche ni du site d'une université : l'API ne le vérifie pas, c'est une règle pour l'administration (voir le [guide administrateur](./ADMIN_GUIDE.md#photos)). Si l'un des deux est sur `commons.wikimedia.org`, `url` doit être en `/wiki/Special:FilePath/<fichier>` et `credit` en `/wiki/File:<fichier>`, pour le **même fichier**. L'API vérifie la forme des liens, mais ne télécharge jamais l'image : c'est le navigateur du visiteur qui la charge depuis son site d'origine (voir [ADR-18](./DECISIONS.md#adr-18--photos-des-universités--sous-licence-libre-et-toujours-sourcées)). Le formulaire du site convertit les autres formes de lien Commons ou Wikipédia (`frontend/src/lib/commons.ts`) ;
  * **suppression** : `GET /api/universities/:id/deletion-impact` donne, avant confirmation, la simulation publiée qui utilise l'université (ou `null`), le nombre de simulations non publiées qui l'utilisent et le nombre de vœux qui la citent. Une simulation l'utilise si son `inputSnapshot` la contient ou si l'un de ses résultats y affecte un étudiant. La suppression est refusée (`409`) tant que la simulation publiée l'utilise ; sinon, une transaction supprime les simulations qui l'utilisent, les vœux qui la citent et l'université (avec ses photos et modules), puis renumérote les vœux restants des étudiants concernés à partir de `1`, dans le même ordre (voir [ADR-19](./DECISIONS.md#adr-19--supprimer-une-université-supprime-les-simulations-non-publiées-qui-lutilisent)).
* **Initialisation des données (`demoData.service.ts`)** : `seedDemoData` réinitialise et peuple les données de démonstration dans une transaction (hachage des mots de passe étudiants par lots de `50`), `ensureAdminFromEnv` crée le compte administrateur si absent, et `seedIfEmpty` n'initialise que si la base est vide (`universities === 0 && users === 0`).

---

## Données externes

### Universités

Le fichier `universities.json` (associé à `./universities-schema.json`) répertorie les universités partenaires. Chaque entrée renseigne :

* **Localisation et identité** : `name`, `country`, `city`, `latitude`, `longitude`, `continent`.
* **Admission et calendrier** : `description`, `language`, `placesAvailable`, `minGpa`, `requiredEnglishLevelType` (`TOEIC` / `IELTS`), `requiredEnglishLevelScore`, `durationMonths`, `periodStart`, `periodEnd`.
* **Coûts** : `fees`, `costAccommodation`, `costFood`, `costTransport`, `totalMonthlyCost`.
* **Modules, médias et sources** : `modules` optionnels (`name`, `code`, `description`, `ECTS`), `photos` (`url`, `alt`, `caption`, `license`, `author`, `credit`) et `sources` (`fields`, `title`, `url`, `accessedAt`).

Ce fichier n'est chargé que sur une base vide, ou par `npm run db:seed`, qui réinitialise toute la base. Ensuite, l'administration gère les universités depuis le site (onglet **Universités**, voir le [guide administrateur](./ADMIN_GUIDE.md#2-gestion-des-universités)), et les modifications ne sont pas reportées dans `universities.json`.

### Étudiants

La fonction `generateStudents` (`students-generator.ts`) génère un jeu d'étudiants déterministe à partir de `seed`, `count` et `scenario` :

* **Scénarios** :
* `BASELINE` : multiplicateurs à `1`, aucun continent priorisé (`trendingContinent: null`, `trendingBoost: 1`).
* `OVERSUBSCRIBED` : booste `NORTH_AMERICA` (`trendingBoost: 6`).
* `LOW_ENGLISH` : applique `englishLevelMultiplier: 0.88`.
* `LOW_GPA` : applique `gpaResultMultiplier: 0.9`.


* **Profil** : initialise `seedrandom(String(seed))`, crée `Student <index + 1>` (`student<index + 1>@eccsys.com`), génère un `gpa` normal borné `[2, 4]` (moyenne `3.3`, écart-type `0.35`, ajusté par `gpaResultMultiplier`), tire `IELTS` (`0.25`) ou `TOEIC` avec un score normal discrétisé ajusté par `englishLevelMultiplier`, et calcule `associativeSkill` (`0..5`) selon `ASSOCIATIVE_SKILL_SHARES` et `involvementMultiplier`.
* **Voeux** : trie les universités par `name`, retient jusqu'à `WISH_COUNT = 5` voeux distincts et pondère chaque destination selon sa popularité (`exp(normal(0, 0.5))` et `trendingBoost` si applicable), un tirage `0.5 + rng()`, l'écart au `minGpa` et le respect de `meetsEnglishRequirement` (facteur `1` si conforme, `0.15` sinon).

