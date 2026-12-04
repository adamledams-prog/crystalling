# Déploiement Vercel (services)

Projet **multi-services** : PWA Vite (`app`) + API Node (`backend`), routage via `vercel.json`.

## Services

| Nom | Dossier | Public |
|-----|---------|--------|
| `app` | racine (Vite → `dist/`) | Oui — `/(.*)` sauf `/api` et `/ws` |
| `backend` | `backend/` | Oui — `/api/*` et `/ws` |

## Variables d’environnement (Vercel)

À configurer sur le service **backend** :

- `CREATOR_GIFT_SECRET` — secret créateur cadeaux (défaut dev : `5555`)

Le frontend en prod utilise des URLs **relatives** (`/api/...`, `wss://…/ws`). Pas besoin de `VITE_LOBBY_API` sur Vercel.

`VITE_LOBBY_API` reste utile en dev téléphone (voir `backend/README.md`).

## Local

```bash
vercel dev
# ou
vercel dev --local
```

Équivalent dev actuel : `npm run dev` (Vite + backend + proxy).

## À valider avec toi

- WebSocket `/ws` et état en mémoire (lobby, parties) : selon le runtime Vercel, le multijoueur temps réel peut nécessiter un hébergeur long-running ou une refonte (Redis, etc.).
- Pas de **binding** service→service : le navigateur parle au backend via les rewrites ; le backend n’appelle pas le frontend.