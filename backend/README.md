# Backend Guerre

Salon **Jouer** : présence et demandes entre codes amis (mémoire, un processus).

```bash
npm run dev
```

API sur `http://localhost:3000`. En dev, Vite proxy `/api` vers ce port.

**Téléphone (même Wi‑Fi)** : lance ce serveur sur le PC, puis `frontend/.env.local` :

```
VITE_LOBBY_API=http://192.168.x.x:3000
```

Redémarre `npm run dev` du frontend.

Endpoints principaux : `POST /api/lobby/pulse`, `GET /api/lobby/players`, `POST /api/lobby/request`, `GET /api/lobby/inbox`, `POST /api/lobby/respond`.