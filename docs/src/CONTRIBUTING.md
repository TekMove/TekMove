# Contribuer à TekMove

Bienvenue dans le guide de contribution de **TekMove**.
Ce document décrit les conventions et les bonnes pratiques à suivre pour collaborer efficacement sur le projet.

## Première contribution

Vous découvrez le projet ? Les issues avec le label **`good first issue`** sont là pour vous : elles sont courtes et ne demandent pas de connaître tout le code.

| Issue | Dépôt | Domaine |
| --- | --- | --- |
| [#137 : Ajouter un lien « Passer la carte »](https://github.com/TekMove/TekMove/issues/137) | Web | Front-end, accessibilité |
| [#138 : Exporter les résultats en CSV](https://github.com/TekMove/TekMove/issues/138) | Web | Front-end |
| [#12 : Ouvrir une destination dans Plans](https://github.com/TekMove/TekMoveMobile/issues/12) | Mobile | Application iOS |

La liste à jour est sur GitHub, pour le [web](https://github.com/TekMove/TekMove/issues?q=is%3Aopen+label%3A%22good+first+issue%22) et pour le [mobile](https://github.com/TekMove/TekMoveMobile/issues?q=is%3Aopen+label%3A%22good+first+issue%22).

Pour commencer :

1. Installez et lancez la plateforme avec le [README](https://github.com/TekMove/TekMove/blob/main/README.md#installation). Les données de démo sont chargées automatiquement.
2. Commentez l'issue choisie pour prévenir l'équipe.
3. Créez une branche, puis suivez les étapes de [Proposer un changement](#proposer-un-changement-pull-requests).

| Je cherche… | Où regarder |
| --- | --- |
| Où se trouve quoi dans le code | [Front-end](https://github.com/TekMove/TekMove/blob/main/frontend/README.md#où-se-trouve-quoi), [back-end](https://github.com/TekMove/TekMove/blob/main/back-end/README.md#architecture) |
| Comment ajouter un critère | [Procédure d'ajout d'un critère](./ARCHITECTURE.md#procédure-dajout-dun-critère) |
| Comment lancer un seul test | [Front-end](https://github.com/TekMove/TekMove/blob/main/frontend/README.md#scripts), [back-end](https://github.com/TekMove/TekMove/blob/main/back-end/README.md#tests) |
| Comment lancer l'application iOS sur simulateur | [README mobile](https://github.com/TekMove/TekMoveMobile/blob/dev/README.md#lancer-lapplication) |
| Ce qu'il reste à faire | [Roadmap](./ROADMAP.md) |

## Structure du projet

Ce dépôt regroupe le développement de la partie **Web** de TekMove. Pour l'application mobile, veuillez consulter le dépôt [TekMove Mobile](https://github.com/TekMove/TekMoveMobile).

### Architecture

* **Backend** : Fastify, Prisma, Zod
* **Frontend** : Next.js
* **Infrastructure** : Un fichier `docker-compose.yml` est fourni à la racine pour démarrer l'ensemble du projet en une seule commande :

```bash
docker compose up --build
```

*(Consultez la [documentation de déploiement](./DEPLOYMENT.md) pour connaître les prérequis d'environnement).*

### Données

Le jeu de données se trouve dans `back-end/universities.json`. Un schéma de validation JSON est également inclus pour faciliter l'auto-complétion et la vérification dans votre éditeur de code.

## Gestion du dépôt

### Convention de commits

Les messages de commit doivent respecter le format suivant :

```text
PREFIX: Message concis
(Description détaillée optionnelle)
```

**Préfixes autorisés :**

| Préfixe | Description |
| --- | --- |
| `ADD` | Ajout d'une nouvelle fonctionnalité ou d'un fichier |
| `UPDATE` | Mise à jour d'une fonctionnalité existante ou d'un fichier |
| `FIX` | Correction d'un bug |
| `RM` | Suppression d'une fonctionnalité ou d'un fichier |
| `DOC` | Ajout ou modification de la documentation |
| `REFACT` | Refactorisation du code sans altération des fonctionnalités |
| `TEST` | Ajout ou mise à jour de tests |
| `MERGE` | Fusion d'une branche |

### Proposer un changement (Pull Requests)

> **Règle :** 1 fonctionnalité/bug = 1 branche = 1 Pull Request = 1 ou plusieurs revues

1. **Création de branche :** Toute modification doit être développée sur une branche dédiée, créée idéalement directement depuis le ticket (issue) GitHub correspondant.
2. **Branche cible :** Les Pull Requests (PR) doivent viser la branche de développement `dev`.
3. **Protection de `main` :** La branche principale `main` est strictement réservée aux versions stables fusionnées depuis `dev`. **Aucun commit direct n'est autorisé sur `main`.**
4. **Validation :** Avant d'être fusionnée dans `dev`, toute PR doit :
   * Être liée à un ticket/issue existant et avoir un responsable (*Assignee*).
   * Passer avec succès l'ensemble des vérifications automatiques (CI GitHub Actions). Sinon, GitHub **bloque la fusion**, y compris quand la couverture de tests du front-end ou du back-end passe sous 95 % ([détails](./CICD.md#vérifications-obligatoires-avant-fusion)).
   * Être approuvée par au moins un autre membre de l'équipe.


5. **Nettoyage :** Supprimez votre branche de travail une fois la PR fusionnée afin de garder le dépôt propre (les branches `main` et `dev` doivent évidemment être conservées).

## Gestion de projet et des tickets

### Création des tickets (Issues)

Chaque nouvelle fonctionnalité ou correction de bug doit faire l'objet d'un ticket dans le **GitHub Project**, en renseignant obligatoirement les champs suivants :

* **Assignee** : La personne responsable de la tâche.
* **Labels** : Une ou plusieurs étiquettes correspondant à la nature du travail.
* **Type** : `Tâche`, `Feature` ou `Bug`.
* **Relationships** : Lier le ticket à d'autres issues s'il existe des dépendances (*bloquant* ou *bloqué par*).
* **Dates** : Les dates de début et de fin prévues.

### Cycle d'itération (Sprints)

L'organisation suit des itérations hebdomadaires (1 semaine). Un ticket planifié sur une semaine donnée doit avoir pour date de début le **lundi** de la semaine concernée et pour date de fin le **lundi suivant**.

L'avancement global est consultable dans l'onglet **Roadmap** du GitHub Project.

## Qualité du code et Déploiement

### Qualité du code

Avant chaque `push`, veillez à ce que votre code soit correctement **linté et formaté** :

* La conformité du **lint** est vérifiée automatiquement par les GitHub Actions.
* Le **formatage** est laissé à la responsabilité de chaque contributeur.

### Déploiement continu

Toute fusion sur la branche principale `main` déclenche automatiquement le déploiement de l'application en production, accessible à l'adresse : [https://tekmove.lucasloustalot.com](https://tekmove.lucasloustalot.com).