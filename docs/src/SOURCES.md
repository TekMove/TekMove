# Sources des données

Ce document décrit le jeu de données des 100 universités partenaires : d'où viennent les données, ce qui est réel ou fictif, comment elles sont structurées et comment les modifier. Il reprend et détaille la page **Sources des données** du site (`/sources`, [`frontend/src/app/sources/page.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/app/sources/page.tsx)), qui affiche en plus les sources et crédits photo de chaque université.

> **Projet pédagogique : partenariats fictifs.** Les universités sont réelles, les accords d'échange ne le sont pas. L'école ECCSYS est fictive.

## Fichiers

| Fichier | Rôle |
|---|---|
| [`back-end/universities.json`](https://github.com/TekMove/TekMove/blob/main/back-end/universities.json) | Jeu de données : les 100 universités, leurs photos et leurs sources |
| [`back-end/universities-schema.json`](https://github.com/TekMove/TekMove/blob/main/back-end/universities-schema.json) | Schéma JSON (draft-07) qui valide le fichier ci-dessus, aussi utilisé par l'éditeur via `$schema` |

Le back-end charge ce fichier en base au premier démarrage (base vide), et le site lit les universités par l'API (`GET /api/universities`, voir [`frontend/src/lib/api.ts`](https://github.com/TekMove/TekMove/blob/main/frontend/src/lib/api.ts)). Chaque université a sa fiche complète (`/destinations/<nom>`), et toutes les sources sont regroupées sur la page **Sources des données** (`/sources`).

## Réel ou fictif

Le découpage suit la fiche université du sujet.

| Rubrique | Champs JSON | Nature | Source |
|---|---|---|---|
| Identité | `name`, `city`, `country`, `latitude`, `longitude`, `continent` | Réel | Wikipédia, Wikidata |
| Photos | `photos[]` (campus, puis ville) | Réel, sous licence libre | Wikimedia Commons (`photos[].credit`) |
| Descriptif | `description`, `language` | Réel, rédigé par l'équipe | Wikipédia |
| Coût de la vie | `costAccommodation`, `costFood`, `costTransport`, `totalMonthlyCost` | Estimation réelle, en euros | Livingcost |
| Conditions d'accès | `placesAvailable`, `minGpa`, `requiredEnglishLevelType`, `requiredEnglishLevelScore` | **Fictif** cohérent | Aucune |
| Infos pratiques | `durationMonths`, `periodStart`, `periodEnd`, `fees` | **Fictif** cohérent | Aucune |
| Modules proposés | `modules[]` (`name`, `code`, `description`, `ECTS`) | **Fictif** | Aucune |

Les étudiants sont tous générés : aucune donnée personnelle réelle n'est utilisée.

## Sources utilisées

| Source | Données | Accès | Licence ou conditions |
|---|---|---|---|
| [Wikipédia en anglais](https://en.wikipedia.org/) | Identité, descriptif | Un article par université | CC BY-SA 4.0 (textes réécrits, non copiés) |
| [Wikidata](https://www.wikidata.org/) | Coordonnées GPS (propriété P625) | Une fiche par université | CC0 |
| [Livingcost](https://livingcost.org/) | Coût de la vie | Une page par ville, mise à jour du 21 juin 2026 | Données citées avec lien, non republiées en masse |
| [Banque centrale européenne](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.fr.html) | Taux de change USD → EUR | Taux de référence du 5 novembre 2026 : 1 € = 1,1224 $ | Données publiques |
| [Wikimedia Commons](https://commons.wikimedia.org/) | Photos du campus et de la ville | Une page `File:` par photo | Licence propre à chaque photo (CC BY, CC BY-SA, CC0, domaine public, Licence Art Libre, KOGL) |
| [Natural Earth](https://www.naturalearthdata.com/) | Carte du monde en points de l'accueil | Terres émergées | Domaine public |
| [Leaflet](https://leafletjs.com/) | Bibliothèque d'affichage de la carte interactive | Paquets npm `leaflet` et `leaflet.markercluster` | BSD-2-Clause (Leaflet), MIT (leaflet.markercluster) |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Fond de la carte interactive de la page `/destinations` | Tuiles standard (`tile.openstreetmap.org`), affichées avec la bibliothèque Leaflet | Données ODbL, attribution « © contributeurs OpenStreetMap » affichée sur la carte ; [politique d'usage des tuiles](https://operations.osmfoundation.org/policies/tiles/) à respecter (usage modéré) |

Toutes les sources ont été consultées le 5 novembre 2026. Chaque fiche université liste les siennes dans `sources`, et la page `/sources` du site les affiche.

## Méthode

### Identité et coordonnées

- Le nom, la ville et le pays de chaque université sont rattachés à son article Wikipédia anglais.
- Les coordonnées sont celles de la fiche Wikidata de l'université (propriété P625), arrondies à 4 décimales, soit environ 10 m. Elles désignent le campus principal ou le siège historique.
- Seule exception : l'Université de Tartu n'a pas de coordonnées sur Wikidata. Ses coordonnées viennent de son article Wikipédia, qui pointe sur le bâtiment principal.

### Descriptif

Chaque descriptif, en français, est rédigé par l'équipe à partir de l'article Wikipédia de l'université. Il couvre les quatre points demandés par le sujet :

1. **Présentation :** date de fondation, statut, campus principal ;
2. **Domaines enseignés ;**
3. **Langue d'enseignement :** langue principale, et offre en anglais pour les étudiants en échange ;
4. **Vie locale :** la ville et ce qu'elle offre aux étudiants.

Les classements (QS, THE) ne sont pas cités, car ils changent chaque année.

Le champ `language` indique la langue des cours accessibles aux étudiants en échange. Il peut donc valoir `EN` pour une université qui enseigne surtout dans une autre langue mais propose une offre en anglais (par exemple Tokyo).

### Coût de la vie

Les montants viennent de la page Livingcost de la ville de l'université, rubrique « One person », convertis de dollars en euros au taux de la BCE (1 € = 1,1224 $), puis arrondis à l'euro :

| Champ | Ligne Livingcost |
|---|---|
| `costAccommodation` | *Rent & Utilities* (loyer et charges, une personne) |
| `costFood` | *Food* (alimentation, une personne) |
| `costTransport` | *Monthly ticket local transport* (abonnement mensuel aux transports en commun) |
| `totalMonthlyCost` | Somme des trois |

Pour le transport, l'abonnement mensuel est plus représentatif d'un étudiant que la ligne *Transport* de Livingcost, qui inclut taxis et carburant.

Quatre villes n'ont pas de page Livingcost. Elles utilisent la ville référencée la plus proche, ce qu'indique le titre de la source :

| Ville de l'université | Ville utilisée |
|---|---|
| Ifrane (Maroc) | Meknès |
| Stellenbosch (Afrique du Sud) | Le Cap |
| Salaya (Thaïlande) | Nakhon Pathom |
| Stanford (États-Unis) | San José |

### Photos

Chaque fiche a deux photos, dans cet ordre :

1. **le campus** (`photos[0]`) : un bâtiment ou un lieu de l'université, vérifié grâce aux catégories de sa page Commons ;
2. **la ville** (`photos[1]`) : en général l'image principale de la fiche Wikidata de la ville. Elle a été remplacée par une autre photo de Commons quand c'était un montage de plusieurs photos, une vue satellite, une image trop petite, une photo sans auteur identifié ou une photo à la licence douteuse (par exemple republiée depuis pxfuel.com).

Pour chaque photo, la licence et l'auteur du JSON correspondent à ceux de la page Commons. Aucune photo ne vient d'un moteur de recherche ou du site d'une université, et aucun logo n'est utilisé (ce sont des marques déposées).

Pour quelques universités, la photo du campus montre un autre site que le point des coordonnées : par exemple le Palácio Universitário pour l'UFRJ, ou le campus de Hòa Lạc pour l'Université nationale du Vietnam.

#### Licence des photos et licence du projet

TekMove est sous licence **PolyForm Strict 1.0.0** ([`License.md`](https://github.com/TekMove/TekMove/blob/main/License.md)). Cette licence couvre le code et la documentation de TekMove, **pas les photos** : chaque photo reste sous sa propre licence, choisie par son auteur, et le projet ne peut pas la changer.

Les deux sont compatibles :

* **Les photos ne sont pas dans le dépôt.** Le site les charge depuis Wikimedia Commons, en miniature ; le dépôt ne contient que leurs liens, leurs crédits et les textes alternatifs.
* **Wikimedia Commons n'accepte que des contenus libres** : chaque fichier peut être réutilisé, y compris à des fins commerciales et sous une forme modifiée. Les licences « pas d'utilisation commerciale » (NC) ou « pas de modification » (ND) y sont refusées. Une photo de Commons peut donc être affichée par TekMove quelle que soit la licence du projet.
* **La seule obligation est de créditer la photo** : nommer l'auteur, indiquer la licence et renvoyer vers la source. Le site le fait partout où une photo s'affiche (fiche, cartes de l'accueil, panneau de la carte, page Sources) : « Photo : auteur, licence, via Wikimedia Commons ». La licence est un lien vers son texte quand le site le connaît, et « Wikimedia Commons » renvoie toujours à la page du fichier, qui donne l'auteur, la licence et le lien vers son texte.
* **Le partage à l'identique (licences CC BY-SA)** s'applique à une version modifiée de la photo elle-même (retouche, montage), pas au site qui l'affiche. Le site affiche les photos sans les modifier.
* **Captures d'écran de la documentation** : certaines reproduisent des photos, réduites et recadrées. Leurs crédits sont indiqués sous chaque capture ; ces photos restent sous leur licence et ne sont pas couvertes par la licence du projet.

Les photos ajoutées par l'administration depuis le site peuvent venir d'un autre site que Commons (voir [ADR-18](./DECISIONS.md#adr-18--photos-des-universités--sous-licence-libre-et-toujours-sourcées)). Les mêmes règles s'appliquent : **aucune photo prise sur un moteur de recherche ou sur le site d'une université**, et un crédit complet, qui nomme alors le site d'origine à la place de Wikimedia Commons. Il y a une vérification de plus : hors de Commons, rien ne garantit que la photo est libre. La **licence doit être indiquée sur la page source et autoriser la réutilisation**. Une photo sans licence, ou « tous droits réservés », ne peut pas être ajoutée, même en citant son auteur et en mettant un lien : le crédit ne remplace pas l'autorisation.

Certaines pages signalent d'autres restrictions que le droit d'auteur, par exemple le droit à l'image d'une personne reconnaissable ou une marque : en cas de doute, mieux vaut choisir une autre photo.

### Données fictives

Les données fictives suivent des règles fixes, pour qu'une université très sélective ait peu de places et des seuils élevés :

| GPA minimum | Universités | Places | IELTS minimum | TOEIC minimum |
|---|---|---|---|---|
| 3,7 à 3,8 | 12 | 3 à 5 | 7,5 | 900 |
| 3,5 à 3,6 | 14 | 6 à 8 | 7,0 | 850 |
| 3,2 à 3,4 | 45 | 9 à 12 | 6,5 | 800 |
| 3,0 à 3,1 | 15 | 14 à 15 | 6,0 | 750 |
| 2,8 à 2,9 | 14 | 17 à 18 | 5,5 | 700 |

- **Places :** `3 + (3,8 − GPA) × 15`, arrondi à l'entier le plus proche (la moitié vers le haut). Les 100 universités offrent ainsi **1100 places** pour les 1000 étudiants générés : avec plus de places que d'étudiants, chaque étudiant peut être affecté au fil des tours d'affectation (voir [Architecture](./ARCHITECTURE.md#tours-successifs)).
- **Durée :** `durationMonths` est le nombre de mois entre `periodStart` et `periodEnd`, arrondi.
- **GPA minimum, type de test d'anglais, période et frais :** valeurs fixées par l'équipe.

### Modules proposés

Les modules sont **inventés** : ils ne reprennent pas le catalogue réel des universités. Chaque université propose 4 à 6 modules d'informatique (cybersécurité, développement full stack, développement mobile, intelligence artificielle…), de 3 à 6 crédits ECTS chacun, et deux universités n'ont jamais les mêmes modules. Sur le site, ils sont dans la rubrique « Modules proposés » de la fiche, marquée « Fictif ».

### Usage de l'IA

Les descriptifs, les textes alternatifs, la collecte des sources et les modules ont été préparés avec un assistant IA, puis relus. Toute donnée réelle est rattachée à une source dans `sources` ou `photos[].credit`.

## Structure d'une université

```jsonc
{
  "name": "University of Tokyo",
  "country": "Japan",              // en anglais ; traduit en français à l'affichage
  "city": "Tokyo",
  "latitude": 35.7134,             // Wikidata
  "longitude": 139.7623,
  "continent": "ASIA",             // EUROPE | ASIA | AFRICA | NORTH_AMERICA | SOUTH_AMERICA | OCEANIA
  "description": "Université nationale fondée en 1877, …",
  "language": "EN",                // langue des cours accessibles aux étudiants en échange
  "placesAvailable": 9,            // fictif
  "minGpa": 3.4,                   // fictif, sur 4
  "requiredEnglishLevelType": "TOEIC",
  "requiredEnglishLevelScore": 800,
  "durationMonths": 6,
  "periodStart": "2027-04-01T00:00:00.000Z",
  "periodEnd": "2027-09-30T00:00:00.000Z",
  "fees": 0.0,
  "costAccommodation": 724.0,      // euros par mois
  "costFood": 399.0,
  "costTransport": 68.0,
  "totalMonthlyCost": 1191.0,
  "photos": [ /* campus, puis ville : voir « Photos » */ ],
  "modules": [ /* fictifs : voir « Modules » */ ],
  "sources": [ /* voir « Sources » */ ]
}
```

### Photos

```json
{
  "url": "https://commons.wikimedia.org/wiki/Special:FilePath/The_Yasuda_auditorium_in_the_University_of_Tokyo.jpg",
  "alt": "L'auditorium Yasuda de l'Université de Tokyo, bâtiment de brique surmonté d'une tour centrale",
  "caption": "Yasuda Auditorium at the University of Tokyo",
  "license": "CC BY-SA 3.0",
  "author": "NShunsuke, Laichuan Yinfu",
  "credit": "https://commons.wikimedia.org/wiki/File:The_Yasuda_auditorium_in_the_University_of_Tokyo.jpg"
}
```

| Champ | Obligatoire | Description |
|---|---|---|
| `url` | Oui | Lien `Special:FilePath` vers le fichier sur Commons (`https://commons.wikimedia.org/wiki/Special:FilePath/<fichier>`). Le front ajoute `?width=960` pour charger une miniature |
| `alt` | Oui | Texte alternatif **en français** (langue du site) : ce que montre la photo, en une phrase, sans « photo de » |
| `caption` | Non | Légende courte (anglais) |
| `license` | Oui | Licence telle qu'indiquée sur Commons (`CC BY-SA 4.0`, `CC0`, `Public domain`…) |
| `author` | Oui | Auteur à créditer |
| `credit` | Oui | Page `File:` de Commons du **même fichier** que `url`, qui fait foi pour l'auteur et la licence |

Le front transforme `license` en lien vers le texte de la licence (Creative Commons, Licence Art Libre, KOGL). Le domaine public et « Copyrighted free use » n'ont pas de lien.

Une université a au plus deux photos, le campus puis la ville. Toutes les photos du jeu de données viennent de Commons. Une photo ajoutée par l'administration depuis le site peut venir **d'un autre site**, sauf un moteur de recherche ou le site d'une université : `url` est alors le lien `https` de l'image, chargée telle quelle, et `credit` la page web qui la présente avec son auteur et sa licence. L'API refuse une photo dont un lien n'est pas en `https`, dont `credit` est égal à `url`, ou à laquelle il manque la page source, le texte alternatif, l'auteur ou la licence. Pour une photo de Commons, elle vérifie aussi que `url` et `credit` désignent le même fichier (voir [ADR-18](./DECISIONS.md#adr-18--photos-des-universités--sous-licence-libre-et-toujours-sourcées)).

### Modules

```json
{
  "name": "Cryptographie appliquée",
  "code": "CYB480",
  "description": "Chiffrement symétrique et asymétrique, fonctions de hachage, signatures et certificats. Mise en œuvre de TLS et gestion des clés dans une application.",
  "ECTS": 5
}
```

| Champ | Obligatoire | Description |
|---|---|---|
| `name` | Oui | Intitulé du module, en français |
| `code` | Oui | Code du module, unique dans l'université |
| `description` | Oui | Contenu du module, en français, en une ou deux phrases |
| `ECTS` | Oui | Nombre de crédits ECTS, entier de 0 à 60 |

Le champ `modules` est facultatif : une université sans modules n'affiche pas la rubrique « Modules proposés ».

### Sources

Chaque entrée de `sources` relie une ou plusieurs données réelles de la fiche à la page où elles ont été vérifiées.

```json
[
  {
    "fields": ["IDENTITY", "DESCRIPTION"],
    "title": "Wikipédia (en) : University of Tokyo",
    "url": "https://en.wikipedia.org/wiki/University_of_Tokyo",
    "accessedAt": "2026-11-05"
  },
  {
    "fields": ["COORDINATES"],
    "title": "Wikidata : University of Tokyo (Q7842)",
    "url": "https://www.wikidata.org/wiki/Q7842",
    "accessedAt": "2026-11-05"
  },
  {
    "fields": ["COST_OF_LIVING"],
    "title": "Livingcost : coût de la vie à Tokyo, mis à jour le 21/06/2026",
    "url": "https://livingcost.org/cost/japan/tokyo",
    "accessedAt": "2026-11-05"
  }
]
```

| Champ | Description |
|---|---|
| `fields` | Données couvertes : `IDENTITY`, `COORDINATES`, `DESCRIPTION`, `COST_OF_LIVING` (au moins une) |
| `title` | Nom lisible affiché sur le site |
| `url` | Page consultée |
| `accessedAt` | Date de consultation, au format `AAAA-MM-JJ` |

Les données fictives (dont les modules) n'ont pas de source. Les crédits photo restent dans `photos[]`.

## Ajouter ou modifier une université

Sur une plateforme en service, l'administration ajoute, modifie et supprime les universités depuis le site, onglet **Universités** (voir le [guide administrateur](./ADMIN_GUIDE.md#2-gestion-des-universités)). Les règles de cette page s'y appliquent : photos sous licence libre, sourcées et créditées, jamais prises sur un moteur de recherche ou le site d'une université, texte alternatif en français, données réelles rattachées à une source. Ces modifications sont enregistrées en base, pas dans `universities.json`.

Pour modifier le jeu de données lui-même, c'est-à-dire les universités chargées au premier démarrage :

1. Modifier `back-end/universities.json`. L'éditeur (VS Code, JetBrains) le valide au fil de la saisie grâce à la clé `$schema`.
2. Ajouter deux photos (campus, puis ville) depuis Wikimedia Commons : vérifier la licence et l'auteur sur la page `File:`, renseigner `author`, `license`, `credit` (obligatoires), et écrire un `alt` en français.
3. Pour chaque donnée réelle (identité, coordonnées, descriptif, coût de la vie), ajouter une entrée dans `sources` avec la date de consultation, en suivant la méthode ci-dessus.
4. Calculer les données fictives avec les règles de la section « Données fictives », et ajouter 4 à 6 modules d'informatique, différents de ceux des autres universités.
5. Recharger la base : `npm run db:seed` dans `back-end/` (attention, cette commande efface toutes les données, y compris les universités ajoutées ou modifiées depuis le site, puis recharge les universités, leurs photos et leurs modules, et régénère les étudiants).

## Changer le format des données

Un nouveau champ doit être ajouté :

1. à `back-end/universities-schema.json` (validation du fichier) ;
2. côté back-end : modèle Prisma, migration, schémas Zod de l'API, et chargement (`back-end/src/services/demoData.service.ts`) ;
3. à `frontend/src/lib/types.ts` (types utilisés par le site).

## Générateur d'étudiants

Les étudiants sont générés par le back-end au premier démarrage, à partir des variables de `.env` :

| Variable | Défaut | Rôle |
|---|---|---|
| `SEED` | `42` | Graine aléatoire : même graine, mêmes étudiants (génération reproductible) |
| `STUDENT_COUNT` | `1000` | Nombre d'étudiants générés |
| `SCENARIO` | `BASELINE` | Scénario de tension : `BASELINE`, `OVERSUBSCRIBED`, `LOW_ENGLISH` ou `LOW_GPA` |
| `STUDENT_PASSWORD_SECRET` | vide | Secret dont dérive le mot de passe de chaque étudiant (`studentN@eccsys.com`). Vide : mots de passe aléatoires |

Les distributions (GPA, scores TOEIC/IELTS, vie associative, 5 vœux ordonnés), les scénarios de tension et les autres variables du générateur sont décrits dans [`back-end/README.md`](https://github.com/TekMove/TekMove/blob/main/back-end/README.md#données-de-démo).
