/* LY10 — Zones (étape 12) : Plaines de Sel Rouge, Forêt de Silice, Cratère de l'Ancre autour de Néo-Ardent. Palette chaude uniquement. */
(function () {
  'use strict';
  const LY = window.LY;

  LY.makeZones = function (ctx) {
    const { W, P, hemi, scene, getDrive } = ctx;
    const L = LY.ly10, G = LY.gfx, root = L.group, rects = L.towerRects;
    const OX = L.OX, OZ = L.OZ;
    const col = (c, k) => new THREE.Color(c).multiplyScalar(k || 1);
    const mLit = new THREE.MeshLambertMaterial({ vertexColors: true }), mGlow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const basic = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c, fog: false }, o || {}));
    let seed = 1207; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const addCol = (x0, z0, x1, z1, y1, rect) => { W.addCollider({ x0, x1, y0: 0, y1, z0, z1, on: true }); if (rect !== false) rects.push([x0, z0, x1, z1]); };

    // limites du monde agrandies (en place : le joueur, les voitures et le gantelet lisent L.bounds)
    const B0 = Object.assign({}, L.bounds);
    Object.assign(L.bounds, { x0: OX - 700, x1: OX + 700, z0: OZ - 540, z1: OZ + 260 });
    const B = L.bounds;
    const EAST = { x0: OX + 260, x1: B.x1 }, WEST = { x0: B.x0, x1: OX - 260 }, NORTH_Z = OZ - 260;

    const Z = { geysers: [], trees: [], spots: {}, extra: new THREE.Group() };
    const base = new THREE.Group(); root.add(base, Z.extra);

    /* ---------- Sols ---------- */
    {
      const b = new LY.Builder();
      b.box(EAST.x0, -0.2, B.z0, EAST.x1, 0, B.z1, col(0xb8473a));
      b.box(WEST.x0, -0.2, B.z0, WEST.x1, 0, B.z1, col(0x3a3018));
      b.box(OX - 260, -0.2, B.z0, OX + 260, 0, NORTH_Z, col(0x2a0f2a));
      // plaques de sel
      for (let i = 0; i < 70; i++) { const x = EAST.x0 + 10 + rnd() * 420, z = B.z0 + 10 + rnd() * 780, s = 3 + rnd() * 9; b.box(x - s, 0, z - s * 0.6, x + s, 0.03, z + s * 0.6, col(0xf2d6c4, 0.9 + rnd() * 0.15)); }
      // mousse dorée sous les arbres
      for (let i = 0; i < 50; i++) { const x = WEST.x0 + 10 + rnd() * 420, z = B.z0 + 10 + rnd() * 780, s = 2 + rnd() * 6; b.box(x - s, 0, z - s, x + s, 0.03, z + s, col(0x5a4a1c)); }
      base.add(b.mesh(mLit));
    }

    /* ---------- Plages : bande de sable tout autour de l'île, fondue dans le sol par une lisière irrégulière ---------- */
    {
      const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g2 = c.getContext('2d'), I = g2.createImageData(N, N), W2 = Math.PI * 2 / N; let gs = 4711; const gr = () => ((gs = (gs * 16807) % 2147483647) / 2147483647);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 4, v = 216 + 9 * Math.sin((j * 9 + 12 * Math.sin(i * W2 * 2) + 5 * Math.sin(i * W2 * 5 + j * W2)) * W2) + (gr() - 0.5) * 38; I.data[k] = v; I.data[k + 1] = v * 0.985; I.data[k + 2] = v * 0.95; I.data[k + 3] = 255; }
      g2.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      const P = [], U = [], K = [], X = [], cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2;
      for (const [ax, az, nx, nz, len] of [[cx, B.z1, 0, -1, B.x1 - B.x0], [cx, B.z0, 0, 1, B.x1 - B.x0], [B.x0, cz, 1, 0, B.z1 - B.z0], [B.x1, cz, -1, 0, B.z1 - B.z0]]) {
        const n = Math.round(len / 6), o = P.length / 3;
        for (let i = 0; i <= n; i++) {
          const u = (i / n - 0.5) * len, w = 15.5 + 1.8 * Math.sin(u * 0.071) + 1.2 * Math.sin(u * 0.19 + 1.3) + 0.8 * Math.sin(u * 0.43 + 4);
          [[0, 1], [w * 0.78, 1], [w, 0]].forEach(([d, a]) => { const x = ax + nx * d + Math.abs(nz) * u, z = az + nz * d + Math.abs(nx) * u, l = 0.94 + 0.08 * Math.sin(u * 0.05 + d * 0.3); P.push(x, 0.014, z); U.push((x - cx) / 3.2, (z - cz) / 3.2); K.push(l, l, l, a); });
          if (i < n) for (const e of [0, 1]) { const a = o + i * 3 + e; if (nz - nx > 0) X.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); else X.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
        }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(X);
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xb8945e, map: t, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -1 }));
      m.name = 'plage-sable'; m.receiveShadow = true; m.renderOrder = -1; base.add(m);
    }

    /* ---------- Plaines de Sel Rouge (est) ---------- */
    Z.spots.orsa = { x: OX + 300, z: OZ };
    Z.race = [[340, -40], [400, -100], [470, -60], [540, -140], [500, -240], [420, -200]].map(([x, z]) => ({ x: OX + x, z: OZ + z }));
    const GPOS = [[370, -70], [440, -80], [505, -100], [520, -190], [460, -220], [380, -160], [600, -300], [620, 80], [350, 120]];
    const ventG = new THREE.CylinderGeometry(1.6, 2.2, 0.5, 12), colG = new THREE.CylinderGeometry(0.9, 1.5, 16, 12, 1, true);
    const ventM = new THREE.MeshLambertMaterial({ color: 0x5a2416 });
    GPOS.forEach(([x, z], i) => {
      const v = new THREE.Mesh(ventG, ventM); v.position.set(OX + x, 0.25, OZ + z); base.add(v);
      const glow = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), basic(0xff7a3c, { transparent: true, opacity: 0.6 })); glow.rotation.x = -Math.PI / 2; glow.position.set(OX + x, 0.52, OZ + z); base.add(glow);
      const c = new THREE.Mesh(colG, basic(0xff7a3c, { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); c.position.set(OX + x, 8, OZ + z); base.add(c);
      Z.geysers.push({ x: OX + x, z: OZ + z, c, glow, ph: i * 1.7, on: false });
    });
    // épaves de cargos
    for (const [x, z, w, d, h] of [[330, 60, 14, 5, 4], [560, -20, 6, 18, 5], [610, -200, 16, 6, 3.5], [430, 160, 8, 8, 6]]) {
      const b = new LY.Builder(), cx = OX + x, cz = OZ + z;
      b.box(cx - w / 2, 0, cz - d / 2, cx + w / 2, h, cz + d / 2, col(0x6a3a28)); b.box(cx - w / 2 + 0.5, h, cz - d / 2 + 0.5, cx + w / 4, h + 1.2, cz + d / 2 - 0.5, col(0x4a2418));
      base.add(b.mesh(mLit)); addCol(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, h + 1.2);
      const gb = new LY.Builder(); gb.box(cx - w / 2 - 0.05, h * 0.5, cz - 0.3, cx - w / 2, h * 0.5 + 0.4, cz + 0.3, col(0xffb347, 1.4)); base.add(gb.mesh(mGlow));
    }
    { // cristaux de sel (détail : niveau haut et plus)
      const b = new LY.Builder();
      for (let i = 0; i < 90; i++) { const x = EAST.x0 + 20 + rnd() * 400, z = B.z0 + 20 + rnd() * 760, h = 0.6 + rnd() * 2.2, s = 0.3 + rnd() * 0.5; if (Z.race.some((p) => Math.hypot(p.x - x, p.z - z) < 8)) continue; if (x > OX + 462 && x < OX + 658 && z > OZ - 548 && z < OZ - 312) continue; /* piste de karting du sel rouge */ b.box(x - s, 0, z - s, x + s, h, z + s, col(0xffe0d0, 0.9)); }
      Z.extra.add(b.mesh(mLit));
    }

    /* ---------- Forêt de Silice (ouest) ---------- */
    Z.spots.ilyo = { x: OX - 300, z: OZ };
    Z.echo = { x: OX - 560, z: OZ - 200 };
    Z.path = [[-300, 0], [-340, -40], [-400, -60], [-450, -120], [-500, -160], [-546, -192]].map(([x, z]) => ({ x: OX + x, z: OZ + z }));
    const nearPath = (x, z, m) => {
      for (let i = 0; i < Z.path.length - 1; i++) {
        const a = Z.path[i], b = Z.path[i + 1], vx = b.x - a.x, vz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz)));
        if (Math.hypot(a.x + vx * t - x, a.z + vz * t - z) < m) return true;
      }
      return Math.hypot(x - Z.echo.x, z - Z.echo.z) < 20 || Math.hypot(x - Z.spots.ilyo.x, z - Z.spots.ilyo.z) < 12;
    };
    // couronne : quatre touffes arrondies et bosselées, claires dessus et sombres dessous
    const crownG = (() => {
      const P = [], K = [], h = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
      for (const [cx, cy, cz, r] of [[0, 0.18, 0, 0.74], [0.42, -0.22, 0.16, 0.54], [-0.36, -0.16, 0.34, 0.56], [-0.08, -0.28, -0.42, 0.55]]) {
        const p = new THREE.IcosahedronGeometry(1, 1).attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = Math.round(p.getX(i) * 1e3) / 1e3, y = Math.round(p.getY(i) * 1e3) / 1e3, z = Math.round(p.getZ(i) * 1e3) / 1e3, q = h(x + cx, y, z + cz), k = r * (0.84 + 0.3 * q);
          P.push(cx + x * k, cy + y * k * 0.86, cz + z * k); const l = (0.42 + 0.5 * (y * 0.5 + 0.5)) * (0.8 + 0.4 * q); K.push(l, l, l * 0.92);
        }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g;
    })();
    Z.crownMat = new THREE.MeshBasicMaterial({ color: 0xc8ff6a, vertexColors: true });
    function forest(n, grp, startSeed) {
      seed = startSeed;
      const tb = new LY.Builder(), list = [];
      for (let i = 0; i < n * 3 && list.length < n; i++) {
        const x = WEST.x0 + 14 + rnd() * 410, z = B.z0 + 14 + rnd() * 770;
        if (x > WEST.x1 - 8 || nearPath(x, z, 8) || list.some((t) => Math.hypot(t.x - x, t.z - z) < 9) || Z.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 9)) continue;
        const h = 5 + rnd() * 5; list.push({ x, z, h, s: 1.6 + rnd() * 1.6 });
      }
      const inst = new THREE.InstancedMesh(crownG, Z.crownMat, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
      list.forEach((t, i) => {
        tb.box(t.x - 0.28, 0, t.z - 0.28, t.x + 0.28, t.h, t.z + 0.28, col(0x7a5a2a));
        tb.box(t.x - 0.9, t.h * 0.55, t.z - 0.08, t.x + 0.9, t.h * 0.55 + 0.16, t.z + 0.08, col(0x8a6a34));
        addCol(t.x - 0.35, t.z - 0.35, t.x + 0.35, t.z + 0.35, t.h);
        q.setFromAxisAngle(ps.set(0, 1, 0), i * 0.7); sc.set(t.s, t.s * 1.7, t.s); ps.set(t.x, t.h + t.s * 0.9, t.z);
        m4.compose(ps, q, sc); inst.setMatrixAt(i, m4);
      });
      grp.add(tb.mesh(mLit), inst); Z.trees.push(...list);
    }
    forest(34, base, 77);
    forest(30, Z.extra, 991);
    { // Arbre-Écho
      const b = new LY.Builder(), e = Z.echo;
      b.box(e.x - 1.4, 0, e.z - 1.4, e.x + 1.4, 18, e.z + 1.4, col(0x8a6a34)); b.box(e.x - 3.5, 0, e.z - 3.5, e.x + 3.5, 0.6, e.z + 3.5, col(0x6a4a24));
      base.add(b.mesh(mLit)); addCol(e.x - 1.6, e.z - 1.6, e.x + 1.6, e.z + 1.6, 18);
      const cr = new THREE.Mesh(crownG, Z.crownMat); cr.scale.setScalar(7); cr.position.set(e.x, 21, e.z); base.add(cr); Z.echoCrown = cr;
    }

    /* ---------- Cratère de l'Ancre (nord) ---------- */
    Z.heart = { x: OX, z: OZ - 410 };
    Z.spots.ora = { x: OX + 12, z: Z.heart.z + 42 };
    Z.entry = { x: OX, z: Z.heart.z + 64 };
    Z.pylons = [[0, -32], [28, 16], [-28, 16]].map(([x, z]) => ({ x: Z.heart.x + x, z: Z.heart.z + z }));
    {
      const b = new LY.Builder(), H = Z.heart;
      for (let a = 0; a < 360; a += 9) {
        if (a < 22 || a > 338) continue; // ouverture au sud, vers la ville
        const r = a * Math.PI / 180, x = H.x + Math.sin(r) * 70, z = H.z + Math.cos(r) * 70, h = 2.6 + Math.sin(a * 0.7) * 0.8;
        b.box(x - 4.5, 0, z - 4.5, x + 4.5, h, z + 4.5, col(0x4a1a34)); addCol(x - 4.5, z - 4.5, x + 4.5, z + 4.5, h);
      }
      // épave extraterrestre
      const wx = H.x - 40, wz = H.z - 34;
      b.box(wx - 12, 0, wz - 4, wx + 12, 5, wz + 4, col(0x3a1a2a)); b.box(wx - 6, 5, wz - 2.5, wx + 8, 8, wz + 2.5, col(0x2a1020)); b.box(wx + 10, 0, wz - 9, wx + 13, 7, wz - 4, col(0x3a1a2a));
      addCol(wx - 12, wz - 4, wx + 12, wz + 4, 8); addCol(wx + 10, wz - 9, wx + 13, wz - 4, 7);
      base.add(b.mesh(mLit));
      const gb = new LY.Builder(); gb.box(wx - 11, 2, wz + 4, wx + 11, 2.3, wz + 4.1, col(0xff4fd8, 1.3)); gb.box(wx - 5, 6, wz + 2.5, wx + 7, 6.3, wz + 2.6, col(0xffb347, 1.3));
      base.add(gb.mesh(mGlow));
      // dalle du Cœur
      const pad = new THREE.Mesh(new THREE.CircleGeometry(9, 32), basic(0x5a1a3a)); pad.rotation.x = -Math.PI / 2; pad.position.set(H.x, 0.04, H.z); base.add(pad);
      const ringP = new THREE.Mesh(new THREE.RingGeometry(9, 9.6, 40), basic(0xffb347)); ringP.rotation.x = -Math.PI / 2; ringP.position.set(H.x, 0.06, H.z); base.add(ringP);
    }
    const heart = new THREE.Group();
    Z.heartT1 = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.22, 8, 40), basic(0xff4fd8));
    Z.heartT2 = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.14, 8, 44), basic(0xffb347));
    Z.heartCore = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 0), basic(0xffd27a, { transparent: true, opacity: 0.9 }));
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.2, 60, 10, 1, true), basic(0xff7ad8, { transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.y = 30;
    heart.add(Z.heartT1, Z.heartT2, Z.heartCore, beam); heart.position.set(Z.heart.x, 5, Z.heart.z); base.add(heart); Z.heartG = heart;
    { // éclats flottants (détail)
      const b = new LY.Builder();
      for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, r = 14 + rnd() * 48, x = Z.heart.x + Math.cos(a) * r, z = Z.heart.z + Math.sin(a) * r, y = 0.5 + rnd() * 3, s = 0.2 + rnd() * 0.4; b.box(x - s, y, z - s, x + s, y + s * 3, z + s, col(rnd() < 0.5 ? 0xff4fd8 : 0xffb347, 1.2)); }
      Z.extra.add(b.mesh(mGlow));
    }

    /* ---------- Qualité ---------- */
    const applyQ = () => { Z.extra.visible = G.lod >= 2; };
    applyQ(); G.onChange && G.onChange(applyQ);

    /* ---------- Mini-carte (toute la planète visitable) ---------- */
    {
      const old = L.map, S = 1.2, c = document.createElement('canvas');
      c.width = Math.ceil((B.x1 - B.x0) * S); c.height = Math.ceil((B.z1 - B.z0) * S);
      const x = c.getContext('2d'), X = (v) => (v - B.x0) * S, Zc = (v) => (v - B.z0) * S;
      x.fillStyle = '#7a2e22'; x.fillRect(X(EAST.x0), 0, (EAST.x1 - EAST.x0) * S, c.height);
      x.fillStyle = '#2e2612'; x.fillRect(0, 0, (WEST.x1 - WEST.x0) * S, c.height);
      x.fillStyle = '#2a0f2a'; x.fillRect(X(OX - 260), 0, 520 * S, Zc(NORTH_Z));
      x.fillStyle = '#1a0f0a'; x.fillRect(X(OX - 260), Zc(NORTH_Z), 520 * S, 520 * S);
      x.drawImage(old.c, X(B0.x0), Zc(B0.z0), (B0.x1 - B0.x0) * S, (B0.z1 - B0.z0) * S);
      x.fillStyle = '#c8e06a'; for (const t of Z.trees) x.fillRect(X(t.x) - 1.2, Zc(t.z) - 1.2, 2.4, 2.4);
      x.fillStyle = '#ff9a3c'; for (const g of Z.geysers) { x.beginPath(); x.arc(X(g.x), Zc(g.z), 2.6, 0, 7); x.fill(); }
      x.strokeStyle = '#ff4fd8'; x.lineWidth = 3; x.beginPath(); x.arc(X(Z.heart.x), Zc(Z.heart.z), 70 * S, -Math.PI / 2 + 0.38, Math.PI * 1.5 - 0.38 + Math.PI * 2 * 0); x.stroke();
      x.fillStyle = '#ffb347'; x.beginPath(); x.arc(X(Z.heart.x), Zc(Z.heart.z), 5, 0, 7); x.fill();
      x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(X(Z.echo.x), Zc(Z.echo.z), 4, 0, 7); x.fill();
      L.map = { c, X, Z: Zc, S };
    }

    /* ---------- Noms de lieux ---------- */
    const cityName = L.zoneName;
    Z.zoneAt = (x, z) => x > EAST.x0 ? 'sel' : x < WEST.x1 ? 'silice' : z < NORTH_Z ? 'ancre' : 'ville';
    L.zoneName = (x, z) => {
      const k = Z.zoneAt(x, z);
      if (k === 'sel') return Z.geysers.some((g) => Math.hypot(g.x - x, g.z - z) < 14) ? 'Plaines de Sel Rouge · Geysers' : 'Plaines de Sel Rouge';
      if (k === 'silice') return Math.hypot(x - Z.echo.x, z - Z.echo.z) < 26 ? 'Forêt de Silice · Arbre-Écho' : 'Forêt de Silice';
      if (k === 'ancre') return Math.hypot(x - Z.heart.x, z - Z.heart.z) < 22 ? 'Cratère de l’Ancre · Cœur des Failles' : 'Cratère de l’Ancre';
      return cityName(x, z);
    };

    /* ---------- Mise à jour : geysers, cristaux, teinte du ciel ---------- */
    const cFog = new THREE.Color(), cHemi = new THREE.Color(), tmp = new THREE.Color();
    // nuance propre à chaque zone, posée en touche légère sur la brume et le ciel de l'heure (bleus le jour, bleu nuit la nuit)
    const FOG = { ville: 0xd8d2cc, sel: 0xe6dcd2, silice: 0xd2dcc8, ancre: 0xdccfdc }, HEM = { ville: 0xfff4e6, sel: 0xfff0e2, silice: 0xf4f6e2, ancre: 0xffeaf4 };
    const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    Z.launches = 0;
    Z.update = function (dt, T, nu = 0) {
      if (!L.active) return;
      const drive = getDrive && getDrive();
      for (const g of Z.geysers) {
        const p = ((T + g.ph) % 7) / 7, on = p > 0.68;
        g.on = on; g.c.material.opacity = on ? 0.55 + Math.sin(T * 30) * 0.12 : (p > 0.6 ? (p - 0.6) * 3 : 0);
        g.c.scale.y = on ? 1 : 0.2; g.c.position.y = on ? 8 : 1.6; g.glow.material.opacity = 0.4 + p * 0.5;
        if (on && !drive && !P.ship && P.pos.y < 1.2 && Math.hypot(P.pos.x - g.x, P.pos.z - g.z) < 2) { P.vy = 11; P.ground = false; P.pos.y += 0.1; Z.launches++; LY.sfx && LY.sfx('jump'); }
      }
      Z.crownMat.color.copy(tmp.setHex(0xc8ff6a)).lerp(cHemi.setHex(0xffe08a), 0.5 + Math.sin(T * 1.3) * 0.5);
      // les lueurs baissent la nuit : l'œil (et l'exposition) s'y est fait, sinon elles brûlent l'image
      mGlow.color.setScalar(0.8 - 0.38 * nu); Z.crownMat.color.multiplyScalar(0.62 - 0.32 * nu);
      if (Z.echoCrown) { Z.echoCrown.rotation.y = T * 0.2; Z.echoCrown.position.y = 21 + Math.sin(T) * 0.4; }
      Z.heartG.rotation.y = T * 0.4; Z.heartT1.rotation.x = T * 1.1; Z.heartT2.rotation.z = T * 0.7; Z.heartCore.rotation.y = -T * 1.5;
      Z.heartCore.scale.setScalar(1 + Math.sin(T * 3) * 0.08);
      // teinte selon la zone (transition douce)
      const x = P.pos.x, z = P.pos.z, we = ss(OX + 220, OX + 300, x), ww = ss(OX - 220, OX - 300, x), wn = ss(OZ - 230, OZ - 300, z) * (1 - we) * (1 - ww);
      cFog.setHex(FOG.ville).lerp(tmp.setHex(FOG.sel), we).lerp(tmp.setHex(FOG.silice), ww).lerp(tmp.setHex(FOG.ancre), wn);
      cHemi.setHex(HEM.ville).lerp(tmp.setHex(HEM.sel), we).lerp(tmp.setHex(HEM.silice), ww).lerp(tmp.setHex(HEM.ancre), wn);
      scene.fog.color.lerp(tmp.copy(scene.fog.color).multiply(cFog), 0.6); scene.background.copy(scene.fog.color); hemi.color.multiply(cHemi);
    };
    Z.tp = function (k) {
      // arrivée à 2,4 m devant Orsa / Ilyo (encore à portée de dialogue) : jamais dans leur corps
      const s = { sel: { x: Z.spots.orsa.x - 2.4, z: Z.spots.orsa.z + 0.6 }, silice: { x: Z.spots.ilyo.x + 2.4, z: Z.spots.ilyo.z + 0.6 }, ancre: Z.entry, ville: { x: OX, z: OZ + 14 }, echo: { x: Z.echo.x + 6, z: Z.echo.z + 6 }, coeur: { x: Z.heart.x, z: Z.heart.z + 14 } }[k] || k;
      P.pos.set(s.x, 0.16, s.z); P.vy = 0; P.vel.set(0, 0);
    };
    // Débogage : avance le temps des zones de façon déterministe (pas de 0,05 s)
    Z.step = function (sec) { let T = performance.now() / 1000; for (let t = 0; t < sec; t += 0.05) { T += 0.05; Z.update(0.05, T); } };
    LY.zones = Z;
    return Z;
  };
})();
