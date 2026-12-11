# Guide Administrateur TekMove

Ce guide présente les fonctionnalités d'administration de la plateforme **TekMove** : pilotage du tableau de bord, gestion des universités partenaires, génération de jeux de données étudiants, paramétrage des critères et règles de sélection, ainsi que lancement, comparaison et publication des simulations d'affectation.

## 1. Accès au tableau de bord

Connectez-vous sur la plateforme avec vos identifiants administrateur afin d'accéder au panneau d'administration.

Le **tableau de bord** affiche une synthèse de l'état de la campagne en cours :

* Le **nombre total d'étudiants** inscrits
* Le **nombre total de places** proposées par l'ensemble des universités partenaires
* Le **ratio de tension** ($\text{nombre d'étudiants} / \text{nombre de places}$)
* L'**état de publication** des résultats
* Un **tableau des destinations les plus demandées**, permettant d'identifier rapidement les universités les plus sollicitées.

![Tableau de bord admin](AdminDoc-Image.png)


## 2. Gestion des universités

Rendez-vous dans l'onglet **Universités** pour ajouter, modifier ou supprimer les universités partenaires, directement depuis le site, sans toucher au code.

* Les changements sont visibles **tout de suite** sur le site et dans l'application mobile.
* Les simulations déjà lancées gardent les données du moment de leur calcul : une modification ne change pas leurs résultats.

### Rechercher une université

La liste affiche, pour chaque université, son nombre de places, son GPA minimum et son exigence d'anglais, avec trois actions : **Modifier**, **Voir la fiche** (la page publique) et **Supprimer**.

Le champ **Rechercher une université** filtre la liste par nom, ville ou pays, en français ou en anglais, sans tenir compte des accents. Le nombre d'universités affichées est indiqué sous le champ.

![Liste des universités, filtrée sur « tokyo »](AdminDoc-Universites.png)

### Ajouter une université

Cliquez sur **Ajouter une université**. Le formulaire est découpé en rubriques. Les champs marqués d'un astérisque (\*) sont obligatoires ; les autres peuvent rester vides et être complétés plus tard.

| Rubrique | Champs obligatoires | Champs facultatifs |
|---|---|---|
| Identité et emplacement | Nom, ville, pays, continent, latitude et longitude du campus | — |
| Présentation | Présentation de l'université, langue des cours pour les étudiants en échange | — |
| Conditions d'accès | Nombre de places (au moins 1), GPA minimum (sur 4), test d'anglais exigé (IELTS, TOEIC ou « Non exigé ») et, pour IELTS ou TOEIC, le score minimum | — |
| Séjour | Durée en mois, dates de début et de fin du séjour | — |
| Frais et coût de la vie | — | Frais de scolarité pour le séjour ; logement, alimentation et transport, par mois |
| Photos | — | Photo du campus, photo de la ville (voir [Photos](#photos)) |
| Modules proposés | — | Nom, code, crédits ECTS et description de chaque module |
| Sources | — | Titre, adresse, date de consultation et informations justifiées par chaque source |

Quelques aides pour la saisie :

* **Nombres** : la virgule et le point sont acceptés (`45,76` ou `45.76`).
* **Pays et continent** : choisir le pays remplit le continent. Pour un pays absent de la liste, choisissez **Autre pays…**, saisissez son nom tel qu'il doit s'afficher, puis choisissez le continent.
* **Coordonnées** : en degrés décimaux, négatives au sud et à l'ouest. Le lien **Vérifier l'emplacement sur OpenStreetMap** ouvre la carte au point saisi : c'est là que l'université apparaîtra sur la carte des destinations.
* **Score d'anglais** : de 0 à 9 par pas de 0,5 pour l'IELTS, de 10 à 990 par pas de 5 pour le TOEIC. Avec « Non exigé », aucune condition d'anglais n'est appliquée aux étudiants.
* **Coût de la vie** : le **total par mois** est calculé automatiquement quand les trois coûts sont renseignés. Sur la fiche publique, un montant vide s'affiche « Non renseigné », et des frais de scolarité à 0 s'affichent « Aucun ».
* **Nom** : deux universités ne peuvent pas porter le même nom, ni un nom qui ne diffère que par les majuscules, les accents ou la ponctuation. L'adresse de la fiche publique est tirée du nom (`/destinations/nom-de-l-universite`).

Si un champ est manquant ou incorrect, l'université n'est pas enregistrée : un récapitulatif des erreurs s'affiche en haut du formulaire et reçoit le focus. Chaque erreur est un lien qui mène au champ concerné, et le message est aussi affiché sous le champ.

![Formulaire d'ajout d'une université, rubrique Identité et emplacement](AdminDoc-Universite-Formulaire.png)

Après l'ajout, la fiche s'ouvre en modification avec le message « Université ajoutée : elle est visible sur le site » et un lien vers sa fiche publique. L'université est aussitôt proposée aux étudiants dans leurs vœux et prise en compte par les prochaines simulations.

### Photos

Chaque université peut avoir deux photos, affichées en haut de sa fiche : **la photo du campus**, puis **la photo de la ville**. La photo de la ville ne peut pas être ajoutée sans celle du campus.

Seules les photos de **Wikimedia Commons** sont acceptées : elles sont sous licence libre, et leur page indique l'auteur et la licence à créditer. Pour ajouter une photo :

1. Trouvez une photo avec le lien **Chercher des photos sur Wikimedia Commons**, puis ouvrez la page du fichier.
2. Copiez l'adresse de la page (par exemple `https://commons.wikimedia.org/wiki/File:Nom.jpg`) et collez-la dans **Lien du fichier sur Wikimedia Commons**. Les liens d'une image de Wikipédia (`…/wiki/Fichier:Nom.jpg`) ou de `upload.wikimedia.org` sont aussi acceptés.
3. Cliquez sur **Remplir depuis Wikimedia Commons** : l'**auteur** et la **licence** sont remplis depuis la page du fichier, et un aperçu de la photo s'affiche. Vérifiez-les ; vous pouvez les corriger.
4. Rédigez le **texte alternatif**, en français : ce que montre la photo, en une phrase, pour les personnes qui ne la voient pas (par exemple « Le bâtiment Charles-Darwin, sur le campus de la Doua à Villeurbanne »).

Pour chaque photo ajoutée, le lien, le texte alternatif, l'auteur et la licence sont obligatoires. Toutes les photos de Commons peuvent être utilisées par TekMove, à condition d'être créditées : le site s'en charge (voir [Licence des photos et licence du projet](SOURCES.md#licence-des-photos-et-licence-du-projet)). Évitez une photo dont la page Commons signale une autre restriction, comme le droit à l'image d'une personne reconnaissable. Sur la fiche publique, la photo est créditée ainsi : « Photo : auteur, licence, via Wikimedia Commons », avec un lien vers la page du fichier. Le bouton **Retirer la photo** vide les champs de la photo.

![Photos d'une université : lien Commons, auteur et licence remplis, aperçu et texte alternatif](AdminDoc-Universite-Photos.png)

*Photo visible dans la capture : le bâtiment Charles-Darwin, campus de la Doua, par Cayambe, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr), via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:UCB-Lyon-1,_Campus_La_Doua,_b%C3%A2timent_Charles-Darwin_01.jpg), réduite et recadrée.*

### Modifier une université

Cliquez sur **Modifier** dans la liste. Depuis le site public, une fois connecté en administrateur, le bouton **Modifier la fiche** apparaît aussi en haut de la fiche de chaque université ; il n'est pas affiché aux autres visiteurs.

Le formulaire est le même que pour l'ajout, prérempli avec les données actuelles. Cliquez sur **Enregistrer les modifications** : le message « Modifications enregistrées : elles sont visibles sur le site » confirme l'enregistrement.

![Fiche publique d'une université vue par un administrateur, avec le bouton « Modifier la fiche »](AdminDoc-Universite-Fiche.png)

*Photo visible dans la capture : le bâtiment Charles-Darwin, campus de la Doua, par Cayambe, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr), via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:UCB-Lyon-1,_Campus_La_Doua,_b%C3%A2timent_Charles-Darwin_01.jpg), réduite et recadrée.*

### Supprimer une université

Cliquez sur **Supprimer** dans la liste, ou sur **Supprimer l'université** en bas du formulaire de modification. Une fenêtre de confirmation indique ce que la suppression entraîne :

* les **simulations non publiées** qui utilisent cette université sont **supprimées** avec elle, car leurs résultats y font référence ;
* les **étudiants** qui l'avaient dans leurs vœux perdent ce vœu, et leurs vœux suivants remontent d'un rang (un 3e vœu devient le 2e, par exemple).

> [!WARNING] Suppression définitive
> * La suppression ne peut pas être annulée.
>
> * Elle est refusée tant que la **simulation publiée** utilise l'université : les étudiants consultent ses résultats. Retirez d'abord la publication (onglet **Simulations**), puis supprimez l'université.
>
> * Pour retrouver les 100 universités d'origine, il faut réinitialiser toute la base (`npm run db:seed` dans `back-end/`), ce qui efface aussi les étudiants, les vœux et les simulations.

## 3. Régénération des étudiants (données de test)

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

## 4. Configuration des critères et des règles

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

## 5. Simulations et publication des résultats

Rendez-vous dans l'onglet **Simulations** pour exécuter et analyser des campagnes d'affectation.

### Lancer une simulation

Paramétrez une nouvelle exécution en sélectionnant :

* Une **configuration de règles**
* Une **graine (`seed`)**
* Une **population** (données actuelles de la base ou instantané repris d'une simulation existante)
* Un **algorithme d'affectation** :
  * **Gale-Shapley** (acceptation différée) : garantit une affectation **stable** (aucune paire bloquante : aucun étudiant n'est refusé dans une université éligible qui aurait accueilli un candidat moins bien classé que lui)
  * **Boston** (acceptation immédiate) : attribue les places étape par étape selon le rang des voeux ; maximise le taux d'obtention du premier voeu mais peut engendrer des paires bloquantes.

  Avec les deux algorithmes, chaque étudiant reçoit une place dès qu'il y a au moins autant de places que d'étudiants (voir [Comportement des algorithmes](#comportement-des-algorithmes)).

![Simulation](AdminDoc-Image-3.png)

Un seul clic sur **Lancer la simulation** affecte tous les étudiants : le lancement enchaîne automatiquement plusieurs **tours d'affectation** (voir [Comprendre les tours d'affectation](#comprendre-les-tours-daffectation)).

L'historique des simulations réalisées s'affiche ensuite dans le tableau récapitulatif. La colonne **Affectés par tour** donne la part des étudiants affectés à chaque tour ; les premiers voeux et le rang moyen portent sur le tour 1.

![Simulations](AdminDoc-Image-2.png)

### Comprendre les tours d'affectation

Comme dans une vraie campagne de mobilité, un étudiant qui n'obtient aucun de ses voeux en formule de nouveaux, puis est réparti sur les places restantes. Une simulation enchaîne donc :

| Tour | Déroulement | Ce qui se passe |
|---|---|---|
| Tour 1 | **Voeux des étudiants** | L'algorithme choisi affecte les étudiants selon les voeux qu'ils ont classés (jusqu'à 5). |
| Tours 2 et suivants | **Nouveaux voeux** | Chaque étudiant encore sans place formule jusqu'à 5 nouveaux voeux parmi les universités qui ont encore des places, dont il remplit les conditions d'accès (GPA et anglais) et qu'il n'a pas déjà demandées. Les universités les plus demandées au tour 1 ont plus de chances d'être choisies. L'algorithme choisi les affecte sur les places restantes. Ces tours continuent tant qu'au moins un étudiant a une université possible. |
| Après les tours de voeux | **Répartition sur les places restantes** | Les étudiants qui n'ont plus aucun voeu possible reçoivent, du meilleur score au plus faible, la place libre dont les conditions d'accès sont les plus proches de leur profil : le moins de conditions non remplies, puis le plus petit écart de GPA, puis le plus petit écart de niveau d'anglais. |
| Tout à la fin | **Placement des étudiants écartés par un seuil** | Les étudiants écartés par un seuil éliminatoire d'une règle ne peuvent obtenir aucun voeu. Ils sont placés après tous les autres, du meilleur score au plus faible, sur les places encore libres, dans l'université dont ils remplissent le plus de conditions d'accès (même ordre que le tour précédent). |

Les deux derniers types de tour, appelés **tours de placement**, n'ont lieu que s'il reste des étudiants concernés et des places libres.

Les nouveaux voeux sont générés par la plateforme, de façon reproductible : la même graine et les mêmes données donnent les mêmes voeux et le même résultat.

> [!IMPORTANT] Qui peut rester sans affectation ?
> * Les universités de démonstration offrent **1100 places** pour 1000 étudiants : **chaque étudiant est affecté**, y compris ceux écartés par un seuil éliminatoire.
>
> * Un étudiant ne reste sans affectation que s'il ne reste plus aucune place libre, c'est-à-dire s'il y a moins de places que d'étudiants (par exemple après une baisse du nombre de places des universités). Les étudiants écartés par un seuil, placés en dernier, sont alors les premiers concernés.
>
> * Dans les tours de placement, un étudiant peut recevoir une université dont il ne remplit pas toutes les conditions d'accès, faute de place ailleurs. Le détail du tour indique combien d'étudiants sont dans ce cas, et l'étudiant voit les conditions concernées sur sa page de résultat.

### Comportement des algorithmes

Les deux algorithmes ont en commun :

* **Chaque étudiant est placé** dès qu'il y a au moins autant de places que d'étudiants. Les deux algorithmes affectent donc le même nombre d'étudiants ; ils diffèrent par la façon d'attribuer les voeux.
* **Les capacités sont respectées** : une université ne reçoit jamais plus d'étudiants que son nombre de places.
* **Les conditions d'accès sont respectées pour les voeux** : un étudiant n'obtient un voeu que s'il remplit les conditions de l'université (GPA et anglais) et n'est pas écarté par un seuil. Seuls les tours de placement peuvent placer un étudiant hors conditions.
* **Une place obtenue est définitive** : chaque tour ne porte que sur les places restées libres.
* **Les tours de placement sont identiques** pour les deux algorithmes : ils ne diffèrent que par les étudiants et les places que les tours de voeux ont laissés.
* **Le résultat est reproductible** : même graine et mêmes données, même résultat.

Ce qui les distingue :

| | Gale-Shapley | Boston |
|---|---|---|
| Place attribuée | Provisoire : un étudiant mieux classé peut la reprendre jusqu'à la fin du tour. | Définitive dès que l'étudiant l'obtient. |
| Stabilité | Stable : aucun étudiant n'est refusé dans une université qu'il a demandée et qui a accueilli un candidat moins bien classé que lui. | Peut créer des paires bloquantes : un étudiant bien classé peut perdre une université déjà remplie par des étudiants moins bien classés qui l'avaient demandée plus tôt dans leurs voeux. |
| Premiers voeux | Jamais plus de premiers voeux obtenus que Boston. | Le plus de premiers voeux possible : chaque université donne d'abord ses places aux étudiants qui l'ont demandée en premier. |

Mesures sur la base de démonstration (1000 étudiants, 1100 places, configuration par défaut, graine 42) :

| Indicateur | Gale-Shapley | Boston |
|---|---|---|
| Affectés au tour 1 (voeux) | 68,9 % | 67,3 % |
| Affectés au tour 2 (nouveaux voeux) | 3,2 % | 3,6 % |
| Répartis sur les places restantes (tour 3) | 27,9 % | 29,1 % |
| Étudiants affectés | 100 % | 100 % |
| Premier voeu obtenu | 44,6 % | 52,8 % |
| Rang moyen du voeu obtenu (tour 1) | 1,65 | 1,41 |
| Paires bloquantes | 0 | 249 |

Avec une règle sur le GPA et un seuil éliminatoire de 3,0, les 188 étudiants écartés sont placés au dernier tour (18,8 % des étudiants) et tous les étudiants restent affectés, avec les deux algorithmes. Le détail de ces mesures figure dans le [document d'architecture](ARCHITECTURE.md#mesures).

### Comparer deux simulations

Sélectionnez deux exécutions (par exemple une simulation **Boston** et une simulation **Gale-Shapley** sur les mêmes données) pour afficher leur tableau comparatif :

* **Nombre d'étudiants affectés**
* **Taux de non-affectés**
* **Nombre de tours**
* **Part des étudiants affectés au tour 1**
* **Nombre d'étudiants répartis sur les places restantes**
* **Nombre d'étudiants écartés par un seuil, placés en dernier**
* **Proportion de premiers voeux obtenus** (tour 1)
* **Rang moyen obtenu** (tour 1)
* **Nombre de paires bloquantes** (indicateur de stabilité)
* **Temps de calcul** (en millisecondes)
* **Écarts d'affectation par université**
* **Écarts d'affectation par étudiant** (changements d'université, avec le tour et le rang du voeu obtenu, ou « places restantes »).

![Comparaison entre Boston et Gale-Shapley](AdminDoc-Image-1.png)

### Consulter le détail et publier une simulation

Ouvrez la fiche détaillée d'une simulation pour analyser finement ses résultats :

* **Indicateurs globaux** : nombre d'étudiants affectés, part de non-affectés, part de premiers voeux et rang moyen (tour 1), statut de stabilité
* **Affectation tour par tour** : pour chaque tour, son déroulement, le nombre de participants, le nombre d'affectés, la part des étudiants affectés à ce tour et la part cumulée ; la dernière ligne donne les non-affectés à la fin
* **Détail de chaque tour** (panneau à déplier, au clavier avec Entrée ou Espace) : étudiants sans affectation au début du tour, participants, affectés, places libres au début et à la fin du tour, répartition selon le rang du voeu obtenu, et pour les tours de placement, le nombre d'étudiants affectés sans remplir toutes les conditions d'accès
* **Taux de remplissage par université** : capacité, places attribuées, taux de remplissage et premiers voeux reçus
* **Résultats individuels par étudiant** : score calculé, université attribuée, tour et rang du voeu obtenu (ou « places restantes ») ; la liste se filtre par nom, par situation et par tour d'affectation.

![Détail d'une simulation](AdminDoc-Image-10.png)

![Affectation tour par tour et détail du tour de placement des étudiants écartés par un seuil](AdminDoc-Tours.png)

> [!IMPORTANT] Publication auprès des étudiants
> * Une seule simulation peut être **publiée** à la fois : publier une nouvelle simulation dépublie automatiquement la précédente.
>
> * Dès qu'une simulation est publiée, les résultats deviennent visibles dans l'espace des étudiants et **la modification des voeux est verrouillée** pour l'ensemble de la promotion.
>
> * Une simulation publiée ne peut pas être supprimée tant qu'elle n'a pas été dépubliée.
>
