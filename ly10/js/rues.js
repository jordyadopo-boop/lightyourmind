/* LY10 — Rues (étape 16 quater)
   Trottoirs (bande de service), bordures manquantes, marquages (lignes d'arrêt, bandes podotactiles),
   feux tricolores, mobilier urbain (corbeilles, potelets, bornes d'incendie, arceaux vélo, bacs),
   arbres d'alignement sur grille. Placement déterministe (LCG propre, n'entame pas LY.rand),
   refus de tout chevauchement (collisions, emprises, interactions, allées piétonnes),
   géométrie fusionnée, détail réduit selon LY.gfx.lod. Palette chaude, jamais de bleu. */
(function () {
  'use strict';
  const V3 = THREE.Vector3, PI = Math.PI;
  const Y = 0.16, BAND = 1.1;                       // dessus du trottoir · largeur de la bande de service
  const COL = {
    band: 0x6e5240, curb: 0xa88e74, mark: 0xe9cf9e, tact: 0xc9a04a, grille: 0x2a1e18, iron: 0x2a1e18,
    bark: 0x5a3a26, leaf: [0x4a5a22, 0x5a6626, 0x6a6a2a, 0x56602a], soil: 0x3a2618, conc: 0x9a8270,
    bin: 0x3a2a20, binTop: 0x6a5040, hyd: 0xb8321e, hydCap: 0xd8a040, ochre: 0xc98a3a, wood: 0x7a4a2a,
    red: 0xd8321e, amber: 0xffa020, green: 0x8ad040, dim: 0x2a1a14, flower: [0xe8a25a, 0xc94f2c, 0xffc86b]
  };

  LY.makeRues = function (ctx) {
    const { scene, W } = ctx;
    const XS = W.XS, ZS = W.ZS, RW = W.RW;
    const blocks = [];
    for (let ix = 0; ix < XS.length - 1; ix++) for (let iz = 0; iz < ZS.length - 1; iz++)
      blocks.push({ ix, iz, x0: XS[ix] + RW, x1: XS[ix + 1] - RW, z0: ZS[iz] + RW, z1: ZS[iz + 1] - RW });
    const blockAt = (ix, iz) => blocks.find(b => b.ix === ix && b.iz === iz);
    const edges = (b) => [
      { s: [b.x0, b.z0], a: [1, 0], n: [0, 1], L: b.x1 - b.x0, side: 'N' },
      { s: [b.x0, b.z1], a: [1, 0], n: [0, -1], L: b.x1 - b.x0, side: 'S' },
      { s: [b.x0, b.z0], a: [0, 1], n: [1, 0], L: b.z1 - b.z0, side: 'W' },
      { s: [b.x1, b.z0], a: [0, 1], n: [-1, 0], L: b.z1 - b.z0, side: 'E' }];
    const at = (e, u, v) => [e.s[0] + e.a[0] * u + e.n[0] * v, e.s[1] + e.a[1] * u + e.n[1] * v];

    /* ---------- Zones à garder libres ---------- */
    const lampPos = (W.lampPos || []).map(p => [p[0], p[1]]);
    function blocked(x0, z0, x1, z1, m) {
      for (const c of W.near((x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2 + 2)) {
        if (!c.on || c.y1 <= 0.2 || c.tag === 'rues') continue;
        if (x1 + m > c.x0 && x0 - m < c.x1 && z1 + m > c.z0 && z0 - m < c.z1) return true;
      }
      for (const f of W.footprints) if (x1 + m > f[0] && x0 - m < f[2] && z1 + m > f[1] && z0 - m < f[3]) return true;
      for (const it of W.interactions) {
        const dx = Object.getOwnPropertyDescriptor(it, 'x'), dz = Object.getOwnPropertyDescriptor(it, 'z');
        if (!dx || !dz || !('value' in dx) || !('value' in dz)) continue;
        const r = (it.r || 2) + 0.8, cx = Math.max(x0, Math.min(x1, dx.value)), cz = Math.max(z0, Math.min(z1, dz.value));
        if (Math.hypot(cx - dx.value, cz - dz.value) < r) return true;
      }
      const g = W.garage; if (g && x1 > g.x0 - 1.5 && x0 < g.x1 + 1.5 && z1 > g.z1 - 1 && z0 < g.z1 + 9) return true;
      const ra = W.roofAccess && W.roofAccess.ground; if (ra && Math.hypot((x0 + x1) / 2 - ra.x, (z0 + z1) / 2 - ra.z) < 2.2) return true;
      return false;
    }

    /* ---------- Plan déterministe (selon le niveau de détail) ---------- */
    function plan(lod) {
      let seed = 16041; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const items = [], lights = [], tact = [], stops = [];
      const clash = (x0, z0, x1, z1, m) => items.some(o => x1 + m > o.x0 && x0 - m < o.x1 && z1 + m > o.z0 && z0 - m < o.z1);
      const nearLamp = (x, z, d) => lampPos.some(p => Math.hypot(p[0] - x, p[1] - z) < d);
      function add(k, e, u, v, hu, hv, h, extra) {
        const [x, z] = at(e, u, v);
        const hx = Math.abs(e.a[0]) * hu + Math.abs(e.n[0]) * hv, hz = Math.abs(e.a[1]) * hu + Math.abs(e.n[1]) * hv;
        const it = Object.assign({ k, x, z, x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, y0: Y, y1: Y + h, v0: v - hv, v1: v + hv,
          rot: Math.atan2(e.n[0], e.n[1]), e }, extra || {});
        if (blocked(it.x0, it.z0, it.x1, it.z1, k === 'arbre' ? 0.35 : 0.3) || clash(it.x0, it.z0, it.x1, it.z1, 0.5)) return null;
        if (k === 'arbre' && (nearLamp(x, z, 3.8) || items.some(o => o.k === 'arbre' && Math.hypot(o.x - x, o.z - z) < 6))) return null;
        if (k !== 'arbre' && nearLamp(x, z, 0.9)) return null;
        items.push(it); return it;
      }
      // Feux tricolores et marquages aux passages piétons (nord et ouest de chaque carrefour)
      for (let i = 0; i < XS.length; i++) for (let j = 0; j < ZS.length; j++) {
        const X = XS[i], Z = ZS[j];
        const NW = blockAt(i - 1, j - 1), NE = blockAt(i, j - 1), SW = blockAt(i - 1, j);
        if (NW || NE) stops.push([X - RW + 0.3, Z - RW - 2.3, X - 0.35, Z - RW - 1.95]);          // ligne d'arrêt, voie descendante
        if (NW || SW) stops.push([X - RW - 2.3, Z + 0.35, X - RW - 1.95, Z + RW - 0.3]);          // ligne d'arrêt, voie vers l'est
        if (NW) {
          tact.push([NW.x1 - 0.6, NW.z1 - 1.6, NW.x1, NW.z1 - 0.65]); tact.push([NW.x1 - 1.6, NW.z1 - 0.6, NW.x1 - 0.65, NW.z1]);
          const e = edges(NW)[3]; const f = add('feu', e, NW.z1 - NW.z0 - 2.1, 0.4, 0.14, 0.14, 3.4, { face: [1, 0] }); if (f) lights.push(f);
        }
        if (NE) {
          tact.push([NE.x0, NE.z1 - 1.6, NE.x0 + 0.6, NE.z1 - 0.65]);
          const e = edges(NE)[2]; const f = add('feu', e, NE.z1 - NE.z0 - 2.1, 0.4, 0.14, 0.14, 3.4, { face: [-1, 0] }); if (f) lights.push(f);
        }
        if (SW) {
          tact.push([SW.x1 - 1.6, SW.z0, SW.x1 - 0.65, SW.z0 + 0.6]);
          const e = edges(SW)[0]; const f = add('feu', e, SW.x1 - SW.x0 - 2.1, 0.4, 0.14, 0.14, 3.4, { face: [0, -1] }); if (f) lights.push(f);
        }
      }
      // Pourtour des îlots : potelets aux angles, puis arbres, bacs, corbeilles, bornes, arceaux
      const step = lod === 0 ? 6.5 : lod === 1 ? 5 : 4.2;
      // Abribus (mobilier Sculta) : un sur la façade nord d'un îlot sur trois, au milieu, ouvert côté rue (choix fixe, indépendant du niveau)
      for (const b of blocks) if ((b.ix * 2 + b.iz) % 3 === 0) { const e = edges(b)[0]; if (e.L > 24) for (const du of [0, -7, 7]) if (add('abribus', e, e.L / 2 + du, 0.68, 1.7, 0.5, 2.7)) break; }
      for (const b of blocks) for (const e of edges(b)) {
        for (const u of [2.9, e.L - 2.9]) if (lod > 0 || u < 3) add('potelet', e, u, 0.32, 0.1, 0.1, 0.9);
        for (let u = 4.5; u < e.L - 4.5; u += step) {
          const r = rnd(), j = (rnd() - 0.5) * 0.8, uu = u + j;
          if (r < 0.36) add('arbre', e, uu, 0.75, 0.6, 0.6, 3.2);
          else if (r < 0.48) add('bac', e, uu, 0.62, 0.8, 0.33, 0.55);
          else if (r < 0.64) add('corbeille', e, uu, 0.5, 0.26, 0.26, 0.95);
          else if (r < 0.74) add('borne', e, uu, 0.42, 0.17, 0.17, 0.72);
          else if (r < 0.86 && lod > 0) add('arceaux', e, uu, 0.65, 1.1, 0.35, 0.85);
        }
      }
      return { items, lights, tact, stops, lod };
    }

    /* ---------- Construction (géométrie fusionnée) ---------- */
    const M = (x, y, z, ry, sx, sy, sz) => new THREE.Matrix4().compose(new V3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new V3(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz));
    function build(P) {
      const lod = P.lod, SEG = [6, 8, 10, 14][lod];
      const B = new LY.Builder(), G = new LY.Builder(), T = new LY.Builder(), F = new LY.Builder(), FX = [];   // F : mobilier simple (repli si le mobilier Sculta manque)
        // T : arbres simples (repli si GLB absent) ; FX : optiques de feux (allumées par LY.RueDense)
      const cyl = (r0, r1, h, seg) => new THREE.CylinderGeometry(r0, r1, h, seg || SEG, 1);
      const feuil = (() => {   // feuillage : sphère fine bosselée à normales lissées (pas de facettes)
        const g = new THREE.IcosahedronGeometry(1, [1, 2, 4, 5][lod]), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.1 * Math.sin(x * 6.7 + y * 3.1) * Math.cos(z * 5.9 - x * 2.3) + 0.05 * Math.sin(y * 12 + z * 10); p.setXYZ(i, x * k, y * k, z * k); }
        const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)); n.setXYZ(i, p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l); }
        { const o = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)), y = p.getY(i) / l; o[i] = (0.62 + (l - 0.86) * 1.9) * (0.82 + 0.25 * y) * (0.9 + 0.1 * Math.sin(p.getX(i) * 23 + p.getZ(i) * 17)); } g.setAttribute('ombre', new THREE.BufferAttribute(o, 1)); } g.userData.lisse = true; return g; })();
      const rod = (a, b, r, col) => {
        const A = new V3(...a), D = new V3(...b).sub(A), h = D.length();
        const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize());
        B.geom(cyl(r, r, h, Math.max(5, SEG - 2)), new THREE.Matrix4().compose(A.add(D.multiplyScalar(0.5)), q, new V3(1, 1, 1)), col);
      };
      const rodT = (a, b, r, col) => {
        const A = new V3(...a), D = new V3(...b).sub(A), h = D.length();
        const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize());
        T.geom(cyl(r, r, h, Math.max(5, SEG - 2)), new THREE.Matrix4().compose(A.add(D.multiplyScalar(0.5)), q, new V3(1, 1, 1)), col);
      };
      const cnt = { trottoir: 0, bordure: 0, marquage: 0, podotactile: 0, feu: 0, abribus: 0, potelet: 0, corbeille: 0, borne: 0, arceaux: 0, bac: 0, arbre: 0 };
      // Bande de service le long des bordures (3 mm au-dessus du trottoir) + bordures est/ouest manquantes
      for (const b of blocks) {
        B.box(b.x0, Y, b.z0, b.x1, Y + 0.003, b.z0 + BAND, COL.band, {}); B.box(b.x0, Y, b.z1 - BAND, b.x1, Y + 0.003, b.z1, COL.band, {});
        B.box(b.x0, Y, b.z0 + BAND, b.x0 + BAND, Y + 0.003, b.z1 - BAND, COL.band, {}); B.box(b.x1 - BAND, Y, b.z0 + BAND, b.x1, Y + 0.003, b.z1 - BAND, COL.band, {});
        cnt.trottoir += 4;
        B.box(b.x0 - 0.15, 0, b.z0, b.x0, 0.17, b.z1, COL.curb, {}); B.box(b.x1, 0, b.z0, b.x1 + 0.15, 0.17, b.z1, COL.curb, {});
        cnt.bordure += 2;
      }
      for (const s of P.stops) { B.box(s[0], 0.01, s[1], s[2], 0.025, s[3], COL.mark, {}); cnt.marquage++; }
      for (const t of P.tact) {
        B.box(t[0], Y + 0.003, t[1], t[2], Y + 0.007, t[3], COL.tact, {}); cnt.podotactile++;
        if (lod >= 2) for (let x = t[0] + 0.1; x < t[2] - 0.05; x += 0.15) for (let z = t[1] + 0.1; z < t[3] - 0.05; z += 0.15)
          B.box(x - 0.025, Y + 0.007, z - 0.025, x + 0.025, Y + 0.011, z + 0.025, COL.tact, {});
      }
      for (const it of P.items) {
        const { x, z, rot } = it; cnt[it.k]++;
        if (it.k === 'potelet') {
          F.geom(cyl(0.075, 0.09, 0.82), M(x, Y + 0.41, z), COL.iron);
          F.geom(lod > 0 ? new THREE.SphereGeometry(0.08, SEG, 4, 0, PI * 2, 0, PI / 2) : cyl(0.05, 0.075, 0.06), M(x, Y + 0.82, z), COL.iron);
          if (lod > 0) F.geom(cyl(0.092, 0.092, 0.05), M(x, Y + 0.64, z), COL.ochre);
        } else if (it.k === 'corbeille') {
          F.geom(cyl(0.035, 0.035, 0.95, 5), M(x - Math.cos(rot) * 0.22, Y + 0.475, z + Math.sin(rot) * 0.22), COL.iron);
          F.geom(cyl(0.035, 0.035, 0.95, 5), M(x + Math.cos(rot) * 0.22, Y + 0.475, z - Math.sin(rot) * 0.22), COL.iron);
          F.geom(cyl(0.2, 0.17, 0.62), M(x, Y + 0.55, z), COL.bin);
          F.geom(cyl(0.215, 0.215, 0.05), M(x, Y + 0.86, z), COL.binTop);
          if (lod > 1) F.geom(cyl(0.205, 0.205, 0.04), M(x, Y + 0.42, z), COL.ochre);
        } else if (it.k === 'borne') {
          F.geom(cyl(0.15, 0.16, 0.06), M(x, Y + 0.03, z), COL.hyd);
          F.geom(cyl(0.11, 0.12, 0.5), M(x, Y + 0.31, z), COL.hyd);
          F.geom(lod > 0 ? new THREE.SphereGeometry(0.12, SEG, 5, 0, PI * 2, 0, PI / 2) : cyl(0.06, 0.12, 0.1), M(x, Y + 0.56, z), COL.hyd);
          F.geom(cyl(0.035, 0.035, 0.06, 6), M(x, Y + 0.7, z), COL.hydCap);
          if (lod > 0) { const r = rot + PI / 2; for (const sgn of [-1, 1]) F.geom(cyl(0.05, 0.05, 0.1, 6), new THREE.Matrix4().compose(new V3(x + Math.sin(r) * 0.14 * sgn, Y + 0.42, z + Math.cos(r) * 0.14 * sgn), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r, PI / 2, 'YXZ')), new V3(1, 1, 1)), COL.hydCap); }
        } else if (it.k === 'abribus') {   // repli simple : toit, fond et deux montants
          const e = it.e, P = (u, v) => [x + e.a[0] * u + e.n[0] * v, z + e.a[1] * u + e.n[1] * v], bx = (u0, v0, u1, v1, y0, y1, c) => { const A = P(u0, v0), C = P(u1, v1); F.box(Math.min(A[0], C[0]), y0, Math.min(A[1], C[1]), Math.max(A[0], C[0]), y1, Math.max(A[1], C[1]), c, {}); };
          bx(-1.65, -0.82, 1.65, 0.82, Y + 2.42, Y + 2.52, COL.iron); bx(-1.55, 0.55, 1.55, 0.62, Y + 0.3, Y + 2.42, COL.binTop);
          for (const u of [-1.55, 1.55]) bx(u - 0.04, -0.6, u + 0.04, 0.62, Y, Y + 2.42, COL.iron);
        } else if (it.k === 'arceaux') {
          const e = it.e, n = 3;
          for (let i = 0; i < n; i++) {
            const du = (i - (n - 1) / 2) * 0.8, p0 = [x + e.a[0] * du - e.n[0] * 0.3, z + e.a[1] * du - e.n[1] * 0.3], p1 = [x + e.a[0] * du + e.n[0] * 0.3, z + e.a[1] * du + e.n[1] * 0.3];
            // arceau cintré : un seul tube lisse (jambes droites + coude arrondi), sans facettes
            const top = Y + 0.82, k = 0.14, c = new THREE.CurvePath(), P = (q, y, o) => new V3(q[0] + e.n[0] * o, y, q[1] + e.n[1] * o);
            c.add(new THREE.LineCurve3(P(p0, Y, 0), P(p0, top - k, 0)));
            c.add(new THREE.QuadraticBezierCurve3(P(p0, top - k, 0), P(p0, top, 0), P(p0, top, k)));
            c.add(new THREE.LineCurve3(P(p0, top, k), P(p1, top, -k)));
            c.add(new THREE.QuadraticBezierCurve3(P(p1, top, -k), P(p1, top, 0), P(p1, top - k, 0)));
            c.add(new THREE.LineCurve3(P(p1, top - k, 0), P(p1, Y, 0)));
            B.geom(new THREE.TubeGeometry(c, [12, 16, 24, 32][lod], 0.025, [5, 6, 8, 10][lod], false), new THREE.Matrix4(), COL.iron);
          }
        } else if (it.k === 'bac') {
          const e = it.e, hu = 0.8, hv = 0.33, ax = Math.abs(e.a[0]) * hu + Math.abs(e.n[0]) * hv, az = Math.abs(e.a[1]) * hu + Math.abs(e.n[1]) * hv;
          F.box(x - ax, Y, z - az, x + ax, Y + 0.5, z + az, COL.conc, {});
          F.box(x - ax - 0.03, Y + 0.5, z - az - 0.03, x + ax + 0.03, Y + 0.55, z + az + 0.03, COL.wood, {});
          F.box(x - ax + 0.05, Y + 0.5, z - az + 0.05, x + ax - 0.05, Y + 0.555, z + az - 0.05, COL.soil, {});
          const nb = lod === 0 ? 1 : 3;
          for (let i = 0; i < nb; i++) {
            const du = nb === 1 ? 0 : (i - 1) * 0.5;
            F.geom(feuil, M(x + e.a[0] * du, Y + 0.78, z + e.a[1] * du, i, 0.3, 0.26, 0.26), COL.leaf[i % 4]);
            if (lod > 1) F.geom(new THREE.IcosahedronGeometry(1, 0), M(x + e.a[0] * du + 0.08, Y + 0.98, z + e.a[1] * du, i, 0.07), COL.flower[i % 3]);
          }
        } else if (it.k === 'arbre') {
          const h = 3.35 + ((x * 7 + z * 13) % 1 + 1) % 1 * 0.5;           // tronc dégagé : houppier au-dessus des auvents (3,15 m)
          B.box(x - 0.6, Y + 0.003, z - 0.6, x + 0.6, Y + 0.006, z + 0.6, COL.grille, {});
          if (lod > 0) for (let i = -2; i <= 2; i++) { B.box(x + i * 0.22 - 0.02, Y + 0.006, z - 0.55, x + i * 0.22 + 0.02, Y + 0.009, z + 0.55, COL.ochre, {}); }
          T.geom(cyl(0.11, 0.16, h), M(x, Y + h / 2, z), COL.bark);
          if (lod > 0) { rodT([x, Y + h - 0.6, z], [x + 0.45, Y + h + 0.15, z + 0.2], 0.06, COL.bark); rodT([x, Y + h - 0.5, z], [x - 0.35, Y + h + 0.2, z - 0.3], 0.06, COL.bark);
            for (const s of [-1, 1]) rod([x + 0.35 * s, Y, z], [x + 0.35 * s, Y + 1.4, z], 0.018, COL.iron); }       // tuteurs
          const c0 = Y + h + 0.15, nb = lod === 0 ? 1 : lod === 1 ? 3 : 5;
          for (let i = 0; i < nb; i++) {
            const a = i * 2.4 + x, rr = nb === 1 ? 0 : 0.55, sc = nb === 1 ? 1.25 : 0.85 + (i % 2) * 0.15;
            T.geom(feuil, M(x + Math.cos(a) * rr, c0 + sc * 0.8 + (i === 0 ? 0.35 : 0), z + Math.sin(a) * rr, a, sc, sc * 0.8, sc), COL.leaf[i % 4]);
          }
          it.c0 = c0; it.y1 = c0 + 2.4;
        } else if (it.k === 'feu') {
          const [fx, fz] = it.face, ry = Math.atan2(fx, fz);
          B.geom(cyl(0.12, 0.14, 0.08), M(x, Y + 0.04, z), COL.iron);
          B.geom(cyl(0.05, 0.06, 3.2), M(x, Y + 1.6, z), COL.iron);
          const hx = x + fx * 0.12, hz = z + fz * 0.12;
          B.geom(new THREE.BoxGeometry(0.3, 0.86, 0.2), M(hx, Y + 2.85, hz, ry), COL.iron);
          const lens = [[COL.red, 3.12], [COL.amber, 2.85], [COL.green, 2.58]];
          for (let k = 0; k < 3; k++) {
            const ly = Y + lens[k][1], lx = hx + fx * 0.105, lz = hz + fz * 0.105;
            if (k === 0) FX.push({ x: lx, y: ly, z: lz, fx, fz, ry, ped: false });
            const lit = false;                                                   // état réel posé dynamiquement (LY.RueDense)
            (lit ? G : B).geom(new THREE.CylinderGeometry(0.075, 0.075, 0.02, SEG).rotateX(PI / 2), M(lx, ly, lz, ry), lit ? lens[k][0] : new THREE.Color(lens[k][0]).multiplyScalar(0.25));
            if (lod > 0) B.geom(new THREE.BoxGeometry(0.2, 0.025, 0.12), M(hx + fx * 0.15, ly + 0.1, hz + fz * 0.15, ry), COL.iron);  // visières
          }
          if (lod > 0) { // boîtier piéton tourné vers le passage
            const px = x - fz * 0.09, pz = z + fx * 0.09;
            B.geom(new THREE.BoxGeometry(0.22, 0.4, 0.16), M(px, Y + 2.05, pz, ry + PI / 2), COL.iron);
            B.geom(new THREE.BoxGeometry(0.12, 0.12, 0.01), M(px - fz * 0.081, Y + 2.12, pz + fx * 0.081, ry + PI / 2), new THREE.Color(COL.red).multiplyScalar(0.25));
            FX.push({ x: px - fz * 0.086, y: Y + 2.12, z: pz + fx * 0.086, fx: -fz, fz: fx, ry: ry + PI / 2, ped: true });
          }
        }
      }
      return { B, G, T, F, FX, cnt, tris: (B.p.length + G.p.length + T.p.length + F.p.length) / 9 };
    }

    /* Quatre affiches dessinées (canvas 1024×672) : boissons, concert, voyage, exposition — marques et lieux inventés. */
    function affiches() {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 688; const x = c.getContext('2d');
      const T = [['#0f4a5c', '#f2b24a', 'SOLÉA', "L'eau qui pétille"], ['#3a1636', '#ff8a5a', 'NUIT JAZZ', 'Vendredi · Le Phare'], ['#1f5a86', '#f4e4c0', 'YLMARA', 'Partez au large'], ['#6a2418', '#f0d8a8', 'OCRES', 'Musée des Terres']];
      T.forEach(([bg, fg, t, st], i) => {
        const X = i * 256; x.save(); x.beginPath(); x.rect(X, 0, 256, 688); x.clip();
        const g = x.createLinearGradient(0, 0, 0, 688); g.addColorStop(0, bg); g.addColorStop(1, '#120e12'); x.fillStyle = g; x.fillRect(X, 0, 256, 688);
        x.fillStyle = fg; x.strokeStyle = fg;
        if (i === 0) { x.globalAlpha = 0.9; x.beginPath(); x.moveTo(X + 104, 190); x.lineTo(X + 152, 190); x.lineTo(X + 154, 250); x.quadraticCurveTo(X + 184, 280, X + 180, 330); x.lineTo(X + 174, 520); x.lineTo(X + 82, 520); x.lineTo(X + 76, 330); x.quadraticCurveTo(X + 72, 280, X + 102, 250); x.fill(); x.fillStyle = bg; x.fillRect(X + 80, 350, 96, 70); x.fillStyle = '#fff'; for (let k = 0; k < 26; k++) { x.globalAlpha = 0.5; x.beginPath(); x.arc(X + 30 + (k * 53) % 200, 180 + (k * 97) % 350, 3 + k % 5, 0, 7); x.fill(); } }
        else if (i === 1) { x.lineWidth = 5; for (let k = 0; k < 5; k++) { x.globalAlpha = 0.35 + k * 0.13; x.beginPath(); for (let u = 0; u <= 256; u += 8) x.lineTo(X + u, 300 + k * 26 + Math.sin(u * 0.03 + k * 0.7) * 34); x.stroke(); } x.globalAlpha = 1; for (const [a, b] of [[60, 330], [130, 290], [200, 380]]) { x.beginPath(); x.ellipse(X + a, b, 17, 12, -0.4, 0, 7); x.fill(); x.fillRect(X + a + 12, b - 78, 5, 78); } }
        else if (i === 2) { x.beginPath(); x.arc(X + 172, 260, 44, 0, 7); x.fill(); for (let k = 0; k < 6; k++) { x.fillStyle = ['#2d7fae', '#276f9c', '#216089', '#1b5176', '#154263', '#0f3350'][k]; x.beginPath(); x.moveTo(X, 688); for (let u = 0; u <= 256; u += 8) x.lineTo(X + u, 360 + k * 34 + Math.sin(u * 0.045 + k * 1.7) * 9); x.lineTo(X + 256, 688); x.fill(); } x.fillStyle = '#fff'; x.beginPath(); x.moveTo(X + 92, 400); x.lineTo(X + 92, 268); x.lineTo(X + 150, 392); x.fill(); x.beginPath(); x.moveTo(X + 84, 400); x.lineTo(X + 84, 296); x.lineTo(X + 48, 394); x.fill(); x.fillStyle = '#5a2a1a'; x.beginPath(); x.moveTo(X + 40, 408); x.lineTo(X + 160, 408); x.lineTo(X + 138, 432); x.lineTo(X + 60, 432); x.fill(); }
        else { for (let k = 0; k < 9; k++) { x.globalAlpha = 0.92; x.fillStyle = ['#e0a050', '#b85a30', '#f0d8a8', '#8a3a22'][k % 4]; x.beginPath(); x.ellipse(X + 128 + Math.sin(k * 2.1) * 62, 370 + Math.cos(k * 1.7) * 130, 46 - k * 3, 74 - k * 5, k * 0.7, 0, 7); x.fill(); } }
        x.globalAlpha = 1; x.fillStyle = fg; x.textAlign = 'center'; x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 6;
        let fs = 58; do { fs -= 2; x.font = 'bold ' + fs + 'px Georgia, serif'; } while (x.measureText(t).width > 226); x.fillText(t, X + 128, 116);
        x.font = '24px Arial, sans-serif'; x.fillStyle = '#fff'; x.fillText(st, X + 128, 612); x.restore();
      });
      const tx = new THREE.CanvasTexture(c); tx.anisotropy = 4; return tx;
    }

    /* ---------- Assemblage ---------- */
    const lod = Math.max(0, Math.min(3, (LY.gfx && LY.gfx.lod) | 0));
    const P = plan(lod), R = build(P);
    const mesh = R.B.mesh(W.plainMat || new THREE.MeshPhongMaterial({ vertexColors: true }));
    mesh.castShadow = lod > (LY.gfx && LY.gfx.touch ? 1 : 0); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'rues';  // bordures au ras du sol : sans ombre portée sur téléphone bas/moyen
    const gmesh = R.G.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })); gmesh.frustumCulled = false; gmesh.name = 'ruesFeux';
    const mcells = R.B.meshCells(mesh.material, 32, 'rues'); for (const m of mcells.children) { m.castShadow = mesh.castShadow; m.receiveShadow = true; }
    scene.add(mcells, gmesh);  // S.mesh reste le maillage complet (hors scène) pour les contrôles
    const tmesh = R.T.mesh(W.plainMat || new THREE.MeshPhongMaterial({ vertexColors: true }));
    tmesh.castShadow = lod > 0; tmesh.receiveShadow = true; tmesh.frustumCulled = false; tmesh.name = 'ruesArbres'; scene.add(tmesh);
    // Arbres GLB feuillus balancés par le vent à la place des formes simples (repli conservé si le chargement échoue)
    const trees = P.items.filter(it => it.k === 'arbre');
    if (LY.Glb && trees.length) LY.Glb.promise.then(() => {
      if (!LY.Glb.ready) return;
      const g = LY.Glb.placeTrees(trees.map((it, i) => ({ x: it.x, y: Y, z: it.z, rot: i * 2.1 + it.x, s: (it.y1 - Y) / 6.3 })), { wind: true }, [0.6, 0.15, 0.25]);
      g.name = 'ruesArbresGlb'; scene.add(g); tmesh.visible = false; S.treeGlb = g;
    });
    // Mobilier Sculta (assets/props) en instances à la place des formes simples : potelets, corbeilles, bornes, bacs, abribus
    const fcells = R.F.meshCells(W.plainMat || new THREE.MeshPhongMaterial({ vertexColors: true }), 32, 'ruesMobilier');
    for (const m of fcells.children) { m.castShadow = lod > 0; m.receiveShadow = true; }
    scene.add(fcells);
    const PK = { potelet: ['potelet', 0], corbeille: ['poubelle', 0], borne: ['borne', -PI / 2], bac: ['jardiniere', 0], abribus: ['abribus', PI] };
    if (LY.Glb) LY.Glb.promise.then(() => {
      const Gb = LY.Glb; if (!Gb.ready || Object.values(PK).some(([n]) => !Gb.prop(n))) return;
      const g = new THREE.Group(); g.name = 'ruesMobilierGlb';
      for (const k in PK) { const l = P.items.filter(it => it.k === k); if (l.length) g.add(Gb.place(Gb.prop(PK[k][0]), l.map(it => ({ x: it.x, y: Y, z: it.z, rot: it.rot + PK[k][1] })), { lo: Gb.prop(PK[k][0] + '_l'), cell: 32 })); }
      // affiches des abribus (réclames inventées) posées sur les deux faces du caisson lumineux
      const bus = P.items.filter(it => it.k === 'abribus');
      if (bus.length) {
        const A = new LY.Builder(), blanc = new THREE.Color(1, 1, 1);
        bus.forEach((it, i) => {
          const r = it.rot + PI, cr = Math.cos(r), sr = Math.sin(r), pt = (x, y, z) => [it.x + x * cr + z * sr, Y + y, it.z - x * sr + z * cr];
          for (const s of [-1, 1]) { const x = 1.54 + s * 0.072, k = (i * 2 + (s > 0 ? 1 : 0)) % 4, u0 = k / 4, u1 = u0 + 0.25, z = -0.03;
            A.quad(pt(x, 0.52, z + s * 0.29), pt(x, 0.52, z - s * 0.29), pt(x, 2.08, z - s * 0.29), pt(x, 2.08, z + s * 0.29), blanc, [u0, 0, u1, 0, u1, 1, u0, 1]); }
        });
        const am = A.mesh(LY.matLueur(0.62, 0.72, { map: affiches() })); am.name = 'ruesAffiches'; am.frustumCulled = false; g.add(am);
      }
      scene.add(g); fcells.visible = false; S.mobGlb = g;
    });
    const cols = [];
    for (const it of P.items) {
      const t = it.k === 'arbre' ? 0.16 : it.k === 'feu' ? 0.08 : null;
      const b = t ? { x0: it.x - t, x1: it.x + t, y0: 0, y1: it.y1, z0: it.z - t, z1: it.z + t, on: true, tag: 'rues' }
        : { x0: it.x0, x1: it.x1, y0: 0, y1: it.y1, z0: it.z0, z1: it.z1, on: true, tag: 'rues' };
      cols.push(W.addCollider(b));
    }
    const S = {
      lod, items: P.items.map(({ e, ...o }) => o), counts: Object.assign({}, R.cnt, { lampadaire: lampPos.length }), cols, mesh, gmesh, tmesh, feux: R.FX, tris: R.tris,
      blocks: blocks.map(b => [b.x0, b.z0, b.x1, b.z1]), tact: P.tact, stops: P.stops,
      plan: (l) => { const p = plan(l), r = build(p); return { n: p.items.length, tris: r.tris, counts: r.cnt }; }
    };
    LY.rues = S;
    return S;
  };
})();
