// Fixe l'adresse du serveur de comptes avant le chargement du jeu (voir compte.js : window.LY10_API).
const a = process.argv.find((x) => x.startsWith('--ly10-api='));
if (a) window.LY10_API = a.slice('--ly10-api='.length);
window.LY10_DESKTOP = true;
