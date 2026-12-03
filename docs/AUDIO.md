# Audio — Guerre

## Fanfare des Remparts (lancement)

Mini jingle joué **une fois par session** quand le chargement atteint **100 %** (après la barre de boot).

### Direction créative (≠ Supercell)

| Supercell (référence) | Guerre — *Fanfare des Remparts* |
|----------------------|----------------------------------|
| Marche 4/4 régulière, 8èmes égales | Galop **3+2** (syncopé, « arrivée à l’arène ») |
| Cuivres pop, tout majeur triomphal | Herald **carré filtré** + **tambours graves** + **cloche de tour** |
| Fanfare montante continue | Ouverture **frottement de cartes**, puis 4 notes pentatoniques |

### Structure (~2 s)

1. **Swipe** — bruit court type carte qu’on écarte  
2. **Boom-boom-BOOM** — trois coups de timbales / donjon  
3. **Ta-ta-ta-TA** — quatre notes de bannière (Ré → Fa → Sol → La)  
4. **Boom-boom + DING** — double pied + accord de cloche aiguë  

### Technique

- Synthèse **Web Audio** (`frontend/src/audio/launch-fanfare.js`), pas de fichier MP3  
- Respecte **prefers-reduced-motion** (pas de son dans ce cas)  
- Nécessite souvent un **premier clic** pour débloquer l’audio (règles navigateur) — le jingle part alors au premier geste  

### Désactiver

```js
import { setLaunchSoundEnabled } from "./src/audio/launch-fanfare.js";
setLaunchSoundEnabled(false);
```

Ou dans la console : `localStorage.setItem("guerre_launch_sound_on", "0")`

### Idées d’évolutions

- Variante **« Ouverture du duel »** plus courte au clic **Jouer**  
- Cuivre + harpe enregistrés plus tard, en remplacement partiel de la synthèse  
- Pack « fanfares » selon rareté de la carte équipée (or / légendaire)