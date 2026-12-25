// Mise à jour du jeu dans l'application ordinateur, sans réinstaller.
// Le site publie jouer/maj.json : { version, fichiers: { chemin: sha256 } }. Au lancement, l'application compare avec ce
// qu'elle contient, télécharge seulement les fichiers changés, vérifie leur empreinte, puis s'en sert au lancement suivant.
// Sans réseau, ou si un seul fichier manque, rien ne change : on joue avec la version déjà là.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json',
  jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', glb: 'model/gltf-binary', woff2: 'font/woff2', mp4: 'video/mp4', mp3: 'audio/mpeg', ogg: 'audio/ogg', wasm: 'application/wasm' };
const mime = (p) => MIME[p.split('.').pop().toLowerCase()] || 'application/octet-stream';
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const HEX = /^[0-9a-f]{64}$/;
const sain = (p) => typeof p === 'string' && p !== '' && !/^[\\/]|\\|:|(^|\/)\.\.(\/|$)/.test(p);

/** jeu : dossier du jeu fourni · dossier : où garder les mises à jour · paquet : identité de l'installation (change si on réinstalle) */
function creer({ jeu, dossier, base, paquet, get }) {
  const ETAT = path.join(dossier, 'etat.json');
  let table = {}, version = null;
  try { const e = JSON.parse(fs.readFileSync(ETAT, 'utf8')); if (e.paquet === paquet) { table = e.table || {}; version = e.version; } } catch (e) { /* première fois */ }

  /** Le fichier mis à jour pour ce chemin, ou null s'il faut prendre celui du paquet. */
  function lire(p) {
    const h = Object.prototype.hasOwnProperty.call(table, p) ? table[p] : null; if (!h) return null;
    try { return { corps: fs.readFileSync(path.join(dossier, h)), type: mime(p) }; } catch (e) { return null; }
  }

  async function verifier() {
    const m = JSON.parse((await get(base + 'maj.json?t=' + Date.now())).toString('utf8'));
    if (!m || !m.version || !m.fichiers) throw new Error('maj.json illisible');
    if (m.version === version) return { version, change: 0 };
    fs.mkdirSync(dossier, { recursive: true });
    const nouvelle = {}, manque = new Map();
    for (const [p, h] of Object.entries(m.fichiers)) {
      if (!sain(p) || !HEX.test(h)) throw new Error('chemin refusé');
      let b = null; try { b = await fs.promises.readFile(path.join(jeu, p)); } catch (e) { /* fichier nouveau */ }
      if (b && sha(b) === h) continue;
      nouvelle[p] = h;
      if (!fs.existsSync(path.join(dossier, h))) manque.set(h, p);
    }
    const file = [...manque]; let octets = 0;
    const un = async () => {
      for (let x; (x = file.pop());) {
        const [h, p] = x, u = base + p.split('/').map(encodeURIComponent).join('/') + '?v=' + h.slice(0, 12);
        let b = null;
        for (let k = 0; k < 3 && !b; k++) { try { const r = await get(u); if (sha(r) === h) b = r; } catch (e) { /* on réessaie */ } }
        if (!b) { file.length = 0; throw new Error('fichier incomplet : ' + p); }
        const tmp = path.join(dossier, h + '.tmp'); await fs.promises.writeFile(tmp, b); await fs.promises.rename(tmp, path.join(dossier, h)); octets += b.length;
      }
    };
    await Promise.all([un(), un(), un(), un()]);
    fs.writeFileSync(ETAT + '.tmp', JSON.stringify({ paquet, version: m.version, table: nouvelle })); fs.renameSync(ETAT + '.tmp', ETAT);
    const garde = new Set([...Object.values(nouvelle), ...Object.values(table)]);
    for (const f of fs.readdirSync(dossier)) if (HEX.test(f) && !garde.has(f)) fs.rmSync(path.join(dossier, f), { force: true });
    return { version: m.version, change: Object.keys(nouvelle).length, octets };
  }
  return { lire, verifier, get version() { return version; } };
}
module.exports = { creer, mime };
