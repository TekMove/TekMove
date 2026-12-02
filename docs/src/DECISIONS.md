# Décisions d'architecture (ADR)

### Orchestration multi-conteneurs derrière Nginx

* **Contexte** : faire cohabiter un frontend Next.js, un backend Fastify et une base PostgreSQL avec une origine unique côté navigateur et un démarrage ordonné.
* **Options envisagées** : exécution directe sur la machine hôte sans conteneurs, ou conteneurisation via Docker Compose avec reverse proxy Nginx.
* **Choix retenu** : Docker Compose avec services `db`, `backend`, `frontend` et `proxy` et routage `/api` et `/docs` vers le backend et `/` vers le frontend.
* **Conséquences** : environnement reproductible et isolation réseau/stockage ; nécessite de configurer les variables d'environnement et de respecter la dépendance `service_healthy` sur `db`.



> [!important]
>... TODO le reste
