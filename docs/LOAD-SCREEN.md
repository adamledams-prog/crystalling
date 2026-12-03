# Écrans de chargement

## Images

| Clé | Fichier | Thème |
|-----|---------|--------|
| **a** | `load-screen.jpg` | **Moyen âge** |
| **b** | `load-screen-b.jpg` | **Cyberpunk** |
| **c** | `load-screen-c.jpg` | **Feu de camp / repas ensemble** |

## Règles (automatiques)

Source : `frontend/src/data/school-breaks-fr.json`

| Situation | Image **c** (feu de camp) | Images **a** / **b** |
|-----------|---------------------------|----------------------|
| **Semaine avec école** (lundi–vendredi, hors vacances, zone B) | **0 %** | **50 % moyen âge / 50 % cyberpunk** |
| **Week-end** | **90 %** feu de camp | 5 % / 5 % |
| **Vacances scolaires zone B** (+ Toussaint / Noël / été) | **90 %** | 5 % / 5 % |
| **Jours fériés** | **90 %** | 5 % / 5 % |

Les dates suivent le calendrier officiel **zone B** (`meta.schoolZone` dans le JSON) **jusqu’au 31/12/2028** : Toussaint, Noël et grandes vacances (toutes zones), hiver et printemps **zone B** uniquement.

## Pour l’IA / contenu

- Générer ou choisir l’illustration **« détente / vacances / amis autour du feu »** → fichier **c** (`load-screen-c.jpg`).
- Les illustrations **action / hub / combat** → **a** ou **b**.
- Ne pas afficher **c** en contexte « école » : le code s’en charge via l’agenda JSON.

## Code

- Tirage : `frontend/src/load-screen-pick.js`
- Agenda : `frontend/src/data/school-breaks-fr.json`

Mettre à jour le JSON chaque année après publication du calendrier sur [education.gouv.fr](https://www.education.gouv.fr).