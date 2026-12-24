/* LY10 — Karting et arcade (étape 12 undecies)
   3 pistes de karting : Solène couverte (halle voûtée), circuit du port, piste du sel rouge sur LY10 ;
   karts sculptés (châssis tubulaire, carénages, moteur, roues tournantes), physique propre (adhérence,
   glisse et turbo de dérive sur le sel), rivaux sur la trajectoire ; salle d'arcade de Solène aux bornes
   sculptées proposant trois mini-jeux originaux (Grêle de sel, Phare de Solène, Lanternes), records dans le Carnet. */
(function () {
  'use strict';
  LY.makeKarting = function (ctx) {
    const { scene, W, P, hero, camera, getMis, getDrive, toast, isTouch } = ctx;
    const V3 = THREE.Vector3, PI = Math.PI;
    const sfx = (n) => LY.sfx && LY.sfx(n);
    const C = (h) => new THREE.Color(h);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const LOD = clamp((LY.gfx && LY.gfx.lod) | 0, 0, 3);
    const SEG = [6, 8, 12, 16][LOD];
    let seed = 61231; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const OX = (LY.ly10 && LY.ly10.OX) || 0, OZ = (LY.ly10 && LY.ly10.OZ) || -2700;
    const TG = new THREE.Group(), LG = new THREE.Group(), RG = new THREE.Group(); scene.add(TG, LG, RG); LG.visible = false;

    // ---------- outils de modelage (formes sculptées, pas de boîtes nues)
    function M(x, y, z, rx, ry, rz, sx, sy, sz) { const s = sx == null ? 1 : sx; return new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new V3(s, sy == null ? s : sy, sz == null ? s : sz)); }
    function put(B, g, col, m) { const ng = g.index ? g.toNonIndexed() : g.clone(); if (m) ng.applyMatrix4(m); if (!ng.attributes.normal) ng.computeVertexNormals(); const c = col instanceof THREE.Color ? col : new THREE.Color(col); const Pa = ng.attributes.position.array, N = ng.attributes.normal.array; for (let i = 0; i < Pa.length; i += 3) { B.p.push(Pa[i], Pa[i + 1], Pa[i + 2]); B.n.push(N[i], N[i + 1], N[i + 2]); B.c.push(c.r, c.g, c.b); B.uv.push(0.01, 0.01); } }
    function rod(B, a, b, r, col, seg, m) { const A = new V3(...a), D = new V3(...b).sub(A), h = D.length(); const g = new THREE.CylinderGeometry(r, r, h, seg || 6, 1); const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize()); const mm = new THREE.Matrix4().compose(A.add(D.multiplyScalar(0.5)), q, new V3(1, 1, 1)); if (m) mm.premultiply(m); put(B, g, col, mm); }
    const ell = (B, x, y, z, sx, sy, sz, col, m) => put(B, new THREE.SphereGeometry(1, SEG + 2, SEG), col, m ? M(x, y, z, 0, 0, 0, sx, sy, sz).premultiply(m) : M(x, y, z, 0, 0, 0, sx, sy, sz));
    const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n || SEG + 2);
    const MAT = new THREE.MeshPhongMaterial({ shininess: 18, specular: 0x221510, vertexColors: true });
    const MAT2 = MAT.clone(); MAT2.side = THREE.DoubleSide;
    const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
    const mk = (B, grp, glow, mat) => { const m = B.mesh(glow ? GLOW : mat || MAT); if (!glow) { m.castShadow = LOD > 1; m.receiveShadow = true; } (grp || TG).add(m); return m; };
    const signTex = (txt, w, h, px) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      g.fillStyle = '#2a1a10'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffc86b'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#ffc86b'; g.font = '700 ' + px + 'px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3);
      return new THREE.CanvasTexture(c);
    };
    const sign = (grp, txt, sw, sh, x, y, z, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: signTex(txt, 512, Math.round(512 * sh / sw), Math.min(60, 300 * sh / sw)) }));
      m.position.set(x, y, z); m.rotation.y = ry || 0; grp.add(m); return m;
    };
    const flags = () => { const mi = getMis(); if (!mi) return {}; const f = (mi.flags.karting = mi.flags.karting || {}); f.best = f.best || {}; f.arcade = f.arcade || {}; return f; };
    const pay = (d) => { const mi = getMis(); return mi ? mi.pay(d) : d >= 0; };
    const save = () => { const mi = getMis(); if (mi && mi.save) mi.save(); };
    const fmt = (t) => Math.floor(t / 60) + ':' + ('0' + (t % 60).toFixed(1)).slice(-4);
    const solids = []; // emprises posées par ce module (contrôle d'interpénétration)
    const box = (x0, x1, z0, z1, y1, ly) => { const b = W.addCollider({ x0, x1, y0: 0, y1: y1 || 3, z0, z1 }); b.kart = true; if (ly) b.ly10 = true; solids.push(b); return b; };
    const clearOf = (x, z, r) => { for (const b of W.near(x, z, r + 1)) if (!b.kart && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) return false; return true; };

    // ---------- tracés
    function rrect(cx, cz, hx, hz, r, step) { // rectangle arrondi parcouru (droites + quarts de cercle)
      const p = [], L = [[cx - hx + r, cz - hz, cx + hx - r, cz - hz], [cx + hx, cz - hz + r, cx + hx, cz + hz - r], [cx + hx - r, cz + hz, cx - hx + r, cz + hz], [cx - hx, cz + hz - r, cx - hx, cz - hz + r]];
      const K = [[cx + hx - r, cz - hz + r, -PI / 2], [cx + hx - r, cz + hz - r, 0], [cx - hx + r, cz + hz - r, PI / 2], [cx - hx + r, cz - hz + r, PI]];
      for (let k = 0; k < 4; k++) {
        const s = L[k], n = Math.max(1, Math.round(Math.hypot(s[2] - s[0], s[3] - s[1]) / step));
        for (let i = 0; i < n; i++) p.push([s[0] + (s[2] - s[0]) * i / n, s[1] + (s[3] - s[1]) * i / n]);
        const c = K[k], m = Math.max(3, Math.round(r * PI / 2 / step));
        for (let i = 0; i < m; i++) { const a = c[2] + PI / 2 * i / m; p.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); }
      }
      return p;
    }
    function chaikin(p, n) { for (let k = 0; k < n; k++) { const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } p = q; } return p; }
    const rot = (p, k) => p.slice(k).concat(p.slice(0, k));
    const portPts = rrect(-418.5, 47, 37.5, 8, 7, 1.5).map(([x, z]) => { if (z > 50 && Math.abs(x + 418) < 20) { const u = (x + 418) / 20; z -= 4 * Math.pow(Math.cos(u * PI / 2), 2); } return [x, z]; }); // chicane douce côté quai
    const selPts = chaikin([[-65, -60], [0, -72], [60, -60], [72, 0], [55, 55], [10, 66], [-20, 30], [-55, 60], [-72, 10]].map(([x, z]) => [OX + 560 + x, OZ - 430 + z]), 3);
    const TRACKS = {
      solene: { kind: 'solene', name: 'Solène couverte', pts: rot(rrect(-425, -70, 26, 10, 7, 1.5), 12), w: 6, laps: 3, vmax: 15, spd: 12.2, prize: 120, y: 0.09, col: 0x4a3a34, ly: false, back: { x: -385.6, z: -70 } },
      port: { kind: 'port', name: 'Circuit du port', pts: rot(portPts, 20), w: 7, laps: 3, vmax: 17, spd: 13.6, prize: 150, y: 0.08, col: 0x54443a, ly: false, back: { x: -445, z: 28.6 } },
      sel: { kind: 'sel', name: 'Sel rouge de LY10', pts: rot(selPts, 4), w: 9, laps: 3, vmax: 20, spd: 15.4, prize: 200, y: 0.06, col: 0x7a2a1e, ly: true, drift: true, back: { x: OX + 560, z: OZ - 430 + 79 } },
    };
    function prep(T) {
      const p = T.pts; T.hw = T.w / 2; T.cum = [0]; T.minR = 1e9;
      for (let i = 0; i < p.length; i++) {
        const q = p[(i + 1) % p.length]; T.cum.push(T.cum[i] + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]));
        const a = p[(i - 1 + p.length) % p.length], b = p[i], A = Math.hypot(b[0] - a[0], b[1] - a[1]), Bq = Math.hypot(q[0] - b[0], q[1] - b[1]), Cq = Math.hypot(q[0] - a[0], q[1] - a[1]);
        const cr = Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])); if (cr > 1e-9) T.minR = Math.min(T.minR, A * Bq * Cq / (2 * cr));
      }
      T.len = T.cum[p.length];
    }
    for (const k in TRACKS) prep(TRACKS[k]);
    function along(T, s) {
      s = ((s % T.len) + T.len) % T.len; let lo = 0, hi = T.pts.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (T.cum[mid] <= s) lo = mid; else hi = mid - 1; }
      const i = lo, a = T.pts[i], b = T.pts[(i + 1) % T.pts.length], f = (s - T.cum[i]) / (T.cum[i + 1] - T.cum[i]);
      return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), i };
    }
    const side = (p, o) => ({ x: p.x + Math.cos(p.yaw) * o, z: p.z - Math.sin(p.yaw) * o }); // décalage latéral (o > 0 : à gauche du sens)
    // projection locale sur la polyligne : abscisse et écart latéral
    function project(T, x, z, i0, win) {
      const n = T.pts.length; let best = null;
      for (let k = -win; k <= win; k++) {
        const i = ((i0 + k) % n + n) % n, a = T.pts[i], b = T.pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
        const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1), px = a[0] + dx * t, pz = a[1] + dz * t, d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
        if (!best || d2 < best.d2) best = { i, t, px, pz, d2, s: T.cum[i] + Math.sqrt(L2) * t, yaw: Math.atan2(dx, dz), lat: (x - px) * Math.cos(Math.atan2(dx, dz)) - (z - pz) * Math.sin(Math.atan2(dx, dz)) };
      }
      return best;
    }

    // sol de marche : piste + vibreurs (posés à T.y, sans collisionneur) → les pieds restent à leur surface
    function ground(x, z, ymax, g) {
      if (!P.ly10 && ymax >= 0.05 && x > HALL.x0 + 0.4 && x < HALL.x1 - 0.4 && z > HALL.z0 + 0.4 && z < HALL.z1 - 0.4) g = Math.max(g, 0.05); // béton de la halle
      for (const k in TRACKS) {
        const T = TRACKS[k]; if (T.ly !== !!P.ly10 || T.y > ymax || T.y <= g) continue;
        if (!T.bb) { const xs = T.pts.map(p => p[0]), zs = T.pts.map(p => p[1]), m = T.hw + 1; T.bb = [Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m]; }
        if (x < T.bb[0] || z < T.bb[1] || x > T.bb[2] || z > T.bb[3]) continue;
        const q = project(T, x, z, 0, T.pts.length >> 1);
        if (q && q.d2 < (T.hw + 0.8) * (T.hw + 0.8)) g = T.y;
      }
      return g;
    }

    // ---------- kart sculpté (face à +z), roues tournantes, pilote assis pour les rivaux
    const tyreGeo = (r, w) => lathe([[r * 0.55, -w / 2], [r * 0.92, -w / 2], [r, -w * 0.3], [r, w * 0.3], [r * 0.92, w / 2], [r * 0.55, w / 2]], SEG + 4).rotateZ(PI / 2);
    function kartModel(col, num, pilotCol) {
      const root = new THREE.Group(), B = new LY.Builder(), dark = C(0x2a1c16), steel = C(0x8a7a6a), cc = C(col);
      // plancher galbé (contour vu de dessus extrudé, fin)
      const sh = new THREE.Shape(); sh.moveTo(-0.32, 0.95); sh.quadraticCurveTo(0, 1.08, 0.32, 0.95); sh.lineTo(0.5, 0.35); sh.lineTo(0.52, -0.7); sh.quadraticCurveTo(0.5, -0.95, 0.3, -0.98); sh.lineTo(-0.3, -0.98); sh.quadraticCurveTo(-0.5, -0.95, -0.52, -0.7); sh.lineTo(-0.5, 0.35); sh.closePath();
      put(B, new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 4 }).rotateX(PI / 2), C(0x3a2a22), M(0, 0.1, 0));
      // châssis tubulaire
      for (const sx of [-1, 1]) { rod(B, [sx * 0.42, 0.09, 0.85], [sx * 0.46, 0.09, -0.85], 0.025, steel, 6); rod(B, [sx * 0.46, 0.09, -0.85], [sx * 0.62, 0.14, -0.62], 0.022, steel, 6); rod(B, [sx * 0.42, 0.09, 0.85], [sx * 0.6, 0.14, 0.62], 0.022, steel, 6); }
      rod(B, [-0.62, 0.14, 0.62], [0.62, 0.14, 0.62], 0.025, steel, 6); rod(B, [-0.65, 0.16, -0.62], [0.65, 0.16, -0.62], 0.032, steel, 8); // essieu arrière
      // carénage avant bombé + pare-chocs + plaque de numéro
      put(B, lathe([[0, 0], [0.3, 0.02], [0.4, 0.12], [0.36, 0.3], [0.2, 0.42], [0, 0.45]], SEG + 2).rotateX(PI / 2), cc, M(0, 0.2, 0.62, 0, 0, 0, 1.1, 0.42, 0.95));
      put(B, new THREE.TorusGeometry(0.42, 0.03, 6, SEG + 4, PI).rotateX(PI / 2), steel, M(0, 0.16, 0.95, 0, PI, 0, 1, 1, 0.6));
      put(B, new THREE.CylinderGeometry(0.17, 0.19, 0.03, SEG + 4).rotateX(PI / 2), C(0xf2dcb0), M(0, 0.33, 1.02, -0.5, 0, 0, 1, 1, 1));
      // pontons latéraux
      for (const sx of [-1, 1]) ell(B, sx * 0.6, 0.2, -0.02, 0.13, 0.1, 0.5, cc);
      // baquet, colonne et volant
      put(B, lathe([[0, 0], [0.18, 0.01], [0.24, 0.12], [0.25, 0.42], [0.2, 0.46], [0.17, 0.42], [0.15, 0.12], [0, 0.1]], SEG + 2), dark, M(0, 0.12, -0.32, -0.32, 0, 0, 1, 1, 0.85));
      rod(B, [0, 0.16, 0.62], [0, 0.48, 0.34], 0.02, steel, 6);
      put(B, new THREE.TorusGeometry(0.15, 0.022, 6, SEG + 4), dark, M(0, 0.5, 0.32, -1.0, 0, 0));
      rod(B, [-0.13, 0.5, 0.32], [0.13, 0.5, 0.32], 0.012, dark, 4, M(0, 0, 0));
      // moteur, carburateur, échappement, chaîne
      put(B, new THREE.CylinderGeometry(0.12, 0.13, 0.26, SEG + 2), C(0x6a5a4a), M(0.32, 0.3, -0.62));
      for (let i = 0; i < 4; i++) put(B, new THREE.CylinderGeometry(0.15, 0.15, 0.015, SEG + 2), C(0x5a4a3c), M(0.32, 0.36 + i * 0.03, -0.62));
      ell(B, 0.32, 0.47, -0.62, 0.07, 0.05, 0.07, C(0x3a2a20));
      rod(B, [0.38, 0.28, -0.62], [0.5, 0.3, -0.92], 0.035, C(0x9a8a7a), 8); rod(B, [0.5, 0.3, -0.92], [0.5, 0.36, -1.05], 0.04, C(0x6a5a4a), 8);
      rod(B, [0.32, 0.18, -0.62], [0.32, 0.16, -0.62], 0.09, dark, 10);
      // pare-chocs arrière sculpté
      put(B, new THREE.CylinderGeometry(0.07, 0.07, 1.24, SEG + 2).rotateZ(PI / 2), cc, M(0, 0.2, -1.02, 0, 0, 0, 1, 1, 1.6));
      root.add(B.mesh(MAT));
      // numéro (texture claire, légèrement devant la plaque)
      const nt = LY.textTexture(String(num), { color: '#2a1a10', size: 84, weight: 800, w: 128, h: 128, blur: 0 });
      const np = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshBasicMaterial({ map: nt, transparent: true, depthWrite: false }));
      np.position.set(0, 0.335, 1.04); np.rotation.x = -0.5; root.add(np);
      // roues
      const wheels = [], steer = [], tB = new LY.Builder(), tg = tyreGeo(0.15, 0.16), tgr = tyreGeo(0.17, 0.2);
      put(tB, tg, C(0x1e1612)); put(tB, new THREE.CylinderGeometry(0.085, 0.085, 0.165, SEG + 2).rotateZ(PI / 2), C(0xe8cfa8));
      const rB = new LY.Builder(); put(rB, tgr, C(0x1e1612)); put(rB, new THREE.CylinderGeometry(0.095, 0.095, 0.205, SEG + 2).rotateZ(PI / 2), C(0xe8cfa8));
      const fg = tB.mesh(MAT).geometry, rg = rB.mesh(MAT).geometry;
      for (const [sx, sz, front] of [[-0.66, 0.62, 1], [0.66, 0.62, 1], [-0.72, -0.62, 0], [0.72, -0.62, 0]]) {
        const w = new THREE.Mesh(front ? fg : rg, MAT); w.castShadow = LOD > 1;
        if (front) { const pv = new THREE.Group(); pv.position.set(sx, 0.15, sz); pv.add(w); root.add(pv); steer.push(pv); }
        else { w.position.set(sx, 0.17, sz); root.add(w); }
        w.userData.r = front ? 0.15 : 0.17; wheels.push(w);
      }
      let pilot = null;
      if (pilotCol != null) { // pilote assis : combinaison, casque à visière, bras vers le volant
        const Pb = new LY.Builder(), pc = C(pilotCol);
        ell(Pb, 0, 0.62, -0.36, 0.2, 0.28, 0.15, pc); // buste
        for (const sx of [-1, 1]) { rod(Pb, [sx * 0.11, 0.24, -0.25], [sx * 0.12, 0.34, 0.22], 0.07, pc, 7); rod(Pb, [sx * 0.12, 0.34, 0.22], [sx * 0.12, 0.2, 0.55], 0.055, pc, 7); ell(Pb, sx * 0.12, 0.17, 0.62, 0.05, 0.05, 0.1, dark); }
        for (const sx of [-1, 1]) { rod(Pb, [sx * 0.2, 0.8, -0.34], [sx * 0.17, 0.6, 0.0], 0.045, pc, 6); rod(Pb, [sx * 0.17, 0.6, 0.0], [sx * 0.13, 0.52, 0.28], 0.04, pc, 6); ell(Pb, sx * 0.13, 0.52, 0.3, 0.04, 0.04, 0.04, dark); }
        ell(Pb, 0, 0.9, -0.36, 0.06, 0.05, 0.06, C(0xb07a50));
        ell(Pb, 0, 1.06, -0.35, 0.15, 0.15, 0.17, C(0xf2dcb0)); // casque
        ell(Pb, 0, 1.05, -0.21, 0.11, 0.06, 0.05, C(0x2a1a10)); // visière
        put(Pb, new THREE.TorusGeometry(0.15, 0.015, 5, SEG + 4), pc, M(0, 1.06, -0.35, PI / 2, 0, 0, 1, 1.13, 1));
        pilot = Pb.mesh(MAT); pilot.castShadow = LOD > 1; root.add(pilot);
      }
      root.traverse((o) => { if (o.isMesh && o.material === MAT) { o.castShadow = LOD > 1; o.receiveShadow = true; } });
      return { root, wheels, steer, pilot };
    }
    function spin(k, sp, dt, st) { for (const w of k.wheels) w.rotation.x += sp * dt / w.userData.r; for (const s of k.steer) s.rotation.y = st; }

    // ---------- éléments de piste
    function ribbon(T, grp) {
      const B = new LY.Builder(), n = Math.ceil(T.len / 1.5), hw = T.hw, y = T.y;
      const tri = (P1, P2, P3, c) => { for (const p of [P1, P2, P3]) { B.p.push(p.x, y, p.z); B.n.push(0, 1, 0); B.c.push(c.r, c.g, c.b); B.uv.push(0.01, 0.01); } };
      const pt = (s, o) => { const a = along(T, s), b = along(T, s + 0.75), y0 = Math.atan2(b.x - a.x, b.z - a.z); return side({ x: a.x, z: a.z, yaw: y0 }, o); };
      for (let i = 0; i < n; i++) {
        const s0 = i / n * T.len, s1 = (i + 1) / n * T.len, c = C(T.col).offsetHSL(0, 0, ((i * 7) % 3) * 0.01);
        const A0 = pt(s0, -hw), A1 = pt(s0, hw), B0 = pt(s1, -hw), B1 = pt(s1, hw);
        tri(A0, B0, A1, c); tri(A1, B0, B1, c);
        for (const sd of [-1, 1]) {
          const kc = C((i >> 1) % 2 ? 0xc8462a : 0xf2dcb0), K0 = pt(s0, sd * hw), K1 = pt(s0, sd * (hw + 0.8)), K2 = pt(s1, sd * hw), K3 = pt(s1, sd * (hw + 0.8));
          if (sd > 0) { tri(K0, K2, K1, kc); tri(K1, K2, K3, kc); } else { tri(K0, K1, K2, kc); tri(K1, K3, K2, kc); }
        }
        if (i % 6 === 3) { const L0 = pt(s0, -0.08), L1 = pt(s0, 0.08), L2 = pt(s0 + 1.2, -0.08), L3 = pt(s0 + 1.2, 0.08); B.p.push(L0.x, y + 0.004, L0.z, L2.x, y + 0.004, L2.z, L1.x, y + 0.004, L1.z, L1.x, y + 0.004, L1.z, L2.x, y + 0.004, L2.z, L3.x, y + 0.004, L3.z); for (let k = 0; k < 6; k++) { B.n.push(0, 1, 0); B.c.push(0.85, 0.74, 0.55); B.uv.push(0.01, 0.01); } }
      }
      const m = mk(B, grp); m.castShadow = false; return m;
    }
    function gantry(grp, T, glowCol, ly) {
      const p = along(T, 0), B = new LY.Builder(), G = new LY.Builder(), m = M(p.x, 0, p.z, 0, p.yaw, 0), hw = T.hw + 1.25;
      for (const sx of [-hw, hw]) {
        put(B, lathe([[0.38, 0], [0.32, 0.3], [0.25, 3.4], [0.31, 4.3], [0, 4.4]], SEG), C(0x5a3020), M(sx, 0, 0).premultiply(m));
        const w = new V3(sx, 0, 0).applyMatrix4(m); box(w.x - 0.4, w.x + 0.4, w.z - 0.4, w.z + 0.4, 4.4, ly);
      }
      put(B, new THREE.CylinderGeometry(0.28, 0.28, hw * 2, SEG).rotateZ(PI / 2).translate(0, 4.3, 0), C(0x3a2418), m);
      for (let i = 0; i < 12; i++) put(B, new THREE.BoxGeometry(hw * 2 / 12, 0.42, 0.08), C(i % 2 ? 0x2a1a10 : 0xf2dcb0), M(-hw + (i + 0.5) * hw * 2 / 12, 4.8, 0).premultiply(m));
      for (let i = 0; i < 5; i++) put(G, new THREE.SphereGeometry(0.15, 8, 6), C(glowCol), M(-1.4 + i * 0.7, 3.95, 0.3).premultiply(m));
      mk(B, grp); mk(G, grp, true);
      const D = new LY.Builder();
      for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) put(D, new THREE.PlaneGeometry(T.w / 10, 0.5).rotateX(-PI / 2), C((i + j) % 2 ? 0x2a1a10 : 0xf2dcb0), M(-T.w / 2 + (i + 0.5) * T.w / 10, T.y + 0.006, (j - 0.5) * 0.5).premultiply(m));
      const dm = mk(D, grp); dm.castShadow = false;
    }
    function tyres(B, x, z) { for (let i = 0; i < 3; i++) put(B, new THREE.TorusGeometry(0.36, 0.16, 6, SEG + 2).rotateX(PI / 2), C(i % 2 ? 0xc8462a : 0x2a1c16), M(x, 0.16 + i * 0.3, z)); }
    // muret de pneus le long de la piste (hors bordures), en évitant le portique
    function tyreWall(T, grp, off, step, ly, skip) {
      const B = new LY.Builder(); let n = 0;
      for (let s = 0; s < T.len; s += step) {
        if (s < 2.2 || s > T.len - 2.2) continue;
        for (const sd of [-1, 1]) {
          const a = along(T, s), b = along(T, s + 0.75), q = side({ x: a.x, z: a.z, yaw: Math.atan2(b.x - a.x, b.z - a.z) }, sd * off);
          // ne pose pas de pile à l'intérieur d'un virage serré (elle mordrait sur la piste)
          const pr = project(T, q.x, q.z, a.i, 30); if (Math.sqrt(pr.d2) < T.hw + 1.4) continue;
          if (skip && skip(q.x, q.z)) continue;
          tyres(B, q.x, q.z); n++;
        }
      }
      if (n) mk(B, grp); return n;
    }

    // ---------- halle de Solène couverte (x -462..-388, z -90..-50) : murs à pilastres, voûte en berceau
    const HALL = { x0: -462, x1: -388, z0: -90, z1: -50 };
    (function hall() {
      const T = TRACKS.solene, B = new LY.Builder(), G = new LY.Builder(), { x0, x1, z0, z1 } = HALL, H = 6, th = 0.4, wall = C(0xc99a6e), pil = C(0x9a6440);
      // sol de la halle (béton ciré chaud), légèrement au-dessus du terrain
      const F = new LY.Builder(); F.box(x0 + th, 0, z0 + th, x1 - th, 0.05, z1 - th, C(0x8a7466)); const fm = mk(F, TG); fm.castShadow = false;
      // murs : boîtes épaisses + pilastres galbés + corniche
      B.box(x0, 0, z0, x1, H, z0 + th, wall); B.box(x0, 0, z1 - th, x1, H, z1, wall);
      B.box(x0, 0, z0 + th, x0 + th, H, z1 - th, wall); B.box(x1 - th, 0, z0 + th, x1, H, z1 - th, wall);
      for (let x = x0 + 4; x < x1 - 2; x += 7.2) for (const [z, d] of [[z0, -1], [z1, 1]]) put(B, lathe([[0.42, 0], [0.36, 0.25], [0.3, H - 0.4], [0.4, H]], SEG).scale(1, 1, 0.5), pil, M(x, 0, z + d * 0.08));
      for (const [z, d] of [[z0, -1], [z1, 1]]) put(B, new THREE.CylinderGeometry(0.22, 0.22, x1 - x0 + 0.4, SEG).rotateZ(PI / 2), pil, M((x0 + x1) / 2, H, z + d * 0.1));
      // portail est (fermé, à deux battants cloutés) + enseigne
      const dx = x1 + 0.02, dz = -70;
      B.box(dx, 0, dz - 3.2, dx + 0.14, 4.2, dz + 3.2, C(0x6a3a26));
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) put(B, new THREE.SphereGeometry(0.06, 6, 4), C(0xffc86b), M(dx + 0.16, 0.6 + k * 0.8, dz + s * 2.6));
      put(B, new THREE.CylinderGeometry(0.035, 0.035, 4.1, 6), C(0x2a1a10), M(dx + 0.16, 2.1, dz));
      for (const s of [-1, 1]) put(B, new THREE.TorusGeometry(0.16, 0.03, 6, 10).rotateY(PI / 2), C(0xffc86b), M(dx + 0.2, 1.3, dz + s * 0.4));
      sign(TG, 'KARTING SOLÈNE', 7, 1.1, dx + 0.12, 5.1, dz, PI / 2);
      // fenêtres hautes lumineuses (bandeaux) sur les longs côtés
      for (let x = x0 + 7.6; x < x1 - 4; x += 7.2) for (const z of [z0 - 0.04, z1 + 0.04]) put(G, new THREE.PlaneGeometry(4.2, 0.9), C(0xffd9a0), M(x, 4.6, z, 0, z < -70 ? PI : 0, 0));
      mk(B, TG);
      // voûte en berceau (demi-cylindre aplati) + pignons
      const V = new LY.Builder(), R = (z1 - z0) / 2, cz = (z0 + z1) / 2, L = x1 - x0;
      put(V, new THREE.CylinderGeometry(R, R, L, 28, 1, true, 0, PI).rotateZ(PI / 2).rotateX(-PI / 2), C(0xb5643e), M((x0 + x1) / 2, H, cz, 0, 0, 0, 1, 0.3, 1));
      for (let x = x0 + 4; x < x1 - 2; x += 7.2) put(V, new THREE.TorusGeometry(R + 0.05, 0.12, 5, 28, PI).rotateY(PI / 2), C(0x8a4a2c), M(x, H, cz, 0, 0, 0, 1, 0.3, 1));
      const gs = new THREE.Shape(); gs.absellipse(0, 0, R, R * 0.3, 0, PI, false); gs.lineTo(-R, 0);
      for (const x of [x0, x1]) put(V, new THREE.ShapeGeometry(gs, 20).rotateY(PI / 2), C(0xc99a6e), M(x, H, cz));
      const vm = V.mesh(MAT2); vm.castShadow = LOD > 1; vm.receiveShadow = true; TG.add(vm);
      // suspensions lumineuses sous la voûte
      for (let x = x0 + 7.6; x < x1 - 4; x += 7.2) for (const z of [cz - 8, cz + 8]) { rod(B, [x, H + 3.2, z], [x, H + 1.0, z], 0.02, C(0x2a1a10), 4); put(G, lathe([[0, 0], [0.5, 0.05], [0.55, 0.22], [0.2, 0.36], [0, 0.4]], SEG + 2), C(0xffd08a), M(x, H + 0.7, z)); }
      mk(G, TG, true);
      // piste, portique, muret de pneus, tribunette intérieure
      ribbon(T, TG); gantry(TG, T, 0xffb347);
      const gp = along(T, 0); tyreWall(T, TG, T.hw + 2.4, 2.1, false, (x, z) => Math.hypot(x - gp.x, z - gp.z) < 3);
      box(x0, x1, z0, z1, H + 6); // toute la halle est pleine pour le marcheur (on n'y entre qu'en course)
      // guichet extérieur près du portail
      const K = new LY.Builder(), km = M(-383.2, 0, -82.5, 0, -PI / 2, 0);
      put(K, lathe([[0, 0], [1.1, 0], [1.15, 0.1], [1.05, 1.0], [1.2, 1.05], [1.2, 1.12], [0, 1.12]], SEG + 2).scale(1, 1, 0.45), C(0x6a3a26), km);
      for (const sx of [-1.15, 1.15]) put(K, new THREE.CylinderGeometry(0.07, 0.09, 2.7, 6).translate(sx, 1.35, -0.45), C(0x3a2418), km);
      put(K, new THREE.CylinderGeometry(0.8, 0.8, 2.7, 12, 1, true, -PI / 2, PI).rotateZ(PI / 2).scale(1, 0.45, 1.1).translate(0, 2.7, -0.1), C(0xc8462a), km);
      const km2 = mk(K, TG); km2.material = MAT2;
      const s = sign(TG, 'COURSES · 3 TOURS', 2.4, 0.45, 0, 3.3, 0.35, 0); s.position.applyMatrix4(km); s.rotation.y = -PI / 2;
      box(-384.4, -382, -84, -81, 3);
    })();

    // ---------- circuit du port (x -460..-376, z 34..59)
    (function port() {
      const T = TRACKS.port, B = new LY.Builder(), G = new LY.Builder();
      ribbon(T, TG); gantry(TG, T, 0xe8742a);
      const gp = along(T, 0);
      tyreWall(T, TG, T.hw + 2.2, 3.2, false, (x, z) => Math.hypot(x - gp.x, z - gp.z) < 3.2 || z > 60.6 || !clearOf(x, z, 0.6)
        || (x > -402.2 && x < -397.8 && z > 59.2)); // laisse libre le départ du ponton (amours.js, x -401..-399, z ≥ 60,5)
      // tribune face à la ligne droite de départ
      const sx = gp.x + 3, sz = 31.8, len = 14;
      for (let i = 0; i < 4; i++) put(B, new THREE.BoxGeometry(len, 0.5, 1.0), C(i % 2 ? 0x8a5236 : 0x7a462e), M(sx, 0.25 + i * 0.5, sz - i * 0.95));
      for (let i = 0; i < 4; i++) put(B, new THREE.BoxGeometry(len, 0.5 * (i + 1), 0.95), C(0x5a3424), M(sx, 0.25 * (i + 1), sz - i * 0.95 - 0.02));
      for (const ox of [-len / 2 + 0.3, 0, len / 2 - 0.3]) put(B, new THREE.CylinderGeometry(0.1, 0.12, 4.0, 6), C(0x3a2418), M(sx + ox, 2.0, sz - 3.3));
      put(B, new THREE.CylinderGeometry(2.4, 2.4, len + 0.6, 14, 1, true, 0, PI / 2).rotateZ(PI / 2).scale(1, 0.4, 1).translate(0, 3.7, -1.3), C(0xd9773a), M(sx, 0, sz));
      for (let i = 0; i < 4; i++) for (let k = 0; k < 10; k++) {
        if (rnd() < 0.35) continue;
        const x = sx - len / 2 + 0.7 + k * 1.4 + (rnd() - 0.5) * 0.3, y = 0.5 + i * 0.5, z = sz - i * 0.95 - 0.1;
        put(B, new THREE.SphereGeometry(1, 7, 5), C([0xc8462a, 0xf2b880, 0xd8a24a, 0x8a3a20, 0xf2dcb0][(k + i) % 5]), M(x, y + 0.35, z, 0, 0, 0, 0.22, 0.32, 0.16));
        put(B, new THREE.SphereGeometry(0.12, 7, 5), C([0xb07a50, 0x6a4028, 0xd9a878][(k * 3 + i) % 3]), M(x, y + 0.8, z));
      }
      box(sx - len / 2, sx + len / 2, sz - 3.5, sz + 0.5, 2.2);
      // guichet + enseigne (tourné vers la ville)
      const km = M(-445, 0, 31.4, 0, PI, 0);
      put(B, lathe([[0, 0], [1.1, 0], [1.15, 0.1], [1.05, 1.0], [1.2, 1.05], [1.2, 1.12], [0, 1.12]], SEG + 2).scale(1, 1, 0.45), C(0x6a3a26), km);
      for (const ox of [-1.15, 1.15]) put(B, new THREE.CylinderGeometry(0.07, 0.09, 2.7, 6).translate(ox, 1.35, -0.45), C(0x3a2418), km);
      put(B, new THREE.CylinderGeometry(0.8, 0.8, 2.7, 12, 1, true, -PI / 2, PI).rotateZ(PI / 2).scale(1, 0.45, 1.1).translate(0, 2.7, -0.1), C(0xe8742a), km);
      put(G, new THREE.TorusGeometry(0.12, 0.04, 6, 10).translate(0, 3.0, 0.45), C(0xffc86b), km);
      const s = sign(TG, 'KARTING DU PORT', 2.4, 0.45, 0, 3.3, 0.35, 0); s.position.applyMatrix4(km); s.rotation.y = PI;
      box(-446.4, -443.6, 30.4, 32.6, 3);
      // mâts d'éclairage galbés aux quatre coins
      for (const [x, z] of [[-461, 33.2], [-376, 33.2], [-461, 60.4], [-376, 60.4]]) {
        if (!clearOf(x, z, 0.5)) continue;
        put(B, lathe([[0.22, 0], [0.16, 0.4], [0.09, 7.6], [0.12, 8]], SEG), C(0x3a2418), M(x, 0, z));
        put(B, lathe([[0, 0], [0.45, 0.05], [0.5, 0.2], [0, 0.32]], SEG + 2), C(0x5a3020), M(x, 8, z));
        put(G, new THREE.CircleGeometry(0.42, SEG + 2).rotateX(PI / 2), C(0xffd08a), M(x, 7.99, z));
        box(x - 0.25, x + 0.25, z - 0.25, z + 0.25, 8);
      }
      mk(B, TG); mk(G, TG, true);
    })();

    // ---------- piste du sel rouge (LY10)
    (function sel() {
      const T = TRACKS.sel, B = new LY.Builder(), G = new LY.Builder();
      ribbon(T, LG); gantry(LG, T, 0xff8a3a, true);
      const gp = along(T, 0);
      // balises de sel cristallisé (bornes galbées lumineuses) plutôt que des pneus
      for (let s = 3; s < T.len - 3; s += 6) for (const sd of [-1, 1]) {
        const a = along(T, s), b = along(T, s + 0.75), q = side({ x: a.x, z: a.z, yaw: Math.atan2(b.x - a.x, b.z - a.z) }, sd * (T.hw + 2));
        const pr = project(T, q.x, q.z, a.i, 30); if (Math.sqrt(pr.d2) < T.hw + 1.4 || Math.hypot(q.x - gp.x, q.z - gp.z) < 3.4) continue;
        put(B, lathe([[0.3, 0], [0.26, 0.3], [0.12, 0.95], [0, 1.1]], 6), C(0xa8321e), M(q.x, 0, q.z, 0, rnd() * PI, 0));
        put(G, new THREE.OctahedronGeometry(0.13), C(0xff9a4a), M(q.x, 1.18, q.z));
      }
      // stand de départ : guichet sculpté + auvent
      const bx = T.back.x, bz = T.back.z - 2.6, km = M(bx, 0, bz, 0, 0, 0);
      put(B, lathe([[0, 0], [1.1, 0], [1.15, 0.1], [1.05, 1.0], [1.2, 1.05], [1.2, 1.12], [0, 1.12]], SEG + 2).scale(1, 1, 0.45), C(0x5a2a1c), km);
      for (const ox of [-1.15, 1.15]) put(B, new THREE.CylinderGeometry(0.07, 0.09, 2.7, 6).translate(ox, 1.35, -0.45), C(0x2a1a10), km);
      put(B, new THREE.CylinderGeometry(0.8, 0.8, 2.7, 12, 1, true, -PI / 2, PI).rotateZ(PI / 2).scale(1, 0.45, 1.1).translate(0, 2.7, -0.1), C(0xc8462a), km);
      put(G, new THREE.TorusGeometry(0.12, 0.04, 6, 10).translate(0, 3.0, 0.45), C(0xff9a4a), km);
      const s = sign(LG, 'KARTING DU SEL ROUGE', 2.6, 0.45, 0, 3.3, 0.35, 0); s.position.applyMatrix4(km);
      box(bx - 1.4, bx + 1.4, bz - 1.0, bz + 1.0, 3, true);
      const bm = mk(B, LG); bm.material = MAT2; mk(G, LG, true);
    })();

    // ---------- rivaux garés sur la grille (pilotes assis) + kart du joueur
    const RIVC = [[0xc8462a, 0xf2dcb0], [0xd8a24a, 0x6a3a26], [0x8a3a20, 0xe8742a]];
    const GRID = [-3, -6.2, -9.4], PGRID = -12.6, LANE = [-0.45, 0.45, -0.45], PLANE = 0.45;
    for (const k in TRACKS) {
      const T = TRACKS[k];
      T.rk = RIVC.map((c, i) => { const m = kartModel(c[0], [7, 12, 21][i], c[1]); (T.ly ? LG : TG).add(m.root); return m; });
      T.park = () => T.rk.forEach((m, i) => { const p = along(T, GRID[i]), q = side(p, LANE[i] * T.hw); m.root.position.set(q.x, T.y, q.z); m.root.rotation.set(0, p.yaw, 0); spin(m, 0, 0, 0); });
      T.park();
    }
    const me = kartModel(0xe8742a, 10, null); me.root.visible = false; RG.add(me.root);

    // ---------- interactions de départ (guichets)
    const SPOTS = { solene: { x: -386.4, z: -70, ly: false }, port: { x: -445, z: 29.2, ly: false }, sel: { x: TRACKS.sel.back.x, z: TRACKS.sel.back.z - 0.6, ly: true } };
    const free = () => !S && !(getDrive && getDrive()) && !arcade.open;
    for (const k in SPOTS) {
      const sp = SPOTS[k], T = TRACKS[k];
      W.interactions.push({ x: sp.x, z: sp.z, y: 0, r: 2.2, when: () => free() && !!P.ly10 === sp.ly, get label() { const b = flags().best && flags().best[k]; return 'Course de karts — ' + T.name + ' (3 tours' + (b ? ', record ' + fmt(b) : '') + ')'; }, act: () => start(k) });
    }

    // ---------- course
    let S = null, last = null, hudTxt = '', hud = null;
    (function mkHud() {
      const st = document.createElement('style');
      st.textContent = '#kart{position:absolute;left:50%;top:calc(var(--st,0px) + 92px);transform:translateX(-50%);padding:5px 16px;border-radius:14px;background:rgba(40,20,12,.72);border:1px solid rgba(255,190,110,.45);color:#ffd27a;font:600 18px Jost,sans-serif;display:none;pointer-events:none;white-space:nowrap;text-align:center;z-index:6}#kart.on{display:block}#kart small{display:block;font-size:13px;color:#f0c89a;font-weight:500}#kart big{display:block;font-size:46px;line-height:1.1;color:#ffb347}';
      document.head.appendChild(st); hud = document.createElement('div'); hud.id = 'kart'; (document.getElementById('hud') || document.body).appendChild(hud);
    })();
    const setHud = (h) => {
      if (h !== hudTxt) { hudTxt = h; hud.innerHTML = h; hud.classList.toggle('on', !!h); }
      // Sous la bulle de dialogue si elle est ouverte (pas de chevauchement)
      let top = '';
      if (h && document.body.classList.contains('saying')) { const sb = document.getElementById('say'); const r = sb && sb.getBoundingClientRect(); if (r && r.height) top = Math.round(r.bottom + 8) + 'px'; }
      if (hud.style.top !== top) hud.style.top = top;
    };
    function seat(c) { if (!c.legL) return; for (const Lg of [c.legL, c.legR]) { Lg.t.rotation.x = -1.35; Lg.k.rotation.x = 1.55; } c.legL.t.rotation.z = -0.12; c.legR.t.rotation.z = 0.12; }
    function resetPose() { hero.root.rotation.order = 'XYZ'; hero.root.rotation.x = 0; hero.root.rotation.z = 0; hero.root.position.copy(P.pos); }
    function start(kind) {
      const T = TRACKS[kind]; if (!T || S || (getDrive && getDrive())) return false;
      if (!!P.ly10 !== T.ly) return false;
      const p = along(T, PGRID), q = side(p, PLANE * T.hw);
      S = { kind, T, prog: PGRID, seg: p.i, sl: ((PGRID % T.len) + T.len) % T.len, h: p.yaw, vh: p.yaw, sp: 0, st: 0, count: 3, t: 0, boost: 0, dHeld: 0, boosts: 0, maxDrift: 0, wrong: 0, bump: 0, back: T.back,
        rivals: T.rk.map((m, i) => ({ m, s: GRID[i], lane: LANE[i], spd: T.spd * [1.04, 0.97, 0.9][i], sp: 0, yaw: along(T, GRID[i]).yaw, ph: i * 1.7 })) };
      P.dancing = false; P.vel.set(0, 0); P.speed = 0; P.pos.set(q.x, T.y, q.z);
      me.root.visible = true; me.root.position.set(q.x, T.y, q.z); me.root.rotation.set(0, p.yaw, 0);
      T.park(); sfx('ui'); toast(T.name + ' — départ dans 3 s', 2.2);
      return true;
    }
    const rankOf = () => 1 + S.rivals.filter((r) => r.s > S.prog).length;
    function finish() {
      const T = S.T, pos = rankOf(), t = Math.round(S.t * 10) / 10, gain = Math.round(T.prize * [1, 0.6, 0.35, 0.2][pos - 1]);
      const f = flags(), rec = !f.best[S.kind] || t < f.best[S.kind]; if (rec) f.best[S.kind] = t;
      pay(gain); last = { kind: S.kind, ok: true, pos, t, gain, rec, boosts: S.boosts }; f.lastResult = last; save();
      toast((pos === 1 ? 'Victoire ! ' : pos + 'e place — ') + T.name + ' en ' + fmt(t) + ' · +' + gain + ' ₡' + (rec ? ' · record !' : ''), 4);
      sfx(pos === 1 ? 'coin' : 'ui'); end(true);
    }
    function end(done) {
      if (!S) return; const T = S.T;
      if (!done) last = { kind: S.kind, ok: false };
      P.pos.set(S.back.x, P.ly10 ? 0.02 : 0.03, S.back.z); P.vel.set(0, 0); P.speed = 0; P.vy = 0;
      S = null; me.root.visible = false; T.park(); setHud(''); resetPose();
    }
    function stepRivals(dt) {
      const T = S.T, go = S.count <= 0;
      for (const r of S.rivals) {
        const p = along(T, r.s), a2 = along(T, r.s + 6), bend = Math.abs(wrap(a2.yaw - p.yaw));
        const want = go ? r.spd * (1 - clamp(bend * 0.5, 0, 0.32)) * (r.s >= T.laps * T.len ? 0.5 : 1) : 0;
        r.sp += (want - r.sp) * (1 - Math.exp(-1.3 * dt)); r.s += r.sp * dt; r.ph += dt * 0.35;
        const o = (r.lane + Math.sin(r.ph) * 0.12) * T.hw, p2 = along(T, r.s), p3 = along(T, r.s + 3), q = side(p2, o);
        const yaw = Math.atan2(p3.x - p2.x, p3.z - p2.z); r.yaw = yaw;
        r.m.root.position.set(q.x, T.y, q.z); r.m.root.rotation.set(0, yaw, 0);
        spin(r.m, r.sp, dt, clamp(wrap(p3.yaw - p2.yaw) * 2, -0.4, 0.4));
      }
    }
    function step(dt, inp) {
      if (!S) return; const T = S.T; dt = Math.min(dt, 0.05);
      stepRivals(dt);
      if (S.count > 0) { S.count -= dt; P.speed = 0; P.vel.set(0, 0); if (S.count <= 0) sfx('ui'); return; }
      S.t += dt; if (S.t > 300) { toast('Course abandonnée (temps écoulé)', 2.5); end(false); return; }
      const ix = clamp(inp.ix || 0, -1, 1), iz = clamp(inp.iz || 0, -1, 1), brake = iz < -0.1, thr = iz > 0.1 ? iz : 0;
      if (S.boost > 0) S.boost -= dt;
      const target = thr * T.vmax * (S.boost > 0 ? 1.25 : 1);
      const rate = brake ? 3 : target > S.sp ? 1.1 : 0.55;
      S.sp += ((brake ? 0 : target) - S.sp) * (1 - Math.exp(-rate * dt)); if (S.sp < 0.02) S.sp = 0;
      S.st += (ix * 0.42 - S.st) * (1 - Math.exp(-10 * dt));
      S.h = wrap(S.h - ix * (1.9 - S.sp * 0.02) * dt * Math.min(1, S.sp / 3));
      // adhérence : sur le sel rouge, braquer fort à haute vitesse fait glisser (dérive), puis turbo
      const drifting = T.drift && Math.abs(ix) > 0.6 && S.sp > T.vmax * 0.6, grip = drifting ? 2.2 : 12;
      S.vh = wrap(S.vh + wrap(S.h - S.vh) * (1 - Math.exp(-grip * dt)));
      let da = wrap(S.h - S.vh); if (Math.abs(da) > 0.7) { S.vh = wrap(S.h - Math.sign(da) * 0.7); da = Math.sign(da) * 0.7; }
      const dr = Math.abs(da); S.maxDrift = Math.max(S.maxDrift, dr); S.sp *= 1 - 0.18 * dr * dt;
      if (T.drift && dr > 0.3) S.dHeld += dt; else { if (S.dHeld > 0.6) { S.boost = 1.2; S.boosts++; sfx('ui'); } S.dHeld = 0; }
      P.pos.x += Math.sin(S.vh) * S.sp * dt; P.pos.z += Math.cos(S.vh) * S.sp * dt;
      // contact avec les rivaux : on rebondit, on perd un peu de vitesse
      S.bump = Math.max(0, S.bump - dt);
      for (const r of S.rivals) { const rp = r.m.root.position, dx = P.pos.x - rp.x, dz = P.pos.z - rp.z, d = Math.hypot(dx, dz); if (d < 1.5 && d > 1e-4) { P.pos.x = rp.x + dx / d * 1.5; P.pos.z = rp.z + dz / d * 1.5; if (S.bump <= 0) { S.sp *= 0.92; S.bump = 0.4; sfx('hit'); } } }
      // progression sur le tracé + confinement entre les bordures
      const pr = project(T, P.pos.x, P.pos.z, S.seg, 4); S.seg = pr.i;
      let ds = pr.s - S.sl; if (ds > T.len / 2) ds -= T.len; else if (ds < -T.len / 2) ds += T.len; S.prog += ds; S.sl = pr.s;
      const lim = T.hw - 0.6; if (Math.abs(pr.lat) > lim) { const o = Math.sign(pr.lat) * lim; P.pos.x = pr.px + Math.cos(pr.yaw) * o; P.pos.z = pr.pz - Math.sin(pr.yaw) * o; S.sp *= Math.exp(-1.6 * dt); }
      const fw = Math.cos(wrap(S.vh - pr.yaw)); S.wrong = fw < -0.3 && S.sp > 2 ? S.wrong + dt : 0;
      P.pos.y = T.y; P.ground = true; P.speed = S.sp; P.vel.set(0, 0);
      if (S.prog >= T.laps * T.len) finish();
    }
    function prompt() {
      if (S && S.sp < 1) return { label: 'Abandonner la course', act: () => { toast('Course abandonnée', 2); end(false); } };
      return null;
    }
    const anim = () => (S ? (hero.gltf ? 'drive' : 'idle') : null);
    const camT = new V3(), camL = new V3();
    function cameraHook(dt) {
      if (!S) return false;
      const h = S.h;
      camT.set(P.pos.x - Math.sin(h) * 5, P.pos.y + 2.2, P.pos.z - Math.cos(h) * 5); camera.position.lerp(camT, 1 - Math.exp(-5 * dt));
      camL.set(P.pos.x + Math.sin(h) * 4, P.pos.y + 1, P.pos.z + Math.cos(h) * 4); camera.lookAt(camL);
      const cam = ctx.getCam && ctx.getCam(); if (cam) cam.yaw = h + PI; return true;
    }
    function update(dt, T) {
      // le hall de karting (≈80k triangles) n'est dessiné que s'il est à portée du budget de vue (téléphone)
      const hx = Math.max(-462 - P.pos.x, 0, P.pos.x + 375), hz = Math.max(-90 - P.pos.z, 0, P.pos.z - 61), lite = LY.gfx && LY.gfx.touch && LY.gfx.lod < 2, vd = lite ? Math.min(200, LY.gfx.dist(Infinity, 900)) : LY.gfx && LY.gfx.dist ? LY.gfx.dist(Infinity, 900) : Infinity;  // bas/moyen : 200 m au plus, sinon le régulateur le faisait clignoter (+100 k) à travers la ville
      TG.visible = !P.ly10 && !P.ship && (!!S || Math.hypot(hx, hz) < vd); LG.visible = !!P.ly10;
      if (S) {
        const r = hero.root; r.rotation.order = 'YXZ'; r.rotation.y = S.h; r.rotation.x = 0; r.rotation.z = 0; if (!hero.gltf) seat(hero);
        me.root.position.set(P.pos.x, S.T.y, P.pos.z); me.root.rotation.set(0, S.h, 0); spin(me, S.sp, dt, S.st);
        r.position.set(P.pos.x - Math.sin(S.h) * 0.3, S.T.y + 0.12, P.pos.z - Math.cos(S.h) * 0.3);
        const lap = clamp(Math.floor(Math.max(0, S.prog) / S.T.len) + 1, 1, S.T.laps), b = flags().best[S.kind];
        if (S.count > 0) setHud('<small>' + S.T.name + '</small><big>' + Math.ceil(S.count) + '</big>');
        else setHud('Tour ' + lap + '/' + S.T.laps + ' · ' + rankOf() + 'e / 4 · ' + fmt(S.t) + (S.boost > 0 ? ' · TURBO' : '') + '<small>' + (S.wrong > 1 ? 'Mauvais sens !' : b ? 'record ' + fmt(b) : S.T.drift ? 'braquez fort pour glisser : turbo à la sortie' : 'premier à boucler 3 tours') + '</small>');
      }
      arcade.tick(dt);
    }
    function marks() {
      if (P.ly10) return [{ x: SPOTS.sel.x, z: SPOTS.sel.z, col: '#ffb347', lbl: 'K' }];
      return [{ x: SPOTS.solene.x, z: SPOTS.solene.z, col: '#ffb347', lbl: 'K' }, { x: SPOTS.port.x, z: SPOTS.port.z, col: '#ffb347', lbl: 'K' }, { x: ARC.door, z: ARC.z0 - 1.5, col: '#ffd27a', lbl: 'A' }];
    }

    // ---------- salle d'arcade de Solène (x -340..-308, z 38..58), porte sur la façade sud
    const ARC = { x0: -340, x1: -308, z0: 38, z1: 58, h: 4.2, door: -324 };
    const GAMES = [
      { id: 'grele', name: 'Grêle de sel', col: 0xc8462a, hint: '◀ ▶ : attraper les grains d’or, éviter les éclats rouges' },
      { id: 'phare', name: 'Phare de Solène', col: 0xd8a24a, hint: '◀ ▶ : tourner le faisceau, éclairer les barques' },
      { id: 'lanternes', name: 'Lanternes', col: 0xe8742a, hint: '● : lâcher la lanterne, empiler le plus haut' },
    ];
    const cabinets = [];
    (function arcadeHall() {
      const { x0, x1, z0, z1, h, door } = ARC, th = 0.3, B = new LY.Builder(), G = new LY.Builder(), wall = C(0xb8744a), trim = C(0x6a3a26);
      // murs (porte de 3 m au sud), toit plein avec dessous, acrotère galbé
      B.box(x0, 0, z0, door - 1.5, h, z0 + th, wall); B.box(door + 1.5, 0, z0, x1, h, z0 + th, wall); B.box(door - 1.5, 3.1, z0, door + 1.5, h, z0 + th, wall);
      B.box(x0, 0, z1 - th, x1, h, z1, wall); B.box(x0, 0, z0 + th, x0 + th, h, z1 - th, wall); B.box(x1 - th, 0, z0 + th, x1, h, z1 - th, wall);
      B.box(x0 - 0.1, h, z0 - 0.1, x1 + 0.1, h + 0.25, z1 + 0.1, C(0x8a4a2c), { bottom: true });
      for (const [a, b, c, d] of [[x0 - 0.1, x1 + 0.1, z0 - 0.1, z0 + 0.1], [x0 - 0.1, x1 + 0.1, z1 - 0.1, z1 + 0.1]]) put(B, new THREE.CylinderGeometry(0.16, 0.16, b - a, SEG).rotateZ(PI / 2), trim, M((a + b) / 2, h + 0.35, (c + d) / 2));
      for (const x of [door - 1.6, door + 1.6]) put(B, lathe([[0.22, 0], [0.18, 0.2], [0.15, 3.0], [0.22, 3.2]], SEG).scale(1, 1, 0.6), trim, M(x, 0, z0 - 0.06));
      put(B, new THREE.TorusGeometry(1.5, 0.12, 6, 16, PI), trim, M(door, 3.1, z0 - 0.08, 0, 0, 0, 1, 0.3, 1));
      // vitrines lumineuses de part et d'autre
      for (const x of [x0 + 4, x0 + 9, x1 - 9, x1 - 4]) put(G, new THREE.PlaneGeometry(3.2, 1.4), C(0xffc07a), M(x, 1.9, z0 - 0.02, 0, PI, 0));
      sign(TG, 'ARCADE SOLÈNE', 6, 0.9, door, 3.75, z0 - 0.06, PI);
      // moquette, panneaux lumineux au plafond, comptoir à lots
      const F = new LY.Builder(); F.box(x0 + th, 0, z0 + th, x1 - th, 0.012, z1 - th, C(0x5a2a2a)); const fm = mk(F, TG); fm.castShadow = false;
      for (let x = x0 + 4; x < x1 - 2; x += 6) for (const z of [z0 + 6, z0 + 13]) put(G, new THREE.PlaneGeometry(2.4, 0.6).rotateX(PI / 2), C(0xffe0b0), M(x, h - 0.02, z));
      put(B, lathe([[0, 0], [1.0, 0], [1.05, 0.1], [0.95, 1.0], [1.1, 1.05], [1.1, 1.12], [0, 1.12]], SEG + 2).scale(1, 1, 2.4), C(0x7a3a24), M(x0 + 1.6, 0, z0 + 9));
      for (let i = 0; i < 5; i++) ell(B, x0 + 1.4, 1.25, z0 + 6.4 + i * 1.3, 0.16, 0.16, 0.16, C([0xffb347, 0xc8462a, 0xf2dcb0, 0xd8a24a, 0xe8742a][i]));
      box(x0 + 0.4, x0 + 2.8, z0 + 6.2, z0 + 11.8, 1.2);
      // colliders des murs
      box(x0, door - 1.5, z0 - 0.05, z0 + th, h); box(door + 1.5, x1, z0 - 0.05, z0 + th, h); box(x0, x1, z1 - th, z1 + 0.05, h);
      box(x0 - 0.05, x0 + th, z0, z1, h); box(x1 - th, x1 + 0.05, z0, z1, h);
      mk(B, TG); mk(G, TG, true);
      W.rooms.push({ id: 'arcade', name: 'Arcade Solène', x0, z0, x1, z1, h, y0: 0 });
      // bornes sculptées : caisson galbé, écran incliné lumineux, panneau de commande, fronton
      for (let i = 0; i < 6; i++) {
        const g = GAMES[i % 3], x = x0 + 7 + i * 3.6, z = z1 - 1.1, m = M(x, 0, z, 0, PI, 0), K = new LY.Builder(), L = new LY.Builder();
        const side = new THREE.Shape(); side.moveTo(-0.45, 0); side.lineTo(0.35, 0); side.lineTo(0.35, 0.95); side.quadraticCurveTo(0.55, 1.05, 0.5, 1.2); side.lineTo(0.12, 1.75); side.lineTo(0.25, 1.95); side.lineTo(-0.45, 1.95); side.closePath();
        for (const sx of [-0.4, 0.34]) put(K, new THREE.ExtrudeGeometry(side, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1, curveSegments: 4 }).rotateY(-PI / 2), C(g.col), M(sx + 0.06, 0, 0).premultiply(m));
        K.box(-0.36, 0.02, -0.42, 0.36, 0.95, 0.32, C(0x2a1a14)); // caisson
        K.box(-0.36, 1.6, -0.42, 0.36, 1.95, 0.22, C(0x2a1a14), { bottom: true });
        put(K, new THREE.BoxGeometry(0.72, 0.08, 0.34), C(0x3a2418), M(0, 1.02, 0.36, 0.2, 0, 0).premultiply(m)); // panneau de commande
        put(K, lathe([[0, 0], [0.025, 0], [0.02, 0.12], [0.05, 0.14], [0.05, 0.18], [0, 0.2]], 8), C(0x2a1a10), M(-0.18, 1.06, 0.36).premultiply(m)); // manette
        for (const [bx, bc] of [[0.08, 0xc8462a], [0.2, 0xffb347]]) put(K, new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), C(bc), M(bx, 1.07, 0.38).premultiply(m));
        put(K, new THREE.BoxGeometry(0.62, 0.02, 0.16), C(0x5a3a28), M(0, 0.62, 0.33).premultiply(m)); // monnayeur
        put(L, new THREE.PlaneGeometry(0.56, 0.42), C(0xffd8a0), M(0, 1.36, 0.25, -0.35, 0, 0).premultiply(m));
        put(L, new THREE.PlaneGeometry(0.64, 0.2), C(g.col).lerp(C(0xffe0b0), 0.4), M(0, 1.78, 0.235).premultiply(m));
        mk(K, TG, false, MAT2); const lm = mk(L, TG, true);
        const nm = sign(TG, g.name.toUpperCase(), 0.6, 0.16, 0, 1.78, 0.24, 0); nm.position.applyMatrix4(m); nm.rotation.y = PI;
        box(x - 0.42, x + 0.42, z - 0.36, z + 0.45, 2);
        cabinets.push({ x, z, g, screen: lm });
        W.interactions.push({ x, z: z - 1.25, y: 0, r: 1.0, inside: true, when: () => !arcade.open && !S, get label() { const b = flags().arcade && flags().arcade[g.id]; return 'Borne — ' + g.name + ' (1 ₡' + (b ? ', record ' + b : '') + ')'; }, act: () => arcade.openGame(g.id) });
      }
    })();

    // ---------- mini-jeux de la salle d'arcade (originaux, rendu canvas 480×320, pas de hasard non déterministe)
    const AW = 480, AH = 320;
    const arcade = (function () {
      let open = false, st = null, gs = 1, keyL = false, keyR = false, padL = false, padR = false, pressQ = false;
      const el = document.createElement('div'); el.id = 'arc';
      el.innerHTML = '<div id="arcBar"><b id="arcT"></b><span id="arcS"></span><button id="arcX" aria-label="Quitter">✕</button></div><canvas id="arcC" width="' + AW + '" height="' + AH + '"></canvas><div id="arcH"></div><button class="arcB" id="arcL">◀</button><button class="arcB" id="arcR">▶</button><button class="arcB" id="arcA">●</button>';
      const css = document.createElement('style');
      css.textContent = '#arc{position:fixed;inset:0;z-index:30;background:radial-gradient(ellipse at center,rgba(58,28,16,.96),rgba(22,10,6,.98));display:none;font:600 16px Jost,sans-serif;color:#ffd27a;touch-action:none;user-select:none}#arc.on{display:block}#arcBar{position:absolute;left:0;right:0;top:0;height:42px;display:flex;align-items:center;gap:14px;padding:0 12px;padding-top:env(safe-area-inset-top,0)}#arcT{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#arcS{color:#ffb347;white-space:nowrap}#arcX{width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,190,110,.6);background:rgba(60,28,16,.9);color:#ffd27a;font-size:18px;cursor:pointer}#arcC{position:absolute;border:2px solid rgba(255,190,110,.55);border-radius:10px;background:#1c0e08;image-rendering:auto}#arcH{position:absolute;left:0;right:0;bottom:6px;text-align:center;font-size:13px;color:#f0c89a;white-space:nowrap;overflow:hidden}.arcB{position:absolute;width:64px;height:64px;border-radius:50%;border:2px solid rgba(255,190,110,.6);background:rgba(70,32,18,.85);color:#ffd27a;font-size:24px;display:none}#arc.touch .arcB{display:block}';
      document.head.appendChild(css); document.body.appendChild(el);
      const cv = el.querySelector('#arcC'), g = cv.getContext('2d'), bL = el.querySelector('#arcL'), bR = el.querySelector('#arcR'), bA = el.querySelector('#arcA');
      if (isTouch) el.classList.add('touch');
      el.querySelector('#arcX').addEventListener('click', () => close());
      const hold = (b, f) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); f(true); }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => f(false)); };
      hold(bL, (v) => { padL = v; }); hold(bR, (v) => { padR = v; }); bA.addEventListener('pointerdown', (e) => { e.preventDefault(); pressQ = true; });
      addEventListener('keydown', (e) => { if (!open) return; if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyQ') keyL = true; else if (e.code === 'ArrowRight' || e.code === 'KeyD') keyR = true; else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') { if (!e.repeat) pressQ = true; e.preventDefault(); } });
      addEventListener('keyup', (e) => { if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyQ') keyL = false; else if (e.code === 'ArrowRight' || e.code === 'KeyD') keyR = false; });
      function layout() { // écran 3:2 centré, commandes tactiles sur les côtés sans chevauchement
        const vw = innerWidth, vh = innerHeight, top = 46, bot = 26, sideW = isTouch ? 150 : 16;
        let w = Math.min(vw - 2 * sideW, (vh - top - bot) * 1.5); w = Math.max(160, w); const hh = w / 1.5;
        cv.style.width = w + 'px'; cv.style.height = hh + 'px'; cv.style.left = (vw - w) / 2 + 'px'; cv.style.top = top + (vh - top - bot - hh) / 2 + 'px';
        const cy = top + (vh - top - bot) / 2, lx = Math.max(8, (vw - w) / 2 - 140);
        bL.style.left = lx + 'px'; bL.style.top = cy - 32 + 'px'; bR.style.left = lx + 70 + 'px'; bR.style.top = cy - 32 + 'px';
        bA.style.left = (vw + w) / 2 + Math.min(40, ((vw - w) / 2 - 64) / 2) + 'px'; bA.style.top = cy - 32 + 'px';
      }
      addEventListener('resize', () => { if (open) layout(); });
      const R = () => (gs = (gs * 16807) % 2147483647) / 2147483647;
      // --- Grêle de sel : une hotte glisse au bas de l'écran ; grains d'or +10, éclats rouges = -1 vie
      const grele = {
        init(s) { s.x = AW / 2; s.items = []; s.spawn = 0; s.lives = 3; },
        step(s, dt, inp) {
          s.x = clamp(s.x + inp.dx * 260 * dt, 28, AW - 28); s.spawn -= dt; const lvl = 1 + s.t / 25;
          if (s.spawn <= 0) { s.spawn = Math.max(0.28, 0.8 - s.t * 0.008); const bad = R() < 0.32 + Math.min(0.2, s.t * 0.004); s.items.push({ x: 16 + R() * (AW - 32), y: -10, v: (70 + R() * 50) * lvl, bad, a: R() * 6 }); }
          for (const it of s.items) { it.y += it.v * dt; it.a += dt * 3; if (!it.hit && it.y > AH - 40 && it.y < AH - 16 && Math.abs(it.x - s.x) < 30) { it.hit = true; if (it.bad) { s.lives--; s.flash = 0.3; } else s.score += 10; } }
          s.items = s.items.filter((it) => !it.hit && it.y < AH + 12); s.flash = Math.max(0, (s.flash || 0) - dt);
          if (s.lives <= 0) s.over = true;
        },
        draw(s) {
          const gr = g.createLinearGradient(0, 0, 0, AH); gr.addColorStop(0, '#3a1810'); gr.addColorStop(1, '#7a3a20'); g.fillStyle = gr; g.fillRect(0, 0, AW, AH);
          g.fillStyle = '#a8321e'; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * 64, AH); g.lineTo(i * 64 + 32, AH - 18 - (i % 3) * 6); g.lineTo(i * 64 + 64, AH); g.fill(); }
          for (const it of s.items) { g.save(); g.translate(it.x, it.y); g.rotate(it.a); if (it.bad) { g.fillStyle = '#e0472a'; g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 0); g.lineTo(0, 9); g.lineTo(-7, 0); g.fill(); } else { g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.fillStyle = '#fff2c8'; g.fillRect(-2, -3, 3, 3); } g.restore(); }
          g.fillStyle = s.flash ? '#ff7a4a' : '#d8a24a'; g.beginPath(); g.moveTo(s.x - 28, AH - 38); g.lineTo(s.x + 28, AH - 38); g.lineTo(s.x + 20, AH - 18); g.lineTo(s.x - 20, AH - 18); g.fill(); g.fillStyle = '#6a3a26'; g.fillRect(s.x - 28, AH - 40, 56, 4);
          hearts(s.lives);
        },
      };
      // --- Phare de Solène : le faisceau tourne ; une barque éclairée 0,6 s rentre au port (+15), sinon elle heurte les récifs
      const phare = {
        init(s) { s.ang = -PI / 2; s.boats = []; s.spawn = 0.5; s.lives = 3; },
        step(s, dt, inp) {
          s.ang = clamp(s.ang + inp.dx * 2.2 * dt, -PI + 0.15, -0.15); s.spawn -= dt;
          if (s.spawn <= 0) { s.spawn = Math.max(0.9, 2.4 - s.t * 0.02); const a = -PI + 0.25 + R() * (PI - 0.5); s.boats.push({ a, r: 300, v: 22 + R() * 14 + s.t * 0.25, lit: 0 }); }
          for (const b of s.boats) { b.r -= b.v * dt; if (Math.abs(wrap(b.a - s.ang)) < 0.16) b.lit += dt; if (b.lit > 0.6 && !b.safe) { b.safe = true; s.score += 15; } if (!b.safe && b.r < 62 && !b.lost) { b.lost = true; s.lives--; s.flash = 0.3; } }
          s.boats = s.boats.filter((b) => !b.safe && !b.lost); s.flash = Math.max(0, (s.flash || 0) - dt);
          if (s.lives <= 0) s.over = true;
        },
        draw(s) {
          const ox = AW / 2, oy = AH - 18; g.fillStyle = '#2a140c'; g.fillRect(0, 0, AW, AH);
          g.fillStyle = '#4a2416'; for (let i = 0; i < 40; i++) { const x = (i * 97) % AW, y = (i * 53) % (AH - 60); g.fillRect(x, y, 14, 2); }
          g.fillStyle = 'rgba(255,210,122,.22)'; g.beginPath(); g.moveTo(ox, oy); g.arc(ox, oy, 340, s.ang - 0.16, s.ang + 0.16); g.fill();
          g.strokeStyle = '#8a4a2c'; g.lineWidth = 3; g.beginPath(); g.arc(ox, oy, 62, PI, 0); g.stroke();
          for (const b of s.boats) { const x = ox + Math.cos(b.a) * b.r, y = oy + Math.sin(b.a) * b.r; g.save(); g.translate(x, y); g.rotate(b.a + PI / 2); g.fillStyle = b.lit > 0 ? '#ffd27a' : '#c8865a'; g.beginPath(); g.moveTo(0, -9); g.quadraticCurveTo(7, 0, 4, 9); g.lineTo(-4, 9); g.quadraticCurveTo(-7, 0, 0, -9); g.fill(); g.restore(); }
          g.fillStyle = s.flash ? '#ff7a4a' : '#f2dcb0'; g.fillRect(ox - 7, oy - 26, 14, 26); g.fillStyle = '#c8462a'; g.fillRect(ox - 7, oy - 18, 14, 5); g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(ox, oy - 30, 6, 0, 7); g.fill();
          hearts(s.lives);
        },
      };
      // --- Lanternes : une lanterne va-et-vient ; ● la lâche ; la partie qui dépasse tombe ; la tour monte
      const lanternes = {
        init(s) { s.stack = [{ x: AW / 2 - 70, w: 140 }]; s.cur = { x: 0, w: 140, d: 1 }; s.fall = []; s.cam = 0; },
        step(s, dt, inp) {
          const c = s.cur, sp = 120 + s.stack.length * 12; c.x += c.d * sp * dt; if (c.x < 0) { c.x = 0; c.d = 1; } if (c.x + c.w > AW) { c.x = AW - c.w; c.d = -1; }
          for (const f of s.fall) { f.vy += 600 * dt; f.y += f.vy * dt; } s.fall = s.fall.filter((f) => f.y < AH + 600);
          s.cam += (Math.max(0, s.stack.length - 8) * 22 - s.cam) * (1 - Math.exp(-4 * dt));
          if (inp.press) {
            const top = s.stack[s.stack.length - 1], a = Math.max(c.x, top.x), b = Math.min(c.x + c.w, top.x + top.w), lvl = s.stack.length;
            if (b - a < 4) { s.fall.push({ x: c.x, w: c.w, y: AH - 30 - lvl * 22 + s.cam, vy: 0 }); s.over = true; return; }
            if (c.x < a) s.fall.push({ x: c.x, w: a - c.x, y: AH - 30 - lvl * 22 + s.cam, vy: 0 });
            if (c.x + c.w > b) s.fall.push({ x: b, w: c.x + c.w - b, y: AH - 30 - lvl * 22 + s.cam, vy: 0 });
            s.stack.push({ x: a, w: b - a }); s.score = s.stack.length - 1; s.cur = { x: R() < 0.5 ? 0 : AW - (b - a), w: b - a, d: R() < 0.5 ? 1 : -1 };
            if (s.cur.x > 0) s.cur.d = -1; else s.cur.d = 1;
          }
        },
        draw(s) {
          const gr = g.createLinearGradient(0, 0, 0, AH); gr.addColorStop(0, '#24100a'); gr.addColorStop(1, '#5a2a18'); g.fillStyle = gr; g.fillRect(0, 0, AW, AH);
          const lant = (x, w, y, glow) => { g.fillStyle = glow ? '#ffb347' : '#e8742a'; g.fillRect(x, y, w, 18); g.fillStyle = '#6a3a26'; g.fillRect(x, y, w, 3); g.fillRect(x, y + 15, w, 3); g.fillStyle = 'rgba(255,240,200,.5)'; g.fillRect(x + 3, y + 6, Math.max(0, w - 6), 4); };
          s.stack.forEach((L, i) => lant(L.x, L.w, AH - 30 - i * 22 + s.cam, false));
          if (!s.over) lant(s.cur.x, s.cur.w, AH - 30 - s.stack.length * 22 + s.cam, true);
          for (const f of s.fall) lant(f.x, f.w, f.y, false);
        },
      };
      const IMPL = { grele, phare, lanternes };
      function hearts(n) { g.fillStyle = '#ff7a4a'; for (let i = 0; i < n; i++) { const x = AW - 22 - i * 22, y = 14; g.beginPath(); g.arc(x - 4, y, 5, PI, 0); g.arc(x + 4, y, 5, PI, 0); g.lineTo(x, y + 10); g.closePath(); g.fill(); } }
      function openGame(id) {
        const G = GAMES.find((x) => x.id === id); if (!G || open) return false;
        if (!pay(-1)) { toast('Il faut 1 ₡ pour jouer', 2); return false; }
        open = true; gs = 31337 + GAMES.indexOf(G) * 977 + ((flags().plays = (flags().plays || 0) + 1) % 50) * 131;
        st = { id, G, score: 0, t: 0, over: false, endT: 0 }; IMPL[id].init(st); keyL = keyR = padL = padR = pressQ = false;
        el.querySelector('#arcT').textContent = G.name; el.querySelector('#arcH').textContent = (isTouch ? '' : 'Clavier : ← → / A D · Espace · Échap pour quitter · ') + G.hint;
        el.classList.add('on'); layout(); P.vel.set(0, 0); P.speed = 0; sfx('coin'); draw(); return true;
      }
      function draw() {
        IMPL[st.id].draw(st);
        g.fillStyle = '#ffd27a'; g.font = '700 18px Jost, sans-serif'; g.textAlign = 'left'; g.fillText(String(st.score), 12, 22);
        if (st.over) { g.fillStyle = 'rgba(20,8,4,.7)'; g.fillRect(0, AH / 2 - 44, AW, 88); g.fillStyle = '#ffb347'; g.font = '700 26px Jost, sans-serif'; g.textAlign = 'center'; g.fillText('Partie terminée · ' + st.score, AW / 2, AH / 2 - 6); g.font = '500 15px Jost, sans-serif'; g.fillStyle = '#f0c89a'; g.fillText('● ou Espace : rejouer (1 ₡) · ✕ : quitter', AW / 2, AH / 2 + 22); }
        const b = flags().arcade[st.id] || 0; el.querySelector('#arcS').textContent = 'Score ' + st.score + ' · record ' + Math.max(b, st.score);
      }
      function record() { const f = flags(), b = f.arcade[st.id] || 0; if (st.score > b) { f.arcade[st.id] = st.score; save(); toast('Nouveau record — ' + st.G.name + ' : ' + st.score, 3); return true; } save(); return false; }
      function tick(dt) {
        if (!open) return; dt = Math.min(dt, 0.05);
        const inp = { dx: (keyR || padR ? 1 : 0) - (keyL || padL ? 1 : 0), press: pressQ }; pressQ = false;
        if (!st.over) { st.t += dt; IMPL[st.id].step(st, dt, inp); if (st.over) { st.rec = record(); sfx('ui'); } }
        else if (inp.press && (st.endT += 1)) { const id = st.id; open = false; openGame(id); return; }
        draw();
      }
      function close() { if (!open) return; if (st && !st.over) { st.over = true; st.rec = record(); } open = false; el.classList.remove('on'); }
      return { get open() { return open; }, get state() { return st; }, openGame, close, tick, press() { pressQ = true; }, held(dir) { keyL = dir < 0; keyR = dir > 0; }, layout, el };
    })();

    function records() {
      const f = flags(), out = [];
      for (const k in TRACKS) out.push({ name: 'Karting — ' + TRACKS[k].name, value: f.best[k] ? fmt(f.best[k]) : '—' });
      for (const gm of GAMES) out.push({ name: 'Arcade — ' + gm.name, value: f.arcade[gm.id] ? String(f.arcade[gm.id]) : '—' });
      return out;
    }
    const api = {
      get busy() { return !!S; }, get session() { return S; }, get last() { return last; }, get arcadeOpen() { return arcade.open; },
      step, prompt, anim, camera: cameraHook, update, marks, flags, start, end: () => end(false), tracks: TRACKS, games: GAMES, spots: SPOTS, arcade, closeArcade: () => arcade.close(), records,
      hall: HALL, arc: ARC, cabinets, solids, me, along, project, ground, groups: { TG, LG, RG },
    };
    LY.karting = api;
    return api;
  };
})();
