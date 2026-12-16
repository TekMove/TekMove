# Guide d'accessibilité web

Ce guide s'adresse à toute personne qui modifie le site TekMove. Il présente les outils utilisés, la façon de tester une page au clavier et au lecteur d'écran, et les règles à suivre en écrivant du code.

Les résultats des contrôles sont dans l'[Audit d'accessibilité](./ACCESSIBILITY_AUDIT.md). L'objectif est le niveau **AA** des [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Pourquoi tester à la main

La CI repère ce qui se lit dans le code de la page : un champ sans libellé, un contraste trop faible, un attribut ARIA invalide. Elle ne sait pas si la page est **utilisable**. Par exemple, elle ne voit pas toujours qu'une touche n'a aucun effet, ou que le focus disparaît après une action.

## Outils utilisés

| Outil | Ce qu'il vérifie | Quand | Commande ou accès |
|---|---|---|---|
| ESLint, règles `jsx-a11y` | Textes alternatifs, attributs ARIA valides | En codant, CI | `npm run lint` |
| `check-contrast.mjs` (script du projet) | Contrastes des couleurs de la charte | Si une couleur change, CI | `npm run check:contrast` |
| Vitest et Testing Library | Rôles, noms accessibles, focus, messages d'erreur | En codant, CI | `npm test` |
| Playwright et axe-core | Règles WCAG A et AA sur des pages connectées | CI | `npm run test:e2e` |
| GitHub Accessibility Scanner (axe-core) | Règles WCAG sur les pages publiques | Push sur `main` | Issues GitHub |
| Clavier | Ordre, focus visible, actions possibles sans souris | À chaque PR qui touche l'interface | [Méthode](#tester-au-clavier) |
| DevTools, panneau « Accessibility » | Rôle, nom et description transmis au lecteur d'écran | Pour comprendre un défaut | F12, onglet « Elements », puis « Accessibility » |
| NVDA (Windows) ou VoiceOver (macOS) | Ce qui est réellement lu et annoncé | Facultatif, pas encore utilisé par l'équipe | [Méthode](#tester-au-lecteur-décran) |

Les commandes `npm` se lancent dans `frontend/`. Le réglage de chaque contrôle automatique est décrit dans l'[audit](./ACCESSIBILITY_AUDIT.md#vue-densemble).

## Préparer un test manuel

La plateforme des tests de bout en bout convient bien : sa base est en mémoire, on peut donc tout modifier ou supprimer sans risque. Depuis `frontend/` :

```bash
# Démarre le site sur http://localhost:8088
docker compose -f ../docker-compose.yml -f ../docker-compose.e2e.yml up --build -d --wait
# Fixe le mot de passe du compte étudiant
npm run test:e2e -- --project=connexion
# À la fin
docker compose -f ../docker-compose.yml -f ../docker-compose.e2e.yml down
```

Les comptes de test (administrateur et étudiant) sont dans [`frontend/e2e/support.ts`](https://github.com/TekMove/TekMove/blob/main/frontend/e2e/support.ts).

## Tester au clavier

Poser la souris, recharger la page, puis n'utiliser que ces touches :

| Touche | Effet attendu |
|---|---|
| Tab, Maj + Tab | Élément interactif suivant, précédent |
| Entrée | Active un lien ou un bouton, envoie un formulaire |
| Espace | Active un bouton, coche une case, déplie un bloc `<details>` |
| Flèches | Change de bouton radio ou d'option, déplace la carte si elle a le focus |
| Échap | Ferme la fiche ouverte sur la carte |

Vérifier ensuite :

1. **Premier Tab :** le lien « Aller au contenu principal » apparaît et fonctionne.
2. **Focus visible :** on sait toujours où l'on est, et rien ne recouvre l'élément.
3. **Ordre :** le focus suit l'ordre de lecture.
4. **Pas de piège :** on peut sortir de chaque composant, dans les deux sens.
5. **Actions :** tout ce qui se fait à la souris se fait au clavier, avec Entrée **et** Espace sur un bouton.
6. **Après chaque action :** le focus est à un endroit utile. Pour le vérifier, saisir `document.activeElement` dans la console : la réponse ne doit pas être `<body>`.
7. **Erreurs :** envoyer le formulaire vide ; le focus va sur le récapitulatif, et ses liens mènent aux champs.

Pour compléter, refaire le parcours avec un zoom de 200 %, puis dans une fenêtre de 320 px de large : rien ne doit être coupé ni imposer de défilement horizontal de la page.

> Sur Safari, Tab ignore les liens par défaut. Activer « Appuyer sur Tab pour mettre en surbrillance chaque élément d'une page web » dans Réglages > Avancés.

## Tester au lecteur d'écran

L'équipe n'a pas encore fait ce test. Cette méthode sert à toute personne qui dispose d'un lecteur d'écran.

Utiliser un couple courant : **NVDA avec Firefox ou Chrome** sur Windows ([NVDA est gratuit](https://www.nvaccess.org/download/)), ou **VoiceOver avec Safari** sur macOS. Avec WSL, NVDA s'installe sur Windows et ouvre le site à la même adresse, `http://localhost:8088`.

| Action | NVDA | VoiceOver (VO = Ctrl + Option) |
|---|---|---|
| Démarrer, arrêter | Ctrl + Alt + N, Inser + Q | Cmd + F5 |
| Faire taire la voix | Ctrl | Ctrl |
| Élément suivant, précédent | Flèche bas, flèche haut | VO + flèche droite, flèche gauche |
| Titre suivant | H | VO + Cmd + H |
| Liste des titres, liens et régions | Inser + F7 | VO + U |
| Région suivante | D | VO + U, puis « Points de repère » |
| Champ de formulaire suivant | F | VO + Cmd + J |
| Cellules d'un tableau | Ctrl + Alt + flèches | VO + flèches |
| Passer de la lecture à la saisie | Inser + Espace | Sans objet |

Dans NVDA, la **visionneuse de parole** (menu NVDA > Outils) affiche le texte prononcé : on peut le copier dans le compte rendu.

Vérifier ensuite, si possible sans regarder l'écran :

1. **Titre de la page :** il est annoncé à l'arrivée, y compris après un clic sur un lien interne.
2. **Structure :** la liste des titres suffit à comprendre la page.
3. **Noms :** chaque lien et chaque bouton se comprend hors contexte (« Supprimer : ETH Zurich », pas « Supprimer »).
4. **États :** sélectionné, déplié, invalide ou désactivé est annoncé.
5. **Messages :** un enregistrement, une erreur ou un nombre de résultats est lu sans avoir à le chercher, et une seule fois.
6. **Images :** les photos sont décrites, les décorations sont ignorées.
7. **Tableaux :** l'en-tête est lu avec chaque cellule.

Noter le résultat dans l'[audit](./ACCESSIBILITY_AUDIT.md#compatibilité-avec-les-lecteurs-décran), avec les versions du lecteur d'écran et du navigateur.

## Bonnes pratiques

### Préférer le HTML natif

Un `<button>`, un `<a href>`, un `<select>` ou un `<details>` gère déjà le clavier, le focus et l'annonce. Un élément avec `role="button"` ne gère rien : il faut ajouter `tabIndex`, Entrée **et** Espace. C'est le cas des épingles de la carte, créées par Leaflet.

- **Un lien** mène à une autre page ou à une autre partie de la page. **Un bouton** fait une action.
- Ne pas utiliser de `tabIndex` positif, qui casse l'ordre de la page.

### Nommer chaque élément

- Un champ a un `<label>` visible. Un exemple dans `placeholder` ne le remplace pas.
- Un bouton répété dans une liste précise sa cible avec un texte masqué :

```tsx
<button type="button">
  Supprimer<span className="sr-only"> : {university.name}</span>
</button>
```

- Un bouton à deux états change **soit** de libellé, **soit** d'état `aria-pressed`, jamais les deux. Sinon, « Masquer, enfoncé » ne se comprend pas.

### Ne jamais perdre le focus

Le focus tombe sur `<body>` quand l'élément actif disparaît ou devient `disabled`. La personne au lecteur d'écran perd alors sa place dans la page.

| Situation | Où placer le focus |
|---|---|
| Élément supprimé d'une liste | Élément suivant, ou titre de la liste |
| Bouton qui disparaît après usage | Champ ou titre le plus proche |
| Panneau ouvert | Titre du panneau (`tabIndex={-1}`) |
| Panneau fermé | Élément qui l'avait ouvert |
| Formulaire refusé | Récapitulatif des erreurs |
| Enregistrement en cours | Laisser le focus sur le bouton |

Pendant un enregistrement, `aria-disabled` évite de perdre le focus, contrairement à `disabled`. Il ne bloque pas le clic : le code doit ignorer un deuxième envoi.

```tsx
<button type="submit" aria-disabled={pending} onClick={(event) => pending && event.preventDefault()}>
  {pending ? "Enregistrement…" : "Enregistrer"}
</button>
```

### Annoncer ce qui change

- `role="status"` pour une information (enregistré, nombre de résultats), `role="alert"` pour une erreur.
- La zone `role="status"` doit être **déjà présente et vide** dans la page, puis recevoir son texte. Une zone ajoutée avec son texte n'est pas toujours lue.

```tsx
<p role="status">{saved ? "Vos vœux sont enregistrés." : ""}</p>
```

- Un changement seulement visible s'annonce aussi. Après « Descendre », par exemple : « Delft University of Technology est maintenant votre vœu n° 2 ».

### Formulaires

- Relier l'erreur à son champ avec `aria-invalid` et `aria-describedby`.
- Écrire un message qui aide à corriger : « Format attendu : nom@domaine.com », pas « Champ invalide ».
- Afficher un récapitulatif qui reçoit le focus, avec un lien vers chaque champ, **même pour un formulaire court**.

Le modèle à suivre est [`login-form.tsx`](https://github.com/TekMove/TekMove/blob/main/frontend/src/components/auth/login-form.tsx).

### Affichage

- Ne pas retirer l'anneau de focus, défini une seule fois dans `globals.css`.
- Ne pas donner une information par la couleur seule.
- Prévoir des cibles d'au moins 24 × 24 px, 44 px de haut pour les boutons.
- Placer un tableau large dans un cadre qui défile, atteignable au clavier (`role="region"`, `tabIndex={0}` et un nom différent de celui de la section qui l'entoure).
- Respecter `prefers-reduced-motion`.

### Contenu

- Un seul `<h1>` par page, et des titres sans saut de niveau.
- Un texte alternatif décrit ce que montre la photo. Une image décorative a `alt=""`.
- Un sigle est expliqué à sa première apparition ou dans le glossaire de la page `/aide`.

## Avant d'ouvrir une PR

Pour toute modification de l'interface :

- [ ] Le parcours modifié fonctionne entièrement au clavier.
- [ ] Le focus reste visible et n'est jamais perdu après une action.
- [ ] Les erreurs et les confirmations sont annoncées (`role="alert"`, `role="status"` ou focus).
- [ ] La page tient à 320 px de large et au zoom de 200 %.
- [ ] `npm run lint`, `npm test` et `npm run check:contrast` passent.
- [ ] Nouvelle page ou nouveau composant interactif : rôle, nom et description vérifiés dans le panneau « Accessibility » des DevTools.
