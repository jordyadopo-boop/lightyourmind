#!/usr/bin/env node
// LY10 — serveur des comptes joueurs (API + base SQLite). Aucune dépendance externe.
// Lancement local : node --no-warnings server/server.js --port 8766 --db server/data/ly10.db
//   --db :memory:  pour une base éphémère (tests e2e).
// Sécurité : mots de passe hachés avec scrypt (sel aléatoire), jetons de session aléatoires dont seul
// le sha256 est stocké, requêtes SQL paramétrées, limitation des tentatives (brute-force),
// en-têtes de sécurité, CORS restreint (LY10_ORIGINS), consentement RGPD, export et suppression du compte.
// Le jeu reste jouable hors ligne : ce serveur n'est qu'une synchronisation optionnelle.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const PORT = +(arg('port', process.env.PORT || 8766));
const DB_PATH = arg('db', process.env.LY10_DB || path.join(__dirname, 'data', 'ly10.db'));
const ROOT = path.resolve(__dirname, '..');
const ORIGINS = (process.env.LY10_ORIGINS || 'http://localhost:8765,http://127.0.0.1:8765').split(',').map((s) => s.trim()).filter(Boolean);
const CONSENT_VERSION = '2026-12';
const SESSION_MS = 30 * 864e5;
const MAX_BODY = 300 * 1024;
const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

if (DB_PATH !== ':memory:') fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
const q = (sql) => db.prepare(sql);

// ---------- mots de passe ----------
const scrypt = (pw, salt, o = SCRYPT) => new Promise((ok, ko) => crypto.scrypt(pw, salt, 32, o, (e, k) => (e ? ko(e) : ok(k))));
async function hashPw(pw) {
  const salt = crypto.randomBytes(16);
  const k = await scrypt(pw, salt);
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64'), k.toString('base64')].join('$');
}
async function checkPw(pw, stored) {
  const [alg, N, r, p, s, h] = String(stored).split('$');
  if (alg !== 'scrypt') return false;
  const k = await scrypt(pw, Buffer.from(s, 'base64'), { N: +N, r: +r, p: +p, maxmem: SCRYPT.maxmem });
  const ref = Buffer.from(h, 'base64');
  return ref.length === k.length && crypto.timingSafeEqual(ref, k);
}
let DUMMY = null; // haché factice : même coût de calcul quand le pseudo n'existe pas
hashPw('ly10-dummy-' + crypto.randomBytes(8).toString('hex')).then((h) => { DUMMY = h; });

// ---------- limitation (brute-force) ----------
const buckets = new Map();
function hit(key, max, winMs) { // true = autorisé
  const now = Date.now(); let b = buckets.get(key);
  if (!b || now - b.t > winMs) { b = { t: now, n: 0 }; buckets.set(key, b); }
  b.n++; return b.n <= max ? 0 : Math.ceil((b.t + winMs - now) / 1000);
}
const peek = (key, max, winMs) => { const b = buckets.get(key); if (!b || Date.now() - b.t > winMs) return 0; return b.n >= max ? Math.ceil((b.t + winMs - Date.now()) / 1000) : 0; };
setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (now - b.t > 36e5) buckets.delete(k); q('DELETE FROM sessions WHERE expires_at < ?').run(now); }, 6e5).unref();
const LOGIN_MAX = 5, LOGIN_WIN = 15 * 6e4;

// ---------- validation ----------
const PSEUDO_RE = /^[\p{L}\p{N}_\-. ]{3,20}$/u;
const BOARD_RE = /^(kart|arcade|chrono)\.[a-z0-9_-]{1,32}$/;
const AVATARS = ['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'];
const SAVE_KEYS = /^ly10\.[a-z0-9_.-]{1,40}$/;
const lowerBetter = (b) => !b.startsWith('arcade.');
const cleanPseudo = (s) => (typeof s === 'string' ? s.normalize('NFC').trim().replace(/\s+/g, ' ') : '');
function checkPseudo(s) { return PSEUDO_RE.test(s) ? null : 'pseudo'; }
function checkPass(p) { return typeof p === 'string' && p.length >= 8 && p.length <= 128 && /[A-Za-z\p{L}]/u.test(p) && /\d/.test(p) ? null : 'password'; }
function cleanOutfit(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return '{}';
  const out = {};
  for (const k of Object.keys(o).slice(0, 12)) if (/^[a-z]{1,16}$/.test(k) && typeof o[k] === 'string' && /^[a-z0-9_-]{1,32}$/.test(o[k])) out[k] = o[k];
  return JSON.stringify(out);
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)));

// ---------- HTTP ----------
function send(res, code, obj, extra) {
  const body = obj === undefined ? '' : JSON.stringify(obj);
  res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extra || {}));
  res.end(body);
}
const err = (res, code, error, extra) => send(res, code, Object.assign({ error }, extra || {}), extra && extra.retryAfter ? { 'Retry-After': String(extra.retryAfter) } : null);
function readJson(req) {
  return new Promise((ok, ko) => {
    let n = 0; const chunks = [];
    req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { ko(Object.assign(new Error('big'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { if (!n) return ok({}); try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8')); ok(v && typeof v === 'object' ? v : {}); } catch (e) { ko(Object.assign(e, { code: 400 })); } });
    req.on('error', ko);
  });
}
const ipOf = (req) => req.socket.remoteAddress || '?';
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
function newSession(uid, device) {
  const tok = crypto.randomBytes(32).toString('base64url'), now = Date.now();
  q('INSERT INTO sessions (token_hash,user_id,created_at,expires_at,device) VALUES (?,?,?,?,?)').run(sha(tok), uid, now, now + SESSION_MS, String(device || '').slice(0, 40));
  return tok;
}
function auth(req) {
  const m = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(req.headers.authorization || '');
  if (!m) return null;
  const h = sha(m[1]), now = Date.now();
  const s = q('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?').get(h);
  if (!s || s.expires_at < now) { if (s) q('DELETE FROM sessions WHERE token_hash = ?').run(h); return null; }
  if (s.expires_at - now < SESSION_MS - 864e5) q('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').run(now + SESSION_MS, h); // expiration glissante
  const u = q('SELECT * FROM users WHERE id = ?').get(s.user_id);
  return u ? Object.assign(u, { tokenHash: h }) : null;
}
function profile(u) {
  let outfit = {}; try { outfit = JSON.parse(u.outfit); } catch (e) { /* tenue vide */ }
  const st = q('SELECT completion, level, credits, missions, playtime, updated_at FROM stats WHERE user_id = ?').get(u.id) || null;
  const sv = q('SELECT device, rev, updated_at FROM saves WHERE user_id = ?').get(u.id) || null;
  return { pseudo: u.pseudo, avatar: u.avatar, outfit, lang: u.lang, createdAt: u.created_at, consentAt: u.consent_at, consentVersion: u.consent_version, stats: st, save: sv };
}
function upsertStats(uid, s) {
  if (!s || typeof s !== 'object') return;
  q(`INSERT INTO stats (user_id, completion, level, credits, missions, playtime, updated_at) VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(user_id) DO UPDATE SET completion=excluded.completion, level=excluded.level, credits=excluded.credits, missions=excluded.missions, playtime=excluded.playtime, updated_at=excluded.updated_at`)
    .run(uid, int(s.completion, 0, 100), int(s.level, 1, 99), int(s.credits, 0, 1e9), int(s.missions, 0, 10000), int(s.playtime, 0, 1e8), Date.now());
}

const PRIVACY = {
  version: CONSENT_VERSION,
  fr: 'Données conservées : pseudo, avatar, tenue du héros, langue, sauvegarde de partie, statistiques, records et date du consentement. Le mot de passe est haché (scrypt) et jamais stocké en clair. Aucune adresse e-mail, aucune publicité, aucun traceur, aucune revente. Les données servent uniquement à synchroniser la partie et aux classements (seuls le pseudo, l’avatar et les scores sont visibles des autres joueurs). Vous pouvez exporter vos données (JSON) ou supprimer définitivement votre compte à tout moment depuis le panneau Compte.',
  en: 'Data kept: nickname, avatar, hero outfit, language, game save, statistics, records and consent date. The password is hashed (scrypt) and never stored in clear text. No e-mail address, no ads, no trackers, no resale. Data is only used to sync your game and for leaderboards (only nickname, avatar and scores are visible to other players). You can export your data (JSON) or permanently delete your account at any time from the Account panel.',
};

const routes = {
  'GET /api/health': async (req, res) => send(res, 200, { ok: true, service: 'ly10', time: Date.now() }),
  'GET /api/privacy': async (req, res) => send(res, 200, PRIVACY),

  'POST /api/register': async (req, res, b) => {
    const ra = hit('reg:' + ipOf(req), 10, 36e5); if (ra) return err(res, 429, 'rate', { retryAfter: ra });
    const pseudo = cleanPseudo(b.pseudo);
    const e = checkPseudo(pseudo) || checkPass(b.password); if (e) return err(res, 400, e);
    if (b.consent !== true) return err(res, 400, 'consent');
    const key = pseudo.toLowerCase();
    if (q('SELECT 1 FROM users WHERE pseudo_key = ?').get(key)) return err(res, 409, 'taken');
    const ph = await hashPw(b.password), now = Date.now();
    let r;
    try { r = q('INSERT INTO users (pseudo,pseudo_key,pass_hash,lang,consent_at,consent_version,created_at,last_login) VALUES (?,?,?,?,?,?,?,?)').run(pseudo, key, ph, b.lang === 'en' ? 'en' : 'fr', now, CONSENT_VERSION, now, now); }
    catch (x) { return err(res, 409, 'taken'); }
    const u = q('SELECT * FROM users WHERE id = ?').get(r.lastInsertRowid);
    send(res, 201, { token: newSession(u.id, b.device), profile: profile(u) });
  },

  'POST /api/login': async (req, res, b) => {
    const pseudo = cleanPseudo(b.pseudo), key = pseudo.toLowerCase(), ip = ipOf(req);
    const ra = peek('li:' + ip, LOGIN_MAX * 4, LOGIN_WIN) || peek('lu:' + key, LOGIN_MAX, LOGIN_WIN);
    if (ra) return err(res, 429, 'rate', { retryAfter: ra });
    const u = pseudo && typeof b.password === 'string' && b.password.length <= 128 ? q('SELECT * FROM users WHERE pseudo_key = ?').get(key) : null;
    const ok = u ? await checkPw(b.password, u.pass_hash) : (await checkPw('x', DUMMY || 'scrypt$1024$8$1$AA==$AA=='), false);
    if (!ok) { hit('li:' + ip, LOGIN_MAX * 4, LOGIN_WIN); hit('lu:' + key, LOGIN_MAX, LOGIN_WIN); return err(res, 401, 'credentials'); }
    buckets.delete('lu:' + key);
    q('UPDATE users SET last_login = ? WHERE id = ?').run(Date.now(), u.id);
    send(res, 200, { token: newSession(u.id, b.device), profile: profile(u) });
  },

  'POST /api/logout': async (req, res, b, u) => { q('DELETE FROM sessions WHERE token_hash = ?').run(u.tokenHash); send(res, 200, { ok: true }); },
  'GET /api/me': async (req, res, b, u) => send(res, 200, { profile: profile(u) }),

  'PUT /api/profile': async (req, res, b, u) => {
    if (b.pseudo !== undefined) {
      const p = cleanPseudo(b.pseudo), e = checkPseudo(p); if (e) return err(res, 400, e);
      const other = q('SELECT id FROM users WHERE pseudo_key = ?').get(p.toLowerCase());
      if (other && other.id !== u.id) return err(res, 409, 'taken');
      q('UPDATE users SET pseudo = ?, pseudo_key = ? WHERE id = ?').run(p, p.toLowerCase(), u.id);
    }
    if (b.avatar !== undefined) { if (!AVATARS.includes(b.avatar)) return err(res, 400, 'avatar'); q('UPDATE users SET avatar = ? WHERE id = ?').run(b.avatar, u.id); }
    if (b.outfit !== undefined) q('UPDATE users SET outfit = ? WHERE id = ?').run(cleanOutfit(b.outfit), u.id);
    if (b.lang === 'fr' || b.lang === 'en') q('UPDATE users SET lang = ? WHERE id = ?').run(b.lang, u.id);
    send(res, 200, { profile: profile(q('SELECT * FROM users WHERE id = ?').get(u.id)) });
  },

  'GET /api/save': async (req, res, b, u) => {
    const s = q('SELECT data, device, rev, updated_at FROM saves WHERE user_id = ?').get(u.id);
    if (!s) return send(res, 200, { save: null });
    send(res, 200, { save: { data: JSON.parse(s.data), device: s.device, rev: s.rev, updatedAt: s.updated_at } });
  },
  'PUT /api/save': async (req, res, b, u) => {
    const d = b.data;
    if (!d || typeof d !== 'object' || Array.isArray(d)) return err(res, 400, 'data');
    const clean = {};
    for (const k of Object.keys(d)) { if (!SAVE_KEYS.test(k) || k === 'ly10.compte') continue; if (typeof d[k] !== 'string' || d[k].length > 200000) return err(res, 400, 'data'); clean[k] = d[k]; }
    const now = Date.now(), dev = String(b.device || '').slice(0, 40);
    q(`INSERT INTO saves (user_id, data, device, rev, updated_at) VALUES (?,?,?,1,?)
       ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, device=excluded.device, rev=saves.rev+1, updated_at=excluded.updated_at`).run(u.id, JSON.stringify(clean), dev, now);
    upsertStats(u.id, b.stats);
    const s = q('SELECT rev FROM saves WHERE user_id = ?').get(u.id);
    send(res, 200, { ok: true, rev: s.rev, updatedAt: now, device: dev });
  },

  'POST /api/records': async (req, res, b, u) => {
    const list = Array.isArray(b.records) ? b.records.slice(0, 40) : null;
    if (!list) return err(res, 400, 'records');
    const now = Date.now(), out = [];
    for (const r of list) {
      if (!r || !BOARD_RE.test(r.board) || !Number.isFinite(+r.value)) continue;
      const v = +r.value; if (v <= 0 || v > 1e7) continue;
      const lb = lowerBetter(r.board);
      q(`INSERT INTO records (user_id, board, value, updated_at) VALUES (?,?,?,?)
         ON CONFLICT(user_id, board) DO UPDATE SET value = CASE WHEN ${lb ? 'excluded.value < records.value' : 'excluded.value > records.value'} THEN excluded.value ELSE records.value END,
         updated_at = CASE WHEN ${lb ? 'excluded.value < records.value' : 'excluded.value > records.value'} THEN excluded.updated_at ELSE records.updated_at END`).run(u.id, r.board, v, now);
      out.push(r.board);
    }
    if (b.stats) upsertStats(u.id, b.stats);
    send(res, 200, { ok: true, saved: out });
  },

  'GET /api/leaderboard': async (req, res, b, u, url) => {
    const board = url.searchParams.get('board') || '';
    let rows, mine = null;
    if (board === 'completion') {
      rows = q(`SELECT u.pseudo, u.avatar, s.completion AS value FROM stats s JOIN users u ON u.id = s.user_id ORDER BY s.completion DESC, s.updated_at ASC LIMIT 20`).all();
      if (u) { const m = q('SELECT completion FROM stats WHERE user_id = ?').get(u.id); if (m) mine = { value: m.completion, rank: q('SELECT COUNT(*) + 1 AS r FROM stats WHERE completion > ?').get(m.completion).r }; }
    } else {
      if (!BOARD_RE.test(board)) return err(res, 400, 'board');
      const lb = lowerBetter(board), ord = lb ? 'ASC' : 'DESC', cmp = lb ? '<' : '>';
      rows = q(`SELECT u.pseudo, u.avatar, r.value FROM records r JOIN users u ON u.id = r.user_id WHERE r.board = ? ORDER BY r.value ${ord}, r.updated_at ASC LIMIT 20`).all(board);
      if (u) { const m = q('SELECT value FROM records WHERE user_id = ? AND board = ?').get(u.id, board); if (m) mine = { value: m.value, rank: q(`SELECT COUNT(*) + 1 AS r FROM records WHERE board = ? AND value ${cmp} ?`).get(board, m.value).r }; }
    }
    send(res, 200, { board, lowerIsBetter: board !== 'completion' && lowerBetter(board), top: rows.map((r, i) => ({ rank: i + 1, pseudo: r.pseudo, avatar: r.avatar, value: r.value })), me: mine });
  },

  'GET /api/export': async (req, res, b, u) => {
    const sv = q('SELECT data, device, rev, updated_at FROM saves WHERE user_id = ?').get(u.id);
    send(res, 200, {
      exportedAt: new Date().toISOString(), service: 'LY10 — Solène',
      account: { pseudo: u.pseudo, avatar: u.avatar, outfit: JSON.parse(u.outfit || '{}'), lang: u.lang, createdAt: u.created_at, lastLogin: u.last_login, consentAt: u.consent_at, consentVersion: u.consent_version },
      stats: q('SELECT completion, level, credits, missions, playtime, updated_at FROM stats WHERE user_id = ?').get(u.id) || null,
      records: q('SELECT board, value, updated_at FROM records WHERE user_id = ? ORDER BY board').all(u.id),
      save: sv ? { data: JSON.parse(sv.data), device: sv.device, rev: sv.rev, updatedAt: sv.updated_at } : null,
      sessions: q('SELECT created_at, expires_at, device FROM sessions WHERE user_id = ?').all(u.id),
    }, { 'Content-Disposition': 'attachment; filename="ly10-compte.json"' });
  },

  'DELETE /api/account': async (req, res, b, u) => {
    const ra = peek('del:' + u.id, LOGIN_MAX, LOGIN_WIN); if (ra) return err(res, 429, 'rate', { retryAfter: ra });
    if (typeof b.password !== 'string' || !(await checkPw(b.password, u.pass_hash))) { hit('del:' + u.id, LOGIN_MAX, LOGIN_WIN); return err(res, 401, 'credentials'); }
    q('DELETE FROM users WHERE id = ?').run(u.id); // cascade : sessions, sauvegarde, stats, records
    send(res, 200, { ok: true, deleted: true });
  },
};
const PUBLIC = new Set(['GET /api/health', 'GET /api/privacy', 'POST /api/register', 'POST /api/login', 'GET /api/leaderboard']);

// ---------- fichiers statiques (le jeu) ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.webp': 'image/webp' };
function serveStatic(req, res, url) {
  let rel; try { rel = decodeURIComponent(url.pathname); } catch (e) { return send(res, 400, { error: 'path' }); }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.resolve(ROOT, '.' + rel);
  if (!file.startsWith(ROOT + path.sep) || /[\\/](server|tests)[\\/]|[\\/]\./.test(file.slice(ROOT.length))) return send(res, 404, { error: 'not_found' });
  fs.stat(file, (e, st) => {
    if (e || !st.isFile()) return send(res, 404, { error: 'not_found' });
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  const url = new URL(req.url, 'http://local');
  if (!url.pathname.startsWith('/api/')) return req.method === 'GET' || req.method === 'HEAD' ? serveStatic(req, res, url) : send(res, 405, { error: 'method' });
  const origin = req.headers.origin;
  if (origin) {
    if (!ORIGINS.includes(origin)) return err(res, 403, 'origin');
    res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const ra = hit('ip:' + ipOf(req), 300, 6e4); if (ra) return err(res, 429, 'rate', { retryAfter: ra });
  const key = req.method + ' ' + url.pathname, fn = routes[key];
  if (!fn) return err(res, 404, 'not_found');
  try {
    if ((req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE') && req.headers['content-length'] !== '0' && !/^application\/json/.test(req.headers['content-type'] || '')) return err(res, 415, 'json');
    const body = req.method === 'GET' ? {} : await readJson(req);
    const u = auth(req);
    if (!u && !PUBLIC.has(key)) return err(res, 401, 'auth');
    await fn(req, res, body, u, url);
  } catch (e) {
    if (e && (e.code === 400 || e.code === 413)) return err(res, e.code, e.code === 413 ? 'too_big' : 'json');
    console.error('[ly10]', e && e.message);
    if (!res.headersSent) err(res, 500, 'server');
  }
});
server.listen(PORT, () => console.log(`[ly10] comptes : http://localhost:${PORT}/api (base ${DB_PATH})`));
module.exports = server;
