// LY10 — manettes (étape 12 duodecies)
// • manettes physiques (API Gamepad, disposition « standard ») ;
// • téléphone-manette : la page manette.html, ouverte en scannant un QR code, se relie au jeu en WebRTC
//   (canal de données direct sur le réseau local, sans serveur ICE). La mise en relation (offre / réponse)
//   passe par le Worker Cloudflare du dépôt : /api/manette/<CODE>/<host|pad> (voir worker/manette.js) ;
// • bascule à chaud de la source d'entrée depuis la pause, vibrations (téléphone + manette).
// Les boutons sont traduits en touches clavier virtuelles (KeyboardEvent) : tout le jeu existant les comprend ;
// le stick gauche alimente le joystick partagé `joy` (joy.id = 'pad' | 'phone'), comme le joystick tactile.
(function () {
  const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const DEAD = 0.18;
  const VIB = { crash: [220], bump: [90], hit: [60], fail: [160], win: [50, 40, 50], ignite: [70], alarm: [40, 60, 40] };
  const SOURCES = [['auto', 'Auto'], ['pad', 'Manette'], ['phone', 'Téléphone'], ['clavier', 'Écran / clavier']];

  LY.makeManette = function (o) {
    const { joy, isTouch } = o;
    const M = {
      source: 'auto', vib: true, lastSrc: null, vibs: 0, lastVib: null, sent: [],
      pad: { connected: false, id: '', index: -1 },
      phone: { state: 'off', code: '', url: '', pc: null, dc: null, ctx: '' },
      signalBase: null, SOURCES,
    };
    try { const s = localStorage.getItem('ly10.manette'); if (s) { const j = JSON.parse(s); if (SOURCES.some(x => x[0] === j.source)) M.source = j.source; M.vib = j.vib !== false; } } catch (e) { /* stockage indisponible */ }
    const save = () => { try { localStorage.setItem('ly10.manette', JSON.stringify({ source: M.source, vib: M.vib })); } catch (e) { /* ignore */ } };
    const accept = (src) => M.source === 'auto' || M.source === src;

    /* ---------- touches virtuelles (diff d'un ensemble de codes tenus par source) ---------- */
    const heldBy = { pad: new Set(), phone: new Set() };
    function applyCodes(src, codes) {
      const prev = heldBy[src], next = new Set(accept(src) ? codes : []);
      for (const c of prev) if (!next.has(c)) dispatchEvent(new KeyboardEvent('keyup', { code: c }));
      for (const c of next) if (!prev.has(c)) dispatchEvent(new KeyboardEvent('keydown', { code: c }));
      heldBy[src] = next;
    }
    const sticks = { pad: { x: 0, y: 0 }, phone: { x: 0, y: 0 } };
    function applyStick() {
      if (typeof joy.id === 'number') return; // le pouce est sur le joystick tactile : il garde la main
      let best = null, bm = 0;
      for (const s of ['pad', 'phone']) {
        if (!accept(s)) continue;
        const m = Math.hypot(sticks[s].x, sticks[s].y);
        if (m > bm) { bm = m; best = s; }
      }
      if (best && bm > 0.02) { joy.id = best; joy.x = sticks[best].x; joy.y = sticks[best].y; }
      else if (typeof joy.id === 'string') { joy.id = null; joy.x = joy.y = 0; }
    }
    function release(src) { sticks[src].x = sticks[src].y = 0; applyCodes(src, []); applyStick(); }

    // dernière source utilisée (vol au joystick seul si c'est le téléphone, comme sur mobile)
    addEventListener('keydown', (e) => { if (e.isTrusted) M.lastSrc = 'clavier'; }, true);
    addEventListener('touchstart', (e) => { if (e.isTrusted) M.lastSrc = 'tactile'; }, { capture: true, passive: true });
    M.stickFly = () => M.lastSrc === 'phone' || (isTouch && M.lastSrc !== 'pad' && M.lastSrc !== 'clavier');

    /* ---------- contexte de jeu (choix des boutons) ---------- */
    function context() {
      const c = o.getCtx();
      return c.drive ? (c.boat ? 'eau' : c.fly ? 'vol' : 'route') : 'pied';
    }

    /* ---------- manettes physiques (API Gamepad) ---------- */
    const dz = (v) => Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD);
    const pressed = (b) => !!b && (typeof b === 'object' ? (b.pressed || b.value > 0.5) : b > 0.5);
    let startWas = false;
    function findPad() {
      const list = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const g of list || []) if (g && g.connected !== false) return g;
      return null;
    }
    // branchement à chaud : le toast part de la détection elle-même (événement ou sondage, la manette
    // déjà branchée avant le chargement n'émet souvent l'événement qu'au premier appui)
    const padToast = (on, id) => { if (o.toast) o.toast(on ? 'Manette connectée : ' + shortName(id) + (M.source === 'clavier' || M.source === 'phone' ? ' (active-la dans la pause)' : '.') : 'Manette déconnectée.', on ? 3 : 2.5); };
    function pollPad(dt) {
      const g = findPad();
      const was = M.pad.connected;
      M.pad.connected = !!g; M.pad.id = g ? g.id : ''; M.pad.index = g ? g.index : -1;
      if (!g) { if (was) { release('pad'); startWas = false; ui(); padToast(false); } return; }
      if (!was) { ui(); padToast(true, g.id); }
      const b = g.buttons || [], a = g.axes || [];
      const lx = dz(a[0] || 0), ly = dz(a[1] || 0), rx = dz(a[2] || 0), ry = dz(a[3] || 0);
      // Start : pause / reprise (même hors source active, pour pouvoir rebasculer depuis la pause)
      const st = pressed(b[9]);
      if (st && !startWas && o.isPlaying()) { M.lastSrc = 'pad'; dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); }
      startWas = st;
      const ctx = context(), codes = [];
      if (pressed(b[0])) codes.push('Space');                       // A : sauter / monter / frein à main
      if (pressed(b[1])) codes.push('ControlLeft');                 // B : descendre / plonger
      if (pressed(b[2])) codes.push('KeyE');                        // X : interagir / monter / descendre
      if (pressed(b[3])) codes.push('KeyR');                        // Y : radio
      if (pressed(b[4])) codes.push('KeyQ');                        // LB : arme suivante (LY10)
      if (pressed(b[5])) codes.push('ShiftLeft');                   // RB : courir / boost
      if (pressed(b[10])) codes.push('ShiftLeft');                  // L3 (clic stick gauche) : courir
      if (pressed(b[8])) codes.push('KeyM');                        // Select / Share : carte
      if (pressed(b[12])) codes.push('KeyH');                       // croix haut : klaxon
      if (pressed(b[13])) codes.push('KeyE');                       // croix bas : interagir
      if (ctx === 'pied') { if (pressed(b[7])) codes.push('KeyF'); } // RT : tirer (gantelet)
      else { if (pressed(b[7])) codes.push('KeyW'); if (pressed(b[6])) codes.push('KeyS'); } // RT gaz · LT frein
      const any = codes.length || lx || ly || rx || ry;
      if (any) M.lastSrc = 'pad';
      if (!accept('pad')) { if (heldBy.pad.size || sticks.pad.x || sticks.pad.y) release('pad'); return; }
      applyCodes('pad', codes);
      sticks.pad.x = lx; sticks.pad.y = ly; applyStick();
      if ((rx || ry) && o.isPlaying() && !o.isPaused()) o.turnCam(rx * 2.6 * dt, ry * 1.7 * dt);
    }
    function shortName(id) { return (id || 'manette').replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim().slice(0, 28) || 'manette'; }

    /* ---------- vibrations ---------- */
    M.rumble = function (pattern) {
      if (!M.vib) return;
      const p = [].concat(pattern), ms = p.reduce((s, v, i) => s + (i % 2 ? 0 : v), 0);
      let did = false;
      if (M.phone.state === 'on' && accept('phone')) { send({ t: 'vib', p }); did = true; }
      const g = M.pad.connected && accept('pad') ? findPad() : null;
      if (g && g.vibrationActuator && g.vibrationActuator.playEffect) {
        try { const r = g.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, ms / 220), weakMagnitude: 0.6 }); if (r && r.catch) r.catch(() => {}); did = true; } catch (e) { /* ignore */ }
      }
      if (did) { M.vibs++; M.lastVib = p; }
    };
    M.hookSfx = function () {
      const base = LY.sfx;
      LY.sfx = function (n) { const r = base.apply(this, arguments); if (VIB[n]) M.rumble(VIB[n]); return r; };
    };

    /* ---------- téléphone-manette : mise en relation + WebRTC ---------- */
    function base() {
      if (M.signalBase) return M.signalBase;
      const q = new URLSearchParams(location.search).get('signal');
      return q || new URL('/api/manette/', location.href).href;
    }
    async function sig(method, code, role, body, since) {
      const u = base() + code + '/' + role + (method === 'GET' ? '?since=' + since : '');
      const r = await fetch(u, method === 'GET' ? { cache: 'no-store' } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error('relais ' + r.status);
      return r.json();
    }
    function genCode() {
      const a = new Uint8Array(6); crypto.getRandomValues(a);
      return Array.from(a, (v) => CODE_ABC[v % CODE_ABC.length]).join('');
    }
    const iceDone = (pc, ms) => new Promise((res) => {
      if (pc.iceGatheringState === 'complete') return res();
      const t = setTimeout(res, ms);
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
    });
    let session = 0;
    function send(m) { const dc = M.phone.dc; if (dc && dc.readyState === 'open') { try { dc.send(JSON.stringify(m)); M.sent.push(m.t); if (M.sent.length > 40) M.sent.shift(); } catch (e) { /* ignore */ } } }
    function closePeer() {
      const ph = M.phone;
      if (ph.dc) { ph.dc.onclose = ph.dc.onmessage = ph.dc.onopen = null; try { ph.dc.close(); } catch (e) { /* ignore */ } }
      if (ph.pc) { try { ph.pc.close(); } catch (e) { /* ignore */ } }
      ph.dc = ph.pc = null;
    }
    M.pair = async function () {
      const my = ++session;
      closePeer(); release('phone');
      const ph = M.phone;
      ph.code = genCode(); ph.state = 'wait'; ph.ctx = '';
      ph.url = new URL('manette.html', location.href).href.split('#')[0] + '#' + ph.code;
      ui(); showQR();
      let cur = -1;
      try { cur = (await sig('GET', ph.code, 'host', null, -1)).next; }
      catch (e) { if (my === session) { ph.state = 'err'; ui(); } return; }
      while (my === session && ph.state !== 'on' && ph.state !== 'off') {
        try {
          const r = await sig('GET', ph.code, 'host', null, cur);
          cur = r.next;
          for (const m of r.msgs) {
            if (m.type === 'hello') await offer(my, m.id);
            else if (m.type === 'answer' && ph.pc && m.id === ph.offerId && ph.pc.signalingState === 'have-local-offer') {
              ph.state = 'link'; ui();
              await ph.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
            }
          }
          if (ph.state === 'err') { ph.state = 'wait'; ui(); }
        } catch (e) { if (my === session) { ph.state = 'err'; ui(); } }
        await new Promise((r) => setTimeout(r, 700));
      }
    };
    async function offer(my, id) {
      closePeer();
      const ph = M.phone;
      const pc = new RTCPeerConnection({ iceServers: [] }); // réseau local uniquement
      const dc = pc.createDataChannel('pad', { ordered: true });
      ph.pc = pc; ph.dc = dc; ph.offerId = id;
      dc.onopen = () => { if (my !== session) return; ph.state = 'on'; M.lastSrc = 'phone'; ui(); hideQR(true); pushCtx(true); if (o.toast) o.toast('Téléphone-manette connecté.' + (accept('phone') ? '' : ' Active-le dans la pause.'), 3); };
      dc.onmessage = (e) => onPhone(e.data);
      dc.onclose = () => {
        if (my !== session || ph.state === 'off') return;
        release('phone'); ph.state = 'wait'; ui();
        if (o.toast) o.toast('Téléphone-manette déconnecté — rescanne le code depuis la pause.', 3);
        M.pair.resume(my);
      };
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && dc.onclose) dc.onclose(); };
      await pc.setLocalDescription(await pc.createOffer());
      await iceDone(pc, 2500);
      if (my !== session) return;
      await sig('POST', ph.code, 'host', { type: 'offer', id, sdp: pc.localDescription.sdp });
    }
    // reprise après coupure : on réécoute les « hello » sur le même code (le téléphone n'a qu'à recharger)
    M.pair.resume = function (my) {
      const ph = M.phone; let cur = -1;
      (async () => {
        try { cur = (await sig('GET', ph.code, 'host', null, -1)).next; } catch (e) { return; }
        while (my === session && ph.state === 'wait') {
          try { const r = await sig('GET', ph.code, 'host', null, cur); cur = r.next; for (const m of r.msgs) if (m.type === 'hello') await offer(my, m.id); else if (m.type === 'answer' && ph.pc && m.id === ph.offerId && ph.pc.signalingState === 'have-local-offer') await ph.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); } catch (e) { /* réessaie */ }
          await new Promise((r) => setTimeout(r, 900));
        }
      })();
    };
    M.unpair = function () { session++; closePeer(); release('phone'); M.phone.state = 'off'; M.phone.code = ''; ui(); hideQR(); };
    const PHONE_CODES = new Set(['Space', 'KeyE', 'KeyR', 'KeyQ', 'KeyF', 'ShiftLeft', 'ControlLeft', 'KeyH', 'KeyW', 'KeyS']);
    function onPhone(data) {
      let m; try { m = JSON.parse(data); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'in') {
        const x = Math.max(-1, Math.min(1, +m.x || 0)), y = Math.max(-1, Math.min(1, +m.y || 0));
        const codes = Array.isArray(m.b) ? m.b.filter((c) => PHONE_CODES.has(c)) : [];
        if (codes.length || Math.hypot(x, y) > 0.02 || m.lx || m.ly) M.lastSrc = 'phone';
        if (!accept('phone')) { if (heldBy.phone.size || sticks.phone.x || sticks.phone.y) release('phone'); return; }
        applyCodes('phone', codes);
        sticks.phone.x = x; sticks.phone.y = y; applyStick();
        const lx = Math.max(-200, Math.min(200, +m.lx || 0)), ly = Math.max(-200, Math.min(200, +m.ly || 0));
        if ((lx || ly) && o.isPlaying() && !o.isPaused()) o.turnCam(lx * 0.006, ly * 0.005);
      } else if (m.t === 'pause') {
        M.lastSrc = 'phone';
        if (o.isPlaying() && accept('phone')) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
      } else if (m.t === 'take') { // « jouer avec ce téléphone » : bascule à chaud depuis la pause du téléphone
        M.setSource('phone');
      }
    }
    let ctxT = 0;
    function pushCtx(force) {
      if (M.phone.state !== 'on') return;
      const c = o.getCtx(), k = context() + '|' + (c.ly10 ? 1 : 0) + '|' + (o.isPaused() ? 1 : 0) + '|' + (accept('phone') ? 1 : 0);
      if (!force && k === M.phone.ctx) return;
      M.phone.ctx = k;
      send({ t: 'ctx', m: context(), ly10: !!c.ly10, paused: !!o.isPaused(), active: accept('phone') });
    }

    /* ---------- bascule à chaud ---------- */
    M.setSource = function (s) {
      if (!SOURCES.some((x) => x[0] === s)) return;
      M.source = s; save();
      for (const k of ['pad', 'phone']) if (!accept(k)) release(k);
      if (s === 'pad') M.lastSrc = 'pad'; else if (s === 'phone') M.lastSrc = 'phone'; else if (s === 'clavier') M.lastSrc = isTouch ? 'tactile' : 'clavier';
      ui(); pushCtx(true);
    };
    M.setVib = function (v) { M.vib = !!v; save(); ui(); if (v) M.rumble([60]); };

    /* ---------- interface (pause + fenêtre du QR code) ---------- */
    const $ = (id) => document.getElementById(id);
    function ui() {
      const ext = (M.source === 'pad' && M.pad.connected) || (M.source === 'phone' && M.phone.state === 'on');
      document.body.classList.toggle('extpad', ext);
      const box = $('padSrc'); if (!box) return;
      for (const b of box.querySelectorAll('button')) b.classList.toggle('on', b.dataset.src === M.source);
      const st = $('padState');
      if (st) {
        const p = M.pad.connected ? 'Manette : ' + shortName(M.pad.id) : 'Aucune manette branchée';
        const ph = { off: 'téléphone non relié', wait: 'téléphone : en attente du scan', link: 'téléphone : connexion…', on: 'téléphone relié', err: 'téléphone : relais injoignable' }[M.phone.state];
        st.textContent = p + ' · ' + ph;
      }
      const bp = $('btnPhone'); if (bp) bp.textContent = M.phone.state === 'on' ? 'Délier le téléphone' : 'Téléphone-manette (QR)';
      const bv = $('btnVib'); if (bv) { bv.textContent = 'Vibrations : ' + (M.vib ? 'oui' : 'non'); bv.classList.toggle('on', M.vib); }
      const ps = $('pairState');
      if (ps) ps.textContent = { off: '', wait: 'En attente du téléphone…', link: 'Connexion en cours…', on: 'Connecté !', err: 'Relais de mise en relation injoignable. Réessaie plus tard.' }[M.phone.state];
    }
    function buildUI() {
      const box = $('padSrc'); if (!box || box.childElementCount) return;
      for (const [k, l] of SOURCES) {
        const b = document.createElement('button'); b.type = 'button'; b.dataset.src = k; b.textContent = l;
        b.addEventListener('click', () => { LY.sfx && LY.sfx('ui'); M.setSource(k); });
        box.appendChild(b);
      }
      $('btnPhone').addEventListener('click', () => { LY.sfx && LY.sfx('ui'); if (M.phone.state === 'on') M.unpair(); else M.pair(); });
      $('btnVib').addEventListener('click', () => M.setVib(!M.vib));
      $('btnPairClose').addEventListener('click', () => hideQR());
      ui();
    }
    let qrLib = null;
    function loadQR() {
      if (window.qrcode) return Promise.resolve(window.qrcode);
      if (qrLib) return qrLib;
      qrLib = new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
        s.onload = () => (window.qrcode ? res(window.qrcode) : rej(new Error('qr')));
        s.onerror = () => { qrLib = null; rej(new Error('qr')); };
        document.head.appendChild(s);
      });
      return qrLib;
    }
    function showQR() {
      const pp = $('padPair'); if (!pp) return;
      pp.classList.add('on');
      $('pairCode').textContent = M.phone.code.slice(0, 3) + ' ' + M.phone.code.slice(3);
      $('pairUrl').textContent = M.phone.url;
      const cv = $('pairQR'), g = cv.getContext('2d');
      g.fillStyle = '#fff3dd'; g.fillRect(0, 0, cv.width, cv.height);
      loadQR().then((qrcode) => {
        const q = qrcode(0, 'M'); q.addData(M.phone.url); q.make();
        const n = q.getModuleCount(), quiet = 3, s = Math.floor(cv.width / (n + quiet * 2)), off = Math.floor((cv.width - s * n) / 2);
        g.fillStyle = '#fff3dd'; g.fillRect(0, 0, cv.width, cv.height);
        g.fillStyle = '#1a0f0a';
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(off + c * s, off + r * s, s, s);
        M.qrModules = n;
      }).catch(() => { g.fillStyle = '#1a0f0a'; g.font = '600 13px Jost,sans-serif'; g.textAlign = 'center'; g.fillText('QR indisponible :', cv.width / 2, cv.height / 2 - 8); g.fillText('saisis l’adresse', cv.width / 2, cv.height / 2 + 10); });
    }
    function hideQR(later) {
      const pp = $('padPair'); if (!pp) return;
      if (later) setTimeout(() => pp.classList.remove('on'), 900); else pp.classList.remove('on');
    }

    /* ---------- boucle ---------- */
    M.update = function (dt) {
      pollPad(dt);
      if (M.phone.state === 'on' && (ctxT -= dt) <= 0) { ctxT = 0.25; pushCtx(false); }
    };
    M.isOpen = () => { const pp = $('padPair'); return !!pp && pp.classList.contains('on'); };
    buildUI();
    return M;
  };
})();
