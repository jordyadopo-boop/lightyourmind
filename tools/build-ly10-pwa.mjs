// Génère ly10/precache.json : la liste des fichiers du jeu à mettre en cache hors ligne + une version (hash du contenu).
// À relancer après chaque modification du jeu (le test e2e PWA vérifie que la liste est à jour).
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'ly10');
const SKIP = new Set(['tests', 'server', 'site', 'captures', 'promo', 'desktop', 'DESIGN.md', 'CONSIGNES.md', 'SIGNING.md', 'bande-annonce.mp4', 'ship_mobile.png', 'node_modules', 'precache.json', 'sw.js']);
const files = [];
(function walk(d) { for (const n of readdirSync(d).sort()) { if (SKIP.has(n)) continue; const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else files.push(relative(DIR, p).split('\\').join('/')); } })(DIR);
const h = createHash('sha256');
for (const f of files) { h.update(f); h.update(readFileSync(join(DIR, f))); }
const list = ['./', ...files];
writeFileSync(join(DIR, 'precache.json'), JSON.stringify({ version: h.digest('hex').slice(0, 12), files: list }, null, 1) + '\n');
console.log('precache.json :', list.length, 'fichiers');
