// Enveloppe ordinateur de LY10 (Electron) : plein écran, raccourci bureau (installateur), mises à jour automatiques.
// Le jeu est servi par un protocole interne ly10:// (fetch, modèles et service worker fonctionnent comme sur le web).
const { app, BrowserWindow, protocol, net, Menu, globalShortcut } = require('electron');
const path = require('path'), { pathToFileURL } = require('url'), fs = require('fs');
const GAME = fs.existsSync(path.join(__dirname, 'game', 'index.html')) ? path.join(__dirname, 'game') : path.join(__dirname, '..');
const API = process.env.LY10_API || 'https://ly10-game.workers.dev/api'; // serveur de comptes partagé avec le web et l'APK
protocol.registerSchemesAsPrivileged([{ scheme: 'ly10', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
let win;
function create() {
  win = new BrowserWindow({ width: 1280, height: 720, backgroundColor: '#0a0604', fullscreen: true, autoHideMenuBar: true, title: 'LY10',
    icon: path.join(__dirname, 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: false, sandbox: false, additionalArguments: ['--ly10-api=' + API] } });
  win.setMenuBarVisibility(false);
  win.loadURL('ly10://jeu/index.html');
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
}
app.whenReady().then(() => {
  protocol.handle('ly10', (req) => {
    const u = new URL(req.url); let p = decodeURIComponent(u.pathname); if (p === '/' || p === '') p = '/index.html';
    const f = path.normalize(path.join(GAME, p)); if (!f.startsWith(GAME)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(f).toString());
  });
  Menu.setApplicationMenu(null); create();
  try { const { autoUpdater } = require('electron-updater'); autoUpdater.checkForUpdatesAndNotify().catch(() => {}); } catch (e) { /* hors installateur : pas de mise à jour */ }
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
