# LY10 — Light Your Mind 10

Jeu 3D d'exploration et de conduite (Solène → LY10), jouable dans le navigateur, en APK Android et en application de bureau. Français et anglais.

- `ly10/` : le jeu, le site (`ly10/site`) et l'appli de bureau (`ly10/desktop`)
- `android-ly10/` : sources de l'APK
- `tools/` : scripts de build (`build-ly10-site.mjs`, `build-ly10-pwa.mjs`, `build-ly10-apk.mjs`)
- `.github/workflows/` : publication GitHub Pages et builds bureau

Site : https://jordyadopo-boop.github.io/lightyourmind/
APK : `ly10/site/telechargements/LY10.apk`

Build du site : `node tools/build-ly10-site.mjs` (sortie `dist-ly10/`).
La clé de signature de l'APK n'est jamais dans le dépôt (voir `ly10/SIGNING.md`).
