# Modèles 3D de LY10

Tous les fichiers de ce dossier sont sous licence **CC0 1.0 (domaine public)**.

| Fichier | Contenu | Source |
|---|---|---|
| `male.glb`, `female.glb`, `skin_*_light.jpg` | Corps riggés (squelette type UE) | *Universal Base Characters* — Quaternius — voir `LICENSE-characters.txt` |
| `hair.glb` | Coiffures et barbe | *Universal Base Characters* (Hairstyles) — Quaternius — voir `LICENSE-characters.txt` |
| `anims.glb` | Clips : Idle, Walk, Jog, Sprint, Driving, Dance, Jump, Talking, Sitting | *Universal Animation Library* — Quaternius — voir `LICENSE-animations.txt` |

Les fichiers ont été allégés (textures 1024/512 px en JPG, clips filtrés, pistes de translation retirées sauf le bassin).
Les vêtements sont peints par shader dans `js/models.js`.

Les voitures sont **procédurales** (`js/vehicles.js`) : aucun modèle de voiture réaliste en CC0 n'était disponible, donc aucune licence tierce.

## Foule (models/city/humain_0..7.glb)
Générés par `tools/make_humains.py` (Blender, hors ligne) à partir du maillage de base et des cibles de morphologie de MakeHuman — publiés sous licence CC0 (domaine public). Aucune texture tierce : couleurs par sommet.
