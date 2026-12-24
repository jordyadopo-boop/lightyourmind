/* LY10 — Détail des grandes villes de la région (étape 3) : façades et toits différenciés par ville et par quartier,
   place centrale avec monument, lampadaires, gare (quais, halle, voies), aéroport (piste, terminal, tour, hangars, avions),
   port (quai, entrepôts, conteneurs, grues). Tout est généré par chunk dans la géométrie fusionnée de region.js (hooks minimes).
   Les éléments animés (trains, avions, bateaux, foule, voitures) sont dans transport.js. Noms de lieux inventés, palette chaude. */
(function () {
  const THREE_ = window.THREE, LY = window.LY = window.LY || {};
  const V = LY.villes = {};
  const TINTS = [[1.0, 0.95, 0.85], [1.06, 0.88, 0.78], [0.99, 1.0, 0.84], [1.02, 0.85, 0.8], [0.93, 0.9, 0.82], [1.04, 0.96, 0.78]];
  const ROOFS = [0x9c4a30, 0xa8683a, 0x7e4a34, 0xb0793f, 0x8a5238, 0xa05a3a];
  const RJ = 2; // rangée de blocs réservée à la voie ferrée
  const hwOf = (n) => (n % 4 === 0 ? 10 : 7);
  const C = (c) => new THREE_.Color(c);
  const geoCache = {};
  const cylG = (rt, rb, h, seg) => { const k = 'c' + rt + rb + h + seg; return geoCache[k] || (geoCache[k] = new THREE_.CylinderGeometry(rt, rb, h, seg)); };
  const sphG = (r) => { const k = 's' + r; return geoCache[k] || (geoCache[k] = new THREE_.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)); };
  const M4 = new THREE_.Matrix4();
  V.tint = (c, kind) => { const t = TINTS[c.id % TINTS.length], k = kind === 'fin' ? 1.04 : kind === 'old' ? 0.96 : 1; return new THREE_.Color(t[0] * k, t[1] * k, t[2] * k); };
  V.roofCol = (c, r) => ROOFS[(c.id + Math.floor(r * 3)) % ROOFS.length];

  /* ---- primitives clippées au chunk ---- */
  const inCh = (cb, x, z) => x >= cb.x0 && x < cb.x1 && z >= cb.z0 && z < cb.z1;
  function flat(B, cb, x0, z0, x1, z1, y, col) {
    x0 = Math.max(x0, cb.x0); z0 = Math.max(z0, cb.z0); x1 = Math.min(x1, cb.x1); z1 = Math.min(z1, cb.z1);
    if (x0 >= x1 || z0 >= z1) return;
    B.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], C(col));
  }
  function bx(S, x0, y0, z0, x1, y1, z1, col, solid) { // boîte dont le centre est dans le chunk (+ collision si solid)
    const m = (x0 + x1) / 2, n = (z0 + z1) / 2; if (!inCh(S.cb, m, n)) return;
    S.FB.box(x0, y0, z0, x1, y1, z1, col, S.o);
    if (solid && S.cols) S.cols.list.push({ x0, x1, y0, y1, z0, z1, on: true, tag: 'region' });
  }
  function cyl(S, x, y, z, rt, rb, h, col, seg) { if (!inCh(S.cb, x, z)) return; S.FB.geom(cylG(rt, rb, h, seg || 10), M4.makeTranslation(x, y + h / 2, z), C(col)); }
  function dome(S, x, y, z, r, col) { if (!inCh(S.cb, x, z)) return; S.FB.geom(sphG(r), M4.makeTranslation(x, y, z), C(col)); }
  function roof(S, x0, z0, x1, z1, y, h, col) { if (inCh(S.cb, (x0 + x1) / 2, (z0 + z1) / 2)) S.FB.gable(x0, z0, x1, z1, y, h, col); }

  /* ---- sites : gare / aéroport / port ---- */
  V.attach = function (R, X) {
    R.flats = R.flats || [];
    const cities = R.cities.filter((c) => !c.cap && c.r > 0);
    R.ports = []; R.airport = null;
    for (const c of cities) {
      c.land = c.id % 4; // monument central
      c.rail = null;
      let iMin = 99, iMax = -99;
      for (let i = -9; i <= 9; i++) if (X.cityBlock(c, i, RJ)) { iMin = Math.min(iMin, i); iMax = Math.max(iMax, i); }
      if (iMax - iMin >= 3) {
        const z0 = c.z + RJ * X.PITCH, T = z0 + hwOf(RJ), Bt = z0 + X.PITCH - hwOf(RJ + 1);
        c.rail = { x0: c.x + iMin * X.PITCH + hwOf(iMin), x1: c.x + (iMax + 1) * X.PITCH - hwOf(iMax + 1), T, Bt, zc: (T + Bt) / 2, y: c.base + 0.2, sx: c.x + X.PITCH * 0.5 };
        c.station = { x: c.rail.sx, z: c.rail.zc, name: c.name };
      }
    }
    // aéroport : près de la plus grande ville, sur terrain plat hors mer et hors autres villes
    const big = cities.slice().sort((a, b) => b.size - a.size || a.id - b.id)[0];
    if (big) {
      let best = null;
      for (let a = 0; a < 12; a++) for (const k of [1.45, 1.8]) {
        const x = Math.round(big.x + Math.cos(a * 0.5236) * big.r * k), z = Math.round(big.z + Math.sin(a * 0.5236) * big.r * k);
        if (X.coastZ(x) - z < 2600 || X.coastZ(x - 800) - z < 2200 || X.coastZ(x + 800) - z < 2200) continue;
        if (cities.some((o) => o !== big && Math.hypot(o.x - x, o.z - z) < o.r + 1400) || (R.inCapital && R.inCapital(x, z)) || R.excluded(x, z)) continue;
        let lo = 1e9, hi = -1e9; for (const d of [[-700, -190], [700, -190], [-700, 190], [700, 190], [0, 0]]) { const h = X.hAt(x + d[0], z + d[1]); lo = Math.min(lo, h); hi = Math.max(hi, h); }
        if (lo < 2) continue; const sc = hi - lo; if (!best || sc < best.sc) best = { x, z, y: X.hAt(x, z), sc };
      }
      if (best) {
        R.flats.push({ x: best.x, z: best.z, rx: 720, rz: 200, y: best.y, bl: 320 });
        R.airport = { x: best.x, z: best.z, y: best.y, city: big, name: big.name,
          rwz: best.z - 40, twz: best.z + 20, term: { x0: best.x - 110, x1: best.x + 110, z0: best.z + 128, z1: best.z + 160 }, door: { x: best.x, z: best.z + 124 } };
      }
    }
    // ports : villes côtières, à la côte (au sud : z croissant)
    for (const c of cities) {
      if (!c.coast) continue;
      const px = c.x; let zs = null;
      for (let z = c.z; z < c.z + 6200; z += 8) if (X.hAt(px, z) < 0.35) { zs = z; break; }
      if (zs === null) continue;
      if (cities.some((o) => o !== c && Math.hypot(o.x - px, o.z - zs) < o.r)) continue;
      const y = Math.max(0.9, X.hAt(px, zs - 150)); // plat à ~0,9 m
      const P = { x: px, z: zs, y: 0.9, c, name: c.name, berth: { x: px - 35, z: zs + 40 }, door: { x: px, z: zs - 60 } };
      void y; R.flats.push({ x: px, z: zs - 70, rx: 130, rz: 78, y: 0.9, bl: 26 }); R.ports.push(P);
    }
    R.inFlat = (x, z) => R.flats.some((f) => Math.abs(x - f.x) < f.rx + f.bl && Math.abs(z - f.z) < f.rz + f.bl);
    R.flatH = (x, z, h) => {
      for (const f of R.flats) {
        const dx = Math.max(0, Math.abs(x - f.x) - f.rx), dz = Math.max(0, Math.abs(z - f.z) - f.rz), d = Math.hypot(dx, dz);
        if (d < f.bl) { const t = 1 - d / f.bl, w = t * t * (3 - 2 * t); h = h + (f.y - h) * w; }
      }
      return h;
    };
    V.R = R; V.X = X;
  };

  /* ---- blocs réservés (place centrale, voie ferrée) ---- */
  V.reserved = (c, i, j) => (c.cap || !c.rail ? (i === 0 && j === 0 ? 'plaza' : null) : i === 0 && j === 0 ? 'plaza' : j === RJ ? 'rail' : null);

  /* ---- toits et détails par quartier ---- */
  V.lot = (c, kind, x0, x1, z0, z1, y, rr, FB) => {
    const w = x1 - x0, d = z1 - z0, rc = V.roofCol(c, rr);
    if (kind === 'old' && w > 6 && d > 6) { FB.gable(x0, z0, x1, z1, y, 2 + rr * 1.8, rc); FB.box(x0 + w * 0.7, y, z0 + d * 0.3, x0 + w * 0.7 + 0.9, y + 3.6, z0 + d * 0.3 + 0.9, 0x6a4a3a, {}); }
    else if (kind === 'res') {
      FB.box(x0 + 0.3, y, z0 + 0.3, x1 - 0.3, y + 0.5, z1 - 0.3, 0x8a6e58, { top: false });
      if (rr > 0.5) FB.geom(cylG(1.1, 1.1, 2.4, 8), M4.makeTranslation(x0 + w * 0.3, y + 1.7, z0 + d * 0.4), C(0x7a5a44)); else FB.box(x0 + w * 0.55, y, z0 + d * 0.2, x0 + w * 0.55 + 1, y + 2.2, z0 + d * 0.2 + 1, 0x6a4a3a, {});
    } else if (kind === 'fin' && w > 10 && d > 10) {
      FB.box(x0 + 3, y, z0 + 3, x1 - 3, y + 4.5, z1 - 3, 0xd8b078, { facade: true, cell: 24, ou: rr, ov: rr, topColor: 0x8a6a4a });
      FB.box(x0 + w / 2 - 0.15, y + 4.5, z0 + d / 2 - 0.15, x0 + w / 2 + 0.15, y + 11, z0 + d / 2 + 0.15, 0xe8a040, {});
    } else if (kind === 'ind' && w > 8) {
      FB.geom(cylG(2, 2, 9, 10), M4.makeTranslation(x0 + 3, y + 4.5, z0 + 3), C(0xc9b08a)); FB.geom(cylG(2, 2, 9, 10), M4.makeTranslation(x0 + 3, y + 4.5, z1 - 3), C(0xc9b08a));
      FB.geom(cylG(0.01, 2.1, 1.2, 10), M4.makeTranslation(x0 + 3, y + 9.6, z0 + 3), C(0x8a5a38)); FB.geom(cylG(0.01, 2.1, 1.2, 10), M4.makeTranslation(x0 + 3, y + 9.6, z1 - 3), C(0x8a5a38));
    }
  };

  /* ---- chunk : place, lampadaires, gare, aéroport, port ---- */
  V.chunk = function (R, cx0, cz0, CH, lod, B, FB, cols) {
    const cb = { x0: cx0, z0: cz0, x1: cx0 + CH, z1: cz0 + CH }, S = { cb, FB, cols, o: {} }, X = V.X;
    const near = (x, z, r) => x > cx0 - r && x < cx0 + CH + r && z > cz0 - r && z < cz0 + CH + r;
    const P = X.PITCH;
    for (const c of R.cities) {
      if (c.cap || c.r <= 0 || !near(c.x, c.z, c.r + 40)) continue;
      if (c.osm || c.osmPending) { if (c.osm && c.rail) railLine(S, B, c, lod); continue; } // plan réel : seule la gare reste (villes-osm.js)
      const y0 = c.base + 0.12;
      // place centrale + monument
      { const L = c.x + hwOf(0), Rr = c.x + P - hwOf(1), T = c.z + hwOf(0), Bt = c.z + P - hwOf(1), mx = (L + Rr) / 2, mz = (T + Bt) / 2;
        flat(B, cb, L, T, Rr, Bt, y0 + 0.04, 0x7d7264); flat(B, cb, L + 4, T + 4, Rr - 4, Bt - 4, y0 + 0.06, 0x6e6252);
        if (lod === 0) landmark(S, c, mx, mz, y0); else bx(S, mx - 4, y0, mz - 4, mx + 4, y0 + 22, mz + 4, 0xc2a07a, false);
        if (lod === 0) for (const k of [[L + 3, T + 3], [Rr - 3, T + 3], [L + 3, Bt - 3], [Rr - 3, Bt - 3]]) if (inCh(cb, k[0], k[1])) cols.trees.push(k[0], c.base, k[1], 0.9);
      }
      if (lod !== 0) { if (c.rail) railLine(S, B, c, lod); continue; }
      // lampadaires aux angles des blocs
      const i0 = Math.max(-9, Math.floor((cx0 - c.x) / P)), i1 = Math.min(9, Math.ceil((cx0 + CH - c.x) / P)), j0 = Math.max(-9, Math.floor((cz0 - c.z) / P)), j1 = Math.min(9, Math.ceil((cz0 + CH - c.z) / P));
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        if (!X.cityBlock(c, i, j) || j === RJ || (i === 0 && j === 0)) continue;
        const lx = c.x + i * P + hwOf(i) + 0.35, lz = c.z + j * P + hwOf(j) + 0.35;
        if (!inCh(cb, lx, lz)) continue;
        FB.box(lx - 0.07, y0, lz - 0.07, lx + 0.07, y0 + 4.6, lz + 0.07, 0x3a2a20, { top: false });
        FB.box(lx - 0.25, y0 + 4.6, lz - 0.1, lx + 0.25, y0 + 4.75, lz + 0.1, 0xffcf80, { top: false });
      }
      if (c.rail) railLine(S, B, c, lod);
    }
    if (R.airport && near(R.airport.x, R.airport.z, 900)) airport(S, B, R.airport, lod);
    for (const p of R.ports) if (near(p.x, p.z, 220)) port(S, B, p, lod);
  };

  function landmark(S, c, x, z, y) {
    const t = c.land, st = 0xcfae84, dk = 0x8a6444, rf = V.roofCol(c, 0.3);
    if (t === 0) { // tour de l'horloge
      bx(S, x - 5, y, z - 5, x + 5, y + 12, z + 5, st, true); bx(S, x - 3, y + 12, z - 3, x + 3, y + 28, z + 3, st, true);
      bx(S, x - 3.2, y + 24, z - 3.2, x + 3.2, y + 26, z + 3.2, 0xf0e0c0, false); cyl(S, x, y + 28, z, 0.05, 4.3, 6, rf, 4); cyl(S, x, y + 34, z, 0.02, 0.08, 4, 0xe8a040, 5);
    } else if (t === 1) { // halle à clocher
      bx(S, x - 7, y, z - 14, x + 7, y + 11, z + 14, st, true); roof(S, x - 7, z - 14, x + 7, z + 14, y + 11, 6, rf);
      bx(S, x - 3.5, y, z - 21, x + 3.5, y + 26, z - 14, st, true); cyl(S, x, y + 26, z - 17.5, 0.05, 5, 8, rf, 4);
    } else if (t === 2) { // fontaine et arc
      cyl(S, x, y, z, 6, 6, 0.8, 0xb89c74, 16); cyl(S, x, y + 0.8, z, 4.6, 4.6, 0.2, 0xd8a050, 16); cyl(S, x, y, z, 1.2, 1.5, 3.4, st, 10); cyl(S, x, y + 3.4, z, 2.6, 2.6, 0.4, st, 12); cyl(S, x, y + 3.8, z, 0.5, 0.8, 1.6, st, 8);
      bx(S, x - 12, y, z - 20, x - 9, y + 11, z - 17, st, true); bx(S, x + 9, y, z - 20, x + 12, y + 11, z - 17, st, true); bx(S, x - 12, y + 11, z - 20, x + 12, y + 14, z - 17, dk, false);
    } else { // rotonde à dôme
      cyl(S, x, y, z, 8, 8, 14, st, 16); cyl(S, x, y + 14, z, 9, 9, 0.8, dk, 16); dome(S, x, y + 14.8, z, 8, rf); cyl(S, x, y + 22.8, z, 0.05, 1.2, 3, 0xe8a040, 6); S.cols && inCh(S.cb, x, z) && S.cols.list.push({ x0: x - 8, x1: x + 8, y0: y, y1: y + 14, z0: z - 8, z1: z + 8, on: true, tag: 'region' });
    }
    for (const k of [[-9, 8], [9, 8], [-9, -8], [9, -8]]) if (t !== 1) bx(S, x + k[0] - 0.9, y, z + k[1] - 0.25, x + k[0] + 0.9, y + 0.5, z + k[1] + 0.25, 0x6a4a34, false);
  }

  /* ---- gare ---- */
  function railLine(S, B, c, lod) {
    const r = c.rail, cb = S.cb, y = r.y;
    if (r.x1 < cb.x0 || r.x0 > cb.x1 || r.Bt < cb.z0 || r.T > cb.z1) return;
    flat(B, cb, r.x0, r.T, r.x1, r.Bt, c.base + 0.15, 0x7a6a58); // ballast / emprise
    flat(B, cb, r.x0, r.zc - 4.2, r.x1, r.zc + 4.2, c.base + 0.17, 0x5a4a3c);
    for (const dz of [-1.9, 1.9]) for (const o of [-0.72, 0.72]) flat(B, cb, r.x0, r.zc + dz + o - 0.05, r.x1, r.zc + dz + o + 0.05, y + 0.1, 0xa89a88);
    if (lod === 0) for (let x = Math.ceil(Math.max(r.x0, cb.x0) / 3) * 3; x < Math.min(r.x1, cb.x1); x += 3) for (const dz of [-1.9, 1.9]) flat(B, cb, x - 0.15, r.zc + dz - 1, x + 0.15, r.zc + dz + 1, y + 0.05, 0x4a3426);
    // heurtoirs
    for (const [x, s] of [[r.x0, 1], [r.x1, -1]]) for (const dz of [-1.9, 1.9]) bx(S, Math.min(x, x + s * 1.2), y, r.zc + dz - 0.7, Math.max(x, x + s * 1.2), y + 1.1, r.zc + dz + 0.7, 0x6a3a28, false);
    // gare : halle au nord, quais, auvent
    const sx = r.sx, hz0 = r.T, hz1 = r.T + 11;
    bx(S, sx - 30, c.base + 0.12, hz0, sx + 30, c.base + 9, hz1, 0xd8b88c, true);
    roof(S, sx - 30, hz0, sx + 30, hz1, c.base + 9, 3.2, V.roofCol(c, 0.5));
    bx(S, sx - 4, c.base + 9, hz0 + 3, sx + 4, c.base + 17, hz1 - 3, 0xd8b88c, false); cyl(S, sx, c.base + 14, hz0 + 3.0, 2.2, 2.2, 0.15, 0xf0e0c0, 14);
    bx(S, sx - 28, c.base + 0.12, hz1, sx + 28, c.base + 0.55, hz1 + 6, 0xb8a080, false); // quai nord
    bx(S, sx - 28, c.base + 0.12, r.Bt - 6, sx + 28, c.base + 0.55, r.Bt, 0xb8a080, false); // quai sud
    for (let k = -3; k <= 3; k++) { bx(S, sx + k * 8 - 0.25, c.base + 0.55, hz1 + 4.6, sx + k * 8 + 0.25, c.base + 4.2, hz1 + 5.1, 0x5a4034, false); bx(S, sx + k * 8 - 0.25, c.base + 0.55, r.Bt - 1.6, sx + k * 8 + 0.25, c.base + 4.2, r.Bt - 1.1, 0x5a4034, false); }
    bx(S, sx - 28, c.base + 4.2, hz1 + 3.6, sx + 28, c.base + 4.6, hz1 + 6, V.roofCol(c, 0.1), false); bx(S, sx - 28, c.base + 4.2, r.Bt - 2.4, sx + 28, c.base + 4.6, r.Bt, V.roofCol(c, 0.1), false);
    for (let k = -3; k <= 3; k++) { bx(S, sx + k * 8 - 1, c.base + 0.55, hz1 + 2.5, sx + k * 8 + 1, c.base + 1, hz1 + 3, 0x7a5a3a, false); }
  }

  /* ---- aéroport ---- */
  function airport(S, B, a, lod) {
    const cb = S.cb, y = a.y + 0.12, x0 = a.x - 650, x1 = a.x + 650;
    flat(B, cb, x0, a.rwz - 22, x1, a.rwz + 22, y, 0x4e4238);
    flat(B, cb, x0, a.twz - 9, x1, a.twz + 9, y, 0x5a4c40);
    flat(B, cb, a.x - 150, a.twz + 9, a.x + 150, a.term.z0 - 6, y, 0x625448); // aire de trafic
    flat(B, cb, a.x - 20, a.rwz + 22, a.x + 20, a.twz - 9, y, 0x5a4c40);
    flat(B, cb, x0 + 80, a.rwz - 0.4, x1 - 80, a.rwz + 0.4, y + 0.02, 0xf0e4c8);
    if (lod === 0) {
      for (let x = Math.ceil(Math.max(x0 + 100, cb.x0) / 40) * 40; x < Math.min(x1 - 100, cb.x1); x += 40) flat(B, cb, x, a.rwz - 0.4, x + 18, a.rwz + 0.4, y + 0.03, 0xf0e4c8);
      for (const e of [x0 + 12, x1 - 36]) for (let k = -8; k <= 8; k++) flat(B, cb, e, a.rwz + k * 2.4 - 0.5, e + 24, a.rwz + k * 2.4 + 0.5, y + 0.03, 0xf0e4c8);
      flat(B, cb, a.x - 150, a.twz + 14, a.x + 150, a.twz + 14.4, y + 0.03, 0xe8b838);
      for (let x = Math.ceil(Math.max(x0, cb.x0) / 60) * 60; x < Math.min(x1, cb.x1); x += 60) for (const z of [a.rwz - 24, a.rwz + 24]) bx(S, x - 0.15, y, z - 0.15, x + 0.15, y + 0.7, z + 0.15, 0xffb040, false);
    }
    const t = a.term, S2 = S;
    bx(S2, t.x0, y, t.z0, t.x1, y + 12, t.z1, 0xd8c09a, true);
    bx(S2, t.x0 - 6, y + 12, t.z0 - 14, t.x1 + 6, y + 13.2, t.z1 + 4, 0x8a5a38, false);
    bx(S2, t.x0 + 4, y + 1.2, t.z0 - 0.3, t.x1 - 4, y + 8, t.z0 + 0.1, 0x8a6a3a, false); // verrière chaude
    for (let k = -2; k <= 2; k++) { bx(S2, a.x + k * 36 - 0.3, y, t.z0 - 14, a.x + k * 36 + 0.3, y + 12, t.z0 - 13.4, 0x6a4a34, false); }
    bx(S2, a.x + 160, y, a.twz + 100, a.x + 166, y + 24, a.twz + 106, 0xc9a478, true); bx(S2, a.x + 157, y + 24, a.twz + 97, a.x + 169, y + 28.5, a.twz + 109, 0x9a7048, false);
    bx(S2, a.x + 156, y + 28.5, a.twz + 96, a.x + 170, y + 29.4, a.twz + 110, 0x6a4a34, false); cyl(S2, a.x + 163, y + 29.4, a.twz + 103, 0.05, 0.1, 6, 0xe8a040, 5);
    for (let k = 0; k < 3; k++) bx(S2, a.x - 380 + k * 70, y, a.twz + 70, a.x - 330 + k * 70, y + 12, a.twz + 130, 0xb89870, true), roof(S2, a.x - 380 + k * 70, a.twz + 70, a.x - 330 + k * 70, a.twz + 130, y + 12, 5, 0x8a5238);
    for (let k = -3; k <= 3; k++) bx(S2, a.x + k * 26 - 6, y, a.term.z1 + 6, a.x + k * 26 + 6, y + 0.08, a.term.z1 + 26, 0x6a5848, false); // stationnement
  }

  /* ---- port ---- */
  function port(S, B, p, lod) {
    const cb = S.cb, y = 1.0, x0 = p.x - 130, x1 = p.x + 130, zq = p.z + 6;
    flat(B, cb, x0, p.z - 150, x1, zq, y, 0x6e5e4a);
    bx(S, x0, -4, zq, x1, y, zq + 24, 0x9a8466, false); // mur de quai
    bx(S, x0, y, zq + 22, x1, y + 0.4, zq + 24, 0x7a644c, false);
    bx(S, p.x + 18, -4, zq + 24, p.x + 30, y, zq + 150, 0x9a8466, false); // jetée
    for (let z = p.z + 40; z < zq + 150; z += 14) bx(S, p.x + 17.5, y, z, p.x + 18.3, y + 3.6, z + 0.5, 0x3a2a20, false);
    // entrepôts
    for (let k = 0; k < 4; k++) {
      const wx = p.x - 120 + k * 62, wz = p.z - 140;
      bx(S, wx, y, wz, wx + 52, y + 9, wz + 34, k % 2 ? 0xc9a478 : 0xb88a60, true);
      roof(S, wx, wz, wx + 52, wz + 34, y + 9, 3.4, V.roofCol(p.c, k * 0.3));
    }
    // conteneurs (couleurs chaudes)
    const cc = [0xb8462a, 0xd89038, 0x9a6a38, 0xc8703a, 0x8a4a30, 0xe0b050];
    for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) { const cx = p.x - 110 + a * 18, cz = p.z - 90 + b * 9, n = 1 + ((a * 7 + b * 3) % 3); for (let l = 0; l < n; l++) bx(S, cx, y + l * 2.6, cz, cx + 12.2, y + (l + 1) * 2.6, cz + 2.5, cc[(a * 3 + b + l) % cc.length], false); }
    // grues portiques
    for (const gx of [p.x - 70, p.x + 60]) {
      for (const dx of [0, 11]) { bx(S, gx + dx, y, zq + 2, gx + dx + 1, y + 24, zq + 3, 0xb8581e, false); bx(S, gx + dx, y, zq + 16, gx + dx + 1, y + 24, zq + 17, 0xb8581e, false); }
      bx(S, gx - 0.5, y + 24, zq + 1, gx + 12.5, y + 25.4, zq + 18, 0xc86a28, false); bx(S, gx - 0.3, y + 24, zq + 17, gx + 0.8, y + 25.2, zq + 54, 0xc86a28, false);
    }
    bx(S, p.x - 30, y, p.z - 52, p.x + 30, y + 7, p.z - 36, 0xd8b88c, true); roof(S, p.x - 30, p.z - 52, p.x + 30, p.z - 36, y + 7, 2.4, V.roofCol(p.c, 0.7)); // capitainerie
    bx(S, p.x + 40, y + 7, p.z - 48, p.x + 44, y + 17, p.z - 44, 0xc9a478, false);
  }
})();
