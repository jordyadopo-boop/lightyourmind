// Construit l'APK Android de LY10 — Solène (WebView, jeu embarqué hors ligne, paysage plein écran).
//   android-ly10/   manifeste, activité, icône, nom
//   ly10/           jeu (copié dans assets/www, bibliothèques de ly10/vendor)
// Prérequis : JDK, build-tools Android (aapt2, d8, zipalign, apksigner), android.jar.
//   node tools/build-ly10-apk.mjs --jdk <jdk> --build-tools <dir> --android-jar <android.jar> [--api <url>] [--version-code n]
// Clé propre à LY10 (jamais dans le dépôt) : LY10_KEYSTORE_PATH + LY10_KEYSTORE_PASS (alias LY10, mot de passe de clé identique).
//   Pas de clé ? --create-key la génère dans build/ly10-keys/ (mot de passe aléatoire dans ly10.pass).
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, join, basename, delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = join(ROOT, 'build', 'apk-ly10');
const OUT = arg('out', join(ROOT, 'build', 'ly10-downloads', 'LY10.apk'));
const KEYDIR = join(ROOT, 'build', 'ly10-keys');
const WIN = process.platform === 'win32';
function arg(n, d) { const i = process.argv.indexOf('--' + n); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d; }
const flag = (n) => process.argv.includes('--' + n);
const env = (n) => process.env[n] || '';
function die(m) { console.error('ERREUR : ' + m); process.exit(1); }
function run(cmd, args, e) {
  console.log('> ' + basename(cmd) + ' ' + args.filter((a) => !a.startsWith('pass:')).join(' '));
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', shell: /\.(bat|cmd)$/i.test(cmd), env: Object.assign({}, process.env, e || {}) });
  if (r.status !== 0) die(`${basename(cmd)} a échoué (code ${r.status})`);
}
const exe = (d, n) => join(d, n + (WIN ? '.exe' : ''));
const bat = (d, n) => join(d, n + (WIN ? '.bat' : ''));

const jdk = arg('jdk', env('JAVA_HOME'));
const bt = arg('build-tools', env('BUILD_TOOLS'));
const androidJar = arg('android-jar', env('ANDROID_JAR'));
if (!jdk || !existsSync(exe(join(jdk, 'bin'), 'javac'))) die('JDK introuvable (--jdk).');
if (!bt || !existsSync(exe(bt, 'aapt2'))) die('build-tools introuvables (--build-tools).');
if (!androidJar || !existsSync(androidJar)) die('android.jar introuvable (--android-jar).');
const bin = join(jdk, 'bin');
const childEnv = { JAVA_HOME: jdk, PATH: bin + delimiter + process.env.PATH };

// Clé de signature propre à LY10
let keystore = env('LY10_KEYSTORE_PATH'), storepass = env('LY10_KEYSTORE_PASS');
if (!keystore && flag('create-key')) {
  mkdirSync(KEYDIR, { recursive: true });
  keystore = join(KEYDIR, 'ly10.keystore');
  if (!existsSync(keystore)) {
    storepass = randomBytes(18).toString('base64url');
    run(exe(bin, 'keytool'), ['-genkeypair', '-keystore', keystore, '-alias', 'LY10', '-keyalg', 'RSA', '-keysize', '4096', '-validity', '10950',
      '-storepass', storepass, '-keypass', storepass, '-dname', 'CN=LY10, O=LY10'], childEnv);
    writeFileSync(join(KEYDIR, 'ly10.pass'), storepass + '\n', { mode: 0o600 });
  } else storepass = readFileSync(join(KEYDIR, 'ly10.pass'), 'utf8').trim();
}
if (!keystore || !existsSync(keystore)) die('clé introuvable : définissez LY10_KEYSTORE_PATH et LY10_KEYSTORE_PASS (ou --create-key).');
if (!storepass) die('LY10_KEYSTORE_PASS manquant.');

const prev = existsSync(OUT) ? Number(spawnSync('python3', ['-I', join(ROOT, 'tools', 'apk-version.py'), OUT], { encoding: 'utf8' }).stdout.trim()) : 0;
const versionCode = arg('version-code', String((prev || 0) + 1));
const aapt2 = exe(bt, 'aapt2'), zipalign = exe(bt, 'zipalign'), d8 = bat(bt, 'd8'), apksigner = bat(bt, 'apksigner');
const javac = exe(bin, 'javac'), jar = exe(bin, 'jar');
for (const p of [aapt2, zipalign, d8, apksigner]) if (!existsSync(p)) die('outil manquant : ' + p);

rmSync(BUILD, { recursive: true, force: true });
mkdirSync(BUILD, { recursive: true });

// 1. Assets : le jeu et ses bibliothèques, sans aucune ressource en ligne
const pack = join(BUILD, 'pack'), www = join(pack, 'assets', 'www');
mkdirSync(www, { recursive: true });
const SKIP = new Set(['tests', 'server', 'site', 'captures', 'promo', 'desktop', 'DESIGN.md', 'CONSIGNES.md', 'bande-annonce.mp4', 'ship_mobile.png', 'node_modules']);
cpSync(join(ROOT, 'ly10'), www, { recursive: true, filter: (s) => !SKIP.has(basename(s)) });
let html = readFileSync(join(www, 'index.html'), 'utf8')
  .replace(/<link rel="preconnect"[^>]*>\s*/g, '')
  .replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/g, '<link rel="stylesheet" href="vendor/fonts/fonts.css">')
  .replace(/https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js/g, 'vendor/three.min.js')
  .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/mrdoob\/three\.js@r128\/examples\/js\/loaders\/GLTFLoader\.js/g, 'vendor/GLTFLoader.js')
  .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/mrdoob\/three\.js@r128\/examples\/js\/utils\/SkeletonUtils\.js/g, 'vendor/SkeletonUtils.js');
if (/https?:\/\//.test(html.replace(/<meta[^>]*>/g, ''))) die('index.html référence encore une ressource en ligne.');
html = html.replace('<script src="vendor/three.min.js">', '<script>window.LY10_API=' + JSON.stringify(arg('api', 'https://ly10-game.workers.dev/api')) + ';window.LY10_APK=true;</script>\n<script src="vendor/three.min.js">');
writeFileSync(join(www, 'index.html'), html);

// 2. Ressources, 3. activité compilée en dex
const resZip = join(BUILD, 'res.zip');
run(aapt2, ['compile', '--dir', join(ROOT, 'android-ly10', 'res'), '-o', resZip]);
const classes = join(BUILD, 'classes'), dexDir = join(BUILD, 'dex');
mkdirSync(classes, { recursive: true }); mkdirSync(dexDir, { recursive: true });
run(javac, ['-encoding', 'UTF-8', '-source', '8', '-target', '8', '-classpath', androidJar, '-d', classes, join(ROOT, 'android-ly10', 'src', 'com', 'ly10', 'solene', 'MainActivity.java')], childEnv);
const pkg = join(classes, 'com', 'ly10', 'solene');
run(d8, ['--release', '--min-api', '24', '--lib', androidJar, '--output', dexDir, ...readdirSync(pkg).filter((f) => f.endsWith('.class')).map((f) => join(pkg, f))], childEnv);

// 4. Assemblage, alignement, signature
const base = join(BUILD, 'base.apk'), aligned = join(BUILD, 'aligned.apk');
run(aapt2, ['link', '-o', base, '-I', androidJar, '--manifest', join(ROOT, 'android-ly10', 'AndroidManifest.xml'),
  '--version-code', versionCode, '--version-name', arg('version-name', '1.0.' + versionCode), '-R', resZip, '--auto-add-overlay']);
run(jar, ['uf', base, '-C', pack, 'assets'], childEnv);
run(jar, ['uf', base, '-C', dexDir, 'classes.dex'], childEnv);
mkdirSync(dirname(OUT), { recursive: true });
run(zipalign, ['-p', '-f', '4', base, aligned]);
run(apksigner, ['sign', '--ks', keystore, '--ks-key-alias', 'LY10', '--ks-pass', 'env:LY10_SIGN_PASS', '--key-pass', 'env:LY10_SIGN_PASS', '--out', OUT, aligned],
  Object.assign({ LY10_SIGN_PASS: storepass }, childEnv));
run(apksigner, ['verify', OUT], childEnv);
console.log(`\nAPK prêt : ${OUT} (${statSync(OUT).size} octets, versionCode ${versionCode})`);
