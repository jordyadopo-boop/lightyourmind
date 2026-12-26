// Construit le site dédié à LY10 dans dist-ly10/ (déploiement Cloudflare : voir ly10/site/wrangler.jsonc).
//   node tools/build-ly10-site.mjs
// - ly10/site/            pages du site
// - ly10/bande-annonce.mp4 copiée
// - ly10/ (jeu)           copié dans jouer/ (version web), sans tests, serveur, sources lourdes inutiles
// - ly10/site/telechargements/LY10.apk + apk.json (date) : l'application Android, servie par le site
// - build/release.json      réponse GitHub de la release « desktop » : les installables PC restent là-bas, le site pointe vers eux
// → telechargements/liste.json { android|windows|mac|linux : { url, date, taille } } et jouer/maj.json (empreintes, tailles : lu par les applications PC et Android pour se mettre à jour)
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist-ly10');
rmSync(OUT, { recursive: true, force: true });
cpSync(join(ROOT, 'ly10', 'site'), OUT, { recursive: true });
const mp4 = join(ROOT, 'ly10', 'bande-annonce.mp4');
if (existsSync(mp4)) cpSync(mp4, join(OUT, 'bande-annonce.mp4'));
const skip = new Set(['tests', 'server', 'site', 'captures', 'promo', 'tools', 'desktop', 'bande-annonce.mp4', 'ship_mobile.png']);
cpSync(join(ROOT, 'ly10'), join(OUT, 'jouer'), { recursive: true, filter: (src) => {
  const rel = src.slice(join(ROOT, 'ly10').length + 1); return rel === '' || (!skip.has(rel.split(/[\\/]/)[0]) && !/^[^\\/]+\.md$/.test(rel));
} });
// Empreintes du jeu en ligne : l'application ordinateur ne télécharge que ce qui a changé.
const JEU = join(OUT, 'jouer'), fichiers = {}, tailles = {}, tout = createHash('sha256');
for (const f of readdirSync(JEU, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath || e.path, e.name)).sort()) {
  const k = f.slice(JEU.length + 1).split('\\').join('/'); const o = readFileSync(f); fichiers[k] = createHash('sha256').update(o).digest('hex'); tailles[k] = o.length; tout.update(k + fichiers[k]);
}
writeFileSync(join(JEU, 'maj.json'), JSON.stringify({ version: tout.digest('hex').slice(0, 16), fichiers, tailles }));
const dl = join(OUT, 'telechargements'), liste = {}; mkdirSync(dl, { recursive: true });
const lire = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (e) { return {}; } };
const apk = join(dl, 'LY10.apk');
if (existsSync(apk)) liste.android = { url: 'telechargements/LY10.apk', date: lire(join(dl, 'apk.json')).date || '', taille: statSync(apk).size };
const MAP = { 'LY10-Setup.exe': 'windows', 'LY10.dmg': 'mac', 'LY10.AppImage': 'linux' };
for (const a of lire(join(ROOT, 'build', 'release.json')).assets || []) if (MAP[a.name] && a.state === 'uploaded') liste[MAP[a.name]] = { url: a.browser_download_url, date: a.updated_at.slice(0, 10), taille: a.size };
writeFileSync(join(dl, 'liste.json'), JSON.stringify(liste));
console.log('dist-ly10 prêt ;', Object.keys(fichiers).length, 'fichiers de jeu ; installables :', Object.keys(liste).join(', ') || 'aucun');
