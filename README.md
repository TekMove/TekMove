# TekMove : Frontend

Interface web de la plateforme de mobilité internationale.
Next.js 16 (App Router) · React · TypeScript · Tailwind CSS 4 · shadcn/ui (Base UI).

> Projet pédagogique : partenariats fictifs.

## Prérequis

- **Node.js 24** (version indiquée dans `.nvmrc`)
- **npm** (livré avec Node)
- Le backend est nécessaire pour les données réelles, mais pas pour démarrer l'interface.

Avec nvm :

```bash
nvm install
nvm use
```

## Installation et lancement

```bash
git clone git@github.com:TekMove/TekMove.git
cd TekMove/frontend
npm ci 
npm run dev
```

Ouvrez ensuite <http://localhost:3000>.

## Scripts

| Commande          | Rôle                                      |
| ----------------- | ----------------------------------------- |
| `npm run dev`     | Serveur de développement (Turbopack)      |
| `npm run build`   | Build de production                       |
| `npm run start`   | Lance le build de production              |
| `npm run lint`    | Analyse ESLint                            |

## Contribuer

Une branche par issue, une PR reliée à son issue (`Closes #N`), commits au format Conventional Commits.
Voir le `README.md` et le `CONTRIBUTING.md` à la racine du dépôt.