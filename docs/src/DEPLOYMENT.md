# Déployer TekMove

Ce document décrit l'architecture et la procédure de déploiement du projet **TekMove** à l'aide de Docker.

## Architecture Docker

Le projet se déploie en une seule commande via **Docker Compose**. La stack s'appuie sur quatre services conteneurisés :

* **Base de données (`db`)** : PostgreSQL 18 (Alpine)
* **Backend (`backend`)** : API développée avec Fastify, Zod et Prisma
* **Frontend (`frontend`)** : Application web Next.js
* **MdBook (`mdbook`)**: Contient la documentation projet au format markdown dans un serveur apache httpd.
* **Reverse Proxy (`proxy`)** : Serveur Nginx préconfiguré pour centraliser les accès, sécuriser les échanges et faciliter la mise en production

## Procédure de déploiement

### 1. Préparer le dépôt

Clonez le dépôt sur votre machine hôte et placez-vous à la racine du projet :

```bash
git clone git@github.com:TekMove/TekMove.git
cd TekMove
```

### 2. Configurer l’environnement

Un fichier `.env.example` est fourni à la racine pour simplifier la configuration. Copiez-le pour créer votre fichier `.env` et adaptez les valeurs selon votre environnement :

```bash
cp .env.example .env
```

> [!WARNING]
> Veillez à ne **jamais** conserver les valeurs par défaut (notamment les mots de passe et secrets) sur un environnement de production !

#### Variables d'environnement

| Variable | Description | Valeur par défaut |
| --- | --- | --- |
| **Base de données (PostgreSQL)** |  |  |
| `POSTGRES_USER` | Nom d'utilisateur de la base de données | `tekmove` |
| `POSTGRES_PASSWORD` | Mot de passe de la base de données | `tekmove` |
| `POSTGRES_DB` | Nom de la base de données | `tekmove` |
| `POSTGRES_PORT` | Port exposé localement pour PostgreSQL | `5432` |
| **API & Sécurité** |  |  |
| `PORT` | Port local exposé pour l'API backend | `3000` |
| `LOGIN_RATE_LIMIT_MAX` | Nombre maximal de tentatives de connexion par minute et par IP | `10` |
| `ADMIN_EMAIL` | Adresse e-mail du compte administrateur créé au démarrage | `admin@eccsys.com` |
| `ADMIN_PASSWORD` | Mot de passe du compte admin (12 caractères min. ; vide = aucun compte créé) | *(vide)* |
| **Jeu de données (Seed)** |  |  |
| `SEED` | Graine de génération aléatoire pour les données de démonstration (dont le générateur d'étudiants) | `42` |
| `STUDENT_COUNT` | Nombre d'étudiants générés initialement lors du peuplement de la base | `1000` |
| `SCENARIO` | Scénario de génération de données utilisé initialement | `BASELINE` |
| `STUDENT_PASSWORD_SECRET` | Secret (16 caractères min.) servant à dériver les mots de passe des étudiants | *(vide)* |
| **Notifications Push iOS (APNs)** |  |  |
| `APNS_KEY_ID` | Identifiant de la clé APNs (laisser vide pour désactiver) | *(vide)* |
| `APNS_TEAM_ID` | Identifiant de l'équipe Apple Developer | *(vide)* |
| `APNS_BUNDLE_ID` | Identifiant du bundle de l'application iOS | *(vide)* |
| `APNS_PRIVATE_KEY` | Clé privée associée au certificat APNs | *(vide)* |
| `APNS_ENVIRONMENT` | Environnement Apple Push (`sandbox` ou `production`) | `sandbox` |

### 3. Lancer le déploiement

Démarrez l'ensemble de la stack avec la commande suivante :

```bash
docker compose up --build
```

Cette commande construit les images du frontend et du backend localement avant de démarrer les conteneurs.

> [!NOTE]
> La CI GitHub génère automatiquement des images prêtes à l'emploi pour le frontend et le backend, publiées sur le registre **GHCR** de l'organisation TekMove.
>
> Si vous préférez utiliser ces images préconstruites, authentifiez-vous sur `ghcr.io` et utilisez le fichier dédié :
> ```bash
> docker compose -f docker-compose.ci.yml up
> ```


## Réseau, Ports et Volumes

### Accès et routage

Une fois les conteneurs démarrés, l'application est accessible via le reverse proxy Nginx :

* **Application Web (Frontend)** : `http://localhost` (port `80`)
* **API Backend** : `http://localhost/api` (redirigé par Nginx vers le conteneur `backend`)
* **Documentation Swagger** : `http://localhost:3000/docs` (ou via `/docs`)
* **Documentation Markdown**: via `/mdbook`

### Récapitulatif de l'infrastructure Docker

| Ressource | Nom / Mapping | Rôle et détails |
| --- | --- | --- |
| **Port Public** | `80:80` (`proxy`) | Point d'entrée unique HTTP exposé sur toutes les interfaces |
| **Port Local** | `127.0.0.1:3000:3000` (`backend`) | Accès direct à l'API et au Swagger (restreint à `localhost`) |
| **Port Local** | `127.0.0.1:5432:5432` (`db`) | Accès direct à PostgreSQL pour le débogage (restreint à `localhost`) |
| **Réseau** | `frontend` | Isole le proxy Nginx et le serveur Next.js |
| **Réseau** | `backend` | Connecte la base de données, l'API, le frontend (SSR) et le proxy |
| **Volume** | `pgdata` | Persiste les données PostgreSQL (`/var/lib/postgresql`) |
| **Volume (Bind)** | `./nginx.conf.template` | Injecte la configuration du reverse proxy dans le conteneur Nginx |
