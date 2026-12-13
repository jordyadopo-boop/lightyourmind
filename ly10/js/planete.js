/* LY10 — Planète : continents > pays > régions (100 km) > villes > quartiers > rues.
   Planète plate (équirectangulaire, 2400 × 1200 km, bouclée en longitude), générée à graine fixe.
   Chaque pays est une région indépendante (région.js : LY.makeCountry) créée à la demande ;
   un seul est actif à la fois. Les pays étrangers occupent un « emplacement » fixe du repère de jeu,
   à 300 km de Solène (précision ≈ 3 cm) : c'est l'étape avant l'origine flottante.
   Tous les noms sont inventés, un style de syllabes par continent (LY.nameKit.STY).
   LY.makeRegion(scene, W) → façade (Proxy) vers le pays courant : main.js ne change pas. */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  const PW = 2400, PH = 1200, PSEED = 7731;          // km
  const SLOT = { cx: 300000, cz: 0 };                // emplacement des pays étrangers (repère de jeu, en m)
  const K = LY.nameKit, rng = K.rng;
  const h2 = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c || 0) + PSEED, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const sm = (t) => t * t * (3 - 2 * t);
  function vn(x, y, s) { const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy); const a = h2(ix, iy, s), b = h2(ix + 1, iy, s), c = h2(ix, iy + 1, s), d = h2(ix + 1, iy + 1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
  const fbm = (x, y, s) => (vn(x, y, s) * 0.55 + vn(x * 2, y * 2, s + 5) * 0.3 + vn(x * 4, y * 4, s + 9) * 0.15);
  const wdx = (a, b) => { let d = a - b; if (d > PW / 2) d -= PW; else if (d < -PW / 2) d += PW; return d; };

  const used = new Set();
  function invent(r, styles) {
    for (let k = 0; k < 60; k++) {
      const S = K.STY[styles[Math.floor(r() * styles.length) % styles.length] % K.STY.length], n = K.pick(r, S.pre) + K.pick(r, S.suf), key = n.toLowerCase();
      if (used.has(key) || K.BAN.test(n) || n.length < 4) continue; used.add(key); return n;
    }
    const n = 'Ysmara' + used.size; used.add(n.toLowerCase()); return n;
  }

  /* ---- génération de la planète ---- */
  const NAME = 'Ylmara';
  const CPOOL = [[0, 1, 2], [3], [4], [5], [6, 7]];            // styles de syllabes par continent
  const conts = [];
  for (let i = 0; i < 5; i++) conts.push({ id: i, x: (i + 0.5) * (PW / 5) + (h2(i, 1, 1) - 0.5) * 120, y: PH / 2 + (h2(i, 2, 1) - 0.5) * 380, r: 270 + h2(i, 3, 1) * 70, sty: CPOOL[i] });
  const cname = ['Avéris'];
  conts.forEach((c, i) => { c.name = i === 0 ? cname[0] : invent(rng(PSEED + i * 11), c.sty); });
  function land(x, y) {
    if (y < 60 || y > PH - 60) return false;
    let best = 9; for (const c of conts) { const d = Math.hypot(wdx(x, c.x), (y - c.y) * 1.25) / c.r; if (d < best) best = d; }
    return (1 - best) + (fbm(x / 70, y / 70, 3) - 0.5) * 0.85 > 0.1;
  }
  const contOf = (x, y) => { let b = 0, bd = 1e9; for (const c of conts) { const d = Math.hypot(wdx(x, c.x), y - c.y); if (d < bd) { bd = d; b = c.id; } } return b; };
  const countries = [];
  { const G = 190;
    for (let j = 0; j * G < PH; j++) for (let i = 0; i * G < PW; i++) {
      const x = (i + 0.2 + h2(i, j, 21) * 0.6) * G, y = (j + 0.2 + h2(i, j, 22) * 0.6) * G;
      if (land(x, y)) countries.push({ x, y, cont: contOf(x, y) });
    }
    const hc = countries.reduce((b, c) => (c.cont === 0 && (!b || Math.hypot(wdx(c.x, conts[0].x), c.y - conts[0].y) < Math.hypot(wdx(b.x, conts[0].x), b.y - conts[0].y)) ? c : b), null);
    countries.sort((a, b) => (a === hc ? -1 : b === hc ? 1 : a.cont - b.cont || a.y - b.y));
    countries.forEach((c, i) => {
      c.id = i; c.home = i === 0; c.sty = conts[c.cont].sty;
      c.name = c.home ? 'Solénie' : invent(rng(PSEED + 500 + i * 29), c.sty);
      c.seed = c.home ? 20241013 : 1000003 + i * 7919;
      c.cx = c.home ? -160 : SLOT.cx; c.cz = c.home ? -20 : SLOT.cz;
    });
  }
  const countryAt = (x, y) => { if (!land(x, y)) return null; let b = null, bd = 1e9; for (const c of countries) { const d = Math.hypot(wdx(x, c.x), y - c.y); if (d < bd) { bd = d; b = c; } } return b; };

  /* ---- instances de pays ---- */
  let sceneRef = null, Wref = null, cur = null, curId = 0;
  const inst = new Map();
  function getR(id) {
    if (inst.has(id)) return inst.get(id);
    const c = countries[id], R = LY.makeCountry(sceneRef, Wref, { seed: c.seed, cx: c.cx, cz: c.cz, home: c.home, sty: c.home ? null : c.sty, name: c.name });
    R.init(); R.countryId = id; inst.set(id, R); return R;
  }
  function spotOf(id) {
    const R = getR(id);
    if (R.home) return { x: Wref.apt.doorX, z: Wref.apt.z1 + 0.5 };
    const c = R.cities[0], q = R.snap(c.x, c.z); return q ? { x: q.x, z: q.z } : { x: c.x, z: c.z };
  }
  function switchTo(id) {
    const R = getR(id); if (R === cur) return R;
    if (cur) cur.unload();
    cur = R; curId = id; return R;
  }

  LY.makeRegion = function (scene, W) {
    sceneRef = scene; Wref = W;
    cur = LY.makeCountry(scene, W, { seed: 20241013, cx: -160, cz: -20, home: true, name: 'Solène' }); cur.countryId = 0; inst.set(0, cur); curId = 0;
    return new Proxy({}, { get: (_, k) => cur[k], set: (_, k, v) => { cur[k] = v; return true }, has: (_, k) => k in cur });
  };

  /* ---- carte du monde ---- */
  let img = null;
  function raster() {
    const NX = 480, NY = 240, c = document.createElement('canvas'); c.width = NX; c.height = NY; const g = c.getContext('2d'), im = g.createImageData(NX, NY), own = new Int16Array(NX * NY).fill(-1);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = (i + 0.5) * PW / NX, y = (j + 0.5) * PH / NY, ct = countryAt(x, y); if (ct) own[j * NX + i] = ct.id; }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const o = own[j * NX + i], k = (j * NX + i) * 4; let r, gg, b;
      if (o < 0) { const t = fbm(i / 18, j / 18, 40); r = 62 + t * 22; gg = 44 + t * 16; b = 30 + t * 10; }
      else {
        const t = fbm(i / 9, j / 9, 50), hue = h2(o, 5, 5), base = [[156, 128, 78], [140, 126, 72], [168, 120, 80], [150, 138, 92], [178, 134, 88]][Math.floor(hue * 5)];
        r = base[0] * (0.82 + t * 0.3); gg = base[1] * (0.82 + t * 0.3); b = base[2] * (0.82 + t * 0.3);
        const e = own[j * NX + ((i + 1) % NX)] !== o || own[Math.min(NY - 1, j + 1) * NX + i] !== o || own[j * NX + ((i + NX - 1) % NX)] !== o || own[Math.max(0, j - 1) * NX + i] !== o;
        if (e) { r = 255; gg = 214; b = 150; }
      }
      im.data[k] = r; im.data[k + 1] = gg; im.data[k + 2] = b; im.data[k + 3] = 255;
    }
    g.putImageData(im, 0, 0); return c;
  }

  let root = null, cv, g, open = false, sc = 0.6, cx = 0, cy = 0, sel = null, dpr = 1, fl = null;
  const $ = (id) => document.getElementById(id);
  function build() {
    if (root) return;
    const css = document.createElement('style');
    css.textContent = '#planet{position:fixed;inset:0;z-index:70;background:#1a0c05;display:none;touch-action:none}#planet.on{display:block}#planet canvas{position:absolute;inset:0;width:100%;height:100%}'
      + '#plTop{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 8px) 12px 8px;background:linear-gradient(#1a0c05ee,#1a0c0500);color:#fff3dd;font:600 16px Jost,sans-serif;pointer-events:none}'
      + '#plTop b{flex:1;letter-spacing:.06em}#plTop button,#plCard button,#plFly button{pointer-events:auto;font:700 15px Jost,sans-serif;border-radius:22px;padding:11px 18px;background:#27120a;color:#ffc86b;border:1px solid #c94f2c}'
      + '#plCard{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);transform:translateX(-50%);display:none;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;padding:12px 16px;border-radius:18px;background:#27120aee;border:1px solid #c94f2c;color:#fff3dd;font:600 14px Jost,sans-serif;max-width:94vw}'
      + '#plCard.on{display:flex}#plCard button.go{background:#ff9a3c;color:#1a0c05;border-color:#ff9a3c}'
      + '#plFly{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#1a0c05f2;color:#fff3dd;font:600 18px Jost,sans-serif;text-align:center;padding:20px}#plFly.on{display:flex}'
      + '#planet #plCab{position:static;inset:auto;width:min(94vw,860px);height:min(46vh,340px);border-radius:18px;border:2px solid #5a3220;touch-action:none}#plMin{font:700 22px Jost,sans-serif;color:#ffc86b}'
      + '#plBar{width:min(70vw,420px);height:8px;border-radius:6px;background:#3b2414;overflow:hidden}#plBar i{display:block;height:100%;width:0;background:#ff9a3c}';
    document.head.appendChild(css);
    root = document.createElement('div'); root.id = 'planet';
    root.innerHTML = '<canvas></canvas><div id="plTop"><b>PLANÈTE ' + NAME.toUpperCase() + '</b><button id="plMe">Moi</button><button id="plX">✕</button></div>'
      + '<div id="plCard"><span id="plTxt"></span><button class="go" id="plGo">✈ Partir ici</button><button id="plNo">Fermer</button></div>'
      + '<div id="plFly"><canvas id="plCab" width="860" height="340"></canvas><div id="plFt"></div><div id="plMin"></div><div id="plBar"><i></i></div><button id="plSkip" style="min-height:44px"></button></div>';
    document.body.appendChild(root); cv = root.querySelector('canvas'); g = cv.getContext('2d');
    const pts = new Map(); let d0 = 0, s0 = 1, moved = 0, t0 = 0;
    const dist = () => { const a = [...pts.values()]; return a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0; };
    const toW = (sx, sy) => [cx + (sx * dpr - cv.width / 2) / (sc * dpr), cy + (sy * dpr - cv.height / 2) / (sc * dpr)];
    cv.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId); if (pts.size === 1) { moved = 0; t0 = performance.now(); } else { d0 = dist() || 1; s0 = sc; moved = 99; } });
    cv.addEventListener('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 2) { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); sc = Math.max(0.3, Math.min(8, s0 * dist() / d0)); return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy); cx -= dx / sc; cy -= dy / sc; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    cv.addEventListener('pointerup', (e) => { const had = pts.size === 1; pts.delete(e.pointerId);
      if (had && moved < 10 && performance.now() - t0 < 500) { const [x, y] = toW(e.clientX, e.clientY), ct = countryAt(((x % PW) + PW) % PW, y); sel = ct; card(); } });
    cv.addEventListener('pointercancel', (e) => pts.delete(e.pointerId));
    cv.addEventListener('wheel', (e) => { e.preventDefault(); sc = Math.max(0.3, Math.min(8, sc * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); }, { passive: false });
    $('plX').onclick = close; $('plNo').onclick = () => { sel = null; card(); };
    $('plMe').onclick = () => { const c = countries[curId]; cx = c.x; cy = c.y; sc = Math.max(sc, 1); };
    $('plGo').onclick = () => { if (sel && sel.id !== curId) fly(sel); };
    $('plSkip').onclick = () => { if (fl) fl.t = fl.dur; };
    addEventListener('keydown', (e) => { if (open && e.code === 'Escape') { close(); e.stopPropagation(); } }, true);
    addEventListener('resize', () => open && resize());
  }
  function card() {
    const el = $('plCard'); if (!sel) { el.classList.remove('on'); return; }
    const c = countries[curId], d = Math.round(Math.hypot(wdx(sel.x, c.x), sel.y - c.y));
    $('plTxt').textContent = sel.name + ' · ' + conts[sel.cont].name + (sel.id === curId ? ' · vous êtes ici' : ' · ' + d + ' km');
    $('plGo').style.display = sel.id === curId ? 'none' : ''; el.classList.add('on');
  }
  const EN = /^en/i.test(navigator.language || ''), TT = EN ? { skip: 'Skip flight', fl: 'Flight to ', min: ' min left', seat: 'Seat 14A' } : { skip: 'Passer le vol', fl: 'Vol vers ', min: ' min restantes', seat: 'Siège 14A' };
  // cabine vue depuis un siège passager : hublots, ciel qui défile, nuages, aile
  function drawCabin(t, p) {
    const cb = $('plCab'); if (!cb) return; const k = cb.getContext('2d'), W = cb.width, H = cb.height;
    k.fillStyle = '#3a2216'; k.fillRect(0, 0, W, H);
    const wy = H * 0.2, wh = H * 0.42, ww = W * 0.19;
    for (let i = 0; i < 3; i++) {
      const x = W * 0.07 + i * W * 0.31;
      k.save(); k.beginPath(); k.roundRect(x, wy, ww * 1.4, wh, 40); k.clip();
      const sky = k.createLinearGradient(0, wy, 0, wy + wh); const dusk = Math.sin(p * Math.PI);
      sky.addColorStop(0, dusk > 0.5 ? '#ff9a3c' : '#ffc86b'); sky.addColorStop(1, '#fff0c8'); k.fillStyle = sky; k.fillRect(x, wy, ww * 1.4, wh);
      k.fillStyle = '#fff8e8cc';
      for (let c = 0; c < 6; c++) { const cxp = ((c * 97 + i * 41 - t * (60 + c * 14)) % (ww * 2.4) + ww * 2.4) % (ww * 2.4) - ww * 0.5 + x, cyp = wy + wh * (0.2 + (c * 0.37 % 0.6)); k.beginPath(); k.ellipse(cxp, cyp, 38 + c * 6, 12 + c * 2, 0, 0, 7); k.ellipse(cxp + 22, cyp - 8, 26, 12, 0, 0, 7); k.fill(); }
      if (i === 1) { k.fillStyle = '#7a8a93'; k.beginPath(); k.moveTo(x, wy + wh * 0.8); k.lineTo(x + ww * 1.4, wy + wh * 0.62); k.lineTo(x + ww * 1.4, wy + wh); k.lineTo(x, wy + wh); k.fill(); }
      k.restore(); k.lineWidth = 7; k.strokeStyle = '#e8d2b0'; k.beginPath(); k.roundRect(x, wy, ww * 1.4, wh, 40); k.stroke();
    }
    k.fillStyle = '#c94f2c'; k.fillRect(0, H * 0.72, W, H * 0.28);
    k.fillStyle = '#7a2e18'; for (let i = 0; i < 4; i++) { k.beginPath(); k.roundRect(W * 0.08 + i * W * 0.24, H * 0.6, W * 0.17, H * 0.34, 18); k.fill(); }
    k.fillStyle = '#ffc86b'; k.font = '700 14px Jost,sans-serif'; k.fillText(TT.seat, 14, H - 12);
  }
  function fly(ct) {
    const c = countries[curId], d = Math.round(Math.hypot(wdx(ct.x, c.x), ct.y - c.y));
    fl = { id: ct.id, t: 0, dur: Math.max(3, Math.min(9, d / 220)) };
    $('plSkip').textContent = TT.skip; const totMin = Math.max(5, Math.round(d / 9));
    $('plFt').innerHTML = '✈ ' + TT.fl + ct.name + '<br><small>' + conts[ct.cont].name + ' · ' + d + ' km</small>'; $('plFly').classList.add('on'); $('plCard').classList.remove('on');
    let last = performance.now();
    const step = (now) => { if (!fl) return; fl.t += Math.min(0.1, (now - last) / 1000); last = now; const pr = Math.min(1, fl.t / fl.dur); root.querySelector('#plBar i').style.width = pr * 100 + '%'; $('plMin').textContent = Math.max(0, Math.ceil(totMin * (1 - pr))) + TT.min; drawCabin(fl.t, pr);
      if (fl.t >= fl.dur) { const id = fl.id; fl = null; $('plFly').classList.remove('on'); arrive(id); } else requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function arrive(id) {
    close(); const hk = LY.planet.hook;
    const pre = () => { switchTo(id); return spotOf(id); };
    if (hk) hk.go(pre, countries[id].name); else pre();
  }
  function draw() {
    if (!open) return; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1a0c05'; g.fillRect(0, 0, cv.width, cv.height);
    if (!img) img = raster();
    const k = sc * dpr, X = (x) => cv.width / 2 + (x - cx) * k, Y = (y) => cv.height / 2 + (y - cy) * k, fs = (n) => Math.round(n * dpr);
    g.imageSmoothingEnabled = true;
    const n0 = Math.floor((cx - cv.width / 2 / k) / PW), n1 = Math.ceil((cx + cv.width / 2 / k) / PW);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const lab = (t, x, y, size, col) => { g.font = '700 ' + fs(size) + 'px Jost, sans-serif'; g.lineWidth = fs(3.5); g.strokeStyle = 'rgba(26,12,5,.9)'; g.fillStyle = col; g.strokeText(t, x, y); g.fillText(t, x, y); };
    for (let n = n0; n <= n1; n++) {
      g.drawImage(img, X(n * PW), Y(0), PW * k, PH * k);
      if (sc < 1.1) for (const c of conts) lab(c.name.toUpperCase(), X(c.x + n * PW), Y(c.y - c.r * 0.55), 17, '#ffd9a0');
      if (sc > 0.45) for (const c of countries) lab(c.name, X(c.x + n * PW), Y(c.y), c.id === curId ? 14 : 12, c.id === curId ? '#ffc86b' : '#fff3dd');
      if (sel) { g.strokeStyle = '#ff9a3c'; g.lineWidth = fs(3); g.beginPath(); g.arc(X(sel.x + n * PW), Y(sel.y), fs(16), 0, 6.283); g.stroke(); }
      const me = countries[curId]; g.fillStyle = '#fff3dd'; g.strokeStyle = '#c94f2c'; g.lineWidth = fs(2.5); g.beginPath(); g.arc(X(me.x + n * PW), Y(me.y - 22 / sc), fs(7), 0, 6.283); g.fill(); g.stroke();
    }
  }
  const resize = () => { dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
  const loop = () => { if (!open) return; draw(); requestAnimationFrame(loop); };
  function show() { build(); if (open) return; open = true; root.classList.add('on'); const c = countries[curId]; cx = c.x; cy = c.y; sc = Math.max(0.6, innerWidth / PW * 1.3); sel = null; card(); resize(); loop(); }
  function close() { if (!open) return; open = false; fl = null; $('plFly').classList.remove('on'); root.classList.remove('on'); }

  LY.planet = {
    name: NAME, continents: conts, countries, land, countryAt, SLOT,
    current: () => countries[curId], region: () => cur, getR, switchTo, spotOf, open: show, close,
    isOpen: () => open, hook: null,
    travel: (id) => { const R = switchTo(id); return { R, spot: spotOf(id) }; },
  };
})();
