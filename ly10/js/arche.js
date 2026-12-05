/* LY10 — Acte II : l'Arche Lumen (vaisseau intérieur, espace, cinématique de départ). */
(function () {
  'use strict';
  const LY = window.LY;
  const $ = (id) => document.getElementById(id);
  const OZ = -1300, H = 4.2, BH = 5.2; // le vaisseau flotte très loin au nord de la ville (z = -1300)
  const Z = (v) => OZ + v;

  LY.makeArche = function (ctx) {
    const { scene, W, P, hero, camera, hemi, amb, sun, getCam, getMis } = ctx;
    const A = { aboard: false, cine: false, cineT: 0, seen: false, bounds: { x0: -21, x1: 21, z0: Z(-19), z1: Z(77) } };
    const g = new THREE.Group(); g.visible = false; scene.add(g); A.group = g;

    /* ---------- Matériaux et constructeurs ---------- */
    const mLit = new THREE.MeshLambertMaterial({ vertexColors: true });
    const mGlow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const hull = new LY.Builder(), glow = new LY.Builder();
    const col = (x0, y0, z0, x1, y1, z1) => W.addCollider({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0, y1, z0: Math.min(z0, z1), z1: Math.max(z0, z1), on: true });
    const box = (b, x0, y0, z0, x1, y1, z1, c, o) => b.box(x0, y0, z0, x1, y1, z1, new THREE.Color(c), o || {});
    const gcol = (c, k) => new THREE.Color(c).multiplyScalar(k || 1.6);
    const WALL = 0xb89a7c, TRIM = 0xc8782a, DECK = 0x4a3426, CEIL = 0x8a6a52, AMB = 0xffb347;

    function wall(ax, az, bx, bz, o) {
      o = o || {};
      const t = 0.3, h = o.h || H, alongX = az === bz;
      const a0 = alongX ? Math.min(ax, bx) : Math.min(az, bz), a1 = alongX ? Math.max(ax, bx) : Math.max(az, bz), fixed = alongX ? az : ax;
      const cuts = [].concat((o.gaps || []).map(([f, e]) => ({ f, e, lo: 0, hi: 2.7, glass: false })), (o.wins || []).map(([f, e, s, tp]) => ({ f, e, lo: s, hi: tp, glass: true })))
        .sort((p, q) => p.f - q.f);
      const seg = (f, e, y0, y1) => {
        if (e - f < 0.001 || y1 - y0 < 0.001) return;
        const r = alongX ? [f, y0, fixed - t / 2, e, y1, fixed + t / 2] : [fixed - t / 2, y0, f, fixed + t / 2, y1, e];
        box(hull, ...r, o.col || WALL); col(...r);
      };
      let cur = a0;
      for (const c of cuts) {
        seg(cur, c.f, 0, h); seg(c.f, c.e, 0, c.lo); seg(c.f, c.e, c.hi, h);
        if (c.glass) { const r = alongX ? [c.f, c.lo, fixed - 0.05, c.e, c.hi, fixed + 0.05] : [fixed - 0.05, c.lo, c.f, fixed + 0.05, c.hi, c.e]; col(...r); }
        cur = c.e;
      }
      seg(cur, a1, 0, h);
      // liseré lumineux haut + plinthe cuivre
      const s = (y0, y1, c, b) => alongX ? box(b, a0, y0, fixed - t / 2 - 0.02, a1, y1, fixed + t / 2 + 0.02, c) : box(b, fixed - t / 2 - 0.02, y0, a0, fixed + t / 2 + 0.02, y1, a1, c);
      s(h - 0.38, h - 0.3, gcol(AMB, 1.5), glow); s(0, 0.18, TRIM, hull);
    }
    function room(x0, z0, x1, z1, floor, h, o) {
      o = o || {}; h = h || H;
      box(hull, x0, -0.2, z0, x1, 0.02, z1, floor, { bottom: false });
      box(hull, x0, h, z0, x1, h + 0.3, z1, CEIL, { bottom: true }); col(x0, h, z0, x1, h + 0.3, z1);
      // dalles lumineuses de plafond
      const nx = Math.max(1, Math.round((x1 - x0) / 5)), nz = Math.max(1, Math.round((z1 - z0) / 5));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const cx = x0 + (i + 0.5) * (x1 - x0) / nx, cz = z0 + (j + 0.5) * (z1 - z0) / nz;
        box(glow, cx - 0.9, h - 0.04, cz - 0.35, cx + 0.9, h, cz + 0.35, gcol(o.light || 0xffd9a0, 1.3), { top: false, bottom: true });
      }
    }
    const ico = new THREE.IcosahedronGeometry(1, 1), cylG = new THREE.CylinderGeometry(1, 1, 1, 14), m4 = new THREE.Matrix4();
    const blob = (b, x, y, z, sx, sy, sz, c) => { m4.makeScale(sx, sy, sz).setPosition(x, y, z); b.geom(ico, m4, new THREE.Color(c)); };
    const cyl = (b, x, y, z, r, hh, c) => { m4.makeScale(r, hh, r).setPosition(x, y + hh / 2, z); b.geom(cylG, m4, new THREE.Color(c)); };

    /* ---------- Coque : passerelle, coursive, 6 salles ---------- */
    // Passerelle
    room(-12, Z(-18), 12, Z(-2), 0x3a2a22, BH);
    wall(-12, Z(-18), 12, Z(-18), { h: BH, wins: [[-10.6, 10.6, 0.9, 4.3]] });
    wall(-12, Z(-18), -12, Z(-2), { h: BH }); wall(12, Z(-18), 12, Z(-2), { h: BH });
    wall(-12, Z(-2), 12, Z(-2), { h: BH, gaps: [[-2.2, 2.2]] });
    // Coursive
    room(-3, Z(-2), 3, Z(62), 0x4a3426);
    wall(-3, Z(-2), -3, Z(62), { gaps: [[Z(14), Z(18)], [Z(44), Z(48.5)]] });
    wall(3, Z(-2), 3, Z(62), { gaps: [[Z(14), Z(18)], [Z(44), Z(49.5)]] });
    for (let v = 2; v < 62; v += 3) { box(glow, -0.07, 0.025, Z(v), 0.07, 0.04, Z(v + 1.4), gcol(AMB, 1.3)); }
    // Jardin d'observation (ouest)
    room(-20, Z(8), -3, Z(26), 0x4a3a28, H, { light: 0xe8ffb0 });
    wall(-20, Z(8), -3, Z(8)); wall(-20, Z(26), -3, Z(26));
    wall(-20, Z(8), -20, Z(26), { wins: [[Z(10), Z(24), 0.5, 3.7]] });
    // Carré de l'équipage (est)
    room(3, Z(8), 20, Z(26), 0x5a3e2c);
    wall(3, Z(8), 20, Z(8)); wall(3, Z(26), 20, Z(26));
    wall(20, Z(8), 20, Z(26), { wins: [[Z(10), Z(24), 0.5, 3.7]] });
    // Salle des machines (ouest)
    room(-20, Z(34), -3, Z(60), 0x3a2a22, H, { light: 0xffb070 });
    wall(-20, Z(34), -3, Z(34)); wall(-20, Z(60), -3, Z(60)); wall(-20, Z(34), -20, Z(60));
    // Soute / hangar de la navette (est)
    room(3, Z(34), 20, Z(60), 0x3a2e28);
    wall(3, Z(34), 20, Z(34)); wall(3, Z(60), 20, Z(60));
    wall(20, Z(34), 20, Z(60), { wins: [[Z(40), Z(54), 0.3, 3.8]] });
    // Cœur d'ORA (sud)
    room(-8, Z(62), 8, Z(76), 0x2a1c18, H, { light: 0xff9ad8 });
    wall(-8, Z(62), 8, Z(62), { gaps: [[-1.6, 1.6]] }); wall(-8, Z(76), 8, Z(76));
    wall(-8, Z(62), -8, Z(76)); wall(8, Z(62), 8, Z(76));

    /* ---------- Mobilier ---------- */
    // Passerelle : consoles, siège, plinthe d'ORA
    box(hull, -5, 0, Z(-16.6), 5, 1.0, Z(-15.2), 0x6a4a32); col(-5, 0, Z(-16.6), 5, 1.0, Z(-15.2));
    box(glow, -4.6, 1.0, Z(-16.4), 4.6, 1.04, Z(-15.4), gcol(AMB, 1.4));
    for (const s of [-1, 1]) {
      box(hull, s * 6.3 - 1.8, 0, Z(-16.4), s * 6.3 + 1.8, 1.0, Z(-15), 0x6a4a32); col(s * 6.3 - 1.8, 0, Z(-16.4), s * 6.3 + 1.8, 1.0, Z(-15));
      box(glow, s * 6.3 - 1.5, 1.0, Z(-16.2), s * 6.3 + 1.5, 1.04, Z(-15.2), gcol(0xff9a3c, 1.4));
      box(hull, s * 10.2, 0, Z(-14), s * 10.2 + (s > 0 ? 1 : -1) * 1.2, 1.1, Z(-6), 0x6a4a32); col(s * 10.2, 0, Z(-14), s * 10.2 + (s > 0 ? 1 : -1) * 1.2, 1.1, Z(-6));
    }
    box(hull, -0.7, 0, Z(-4.6), 0.7, 0.5, Z(-3.4), 0x8a2a1a); box(hull, -0.7, 0.5, Z(-3.5), 0.7, 1.5, Z(-3.2), 0x8a2a1a); col(-0.7, 0, Z(-4.6), 0.7, 0.8, Z(-3.4));
    cyl(hull, 0, 0, Z(-10.5), 1.5, 0.35, 0x2a1c18); cyl(glow, 0, 0.35, Z(-10.5), 1.35, 0.03, gcol(0xff4fd8, 1.4)); col(-1.5, 0, Z(-12), 1.5, 0.4, Z(-9));
    // Jardin : bacs plantés, banc, arbre de lumière
    for (const z of [11, 22]) { box(hull, -18, 0, Z(z), -6, 0.55, Z(z + 1.4), 0x6a4a30); col(-18, 0, Z(z), -6, 0.55, Z(z + 1.4)); for (let x = -17.2; x < -6; x += 1.5) blob(hull, x, 0.9, Z(z + 0.7), 0.6, 0.45 + 0.15 * Math.sin(x * 3), 0.6, 0x7aa83a); }
    cyl(hull, -11.5, 0, Z(16.5), 0.35, 2.6, 0x6a4a30); col(-12, 0, Z(16), -11, 2.6, Z(17));
    for (const [dx, dy, dz, r] of [[0, 3.2, 0, 1.5], [-1.2, 2.7, 0.8, 1.0], [1.1, 2.9, -0.7, 1.1]]) blob(glow, -11.5 + dx, dy, Z(16.5) + dz, r, r * 0.8, r, gcol(0xc8ff6a, 1.0));
    box(hull, -9.5, 0, Z(13.4), -7, 0.5, Z(14), 0x8a5a3a); col(-9.5, 0, Z(13.4), -7, 0.5, Z(14));
    box(hull, -9.5, 0, Z(19), -7, 0.5, Z(19.6), 0x8a5a3a); col(-9.5, 0, Z(19), -7, 0.5, Z(19.6));
    // Carré : tables, tabourets, comptoir, couchettes
    for (const z of [13, 19.5]) {
      box(hull, 9, 0, Z(z), 15.5, 0.85, Z(z + 1.4), 0x8a5a3a); col(9, 0, Z(z), 15.5, 0.85, Z(z + 1.4));
      box(glow, 9.1, 0.85, Z(z + 0.6), 15.4, 0.88, Z(z + 0.8), gcol(AMB, 1.2));
      for (let x = 9.8; x < 15.5; x += 1.9) { cyl(hull, x, 0, Z(z - 0.5), 0.28, 0.5, 0x6a2a1a); cyl(hull, x, 0, Z(z + 1.9), 0.28, 0.5, 0x6a2a1a); }
    }
    box(hull, 4, 0, Z(9.1), 8, 1.0, Z(10.2), 0x6a4a32); col(4, 0, Z(9.1), 8, 1.0, Z(10.2)); box(glow, 4.2, 1.0, Z(9.4), 7.8, 1.03, Z(9.9), gcol(0xff9a3c, 1.2));
    for (let i = 0; i < 3; i++) { box(hull, 17.2, 0.1 + i * 0.95, Z(9.3 + i * 0.01), 19.7, 0.9 + i * 0.95, Z(9.9), 0x5a3a2a); }
    // Machines : réacteur, tuyaux, vannes
    cyl(hull, -11.5, 0, Z(47), 2.7, 3.9, 0xc8782a); col(-14.3, 0, Z(44.2), -8.7, 3.9, Z(49.8));
    for (const y of [0.6, 1.9, 3.2]) cyl(hull, -11.5, y, Z(47), 2.9, 0.18, 0x6a3a1a);
    for (const [x0, z0, x1, z1] of [[-19.4, 38, -3.6, 38.6], [-19.4, 55.4, -3.6, 56], [-19.4, 38, -18.8, 56]]) box(hull, x0, 3.4, Z(z0), x1, 3.8, Z(z1), 0x8a4a22);
    for (const z of [38.6, 55.4]) { box(hull, -19.6, 0, Z(z), -17.5, 1.1, Z(z + 0.8), 0x5a3a26); col(-19.6, 0, Z(z), -17.5, 1.1, Z(z + 0.8)); }
    const core = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 3.9, 20), new THREE.MeshBasicMaterial({ color: 0xffc86b, fog: false }));
    core.position.set(-11.5, 2.0, Z(47)); g.add(core);
    // Soute : navette d'Exode
    box(hull, 7.5, 0.4, Z(41), 14.5, 2.0, Z(53), 0xe8d6bc); col(7.5, 0, Z(41), 14.5, 2.2, Z(53));
    box(hull, 8.4, 2.0, Z(42), 13.6, 2.6, Z(51), 0xc8b090); box(hull, 9, 0.5, Z(53), 13, 1.6, Z(54.4), 0xd9a77a);
    box(glow, 7.45, 1.1, Z(42), 7.5, 1.5, Z(52), gcol(AMB, 1.5)); box(glow, 14.5, 1.1, Z(42), 14.55, 1.5, Z(52), gcol(AMB, 1.5));
    box(glow, 9.2, 1.2, Z(54.4), 12.8, 1.5, Z(54.45), gcol(0xff4fd8, 1.3));
    for (const z of [38, 57]) box(glow, 4, 0.025, Z(z), 19, 0.04, Z(z + 0.25), gcol(0xffc86b, 1.4));
    // Cœur d'ORA : serveurs et colonne de lumière
    for (const [x, z] of [[-5, 65.5], [5, 65.5], [-5, 72], [5, 72]]) {
      box(hull, x - 0.7, 0, Z(z - 0.7), x + 0.7, 3.6, Z(z + 0.7), 0x3a2a30); col(x - 0.7, 0, Z(z - 0.7), x + 0.7, 3.6, Z(z + 0.7));
      for (let y = 0.4; y < 3.4; y += 0.5) box(glow, x - 0.5, y, Z(z - 0.72), x + 0.5, y + 0.12, Z(z + 0.72), gcol(y % 1 < 0.5 ? 0xff4fd8 : AMB, 1.3));
    }
    cyl(hull, 0, 0, Z(69), 1.4, 0.3, 0x2a1c18); col(-1.4, 0, Z(67.6), 1.4, 0.4, Z(70.4));
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, H, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7ad8, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    column.position.set(0, H / 2, Z(69)); g.add(column);

    g.add(hull.mesh(mLit), glow.mesh(mGlow));
    g.children.forEach((m) => { m.frustumCulled = false; });

    /* ---------- Vannes de la salle des machines (mission « avarie ») ---------- */
    const valves = [];
    const vpos = [[-18.6, 37.6], [-4.4, 37.6], [-11.5, 54.6]];
    const glowTex = LY.glowTexture('rgba(255,120,200,1)', 'rgba(255,60,150,.5)');
    vpos.forEach(([x, z], i) => {
      const m = new THREE.MeshBasicMaterial({ color: 0xff4fd8, fog: false });
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 8, 18), m);
      wheel.position.set(x, 1.2, Z(z)); g.add(wheel);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.2, 0.14), new THREE.MeshLambertMaterial({ color: 0x6a3a1a }));
      post.position.set(x, 0.6, Z(z)); g.add(post);
      const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff7ad8, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      puff.position.set(x, 1.7, Z(z)); puff.scale.setScalar(2.4); g.add(puff);
      valves.push({ x, z: Z(z), wheel, puff, m, closed: true });
      col(x - 0.3, 0, Z(z) - 0.3, x + 0.3, 1.3, Z(z) + 0.3);
    });
    A.valves = vpos.map(([x, z]) => ({ x, z: Z(z) }));
    A.setValve = (i, closed) => { valves[i].closed = closed; };
    A.resetValves = (closed) => valves.forEach((v) => { v.closed = !!closed; });
    A.resetValves(true);

    /* ---------- Zones, noms, points d'intérêt ---------- */
    const ZONES = [
      ['Passerelle', -12, Z(-18), 12, Z(-2)], ['Jardin d’observation', -20, Z(8), -3, Z(26)], ['Carré de l’équipage', 3, Z(8), 20, Z(26)],
      ['Salle des machines', -20, Z(34), -3, Z(60)], ['Soute', 3, Z(34), 20, Z(60)], ['Cœur d’ORA', -8, Z(62), 8, Z(76)], ['Coursive', -3, Z(-2), 3, Z(62)]
    ];
    const zoneAt = (x, z) => { const q = ZONES.find((r) => x > r[1] && x < r[3] && z > r[2] && z < r[4]); return q ? q[0] : 'Arche Lumen'; };
    const R = { id: 'arche', x0: -20, x1: 20, z0: Z(-18), z1: Z(76), h: H, y0: 0, doorX: 0, get name() { return 'Arche Lumen · ' + zoneAt(P.pos.x, P.pos.z); } };
    W.rooms.push(R);
    A.spots = {
      arrive: { x: 0, z: Z(-6.5), yaw: 0 },
      ora: { x: 0, z: Z(-10.5), yaw: Math.PI }, vasco: { x: -6.5, z: Z(-12.5), yaw: Math.PI * 0.2 },
      sana: { x: -13.5, z: Z(21), yaw: -Math.PI * 0.8 }, teo: { x: 6, z: Z(11.6), yaw: Math.PI },
      bridge: { x: 0, z: Z(-6) }, machines: { x: -11.5, z: Z(52) }, carre: { x: 11, z: Z(16.4) }, core: { x: 0, z: Z(66) },
      jardin: { x: -11.5, z: Z(13) }, soute: { x: 17.5, z: Z(47) },
      logs: [{ x: -16.5, z: Z(20), y: 1, label: 'Lire le journal d’Inès, dans le jardin' }, { x: 17.5, z: Z(12.5), label: 'Lire le journal du médecin, au carré' }, { x: 16.8, z: Z(56), label: 'Lire le journal de maintenance, dans la soute' }]
    };

    /* ---------- Hologramme d'ORA ---------- */
    A.makeHolo = function () {
      const h = new THREE.Group();
      const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, wireframe: false });
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), mat(0xffc86b, 0.85)); core.position.y = 1.5;
      const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshBasicMaterial({ color: 0xff4fd8, wireframe: true, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); shell.position.y = 1.5;
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.018, 6, 40), mat(0xffb347, 0.8)), r2 = r1.clone();
      r1.position.y = r2.position.y = 1.5; r2.rotation.x = Math.PI / 2;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 1.3, 20, 1, true), mat(0xff9a3c, 0.2)); beam.position.y = 0.7;
      h.add(core, shell, r1, r2, beam); h.userData = { core, shell, r1, r2 };
      return h;
    };
    A.animHolo = (h, T, talk) => {
      const u = h.userData; u.core.rotation.y = T * 1.2; u.shell.rotation.y = -T * 0.8; u.shell.rotation.x = T * 0.5;
      u.r1.rotation.y = T * 0.9; u.r2.rotation.z = T * 1.3;
      const k = 1 + Math.sin(T * (talk ? 14 : 2.2)) * (talk ? 0.14 : 0.05); u.core.scale.setScalar(k);
    };

    /* ---------- Mini-carte du vaisseau (2,5 px/m) ---------- */
    {
      const S = 2.5, b = A.bounds, c = document.createElement('canvas');
      c.width = Math.ceil((b.x1 - b.x0) * S); c.height = Math.ceil((b.z1 - b.z0) * S);
      const x = c.getContext('2d'), X = (v) => (v - b.x0) * S, Zc = (v) => (v - b.z0) * S;
      x.fillStyle = '#1a0f0a'; x.fillRect(0, 0, c.width, c.height);
      for (const q of ZONES) {
        x.fillStyle = q[0] === 'Coursive' ? '#6a4a32' : '#8a6248'; x.fillRect(X(q[1]), Zc(q[2]), (q[3] - q[1]) * S, (q[4] - q[2]) * S);
        x.strokeStyle = '#ffc86b'; x.lineWidth = 1.5; x.strokeRect(X(q[1]), Zc(q[2]), (q[3] - q[1]) * S, (q[4] - q[2]) * S);
      }
      A.map = { c, X, Z: Zc, S };
    }

    /* ---------- Vaisseau extérieur (cinématique) + espace ---------- */
    const ex = new THREE.Group(); ex.visible = false; scene.add(ex);
    {
      const m = (c, s) => new THREE.MeshPhongMaterial({ color: c, shininess: s || 30, specular: 0x553322 });
      const spine = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 74, 20), m(0xe8d6bc)); spine.rotation.x = Math.PI / 2; ex.add(spine);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(2.3, 12, 20), m(0xc8782a, 60)); nose.rotation.x = -Math.PI / 2; nose.position.z = -43; ex.add(nose);
      const ring = new THREE.Group(); ring.position.z = -8; ex.add(ring);
      ring.add(new THREE.Mesh(new THREE.TorusGeometry(12, 1.7, 12, 48), m(0xc8782a, 50)));
      for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.7, 12, 0.7), m(0x8a5a3a)); sp.position.set(Math.cos(i * 1.5708) * 6, Math.sin(i * 1.5708) * 6, 0); sp.rotation.z = i * 1.5708 + 1.5708; ring.add(sp); }
      const wm = new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false });
      for (let i = 0; i < 24; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45, 0.2), wm); const a = i / 24 * 6.2832; w.position.set(Math.cos(a) * 12, Math.sin(a) * 12, 1.72); w.rotation.z = a; ring.add(w); }
      A.exRing = ring;
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 5.2, 7, 20, 1, true), m(0x5a3a26)); bell.rotation.x = Math.PI / 2; bell.position.z = 40.5; ex.add(bell);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      flame.rotation.x = Math.PI / 2; ex.add(flame); A.flame = flame;
      for (const s of [-1, 1]) { const fin = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 8), m(0xc8782a)); fin.position.set(s * 6.5, 0, 33); ex.add(fin); }
      const tex = LY.textTexture('ARCHE LUMEN', { color: '#ff9a3c', size: 76, w: 1024, h: 128, blur: 8 });
      for (const s of [-1, 1]) { const tag = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false })); tag.position.set(s * 2.34, 0, 14); tag.rotation.y = s * Math.PI / 2; ex.add(tag); }
    }
    const space = new THREE.Group(); space.visible = false; scene.add(space);
    const earthU = { uL: { value: new THREE.Vector3(0.6, 0.35, -0.3).normalize() }, uT: { value: 0 } };
    {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(430, 24, 12), new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 vD; float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
          void main(){ vec3 d = normalize(vD); vec3 c = mix(vec3(0.05,0.018,0.02), vec3(0.015,0.006,0.012), smoothstep(-0.4,0.8,d.y));
          float band = exp(-pow(d.y*2.2 + d.x*0.6 - 0.1, 2.)*3.); c += vec3(0.16,0.06,0.07)*band*(0.5+0.5*h(floor(d*40.)));
          for (int i = 0; i < 3; i++) { float s = 140. + float(i)*90.; vec3 q = floor(d*s); float r = h(q+float(i)); float th = 0.9965 - float(i)*0.0012; c += mix(vec3(1.,0.85,0.65), vec3(1.,0.6,0.45), h(q.zxy)) * step(th, r) * (0.35+0.65*h(q*1.7)); }
          gl_FragColor = vec4(c,1.); }`
      }));
      dome.renderOrder = -3; dome.frustumCulled = false; space.add(dome);
      // étoile d'arrivée (géante orange), droit devant (-z)
      const sm = (c, s, o) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: LY.glowTexture('rgba(255,235,200,1)', 'rgba(255,150,60,.55)'), color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.scale.setScalar(s); return sp; };
      const star = sm(0xffa850, 120, 0.95); star.position.set(30, 22, -380); const star2 = sm(0xffe2b0, 34, 1); star2.position.copy(star.position); space.add(star, star2);
      // Terre : océans cuivre sombre, continents sable, nuages crème, lumières de villes
      const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({
        uniforms: earthU, fog: false,
        vertexShader: 'varying vec3 vN, vW; void main(){ vN = normalize(position); vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform vec3 uL; uniform float uT; varying vec3 vN, vW;
          float hs(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
          float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); float a = 0.;
            for (int x=0;x<2;x++) for (int y=0;y<2;y++) for (int z=0;z<2;z++){ vec3 o = vec3(float(x),float(y),float(z)); a += mix(1.-f.x,f.x,o.x)*mix(1.-f.y,f.y,o.y)*mix(1.-f.z,f.z,o.z)*hs(i+o); } return a; }
          float fb(vec3 p){ return vn(p)*0.55 + vn(p*2.1)*0.3 + vn(p*4.3)*0.15; }
          void main(){ vec3 n = normalize(vN); float ang = uT*0.02; mat2 r = mat2(cos(ang),-sin(ang),sin(ang),cos(ang)); vec3 q = vec3(r*n.xz, n.y).xzy;
            float land = smoothstep(0.5,0.56,fb(q*2.6)); vec3 sea = vec3(0.28,0.1,0.1), sand = vec3(0.85,0.55,0.32), cr = vec3(1.,0.9,0.78);
            vec3 c = mix(sea, sand, land); float cl = smoothstep(0.55,0.8,fb(q*3.4+vec3(7.))); c = mix(c, cr, cl*0.85);
            vec3 V = normalize(cameraPosition - vW); float l = dot(normalize(vN), uL); float dayK = smoothstep(-0.12,0.25,l);
            float city = step(0.86, hs(floor(q*70.))) * land * (1.-cl);
            vec3 col = c*(0.08 + 1.05*dayK) + vec3(1.,0.7,0.3)*city*(1.-dayK)*1.4;
            float rim = pow(1. - max(dot(n, V), 0.), 3.); col += vec3(1.,0.55,0.25)*rim*(0.35+0.9*dayK);
            gl_FragColor = vec4(col, 1.); }`
      }));
      earth.position.set(300, 50, 60); earth.scale.setScalar(110); space.add(earth); A.earth = earth;
    }
    // ciel de l'espace qui suit la caméra (comme le ciel de la ville)
    const spaceOn = (on) => { space.visible = on; W.sky.visible = !on; };
    A.space = space; A.spaceOn = spaceOn;

    /* ---------- Entrée / sortie du vaisseau ---------- */
    const hidden = [];
    function keepSet() { const s = new Set([g, ex, space, hero.root]); const b = getMis(); if (b && b.keep) b.keep.forEach((o) => s.add(o)); return s; }
    function hideCity() {
      const keep = keepSet();
      for (const o of scene.children) if (!o.isLight && !keep.has(o) && o.visible) { o.visible = false; hidden.push(o); }
    }
    function showCity() { for (const o of hidden) o.visible = true; hidden.length = 0; }
    A.hasCity = () => hidden.length === 0;

    A.enter = function (at) { // pose le joueur dans le vaisseau
      if (!A.aboard) hideCity();
      A.aboard = true; P.ship = true; g.visible = true; ex.visible = false; spaceOn(true);
      const s = at || A.spots.arrive;
      P.pos.set(s.x, 0.01, s.z); P.vy = 0; P.vel.set(0, 0); hero.root.visible = true; hero.root.rotation.y = Math.PI;
      camera.fov = 62; camera.updateProjectionMatrix();
      const cam = getCam(); cam.yaw = s.yaw === undefined ? 0 : s.yaw; cam.pitch = 0.25;
      document.body.classList.add('ship');
    };
    A.leave = function (to) { // retour sur le quai d'Exode
      A.aboard = false; P.ship = false; g.visible = false; ex.visible = false; spaceOn(false); showCity();
      P.pos.set(to.x, to.y, to.z); P.vy = 0; P.vel.set(0, 0); getCam().yaw = to.yaw;
      document.body.classList.remove('ship');
    };


    /* ---------- Embarquement (quai d'Exode) et navette de retour ---------- */
    const PORT = { x: 112, z: 50 };
    {
      const m = new THREE.MeshBasicMaterial({ color: 0xffb347 });
      const arch = new THREE.Group();
      for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 0.4), new THREE.MeshLambertMaterial({ color: 0xe8d6bc })); p.position.set(s * 2.4, 2.1, 0); arch.add(p); }
      const top = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.4, 0.5), m); top.position.y = 4.2; arch.add(top);
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.8), new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); veil.position.y = 2.1; arch.add(veil);
      const tex = LY.textTexture('ARCHE LUMEN', { color: '#ffc86b', size: 60, w: 512, h: 96, blur: 10 });
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.75), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); sg.position.set(0, 4.85, 0.1); arch.add(sg);
      arch.position.set(PORT.x, 0.16, PORT.z); arch.rotation.y = Math.PI / 2; scene.add(arch);
      W.updaters.push((t) => { veil.material.opacity = 0.16 + Math.sin(t * 2.4) * 0.05; });
    }
    function canBoard() { const m = getMis(); return m && (m.done.includes('depart') || (m.active && m.active.m.id === 'depart' && m.active.m.steps[m.active.i].kind === 'aboard')); }
    A.board = function () {
      const m = getMis();
      if (!canBoard()) { LY.game.toast('Le portique d’embarquement est réservé à l’équipage de l’Arche Lumen.'); return; }
      if (LY.wanted && LY.wanted.level > 0) { LY.game.toast('La police te surveille : impossible d’embarquer.'); return; }
      if (!m.flags.cine) { m.flags.cine = true; m.save(); LY.game.fade(() => A.cinematic(() => A.enter()), 'Passe la cinématique avec « Passer » ou Entrée.'); }
      else LY.game.fade(() => A.enter(), 'Arche Lumen — passerelle.');
    };
    W.interactions.push({ x: PORT.x, z: PORT.z, y: 0.16, r: 3.2, get label() { return canBoard() ? 'Embarquer sur l’Arche Lumen' : 'Portique d’embarquement — Arche Lumen'; }, act: () => A.board() });
    W.interactions.push({
      x: 11, z: Z(56), y: 0, r: 3, inside: true, label: 'Navette d’Exode — retour à Solène',
      act: () => {
        const m = getMis();
        if (m.active) { LY.game.toast('Termine d’abord ta mission en cours.'); return; }
        LY.game.fade(() => A.leave({ x: PORT.x + 2.5, y: 0.16, z: PORT.z, yaw: Math.PI / 2 }), 'Solène, 2026. Le temps n’a pas encore passé…');
      }
    });

    /* ---------- Cinématique de départ ---------- */
    const CAPS = [
      [0, 'Orbite terrestre · 2026', 'Solène a disparu sous les nuages. Dernier regard sur la Terre.'],
      [5, 'Arche Lumen · mission Exode', 'Quatorze membres d’équipage, une IA de bord : ORA. Destination : LY10, à 10 années-lumière.'],
      [10.5, 'Allumage des propulseurs', '0,5… 0,9… 0,995 fois la vitesse de la lumière.'],
      [16, 'Dilatation du temps', 'À cette vitesse, 1 an passera pour nous… et plus de 10 ans pour la Terre.'],
      [21, 'Ceux que tu aimes', 'Ils vieilliront sans toi. Il n’y a plus de retour en arrière.'],
      [25.5, 'Acte II', 'LE SAUT']
    ];
    const END = 29, SHIP0 = new THREE.Vector3(0, 0, OZ);
    let cineDone = null, capI = -1, flashed = false, fading = false;
    A.cinematic = function (done) {
      if (A.cine) return;
      A.cine = true; A.cineT = 0; cineDone = done; capI = -1; flashed = false; fading = false;
      hideCity(); g.visible = false; ex.visible = true; spaceOn(true);
      ex.position.copy(SHIP0); A.flame.scale.set(1, 0.001, 1);
      document.body.classList.add('cine'); $('cine').classList.add('on'); $('cineTxt').classList.remove('on'); $('cineTitle').classList.remove('on');
    };
    A.skip = function () { if (A.cine) A.cineT = Math.max(A.cineT, END - 0.7); };
    function endCine() {
      fading = false; A.cine = false; $('cine').classList.remove('on'); document.body.classList.remove('cine');
      ex.visible = false; const f = cineDone; cineDone = null; if (f) f();
    }
    const ease = (x) => x * x * (3 - 2 * x), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    function cineCam(t) {
      let a, R, h, look = new THREE.Vector3(0, 0, -6);
      if (t < 10.5) { const k = ease(t / 10.5); a = -2.3 + k * 1.5; R = 62 - k * 18; h = 14 - k * 9; }
      else if (t < 18) { const k = ease((t - 10.5) / 7.5); a = -0.8 + k * 2.4; R = 44 + k * 10; h = 5 + k * 4; look.set(0, 0, 12 - k * 14); }
      else { const k = ease(clamp((t - 18) / 8, 0, 1)); a = 1.6 + k * 0.5; R = 54 + k * 22; h = 9 - k * 5; look.set(0, 0, -10); }
      camera.position.set(SHIP0.x + Math.sin(a) * R, SHIP0.y + h, SHIP0.z + Math.cos(a) * R * 0.6 - 4);
      camera.lookAt(SHIP0.x + look.x, SHIP0.y + look.y, SHIP0.z + look.z + (t > 12 ? -Math.max(0, t - 12) * 6 : 0));
      const fov = 52 + (t > 12 ? Math.min(30, (t - 12) * 5) : 0) - (t > 20 ? Math.min(16, (t - 20) * 3) : 0);
      if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    }
    A.camera = function () { return A.cine; };
    // aperçu extérieur pour la bande-annonce du menu (ne touche ni au joueur ni à la progression)
    A.preview = function (on) {
      on = !!on; if (on === !!A.prev || A.aboard || A.cine) return;
      A.prev = on;
      if (on) { hideCity(); g.visible = false; ex.visible = true; ex.position.copy(SHIP0); A.flame.scale.set(1, 0.001, 1); spaceOn(true); }
      else { ex.visible = false; spaceOn(false); showCity(); }
    };
    A.SHIP0 = SHIP0;
    $('cineSkip').addEventListener('click', () => A.skip());
    $('cineSkip').addEventListener('touchstart', (e) => { e.preventDefault(); A.skip(); }, { passive: false });
    addEventListener('keydown', (e) => { if (A.cine && (e.code === 'Enter' || e.code === 'Space')) A.skip(); });

    /* ---------- Mise à jour ---------- */
    let hum = 0;
    A.update = function (dt, T) {
      earthU.uT.value = T;
      if (A.cine) {
        A.cineT += dt; const t = A.cineT;
        // légendes
        let ci = -1; for (let i = 0; i < CAPS.length; i++) if (t >= CAPS[i][0]) ci = i;
        if (ci !== capI) {
          capI = ci; const c = CAPS[ci];
          const big = ci === CAPS.length - 1;
          $('cineTxt').classList.toggle('on', !big && !!c); $('cineTitle').classList.toggle('on', big);
          if (big) $('cineTitle').innerHTML = '<i>' + c[1] + '</i><b>' + c[2] + '</b>';
          else if (c) $('cineTxt').innerHTML = '<i>' + c[1] + '</i><p>' + c[2] + '</p>';
          if (ci === 2) LY.sfx('ignite');
        }
        // vaisseau : anneau qui tourne, poussée, départ
        A.exRing.rotation.z += dt * 0.35;
        const burn = clamp((t - 10.5) / 3, 0, 1), spd = t > 12 ? Math.pow((t - 12) * 0.9, 2.2) * 2.2 : 0;
        ex.position.set(SHIP0.x, SHIP0.y, SHIP0.z - spd);
        A.flame.scale.set(1 + Math.sin(T * 40) * 0.08, 0.001 + burn * (14 + Math.sin(T * 31) * 1.5), 1); A.flame.position.z = 44 + burn * 7;
        if (t > 12 && !flashed) { flashed = true; const fl = $('flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
        // la Terre rétrécit et s'éloigne
        const es = t < 12 ? 110 : Math.max(2, 110 * Math.exp(-(t - 12) * 0.38)); A.earth.scale.setScalar(es);
        cineCam(t);
        if (t >= END - 0.7 && !fading) { fading = true; LY.game.fade(endCine); }
      }
      if (A.prev) A.exRing.rotation.z += dt * 0.35;
      if (A.aboard || A.cine || A.prev) {
        space.position.copy(camera.position); space.scale.setScalar(Math.min(1, camera.far * 0.92 / 430));
        scene.fog.density = 0.00002; scene.fog.color.setHex(0x0a0408); scene.background.setHex(0x0a0408);
        sun.color.setHex(0xffd0a0);
        hemi.color.setHex(0xffd9b0); hemi.groundColor.setHex(0x5a3020); hemi.intensity = A.cine || A.prev ? 0.5 : 0.85; amb.color.setHex(0x6a3a30); amb.intensity = A.cine || A.prev ? 0.3 : 0.45;
      }
      if (A.aboard) {
        core.material.color.setHex(valves.every((v) => v.closed) ? 0xffc86b : 0xff4fd8);
        core.scale.set(1 + Math.sin(T * 3) * 0.04, 1, 1 + Math.sin(T * 3) * 0.04);
        column.material.opacity = 0.45 + Math.sin(T * 2.4) * 0.12; column.rotation.y = T * 0.5;
        for (const v of valves) {
          v.puff.visible = !v.closed; v.puff.scale.setScalar(2.2 + Math.sin(T * 9 + v.x) * 0.5);
          v.m.color.setHex(v.closed ? 0xffc86b : 0xff4fd8); v.wheel.rotation.z = T * (v.closed ? 0 : 3);
        }
        hum += (1 - hum) * dt;
      }
      A.earth.rotation.y = T * 0.01;
    };
    A.zoneAt = zoneAt;
    LY.arche = A;
    return A;
  };
})();
