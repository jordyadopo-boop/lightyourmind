// Construit le site dédié à LY10 dans dist-ly10/ (déploiement Cloudflare : voir ly10/site/wrangler.jsonc).
//   node tools/build-ly10-site.mjs
// - ly10/site/            pages du site
// - ly10/bande-annonce.mp4 copiée
// - ly10/ (jeu)           copié dans jouer/ (version web), sans tests, serveur, sources lourdes inutiles
// - build/ly10-downloads/ installables présents (LY10.apk, LY10-Setup.exe ou LY10-Windows.zip, LY10.dmg, LY10.AppImage) → telechargements/ + liste.json
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist-ly10');
rmSync(OUT, { recursive: true, force: true });
cpSync(join(ROOT, 'ly10', 'site'), OUT, { recursive: true });
const mp4 = join(ROOT, 'ly10', 'bande-annonce.mp4');
if (existsSync(mp4)) cpSync(mp4, join(OUT, 'bande-annonce.mp4'));
const skip = new Set(['tests', 'server', 'site', 'captures', 'promo', 'bande-annonce.mp4', 'DESIGN.md']);
cpSync(join(ROOT, 'ly10'), join(OUT, 'jouer'), { recursive: true, filter: (src) => {
  const rel = src.slice(join(ROOT, 'ly10').length + 1); return !skip.has(rel.split(/[\\/]/)[0]) || rel === '';
} });
const dl = join(OUT, 'telechargements'); mkdirSync(dl, { recursive: true });
const srcs = [join(ROOT, 'ly10', 'site', 'telechargements'), join(ROOT, 'build', 'ly10-downloads')], liste = {};
const MAP = { 'LY10.apk': 'android', 'LY10-Setup.exe': 'windows', 'LY10-Windows.zip': 'windows', 'LY10.dmg': 'mac', 'LY10.AppImage': 'linux' };
for (const src of srcs) if (existsSync(src)) for (const f of readdirSync(src)) if (MAP[f]) { cpSync(join(src, f), join(dl, f)); liste[MAP[f]] = f; }
writeFileSync(join(dl, 'liste.json'), JSON.stringify(liste));
console.log('dist-ly10 prêt ; installables :', Object.keys(liste).join(', ') || 'aucun');
