// Enveloppe ordinateur de LY10 (Electron) : plein écran, raccourci bureau (installateur), mises à jour automatiques.
// Le jeu est servi par un protocole interne ly10:// (fetch, modèles et service worker fonctionnent comme sur le web).
const { app, BrowserWindow, protocol, net, Menu, globalShortcut } = require('electron');
const path = require('path'), { pathToFileURL } = require('url'), fs = require('fs');
const GAME = fs.existsSync(path.join(__dirname, 'game', 'index.html')) ? path.join(__dirname, 'game') : path.join(__dirname, '..');
const SITE = process.env.LY10_SITE || 'https://jordyadopo-boop.github.io/lightyourmind/jouer/'; // la version en ligne, toujours la plus récente
const API = process.env.LY10_API || 'https://ly10-game.workers.dev/api'; // serveur de comptes partagé avec le web et l'APK
protocol.registerSchemesAsPrivileged([{ scheme: 'ly10', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
let win, maj;
function create() {
  win = new BrowserWindow({ width: 1280, height: 720, backgroundColor: '#0a0604', fullscreen: true, autoHideMenuBar: true, title: 'LY10',
    icon: path.join(__dirname, 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: false, sandbox: false, additionalArguments: ['--ly10-api=' + API] } });
  win.setMenuBarVisibility(false);
  win.loadURL('ly10://jeu/index.html');
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
}
app.whenReady().then(() => {
  let paquet = app.getVersion(); try { const t = require('original-fs').statSync(app.getAppPath()); paquet += ':' + t.size + ':' + Math.round(t.mtimeMs); } catch (e) { /* hors installateur */ }
  maj = require('./maj.js').creer({ jeu: GAME, dossier: path.join(app.getPath('userData'), 'maj'), base: SITE, paquet,
    get: async (u) => { const r = await net.fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); } });
  protocol.handle('ly10', (req) => {
    const u = new URL(req.url); let p = decodeURIComponent(u.pathname); if (p === '/' || p === '') p = '/index.html';
    const neuf = maj && maj.lire(p.slice(1)); if (neuf) return new Response(neuf.corps, { headers: { 'content-type': neuf.type } });
    const f = path.normalize(path.join(GAME, p)); if (!f.startsWith(GAME)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(f).toString());
  });
  Menu.setApplicationMenu(null); create();
  // Jeu à jour tout seul : les nouveautés du site sont téléchargées pendant la partie et servent au lancement suivant.
  if (app.isPackaged || process.env.LY10_SITE) setTimeout(() => maj.verifier().then((r) => console.log('LY10 maj', JSON.stringify(r)), (e) => console.log('LY10 maj impossible :', e.message)), 8000);
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
