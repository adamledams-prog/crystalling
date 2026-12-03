# Multijoueur, pages et temps réel — Guerre

Ce projet **n’utilise pas React ni Next.js** : c’est une PWA **Vite + JavaScript**. L’équivalent du conseil « React Router / Next.js » est implémenté ici par :

| Besoin | Solution dans Guerre |
|--------|----------------------|
| Plusieurs « pages » sans recharger | **Routeur SPA** (`app-router.js`) + History API |
| État multijoueur partagé | **Serveur Node** + **WebSocket** (`/ws`) + API REST de secours |
| Données perso / deck | **localStorage** (compte local) + **profils** sur le serveur |

## URLs des écrans

| URL | Écran |
|-----|--------|
| `/` | Onboarding (tutoriel) |
| `/hub` | Menu principal |
| `/boutique` | Boutique |
| `/platine` | Platine |
| `/amis` | Amis |
| `/partie` | Inviter en partie |

Le bouton **Précédent** du navigateur revient à l’écran précédent (comme avec React Router).

## Multijoueur — comment ça marche

1. **Ton code ami** (4 chiffres) identifie ta connexion sur le serveur.
2. Au lancement, le client ouvre un **WebSocket** vers `/ws` et envoie `{ type: "register", code: "1234" }`.
3. **Invitation Partie** : HTTP `POST /api/lobby/request` + **push instantané** sur le WebSocket de l’ami (`invite`).
4. L’ami voit la bannière **« pseudo t’invite »** (hub, boutique, etc.).
5. **Accepter** : HTTP `respond` + événements `invite:responded` et `party:update` sur les deux clients.
6. Si le WebSocket tombe, le client **repasse en polling** HTTP (secours).

L’état de **partie** (membres, `state: ready`) vit sur le serveur — c’est la source de vérité pour la suite (combat de cartes).

## Ce que tu dois faire au quotidien

### Développement local

```bash
npm install
cd backend && npm install && cd ..
npm run dev
```

- Front : http://localhost:5173  
- API + WebSocket : http://localhost:3000 (proxifié par Vite en `/api` et `/ws`)

**Ne lance pas seulement `npm run dev:web`** si tu testes les invitations à distance : il faut l’API.

### Tester à deux

1. Deux navigateurs (ou deux appareils sur le même réseau avec `host: true` dans Vite).
2. Chacun : pseudo + code ami dans le profil.
3. Ajouter l’ami par code.
4. **Jouer** ou **Amis** → **Partie**.
5. L’autre accepte la bannière.

### Déploiement (plus tard)

- Héberger le **build** (`dist/`) **et** le **backend** sur le même domaine HTTPS (sinon PWA + WebSocket bloqués).
- Configurer le proxy `/api` et `/ws` vers le serveur Node (comme en dev Vite).

## Fichiers importants

- `frontend/src/app-router.js` — routes URL ↔ écrans
- `frontend/src/features/play/party-socket.js` — client WebSocket
- `frontend/src/features/play/party-invite.js` — invitations + bannière
- `backend/src/server.js` — HTTP + WebSocket + état des parties

## Prochaine étape (combat)

Quand le combat de cartes existera, chaque action de jeu devra :

1. Être envoyée au serveur (WebSocket recommandé).
2. Le serveur valide et **diffuse** le nouvel état aux deux joueurs.
3. Les clients ne font que **afficher** l’état reçu (pas de logique « qui gagne » uniquement côté client).

Sans ça, un joueur pourrait tricher en modifiant son navigateur.