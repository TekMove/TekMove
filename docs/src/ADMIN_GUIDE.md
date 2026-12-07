# Guide Administrateur TekMove

Ce guide présente les fonctionnalités d'administration de la plateforme **TekMove** : pilotage du tableau de bord, génération de jeux de données étudiants, paramétrage des critères et règles de sélection, ainsi que lancement, comparaison et publication des simulations d'affectation.

## 1. Accès au tableau de bord

Connectez-vous sur la plateforme avec vos identifiants administrateur afin d'accéder au panneau d'administration.

Le **tableau de bord** affiche une synthèse de l'état de la campagne en cours :

* Le **nombre total d'étudiants** inscrits
* Le **nombre total de places** proposées par l'ensemble des universités partenaires
* Le **ratio de tension** ($\text{nombre d'étudiants} / \text{nombre de places}$)
* L'**état de publication** des résultats
* Un **tableau des destinations les plus demandées**, permettant d'identifier rapidement les universités les plus sollicitées.

![Tableau de bord admin](AdminDoc-Image.png)


## 2. Régénération des étudiants (données de test)

À des fins de test et de simulation, vous pouvez régénérer l'ensemble de la population étudiante depuis le générateur dédié en configurant les paramètres suivants :

* **Quantité d'étudiants** à créer ;
* **Graine (`seed`)** permettant d'assurer la reproductibilité exacte d'un tirage aléatoire
* **Scénario de génération** parmi les quatre profils prédéfinis :
  * *Référence (`BASELINE`)* : distribution standard des notes, niveaux d'anglais et choix de destinations
  * *Destinations surdemandées (`OVERSUBSCRIBED`)* : accentue fortement l'attractivité de l'Amérique du Nord
  * *Faible niveau d'anglais (`LOW_ENGLISH`)* : applique un coefficient réducteur sur les scores TOEIC et IELTS
  * *Faible GPA (`LOW_GPA`)* : applique un coefficient réducteur sur la moyenne académique (GPA).

![Générateur d'étudiant](AdminDoc-Image-9.png)

> [!WARNING] Action destructive
> Le lancement d'une régénération **supprime définitivement tous les étudiants existants** (ainsi que leurs voeux, valeurs de critères et résultats associés) avant de créer le nouveau jeu de données.
>
> N'utilisez cette fonctionnalité que dans un cadre de test ou d'initialisation de campagne.

## 3. Configuration des critères et des règles

Le moteur d'affectation évalue et classe les étudiants à partir de **critères** (données individuelles associées à chaque étudiant) et de **règles** (pondérations, seuils, bonus et critères de départage).

Par défaut, quatre critères sont initialisés sur la plateforme :

* **GPA** (nombre décimal entre `0` et `4`)
* **Score IELTS** (nombre décimal entre `0` et `9`)
* **Score TOEIC** (nombre entier entre `10` et `990`)
* **Score de vie associative (`Associative Skill`)** (nombre entier entre `0` et `5`)

### Gestion des critères

Rendez-vous dans l'onglet **Critères** du panneau d'administration pour consulter les critères existants ou en créer de nouveaux.

Pour ajouter un critère personnalisé, renseignez :

* **Nom** : libellé unique du critère
* **Type de valeur** : nombre entier (`INTEGER`), nombre décimal (`FLOAT`) ou booléen (`BOOLEAN`)
* **Description** : explication du rôle du critère
* **Valeur minimale et valeur maximale** : bornes utilisées pour valider les saisies et normaliser les notes lors du calcul du score.

![Critères](AdminDoc-Image-8.png)

Une fois le critère créé, cliquez sur **Saisir les valeurs** pour importer les données des étudiants. Saisissez une entrée par ligne en respectant strictement le format `email;valeur` :

```text
student1@eccsys.com;3.65
student2@eccsys.com;3.20
```

![Assigner des valeurs](AdminDoc-Image-7.png)

> [!TIP]
> * **Validation des saisies :** Chaque valeur importée est contrôlée selon le type de donnée et les bornes minimale/maximale définies pour le critère.
>
> * **Désactivation temporaire :** Vous pouvez désactiver un critère à tout moment sans le supprimer ; il est alors ignoré lors des prochains calculs tout en conservant les valeurs enregistrées. Les critères natifs (`GPA`, `IELTS`, `TOEIC`) ainsi que les critères déjà utilisés dans une règle ne peuvent pas être supprimés et doivent être désactivés si besoin.

### Gestion des règles

Rendez-vous dans l'onglet **Règles** du panneau d'administration pour consulter et gérer les configurations de classement.

![Dashboard Règles](AdminDoc-Image-6.png)

Cliquez sur **Nouvelle règle** (ou modifiez une configuration existante) pour définir :

* **Les critères pris en compte et leur pondération** : chaque critère actif se voit attribuer un poids (ainsi que d'éventuels seuils éliminatoires minimum/maximum ou un mode pénalité).

![Nouvelle règles](AdminDoc-Image-5.png)

* **Les bonus conditionnels** : ajoutent des points supplémentaires au score lorsqu'un critère dépasse ou respecte un seuil donné (par exemple un bonus d'engagement associatif).
* **Les critères de départage** : définissent l'ordre de priorité permettant de départager deux étudiants ayant obtenu exactement le même score (sens croissant ou décroissant), avant un tirage déterministe piloté par la graine.

![Bonus et départage](AdminDoc-Image-4.png)

> [!NOTE] Historique des versions
> Toute modification apportée à une configuration active crée automatiquement une **nouvelle version** et archive la précédente. Les simulations déjà exécutées conservent ainsi la trace exacte des règles appliquées au moment de leur lancement.

## 4. Simulations et publication des résultats

Rendez-vous dans l'onglet **Simulations** pour exécuter et analyser des campagnes d'affectation.

### Lancer une simulation

Paramétrez une nouvelle exécution en sélectionnant :

* Une **configuration de règles**
* Une **graine (`seed`)**
* Une **population** (données actuelles de la base ou instantané repris d'une simulation existante)
* Un **algorithme d'affectation** :
  * **Gale-Shapley** (acceptation différée) : garantit une affectation **stable** (aucune paire bloquante : aucun étudiant n'est refusé dans une université éligible qui aurait accueilli un candidat moins bien classé que lui)
  * **Boston** (acceptation immédiate par tour) : attribue les places tour par tour selon le rang des voeux ; maximise généralement le taux d'obtention du premier voeu mais peut engendrer des paires bloquantes.

![Simulation](AdminDoc-Image-3.png)

L'historique des simulations réalisées s'affiche ensuite dans le tableau récapitulatif :

![Simulations](AdminDoc-Image-2.png)

### Comparer deux simulations

Sélectionnez deux exécutions (par exemple une simulation **Boston** et une simulation **Gale-Shapley** sur les mêmes données) pour afficher leur tableau comparatif :

* **Nombre d'étudiants affectés**
* **Proportion de premiers voeux obtenus**
* **Taux et nombre de non-affectés**
* **Rang moyen obtenu**
* **Nombre de paires bloquantes** (indicateur de stabilité)
* **Temps de calcul** (en millisecondes)
* **Écarts d'affectation par université**
* **Écarts d'affectation par étudiant** (changements d'université ou de rang obtenu).

![Comparaison entre Boston et Gale-Shapley](AdminDoc-Image-1.png)

### Consulter le détail et publier une simulation

Ouvrez la fiche détaillée d'une simulation pour analyser finement ses résultats :

* **Indicateurs globaux** : nombre d'étudiants affectés, part de premiers voeux, part de non-affectés, rang moyen et statut de stabilité
* **Répartition par rang de voeu** : nombre d'étudiants ayant obtenu leur 1er, 2e, 3e, 4e ou 5e voeu
* **Taux de remplissage par université** : capacité, places attribuées, taux de remplissage et ratio de demande
* **Résultats individuels par étudiant** : score calculé, université attribuée et rang du voeu obtenu.

![Détail d'une simulation](AdminDoc-Image-10.png)

> [!IMPORTANT] Publication auprès des étudiants
> * Une seule simulation peut être **publiée** à la fois : publier une nouvelle simulation dépublie automatiquement la précédente.
>
> * Dès qu'une simulation est publiée, les résultats deviennent visibles dans l'espace des étudiants et **la modification des voeux est verrouillée** pour l'ensemble de la promotion.
>
> * Une simulation publiée ne peut pas être supprimée tant qu'elle n'a pas été dépubliée.
>
