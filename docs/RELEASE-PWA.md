# Publier une mise à jour PWA (obligatoire à chaque déploiement)

Sans ces 3 réglages **ensemble**, les joueurs peuvent rester sur une vieille version.

| Fichier | Champ |
|---------|--------|
| `frontend/public/version.json` | `id`, `build`, `label` (+ `minBuild` si tu forces tout le monde) |
| `frontend/index.html` | `<meta name="guerre-app-id" content="…">` **identique à `id`** |
| `frontend/public/sw.js` | `const CACHE = "guerre-v…"` **même suffixe que `id`** |

Optionnel : nouvelles images/data → ajouter les chemins dans `ASSETS` du SW (sinon elles se mettent en cache au fil de l’eau).

## Comportement côté joueur

1. Au lancement, comparaison `version.json` ↔ version enregistrée + meta HTML.
2. Si différent → écran **maintenance** (~15 s min) puis rechargement.
3. Hub : bouton **↻** et bannière **Lancer la maintenance**.
4. `skins.json`, `persos.json`, JS/CSS : **réseau d’abord** (pas bloqués par un vieux cache).

## Vercel

Le build sort dans `dist/` : le SW et `version.json` sont à la racine du site. Pas d’action spéciale si le déploiement part de la racine du repo (`vercel.json`).