# Guerre — liens développement local

Lance le jeu :

```bash
npm run dev
```

## Ce PC (clique ou copie)

| Lien | Usage |
|------|--------|
| [http://localhost:5173/](http://localhost:5173/) | **Jeu** (compte 1) |
| [http://localhost:5173/hub](http://localhost:5173/hub) | Hub direct |
| [http://localhost:5173/partie](http://localhost:5173/partie) | Inviter en partie |
| [http://localhost:5173/amis](http://localhost:5173/amis) | Amis |
| [http://localhost:5173/salle](http://localhost:5173/salle) | Salle (après acceptation) |
| [http://localhost:3000/api/health](http://localhost:3000/api/health) | API OK ? |

## Deuxième joueur (même PC)

Ouvre en **navigation privée** ou un **autre navigateur** :

[http://localhost:5173/](http://localhost:5173/)

Chaque onglet = un compte (pseudo + code ami différents).

## Autre appareil (même Wi‑Fi)

Remplace par ton IP locale (ex. `192.168.1.79`) :

- [http://192.168.1.79:5173/](http://192.168.1.79:5173/)

> Vite doit tourner avec `host: true` (déjà le cas). Autorise le pare-feu Windows si besoin.

## Test rapide multijoueur

1. Compte A : ajoute le code ami de B.
2. A → **Jouer** → **Partie**.
3. B → bannière **t’invite** → **Accepter**.
4. Les deux → **Salle** 10 places avec cartes + pseudos.