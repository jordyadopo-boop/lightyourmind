/* LY10 — comptes joueurs (client). Inscription / connexion, profil (pseudo, avatar portrait, tenue du héros),
   sauvegarde en ligne synchronisée entre PC et mobile, statistiques et complétion, records et classements,
   RGPD (consentement, export JSON, suppression du compte). Entièrement optionnel : sans compte ou sans réseau,
   la partie reste sauvegardée sur l'appareil (localStorage). Textes en français et en anglais. */
(function () {
  const LY = window.LY;
  const K_ACC = 'ly10.compte', K_LANG = 'ly10.lang', K_API = 'ly10.api', K_TIME = 'ly10.temps.v1', K_AUTO = 'ly10.sync';
  const LOCAL_ONLY = [K_ACC, K_API, 'ly10.gfx', 'ly10.manette', K_AUTO]; // réglages propres à l'appareil
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* stockage plein ou bloqué */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* idem */ } },
  };
  const T = {
    fr: {
      kicker: 'Pause · Compte', title: 'Compte joueur', login: 'Connexion', register: 'Inscription', pseudo: 'Pseudo', password: 'Mot de passe',
      consent: 'J’accepte que mes données de jeu (pseudo, avatar, sauvegarde, scores) soient conservées pour synchroniser ma partie et apparaître dans les classements.',
      privacy: 'Confidentialité', go: 'Se connecter', create: 'Créer mon compte', offline: 'Hors ligne — ta partie reste sauvegardée sur cet appareil.',
      e_credentials: 'Pseudo ou mot de passe incorrect.', e_taken: 'Ce pseudo est déjà pris.', e_pseudo: 'Pseudo : 3 à 20 lettres, chiffres, espace, - _ .',
      e_password: 'Mot de passe : 8 caractères minimum, avec au moins une lettre et un chiffre.', e_consent: 'Le consentement est nécessaire pour créer un compte.',
      e_rate: 'Trop de tentatives. Réessaie dans {n} min.', e_auth: 'Session expirée, reconnecte-toi.', e_x: 'Erreur du serveur.',
      hint: 'Le compte est facultatif : sans lui, tout reste sauvegardé sur cet appareil.',
      t_prof: 'Profil', t_save: 'Partie', t_stats: 'Stats', t_rec: 'Records', t_lb: 'Classement', t_data: 'Données',
      avatar: 'Avatar', outfit: 'Tenue du héros', saveProf: 'Enregistrer le profil', saved: 'Enregistré.', member: 'Membre depuis le {d}',
      push: 'Envoyer cette partie', pull: 'Récupérer la partie en ligne', online: 'En ligne : {d} · {dev}', none: 'Aucune sauvegarde en ligne pour l’instant.',
      pushed: 'Partie envoyée.', pullAsk: 'Remplacer la partie de cet appareil par la sauvegarde en ligne ?', confirm: 'Confirmer', cancel: 'Annuler',
      auto: 'Synchro auto pendant le jeu', on: 'oui', off: 'non', local: 'Cet appareil : {c} ₡ · {m} missions · {p} %',
      compl: 'Complétion', level: 'Niveau', credits: 'Crédits', missions: 'Missions faites', time: 'Temps de jeu',
      sendRec: 'Publier mes records', recSent: 'Records publiés.', noRec: 'Pas encore de record : essaie le karting, l’arcade ou un chrono libre.',
      me: 'Toi : {r}ᵉ', empty: 'Personne au classement pour l’instant.', board_completion: 'Complétion',
      export: 'Télécharger mes données (JSON)', del: 'Supprimer mon compte', delAsk: 'Suppression définitive du compte et de toutes ses données en ligne. Confirme avec ton mot de passe.',
      deleted: 'Compte supprimé. Ta partie locale est conservée.', logout: 'Se déconnecter', consentOn: 'Consentement donné le {d} (version {v}).', lang: 'English',
      kart: 'Karting', arcade: 'Arcade', chrono: 'Chrono libre', pts: 'pts', close: 'Fermer',
    },
    en: {
      kicker: 'Pause · Account', title: 'Player account', login: 'Log in', register: 'Sign up', pseudo: 'Nickname', password: 'Password',
      consent: 'I agree that my game data (nickname, avatar, save, scores) is kept to sync my game and to appear on leaderboards.',
      privacy: 'Privacy', go: 'Log in', create: 'Create my account', offline: 'Offline — your game stays saved on this device.',
      e_credentials: 'Wrong nickname or password.', e_taken: 'This nickname is already taken.', e_pseudo: 'Nickname: 3 to 20 letters, digits, space, - _ .',
      e_password: 'Password: at least 8 characters, with a letter and a digit.', e_consent: 'Consent is required to create an account.',
      e_rate: 'Too many attempts. Try again in {n} min.', e_auth: 'Session expired, please log in again.', e_x: 'Server error.',
      hint: 'The account is optional: without it, everything stays saved on this device.',
      t_prof: 'Profile', t_save: 'Game', t_stats: 'Stats', t_rec: 'Records', t_lb: 'Leaderboard', t_data: 'Data',
      avatar: 'Avatar', outfit: 'Hero outfit', saveProf: 'Save profile', saved: 'Saved.', member: 'Member since {d}',
      push: 'Upload this game', pull: 'Download the online game', online: 'Online: {d} · {dev}', none: 'No online save yet.',
      pushed: 'Game uploaded.', pullAsk: 'Replace this device’s game with the online save?', confirm: 'Confirm', cancel: 'Cancel',
      auto: 'Auto-sync while playing', on: 'on', off: 'off', local: 'This device: {c} ₡ · {m} missions · {p} %',
      compl: 'Completion', level: 'Level', credits: 'Credits', missions: 'Missions done', time: 'Play time',
      sendRec: 'Publish my records', recSent: 'Records published.', noRec: 'No record yet: try karting, the arcade or a free chrono.',
      me: 'You: #{r}', empty: 'Nobody on this leaderboard yet.', board_completion: 'Completion',
      export: 'Download my data (JSON)', del: 'Delete my account', delAsk: 'Permanent deletion of the account and all its online data. Confirm with your password.',
      deleted: 'Account deleted. Your local game is kept.', logout: 'Log out', consentOn: 'Consent given on {d} (version {v}).', lang: 'Français',
      kart: 'Karting', arcade: 'Arcade', chrono: 'Free chrono', pts: 'pts', close: 'Close',
    },
  };
  let lang = ls.get(K_LANG) === 'en' ? 'en' : 'fr';
  const t = (k, o) => { let s = (T[lang][k] != null ? T[lang][k] : T.fr[k]) || k; if (o) for (const n in o) s = s.replace('{' + n + '}', o[n]); return s; };

  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const device = () => (isTouch ? 'Mobile' : 'PC');
  function defaultBase() {
    if (window.LY10_API) return String(window.LY10_API).replace(/\/+$/, ''); // APK / ordinateur : serveur de comptes fixé par l'enveloppe
    const h = location.hostname;
    if ((h === 'localhost' || h === '127.0.0.1') && location.port !== '8766') return location.protocol + '//' + h + ':8766/api';
    return location.origin + '/api';
  }
  let base = ls.get(K_API) || defaultBase();
  let acc = null; try { acc = JSON.parse(ls.get(K_ACC) || 'null'); } catch (e) { acc = null; }
  let ctx = {}, root, card, mode = null, tab = 'prof', authTab = 'login', msg = null, busy = false, lbBoard = 'completion', lbData = null, remote = null, pickAv = null, ask = null;
  let playT = +(ls.get(K_TIME) || 0) || 0, tSave = 0, tSync = 0, lastPushed = '';

  /* ---------- API ---------- */
  async function api(method, p, body) {
    const h = {}; if (body) h['Content-Type'] = 'application/json';
    if (acc && acc.token) h.Authorization = 'Bearer ' + acc.token;
    let r;
    try { r = await fetch(base + p, { method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); }
    catch (e) { const x = new Error('offline'); x.code = 'offline'; throw x; }
    let j = {}; try { j = await r.json(); } catch (e) { j = {}; }
    if (!r.ok) {
      const x = new Error(j.error || 'x'); x.code = j.error || 'x'; x.status = r.status; x.retryAfter = j.retryAfter;
      if (r.status === 401 && j.error === 'auth') { acc = null; ls.del(K_ACC); }
      throw x;
    }
    return j;
  }
  const errText = (e) => (e.code === 'offline' ? t('offline') : e.code === 'rate' ? t('e_rate', { n: Math.max(1, Math.ceil((e.retryAfter || 60) / 60)) }) : T.fr['e_' + e.code] ? t('e_' + e.code) : t('e_x'));
  function remember(j) { acc = { token: j.token || (acc && acc.token), profile: j.profile }; ls.set(K_ACC, JSON.stringify(acc)); }

  /* ---------- partie locale ---------- */
  const mis = () => (ctx.getMis ? ctx.getMis() : null);
  function bundle() {
    const m = mis(); if (m && m.save) m.save();
    const d = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^ly10\.[a-z0-9_.-]{1,40}$/.test(k) && !LOCAL_ONLY.includes(k)) d[k] = localStorage.getItem(k); } } catch (e) { /* stockage bloqué */ }
    d[K_TIME] = String(Math.round(playT));
    return d;
  }
  function stats() {
    const m = mis(), c = LY.prog && LY.prog.completion ? LY.prog.completion() : { pct: 0 };
    return { completion: c.pct, level: LY.prog && LY.prog.level ? LY.prog.level() : 1, credits: m ? m.credits : 0, missions: m && m.done ? m.done.length : 0, playtime: Math.round(playT) };
  }
  const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
  function localRecords() {
    const m = mis(), f = (m && m.flags) || {}, out = [];
    const kt = (LY.karting && ctx.kart && ctx.kart.tracks) || {}, games = (ctx.kart && ctx.kart.games) || [];
    const kb = (f.karting && f.karting.best) || {}, ka = (f.karting && f.karting.arcade) || {}, ch = f.chronos || {};
    for (const k in kb) if (kb[k] > 0) out.push({ board: 'kart.' + slug(k), value: +kb[k], label: t('kart') + ' — ' + ((kt[k] && kt[k].name) || k) });
    for (const k in ka) if (ka[k] > 0) { const g = games.find((x) => x.id === k); out.push({ board: 'arcade.' + slug(k), value: +ka[k], label: t('arcade') + ' — ' + ((g && g.name) || k) }); }
    for (const k in ch) if (ch[k] > 0) { const v = LY.VEHICLES && LY.VEHICLES[k]; out.push({ board: 'chrono.' + slug(k), value: +ch[k], label: t('chrono') + ' — ' + ((v && v.name) || k) }); }
    return out;
  }
  function boardLabel(b) {
    if (b === 'completion') return t('board_completion');
    const r = localRecords().find((x) => x.board === b); if (r) return r.label;
    const [kind, id] = b.split('.'); const tr = ctx.kart && ctx.kart.tracks && ctx.kart.tracks[id];
    return t(kind) + ' — ' + ((tr && tr.name) || id);
  }
  function fmtVal(b, v) {
    if (b === 'completion') return Math.round(v) + ' %';
    if (b.startsWith('arcade.')) return Math.round(v) + ' ' + t('pts');
    const m = Math.floor(v / 60), s = v - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  }
  const fmtDate = (ms) => new Date(ms).toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const fmtTime = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h + ' h ' + (m < 10 ? '0' : '') + m; };
  function heroLook() {
    const O = LY.outfit; if (!O || !O.state) return [];
    const out = [];
    for (const s in O.state.look) { const it = O.state.look[s]; if (!it) continue; const def = O.ITEMS.find((i) => i.id === it.id); out.push({ slot: s, id: it.id, name: def ? def.name : it.id, col: it.col != null ? it.col : def ? def.col : 0xc98a4a }); }
    return out;
  }

  /* ---------- avatars : portraits peints (dégradés, ombrages, reflets) ---------- */
  const AV = [ // peau, ombre, cheveux, reflet, coiffure, iris, haut
    { skin: '#f1c9a5', sh: '#d29e7a', hair: '#3b2416', hl: '#7a4a2a', style: 'long', eye: '#6b3e1e', top: '#c94f2c' },
    { skin: '#c68a5e', sh: '#9a6440', hair: '#1c120c', hl: '#4a3020', style: 'afro', eye: '#4a2a14', top: '#e8a25a' },
    { skin: '#8a5a3c', sh: '#6a4028', hair: '#120c08', hl: '#3a281c', style: 'braids', eye: '#3a2010', top: '#7a2a4a' },
    { skin: '#f6d8bc', sh: '#d8ae8c', hair: '#b4542a', hl: '#e08a4a', style: 'bob', eye: '#4f6a2a', top: '#d9a066' },
    { skin: '#e2b48c', sh: '#bf8c66', hair: '#5a3418', hl: '#9a6234', style: 'bun', eye: '#8a5a1a', top: '#a83a2a' },
    { skin: '#a8724c', sh: '#80522e', hair: '#2a1a10', hl: '#5a3a24', style: 'short', eye: '#5a3418', top: '#e0b040' },
    { skin: '#f0c49c', sh: '#cf9a72', hair: '#d8a050', hl: '#f4cc7c', style: 'pony', eye: '#6a7a2e', top: '#b8301e' },
    { skin: '#6e4630', sh: '#50301e', hair: '#0e0a06', hl: '#3a2a1e', style: 'curly', eye: '#2e1a0c', top: '#e8743a' },
  ];
  function drawAvatar(cv, id) {
    const a = AV[+String(id || 'a0').slice(1)] || AV[0], c = cv.getContext('2d'), W = cv.width, H = cv.height, s = W / 100;
    c.save(); c.clearRect(0, 0, W, H); c.scale(s, s);
    c.beginPath(); c.arc(50, 50, 49, 0, 7); c.clip();
    let g = c.createRadialGradient(40, 30, 6, 50, 50, 60); g.addColorStop(0, '#ffe2b0'); g.addColorStop(0.6, '#f0a860'); g.addColorStop(1, '#a8502a'); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    c.fillStyle = 'rgba(255,240,210,.25)'; c.beginPath(); c.arc(78, 20, 10, 0, 7); c.fill();
    const hairBack = () => {
      c.fillStyle = a.hair;
      if (a.style === 'long' || a.style === 'braids') { c.beginPath(); c.moveTo(24, 44); c.quadraticCurveTo(20, 80, 30, 96); c.lineTo(70, 96); c.quadraticCurveTo(80, 80, 76, 44); c.closePath(); c.fill(); }
      if (a.style === 'afro' || a.style === 'curly') { for (let i = 0; i < 14; i++) { const an = (i / 14) * Math.PI * 2; c.beginPath(); c.arc(50 + Math.cos(an) * 24, 40 + Math.sin(an) * 22, a.style === 'afro' ? 13 : 10, 0, 7); c.fill(); } }
      if (a.style === 'bun') { c.beginPath(); c.arc(50, 13, 10, 0, 7); c.fill(); c.fillStyle = a.hl; c.beginPath(); c.arc(47, 10, 3, 0, 7); c.fill(); c.fillStyle = a.hair; }
      if (a.style === 'pony') { c.beginPath(); c.moveTo(70, 30); c.quadraticCurveTo(92, 50, 80, 82); c.quadraticCurveTo(76, 60, 66, 40); c.fill(); }
      if (a.style === 'bob') { c.beginPath(); c.moveTo(24, 40); c.quadraticCurveTo(22, 66, 30, 68); c.lineTo(70, 68); c.quadraticCurveTo(78, 66, 76, 40); c.fill(); }
    };
    hairBack();
    // buste, col et épaules
    g = c.createLinearGradient(0, 70, 0, 100); g.addColorStop(0, a.top); g.addColorStop(1, '#3a1a10'); c.fillStyle = g;
    c.beginPath(); c.moveTo(14, 100); c.quadraticCurveTo(18, 76, 38, 72); c.lineTo(62, 72); c.quadraticCurveTo(82, 76, 86, 100); c.fill();
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.moveTo(40, 72); c.quadraticCurveTo(50, 84, 60, 72); c.fill();
    // cou
    g = c.createLinearGradient(42, 0, 58, 0); g.addColorStop(0, a.sh); g.addColorStop(0.5, a.skin); g.addColorStop(1, a.sh); c.fillStyle = g; c.fillRect(43, 58, 14, 16);
    c.fillStyle = 'rgba(60,30,20,.25)'; c.beginPath(); c.ellipse(50, 62, 8, 3, 0, 0, 7); c.fill();
    // oreilles
    c.fillStyle = a.sh; c.beginPath(); c.ellipse(28.5, 46, 3.5, 6, 0, 0, 7); c.ellipse(71.5, 46, 3.5, 6, 0, 0, 7); c.fill();
    // visage
    g = c.createRadialGradient(45, 38, 4, 50, 46, 24); g.addColorStop(0, a.skin); g.addColorStop(0.75, a.skin); g.addColorStop(1, a.sh); c.fillStyle = g;
    c.beginPath(); c.moveTo(29, 40); c.quadraticCurveTo(29, 20, 50, 20); c.quadraticCurveTo(71, 20, 71, 40); c.quadraticCurveTo(71, 56, 58, 63); c.quadraticCurveTo(50, 67, 42, 63); c.quadraticCurveTo(29, 56, 29, 40); c.fill();
    // joues
    c.fillStyle = 'rgba(220,90,70,.18)'; c.beginPath(); c.ellipse(38, 51, 5, 3, 0, 0, 7); c.ellipse(62, 51, 5, 3, 0, 0, 7); c.fill();
    // yeux
    for (const x of [40.5, 59.5]) {
      c.fillStyle = '#fff8ee'; c.beginPath(); c.ellipse(x, 44, 4.6, 2.9, 0, 0, 7); c.fill();
      g = c.createRadialGradient(x, 44, 0.3, x, 44, 2.6); g.addColorStop(0, '#000'); g.addColorStop(0.35, a.eye); g.addColorStop(1, '#1a0e06'); c.fillStyle = g; c.beginPath(); c.arc(x, 44, 2.5, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 0.9, 43.1, 0.8, 0, 7); c.fill();
      c.strokeStyle = '#2a1408'; c.lineWidth = 0.9; c.beginPath(); c.ellipse(x, 44, 4.6, 2.9, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      c.strokeStyle = a.hair; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 4.5, 38.5); c.quadraticCurveTo(x, 36.2, x + 4.5, 38.3); c.stroke();
    }
    // nez et bouche
    c.strokeStyle = a.sh; c.lineWidth = 1.2; c.beginPath(); c.moveTo(51, 45); c.quadraticCurveTo(53, 51, 49.5, 52.5); c.stroke();
    c.fillStyle = '#b2483a'; c.beginPath(); c.moveTo(44.5, 57); c.quadraticCurveTo(50, 54.8, 55.5, 57); c.quadraticCurveTo(50, 61.5, 44.5, 57); c.fill();
    c.fillStyle = 'rgba(255,220,200,.45)'; c.beginPath(); c.ellipse(50, 58.6, 2.6, 0.8, 0, 0, 7); c.fill();
    // cheveux de devant
    c.fillStyle = a.hair; c.beginPath();
    if (a.style === 'short') { c.moveTo(28, 40); c.quadraticCurveTo(26, 16, 50, 15); c.quadraticCurveTo(74, 16, 72, 40); c.quadraticCurveTo(66, 26, 52, 26); c.quadraticCurveTo(36, 25, 28, 40); }
    else if (a.style === 'afro' || a.style === 'curly') { c.moveTo(28, 38); c.quadraticCurveTo(30, 16, 50, 16); c.quadraticCurveTo(70, 16, 72, 38); c.quadraticCurveTo(62, 27, 50, 28); c.quadraticCurveTo(38, 27, 28, 38); }
    else if (a.style === 'bob') { c.moveTo(26, 52); c.quadraticCurveTo(22, 16, 50, 16); c.quadraticCurveTo(78, 16, 74, 52); c.quadraticCurveTo(72, 30, 62, 30); c.lineTo(36, 33); c.quadraticCurveTo(29, 36, 26, 52); }
    else { c.moveTo(26, 50); c.quadraticCurveTo(22, 15, 50, 15); c.quadraticCurveTo(78, 15, 74, 50); c.quadraticCurveTo(70, 28, 56, 26); c.quadraticCurveTo(46, 32, 36, 30); c.quadraticCurveTo(28, 34, 26, 50); }
    c.fill();
    c.strokeStyle = a.hl; c.globalAlpha = 0.55; c.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(38 + i * 6, 19); c.quadraticCurveTo(36 + i * 6, 23, 34 + i * 7, 28); c.stroke(); }
    c.globalAlpha = 1;
    if (a.style === 'braids') { c.fillStyle = a.hair; for (const x of [26, 74]) for (let y = 52; y < 92; y += 7) { c.beginPath(); c.ellipse(x, y, 3.6, 4, 0, 0, 7); c.fill(); c.fillStyle = a.hl; c.fillRect(x - 2, y - 0.5, 4, 1); c.fillStyle = a.hair; } }
    c.restore();
    c.strokeStyle = 'rgba(255,200,107,.8)'; c.lineWidth = Math.max(1.5, 2 * s); c.beginPath(); c.arc(W / 2, H / 2, W / 2 - c.lineWidth / 2, 0, 7); c.stroke();
  }
  function avatarCanvas(id, px) { const cv = document.createElement('canvas'); cv.width = cv.height = Math.round(px * Math.min(2, devicePixelRatio || 1)); cv.style.width = cv.style.height = px + 'px'; cv.className = 'cpAv'; drawAvatar(cv, id); return cv; }

  /* ---------- interface ---------- */
  function el(tg, c, txt) { const e = document.createElement(tg); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  function btn(txt, fn, c) { const b = el('button', 'pgBtn' + (c ? ' ' + c : ''), txt); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); if (!busy) fn(); }); return b; }
  function row(label, value, extra) { const r = el('div', 'pgRow'); const tx = el('div', 'pgTxt'); tx.appendChild(el('b', '', label)); if (value != null) tx.appendChild(el('small', '', value)); r.appendChild(tx); if (extra) r.appendChild(extra); return r; }
  function input(type, name, ph, ac) { const i = el('input', 'cpIn'); i.type = type; i.name = name; i.placeholder = ph; i.autocomplete = ac; i.maxLength = type === 'password' ? 128 : 20; i.spellcheck = false; i.setAttribute('aria-label', ph); return i; }
  function say(text, kind) { msg = text ? { text, kind: kind || 'ok' } : null; render(); }
  async function run(fn) { busy = true; render(); try { await fn(); } catch (e) { msg = { text: errText(e), kind: 'err' }; } busy = false; render(); }

  function build() {
    root = el('div', 'overlay'); root.id = 'compte';
    card = el('div', 'card pgCard cpCard'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
    root.appendChild(card); document.body.appendChild(root);
    root.addEventListener('click', (e) => { if (e.target === root) C.close(); });
    ['keydown', 'keyup'].forEach((ev) => card.addEventListener(ev, (e) => { if (e.code !== 'Escape') e.stopPropagation(); }));
  }
  function header() {
    const h = el('div', 'pgHead');
    h.appendChild(el('div', 'kicker', t('kicker'))); h.appendChild(el('h2', '', t('title')));
    const x = el('button', 'pgX', '×'); x.type = 'button'; x.setAttribute('aria-label', t('close')); x.addEventListener('click', () => C.close()); h.appendChild(x);
    card.appendChild(h);
    const top = el('div', 'cpTop');
    const lb = btn(t('lang'), () => { lang = lang === 'fr' ? 'en' : 'fr'; ls.set(K_LANG, lang); if (acc) api('PUT', '/profile', { lang }).catch(() => {}); render(); }, 'cpLang');
    top.appendChild(lb); card.appendChild(top);
  }
  function tabs(list, cur, set) {
    const w = el('div', 'cpTabs'); w.setAttribute('role', 'tablist');
    for (const [id, label] of list) { const b = btn(label, () => { set(id); msg = null; render(); }, 'cpTab' + (id === cur ? ' on' : '')); b.dataset.tab = id; b.setAttribute('role', 'tab'); w.appendChild(b); }
    card.appendChild(w);
  }
  function note() { if (msg) { const m = el('div', 'cpMsg ' + msg.kind, msg.text); m.setAttribute('role', 'status'); card.appendChild(m); } }

  function renderAuth() {
    tabs([['login', t('login')], ['register', t('register')]], authTab, (v) => { authTab = v; });
    const f = el('form', 'cpForm'); f.noValidate = true;
    const ps = input('text', 'pseudo', t('pseudo'), 'username'), pw = input('password', 'password', t('password'), authTab === 'login' ? 'current-password' : 'new-password');
    f.appendChild(ps); f.appendChild(pw);
    let ck = null;
    if (authTab === 'register') {
      const lab = el('label', 'cpCheck'); ck = el('input'); ck.type = 'checkbox'; ck.name = 'consent'; lab.appendChild(ck); lab.appendChild(el('span', '', t('consent'))); f.appendChild(lab);
      const d = el('details', 'cpPriv'); d.appendChild(el('summary', '', t('privacy'))); const p = el('p', 'pgP', '…'); d.appendChild(p); f.appendChild(d);
      d.addEventListener('toggle', () => { if (d.open && p.textContent === '…') api('GET', '/privacy').then((j) => { p.textContent = j[lang]; }).catch((e) => { p.textContent = errText(e); }); });
    }
    const sub = el('button', 'pgBtn pri wide', authTab === 'login' ? t('go') : t('create')); sub.type = 'submit'; sub.disabled = busy; f.appendChild(sub);
    f.addEventListener('submit', (e) => {
      e.preventDefault(); if (busy) return;
      const body = { pseudo: ps.value, password: pw.value, device: device(), lang };
      if (authTab === 'register') body.consent = !!(ck && ck.checked);
      run(async () => { const j = await api('POST', authTab === 'login' ? '/login' : '/register', body); remember(j); msg = null; tab = 'prof'; await refreshRemote(); });
    });
    card.appendChild(f); note();
    card.appendChild(el('p', 'pgP cpHint', t('hint')));
  }

  async function refreshRemote() { const j = await api('GET', '/me'); remember(j); remote = j.profile.save; }

  function renderAccount() {
    const p = acc.profile || {};
    const who = el('div', 'cpWho'); who.appendChild(avatarCanvas(pickAv || p.avatar, 52));
    const wt = el('div', 'pgTxt'); wt.appendChild(el('b', 'cpName', p.pseudo || '')); wt.appendChild(el('small', '', p.createdAt ? t('member', { d: fmtDate(p.createdAt) }) : '')); who.appendChild(wt);
    card.appendChild(who);
    tabs([['prof', t('t_prof')], ['save', t('t_save')], ['stats', t('t_stats')], ['rec', t('t_rec')], ['lb', t('t_lb')], ['data', t('t_data')]], tab, (v) => { tab = v; if (v === 'lb') loadBoard(lbBoard); });
    note();
    const body = el('div', 'cpBody'); card.appendChild(body);
    const sec = (s) => body.appendChild(el('div', 'pgSec', s));
    if (tab === 'prof') {
      const ps = input('text', 'pseudo', t('pseudo'), 'username'); ps.value = p.pseudo || ''; body.appendChild(ps);
      sec(t('avatar'));
      const g = el('div', 'cpAvs');
      AV.forEach((_, i) => { const id = 'a' + i, b = el('button', 'cpAvB' + ((pickAv || p.avatar) === id ? ' on' : '')); b.type = 'button'; b.dataset.av = id; b.setAttribute('aria-label', t('avatar') + ' ' + (i + 1)); b.appendChild(avatarCanvas(id, 46)); b.addEventListener('click', () => { pickAv = id; render(); }); g.appendChild(b); });
      body.appendChild(g);
      sec(t('outfit'));
      const look = heroLook(), ow = el('div', 'cpLook');
      for (const it of look) { const c = el('span', 'cpSw'); const dot = el('i'); dot.style.background = '#' + (it.col >>> 0).toString(16).padStart(6, '0'); c.appendChild(dot); c.appendChild(el('span', '', it.name)); ow.appendChild(c); }
      body.appendChild(ow);
      body.appendChild(btn(t('saveProf'), () => run(async () => {
        const o = {}; for (const it of look) o[it.slot] = it.id;
        const j = await api('PUT', '/profile', { pseudo: ps.value, avatar: pickAv || p.avatar, outfit: o }); remember(j); pickAv = null; msg = { text: t('saved'), kind: 'ok' };
      }), 'pri wide'));
    } else if (tab === 'save') {
      const s = stats(); body.appendChild(row(t('local', { c: s.credits, m: s.missions, p: s.completion }), device()));
      body.appendChild(row(remote ? t('online', { d: fmtDate(remote.updated_at || remote.updatedAt), dev: remote.device || '—' }) : t('none'), remote ? 'rev ' + remote.rev : null));
      if (ask === 'pull') {
        body.appendChild(el('p', 'pgP', t('pullAsk')));
        const r = el('div', 'cpRow2'); r.appendChild(btn(t('confirm'), () => run(pull), 'pri')); r.appendChild(btn(t('cancel'), () => { ask = null; render(); })); body.appendChild(r);
      } else {
        body.appendChild(btn(t('push'), () => run(async () => { await push(); msg = { text: t('pushed'), kind: 'ok' }; }), 'pri wide'));
        const pb = btn(t('pull'), () => { ask = 'pull'; render(); }, 'wide'); pb.disabled = !remote; body.appendChild(pb);
      }
      const auto = ls.get(K_AUTO) !== '0';
      body.appendChild(row(t('auto'), null, btn(auto ? t('on') : t('off'), () => { ls.set(K_AUTO, auto ? '0' : '1'); render(); })));
    } else if (tab === 'stats') {
      const s = stats(), c = LY.prog && LY.prog.completion ? LY.prog.completion() : { nDone: 0, nAll: 0 };
      const top = el('div', 'pgPct'); top.appendChild(el('b', '', s.completion + ' %')); top.appendChild(el('span', '', c.nDone + ' / ' + c.nAll)); body.appendChild(top);
      const bar = el('div', 'pgBar cpBar'); const fill = el('s'); fill.style.width = s.completion + '%'; bar.appendChild(fill); body.appendChild(bar);
      body.appendChild(row(t('level'), String(s.level)));
      body.appendChild(row(t('credits'), s.credits + ' ₡'));
      body.appendChild(row(t('missions'), String(s.missions)));
      body.appendChild(row(t('time'), fmtTime(s.playtime)));
    } else if (tab === 'rec') {
      const recs = localRecords();
      if (!recs.length) body.appendChild(el('p', 'pgP', t('noRec')));
      for (const r of recs) { const b = btn('🏆', () => { tab = 'lb'; loadBoard(r.board); }, 'cpMini'); b.setAttribute('aria-label', t('t_lb')); body.appendChild(row(r.label, fmtVal(r.board, r.value), b)); }
      const sb = btn(t('sendRec'), () => run(async () => { await api('POST', '/records', { records: recs.map((r) => ({ board: r.board, value: r.value })), stats: stats() }); msg = { text: t('recSent'), kind: 'ok' }; }), 'pri wide'); sb.disabled = !recs.length; body.appendChild(sb);
    } else if (tab === 'lb') {
      const boards = ['completion'].concat(localRecords().map((r) => r.board));
      for (const k of ['kart.solene', 'kart.port', 'kart.sel', 'arcade.grele', 'arcade.phare', 'arcade.lanternes']) if (!boards.includes(k)) boards.push(k);
      if (!boards.includes(lbBoard)) boards.push(lbBoard);
      const sel = el('select', 'cpIn cpSel'); sel.setAttribute('aria-label', t('t_lb'));
      for (const b of boards) { const o = el('option', '', boardLabel(b)); o.value = b; if (b === lbBoard) o.selected = true; sel.appendChild(o); }
      sel.addEventListener('change', () => loadBoard(sel.value)); body.appendChild(sel);
      const list = el('ol', 'cpLb');
      if (lbData && lbData.board === lbBoard) {
        if (!lbData.top.length) body.appendChild(el('p', 'pgP', t('empty')));
        for (const r of lbData.top) { const li = el('li', 'cpLbRow' + (acc && r.pseudo === p.pseudo ? ' me' : '')); li.appendChild(el('span', 'cpRank', String(r.rank))); li.appendChild(avatarCanvas(r.avatar, 30)); li.appendChild(el('span', 'cpLbName', r.pseudo)); li.appendChild(el('span', 'cpLbVal', fmtVal(lbBoard, r.value))); list.appendChild(li); }
        body.appendChild(list);
        if (lbData.me) body.appendChild(el('p', 'pgP cpMe', t('me', { r: lbData.me.rank }) + ' · ' + fmtVal(lbBoard, lbData.me.value)));
      }
    } else if (tab === 'data') {
      body.appendChild(el('p', 'pgP', p.consentAt ? t('consentOn', { d: fmtDate(p.consentAt), v: p.consentVersion }) : ''));
      body.appendChild(btn(t('export'), () => run(async () => {
        const j = await api('GET', '/export'), blob = new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' }), a = el('a');
        a.href = URL.createObjectURL(blob); a.download = 'ly10-compte.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }), 'wide'));
      body.appendChild(btn(t('logout'), () => run(async () => { try { await api('POST', '/logout'); } catch (e) { /* jeton déjà invalide */ } acc = null; ls.del(K_ACC); remote = null; }), 'wide'));
      sec(t('del'));
      body.appendChild(el('p', 'pgP', t('delAsk')));
      const pw = input('password', 'delpass', t('password'), 'current-password'); body.appendChild(pw);
      body.appendChild(btn(t('del'), () => run(async () => { await api('DELETE', '/account', { password: pw.value }); acc = null; ls.del(K_ACC); remote = null; msg = { text: t('deleted'), kind: 'ok' }; }), 'danger wide'));
    }
  }
  function render() {
    if (!root || !mode) return;
    const sc = card.querySelector('.cpBody'), keep = sc ? card.scrollTop : 0;
    card.textContent = ''; header();
    if (acc && acc.token) renderAccount(); else renderAuth();
    card.scrollTop = keep;
    card.querySelectorAll('button,input,select').forEach((b) => { if (busy) b.disabled = true; });
  }
  async function loadBoard(b) { lbBoard = b; lbData = null; render(); try { lbData = await api('GET', '/leaderboard?board=' + encodeURIComponent(b)); } catch (e) { msg = { text: errText(e), kind: 'err' }; } render(); }

  async function push(silent) {
    const data = bundle(), sig = JSON.stringify(data);
    if (silent && sig === lastPushed) return;
    const j = await api('PUT', '/save', { data, device: device(), stats: stats() });
    lastPushed = sig; remote = { device: j.device, rev: j.rev, updated_at: j.updatedAt };
  }
  async function pull() {
    const j = await api('GET', '/save'); if (!j.save) { ask = null; msg = { text: t('none'), kind: 'err' }; return; }
    const d = j.save.data, keys = [];
    try { for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i)); } catch (e) { /* idem */ }
    for (const k of keys) if (/^ly10\./.test(k) && !LOCAL_ONLY.includes(k) && !(k in d)) ls.del(k);
    for (const k in d) if (/^ly10\./.test(k) && !LOCAL_ONLY.includes(k)) ls.set(k, d[k]);
    C.pulling = true; ask = null;
    location.reload();
  }

  const C = (LY.compte = {
    T, AV, drawAvatar, pulling: false,
    init(c) { ctx = c || {}; build(); },
    setBase(u) { base = String(u).replace(/\/+$/, ''); ls.set(K_API, base); },
    get base() { return base; }, get account() { return acc; }, get lang() { return lang; },
    isOpen: () => !!mode,
    open() {
      if (!root) build();
      mode = 'on'; msg = null; ask = null; root.classList.add('on'); document.body.classList.add('progOpen');
      if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
      render();
      if (acc && acc.token) refreshRemote().then(render).catch((e) => { msg = { text: errText(e), kind: 'err' }; render(); });
    },
    close() { if (!mode) return; mode = null; pickAv = null; root.classList.remove('on'); if (!(LY.prog && LY.prog.isOpen && LY.prog.isOpen())) document.body.classList.remove('progOpen'); },
    playtime: () => playT,
    // appelé par la boucle principale seulement pendant le jeu (dt = 0 en pause) : temps de jeu + synchro auto
    tick(dt) {
      if (!(dt > 0) || C.pulling) return;
      playT += dt; tSave += dt;
      if (tSave > 10) { tSave = 0; ls.set(K_TIME, String(Math.round(playT))); }
      if (acc && acc.token && ls.get(K_AUTO) !== '0') { tSync += dt; if (tSync > 180) { tSync = 0; push(true).catch(() => {}); } }
    },
  });
})();
