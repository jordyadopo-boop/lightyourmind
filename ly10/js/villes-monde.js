/* LY10 — Lot 7b : six grandes villes parodiques de la région de Solène (noms reconnaissables mais inventés).
   Parisse (pierre de taille, toits mansardés, tour en treillis), Niou-Yorke (tours à gradins, couronnes art déco, statue au flambeau),
   Romia (palais ocre, coupoles, amphithéâtre en ruine), Londrèse (maisons de brique mitoyennes, tour de l'horloge),
   Tokiora (tours et maisonnettes, enseignes lumineuses, petits temples, pagode), Rio-Soleia (maisons colorées en terrasses, « Porteuse de soleil » sur sa colline),
   Namuse (maisons mosanes de brique et pierre bleue, deux rivières, citadelle sur son éperon et téléphérique animé, bateau-promenade).
   Accroches minimes : enveloppe de R.update (pays d’origine), LY.villes.attach / reserved / chunk. Bâti fusionné dans la géométrie des chunks (fenêtres éclairées la nuit),
   décor rigide Sculta (tools/sculta/villes/ → assets/props/v_*.glb) en instances par ville. Liaisons avion / train / ferry entre les six villes. */
(function () {
  const THREE_ = window.THREE, LY = window.LY = window.LY || {};
  const V = LY.villes; if (!V) return;
  const EN = () => { try { return localStorage.getItem('ly10.lang') === 'en'; } catch (e) { return false; } };
  const TX = (fr, en) => (EN() ? en : fr);
  const PITCH = 56, hw = (n) => (n % 4 === 0 ? 10 : 7);
  const hsh = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const C = (c) => new THREE_.Color(c);
  const M4 = new THREE_.Matrix4(), geoC = {};
  const cylG = (rt, rb, h, seg) => { const k = rt + ',' + rb + ',' + h + ',' + seg; return geoC[k] || (geoC[k] = new THREE_.CylinderGeometry(rt, rb, h, seg)); };
  const domG = (r) => geoC['d' + r] || (geoC['d' + r] = new THREE_.SphereGeometry(r, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2));

  /* ---- profils : nom, monument, style de bâti ---- */
  const PRO = {
    parisse: { name: 'Parisse', mon: 'v_treillis', s: 1, coast: false, core: 4 },
    niou: { name: 'Niou-Yorke', mon: 'v_flambeau', s: 1, coast: true, core: 4 },
    romia: { name: 'Romia', mon: 'v_amphi', s: 1, coast: false, core: 4 },
    londrese: { name: 'Londrèse', mon: 'v_horloge', s: 1, coast: false, core: 4 },
    tokiora: { name: 'Tokiora', mon: 'v_pagode', s: 1, coast: true, core: 4 },
    rio: { name: 'Rio-Soleia', mon: 'v_colline', s: 0.95, coast: true, core: 4 },
    namuse: { name: 'Namuse', mon: 'v_citadelle', s: 1, coast: false, core: 4 },
  };
  const ORDER = ['niou', 'rio', 'tokiora', 'romia', 'londrese', 'namuse'];
  const VM = LY.villesMonde = { cities: [], R: null };

  /* ---- choix des six villes (avant V.attach : gares, ports et aéroport prennent les nouveaux noms) ---- */
  const attach0 = V.attach;
  V.attach = function (R, X) {
    if (R.home && !R.cities.some((c) => c.parody)) {
      const L = R.cities.filter((c) => !c.cap && c.r > 0).sort((a, b) => b.size - a.size || a.id - b.id);
      const pick = (k) => { let i = L.findIndex((c) => !!c.coast === PRO[k].coast); if (i < 0) i = 0; const c = L.splice(i, 1)[0]; if (c) { c.parody = k; c.name = PRO[k].name; } };
      if (L.length) { const c = L.shift(); c.parody = 'parisse'; c.name = PRO.parisse.name; }
      for (const k of ORDER) if (L.length) pick(k);
    }
    attach0.call(this, R, X);
    if (R.home) {
      VM.R = R; VM.X = X; VM.cities = R.cities.filter((c) => c.parody); for (const c of VM.cities) { c.land = 2; c.vm = null; }
      Promise.resolve().then(() => hookR(R)); // R.update est défini plus loin dans LY.makeCountry
      // port de Rio-Soleia : sur la côte au sud (aucune ville de la région n'est en bord de mer) ; ferry vers le Grand Quai de Solène
      const c = VM.cities.find((q) => q.parody === 'rio');
      if (c && !R.ports.some((p) => p.c === c)) for (let z = c.z + c.r; z < c.z + 20000; z += 8) if (X.hAt(c.x, z) < 0.35) {
        const P = { x: c.x, z, y: 0.9, c, name: c.name, berth: { x: c.x - 35, z: z + 40 }, door: { x: c.x, z: z - 60 }, vm: true };
        R.flats.push({ x: c.x, z: z - 70, rx: 130, rz: 78, y: 0.9, bl: 26 }); R.ports.push(P); VM.port = P; break;
      }
    }
  };

  /* ---- blocs réservés : cœur de ville (bâti propre) et bloc du monument (à l'ouest de la place) ---- */
  const reserved0 = V.reserved;
  V.reserved = function (c, i, j) {
    const r = reserved0(c, i, j); if (r || !c.parody) return r;
    if (i === -1 && j === 0) return 'vm-mon';
    const k = PRO[c.parody].core; return Math.abs(i) <= k && Math.abs(j) <= k ? 'vm' : null;
  };
  /* teintes de la périphérie : rappel de la palette de la ville */
  const TINT = { parisse: [1.08, 1.04, 0.95], niou: [0.98, 0.92, 0.86], romia: [1.08, 0.9, 0.72], londrese: [0.94, 0.78, 0.7], tokiora: [1.0, 0.97, 0.92], rio: [1.1, 0.92, 0.8], namuse: [1.02, 0.84, 0.74] };
  const tint0 = V.tint;
  V.tint = (c, kind) => { if (!c.parody) return tint0(c, kind); const t = TINT[c.parody]; return new THREE_.Color(t[0], t[1], t[2]); };

  /* ---- plan d'une ville : pour chaque bloc, formes fusionnées (spécs) + instances Sculta ---- */
  function plan(c) {
    if (c.vm) return c.vm;
    if (c.osm && VM.osmPlan) return (c.vm = VM.osmPlan(c)); // plan réel (villes-osm.js)
    const X = VM.X, P = PITCH, k = PRO[c.parody].core, y = c.base + 0.12, blocks = new Map(), inst = {};
    const add = (m, it) => (inst[m] || (inst[m] = [])).push(it);
    for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) {
      const res = V.reserved(c, i, j); if (res !== 'vm' && res !== 'vm-mon') continue;
      const bl = X.cityBlock(c, i, j); if (!bl) continue;
      const L = bl.x0 + hw(i), Rr = bl.x1 - hw(i + 1), T = bl.z0 + hw(j), Bt = bl.z1 - hw(j + 1);
      const S = []; const B = { L, Rr, T, Bt, y, i, j, d: Math.hypot(i, j), r: (n) => hsh(i * 7 + n, j * 13 - n, c.id * 3 + n) };
      if (res === 'vm-mon') monument(c, B, S, add); else STY[c.parody](c, B, S, add);
      blocks.set(i + ',' + j, { S, mx: (bl.x0 + bl.x1) / 2, mz: (bl.z0 + bl.z1) / 2 });
    }
    return (c.vm = { blocks, inst, grp: null });
  }
  // spécs : f = façade éclairée la nuit, s = collision
  const box = (S, x0, y0, z0, x1, y1, z1, col, f, s, top, only) => S.push({ t: 'b', x0, y0, z0, x1, y1, z1, col, f, s, top, only });
  const cyl = (S, x, y0, z, rt, rb, h, col, seg, s) => S.push({ t: 'c', x, y0, z, rt, rb, h, col, seg: seg || 12, s });
  const gab = (S, x0, z0, x1, z1, y, h, col) => S.push({ t: 'g', x0, z0, x1, z1, y, h, col });
  const dom = (S, x, y, z, r, col) => S.push({ t: 'd', x, y, z, r, col });
  const pk = (a, r) => a[Math.floor(r * a.length) % a.length];

  /* Parisse : îlots haussmanniens à cour, angles arrondis en rotonde, balcons filants, toits mansardés (Sculta) */
  function parisse(c, B, S, add) {
    const { L, Rr, T, Bt, y } = B, D = 12, H = 18 + 3 * Math.floor(B.r(1) * 2), col = pk(['#e9dcc0', '#e3d0b0', '#ece2cc', '#ddcaa8'], B.r(2)), zinc = 0x6c6560, fer = 0x2e2520;
    box(S, L + 4, y, T, Rr - 4, y + H, T + D, col, 1, 1, zinc); box(S, L + 4, y, Bt - D, Rr - 4, y + H, Bt, col, 1, 1, zinc);
    box(S, L, y, T + 4, L + D, y + H, Bt - 4, col, 1, 1, zinc); box(S, Rr - D, y, T + 4, Rr, y + H, Bt - 4, col, 1, 1, zinc);
    for (const [x, z] of [[L + 4, T + 4], [Rr - 4, T + 4], [L + 4, Bt - 4], [Rr - 4, Bt - 4]]) { cyl(S, x, y, z, 4, 4, H, col, 16, 1); dom(S, x, y + H, z, 4, zinc); cyl(S, x, y + H + 3.6, z, 0.2, 0.45, 1.6, 0x8a7a68, 6); }
    for (const h of [6.2, 15.2]) { // balcons filants en fer forgé
      box(S, L + 4, y + h, T - 0.5, Rr - 4, y + h + 0.9, T - 0.4, fer); box(S, L + 4, y + h, Bt + 0.4, Rr - 4, y + h + 0.9, Bt + 0.5, fer);
      box(S, L - 0.5, y + h, T + 4, L - 0.4, y + h + 0.9, Bt - 4, fer); box(S, Rr + 0.4, y + h, T + 4, Rr + 0.5, y + h + 0.9, Bt - 4, fer);
      box(S, L + 4, y + h - 0.15, T - 0.5, Rr - 4, y + h, T, 0xcbb894); box(S, L + 4, y + h - 0.15, Bt, Rr - 4, y + h, Bt + 0.5, 0xcbb894);
      box(S, L - 0.5, y + h - 0.15, T + 4, L, y + h, Bt - 4, 0xcbb894); box(S, Rr, y + h - 0.15, T + 4, Rr + 0.5, y + h, Bt - 4, 0xcbb894);
    }
    box(S, L + 4, y, T - 0.05, Rr - 4, y + 4.2, T, 0x7a5236); box(S, L + 4, y, Bt, Rr - 4, y + 4.2, Bt + 0.05, 0x7a5236); // devantures (rez-de-chaussée)
    const n = Math.floor((Rr - L - 10) / 10), x0 = (L + Rr) / 2 - n * 5, m = Math.floor((Bt - T - 10) / 10), z0 = (T + Bt) / 2 - m * 5;
    for (let q = 0; q < n; q++) { add('v_mansarde', { x: x0 + 5 + q * 10, y: y + H, z: Bt - 0.25, rot: 0 }); add('v_mansarde', { x: x0 + 5 + q * 10, y: y + H, z: T + 0.25, rot: Math.PI }); }
    for (let q = 0; q < m; q++) { add('v_mansarde', { x: L + 0.25, y: y + H, z: z0 + 5 + q * 10, rot: -Math.PI / 2 }); add('v_mansarde', { x: Rr - 0.25, y: y + H, z: z0 + 5 + q * 10, rot: Math.PI / 2 }); }
  }

  /* Niou-Yorke : tours à gradins, couronnes art déco (Sculta), châteaux d'eau ronds */
  function niou(c, B, S, add) {
    const { L, Rr, T, Bt, y } = B, cols = ['#c9b498', '#b89a7a', '#d8c6a4', '#a8846a', '#9c7a62', '#cfa888'];
    const two = B.r(3) < 0.45, parts = two ? [[L, (L + Rr) / 2 - 1.5], [(L + Rr) / 2 + 1.5, Rr]] : [[L, Rr]];
    parts.forEach(([a, b], q) => {
      const H = Math.round((two ? 40 : 60) + (two ? 50 : 110) * Math.max(0.15, 1 - B.d / 6) * (0.45 + 0.55 * B.r(4 + q))), col = pk(cols, B.r(6 + q)), w = b - a, cz = (T + Bt) / 2, dz = (Bt - T) / 2;
      const t1 = Math.round(H * 0.45), t2 = Math.round(H * 0.78), i1 = Math.min(4, w * 0.12), i2 = Math.min(8, w * 0.24);
      box(S, a, y, T, b, y + t1, Bt, col, 1, 1, 0x6a5a4c);
      box(S, a + i1, y + t1, T + i1, b - i1, y + t2, Bt - i1, col, 1, 1, 0x6a5a4c);
      box(S, a + i2, y + t2, cz - dz + i2, b - i2, y + H, cz + dz - i2, col, 1, 1, 0x6a5a4c);
      box(S, a - 0.3, y + t1, T - 0.3, b + 0.3, y + t1 + 0.6, Bt + 0.3, 0xe0d0b0); box(S, a + i1 - 0.3, y + t2, T + i1 - 0.3, b - i1 + 0.3, y + t2 + 0.6, Bt - i1 + 0.3, 0xe0d0b0);
      box(S, a, y, T - 0.6, b, y + 4.5, T, 0x6a4a34); box(S, a, y, Bt, b, y + 4.5, Bt + 0.6, 0x6a4a34); // marquises
      const tw = Math.min(b - a - 2 * i2, Bt - T - 2 * i2);
      if (H > 85 && tw >= 11) add('v_couronne', { x: (a + b) / 2, y: y + H, z: cz, rot: 0, s: Math.min(1.5, tw / 14) });
      else { cyl(S, (a + b) / 2 + tw * 0.2, y + H, cz, 2.2, 2.2, 3.2, 0x7a5a3e, 12); cyl(S, (a + b) / 2 + tw * 0.2, y + H + 3.2, cz, 0.1, 2.5, 1.6, 0x5a4232, 12); } // château d'eau
    });
  }

  /* Romia : palais ocre à cour et toits de tuiles, églises à coupole (Sculta), cyprès */
  function romia(c, B, S, add) {
    const { L, Rr, T, Bt, y } = B, D = 11, H = 14 + 3 * Math.floor(B.r(1) * 2), col = pk(['#d89a5a', '#e0b070', '#c87a48', '#e8c088', '#d08858', '#e4a868'], B.r(2)), tuile = pk([0xa8502e, 0xb8643a, 0x9a4a2c], B.r(3));
    const sx = [[L, T, Rr, T + D], [L, Bt - D, Rr, Bt], [L, T + D, L + D, Bt - D], [Rr - D, T + D, Rr, Bt - D]];
    for (const [a, b, e, f] of sx) { box(S, a, y, b, e, y + H, f, col, 1, 1); gab(S, a, b, e, f, y + H, 3, tuile); }
    for (const [a, b, e, f] of [[L, T, Rr, T], [L, Bt, Rr, Bt]]) box(S, a, y + H - 0.6, b - 0.6, e, y + H, f + 0.6, 0xe8d0a8); // corniches
    const cx = (L + Rr) / 2, cz = (T + Bt) / 2;
    if (B.r(4) < 0.4) { // église à coupole dans la cour
      box(S, cx - 7, y, cz - 7, cx + 7, y + 13, cz + 7, '#e6c896', 1, 1, 0x9a6a44); add('v_dome', { x: cx, y: y + 13, z: cz, rot: 0, s: 1.05 });
    } else { for (const [dx, dz] of [[-4, -4], [4, 4]]) S.push({ t: 't', x: cx + dx, z: cz + dz, s: 0.8 }); cyl(S, cx, y, cz, 1.6, 1.8, 0.7, 0xd0b088, 14, 1); }
    for (const [x, z] of [[L + 0.6, T - 0.6], [Rr - 0.6, T - 0.6], [L + 0.6, Bt + 0.6], [Rr - 0.6, Bt + 0.6]]) cyl(S, x, y, z, 0.35, 0.45, 4.2, 0xe8d0a8, 10, 1); // colonnes d'angle
  }

  /* Londrèse : rangées de maisons de brique mitoyennes, bow-windows, toits d'ardoise, souches de cheminée à pots ronds, square au centre */
  function londrese(c, B, S, add) {
    const { L, Rr, T, Bt, y } = B, bricks = ['#9a5a40', '#8a4a36', '#a86a4a', '#7e4632', '#b07856'], slate = 0x5e544c, D = 10;
    const row = (z0, z1, front) => {
      const n = Math.max(3, Math.floor((Rr - L) / 6.5)), w = (Rr - L) / n;
      for (let q = 0; q < n; q++) {
        const a = L + q * w, b = a + w, H = 10 + Math.floor(B.r(10 + q) * 2) * 1.5 + (z0 === T ? 0 : 0.5), col = pk(bricks, B.r(20 + q + (z0 === T ? 0 : 9)));
        box(S, a, y, z0, b, y + H, z1, col, 1, 1); gab(S, a, z0, b, z1, y + H, 3.2, slate);
        const fz = front < 0 ? z0 : z1, bz = fz + front * 0.9; // bow-window
        box(S, a + w * 0.2, y + 0.6, Math.min(fz, bz), a + w * 0.65, y + 7, Math.max(fz, bz), 0xe8dcc6, 1, 0);
        box(S, a + w * 0.72, y, Math.min(fz, fz + front * 0.08), a + w * 0.92, y + 2.6, Math.max(fz, fz + front * 0.08), pk([0x2a1c16, 0x6a1a14, 0x1e3a2a], B.r(30 + q)));
        if (q % 2 === 0) { const sx = b, sz = (z0 + z1) / 2; box(S, sx - 0.6, y + H, sz - 1.2, sx + 0.6, y + H + 4.2, sz + 1.2, col); for (const o of [-0.6, 0, 0.6]) cyl(S, sx, y + H + 4.2, sz + o, 0.16, 0.2, 0.7, 0xb06040, 8); }
      }
    };
    row(T, T + D, -1); row(Bt - D, Bt, 1);
    box(S, L, y, T + D, L + 1, y + 1.2, Bt - D, 0x2a2420, 0, 1); box(S, Rr - 1, y, T + D, Rr, y + 1.2, Bt - D, 0x2a2420, 0, 1); // grilles du square
    const cx = (L + Rr) / 2, cz = (T + Bt) / 2; for (const dx of [-8, 0, 8]) S.push({ t: 't', x: cx + dx, z: cz + (dx ? 3 : -3), s: 1.1 });
  }

  /* Tokiora : une tour + maisonnettes, enseignes lumineuses verticales (Sculta), parfois un petit temple (Sculta) */
  function tokiora(c, B, S, add) {
    const { L, Rr, T, Bt, y } = B, mid = (L + Rr) / 2, cz = (T + Bt) / 2;
    const H = Math.round(28 + 60 * Math.max(0.1, 1 - B.d / 5) * (0.4 + 0.6 * B.r(1))), col = pk(['#c4bab0', '#b0a498', '#d6cab8', '#bca898'], B.r(2));
    box(S, L, y, T, mid - 1.5, y + H, Bt, col, 1, 1, 0x5a5048); cyl(S, (L + mid) / 2, y + H, cz, 3, 3, 2.4, 0x8a7e72, 14, 0);
    box(S, L - 0.4, y + 4.5, T - 0.4, mid - 1.1, y + 5, Bt + 0.4, 0x4a3a30);
    for (let q = 0; q < 3; q++) add('v_neon', { x: L + 4 + q * ((mid - L - 8) / 2), y: y + 6 + B.r(40 + q) * (H - 16), z: Bt + 1.1, rot: 0 });
    if (B.r(5) < 0.3) { // temple
      add('v_temple', { x: (mid + Rr) / 2, y, z: cz - 2, rot: 0 });
      box(S, (mid + Rr) / 2 - 4.5, y, cz - 5.5, (mid + Rr) / 2 + 4.5, y + 5.6, cz + 1.5, 0x000000, 0, 1, null, true);
      for (const dx of [-2, 2]) box(S, (mid + Rr) / 2 + dx - 0.3, y, cz + 3.7, (mid + Rr) / 2 + dx + 0.3, y + 4.6, cz + 4.3, 0x000000, 0, 1, null, true);
      for (const [dx, dz] of [[-6, -12], [6, -12], [-7, 10], [7, 10]]) S.push({ t: 't', x: (mid + Rr) / 2 + dx, z: cz + dz, s: 0.8 });
    } else {
      const n = 2, w = (Rr - mid - 1.5) / n, cs = ['#e6d6be', '#d8c0a0', '#c8b498', '#eadcc4'];
      for (let a = 0; a < n; a++) for (let b = 0; b < 2; b++) {
        const x0 = mid + 1.5 + a * w + 0.6, x1 = x0 + w - 1.2, z0 = T + b * (Bt - T) / 2 + 0.6, z1 = z0 + (Bt - T) / 2 - 1.2, h = 6 + Math.floor(B.r(50 + a + 2 * b) * 3) * 3;
        box(S, x0, y, z0, x1, y + h, z1, pk(cs, B.r(60 + a + 2 * b)), 1, 1, 0x5a4a40);
        box(S, x0 - 0.8, y + 2.8, z0 - 0.8, x1 + 0.8, y + 3.1, z1 + 0.8, 0x4a3a30); // auvent
        if (b === 1) add('v_neon', { x: (x0 + x1) / 2, y: y + 3.4, z: z1 + 1.1, rot: 0, s: Math.min(1, (h - 3.6) / 8) });
      }
    }
  }

  /* Rio-Soleia : maisons colorées sur terrasses étagées (murs de soutènement), escaliers, palmiers */
  function rio(c, B, S, add) {
    const { L, Rr, T, Bt, y } = B, cs = ['#e8b040', '#d8603a', '#e88a6a', '#9ab860', '#f0d8a0', '#d87088', '#e8c858', '#c8945a'];
    const step = 1.6 + Math.min(2.4, B.d * 0.5), rows = 3, dz = (Bt - T) / rows;
    for (let r = 0; r < rows; r++) {
      const z0 = T + r * dz, z1 = z0 + dz, yr = y + (rows - 1 - r) * step;
      if (yr > y + 0.01) box(S, L, y, z0, Rr, yr, z1, 0xa8906c, 0, 1, 0x9a8a6a); // terrasse (mur de soutènement)
      const n = 3 + Math.floor(B.r(r) * 2), w = (Rr - L - 4) / n;
      for (let q = 0; q < n; q++) {
        const x0 = L + 2 + q * w + 0.5, x1 = x0 + w - 1, h = 4 + Math.floor(B.r(10 + q + r * 5) * 3) * 2.6, za = z0 + 1.2, zb = z1 - 2.2;
        box(S, x0, yr, za, x1, yr + h, zb, pk(cs, B.r(20 + q + r * 7)), 1, 1, 0xb86a44);
        if (B.r(40 + q + r) < 0.5) box(S, x0 + 0.5, yr + h, za + 0.5, x1 - 0.5, yr + h + 0.9, zb - 0.5, 0xd0a878, 0, 0); // toit-terrasse
        box(S, x0 + 0.4, yr + h * 0.55, zb, x1 - 0.4, yr + h * 0.55 + 0.15, zb + 0.9, 0xe8dcc0); // balcon
      }
      if (r < rows - 1) { const sxp = Rr - 1.6; for (let k = 0; k < 4; k++) box(S, sxp - 1.2, y, z1 - 0.8 * (k + 1), sxp + 1.2, yr - step * k / 4, z1 - 0.8 * k, 0xb8a07c, 0, 1); } // escalier
    }
    for (const x of [L + 1, Rr - 4]) S.push({ t: 't', x, z: Bt - 0.6, s: 0.9 });
  }

  /* Namuse : deux rivières (bras A : colonne i = −2 ; bras B : rangée j = −1, à l'est) qui se rejoignent au pied de la citadelle (bloc −1, 0) ;
     maisons mosanes étroites de brique rouge à soubassement et cordons de pierre bleue, pignons d'ardoise raides, clochers à bulbe (Sculta) */
  const eauN = (i, j) => i === -2 || (j === -1 && i >= -1);
  function namuse(c, B, S, add) {
    const { L, Rr, T, Bt, y, i, j } = B;
    if (eauN(i, j)) { // rivière : eau sombre, parapets de quai (collision) ; le pont est la rue qui traverse
      S.push({ t: 'w', x0: L, z0: T, x1: Rr, z1: Bt, y });
      box(S, L, y - 0.3, T, Rr, y + 0.22, Bt, 0x30463a, 0, 0, 0x34503f); S[S.length - 1].far = 1;
      const p = 0.5, h = 0.95, pc = 0x8a8478;
      box(S, L - p, y, T - p, Rr + p, y + h, T, pc, 0, 1); box(S, L - p, y, Bt, Rr + p, y + h, Bt + p, pc, 0, 1);
      box(S, L - p, y, T, L, y + h, Bt, pc, 0, 1); box(S, Rr, y, T, Rr + p, y + h, Bt, pc, 0, 1);
      if (i === -2 && j === 1) add('v_bateau', { x: L + 8, y: y + 0.9, z: (T + Bt) / 2, rot: Math.PI / 2 }); // bateau à quai
      return;
    }
    const bricks = ['#a8503a', '#9a4632', '#b4604a', '#8e4230', '#b86a50', '#a45a44'], bleu = 0x6c6964, slate = 0x4a4644, D = 11;
    const maison = (a, b, z0, z1, front, q, alongZ) => { // une maison : brique, soubassement et cordons de pierre bleue, pignon d'ardoise raide
      const H = 9 + Math.floor(B.r(10 + q) * 3) * 1.6, col = pk(bricks, B.r(20 + q + (front > 0 ? 9 : 0)));
      box(S, a, y, z0, b, y + H, z1, col, 1, 1); gab(S, a, z0, b, z1, y + H, 4.6 + B.r(30 + q) * 1.2, slate);
      const e = 0.12;
      if (!alongZ) { const fz = front < 0 ? z0 : z1; for (const [h0, h1] of [[0, 1.3], [H * 0.48, H * 0.48 + 0.35], [H - 0.4, H]]) box(S, a, y + h0, Math.min(fz, fz + front * e), b, y + h1, Math.max(fz, fz + front * e), bleu); }
      else { const fx = front < 0 ? a : b; for (const [h0, h1] of [[0, 1.3], [H * 0.48, H * 0.48 + 0.35], [H - 0.4, H]]) box(S, Math.min(fx, fx + front * e), y + h0, z0, Math.max(fx, fx + front * e), y + h1, z1, bleu); }
    };
    const rowX = (z0, z1, front, o) => { const n = Math.max(3, Math.floor((Rr - L) / 6)), w = (Rr - L) / n; for (let q = 0; q < n; q++) maison(L + q * w, L + (q + 1) * w - 0.05, z0, z1, front, q + o, false); };
    const rowZ = (x0, x1, front, o) => { const n = Math.max(2, Math.floor((Bt - T - 2 * D) / 6)), w = (Bt - T - 2 * D) / n; for (let q = 0; q < n; q++) maison(x0, x1, T + D + q * w, T + D + (q + 1) * w - 0.05, front, q + o, true); };
    const cx = (L + Rr) / 2, cz = (T + Bt) / 2;
    if (i === -1 && j === -2) { // gare basse du téléphérique (posée par monument()) : une rangée au nord, square au sud
      rowX(T, T + D, -1, 0);
      for (const dx of [-14, 14]) S.push({ t: 't', x: cx + dx, z: Bt - 4, s: 1 });
      return;
    }
    rowX(T, T + D, -1, 0); rowX(Bt - D, Bt, 1, 40);
    rowZ(L, L + D, -1, 80); rowZ(Rr - D, Rr, 1, 120);
    if (B.r(5) < 0.34 && B.d > 0.5) { // église mosane : nef + clocher de brique coiffé d'un bulbe d'ardoise (Sculta)
      box(S, cx - 4, y, cz - 7, cx + 4, y + 10, cz + 4, '#9e4c38', 1, 1); gab(S, cx - 4, cz - 7, cx + 4, cz + 4, y + 10, 4.5, slate);
      box(S, cx - 3, y, cz + 4, cx + 3, y + 17, cz + 10, '#a45440', 1, 1, 0x6c6964);
      for (const h of [0, 8, 16.6]) box(S, cx - 3.12, y + h, cz + 3.88, cx + 3.12, y + h + 0.4, cz + 10.12, 0x6c6964);
      add('v_bulbe', { x: cx, y: y + 17, z: cz + 7, rot: 0, s: 0.9 });
    } else for (const [dx, dz] of [[-4, -3], [4, 3]]) S.push({ t: 't', x: cx + dx, z: cz + dz, s: 0.9 });
  }
  const STY = { parisse, niou, romia, londrese, tokiora, rio, namuse };

  /* ---- monument : bloc (-1, 0), tourné vers la place (+X) ---- */
  const MONC = VM.MONC = { // collisions dans le repère du modèle (façade +Z) : [x0, x1, y0, y1, z0, z1]
    v_treillis: [[-19, -12, 0, 30, -19, -12], [12, 19, 0, 30, -19, -12], [-19, -12, 0, 30, 12, 19], [12, 19, 0, 30, 12, 19], [-7, 7, 30, 113, -7, 7]],
    v_flambeau: [[-15, 15, 0, 11, -15, 15], [-5, 5, 11, 58, -5, 5]],
    v_horloge: [[-6.5, 6.5, 0, 77, -6.5, 6.5]],
    v_pagode: [[-6.6, 6.6, 0, 35, -6.6, 6.6]],
    v_colline: [[-16, 16, 0, 7, -13, 13], [-11, 11, 7, 15, -9, 9], [-6, 6, 15, 23, -5, 5], [-2.5, 2.5, 23, 49, -2.5, 2.5]],
    v_citadelle: [[-17.2, 17.2, 0, 5, -16.6, 16.6], [-15.8, 15.8, 5, 11, -14.8, 14.8], [-14.4, 14.4, 11, 16, -13.2, 13.2], [-13.9, 13.9, 16, 18.1, -12.6, 12.6], // éperon et plateau
      [-13.4, -12.2, 18, 21.6, -11.4, 11.4], [-13.4, 13.4, 18, 21.6, 10.8, 12], [-13.4, 13.4, 18, 21.6, -12, -10.8], [12.2, 13.4, 18, 21.6, 4.5, 11.4], [12.2, 13.4, 18, 21.6, -11.4, -4.5], // remparts (porte côté +x)
      [-10.2, -3.8, 18, 32, -3.2, 3.2], [-5, 8, 18, 25, 5.3, 9.9], [1.2, 4.8, 18, 34, -8.3, -4.7]], // donjon, caserne, beffroi
  };
  function monument(c, B, S, add) {
    const { L, Rr, T, Bt, y } = B, x = (L + Rr) / 2, z = (T + Bt) / 2, p = PRO[c.parody], s = p.s;
    add(p.mon, { x, y, z, rot: Math.PI / 2, s, mon: true });
    const rc = (a) => { const [x0, x1, y0, y1, z0, z1] = a.map((v) => v * s); box(S, x + z0, y + y0, z - x1, x + z1, y + y1, z - x0, 0, 0, 1, null, true); }; // rot π/2 : (x, z) → (z, −x)
    if (p.mon === 'v_amphi') { // anneau de collisions, deux entrées (axe long)
      for (let k = 0; k < 24; k++) { if (k % 12 === 0) continue; const a = (k + 0.5) / 24 * Math.PI * 2, px = Math.cos(a) * 17, pz = Math.sin(a) * 13.2; rc([px - 1.8, px + 1.8, 0, 16, pz - 1.8, pz + 1.8]); }
    } else for (const a of MONC[p.mon]) rc(a);
    if (p.mon === 'v_citadelle') return telepherique(c, B, S, add, x, y, z);
    // parvis : dalles et bancs
    box(S, L, y, T, Rr, y + 0.05, Bt, 0xc8b08a, 0, 0); box(S, L + 1, y, T + 1, Rr - 1, y + 0.07, Bt - 1, 0xd8c09a, 0, 0);
    for (const dz of [-14, 14]) box(S, Rr - 3, y, z + dz - 1, Rr - 2.4, y + 0.5, z + dz + 1, 0x6a4a34, 0, 1);
    for (const [tx, tz] of [[L + 2, T + 2], [L + 2, Bt - 2], [Rr - 2, T + 2], [Rr - 2, Bt - 2]]) S.push({ t: 't', x: tx, z: tz, s: 0.9 });
  }

  /* Namuse : téléphérique de la ville basse (bloc −1, −2) à la citadelle, au-dessus du bras B (pylône sur pile au milieu de la rivière).
     Deux voies à ±2 m, câbles fusionnés au bâti ; cabines animées en boucle (montée, demi-tour sur la poulie, descente) dans hookR. */
  function telepherique(c, B, S, add, mx, y, mz) {
    const X = VM.X, bc = (i, j) => { const b = X.cityBlock(c, i, j); return b && { L: b.x0 + hw(i), Rr: b.x1 - hw(i + 1), T: b.z0 + hw(j), Bt: b.z1 - hw(j + 1) }; };
    const b1 = bc(-1, -1), b2 = bc(-1, -2); if (!b1 || !b2) return;
    const ks = 0.9, ch = 5.4 * ks, sx = 9.3, yTop = y + 18.1, zTop = mz - sx, zLow = b2.Bt - 8, zP = (b1.T + b1.Bt) / 2;
    add('v_telegare', { x: mx, y: yTop, z: zTop, rot: Math.PI / 2, s: ks, mon: true }); // gare haute, dans la porte des remparts
    add('v_telegare', { x: mx, y, z: zLow, rot: -Math.PI / 2, s: ks, mon: true }); // gare basse
    const wT = zTop - 1.6 * ks, wB = zLow + 1.6 * ks, hT = yTop + ch, hB = y + ch; // poulies (bullwheels)
    const hP = hB + (hT - hB) * (zP - wB) / (wT - wB) + 0.7, ps = (hP - y) / 15;
    add('v_pylone', { x: mx, y, z: zP, rot: Math.PI / 2, s: ps, mon: true });
    for (const [yy, zz] of [[yTop, zTop], [y, zLow]]) box(S, mx - 4.2, yy, zz - 4.2, mx + 4.2, yy + 0.32, zz + 4.2, 0, 0, 1, null, true);
    box(S, mx - 1.6, y, zP - 1.6, mx + 1.6, y + hP - y - 1, zP + 1.6, 0, 0, 1, null, true);
    const pts = [];
    for (const sg of [1, -1]) {
      const a = [mx + 2 * sg, hB, wB], m = [mx + 2 * sg, hP, zP], t = [mx + 2 * sg, hT, wT];
      S.push({ t: 'k', a, b: m, r: 0.07, col: 0x2a2420 }, { t: 'k', a: m, b: t, r: 0.07, col: 0x2a2420 });
    }
    // boucle des cabines : montée (x+2), demi-tour autour de la poulie haute, descente (x−2), demi-tour en bas
    const arc = (cz, h, dir, out) => { for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8; out.push([mx + 2 * Math.cos(a) * (dir > 0 ? 1 : -1), h, cz + dir * 2 * Math.sin(a)]); } };
    pts.push([mx + 2, hB, wB], [mx + 2, hP, zP]); arc(wT, hT, 1, pts); pts.push([mx - 2, hP, zP]); arc(wB, hB, -1, pts);
    const seg = []; let len = 0; for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); seg.push([a, b, len, l]); len += l; }
    for (let k = 0; k < 6; k++) add('v_cabine', { x: mx, y: hB, z: wB, rot: 0, s: 1, mon: true, anim: 1 });
    c.tel = { seg, len, top: { x: mx, z: zTop + 2.2, y: yTop + 0.32 }, low: { x: mx, z: zLow - 2.2, y: y }, n: 6 };
    // bateau-promenade : tourne au confluent (bloc −2, −1)
    const bq = bc(-2, -1); if (bq) { c.boat = { x: (bq.L + bq.Rr) / 2, z: (bq.T + bq.Bt) / 2, a: (bq.Rr - bq.L) / 2 - 8, b: (bq.Bt - bq.T) / 2 - 6, y: y + 0.9 }; add('v_bateau', { x: c.boat.x, y: c.boat.y, z: c.boat.z, rot: 0, mon: true, anim: 1 }); }
  }

  /* ---- chunk : dessine les blocs des villes parodiques dont le centre est dans le chunk ---- */
  const chunk0 = V.chunk;
  V.chunk = function (R, cx0, cz0, CH, lod, B, FB, cols) {
    chunk0.call(this, R, cx0, cz0, CH, lod, B, FB, cols);
    if (!R.home) return;
    for (const c of R.cities) {
      const ext = c.osm ? c.r + 100 : 6 * PITCH; if (!c.parody || c.x + ext < cx0 || c.x - ext > cx0 + CH || c.z + ext < cz0 || c.z - ext > cz0 + CH) continue;
      const pl = plan(c);
      for (const b of pl.blocks.values()) {
        if (b.mx < cx0 || b.mx >= cx0 + CH || b.mz < cz0 || b.mz >= cz0 + CH) continue;
        for (const s of b.S) draw(s, lod, FB, cols, c);
        if (lod === 1) monFar(c, b, FB);
      }
    }
  };
  function draw(s, lod, FB, cols, c) {
    if (s.t === 'b') {
      if (s.s) cols.list.push({ x0: s.x0, x1: s.x1, y0: s.y0, y1: s.y1, z0: s.z0, z1: s.z1, on: true, tag: 'region' });
      if (s.only) return; // collision seule (le modèle Sculta est dessiné à part)
      if (lod === 1 && !s.f && !s.far) return;
      FB.box(s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, s.col, s.f && lod === 0 ? { facade: true, cell: 24, ou: (s.x0 * 0.37) % 1, ov: (s.z0 * 0.21) % 1, topColor: s.top } : { topColor: s.top || 0x6c5a4a });
    } else if (s.t === 'c') {
      if (s.s) cols.list.push({ x0: s.x - s.rb * 0.8, x1: s.x + s.rb * 0.8, y0: s.y0, y1: s.y0 + s.h, z0: s.z - s.rb * 0.8, z1: s.z + s.rb * 0.8, on: true, tag: 'region' });
      if (lod === 1 && s.rb < 3) return;
      FB.geom(cylG(s.rt, s.rb, s.h, lod === 1 ? 8 : s.seg), M4.makeTranslation(s.x, s.y0 + s.h / 2, s.z), C(s.col));
    } else if (s.t === 'g') { FB.gable(s.x0, s.z0, s.x1, s.z1, s.y, s.h, s.col); }
    else if (s.t === 'd') { if (lod === 0) FB.geom(domG(s.r), M4.makeTranslation(s.x, s.y, s.z), C(s.col)); }
    else if (s.t === 't') { if (lod === 0) cols.trees.push(s.x, c.base, s.z, s.s); }
    else if (s.t === 'k' && lod === 0) { // câble : cylindre fin orienté de a vers b
      const a = s.a, b = s.b, d = new THREE_.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
      M4.compose(new THREE_.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE_.Quaternion().setFromUnitVectors(new THREE_.Vector3(0, 1, 0), d.normalize()), new THREE_.Vector3(1, 1, 1));
      FB.geom(cylG(s.r, s.r, l, 5), M4, C(s.col));
    }
  }
  // de loin (chunk grossier) : silhouette du monument tant que le modèle Sculta n'est pas affiché
  function monFar(c, b, FB) {
    const pl = plan(c), m = (pl.inst[PRO[c.parody].mon] || [])[0]; if (!m || Math.abs(b.mx - m.x) > 30 || Math.abs(b.mz - m.z) > 30) return;
    if (pl.grp && pl.grp.visible) return;
    const y = c.base, x = m.x, z = m.z, col = 0xb8a080;
    ({ v_treillis: () => { FB.geom(cylG(2, 14, 110, 4), M4.makeTranslation(x, y + 55, z), C(0x6a4a36)); },
      v_flambeau: () => { FB.box(x - 15, y, z - 15, x + 15, y + 11, z + 15, col, {}); FB.geom(cylG(3, 4, 47, 8), M4.makeTranslation(x, y + 34.5, z), C(0x8aa080)); },
      v_amphi: () => { FB.geom(cylG(18, 18.5, 18, 16), M4.makeTranslation(x, y + 9, z), C(0xd8b888)); },
      v_horloge: () => { FB.box(x - 6, y, z - 6, x + 6, y + 60, z + 6, 0xc8a878, {}); FB.geom(cylG(0.2, 6, 17, 4), M4.makeTranslation(x, y + 68.5, z), C(0x5a5048)); },
      v_pagode: () => { FB.geom(cylG(1, 7, 35, 8), M4.makeTranslation(x, y + 17.5, z), C(0x8a3a28)); },
      v_citadelle: () => { FB.geom(cylG(14, 18, 18, 10), M4.makeTranslation(x, y + 9, z), C(0x7a6a58)); FB.box(x - 12, y + 18, z - 12, x + 12, y + 21.5, z + 12, 0x9a8a78, {}); FB.geom(cylG(3, 3.2, 11, 8), M4.makeTranslation(x, y + 23.5, z + 7), C(0x8a7a6a)); },
      v_colline: () => { FB.geom(cylG(5, 18, 23, 10), M4.makeTranslation(x, y + 11.5, z), C(0x7a7040)); FB.geom(cylG(1.5, 3, 26, 8), M4.makeTranslation(x, y + 36, z), C(0xf0e8d8)); },
    })[PRO[c.parody].mon]();
  }

  /* ---- modèles Sculta : chargés à l'approche d'une ville, placés une fois par ville ---- */
  const MODELS = ['v_treillis', 'v_flambeau', 'v_amphi', 'v_horloge', 'v_pagode', 'v_colline', 'v_mansarde', 'v_neon', 'v_temple', 'v_dome', 'v_couronne', 'v_citadelle', 'v_telegare', 'v_pylone', 'v_cabine', 'v_bateau', 'v_bulbe'];
  let loading = null;
  function loadModels() {
    const G = LY.Glb; if (loading || !G || !G.loadOne) return loading;
    const tel = LY.gfx && LY.gfx.lod < 2, dir = G.propsDir || 'assets/props/';
    loading = Promise.all(MODELS.map((n) => {
      const mon = /treillis|flambeau|amphi|horloge|pagode|colline|citadelle|telegare/.test(n), suf = tel ? (mon ? '_m' : '_l') : '';
      return Promise.all([G.loadOne('v:' + n, dir + n + suf + '.glb'), G.loadOne('v:' + n + '_l', dir + n + '_l.glb')]).catch((e) => console.warn('LY10 : modèle ' + n + ' indisponible.', e && e.message));
    })).then(() => { VM.ready = true; });
    return loading;
  }
  function buildGroup(c, scene) {
    const pl = plan(c), G = LY.Glb, g = new THREE_.Group(); g.name = 'villes-monde:' + c.name; g.visible = false;
    for (const n in pl.inst) {
      if (!G.models['v:' + n]) continue;
      const fixe = pl.inst[n].filter((it) => !it.anim), mob = pl.inst[n].filter((it) => it.anim), mon = pl.inst[n][0].mon;
      if (fixe.length) g.add(G.place('v:' + n, fixe, mon ? { far: Infinity } : { cell: 64, far: n === 'v_couronne' ? 900 : 260, lo: 'v:' + n + '_l' }));
      if (mob.length) { const q = G.place('v:' + n, mob, { far: Infinity }), ims = []; q.traverse((o) => { if (o.isInstancedMesh) { ims.push(o); o.frustumCulled = false; } }); g.add(q); (pl.anim || (pl.anim = {}))[n] = ims; }
    }
    for (const b of pl.blocks.values()) for (const s of b.S) if (s.t === 'w') { // rivière : reflet chaud et brillant par-dessus l'eau des chunks
      const m = new THREE_.Mesh(new THREE_.PlaneGeometry(s.x1 - s.x0, s.z1 - s.z0), VM.eauM || (VM.eauM = new THREE_.MeshPhongMaterial({ color: 0x16241c, specular: 0x6a5a44, shininess: 60, transparent: true, opacity: 0.94, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 })));
      m.rotation.x = -Math.PI / 2; m.position.set((s.x0 + s.x1) / 2, s.y + 0.3, (s.z0 + s.z1) / 2); m.receiveShadow = true; g.add(m);
    }
    if (pl.post) pl.post(g);
    scene.add(g); pl.grp = g; return g;
  }

  /* ---- enveloppe de R.update (posée juste après la création du pays) : groupes Sculta près des villes, liaisons ---- */
  function hookR(R) {
    const up0 = R.update; let linked = false;
    R.update = function (px, pz, dt, run) {
      up0.call(this, px, pz, dt, run);
      if (VM.wait) return; // plans réels en chargement
      const D = LY.debug; if (!D || !D.scene) return;
      if (!linked && D.W) { linked = true; links(R, D.W); }
      VM.t += dt || 0;
      for (const c of VM.cities) {
        const d = Math.hypot(px - c.x, pz - c.z), pl = c.vm;
        if (R.on && d < 3200 && !(pl && pl.grp)) { if (!VM.ready) loadModels(); else buildGroup(c, D.scene); }
        if (pl && pl.grp) pl.grp.visible = !!(R.on && d < 3000);
        if (pl && pl.grp && pl.grp.visible && pl.anim) anime(c, pl);
      }
    };
  }

  // animation déterministe (temps cumulé de R.update) : cabines le long de la boucle, bateau sur son ellipse
  VM.t = 0;
  const aQ = new THREE_.Quaternion(), aV = new THREE_.Vector3(), aS = new THREE_.Vector3(1, 1, 1), aM = new THREE_.Matrix4(), aY = new THREE_.Vector3(0, 1, 0);
  function anime(c, pl) {
    const T = c.tel, cab = pl.anim.v_cabine, bt = pl.anim.v_bateau;
    if (T && cab) for (let k = 0; k < T.n; k++) {
      let u = ((VM.t * 4.2 + k * T.len / T.n) % T.len + T.len) % T.len, s = T.seg[0];
      for (const q of T.seg) if (u >= q[2] && u < q[2] + q[3]) { s = q; break; }
      const f = s[3] ? (u - s[2]) / s[3] : 0, a = s[0], b = s[1];
      aV.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
      aQ.setFromAxisAngle(aY, Math.atan2(-(b[2] - a[2]), b[0] - a[0]) + Math.PI / 2); aM.compose(aV, aQ, aS);
      for (const im of cab) { im.setMatrixAt(k, aM); im.instanceMatrix.needsUpdate = true; }
    }
    const Bo = c.boat; if (Bo && bt) {
      const th = VM.t * 0.09, tx = -Bo.a * Math.sin(th), tz = Bo.b * Math.cos(th);
      aV.set(Bo.x + Bo.a * Math.cos(th), Bo.y + Math.sin(VM.t * 1.3) * 0.04, Bo.z + Bo.b * Math.sin(th)); aQ.setFromAxisAngle(aY, Math.atan2(-tz, tx)); aM.compose(aV, aQ, aS);
      for (const im of bt) { im.setMatrixAt(0, aM); im.instanceMatrix.needsUpdate = true; }
    }
  }

  /* ---- liaisons : avion (aéroport ↔ places), train express (gares), ferry (ports côtiers) ---- */
  function links(R, W) {
    const L = VM.cities, here = () => R.on && R.active, hk = () => LY.planet && LY.planet.hook;
    const go = (spot, label) => { const h = hk(); if (h) h.go(spot, label); };
    const plaza = (c) => c.plaza || ({ x: c.x + 10 + 29.5 + 12, z: c.z + 10 + 29.5 + 12 });
    const a = R.airport;
    L.forEach((c, k) => {
      const n = L[(k + 1) % L.length];
      if (a) W.interactions.push({ x: a.door.x - 30 + k * 12, z: a.door.z, y: a.y + 0.12, r: 2.4, when: here,
        get label() { return TX('Vol pour ' + c.name, 'Flight to ' + c.name); }, act: () => go(() => plaza(c), TX('Vol pour ' + c.name, 'Flight to ' + c.name)) });
      const p = plaza(c);
      W.interactions.push({ x: p.x - 3, z: p.z, y: c.base + 0.16, r: 2.4, when: here,
        get label() { return TX('Navette aérienne → ' + n.name, 'Air shuttle → ' + n.name); }, act: () => go(() => plaza(n), TX('Navette aérienne · ' + n.name, 'Air shuttle · ' + n.name)) });
      if (a) W.interactions.push({ x: p.x + 3, z: p.z, y: c.base + 0.16, r: 2.4, when: here,
        get label() { return TX('Vol retour — aéroport', 'Flight back — airport'); }, act: () => go(() => ({ x: a.door.x, z: a.door.z - 6 }), TX('Aéroport · ' + a.name, a.name + ' airport')) });
      const st = L.filter((q) => q.station), ns = st[(st.indexOf(c) + 1) % st.length];
      if (c.station && ns && ns !== c) W.interactions.push({ x: c.station.x + 12, z: c.rail.T + 13, y: c.base + 0.16, r: 2.4, when: here,
        get label() { return TX('Train express → ' + ns.name, 'Express train → ' + ns.name); }, act: () => go(() => ({ x: ns.station.x + 2, z: ns.rail.T + 20 }), TX('Gare de ' + ns.name, ns.name + ' station')) });
    });
    for (const c of L) { // téléphérique de Namuse : gare basse ↔ citadelle (le plateau est au-dessus du sol : hauteur posée juste après le saut)
      if (c.parody !== 'namuse') continue; plan(c); const T = c.tel; if (!T) continue;
      const hop = (t) => () => { Promise.resolve().then(() => { const D = LY.debug, P = D && D.P; if (P && !D.drive) { P.pos.y = t.y + 0.6; P.vy = 0; } }); return t; };
      W.interactions.push({ x: T.low.x, z: T.low.z + 3, y: T.low.y + 0.32, r: 2.4, when: here,
        get label() { return TX('Téléphérique → Citadelle', 'Cable car → Citadel'); }, act: () => go(hop({ x: T.top.x, z: T.top.z - 3, y: T.top.y }), TX('Citadelle de ' + c.name, c.name + ' citadel')) });
      W.interactions.push({ x: T.top.x, z: T.top.z - 1.5, y: T.top.y, r: 2.4, when: here,
        get label() { return TX('Téléphérique → Ville basse', 'Cable car → Lower town'); }, act: () => go(hop({ x: T.low.x, z: T.low.z + 4, y: T.low.y + 0.32 }), TX(c.name + ' — ville basse', c.name + ' — lower town')) });
      VM.tel = T;
    }
    const p = VM.port, q = W.quayZ || 62, SQ = { x: 40, z: q - 3 }; // ferry : port de Rio-Soleia ↔ Grand Quai de Solène
    if (p) {
      const pf = { x: p.door.x - 10, z: p.door.z }, c = p.c, pl = plaza(c);
      W.interactions.push({ x: pf.x, z: pf.z, y: 0.9, r: 2.4, when: here,
        get label() { return TX('Ferry → Solène (Grand Quai)', 'Ferry → Solène (Grand Quay)'); }, act: () => go(() => ({ x: SQ.x + 2, z: SQ.z }), TX('Grand Quai de Solène', 'Solène Grand Quay')) });
      W.interactions.push({ x: pf.x - 6, z: pf.z, y: 0.9, r: 2.4, when: here,
        get label() { return TX('Navette → centre de ' + c.name, 'Shuttle → ' + c.name + ' centre'); }, act: () => go(() => pl, c.name) });
      W.interactions.push({ x: pl.x, z: pl.z + 4, y: c.base + 0.16, r: 2.4, when: here,
        get label() { return TX('Navette → port de ' + c.name, 'Shuttle → ' + c.name + ' harbour'); }, act: () => go(() => ({ x: pf.x + 2, z: pf.z }), TX('Port de ' + c.name, c.name + ' harbour')) });
      W.interactions.push({ x: SQ.x, z: SQ.z, y: 0.16, r: 2.4,
        get label() { return TX('Ferry → ' + c.name, 'Ferry → ' + c.name); }, act: () => go(() => ({ x: pf.x + 2, z: pf.z }), TX('Port de ' + c.name, c.name + ' harbour')) });
      VM.ferry = { solene: SQ, port: pf };
    }
  }
  /* débogage / captures : se rendre dans une ville parodique (k = clé de profil) */
  VM.water = (x, z) => { // rivières des villes (Namuse) : rectangle d'eau sous le point, ou null — sert à la nage et aux bateaux
    for (const c of VM.cities) {
      if (c.parody !== 'namuse' || Math.abs(x - c.x) > c.r * 1.5 || Math.abs(z - c.z) > c.r * 1.5) continue;
      if (!c.vmW) { c.vmW = []; for (const b of plan(c).blocks.values()) for (const s of b.S) if (s.t === 'w') c.vmW.push(s); }
      for (const s of c.vmW) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s;
    }
    return null;
  };
  VM.spot = (k, dx, dz) => { const c = VM.cities.find((q) => q.parody === k); return c && { x: c.x + (dx || 0), z: c.z + (dz || 0), y: c.base, c }; };
})();
