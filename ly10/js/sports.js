/* LY10 — Lot 9 : enceintes sportives des villes parodiques, montrées en chantier (gros œuvre à mi-parcours, environ 50 %).
   Parisse : stade de football (cuvette elliptique) · Niou-Yorke : stade de football américain (tribunes droites ; ancre prévue pour la future ville texane)
   Romia : court central de tennis · Londrèse : salle de basket couverte (tambour + arcs de toiture) · Tokiora : centre aquatique (bassin de 50 m + arcs)
   Rio-Soleia : stade d'athlétisme des « Jeux Mondiaux » (nom, emblème et vasque inventés) · Namuse : tribune d'arrivée d'une course cycliste en ville.
   Chaque chantier : palissade aux angles chanfreinés, panneau de projet (noms inventés), grues à tour animées, mâts d'éclairage (allumés la nuit),
   bungalows, stocks, toupie. Décor rigide Sculta (tools/sculta/sports/ → assets/props/sp_*.glb), placé hors du tissu urbain (au-delà du rayon de la ville).
   Accroches : LY.villes.attach (choix du terrain après le tracé des routes, R.flats), LY.villes.chunk (sol de chantier + collisions), R.update (chargement par proximité). */
(function () {
  const THREE_ = window.THREE, LY = window.LY = window.LY || {};
  const V = LY.villes; if (!V || !THREE_) return;
  const EN = () => { try { return localStorage.getItem('ly10.lang') === 'en'; } catch (e) { return false; } };
  const TX = (fr, en) => (EN() ? en : fr);
  const S = LY.sports = { sites: [], ready: false, t: 0, ncols: 0, ancres: [] };

  /* ---- programmes (noms inventés) ---- */
  const PROG = {
    parisse: { kind: 'foot', fr: 'Stade des Deux-Rives', en: 'Two Banks Stadium', sfr: 'stade de football · 52 000 places', sen: 'football stadium · 52,000 seats', col: '#1d4f7a' },
    niou: { kind: 'us', fr: 'Arène de la Baie Haute', en: 'High Bay Arena', sfr: 'stade de football américain · 68 000 places', sen: 'American football stadium · 68,000 seats', col: '#7a2a1d' },
    romia: { kind: 'tennis', fr: 'Court central des Pins-Ocres', en: 'Ochre Pines Centre Court', sfr: 'complexe de tennis · court central 11 000 places', sen: 'tennis complex · 11,000-seat centre court', col: '#9a5a1e' },
    londrese: { kind: 'basket', fr: 'Salle du Pont-Brumeux', en: 'Misty Bridge Hall', sfr: 'salle de basket couverte · 18 000 places', sen: 'indoor basketball arena · 18,000 seats', col: '#3a2a6a' },
    tokiora: { kind: 'piscine', fr: 'Centre aquatique des Lanternes', en: 'Lantern Aquatic Centre', sfr: 'piscine couverte · bassin de 50 m', sen: 'covered 50 m pool', col: '#0f6a6a' },
    rio: { kind: 'athle', fr: 'Stade de la Porteuse', en: 'Bearer Stadium', sfr: 'stade d\'athlétisme · Jeux Mondiaux', sen: 'athletics stadium · World Games', col: '#c25a12', jm: true },
    namuse: { kind: 'velo', fr: 'Arrivée de la Course des Deux-Rivières', en: 'Two Rivers Race finish', sfr: 'tribune d\'arrivée · course cycliste en ville', sen: 'finish grandstand · street cycling race', col: '#2a6a2a' },
  };
  S.prog = PROG;
  // ancre pour la future ville texane (lot ultérieur) : même programme que Niou-Yorke, placé dès que la ville existera
  S.ancres.push({ ville: 'texas', kind: 'us', fr: 'Arène des Grandes Plaines', en: 'Great Plains Arena' });

  /* ---- choix du terrain : après le tracé des routes (microtâche), à l'écart des routes et de la voie ferrée ---- */
  const attach0 = V.attach;
  V.attach = function (R, X) {
    attach0.call(this, R, X);
    if (!R.home) return;
    S.R = R; S.X = X;
    Promise.resolve().then(() => { choose(R, X); hookR(R); });
  };
  S.ajouter = function (c, kind, nom) { const R = S.R; if (!R || !c) return null; const P = Object.assign({}, PROG.niou, { kind }, nom || {}); return site(R, S.X, c, P); };

  function choose(R, X) {
    for (const c of R.cities) if (c.parody && PROG[c.parody] && !S.sites.some((s) => s.c === c)) site(R, X, c, PROG[c.parody]);
  }
  function site(R, X, c, P) {
    const pts = []; for (const e of R.edges || []) for (let i = 0; i < e.pts.length; i += 2) pts.push(e.pts[i]);
    let best = null;
    for (const dk of [1.15, 1.35, 1.6]) for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2 + c.id * 0.37, d = c.r * dk + 125, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
      if (R.cityAt(x, z, 1.45) || R.villageAt(x, z) || (R.inFlat && R.inFlat(x, z))) continue;
      let near = 1e9; for (const p of pts) { const q = Math.hypot(p[0] - x, p[1] - z); if (q < near) near = q; }
      if (near < 210) continue;
      if (c.rail && Math.abs(z - c.rail.zc) < 140) continue;
      if (S.sites.some((s) => Math.hypot(s.x - x, s.z - z) < 320)) continue;
      let lo = 1e9, hi = -1e9; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const h = X.hAt(x + u * 95, z + v * 95); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      if (lo < R.SEA_Y + 2.5) continue;
      const sc = (hi - lo) + Math.max(0, 420 - near) * 0.02;
      if (!best || sc < best.sc) best = { sc, a, x, z };
    }
    if (!best) return null;
    const y = X.hAt(best.x, best.z) + 0.05;
    R.flats.push({ x: best.x, z: best.z, rx: 112, rz: 112, y, bl: 70 });
    const s = { c, P, kind: P.kind, x: best.x, z: best.z, y, a: best.a, inst: {}, cols: [], ground: [], grp: null };
    layout(s); S.sites.push(s); S.ncols += s.cols.length;
    return s;
  }

  /* ---- repère du chantier : u s'éloigne de la ville, v à sa gauche ---- */
  function W(s, u, v) { const ca = Math.cos(s.a), sa = Math.sin(s.a); return { x: s.x + u * ca - v * sa, z: s.z + u * sa + v * ca }; }
  // modèle dont le +X local pointe vers l'angle monde b (x = cos b, z = sin b)
  function put(s, n, u, v, b, o) {
    const p = W(s, u, v), it = { x: p.x, y: s.y + ((o && o.dy) || 0), z: p.z, rot: -(s.a + b), s: (o && o.k) || 1 };
    (s.inst[n] || (s.inst[n] = [])).push(it); return it;
  }
  function col(s, u, v, hw, h, y0) { const p = W(s, u, v); s.cols.push({ x0: p.x - hw, x1: p.x + hw, z0: p.z - hw, z1: p.z + hw, y0: s.y + (y0 || 0), y1: s.y + h }); }
  // travée de tribune (rayon local b) : achevée, nue, ou seulement les poteaux
  function bay(s, u, v, b, st, k) {
    k = k || 1; const cb = Math.cos(b), sb = Math.sin(b);
    if (st === 2) { put(s, 'sp_travee', u, v, b, { k }); for (const r of [2.5, 7, 11.5, 16, 20]) col(s, u + cb * r * k, v + sb * r * k, 2.2 * k, (2.4 + 0.52 * r) * k); }
    else if (st === 1) { put(s, 'sp_travee_nue', u, v, b, { k }); for (const r of [1, 11, 21]) for (const q of [-3.6, 3.6]) col(s, u + (cb * r - sb * q) * k, v + (sb * r + cb * q) * k, 0.5 * k, (2 + 0.54 * r) * k); }
    else for (const r of [1, 11]) { put(s, 'sp_poteau', u + cb * r * k, v + sb * r * k, b, { k: 0.5 + 0.06 * r }); col(s, u + cb * r * k, v + sb * r * k, 0.5, 4 + 0.5 * r); }
  }
  // cuvette elliptique : demi-axes A (u) et B (v), avancement 0..1 (part des travées achevées / nues / poteaux)
  function bowl(s, A, B, k, done, raw) {
    const per = Math.PI * (3 * (A + B) - Math.sqrt((3 * A + B) * (A + 3 * B))), n = Math.max(12, Math.round(per / (8 * k)));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n * Math.PI * 2, u = A * Math.cos(t), v = B * Math.sin(t), b = Math.atan2(Math.sin(t) / B, Math.cos(t) / A), f = i / n;
      bay(s, u, v, b, f < done ? 2 : f < done + raw ? 1 : 0, k);
    }
  }
  function stands(s, u0, v0, len, b, done, raw, k) { // tribune droite de longueur len le long de v (perpendiculaire à b)
    const n = Math.round(len / (8 * (k || 1))), cb = Math.cos(b), sb = Math.sin(b);
    for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 8 * (k || 1), f = i / n; bay(s, u0 - sb * o, v0 + cb * o, b, f < done ? 2 : f < done + raw ? 1 : 0, k); }
  }

  function layout(s) {
    const L = 100, Wd = 82, ch = 16; // palissade : demi-longueur, demi-largeur, chanfrein des angles
    // palissade (porte côté ville, au milieu du côté u = -L)
    const edge = (u0, v0, u1, v1, gate) => {
      const len = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(len / 6)), b = Math.atan2(v1 - v0, u1 - u0);
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, u = u0 + (u1 - u0) * f, v = v0 + (v1 - v0) * f;
        if (gate && Math.abs(v) < 9) continue;
        put(s, 'sp_palissade', u, v, b, { k: len / n / 6 });
        const p = W(s, u, v), hw = Math.max(Math.abs(Math.cos(s.a + b)), Math.abs(Math.sin(s.a + b))) * 3;
        s.cols.push({ x0: p.x - Math.max(0.3, Math.abs(Math.cos(s.a + b)) * 3), x1: p.x + Math.max(0.3, Math.abs(Math.cos(s.a + b)) * 3), z0: p.z - Math.max(0.3, Math.abs(Math.sin(s.a + b)) * 3), z1: p.z + Math.max(0.3, Math.abs(Math.sin(s.a + b)) * 3), y0: s.y, y1: s.y + 2.6 }); void hw;
      }
    };
    const C8 = [[-L + ch, -Wd], [L - ch, -Wd], [L, -Wd + ch], [L, Wd - ch], [L - ch, Wd], [-L + ch, Wd], [-L, Wd - ch], [-L, -Wd + ch]];
    for (let i = 0; i < 8; i++) { const p = C8[i], q = C8[(i + 1) % 8]; edge(p[0], p[1], q[0], q[1], i === 6); }
    s.gate = W(s, -L - 6, 0); s.gateIn = W(s, -L + 14, 0);
    s.ground.push(C8);
    // panneau de projet, face à la ville, à droite de la porte
    const pn = put(s, 'sp_panneau', -L - 4, -18, -Math.PI / 2 + Math.PI / 2); pn.rot = Math.atan2(-Math.cos(s.a), -Math.sin(s.a)); s.panneau = { x: pn.x, z: pn.z, rot: pn.rot };
    const pc = W(s, -L - 4, -18); col(s, -L - 4, -18, 0.6, 6.2); void pc;
    // base vie : bungalows, stocks, toupie, mâts
    put(s, 'sp_baraque', -L + 12, -Wd + 10, 0); put(s, 'sp_baraque', -L + 12, -Wd + 22, 0); col(s, -L + 12, -Wd + 10, 3.2, 5.4); col(s, -L + 12, -Wd + 22, 3.2, 5.4);
    put(s, 'sp_tas', -L + 14, Wd - 14, 0.3); put(s, 'sp_tas', L - 16, -Wd + 14, -0.5); col(s, -L + 14, Wd - 14, 3.5, 2.6); col(s, L - 16, -Wd + 14, 3.5, 2.6);
    put(s, 'sp_toupie', -L + 30, 12, 0.2); col(s, -L + 30, 12, 3.6, 4.2);
    s.halos = [];
    for (const [u, v] of [[-L + 6, -Wd + 6], [L - 6, -Wd + 6], [L - 6, Wd - 6], [-L + 6, Wd - 6]]) { put(s, 'sp_mat', u, v, Math.atan2(-v, -u) + Math.PI / 2); col(s, u, v, 0.8, 14); s.halos.push(W(s, u * 0.8, v * 0.75)); }
    s.cranes = [];
    const crane = (u, v, b) => { const it = put(s, 'sp_grue', u, v, b); it.anim = true; s.cranes.push({ it, b0: s.a + b, w: 0.05 + 0.03 * ((u * 7 + v * 3) % 3 / 3) }); col(s, u, v, 3.1, 44); };
    const K = s.kind;
    if (K === 'foot') { bowl(s, 60, 42, 1, 0.45, 0.25); crane(0, -40, 0.6); crane(-8, 44, -2.4); }
    else if (K === 'us') {
      stands(s, 0, -40, 120, -Math.PI / 2, 0.75, 0.25); stands(s, 0, 40, 120, Math.PI / 2, 0.15, 0.4);
      stands(s, -64, 0, 48, Math.PI, 0, 0.5); stands(s, 64, 0, 48, 0, 0.3, 0.4);
      crane(-30, 2, 0.4); crane(36, -4, 3.0);
    }
    else if (K === 'tennis') {
      bowl(s, 26, 22, 0.7, 0.5, 0.3); crane(-12, 0, 0.9);
      for (const [u, v] of [[60, -40], [60, 40], [-60, 44]]) s.ground.push({ court: true, u, v });
    }
    else if (K === 'basket') {
      bowl(s, 36, 30, 0.8, 0.35, 0.4);
      for (let i = 0; i < 3; i++) { put(s, 'sp_portique', -16 + i * 14, 0, Math.PI / 2, { k: 1.42 }); col(s, -16 + i * 14, -35.5, 1.8, 8.5); col(s, -16 + i * 14, 35.5, 1.8, 8.5); }
      for (let i = 0; i < 4; i++) { put(s, 'sp_echaf', 30 + i * 0.01, -24 + i * 9, Math.PI / 2 + 0.25); }
      crane(48, 30, 2.6);
    }
    else if (K === 'piscine') {
      put(s, 'sp_bassin', 0, 0, 0); put(s, 'sp_bassin', 0, 0, 0, { dy: 0.001, k: 0 }); s.inst.sp_bassin.pop();
      for (let i = 0; i < 4; i++) { put(s, 'sp_portique', -36 + i * 12, 0, Math.PI / 2, { k: 1.1 }); col(s, -36 + i * 12, -27.5, 1.4, 6.6); col(s, -36 + i * 12, 27.5, 1.4, 6.6); }
      for (let i = 0; i < 6; i++) put(s, 'sp_poteau', 14 + i * 10, -27.5, 0), put(s, 'sp_poteau', 14 + i * 10, 27.5, 0), col(s, 14 + i * 10, -27.5, 0.5, 8), col(s, 14 + i * 10, 27.5, 0.5, 8);
      for (let i = 0; i < 4; i++) put(s, 'sp_poteau', 36 + (i % 2) * 3, -6 + (i >> 1) * 3, 0, { k: 0.9 + i * 0.12 }); // fût du plongeoir (tours à mi-hauteur)
      put(s, 'sp_echaf', 37.5, 6, 0); stands(s, 0, -40, 48, -Math.PI / 2, 0.5, 0.3, 0.6);
      crane(-4, 40, -1.2);
      s.cols.push(...poolCols(s));
    }
    else if (K === 'athle') {
      bowl(s, 72, 46, 0.9, 0.2, 0.25);
      for (let i = 0; i < 6; i++) { put(s, 'sp_echaf', -84, -15 + i * 6, Math.PI / 2); }
      // socle de la vasque des Jeux Mondiaux : quatre fûts en couronne, cerclés d'échafaudage (à mi-hauteur)
      for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; put(s, 'sp_poteau', 82 + Math.cos(t) * 4, Math.sin(t) * 4, t, { k: 1.6 }); }
      for (let i = 0; i < 4; i++) put(s, 'sp_echaf', 82 + (i % 2 ? 0 : (i ? 5.5 : -5.5)), i % 2 ? (i === 1 ? 5.5 : -5.5) : 0, i % 2 ? 0 : Math.PI / 2);
      col(s, 82, 0, 6, 14);
      crane(0, -30, 0.2); crane(10, 32, 2.8);
    }
    else if (K === 'velo') {
      for (let i = 0; i < 8; i++) put(s, 'sp_echaf', -30 + i * 6.05, -18, 0), put(s, 'sp_echaf', -30 + i * 6.05, -19.3, 0, { dy: 6.1, k: 0.9 });
      col(s, -9, -18.6, 24, 6.4);
      for (let i = 0; i < 40; i++) { const st = i < 26; put(s, 'sp_barriere', -60 + (i % 20) * 6, st ? (i < 20 ? -8 : 8) : 30 + (i % 4) * 0.5, 0, { dy: st ? 0 : (i % 4) * 0.25 }); }
      for (const v of [-11, 11]) { put(s, 'sp_poteau', 4, v, 0, { k: 0.9 }); col(s, 4, v, 0.5, 7.5); }
      put(s, 'sp_mat', 4, -14, Math.PI / 2); put(s, 'sp_mat', 4, 14, -Math.PI / 2);
      crane(-40, 40, -0.6);
    }
  }
  function poolCols(s) { // bajoyers du bassin (le fond reste accessible : le chantier n'est pas en eau)
    const out = [], ca = Math.cos(s.a), sa = Math.sin(s.a);
    const seg = (u0, v0, u1, v1) => { const n = Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 4); for (let i = 0; i <= n; i++) { const f = i / n, u = u0 + (u1 - u0) * f, v = v0 + (v1 - v0) * f, x = s.x + u * ca - v * sa, z = s.z + u * sa + v * ca; out.push({ x0: x - 0.6, x1: x + 0.6, z0: z - 0.6, z1: z + 0.6, y0: s.y - 2.9, y1: s.y }); } };
    seg(-25.2, -12.7, 25.2, -12.7); seg(-25.2, 12.7, 25.2, 12.7); seg(-25.2, -12.7, -25.2, 12.7); seg(25.2, -12.7, 25.2, 12.7);
    return out;
  }

  /* ---- sol de chantier et collisions, par chunk ---- */
  const DIRT = new THREE_.Color(0x6f5c48), GRAVEL = new THREE_.Color(0x7d7468), CLAY = new THREE_.Color(0x9a5636), PIT = new THREE_.Color(0x5e4c3b);
  const chunk0 = V.chunk;
  V.chunk = function (R, cx0, cz0, CH, lod, B, FB, cols) {
    chunk0.call(this, R, cx0, cz0, CH, lod, B, FB, cols);
    if (!R.home) return;
    for (const s of S.sites) {
      if (s.x + 130 < cx0 || s.x - 130 > cx0 + CH || s.z + 130 < cz0 || s.z - 130 > cz0 + CH) continue;
      const inC = (x, z) => x >= cx0 && x < cx0 + CH && z >= cz0 && z < cz0 + CH;
      for (const c of s.cols) if (inC((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2)) cols.list.push({ x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1, z0: c.z0, z1: c.z1, on: true, tag: 'region' });
      if (!inC(s.x, s.z)) continue;
      const y = s.y + 0.1, P8 = s.ground[0].map((p) => { const w = W(s, p[0] * 1.02, p[1] * 1.02); return [w.x, y, w.z]; });
      B.quad(P8[2], P8[1], P8[0], P8[7], DIRT); B.quad(P8[6], P8[3], P8[2], P8[7], DIRT); B.quad(P8[5], P8[4], P8[3], P8[6], DIRT);
      const r = (u0, v0, u1, v1, dy, colr) => { const a = W(s, u0, v0), b = W(s, u1, v0), c = W(s, u1, v1), d = W(s, u0, v1); B.quad([a.x, y + dy, a.z], [d.x, y + dy, d.z], [c.x, y + dy, c.z], [b.x, y + dy, b.z], colr); };
      r(-112, -9, -100, 9, 0.02, GRAVEL); // entrée
      if (s.kind === 'foot' || s.kind === 'us' || s.kind === 'athle') r(-44, -26, 44, 26, 0.03, PIT); // aire centrale décapée
      if (s.kind === 'athle') r(-60, -36, 60, 36, 0.02, GRAVEL);
      for (const g of s.ground) if (g.court) r(g.u - 9, g.v - 17, g.u + 9, g.v + 17, 0.04, CLAY);
      if (s.kind === 'tennis') r(-9, -15, 9, 15, 0.04, CLAY);
    }
  };

  /* ---- modèles Sculta : chargés à l'approche d'un chantier ---- */
  const MODELS = ['sp_travee', 'sp_travee_nue', 'sp_poteau', 'sp_grue', 'sp_echaf', 'sp_palissade', 'sp_baraque', 'sp_mat', 'sp_portique', 'sp_bassin', 'sp_toupie', 'sp_tas', 'sp_panneau', 'sp_barriere'];
  const FAR = { sp_grue: 1600, sp_travee: 900, sp_travee_nue: 900, sp_portique: 900, sp_bassin: 700, sp_mat: 700, sp_poteau: 500 };
  let loading = null;
  function loadModels() {
    const G = LY.Glb; if (loading || !G || !G.loadOne) return loading;
    const tel = LY.gfx && LY.gfx.lod < 2, dir = G.propsDir || 'assets/props/';
    loading = Promise.all(MODELS.map((n) => Promise.all([G.loadOne('s:' + n, dir + n + (tel ? '_l' : '') + '.glb'), G.loadOne('s:' + n + '_l', dir + n + '_l.glb')])
      .catch((e) => console.warn('LY10 : modèle ' + n + ' indisponible.', e && e.message)))).then(() => { S.ready = true; });
    return loading;
  }
  function buildGroup(s, scene) {
    const G = LY.Glb, g = new THREE_.Group(); g.name = 'sports:' + s.c.name; g.visible = false;
    for (const n in s.inst) {
      if (!G.models['s:' + n]) continue;
      const fixe = s.inst[n].filter((it) => !it.anim), mob = s.inst[n].filter((it) => it.anim);
      if (fixe.length) g.add(G.place('s:' + n, fixe, { cell: 64, far: FAR[n] || 300, lo: 's:' + n + '_l' }));
      if (mob.length) { const q = G.place('s:' + n, mob, { far: Infinity }), ims = []; q.traverse((o) => { if (o.isInstancedMesh) { ims.push(o); o.frustumCulled = false; } }); g.add(q); s.ims = ims; }
    }
    g.add(sign(s)); g.add(halos(s)); scene.add(g); s.grp = g; return g;
  }

  /* ---- nuit : nappes de lumière des projecteurs au sol (additif, intensité suivant la nuit) ---- */
  let haloTex = null;
  function halos(s) {
    if (!haloTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,236,196,1)'); gr.addColorStop(0.45, 'rgba(255,220,170,0.45)'); gr.addColorStop(1, 'rgba(255,210,160,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); haloTex = new THREE_.CanvasTexture(c); }
    const m = new THREE_.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE_.AdditiveBlending, opacity: 0, fog: true });
    const N = LY.Glb && LY.Glb.hLum && LY.Glb.hLum.uNuit, geo = new THREE_.PlaneGeometry(64, 64); geo.rotateX(-Math.PI / 2);
    const g = new THREE_.Group(); g.name = 'sports:halos';
    for (const p of s.halos) { const h = new THREE_.Mesh(geo, m); h.position.set(p.x, s.y + 0.35, p.z); h.renderOrder = 2; g.add(h); }
    s.haloMat = m; s.haloN = N; return g;
  }

  /* ---- panneau de projet : affiche peinte (canvas), emblème inventé ---- */
  function sign(s) {
    const P = s.P, cv = document.createElement('canvas'); cv.width = 1024; cv.height = 576;
    const x = cv.getContext('2d'), R8 = (X0, Y0, w, h, r) => { x.beginPath(); x.moveTo(X0 + r, Y0); x.arcTo(X0 + w, Y0, X0 + w, Y0 + h, r); x.arcTo(X0 + w, Y0 + h, X0, Y0 + h, r); x.arcTo(X0, Y0 + h, X0, Y0, r); x.arcTo(X0, Y0, X0 + w, Y0, r); x.closePath(); };
    x.fillStyle = '#f1efe8'; x.fillRect(0, 0, 1024, 576);
    x.fillStyle = P.col; R8(0, 0, 1024, 150, 0); x.fill();
    x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.fillText(TX('VILLE DE ', 'CITY OF ') + s.c.name.toUpperCase() + TX(' — CHANTIER EN COURS', ' — WORK IN PROGRESS'), 40, 56);
    x.font = 'bold 54px serif'; x.fillText(TX(P.fr, P.en), 40, 124);
    x.fillStyle = '#26282a'; x.font = '30px sans-serif'; x.fillText(TX(P.sfr, P.sen), 40, 205);
    x.font = '24px sans-serif';
    const L = [TX('Maître d\'ouvrage : Ville de ', 'Client: City of ') + s.c.name, TX('Gros œuvre : Groupement Bâtisseurs du Val', 'Structural works: Val Builders Group'), TX('Architectes : Atelier Courbe & Associés', 'Architects: Atelier Courbe & Partners'), TX('Livraison prévue : printemps 2029', 'Planned completion: spring 2029')];
    L.forEach((t, i) => x.fillText(t, 40, 255 + i * 38));
    x.fillText(TX('Avancement du gros œuvre', 'Structural works progress'), 40, 445);
    x.fillStyle = '#c9c6bc'; R8(40, 462, 560, 40, 20); x.fill(); x.fillStyle = P.col; R8(40, 462, 280, 40, 20); x.fill();
    x.fillStyle = '#26282a'; x.font = 'bold 30px sans-serif'; x.fillText('50 %', 616, 493);
    x.font = '20px sans-serif'; x.fillText(TX('Accès interdit au public · port du casque obligatoire', 'No public access · hard hats required'), 40, 546);
    // emblème : soleil levant à trois flammes (Jeux Mondiaux) ou lettre arrondie du programme
    const ex = 840, ey = 330; x.save(); x.translate(ex, ey);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 130, 0, Math.PI * 2); x.fill(); x.strokeStyle = P.col; x.lineWidth = 8; x.stroke();
    if (P.jm) {
      x.fillStyle = '#e8a21a'; x.beginPath(); x.arc(0, 40, 64, Math.PI, 0); x.fill();
      ['#c25a12', '#1b7a6a', '#2a4a8a'].forEach((cc, i) => { x.fillStyle = cc; x.beginPath(); const o = (i - 1) * 40; x.moveTo(o - 16, 30); x.bezierCurveTo(o - 30, -10, o + 10, -40, o + 2, -82 + Math.abs(i - 1) * 18); x.bezierCurveTo(o + 30, -40, o + 26, 0, o + 16, 30); x.closePath(); x.fill(); });
      x.fillStyle = '#26282a'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.fillText(TX('JEUX MONDIAUX', 'WORLD GAMES'), 0, 84); x.font = '20px sans-serif'; x.fillText('Rio-Soleia 2029', 0, 110);
    } else {
      x.fillStyle = P.col; x.font = 'bold 150px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(TX(P.fr, P.en).split(' ').pop()[0], 0, 6);
    }
    x.restore();
    const tex = new THREE_.CanvasTexture(cv); if (THREE_.sRGBEncoding !== undefined) tex.encoding = THREE_.sRGBEncoding; tex.anisotropy = 4;
    const m = new THREE_.Mesh(new THREE_.PlaneGeometry(7.8, 4.39), new THREE_.MeshLambertMaterial({ map: tex }));
    const p = s.panneau; m.position.set(p.x + Math.sin(p.rot) * 0.13, s.y + 3.85, p.z + Math.cos(p.rot) * 0.13); m.rotation.y = p.rot; m.name = 'sports:panneau';
    return m;
  }

  /* ---- mise à jour : proximité, grues qui pivotent lentement, info au panneau ---- */
  const aQ = new THREE_.Quaternion(), aV = new THREE_.Vector3(), aS = new THREE_.Vector3(1, 1, 1), aM = new THREE_.Matrix4(), aY = new THREE_.Vector3(0, 1, 0);
  function hookR(R) {
    const up0 = R.update; let linked = false;
    R.update = function (px, pz, dt, run) {
      up0.call(this, px, pz, dt, run);
      const D = LY.debug; if (!D || !D.scene) return;
      if (!linked && D.W) { linked = true; links(R, D.W); }
      S.t += dt || 0;
      for (const s of S.sites) {
        const d = Math.hypot(px - s.x, pz - s.z);
        if (R.on && d < 1700 && !s.grp) { if (!S.ready) loadModels(); else buildGroup(s, D.scene); }
        if (s.grp) s.grp.visible = !!(R.on && d < 1500);
        if (s.grp && s.haloMat) { const n = s.haloN ? s.haloN.value : 0; s.haloMat.opacity = 0.55 * n; s.haloMat.visible = n > 0.02; }
        if (s.grp && s.grp.visible && s.ims) for (let k = 0; k < s.cranes.length; k++) {
          const q = s.cranes[k], it = q.it, th = q.b0 + Math.sin(S.t * q.w + k * 2.1) * 1.1;
          aV.set(it.x, it.y, it.z); aQ.setFromAxisAngle(aY, -th); aM.compose(aV, aQ, aS);
          for (const im of s.ims) { im.setMatrixAt(k, aM); im.instanceMatrix.needsUpdate = true; }
        }
      }
    };
  }
  function toast(t) { const el = document.getElementById('toast'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(S.tt); S.tt = setTimeout(() => el.classList.remove('on'), 4200); }
  function links(R, W_) {
    const here = () => R.on && R.active;
    for (const s of S.sites) {
      const p = s.gate;
      W_.interactions.push({ x: p.x, z: p.z, y: s.y + 0.16, r: 3.2, when: here,
        get label() { return TX('Chantier : ', 'Building site: ') + TX(s.P.fr, s.P.en); },
        act: () => toast(TX(s.P.fr, s.P.en) + ' — ' + TX('gros œuvre achevé à 50 %, livraison au printemps 2029.', 'structural works 50 % done, completion in spring 2029.')) });
    }
  }

  /* ---- carte : un repère par chantier ---- */
  S.marks = () => (S.R && S.R.on ? S.sites.map((s) => ({ x: s.x, z: s.z, col: '#e8a21a', lbl: '⛏' })) : []);
  S.spot = (k) => { const s = S.sites.find((q) => q.c.parody === k); return s && { x: s.gate.x, z: s.gate.z, y: s.y, s }; };
  S.W = W;
})();
