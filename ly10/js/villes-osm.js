/* LY10 — villes au plan réel : rues, bâtiments, parcs, eau et voies ferrées tirés d'OpenStreetMap.
   Données © contributeurs OpenStreetMap, licence ODbL 1.0 (openstreetmap.org/copyright),
   converties hors ligne par tools/osm2ly.js en data/osm/<ville>.json (noms de lieux non repris : villes parodiques).
   Remplace la grille de la ville parodique : relief (colline, plateau, lit des rivières), sol par nature (pavés, pelouses,
   bois, parkings), rues drapées (trottoirs, bordures, carrefours arrondis, passages piétons, lignes), ponts, quais,
   bâtiments extrudés (toits à deux pans, en croupe ou plats, fenêtres éclairées la nuit, collisions), arbres et mobilier Sculta. */
(function () {
  'use strict';
  const V = LY.villes, VM = LY.villesMonde; if (!V || !VM) return;
  const T3 = THREE, O = LY.villesOsm = { data: {}, keys: ['namuse', 'parisse'] };
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hs = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const CC = {}; const col = (h) => CC[h] || (CC[h] = new T3.Color(h).multiplyScalar(0.62));
  const low = () => LY.gfx && (LY.gfx.level === 'bas' || LY.gfx.level === 'moyen');
  VM.wait = true;
  let home = null, loaded = false;
  Promise.all(O.keys.map((k) => fetch('data/osm/' + k + '.json').then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) O.data[k] = d; }).catch(() => {})))
    .then(() => { loaded = true; init(); });

  const attach0 = V.attach;
  V.attach = function (R) {
    const r = attach0.apply(this, arguments);
    if (R.home) { home = R; for (const c of R.cities) if (c.parody && O.keys.includes(c.parody)) c.osmPending = true; init(); }
    return r;
  };
  const reserved0 = V.reserved;
  V.reserved = function (c, i, j) { return c.osm || c.osmPending ? 'osm' : reserved0.call(this, c, i, j); };

  function init() {
    if (!loaded || !home || O.done) return; O.done = true;
    const R = home;
    for (const c of R.cities) {
      if (!c.osmPending) continue; delete c.osmPending;
      const D = O.data[c.parody];
      if (D) try { setup(R, c, D); } catch (e) { console.warn('LY10 villes-osm :', e); c.osm = null; }
      if (c.vm && c.vm.grp && c.vm.grp.parent) c.vm.grp.parent.remove(c.vm.grp);
      c.vm = null;
    }
    VM.wait = false; if (R.rebuild) R.rebuild();
  }

  /* ---------------- outils géométriques ---------------- */
  const area = (p) => { let a = 0; for (let k = 0, n = p.length; k < n; k++) { const q = p[k], r = p[(k + 1) % n]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; };
  const convex = (p) => { let s = 0; for (let k = 0, n = p.length; k < n; k++) { const a = p[k], b = p[(k + 1) % n], c = p[(k + 2) % n]; const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(z) < 1e-6) continue; if (!s) s = Math.sign(z); else if (Math.sign(z) !== s) return false; } return true; };
  const inPoly = (p, x, z) => { let c = false; for (let k = 0, n = p.length, j = n - 1; k < n; j = k++) { const a = p[k], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  function quadO(B, a, b, c, d, cl, uv, rx, ry, rz) { // quad orienté vers (rx, ry, rz)
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * rx + ny * ry + nz * rz >= 0) B.quad(a, b, c, d, cl, uv);
    else B.quad(a, d, c, b, cl, uv && [uv[0], uv[1], uv[6], uv[7], uv[4], uv[5], uv[2], uv[3]]);
  }
  function triO(B, a, b, c, cl, rx, ry, rz) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (nx * rx + ny * ry + nz * rz >= 0) B._tri(a, b, c, nx, ny, nz, cl); else B._tri(a, c, b, -nx, -ny, -nz, cl);
  }
  const upQ = (B, a, b, c, d, cl) => quadO(B, a, b, c, d, cl, null, 0, 1, 0);

  /* ---------------- préparation d'une ville ---------------- */
  function setup(R, c, D) {
    const cx = c.x, cz = c.z, base = c.base, rr = c.r, E = (D.r || 1100) + 60;
    const pts = (a, k) => { const o = []; for (let i = k; i + 1 < a.length; i += 2) o.push([cx + a[i] / 2, cz + a[i + 1] / 2]); return o; };
    const ring = (a, k) => { const p = pts(a, k); if (p.length > 2) { const f = p[0], l = p[p.length - 1]; if (Math.hypot(f[0] - l[0], f[1] - l[1]) < 0.3) p.pop(); } return p; };
    const water = D.wa.map((a) => ring(a, 0)).filter((p) => p.length > 2);
    const roads = D.rd.map((a) => ({ cls: a[0], w: Math.max(2, a[1] / 2), p: pts(a, 2) })).filter((r) => r.p.length > 1);
    const blds = D.bd.map((a) => ({ h: a[0] / 2, lv: a[1], ty: a[2], p: ring(a, 3) })).filter((b) => b.p.length > 2);
    const parks = D.pk.map((a) => ({ k: a[0], p: ring(a, 1) })).filter((q) => q.p.length > 2);
    const rails = (D.rl || []).map((a) => pts(a, 0)).filter((p) => p.length > 1);

    /* rasters : 4 m (eau, distance à l'eau, relief, ponts, emprise des rues) et 8 m (nature du sol) */
    const G = 4, N = Math.ceil(2 * E / G), X0 = cx - E, Z0 = cz - E, NN = N * N;
    const fill = (poly, A, n, g, val) => {
      let zmin = Infinity, zmax = -Infinity; for (const q of poly) { if (q[1] < zmin) zmin = q[1]; if (q[1] > zmax) zmax = q[1]; }
      const j0 = Math.max(0, Math.floor((zmin - Z0) / g)), j1 = Math.min(n - 1, Math.ceil((zmax - Z0) / g)), xs = [];
      for (let j = j0; j <= j1; j++) {
        const z = Z0 + (j + 0.5) * g; xs.length = 0;
        for (let k = 0, m = poly.length; k < m; k++) { const a = poly[k], b = poly[(k + 1) % m]; if ((a[1] <= z) !== (b[1] <= z)) xs.push(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) { const i0 = Math.max(0, Math.ceil((xs[k] - X0) / g - 0.5)), i1 = Math.min(n - 1, Math.floor((xs[k + 1] - X0) / g - 0.5)); for (let i = i0; i <= i1; i++) A[j * n + i] = val; }
      }
    };
    const WM = new Uint8Array(NN); for (const p of water) fill(p, WM, N, G, 1);
    /* fleuve connu par sa seule ligne centrale (contour trop grand pour l'extrait) : on retrouve ses rives, de part et
       d'autre de la ligne, au premier bâtiment, parc ou quai qui longe l'eau */
    {
      const OB = new Uint8Array(NN), inG = (x, z) => { const i = Math.floor((x - X0) / G), j = Math.floor((z - Z0) / G); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
      let lits = (D.wl || []).filter((a) => a[0] >= 80).map((a) => pts(a, 1)).filter((l) => {
        let n = 0, w = 0; for (let k = 0; k + 1 < l.length; k++) for (let s = 0; s < 8; s++) { const q = inG(l[k][0] + (l[k + 1][0] - l[k][0]) * s / 8, l[k][1] + (l[k + 1][1] - l[k][1]) * s / 8); if (q >= 0) { n++; w += WM[q]; } }
        return n && w < n * 0.5;
      });
      for (let ok = true; ok;) { // tronçons bout à bout : une seule rivière
        ok = false;
        for (let i = 0; i < lits.length && !ok; i++) for (let j = 0; j < lits.length && !ok; j++) if (i !== j) {
          const e = lits[i][lits[i].length - 1], f = lits[j][0]; if (Math.hypot(e[0] - f[0], e[1] - f[1]) > 1) continue;
          lits[i] = lits[i].concat(lits[j].slice(1)); lits.splice(j, 1); ok = true;
        }
      }
      lits = lits.filter((l) => { let L = 0; for (let k = 1; k < l.length; k++) L += Math.hypot(l[k][0] - l[k - 1][0], l[k][1] - l[k - 1][1]); return L > 200; });
      if (lits.length) {
        for (const b of blds) fill(b.p, OB, N, G, 1); for (const q of parks) fill(q.p, OB, N, G, 1);
        for (const l of lits) {
          const S0 = []; // points tous les 12 m, normale lissée
          for (let k = 0; k + 1 < l.length; k++) { const a = l[k], b = l[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(L / 12)); for (let s = 0; s < m; s++) S0.push([a[0] + (b[0] - a[0]) * s / m, a[1] + (b[1] - a[1]) * s / m]); }
          S0.push(l[l.length - 1]);
          const n = S0.length, nor = S0.map((q, i) => { const a = S0[Math.max(0, i - 4)], b = S0[Math.min(n - 1, i + 4)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; });
          const pres = []; // rues qui longent le fleuve (les ponts le traversent)
          for (const r of roads) for (let k = 0; k + 1 < r.p.length; k++) pres.push([r.p[k], r.p[k + 1], r.w / 2]);
          const cote = (sg) => {
            const d = S0.map((q, i) => {
              const nx = nor[i][0] * sg, nz = nor[i][1] * sg; let m = 85;
              for (let t = 8; t < m; t += 2) { const k = inG(q[0] + nx * t, q[1] + nz * t); if (k >= 0 && OB[k]) m = t - 5; }
              for (const [a, b, hw] of pres) {
                const ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez); if (L < 1 || Math.abs((ex * nx + ez * nz) / L) > 0.5) continue;
                const D0 = nx * ez - nz * ex, ax = a[0] - q[0], az = a[1] - q[1], t = (ax * ez - az * ex) / D0, u = (ax * nz - az * nx) / D0;
                if (u >= 0 && u <= 1 && t > 12 && t - hw - 5 < m) m = t - hw - 5;
              }
              return m;
            });
            return d.map((v, i) => { const w = d.slice(Math.max(0, i - 3), i + 4).sort((a, b) => a - b); return Math.max(10, Math.min(v + 6, w[w.length >> 1])); }).map((v, i, A) => (A[Math.max(0, i - 1)] + v * 2 + A[Math.min(n - 1, i + 1)]) / 4);
          };
          const g = cote(1), h = cote(-1), poly = S0.map((q, i) => [q[0] + nor[i][0] * g[i], q[1] + nor[i][1] * g[i]]).concat(S0.map((q, i) => [q[0] - nor[i][0] * h[i], q[1] - nor[i][1] * h[i]]).reverse());
          water.push(poly); fill(poly, WM, N, G, 1);
        }
      }
    }
    const chamfer = (src) => { // distance (m) à la cellule de l'autre nature : eau → terre, terre → eau
      const Dm = new Float32Array(NN); for (let k = 0; k < NN; k++) Dm[k] = 1e9;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if ((i > 0 && src[k - 1] !== src[k]) || (i < N - 1 && src[k + 1] !== src[k]) || (j > 0 && src[k - N] !== src[k]) || (j < N - 1 && src[k + N] !== src[k])) Dm[k] = G / 2; }
      const a = G, b = G * 1.4142;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; let v = Dm[k]; if (i > 0) v = Math.min(v, Dm[k - 1] + a); if (j > 0) { v = Math.min(v, Dm[k - N] + a); if (i > 0) v = Math.min(v, Dm[k - N - 1] + b); if (i < N - 1) v = Math.min(v, Dm[k - N + 1] + b); } Dm[k] = v; }
      for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) { const k = j * N + i; let v = Dm[k]; if (i < N - 1) v = Math.min(v, Dm[k + 1] + a); if (j < N - 1) { v = Math.min(v, Dm[k + N] + a); if (i < N - 1) v = Math.min(v, Dm[k + N + 1] + b); if (i > 0) v = Math.min(v, Dm[k + N - 1] + b); } Dm[k] = v; }
      return Dm;
    };
    const DW = chamfer(WM);
    const cell = (x, z) => { const i = Math.floor((x - X0) / G), j = Math.floor((z - Z0) / G); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
    const isW = (x, z) => { const k = cell(x, z); return k >= 0 && WM[k] === 1; };
    const dW = (x, z) => { const k = cell(x, z); return k < 0 ? 1e9 : DW[k]; };
    const bil = (A, x, z) => { const fx = (x - X0) / G - 0.5, fz = (z - Z0) / G - 0.5; if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) return 0; const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i; return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + N] * (1 - u) + A[k + N + 1] * u) * v; };

    /* relief : éperon de la citadelle entre les deux rivières (Namuse) */
    const PROF = { // Pc : site du monument (aplani) ; A/T : éperon ; tel : téléphérique
      namuse: { A: [-650, 800], T: [150, 170], rA: 560, rT: 120, hA: 75, hT: 28, Pc: [-118, 314], tel: 1, clr: 30 },
      parisse: { Pc: [-630, -150], clr: 80, flat: 1 } }, prof = PROF[c.parody] || null, PAR = c.parody === 'parisse';
    const hill = (lx, lz) => {
      if (!prof || !prof.A) return 0;
      const { A, T } = prof, dx = T[0] - A[0], dz = T[1] - A[1], L2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((lx - A[0]) * dx + (lz - A[1]) * dz) / L2)), d = Math.hypot(lx - A[0] - t * dx, lz - A[1] - t * dz);
      const rad = prof.rA + (prof.rT - prof.rA) * t, h = prof.hA + (prof.hT - prof.hA) * t, u = Math.max(0, 1 - d / rad);
      return h * u * u * u * (u * (u * 6 - 15) + 10);
    };
    const fadeAt = (x, z) => 1 - sm(rr * 0.75, rr * 0.9, Math.hypot(x - cx, z - cz));
    const OFF = new Float32Array(NN);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = X0 + (i + 0.5) * G, z = Z0 + (j + 0.5) * G, f = fadeAt(x, z); if (f <= 0) continue;
      if (WM[k]) { OFF[k] = -3.2 * f * sm(0, 6, DW[k]); continue; }
      const lx = x - cx, lz = z - cz, hl = hill(lx, lz); if (hl <= 0) continue;
      OFF[k] = (hl + (hs(i >> 3, j >> 3, 5) - 0.5) * 2.5 * sm(5, 30, hl)) * sm(25, 160, DW[k]) * f;
    }
    let Pc = null, yPlat = base;
    if (prof) { // plateau de la citadelle : aplani sur 28 m, raccordé sur 55 m
      Pc = [cx + prof.Pc[0], cz + prof.Pc[1]]; const k0 = cell(Pc[0], Pc[1]), h0 = OFF[k0];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + (i + 0.5) * G, z = Z0 + (j + 0.5) * G, d = Math.hypot(x - Pc[0], z - Pc[1]); if (d > 55) continue; const k = j * N + i, w = 1 - sm(28, 55, d); OFF[k] = OFF[k] + (h0 - OFF[k]) * w; }
      yPlat = base + h0;
    }

    /* gare : la ligne réelle remplace la voie de la grille */
    let rail = null;
    const rz = []; for (const l of rails) for (const q of l) if (q[0] - cx > -450 && q[0] - cx < 120 && Math.abs(q[1] - cz) < 950) rz.push(q[1]);
    if (rz.length > 3 && c.rail) {
      rz.sort((a, b) => a - b); const zc = rz[rz.length >> 1];
      Object.assign(c.rail, { x0: cx - 450, x1: cx + 120, T: zc - 20, Bt: zc + 20, zc, y: base + 0.2, sx: cx - 160 });
      if (c.station) Object.assign(c.station, { x: cx - 160, z: zc });
      rail = c.rail;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + (i + 0.5) * G, z = Z0 + (j + 0.5) * G; if (x > rail.x0 - 30 && x < rail.x1 + 30 && z > rail.T - 30 && z < rail.Bt + 30) OFF[j * N + i] *= sm(0, 30, Math.max(rail.x0 - x, x - rail.x1, rail.T - z, z - rail.Bt)); }
    }
    const inRail = (x, z, m) => rail && x > rail.x0 - m && x < rail.x1 + m && z > rail.T - m && z < rail.Bt + m;

    /* téléphérique (Namuse) : de la ville basse, par-dessus la rivière, à la porte de la citadelle */
    let tel = null;
    if (Pc && prof.tel) {
      const mx = Pc[0], zTop = Pc[1] - 9.3; let z = Pc[1] - 30, zBank = null, zN = null;
      for (; z > Pc[1] - 600; z -= 2) { if (isW(mx, z)) { if (zBank === null) zBank = z + 2; } else if (zBank !== null) { zN = z; break; } }
      if (zBank !== null && zN !== null) tel = { mx, zTop, zP: zBank + 4, zLow: zN - 14 };
    }
    const inTel = (x, z, m) => tel && Math.abs(x - tel.mx) < 9 + m && z > tel.zLow - 14 - m && z < tel.zTop + m;

    const f0 = R.flatH;
    R.flatH = function (x, z, h) { h = f0 ? f0(x, z, h) : h; if (Math.abs(x - cx) < E && Math.abs(z - cz) < E) h += bil(OFF, x, z); return h; };
    const hAt = R.h;
    if (tel) { // couloir dégagé sous le câble : la pente reste sous la ligne
      tel.yL = hAt(tel.mx, tel.zLow); tel.yM = yPlat - 17.6; tel.yTop = tel.yM + 18.1;
      const zA = tel.zLow, zB = tel.zTop, yA = tel.yL + 4.9, yB = tel.yTop + 4.9;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = X0 + (i + 0.5) * G, z = Z0 + (j + 0.5) * G, dx = Math.abs(x - tel.mx); if (dx > 34 || z < zA || z > zB - 30) continue;
        const k = j * N + i, lim = yA + (yB - yA) * (z - zA) / (zB - zA) - 8 - base, w = 1 - sm(8, 34, dx); if (OFF[k] > lim) OFF[k] = OFF[k] + (lim - OFF[k]) * w;
      }
    }

    /* ponts : une rue sur l'eau (ou à moins de 30 m) monte en tablier */
    const BR = new Float32Array(NN);
    for (const r of roads) if (r.cls <= 5) for (let k = 0; k + 1 < r.p.length; k++) {
      const a = r.p[k], b = r.p[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 2), rw = r.w / 2 + 1.5;
      for (let s = 0; s <= n; s++) {
        const x = a[0] + (b[0] - a[0]) * s / n, z = a[1] + (b[1] - a[1]) * s / n, kc = cell(x, z); if (kc < 0) continue;
        const v = WM[kc] ? 1 : sm(30, 0, DW[kc]); if (v <= 0) continue;
        const i0 = Math.floor((x - rw - X0) / G), i1 = Math.floor((x + rw - X0) / G), j0 = Math.floor((z - rw - Z0) / G), j1 = Math.floor((z + rw - Z0) / G);
        for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) if (BR[j * N + i] < v) BR[j * N + i] = v;
      }
    }
    const DECK = 2.6, rh = (x, z) => Math.max(hAt(x, z), base + DECK * bil(BR, x, z));
    const brAt = (x, z) => bil(BR, x, z);

    /* emprise des rues (arbres, mobilier) et nature du sol (8 m) */
    const vie = LY.VillesVie ? LY.VillesVie.preparer({ roads, blds, isW, X0, Z0, E }) : null;   // stationnement, trottoirs (villes-vie.js) : avant l'emprise des rues
    const RM = new Uint8Array(NN);
    for (const r of roads) if (r.cls <= 5) for (let k = 0; k + 1 < r.p.length; k++) {
      const a = r.p[k], b = r.p[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 2), rw = r.w / 2 + 2.5;
      for (let s = 0; s <= n; s++) { const x = a[0] + (b[0] - a[0]) * s / n, z = a[1] + (b[1] - a[1]) * s / n; for (let dj = -rw; dj <= rw; dj += G) for (let di = -rw; di <= rw; di += G) { const kc = cell(x + di, z + dj); if (kc >= 0) RM[kc] = 1; } }
    }
    const G2 = 8, N2 = Math.ceil(2 * E / G2), CL = new Uint8Array(N2 * N2);
    const fill2 = (poly, val) => { // même balayage, grille 8 m
      let zmin = Infinity, zmax = -Infinity; for (const q of poly) { if (q[1] < zmin) zmin = q[1]; if (q[1] > zmax) zmax = q[1]; }
      const j0 = Math.max(0, Math.floor((zmin - Z0) / G2)), j1 = Math.min(N2 - 1, Math.ceil((zmax - Z0) / G2)), xs = [];
      for (let j = j0; j <= j1; j++) { const z = Z0 + (j + 0.5) * G2; xs.length = 0; for (let k = 0, m = poly.length; k < m; k++) { const a = poly[k], b = poly[(k + 1) % m]; if ((a[1] <= z) !== (b[1] <= z)) xs.push(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) { const i0 = Math.max(0, Math.ceil((xs[k] - X0) / G2 - 0.5)), i1 = Math.min(N2 - 1, Math.floor((xs[k + 1] - X0) / G2 - 0.5)); for (let i = i0; i <= i1; i++) CL[j * N2 + i] = val; } }
    };
    const ORDER = [[2, 3], [1, 2], [0, 1], [4, 5], [3, 4]]; // bois, pelouse, parc, parking, place
    for (const [k, v] of ORDER) for (const q of parks) if (q.k === k) fill2(q.p, v);
    const cls8 = (x, z) => { const i = Math.floor((x - X0) / G2), j = Math.floor((z - Z0) / G2); return i < 0 || j < 0 || i >= N2 || j >= N2 ? 0 : CL[j * N2 + i]; };
    const GC = { pave: col(0x6c655b), pave2: col(0x665f56), parc: col(0x5d7a3a), herbe: col(0x6f8a44), bois: col(0x3f5a2a), place: col(0x72695d), parking: col(0x4c4c4e), boue: col(0x5a5040), coteau: col(0x667a3c), roc: col(0x6e685e) };
    const g0 = R.groundCol, tc = new T3.Color();
    R.groundCol = function (x, z, h, slope, out) {
      if (g0) g0(x, z, h, slope, out);
      const d = Math.hypot(x - cx, z - cz); if (d > rr * 1.25) return;
      const k = cls8(x, z), kc = cell(x, z);
      if (kc >= 0 && WM[kc]) tc.copy(GC.boue);
      else if (k === 1) tc.copy(GC.parc); else if (k === 2) tc.copy(GC.herbe); else if (k === 3) tc.copy(GC.bois); else if (k === 4) tc.copy(GC.place); else if (k === 5) tc.copy(GC.parking);
      else if (h - base > 3) tc.copy(GC.coteau).lerp(GC.bois, hs(x >> 4, z >> 4, 2) * 0.5);
      else tc.copy(GC.pave).lerp(GC.pave2, hs(x >> 3, z >> 3, 1));
      if (slope > 0.45) tc.lerp(GC.roc, Math.min(1, (slope - 0.45) * 2.2));
      out.lerp(tc, 1 - sm(rr * 0.95, rr * 1.25, d));
    };

    /* ---- rues : décalages en onglet, carrefours ---- */
    const CH = 400, bucket = new Map(), put = (x, z, it) => { const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); let b = bucket.get(k); if (!b) bucket.set(k, (b = { rd: [], bd: [], j: [], q: [], rl: [], e: [] })); b[it.t].push(it); };
    for (const r of roads) {
      const p = r.p, n = p.length; r.m = [];
      for (let k = 0; k < n; k++) {
        const a = p[Math.max(0, k - 1)], b = p[Math.min(n - 1, k + 1)], q = p[k];
        let d1x = q[0] - a[0], d1z = q[1] - a[1], d2x = b[0] - q[0], d2z = b[1] - q[1];
        const l1 = Math.hypot(d1x, d1z) || 1, l2 = Math.hypot(d2x, d2z) || 1; d1x /= l1; d1z /= l1; d2x /= l2; d2z /= l2;
        if (k === 0) { d1x = d2x; d1z = d2z; } if (k === n - 1) { d2x = d1x; d2z = d1z; }
        let tx = d1x + d2x, tz = d1z + d2z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const cs = Math.max(0.5, tx * d2x + tz * d2z); r.m.push([-tz / cs, tx / cs]);
      }
      for (let k = 0; k + 1 < n; k++) { const mx = (p[k][0] + p[k + 1][0]) / 2, mz = (p[k][1] + p[k + 1][1]) / 2; if (inRail(mx, mz, 2)) continue; put(mx, mz, { t: 'rd', r, k }); }
    }
    const nodes = new Map();
    for (const r of roads) { if (r.cls > 5) continue; r.p.forEach((q, k) => { const key = Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2); let o = nodes.get(key); if (!o) nodes.set(key, (o = { x: q[0], z: q[1], arms: [], w: 0, cls: 9 })); if (k > 0) o.arms.push([r, k, -1]); if (k < r.p.length - 1) o.arms.push([r, k, 1]); o.w = Math.max(o.w, r.w); o.cls = Math.min(o.cls, r.cls); }); }
    /* bouts de chaussée : un seul bras carrossable. Suite piétonne → seuil pavé et bornes ; sinon impasse arrondie */
    for (const o of nodes.values()) {
      const V = o.arms.filter((a) => a[0].cls >= 1 && a[0].cls <= 4); if (V.length !== 1 || o.arms.some((a) => a[0].cls < 1)) continue;
      if (Math.abs(o.x - cx) > E - 66 || Math.abs(o.z - cz) > E - 66 || inRail(o.x, o.z, 4) || brAt(o.x, o.z) > 0 || isW(o.x, o.z)) continue;
      const [r, k, dir] = V[0], q = r.p[k + dir], l = Math.hypot(q[0] - o.x, q[1] - o.z) || 1, dx = (q[0] - o.x) / l, dz = (q[1] - o.z) / l;
      if (k === 0) r.f0 = 1; else r.f1 = 1;
      o.t = 'e'; o.fin = { hw: r.w / 2, dx, dz, pieton: o.arms.length > 1 || cls8(o.x - dx * 4, o.z - dz * 4) === 4 }; put(o.x, o.z, o);
    }
    for (const o of nodes.values()) if (!o.fin && o.arms.length >= 3 && !inRail(o.x, o.z, 2)) put(o.x, o.z, Object.assign(o, { t: 'j' }));
    for (const l of rails) for (let k = 0; k + 1 < l.length; k++) { const mx = (l[k][0] + l[k + 1][0]) / 2, mz = (l[k][1] + l[k + 1][1]) / 2; if (!inRail(mx, mz, 4)) put(mx, mz, { t: 'rl', a: l[k], b: l[k + 1] }); }

    /* ---- bâtiments ---- */
    const PWALLS = [0xece6d8, 0xe2d0a8, 0xc8c0b0, 0xe6d8b8, 0xd2be9c, 0xd8d2c6]; // calcaire blanc, blond, gris, ravalé ou patiné : la teinte change d'un immeuble à l'autre
    const WALLS = [0x8a4a36, 0x9a5a40, 0x7c4232, 0x8e5038, 0xb8b2a4, 0xafa694, 0x5a6068, 0x646a70, 0xc8bca8, 0xbeb29c];
    const ekey = (a, b) => { const p = Math.round(a[0] * 4) + ':' + Math.round(a[1] * 4), q = Math.round(b[0] * 4) + ':' + Math.round(b[1] * 4); return p < q ? p + '|' + q : q + '|' + p; };
    const edges = new Map(), keep = [], tous = [], nE = new Map();
    for (const b of blds) b.p.forEach((q, k) => { const e = ekey(q, b.p[(k + 1) % b.p.length]); nE.set(e, (nE.get(e) || 0) + 1); });
    for (const b of blds) {
      let A = area(b.p); if (Math.abs(A) < 12) continue; if (A < 0) { b.p.reverse(); A = -A; }
      let sx = 0, sz = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const q of b.p) { sx += q[0]; sz += q[1]; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
      b.cx = sx / b.p.length; b.cz = sz / b.p.length; Object.assign(b, { A, x0, x1, z0, z1 });
      if (inRail(b.cx, b.cz, 3) || inTel(b.cx, b.cz, 4) || (Pc && Math.hypot(b.cx - Pc[0], b.cz - Pc[1]) < prof.clr) || isW(b.cx, b.cz)) continue;
      if (tel && Math.hypot(b.cx - tel.mx, b.cz - tel.zP) < 10) continue;
      let yb = hAt(b.cx, b.cz); for (const q of b.p) yb = Math.min(yb, hAt(q[0], q[1])); b.yb = Math.max(yb, base);
      b.e = b.p.map((q, k) => ekey(q, b.p[(k + 1) % b.p.length]));
      const inconnu = !b.lv && b.ty <= 1 && b.h === 11; // hauteur absente des données : valeur par défaut du convertisseur
      if (inconnu && b.A < 130 && !b.e.some((k) => nE.get(k) > 1)) { b.pav = 1; b.h = b.A < 45 ? 2.9 : 3.3 + hs(b.cx, b.cz, 9) * 0.5; } // petit volume isolé (kiosque, loge de gardien) : un seul niveau, toit bas
      else if (inconnu && PAR && b.ty === 0) b.h = 19 + Math.floor(hs(b.cx, b.cz, 9) * 3) * 1.6; // immeubles de 6 à 7 niveaux
      b.top = b.yb + Math.max(2.8, b.h);
      if (b.ty === 3 && b.h > 18) { b.dome = b.top; b.top = b.yb + Math.min(16, b.h * 0.4); }
      const r = hs(b.cx * 0.13, b.cz * 0.17, 3);
      b.wc = b.ty === 3 ? 0xb8b0a0 : b.ty === 5 ? 0x8a8680 : b.ty === 6 ? 0x9a948a : b.ty === 8 ? 0x6a6e70 : (PAR ? PWALLS : WALLS)[Math.floor(r * (PAR ? PWALLS : WALLS).length)];
      if (PAR && !b.pav && b.ty !== 3 && b.ty !== 5 && b.ty !== 6) { b.mans = 1; b.rc = hs(b.cx, b.cz, 4) < 0.6 ? 0x7a8088 : 0x5c646e; b.wc = b.ty === 8 ? 0xb4aa96 : b.wc; } // calcaire, mansardes zinc / ardoise
      if (!b.mans) b.rc = b.ty === 5 || b.ty === 6 || b.A > 900 ? 0x45474a : hs(b.cz, b.cx, 7) < 0.25 ? 0x7a3a28 : 0x2e3238;
      b.cv = convex(b.p);
      tous.push(b);
    }
    /* Corps superposés : dans les relevés, un même immeuble peut être décrit par son contour ET par ses parties, posés sur la même
       emprise. L'arête commune y est parcourue dans le MÊME sens ; entre deux voisins mitoyens elle l'est en sens inverse. */
    const dansB = (b, q) => q.x0 >= b.x0 - 0.3 && q.x1 <= b.x1 + 0.3 && q.z0 >= b.z0 - 0.3 && q.z1 <= b.z1 + 0.3 && inPoly(b.p, q.cx, q.cz) && q.p.every((v, k) => { const w = q.p[(k + 1) % q.p.length]; return inPoly(b.p, v[0] * 0.98 + q.cx * 0.02, v[1] * 0.98 + q.cz * 0.02) && inPoly(b.p, (v[0] + w[0]) * 0.49 + q.cx * 0.02, (v[1] + w[1]) * 0.49 + q.cz * 0.02); });
    const casier = new Map(), kc = (x, z) => Math.floor(x / 60) + ',' + Math.floor(z / 60);
    for (const b of tous) { const k = kc(b.cx, b.cz), l = casier.get(k); if (l) l.push(b); else casier.set(k, [b]); }
    for (const b of [...tous].sort((p, q) => q.A - p.A)) {
      if (b.ty === 3) continue; const dd = [];
      for (let i = Math.floor(b.x0 / 60); i <= Math.floor(b.x1 / 60); i++) for (let j = Math.floor(b.z0 / 60); j <= Math.floor(b.z1 / 60); j++) for (const q of casier.get(i + ',' + j) || []) if (q !== b && !q.cache && (q.A < b.A || (q.A === b.A && q.top < b.top)) && dansB(b, q)) dd.push(q);
      if (!dd.length) continue;
      let som = 0; for (const q of dd) som += q.A;
      if (som > b.A * 0.7) b.cache = 1; // les parties décrivent tout l'immeuble : le contour ferait double emploi
      else for (const q of dd) if (q.top <= b.top + 0.4) q.cache = 1; // partie entièrement noyée dans le corps
    }
    for (const b of tous) {
      if (b.cache) continue;
      b.p.forEach((q, i) => { const w = b.p[(i + 1) % b.p.length], k = b.e[i], o = { b, d: q[0] < w[0] || (q[0] === w[0] && q[1] < w[1]) }, l = edges.get(k); if (l) l.push(o); else edges.set(k, [o]); });
      keep.push(b); put(b.cx, b.cz, { t: 'bd', b });
    }
    // mur de chaque arête : null = plein mur depuis le sol, nombre = mur au-dessus du voisin mitoyen, false = pas de mur
    keep.forEach((b, i) => { b.i = i; });
    for (const b of keep) b.eb = b.e.map((k, i) => {
      const l = edges.get(k); if (l.length < 2) return null; const d = l.find((o) => o.b === b).d; let mit = -1, sup = false;
      for (const o of l) { const q = o.b; if (q === b) continue; if (o.d !== d) mit = Math.max(mit, q.top); else if (q.top > b.top + 0.05 || (q.top > b.top - 0.05 && q.i < b.i)) sup = true; }
      if (sup) return false; if (mit < 0) return null; return b.top > mit + 0.4 ? mit : false;
    });

    /* ---- quais : bords de l'eau, hors bordure de découpe et ponts ---- */
    const lim = E - 61.5;
    for (const p of water) for (let k = 0, n = p.length; k < n; k++) {
      const a = p[k], b = p[(k + 1) % n];
      if ((Math.abs(a[0] - cx) > lim && Math.abs(b[0] - cx) > lim) || (Math.abs(a[1] - cz) > lim && Math.abs(b[1] - cz) > lim)) continue;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(l / 3));
      for (let s = 0; s < m; s++) {
        const q0 = [a[0] + (b[0] - a[0]) * s / m, a[1] + (b[1] - a[1]) * s / m], q1 = [a[0] + (b[0] - a[0]) * (s + 1) / m, a[1] + (b[1] - a[1]) * (s + 1) / m];
        const mx = (q0[0] + q1[0]) / 2, mz = (q0[1] + q1[1]) / 2; if (fadeAt(mx, mz) < 0.6 || brAt(mx, mz) > 0.6) continue; put(mx, mz, { t: 'q', a: q0, b: q1 });
      }
    }

    /* place d'arrivée : la plus grande place piétonne près du centre, au sec */
    let best = null;
    for (const q of parks) if (q.k === 3) { const A = Math.abs(area(q.p)); let sx = 0, sz = 0; for (const v of q.p) { sx += v[0]; sz += v[1]; } sx /= q.p.length; sz /= q.p.length; if (Math.hypot(sx - cx, sz - cz) < 600 && inPoly(q.p, sx, sz) && !isW(sx, sz) && (!best || A > best.A)) best = { A, x: sx, z: sz }; }
    let pz = null; if (!best) for (const r of roads) if (r.cls <= 3 && r.w >= 6) for (const v of r.p) { if (isW(v[0], v[1]) || inRail(v[0], v[1], 6)) continue; const d = Math.hypot(v[0] - cx, v[1] - (cz - 120)); if (!pz || d < pz.d) pz = { d, x: v[0], z: v[1] }; }
    c.plaza = best ? { x: best.x, z: best.z } : pz ? { x: pz.x, z: pz.z } : { x: cx, z: cz - 120 };

    /* données converties exposées pour les cartes (coordonnées monde x, z) */
    const PKT = ['parc', 'herbe', 'bois', 'place', 'parking'], hx = (v) => '#' + (v >>> 0).toString(16).padStart(6, '0');
    (LY.osm = LY.osm || {})[c.parody] = {
      routes: roads.map((r) => ({ cls: r.cls, w: r.w, p: r.p })), parcs: parks.map((q) => ({ type: PKT[q.k] || 'herbe', p: q.p })),
      eau: water, rails, bati: keep.map((b) => ({ p: b.p, h: b.h, col: hx(b.wc), toit: hx(b.rc) })), centre: [cx, cz], rayon: E,
    };
    if (LY.Mat) LY.Mat.villes.push({ x: cx, z: cz, r: rr * 0.95 });
    c.osm = { vie, bucket, rh, brAt, hAt, base, Pc, yPlat, tel, rail, keep, parks, roads, water, WM, DW, RM, N, G, X0, Z0, E, cls8, cell, isW, dW, inRail, inTel, fadeAt, rr };
    (LY.mursOSM = LY.mursOSM || new Map()).set(c, murs(keep));
  }

  /* ---------------- dessin d'un morceau de région ---------------- */
  const ASPH0 = col(0x2c2c2e), SIDE = col(0x6a655e), CURB = col(0x56524c), ASPH = ASPH0, ASPH2 = ASPH0, PAVE = col(0x72695d), PATH = col(0x7e7262), LINE = col(0xd8d6cc), BALL = col(0x6a5e52), RAILC = col(0x3a3430), PARA = col(0x8a8478), QUAI = col(0x6e6a62), SEUIL = col(0x6c655c), GRANIT = col(0x98938a), BORNE = col(0x2a2d30);
  let borneG = null;
  const chunk0 = V.chunk;
  V.chunk = function (R, cx0, cz0, CH, lod, B, FB, cols) {
    chunk0.call(this, R, cx0, cz0, CH, lod, B, FB, cols);
    if (!R.home) return;
    for (const c of R.cities) if (c.osm && Math.abs(c.x - (cx0 + CH / 2)) < c.osm.E + CH && Math.abs(c.z - (cz0 + CH / 2)) < c.osm.E + CH) drawOsm(c, c.osm, Math.floor(cx0 / CH) + ',' + Math.floor(cz0 / CH), lod, B, FB, cols);
  };

  function ribbon(B, S, a, b, ma, mb, hw, lift, cl, k) { // bande drapée de a à b, demi-largeur hw
    for (let s = 0; s < k; s++) {
      const t0 = s / k, t1 = (s + 1) / k;
      const p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
      const m0 = [ma[0] + (mb[0] - ma[0]) * t0, ma[1] + (mb[1] - ma[1]) * t0], m1 = [ma[0] + (mb[0] - ma[0]) * t1, ma[1] + (mb[1] - ma[1]) * t1];
      const P = (p, m, sg) => { const x = p[0] + m[0] * hw * sg, z = p[1] + m[1] * hw * sg; return [x, S.rh(x, z) + lift, z]; };
      upQ(B, P(p0, m0, 1), P(p1, m1, 1), P(p1, m1, -1), P(p0, m0, -1), cl);
    }
  }
  function subdiv(S, a, b, l) {
    if (S.brAt(a[0], a[1]) > 0 || S.brAt(b[0], b[1]) > 0) return Math.max(1, Math.ceil(l / 4));
    // écart au relief en quatre points : la bande dessinée doit rester à moins de 3 cm du sol, sinon elle recouvre les lumières posées dessus (bord net en travers de la rue)
    const ya = S.rh(a[0], a[1]), yb = S.rh(b[0], b[1]); let e = 0;
    for (const t of [0.2, 0.4, 0.6, 0.8]) e = Math.max(e, Math.abs(S.rh(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) - ya - (yb - ya) * t));
    return Math.max(1, Math.ceil(l / 40), Math.min(Math.ceil(l / 3), Math.ceil(Math.sqrt(e / 0.03))));
  }
  function disc(B, S, x, z, r, lift, cl, n) {
    const y0 = S.rh(x, z) + lift;
    for (let k = 0; k < n; k++) {
      const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, xa = x + Math.cos(a0) * r, za = z + Math.sin(a0) * r, xb = x + Math.cos(a1) * r, zb = z + Math.sin(a1) * r;
      triO(B, [x, y0, z], [xa, S.rh(xa, za) + lift, za], [xb, S.rh(xb, zb) + lift, zb], cl, 0, 1, 0);
    }
  }

  /* chaussées en polygones convexes, rangées par cases de 40 m : trottoirs et bordures sont découpés exactement par les chaussées
     voisines (sinon deux rubans de hauteurs presque égales se mélangent en dents de scie). */
  const ccw = (q) => { let A = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; A += a[0] * b[1] - b[0] * a[1]; } return A < 0 ? q.slice().reverse() : q; };
  const rond = (x, z, r, n) => { const q = []; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; q.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); } return q; };
  function chaussees(S) {
    if (S.ch) return S.ch;
    const G = S.ch = new Map(), add = (o) => {
      const q = o.q = ccw(o.q); o.x0 = Math.min(...q.map((v) => v[0])); o.x1 = Math.max(...q.map((v) => v[0])); o.z0 = Math.min(...q.map((v) => v[1])); o.z1 = Math.max(...q.map((v) => v[1]));
      for (let i = Math.floor(o.x0 / 40); i <= Math.floor(o.x1 / 40); i++) for (let j = Math.floor(o.z0 / 40); j <= Math.floor(o.z1 / 40); j++) { const k = i + ',' + j, L = G.get(k); if (L) L.push(o); else G.set(k, [o]); }
    };
    for (const bk of S.bucket.values()) {
      for (const it of bk.rd) { const r = it.r, k = it.k; if (r.cls > 4) continue; const a = r.p[k], b = r.p[k + 1], ma = r.m[k], mb = r.m[k + 1], h = r.w / 2, P = (p, m, g) => [p[0] + m[0] * g, p[1] + m[1] * g]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue; add({ r, q: [P(a, ma, h), P(b, mb, h), P(b, mb, -h), P(a, ma, -h)] }); }
      for (const j of bk.j) if (j.cls <= 4) add({ j, r: null, q: rond(j.x, j.z, j.w / 2 + 0.6, 12) });
    }
    return G;
  }
  function pres(S, x0, x1, z0, z1, r) { // chaussées (autres que la rue r) dont la boîte touche celle donnée
    const G = chaussees(S), out = new Set();
    for (let i = Math.floor(x0 / 40); i <= Math.floor(x1 / 40); i++) for (let j = Math.floor(z0 / 40); j <= Math.floor(z1 / 40); j++) for (const o of G.get(i + ',' + j) || []) if (o.r !== r && o.x1 > x0 && o.x0 < x1 && o.z1 > z0 && o.z0 < z1) out.add(o);
    return out;
  }
  const dans = (q, x, z) => { for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; if ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false; } return true; };
  const surCh = (S, x, z, r) => { for (const o of pres(S, x - 0.1, x + 0.1, z - 0.1, z + 0.1, r)) if (dans(o.q, x, z)) return true; return false; };
  function moins(P, C) { // P convexe moins C convexe → morceaux convexes
    const out = [];
    for (let i = 0; i < C.length && P.length > 2; i++) {
      const a = C[i], b = C[(i + 1) % C.length], ex = b[0] - a[0], ez = b[1] - a[1], D = P.map((v) => ex * (v[1] - a[1]) - ez * (v[0] - a[0])), I = [], O = [];
      for (let k = 0; k < P.length; k++) {
        const n = (k + 1) % P.length, d = D[k], e = D[n]; (d >= 0 ? I : O).push(P[k]);
        if ((d >= 0) !== (e >= 0)) { const t = d / (d - e), v = [P[k][0] + (P[n][0] - P[k][0]) * t, P[k][1] + (P[n][1] - P[k][1]) * t]; I.push(v); O.push(v); }
      }
      if (O.length > 2) out.push(O); P = I;
    }
    return P.length > 2 ? out : null;   // null : C ne touche pas P
  }
  function decoupe(B, S, Q0, lift, cl, r) {
    let L = [ccw(Q0)]; const X = Q0.map((v) => v[0]), Z = Q0.map((v) => v[1]);
    for (const o of pres(S, Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z), r)) { const N = []; for (const q of L) { const m = moins(q, o.q); if (m) N.push(...m); else N.push(q); } L = N; if (!L.length || L.length > 40) break; }
    for (const q of L) {
      let A = 0; for (let k = 1; k + 1 < q.length; k++) A += Math.abs((q[k][0] - q[0][0]) * (q[k + 1][1] - q[0][1]) - (q[k][1] - q[0][1]) * (q[k + 1][0] - q[0][0])) / 2;
      if (A < 0.04) continue;
      const V = q.map((v) => [v[0], S.rh(v[0], v[1]) + lift, v[1]]);
      for (let k = 1; k + 1 < V.length; k++) triO(B, V[0], V[k], V[k + 1], cl, 0, 1, 0);
    }
  }
  // tiret interdit : sur une autre chaussée, dans un carrefour ou sur son passage piéton
  const croise = (S, x, z, r) => { for (const o of pres(S, x - 7.5, x + 7.5, z - 7.5, z + 7.5, r)) if (o.j ? Math.hypot(o.j.x - x, o.j.z - z) < o.j.w / 2 + 7 : dans(o.q, x, z)) return true; return false; };
  /* Hauteur de pose, partout la même règle : relief ou pont, plus l'épaisseur du revêtement réellement dessiné à cet endroit
     (chaussée 0,24, bordure 0,20, trottoir 0,16, rue piétonne 0,20, sentier 0,18, et 0 sur une place ou un parvis au ras du sol). */
  function posees(S) {
    if (S.pz) return S.pz;
    const G = S.pz = new Map(), lw = low(), add = (q0, y) => { const q = ccw(q0), X = q.map((v) => v[0]), Z = q.map((v) => v[1]), o = { q, y }; for (let i = Math.floor(Math.min(...X) / 20); i <= Math.floor(Math.max(...X) / 20); i++) for (let j = Math.floor(Math.min(...Z) / 20); j <= Math.floor(Math.max(...Z) / 20); j++) { const k = i * 65536 + j, L = G.get(k); if (L) L.push(o); else G.set(k, [o]); } };
    for (const bk of S.bucket.values()) {
      for (const it of bk.rd) {
        const r = it.r, k = it.k, a = r.p[k], b = r.p[k + 1], ma = r.m[k], mb = r.m[k + 1], h = r.w / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue;
        const bande = (g, y) => { const P = (p, m, w) => [p[0] + m[0] * w, p[1] + m[1] * w]; add([P(a, ma, g), P(b, mb, g), P(b, mb, -g), P(a, ma, -g)], y); };
        if (r.cls === 6) { const xm = (a[0] + b[0]) / 2, zm = (a[1] + b[1]) / 2, g = S.cls8(xm, zm); if (lw || (g === 0 && S.hAt(xm, zm) - S.base <= 3 || g > 3) && !(S.brAt(xm, zm) > 0)) continue; bande(h, 0.18); }
        else if (r.cls === 5) bande(h, 0.2);
        else { bande(h, 0.24); if (r.cls >= 1) { bande(h + 0.24, 0.2); bande(h + 2.4, 0.16); } }
      }
      for (const j of bk.j) if (j.cls <= 4) { const r0 = j.w / 2 + 0.6; add(rond(j.x, j.z, r0 + 2.2, 12), 0.16); add(rond(j.x, j.z, r0 + 0.24, 12), 0.2); add(rond(j.x, j.z, r0, 12), 0.24); }
      for (const o of bk.e) { const { hw, dx, dz, pieton } = o.fin; if (!pieton) { add(rond(o.x, o.z, hw + 2.2, 16), 0.16); add(rond(o.x, o.z, hw, 16), 0.24); continue; }
        add(rond(o.x, o.z, hw + 0.4, 12), 0.19); const F = (t, u) => [o.x + dx * t - dz * u, o.z + dz * t + dx * u]; add([F(-0.5, -hw), F(4.75, -hw), F(4.75, hw), F(-0.5, hw)], 0.27); }
    }
    return G;
  }
  V.leve = (S, x, z) => { let y = 0; for (const o of posees(S).get(Math.floor(x / 20) * 65536 + Math.floor(z / 20)) || []) if (o.y > y && dans(o.q, x, z)) y = o.y; return y; };
  V.pose = (S, x, z) => S.rh(x, z) + V.leve(S, x, z);
  /* Sol sous les pieds et les roues du joueur : le même que celui de la foule. Sans cela il s'enfonce de 16 à 24 cm dans la chaussée dessinée.
     Sur un pont, seulement si l'on est déjà au niveau du tablier (dessous, on reste sur le quai). */
  LY.solRue = (x, z, y, g) => {
    const L = LY.region && LY.region.on && LY.region.cities; if (L) for (const c of L) { const S = c.osm; if (!S || !S.bucket || Math.abs(x - c.x) > S.E || Math.abs(z - c.z) > S.E) continue;
      const e = V.leve(S, x, z); if (!e) return g; const h = S.rh(x, z); if (S.brAt(x, z) > 0.02 && y < h - 0.6) return g; return Math.max(g, h + e); }
    return g;
  };
  V.baies = (b, k, l) => baies(b, k, l); V.hautMans = (b) => hautMans(b);
  function trottoir(B, S, a, b, ma, mb, hw, lift, cl, k, r) {
    for (let s = 0; s < k; s++) {
      const P = (t, g) => [a[0] + (b[0] - a[0]) * t + (ma[0] + (mb[0] - ma[0]) * t) * g, a[1] + (b[1] - a[1]) * t + (ma[1] + (mb[1] - ma[1]) * t) * g];
      decoupe(B, S, [P(s / k, hw), P((s + 1) / k, hw), P((s + 1) / k, -hw), P(s / k, -hw)], lift, cl, r);
    }
  }

  function drawOsm(c, S, key, lod, B, FB, cols) {
    const bk = S.bucket.get(key); if (!bk) return;
    const L0 = lod === 0, lw = low();
    /* rues */
    for (const it of bk.rd) {
      const r = it.r, k = it.k, a = r.p[k], b = r.p[k + 1], ma = r.m[k], mb = r.m[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), hw = r.w / 2;
      if (!L0 && r.cls > 3) continue;
      if (r.cls === 6) { const xm = (a[0] + b[0]) / 2, zm = (a[1] + b[1]) / 2, g = S.cls8(xm, zm); if ((g === 0 && S.hAt(xm, zm) - S.base <= 3 || g > 3) && !(S.brAt(xm, zm) > 0)) continue; }   // sentier inutile sur un sol déjà pavé
      if (r.cls === 6 && (lw || l < 0.5)) { if (!lw) ribbon(B, S, a, b, ma, mb, hw, 0.18, PATH, subdiv(S, a, b, l)); continue; }
      const n = subdiv(S, a, b, l);
      if (r.cls === 5) { trottoir(B, S, a, b, ma, mb, hw, 0.2, PAVE, n, r); continue; }
      if (r.cls === 6) { trottoir(B, S, a, b, ma, mb, hw, 0.18, PATH, n, r); continue; }
      const bridge = S.brAt(a[0], a[1]) > 0.5 || S.brAt(b[0], b[1]) > 0.5;
      if (L0 && r.cls >= 1) { trottoir(B, S, a, b, ma, mb, hw + 2.4, 0.16, SIDE, n, r); trottoir(B, S, a, b, ma, mb, hw + 0.24, 0.2, GRANIT, n, r); }
      ribbon(B, S, a, b, ma, mb, hw, 0.24, r.cls <= 1 ? ASPH2 : ASPH, n);
      if (L0 && r.cls <= 4 && r.w >= 5) { // ligne médiane en tirets (toutes qualités : 2 triangles tous les 9 m)
        const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, nx = -dz * 0.13, nz = dx * 0.13;
        const d0 = r.f0 && k === 0 ? 7 : 0, d1 = r.f1 && k === r.p.length - 2 ? 7 : 0;   // pas de tirets jusqu'aux bornes
        for (let s = 1; s + 3 < l; s += 9) { if (s < d0 || s + 3 > l - d1) continue; const x0 = a[0] + dx * s, z0 = a[1] + dz * s, x1 = x0 + dx * 3, z1 = z0 + dz * 3; if (croise(S, x0 + dx * 1.5, z0 + dz * 1.5, r)) continue; const y0 = S.rh(x0, z0) + 0.3, y1 = S.rh(x1, z1) + 0.3; upQ(B, [x0 - nx, y0, z0 - nz], [x1 - nx, y1, z1 - nz], [x1 + nx, y1, z1 + nz], [x0 + nx, y0, z0 + nz], LINE); }
      }
      if (bridge && L0) { // tablier : parapets et collisions
        const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, ox = -dz, oz = dx, wd = hw + (r.cls ? 2.4 : 0.45), m = Math.max(1, Math.ceil(l / 1.5));
        for (let s = 0; s < m; s++) {
          const t0 = s / m * l, t1 = (s + 1) / m * l, xa = a[0] + dx * t0, za = a[1] + dz * t0, xb = a[0] + dx * t1, zb = a[1] + dz * t1;
          const ya = S.rh(xa, za), yb = S.rh(xb, zb), inw = S.isW((xa + xb) / 2, (za + zb) / 2);
          for (const sg of [1, -1]) {
            const pa = [xa + ox * wd * sg, za + oz * wd * sg], pb = [xb + ox * wd * sg, zb + oz * wd * sg];
            quadO(FB, [pa[0], ya - (inw ? 1.4 : 0.2), pa[1]], [pb[0], yb - (inw ? 1.4 : 0.2), pb[1]], [pb[0], yb + 1.1, pb[1]], [pa[0], ya + 1.1, pa[1]], PARA, null, ox * sg, 0, oz * sg);
            quadO(FB, [pa[0] - ox * 0.4 * sg, ya + 1.1, pa[1] - oz * 0.4 * sg], [pb[0] - ox * 0.4 * sg, yb + 1.1, pb[1] - oz * 0.4 * sg], [pb[0], yb + 1.1, pb[1]], [pa[0], ya + 1.1, pa[1]], PARA, null, 0, 1, 0);
            quadO(FB, [pa[0] - ox * 0.4 * sg, ya + 0.1, pa[1] - oz * 0.4 * sg], [pb[0] - ox * 0.4 * sg, yb + 0.1, pb[1] - oz * 0.4 * sg], [pb[0] - ox * 0.4 * sg, yb + 1.1, pb[1] - oz * 0.4 * sg], [pa[0] - ox * 0.4 * sg, ya + 1.1, pa[1] - oz * 0.4 * sg], PARA, null, -ox * sg, 0, -oz * sg);   // face intérieure
            const cxm = (pa[0] + pb[0]) / 2, czm = (pa[1] + pb[1]) / 2;
            cols.list.push({ x0: cxm - 0.8, x1: cxm + 0.8, y0: Math.min(ya, yb) - 1, y1: Math.max(ya, yb) + 1.1, z0: czm - 0.8, z1: czm + 0.8, on: true, tag: 'region' });
          }
          if (inw && s % 2 === 0) { const xm = (xa + xb) / 2, zm = (za + zb) / 2, ym = (ya + yb) / 2, rr = Math.min(wd, 1.5 + Math.abs(ox) * wd), rz = Math.min(wd, 1.5 + Math.abs(oz) * wd); cols.list.push({ x0: xm - rr, x1: xm + rr, y0: ym - 0.8, y1: ym + 0.24, z0: zm - rz, z1: zm + rz, on: true, tag: 'region' }); }
        }
      }
    }
    /* bouts de rue */
    if (L0) for (const o of bk.e) {
      const { hw, dx, dz, pieton } = o.fin, ox = -dz, oz = dx;
      if (!pieton) { disc(B, S, o.x, o.z, hw + 2.4, 0.13, CURB, 16); disc(B, S, o.x, o.z, hw + 2.2, 0.16, SIDE, 16); disc(B, S, o.x, o.z, hw, 0.24, ASPH, 16); continue; }
      const F = (t, u, y) => { const x = o.x + dx * t + ox * u, z = o.z + dz * t + oz * u; return [x, S.rh(x, z) + y, z]; };
      const bande = (t0, t1, u, y, cl) => upQ(B, F(t0, -u, y), F(t1, -u, y), F(t1, u, y), F(t0, u, y), cl);
      disc(B, S, o.x, o.z, hw + 0.4, 0.19, PAVE, 12);
      bande(-0.2, 4.4, hw, 0.27, SEUIL); bande(4.4, 4.75, hw, 0.29, GRANIT); bande(-0.5, -0.2, hw, 0.29, GRANIT);   // plateau pavé entre deux bordures de granit
      const n = Math.max(2, Math.round(hw * 2 / 1.6)), pas = hw * 2 / n;
      for (let i = 0; i <= n; i++) {
        const [x, y, z] = F(0.9, -hw + 0.12 + i * (pas - 0.24 / n), 0.2);
        borneG = borneG || new T3.LatheGeometry([[0.12, 0], [0.12, 0.1], [0.085, 0.16], [0.08, 0.72], [0.1, 0.74], [0.1, 0.8], [0.08, 0.82], [0.075, 0.9], [0.045, 0.96], [0, 0.98]].map((q) => new T3.Vector2(q[0], q[1])), 10);
        B.geom(borneG, new T3.Matrix4().makeTranslation(x, y, z), BORNE);
        cols.list.push({ x0: x - 0.11, x1: x + 0.11, y0: y - 0.4, y1: y + 0.98, z0: z - 0.11, z1: z + 0.11, on: true, tag: 'region' });
      }
    }
    /* carrefours arrondis et passages piétons */
    if (L0) {
      let zb = 0;
      for (const j of bk.j) {
        if (j.cls > 4) continue;
        const r0 = j.w / 2 + 0.6; decoupe(B, S, rond(j.x, j.z, r0 + 2.2, 12), 0.16, SIDE); decoupe(B, S, rond(j.x, j.z, r0 + 0.24, 12), 0.2, GRANIT); disc(B, S, j.x, j.z, r0, 0.24, ASPH, 12);
        if (lw || zb > 40) continue;
        for (const [r, k, dir] of j.arms) {
          if (r.cls > 4 || r.cls < 1) continue;
          const q = r.p[k + dir], dx0 = q[0] - j.x, dz0 = q[1] - j.z, l = Math.hypot(dx0, dz0), s0 = r0 + 1.2; if (l < s0 + 4) continue;
          const dx = dx0 / l, dz = dz0 / l, ox = -dz, oz = dx, hw = r.w / 2 - 0.3; zb++;
          for (let o = -hw; o + 0.5 <= hw; o += 1) {
            const P = (t, u) => { const x = j.x + dx * t + ox * u, z = j.z + dz * t + oz * u; return [x, S.rh(x, z) + 0.3, z]; };
            { const m = P(s0 + 1.5, o + 0.25); if (surCh(S, m[0], m[2], r)) continue; }
            upQ(B, P(s0, o), P(s0 + 3, o), P(s0 + 3, o + 0.5), P(s0, o + 0.5), LINE);
          }
        }
      }
    }
    /* voies ferrées hors gare */
    for (const it of bk.rl) {
      const a = it.a, b = it.b, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.3) continue;
      const m = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], n = subdiv(S, a, b, l);
      ribbon(B, S, a, b, m, m, 2.2, 0.2, BALL, n);
      if (L0) for (const o of [-0.75, 0.75]) { const a2 = [a[0] + m[0] * o, a[1] + m[1] * o], b2 = [b[0] + m[0] * o, b[1] + m[1] * o]; ribbon(B, S, a2, b2, m, m, 0.08, 0.36, RAILC, n); }
    }
    /* quais */
    for (const it of bk.q) {
      const a = it.a, b = it.b, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.2) continue;
      const ox = (b[1] - a[1]) / l, oz = -(b[0] - a[0]) / l; // vers l'extérieur du polygone d'eau (eau à gauche si CCW) : on teste
      const tx = (a[0] + b[0]) / 2, tz = (a[1] + b[1]) / 2; let sg = 0;   // côté de l'eau : la trame déborde un peu, on s'écarte jusqu'à distinguer les deux rives
      for (const d of [3, 6, 9, 13]) { const o = S.isW(tx + ox * d, tz + oz * d), i = S.isW(tx - ox * d, tz - oz * d); if (o !== i) { sg = o ? -1 : 1; break; } }
      if (!sg) continue;
      const nx = -ox * sg, nz = -oz * sg, ya = Math.max(S.hAt(a[0] - nx * 1.5, a[1] - nz * 1.5), S.base) + 0.5, yb = Math.max(S.hAt(b[0] - nx * 1.5, b[1] - nz * 1.5), S.base) + 0.5;
      quadO(FB, [a[0], S.base - 2.6, a[1]], [b[0], S.base - 2.6, b[1]], [b[0], yb, b[1]], [a[0], ya, a[1]], QUAI, null, nx, 0, nz);
      const e0 = 0.6, e1 = 5.6, ia = Math.max(S.hAt(a[0] - nx * e1, a[1] - nz * e1), S.base) + 0.03, ib = Math.max(S.hAt(b[0] - nx * e1, b[1] - nz * e1), S.base) + 0.03;
      quadO(FB, [a[0] - nx * e0, ia, a[1] - nz * e0], [b[0] - nx * e0, ib, b[1] - nz * e0], [b[0] - nx * e1, ib, b[1] - nz * e1], [a[0] - nx * e1, ia, a[1] - nz * e1], QUAI, null, 0, 1, 0);   // dallage : le sol en pente ne laisse plus l'eau passer derrière
      if (L0) {
        quadO(FB, [a[0], ya, a[1]], [b[0], yb, b[1]], [b[0] - nx * 0.6, yb, b[1] - nz * 0.6], [a[0] - nx * 0.6, ya, a[1] - nz * 0.6], PARA, null, 0, 1, 0);
        quadO(FB, [b[0] - nx * e0, ib, b[1] - nz * e0], [a[0] - nx * e0, ia, a[1] - nz * e0], [a[0] - nx * e0, ya, a[1] - nz * e0], [b[0] - nx * e0, yb, b[1] - nz * e0], PARA, null, -nx, 0, -nz);   // dos du parapet
        const mx = (a[0] + b[0]) / 2 + nx * 0.3, mz = (a[1] + b[1]) / 2 + nz * 0.3, h = Math.min(1.5, Math.abs(b[0] - a[0]) / 2 + 0.3), v = Math.min(1.5, Math.abs(b[1] - a[1]) / 2 + 0.3);
        cols.list.push({ x0: mx - h, x1: mx + h, y0: S.base - 3, y1: Math.max(ya, yb) + 0.6, z0: mz - v, z1: mz + v, on: true, tag: 'region' });
      }
    }
    /* bâtiments */
    const minA = L0 ? (lw ? 22 : 12) : (lw ? 150 : 80);
    for (const it of bk.bd) building(it.b, L0, minA, FB, cols);
    if (L0 && S.vie) for (const b of LY.VillesVie.cols(S, key)) cols.list.push(b);   // mobilier, terrasses, voitures garées
    /* citadelle : remparts et bastions qui suivent le relief */
    if (S.Pc && S.tel && key === Math.floor(S.Pc[0] / 400) + ',' + Math.floor(S.Pc[1] / 400)) rempart(S, L0, FB, cols);
  }

  /* Vrais murs : les boîtes de collision suivent la façade à 2,5 m près ; la caméra et le joueur, eux, se calent sur le contour exact.
     dans(x, y, z, m) : point à moins de m d'un mur ou dedans ; pousse(p, r) : ramène un cercle de rayon r hors des murs. */
  function murs(keep) {
    const C = 12, g = new Map(), K = (i, j) => i * 100003 + j;
    for (const b of keep) for (let i = Math.floor((b.x0 - 1) / C); i <= Math.floor((b.x1 + 1) / C); i++) for (let j = Math.floor((b.z0 - 1) / C); j <= Math.floor((b.z1 + 1) / C); j++) { const k = K(i, j); let L = g.get(k); if (!L) g.set(k, L = []); L.push(b); }
    const bord = (p, x, z) => { let d = 1e9, bx = 0, bz = 0; for (let k = 0, n = p.length, j = n - 1; k < n; j = k++) { const ax = p[j][0], az = p[j][1], ux = p[k][0] - ax, uz = p[k][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))), X = ax + ux * t, Z = az + uz * t, q = (x - X) * (x - X) + (z - Z) * (z - Z); if (q < d) { d = q; bx = X; bz = Z; } } return [Math.sqrt(d), bx, bz]; };
    const pres = (x, z) => g.get(K(Math.floor(x / C), Math.floor(z / C))) || [];
    return {
      dans(x, y, z, m) { for (const b of pres(x, z)) if (x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m && y > b.yb - 1.5 && y < b.top + m && (inPoly(b.p, x, z) || bord(b.p, x, z)[0] < m)) return true; return false; },
      pousse(p, r) {
        for (let it = 0; it < 2; it++) for (const b of pres(p.x, p.z)) {
          if (p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r || p.y + 1.6 < b.yb || p.y > b.top - 0.5) continue;
          const ins = inPoly(b.p, p.x, p.z), [d, x, z] = bord(b.p, p.x, p.z); if (!ins && d >= r || d < 1e-5) continue; const k = (ins ? -(r + d) : r - d) / d; p.x += (p.x - x) * k; p.z += (p.z - z) * k;
        }
      }
    };
  }
  /* trame des fenêtres d'une arête : nombre entier de travées et d'étages (aucune fenêtre coupée), largeur propre à chaque immeuble */
  function baies(b, k, l) {
    if (!b.mod) { b.mod = 2.5 + hs(b.cx, b.cz, 41) * 0.95; b.nf = Math.max(1, Math.round((b.top - b.yb) / 3.15)); b.hf = (b.top - b.yb) / b.nf; }
    return { n: Math.max(l < 1.5 ? 0 : 1, Math.round(l / b.mod)), u: Math.floor(hs(b.cx + k, b.cz, 42) * 8), v: Math.floor(hs(b.cz, b.cx, 43) * 8) };
  }
  const hautMans = (b) => (hs(b.cx, b.cz, 44) < 0.55 ? 4.6 : 3.4);   // comble à deux ou à un seul niveau
  function building(b, L0, minA, FB, cols) {
    if (b.A < minA) return;
    const p = b.p, n = p.length, y0 = b.yb - 1.5, yt = b.top + (b.mans && !L0 && b.A >= 40 ? hautMans(b) : 0), wc = col(b.wc), rc = col(b.rc), rd = col(b.rc).clone().multiplyScalar(0.8);
    for (let k = 0; k < n; k++) {
      const a = p[k], q = p[(k + 1) % n], l = Math.hypot(q[0] - a[0], q[1] - a[1]), eb = b.eb[k];
      if (eb === false && L0) continue;
      const yb0 = eb === null || eb === false ? y0 : Math.max(y0, eb), T = baies(b, k, l), u0 = T.u / 8 + 0.0004, u1 = (T.u + T.n) / 8 + 0.0004, v0 = ((yb0 - b.yb) / b.hf + T.v) / 8, v1 = ((yt - b.yb) / b.hf + T.v) / 8;
      quadO(FB, [a[0], yb0, a[1]], [q[0], yb0, q[1]], [q[0], yt, q[1]], [a[0], yt, a[1]], wc, b.ty === 3 ? null : [u0, v0, u1, v0, u1, v1, u0, v1], q[1] - a[1], 0, -(q[0] - a[0]));
    }
    // toit
    if (b.mans && L0 && b.A >= 40) mansarde(b, p, n, yt, wc, rc, rd, FB);
    else if (n === 4 && b.cv && b.A < 700) {
      const e0 = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) + Math.hypot(p[3][0] - p[2][0], p[3][1] - p[2][1]), e1 = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) + Math.hypot(p[0][0] - p[3][0], p[0][1] - p[3][1]);
      const [A, Bq, Cq, Dq] = e0 >= e1 ? p : [p[1], p[2], p[3], p[0]], short = (e0 >= e1 ? e1 : e0) / 2;
      const rh = b.ty === 3 ? Math.min(14, short * 0.9) : Math.min(6, short * 0.5), m1 = [(Bq[0] + Cq[0]) / 2, yt + rh, (Bq[1] + Cq[1]) / 2], m2 = [(Dq[0] + A[0]) / 2, yt + rh, (Dq[1] + A[1]) / 2];
      const P = (q) => [q[0], yt, q[1]];
      quadO(FB, P(A), P(Bq), m1, m2, rc, null, 0, 1, 0); quadO(FB, P(Cq), P(Dq), m2, m1, rd, null, 0, 1, 0);
      triO(FB, P(Bq), P(Cq), m1, wc, m1[0] - b.cx, 0, m1[2] - b.cz); triO(FB, P(Dq), P(A), m2, wc, m2[0] - b.cx, 0, m2[2] - b.cz);
    } else if (b.cv && n <= 12 && b.A < 1200 && L0) {
      const rh = Math.min(3, Math.sqrt(b.A) * 0.18), q = p.map((v) => [b.cx + (v[0] - b.cx) * 0.7, yt + rh, b.cz + (v[1] - b.cz) * 0.7]);
      for (let k = 0; k < n; k++) { const a = p[k], c2 = p[(k + 1) % n]; quadO(FB, [a[0], yt, a[1]], [c2[0], yt, c2[1]], q[(k + 1) % n], q[k], k % 2 ? rd : rc, null, 0, 1, 0); }
      for (let k = 1; k + 1 < n; k++) triO(FB, q[0], q[k], q[k + 1], rc, 0, 1, 0);
    } else {
      let tri; try { tri = T3.ShapeUtils.triangulateShape(p.map((v) => new T3.Vector2(v[0], v[1])), []); } catch (e) { tri = []; }
      const fl = col(0x45474a);
      for (const t of tri) triO(FB, [p[t[0]][0], yt, p[t[0]][1]], [p[t[1]][0], yt, p[t[1]][1]], [p[t[2]][0], yt, p[t[2]][1]], b.ty === 3 ? rc : fl, 0, 1, 0);
    }
    if (b.dome) { // tambour + coupole lisses (pas de tour carrée)
      domeG = domeG || (() => { const g = new T3.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.userData.lisse = true; return g; })();
      drumG = drumG || (() => { const g = new T3.CylinderGeometry(1, 1, 1, 18, 1, true); g.userData.lisse = true; return g; })();
      const r = Math.max(4, Math.min(9, Math.sqrt(b.A) * 0.14)), hd = b.dome - yt, dh = Math.max(2, hd - r * 1.15);
      Q.identity(); V1.set(b.cx, yt + dh / 2, b.cz); V2.set(r, dh, r); M4.compose(V1, Q, V2); FB.geom(drumG, M4, wc);
      V1.set(b.cx, yt + dh, b.cz); V2.set(r * 1.02, r * 1.15, r * 1.02); M4.compose(V1, Q, V2); FB.geom(domeG, M4, col(0x4a6a64));
      V1.set(b.cx, yt + dh + r * 1.15 - 0.3, b.cz); V2.set(r * 0.22, 2.4, r * 0.22); M4.compose(V1, Q, V2); FB.geom(drumG, M4, wc);
      if (L0) cols.list.push({ x0: b.cx - r * 0.7, x1: b.cx + r * 0.7, y0: yt, y1: b.dome, z0: b.cz - r * 0.7, z1: b.cz + r * 0.7, on: true, tag: 'region' });
    }
    if (!L0) return;
    // collisions : boîte englobante si l'emprise la remplit, sinon trame de 2,5 m fusionnée par rangées
    const aabb = (b.x1 - b.x0) * (b.z1 - b.z0);
    if (b.A / aabb > 0.85) { cols.list.push({ x0: b.x0, x1: b.x1, y0, y1: yt, z0: b.z0, z1: b.z1, on: true, tag: 'region' }); return; }
    const g = Math.max(2.5, Math.sqrt(aabb / 300));
    for (let z = b.z0; z < b.z1; z += g) {
      let s = null;
      for (let x = b.x0; x <= b.x1; x += g) {
        const ins = x + g / 2 <= b.x1 && inPoly(p, x + g / 2, Math.min(b.z1, z + g / 2));
        if (ins && s === null) s = x; else if (!ins && s !== null) { cols.list.push({ x0: s, x1: x, y0, y1: yt, z0: z, z1: Math.min(b.z1, z + g), on: true, tag: 'region' }); s = null; }
      }
      if (s !== null) cols.list.push({ x0: s, x1: b.x1, y0, y1: yt, z0: z, z1: Math.min(b.z1, z + g), on: true, tag: 'region' });
    }
  }

  const CHEM = col(0x9a6248), STONE = col(0x7a7266), STONE2 = col(0x8a8274), M4 = new T3.Matrix4(), Q = new T3.Quaternion(), UP = new T3.Vector3(0, 1, 0), V1 = new T3.Vector3(), V2 = new T3.Vector3();
  let boxG = null, cylG = null, domeG = null, drumG = null;
  /* mansarde (Parisse) : brisis raide de 3 m sur les façades libres, terrasson plat, cheminées rondes sur les murs mitoyens */
  let chG = null;
  function mansarde(b, p, n, yt, wc, rc, rd, FB) {
    const lw = low(), mh = hautMans(b), d = p.map((a, k) => (b.eb[k] === false ? 0 : 1.5)), nr = p.map((a, k) => { const q = p[(k + 1) % n], l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1; return [-(q[1] - a[1]) / l, (q[0] - a[0]) / l]; });
    const ins = p.map((v, k) => { // intersection des deux bords décalés vers l'intérieur
      const j = (k + n - 1) % n, n1 = nr[j], n2 = nr[k], det = n1[0] * n2[1] - n1[1] * n2[0];
      let sx, sz; if (Math.abs(det) < 0.15) { sx = n2[0] * Math.max(d[j], d[k]); sz = n2[1] * Math.max(d[j], d[k]); } else { sx = (d[j] * n2[1] - d[k] * n1[1]) / det; sz = (n1[0] * d[k] - n2[0] * d[j]) / det; }
      const L = Math.hypot(sx, sz); if (L > 3.5) { sx *= 3.5 / L; sz *= 3.5 / L; } return [v[0] + sx, v[1] + sz];
    });
    for (let k = 0; k < n; k++) {
      const a = p[k], q = p[(k + 1) % n], a2 = ins[k], q2 = ins[(k + 1) % n];
      quadO(FB, [a[0], yt, a[1]], [q[0], yt, q[1]], [q2[0], yt + mh, q2[1]], [a2[0], yt + mh, a2[1]], d[k] ? (k % 2 ? rc : rd) : wc, null, -nr[k][0], d[k] ? 0.4 : 0, -nr[k][1]);
    }
    let tri; try { tri = T3.ShapeUtils.triangulateShape(ins.map((v) => new T3.Vector2(v[0], v[1])), []); } catch (e) { tri = []; }
    const fl = col(0x50545a);
    for (const t of tri) triO(FB, [ins[t[0]][0], yt + mh, ins[t[0]][1]], [ins[t[1]][0], yt + mh, ins[t[1]][1]], [ins[t[2]][0], yt + mh, ins[t[2]][1]], fl, 0, 1, 0);
    if (!chG) { chG = new T3.CylinderGeometry(0.42, 0.5, 1, lw ? 6 : 8, 1); const g = chG.groups; chG.setIndex(Array.from(chG.index.array.slice(0, g[0].count + g[1].count))); chG.clearGroups(); }   // sans le dessous, toujours caché
    let m = 0; for (let k = 0; k < n && m < (lw ? 2 : 3); k++) { if (d[k]) continue; const a = p[k], q = p[(k + 1) % n], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 5) continue; // souches de cheminée en briques, rondes
      for (const t of lw ? [0.5] : [0.3, 0.7]) { const x = a[0] + (q[0] - a[0]) * t + nr[k][0] * 0.7, z = a[1] + (q[1] - a[1]) * t + nr[k][1] * 0.7; Q.identity(); const hc = 2.2 + hs(x, z, 45) * 0.8; Q.setFromAxisAngle(UP, Math.atan2(-(q[1] - a[1]), q[0] - a[0])); V1.set(x, yt + mh + hc / 2 - 0.3, z); V2.set(2.1, hc, 1); M4.compose(V1, Q, V2); FB.geom(chG, M4, CHEM); }
      m++;
    }
  }
  function rempart(S, L0, FB, cols) {
    boxG = boxG || new T3.BoxGeometry(1, 1, 1); cylG = cylG || new T3.CylinderGeometry(1, 1.12, 1, 14, 1);
    const [px, pz] = S.Pc, n = 150;
    const rad = (a) => 64 + Math.sin(a * 3 + 1) * 5 + Math.sin(a * 7) * 2;
    for (let k = 0; k < n; k++) {
      const a = (k + 0.5) / n * Math.PI * 2, gate = Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) < 0.11; // porte au nord (vers le câble)
      if (gate) continue;
      const r = rad(a), x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r, kc = S.cell(x, z); if (kc >= 0 && S.RM[kc]) continue; // une rue passe : brèche
      const y = S.hAt(x, z), l = 2 * Math.PI * r / n + 0.25, h = 6.5;
      V1.set(x, y + h / 2 - 2, z); Q.setFromAxisAngle(UP, -a); V2.set(2.4, h + 4, l);
      M4.compose(V1, Q, V2); FB.geom(boxG, M4, k % 2 ? STONE : STONE2);
      if (L0) cols.list.push({ x0: x - 1.4, x1: x + 1.4, y0: y - 2, y1: y + h - 2 + 2, z0: z - 1.4, z1: z + 1.4, on: true, tag: 'region' });
    }
    for (let k = 0; k < 6; k++) { // bastions ronds
      const a = (k + 0.5) / 6 * Math.PI * 2 + 0.3, r = rad(a) + 3, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r, kc = S.cell(x, z); if (kc >= 0 && S.RM[kc]) continue;
      const y = S.hAt(x, z); V1.set(x, y + 2, z); Q.identity(); V2.set(5, 12, 5); M4.compose(V1, Q, V2); FB.geom(cylG, M4, STONE2);
      if (L0) cols.list.push({ x0: x - 4.5, x1: x + 4.5, y0: y - 4, y1: y + 8, z0: z - 4.5, z1: z + 4.5, on: true, tag: 'region' });
    }
  }

  /* ---------------- plan Sculta : citadelle, téléphérique, bateau ; groupe : eau, arbres, mobilier ---------------- */
  VM.osmPlan = function (c) {
    const S = c.osm, inst = {}, S0 = [], add = (m, it) => (inst[m] || (inst[m] = [])).push(it), blocks = new Map();
    const bx = (x0, y0, z0, x1, y1, z1) => S0.push({ t: 'b', x0, y0, z0, x1, y1, z1, col: 0, f: 0, s: 1, only: true });
    if (S.Pc && S.tel) {
      const [x, z] = S.Pc, T = S.tel, y = T.yM, MONC = VM.MONC && VM.MONC.v_citadelle;
      add('v_citadelle', { x, y, z, rot: Math.PI / 2, s: 1, mon: true });
      if (MONC) for (const [a0, a1, b0, b1, c0, c1] of MONC) bx(x + c0, y + b0, z - a1, x + c1, y + b1, z - a0);
      const ks = 0.9, ch = 5.4 * ks, mx = T.mx, yTop = T.yTop, zTop = T.zTop, zLow = T.zLow, yL = T.yL, zP = T.zP, yP = S.hAt(mx, zP);
      add('v_telegare', { x: mx, y: yTop, z: zTop, rot: Math.PI / 2, s: ks, mon: true });
      add('v_telegare', { x: mx, y: yL, z: zLow, rot: -Math.PI / 2, s: ks, mon: true });
      const wT = zTop - 1.6 * ks, wB = zLow + 1.6 * ks, hT = yTop + ch, hB = yL + ch, hP = hB + (hT - hB) * (zP - wB) / (wT - wB) + 0.7;
      add('v_pylone', { x: mx, y: yP, z: zP, rot: Math.PI / 2, s: (hP - yP) / 15, mon: true });
      for (const [yy, zz] of [[yTop, zTop], [yL, zLow]]) bx(mx - 4.2, yy - 1, zz - 4.2, mx + 4.2, yy + 0.32, zz + 4.2);
      bx(mx - 1.6, yP - 1, zP - 1.6, mx + 1.6, hP - 1, zP + 1.6);
      for (const sg of [1, -1]) { const a = [mx + 2 * sg, hB, wB], m = [mx + 2 * sg, hP, zP], t = [mx + 2 * sg, hT, wT]; S0.push({ t: 'k', a, b: m, r: 0.07, col: 0x2a2420 }, { t: 'k', a: m, b: t, r: 0.07, col: 0x2a2420 }); }
      const pts = [], arc = (cz, h, dir, out) => { for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8; out.push([mx + 2 * Math.cos(a) * (dir > 0 ? 1 : -1), h, cz + dir * 2 * Math.sin(a)]); } };
      pts.push([mx + 2, hB, wB], [mx + 2, hP, zP]); arc(wT, hT, 1, pts); pts.push([mx - 2, hP, zP]); arc(wB, hB, -1, pts);
      const seg = []; let len = 0; for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); seg.push([a, b, len, l]); len += l; }
      for (let k = 0; k < 6; k++) add('v_cabine', { x: mx, y: hB, z: wB, rot: 0, s: 1, mon: true, anim: 1 });
      c.tel = { seg, len, top: { x: mx, z: zTop + 2.2, y: yTop + 0.32 }, low: { x: mx, z: zLow - 2.2, y: yL }, n: 6 };
      blocks.set('osm-cit', { S: S0, mx: x, mz: z + 40 }); // hors du rayon de l'imposteur lointain (centre du monument)
    }
    const MON = { parisse: ['v_treillis', 2.6] }[c.parody];
    if (S.Pc && !S.tel && MON) { // monument de la ville sur son site réel (tour à treillis au bout du Champ-de-Mars)
      const [x, z] = S.Pc, y = S.hAt(x, z), [m, s] = MON, MC = VM.MONC && VM.MONC[m];
      add(m, { x, y, z, rot: Math.PI / 2, s, mon: true });
      if (MC) for (const [a0, a1, b0, b1, c0, c1] of MC) bx(x + c0 * s, y + b0 * s, z - a1 * s, x + c1 * s, y + b1 * s, z - a0 * s);
      blocks.set('osm-mon', { S: S0, mx: x, mz: z + 40 });
    }
    // bateau-promenade : là où la rivière est la plus large
    let bi = -1, bd = 0; for (let k = 0; k < S.N * S.N; k++) if (S.WM[k] && S.DW[k] > bd) { const x = S.X0 + (k % S.N + 0.5) * S.G, z = S.Z0 + (Math.floor(k / S.N) + 0.5) * S.G; if (S.fadeAt(x, z) > 0.9 && !(S.brAt(x, z) > 0)) { bd = S.DW[k]; bi = k; } }
    if (bi >= 0 && bd > 14) { const x = S.X0 + (bi % S.N + 0.5) * S.G, z = S.Z0 + (Math.floor(bi / S.N) + 0.5) * S.G, a = Math.min(50, bd * 0.6 - 6); c.boat = { x, z, a, b: a * 0.7, y: S.base - 0.3 }; add('v_bateau', { x, y: c.boat.y, z, rot: 0, mon: true, anim: 1 }); }
    return { blocks, inst, grp: null, post: (g) => post(c, g) };
  };

  function post(c, g) {
    const S = c.osm, G = LY.Glb, lw = low();
    // eau : bandes par rangées de la trame (dilatées sous les quais), un seul maillage brillant
    const P = [], N = S.N, y = S.base - 0.6;
    for (let j = 0; j < N; j++) {
      let s = -1;
      for (let i = 0; i <= N; i++) {
        const k = j * N + i, x = S.X0 + (i + 0.5) * S.G, z = S.Z0 + (j + 0.5) * S.G;
        const w = i < N && (S.WM[k] || (i > 0 && S.WM[k - 1]) || (i < N - 1 && S.WM[k + 1]) || (j > 0 && S.WM[k - N]) || (j < N - 1 && S.WM[k + N])) && Math.hypot(x - c.x, z - c.z) < S.rr * 0.88;
        if (w && s < 0) s = i; else if (!w && s >= 0) { const x0 = S.X0 + s * S.G, x1 = S.X0 + i * S.G, z0 = S.Z0 + j * S.G, z1 = z0 + S.G; P.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0); s = -1; }
      }
    }
    if (P.length) {
      const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); geo.computeVertexNormals(); geo.computeBoundingSphere();
      const m = new T3.Mesh(geo, VM.eauO || (VM.eauO = new T3.MeshPhongMaterial({ color: 0x1a2f4c, specular: 0x8a8f94, shininess: 70, transparent: true, opacity: 0.93 })));
      m.receiveShadow = true; m.name = 'osm-eau'; g.add(m);
    }
    if (!G) return;
    // arbres : parcs, bois du coteau, pelouses ; jamais sur une rue, un bâtiment ou l'eau
    const trees = [], cap = lw ? 700 : 1600, occ = (x, z) => { const k = S.cell(x, z); return k < 0 || S.WM[k] || S.RM[k] || S.inRail(x, z, 4) || S.inTel(x, z, 2); };
    const inB = (x, z) => S.keep.some((b) => x > b.x0 - 2 && x < b.x1 + 2 && z > b.z0 - 2 && z < b.z1 + 2 && inPoly(b.p, x, z));
    const N2 = Math.ceil(2 * S.E / 8);
    for (let j = 0; j < N2 && trees.length < cap; j++) for (let i = 0; i < N2; i++) {
      const x = S.X0 + (i + hs(i, j, 1)) * 8, z = S.Z0 + (j + hs(j, i, 2)) * 8, k = S.cls8(x, z), pr = k === 3 ? 0.7 : k === 1 ? 0.3 : k === 2 ? 0.07 : (S.hAt(x, z) - S.base > 6 ? 0.25 : 0);
      if (!pr || hs(i, j, 3) > pr || S.fadeAt(x, z) < 0.5 || occ(x, z) || (S.Pc && Math.hypot(x - S.Pc[0], z - S.Pc[1]) < 70) || inB(x, z)) continue;
      trees.push({ x, y: S.hAt(x, z), z, rot: hs(i, j, 4) * 6.28, s: 0.8 + hs(i, j, 5) * 0.5 });
    }
    if (trees.length && G.placeTrees) g.add(G.placeTrees(trees, { wind: true }));
    // lampadaires le long des rues (côté trottoir, en quinconce), bancs dans les parcs
    const sp = (n, l, k) => (G.prop && G.prop(n) ? G.place(G.prop(n), k ? l.map((o) => Object.assign({}, o, { s: (o.s || 1) * k })) : l, { cell: 64, far: 260, lo: G.prop(n + '_l') }) : G.place(n, l, { cell: 64, far: 260 }));
    const lamps = [], benches = [], step = lw ? 40 : 30;
    if (!S.vie) for (const r of S.roads) {
      if (r.cls < 1 || r.cls > 4) continue; let acc = step / 2, side = 1;
      for (let k = 0; k + 1 < r.p.length; k++) {
        const a = r.p[k], b = r.p[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
        for (; acc < l; acc += step, side = -side) {
          const o = r.w / 2 + 1.5, x = a[0] + dx * acc - dz * o * side, z = a[1] + dz * acc + dx * o * side;
          if (S.isW(x, z) || S.inRail(x, z, 2) || S.fadeAt(x, z) < 0.6 || S.brAt(x, z) > 0.3) continue;
          lamps.push({ x, y: V.pose(S, x, z), z, rot: Math.atan2(-dz * side, dx * side) });
        }
        acc -= l;
      }
    }
    for (const q of S.parks) if (q.k === 0 && benches.length < 160) { const v = q.p[0], x = v[0], z = v[1]; if (!S.isW(x, z)) benches.push({ x, y: S.hAt(x, z), z, rot: hs(x, z, 8) * 6.28 }); }
    if (lamps.length) g.add(sp('lampadaire', lamps, 1.2));
    if (benches.length) g.add(sp('banc', benches));
    S.lamps = lamps;
    doors(c, S, g, G, lw); if (S.vie) LY.VillesVie.post(c, g, S);
  }

  /* portes « Entrer » : une par bâtiment, sur la façade libre la plus proche d'une rue (cadre, imposte vitrée, marche) ; branchées sur les intérieurs de rue.js via LY.osmDoors */
  function doorModel(G) {
    if (G.models['osm-porte']) return;
    const B = new LY.Builder(), st = col(0x8a8478), fr = col(0x4a3a2e), gl = col(0x7e9aa6), hd = col(0xb89a50);
    B.box(-1.15, -0.4, 0, 1.15, 0.16, 0.6, st, {});                 // marche
    B.box(-1.0, 0.16, 0, -0.82, 3.0, 0.14, fr, {}); B.box(0.82, 0.16, 0, 1.0, 3.0, 0.14, fr, {}); // montants
    B.box(-1.05, 2.86, 0, 1.05, 3.04, 0.18, fr, {});                // linteau
    B.box(-0.82, 2.3, 0, 0.82, 2.38, 0.12, fr, {});                 // traverse d'imposte
    B.box(-0.82, 2.38, 0, 0.82, 2.86, 0.03, gl, {});                // imposte vitrée
    B.box(-0.82, 0.16, 0, 0.82, 2.3, 0.05, fr.clone().multiplyScalar(1.25), {}); // vantail
    B.box(-0.66, 1.35, 0.05, -0.08, 2.15, 0.08, fr, {}); B.box(0.08, 1.35, 0.05, 0.66, 2.15, 0.08, fr, {}); // panneaux
    B.box(-0.66, 0.35, 0.05, -0.08, 1.15, 0.08, fr, {}); B.box(0.08, 0.35, 0.05, 0.66, 1.15, 0.08, fr, {});
    B.box(0.5, 1.12, 0.05, 0.6, 1.2, 0.14, hd, {});                 // poignée
    const geo = B.mesh(new T3.MeshBasicMaterial()).geometry; geo.computeBoundingSphere();
    G.models['osm-porte'] = { parts: [{ geo, kind: 'base' }] };
  }
  const DK = ['boutique', 'cafe', 'bureau', 'logement'];
  function doors(c, S, g, G, lw) {
    const L = (LY.osmDoors = LY.osmDoors || []), list = [];
    for (const b of S.keep) {
      if (b.A < 30 || b.h < 4) continue;
      const p = b.p, n = p.length; let best = null;
      for (let k = 0; k < n; k++) {
        if (b.eb[k] !== null) continue; // mur mitoyen
        const a = p[k], q = p[(k + 1) % n], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 3.2) continue;
        const nx = (q[1] - a[1]) / l, nz = -(q[0] - a[0]) / l, mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2;
        let d = 0; for (let s = 1; s <= 14; s++) { const kc = S.cell(mx + nx * s, mz + nz * s); if (kc < 0 || S.WM[kc]) { d = 0; break; } if (S.RM[kc]) { d = s; break; } }
        if (d && (!best || d < best.d)) best = { d, mx, mz, nx, nz, k };
      }
      if (!best) continue;
      const x = best.mx + best.nx * 0.04, z = best.mz + best.nz * 0.04, y = Math.max(b.yb, S.hAt(x + best.nx * 0.8, z + best.nz * 0.8));
      if (S.inRail(x, z, 2) || S.fadeAt(x, z) < 0.6) continue;
      const kind = b.ty === 3 ? 'logement' : DK[Math.floor(hs(b.cx, b.cz, 11) * 4)];
      b.porte = best.k; list.push({ x, y, z, rot: Math.atan2(best.nx, best.nz) });
      L.push({ x: x + best.nx * 1.1, z: z + best.nz * 1.1, y: y + 0.16, nx: best.nx, nz: best.nz, kind, osm: c.parody, id: 'osm' + L.length });
    }
    if (!list.length || !G) return;
    doorModel(G); g.add(G.place('osm-porte', list, { cell: 48, far: lw ? 80 : 180, shadow: false }));
  }

  /* débogage / captures : points de vue d'une ville au plan réel */
  const spot0 = VM.spot;
  VM.spot = (k, dx, dz) => { const s = spot0(k, dx, dz); if (s && s.c.osm && s.c.plaza) { s.x = s.c.plaza.x; s.z = s.c.plaza.z; s.y = s.c.osm.rh(s.x, s.z); } return s; };
})();
