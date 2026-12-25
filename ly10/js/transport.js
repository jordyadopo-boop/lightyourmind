/* LY10 — Transports et vie urbaine des grandes villes de la région (étape 3) : trains en gare, avions à l'aéroport
   (vol passager via la cabine du globe : siège, durée en minutes, passable), bateaux au port, passants et voitures instanciés.
   Statique (gares, pistes, quais) : js/villes.js. Ici : tout ce qui bouge, calculé à partir du temps (déterministe), et les interactions.
   Détail et densité selon LY.gfx (peds / cars / crowd). Palette chaude. Noms de lieux inventés. */
(function () {
  const THREE_ = window.THREE, LY = window.LY = window.LY || {};
  const EN = () => { try { return localStorage.getItem('ly10.lang') === 'en'; } catch (e) { return false; } };
  const TX = (fr, en) => (EN() ? en : fr);
  const MAT = new THREE_.MeshLambertMaterial({ vertexColors: true, side: THREE_.DoubleSide });
  const cache = {};
  const cylG = (rt, rb, h, s) => cache['c' + rt + '_' + rb + '_' + h + '_' + s] || (cache['c' + rt + '_' + rb + '_' + h + '_' + s] = new THREE_.CylinderGeometry(rt, rb, h, s));
  const mtx = (x, y, z, rx, ry, rz) => new THREE_.Matrix4().compose(new THREE_.Vector3(x, y, z), new THREE_.Quaternion().setFromEuler(new THREE_.Euler(rx || 0, ry || 0, rz || 0)), new THREE_.Vector3(1, 1, 1));
  const ease = (p) => p * p * (3 - 2 * p);
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

  /* ---------- constructeurs de formes (géométrie fusionnée) ---------- */
  function prism(B, pts, y0, y1, col) { // polygone extrudé (toit/pont plats + flancs)
    let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
    const P = a > 0 ? pts.slice().reverse() : pts, c = new THREE_.Color(col);
    for (let i = 1; i < P.length - 1; i++) B._tri([P[0][0], y1, P[0][1]], [P[i][0], y1, P[i][1]], [P[i + 1][0], y1, P[i + 1][1]], 0, 1, 0, c);
    for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; B.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], c.clone().multiplyScalar(0.86)); }
  }
  function meshOf(B) { const m = B.mesh(MAT); m.castShadow = false; m.receiveShadow = false; m.frustumCulled = true; return m; }

  /* ---- trains : motrice + 3 voitures, axe +x ---- */
  function buildTrain(pal) {
    const B = new LY.Builder(), CL = 20.5, W_ = 2.9, H = 3.4;
    const car = (cx, loco) => {
      const len = CL - 0.5;
      B.box(cx - len / 2, 0.75, -W_ / 2, cx + len / 2, 0.75 + H, W_ / 2, pal.body);
      B.box(cx - len / 2 - 0.01, 0.75 + 1.0, -W_ / 2 - 0.02, cx + len / 2 + 0.01, 0.75 + 1.25, W_ / 2 + 0.02, pal.stripe);
      if (!loco) for (let k = 0; k < 6; k++) { const wx = cx - len / 2 + 1.7 + k * 3.1; for (const s of [-1, 1]) B.box(wx, 0.75 + 1.5, s * (W_ / 2 + 0.02) - 0.02, wx + 1.7, 0.75 + 2.7, s * (W_ / 2 + 0.02) + 0.02, 0x16181a); }
      B.box(cx - len / 2 + 0.2, 0.75 + H, -W_ / 2 + 0.35, cx + len / 2 - 0.2, 0.75 + H + 0.35, W_ / 2 - 0.35, pal.roof);
      for (const bx of [cx - len / 2 + 3.2, cx + len / 2 - 3.2]) for (const s of [-1, 1]) { B.box(bx - 1.6, 0.25, s * 1.15 - 0.3, bx + 1.6, 0.85, s * 1.15 + 0.3, 0x2a1c14); for (const dx of [-1.05, 1.05]) B.geom(cylG(0.42, 0.42, 0.18, 10), mtx(bx + dx, 0.45, s * 1.12, Math.PI / 2, 0, 0), 0x3a2a20); }
      for (const dx of [-0.5, 0.5]) for (const s of [-1, 1]) B.box(cx + dx * 3 - 0.5, 0.75 + 0.2, s * (W_ / 2 + 0.03) - 0.01, cx + dx * 3 + 0.5, 0.75 + 2.4, s * (W_ / 2 + 0.03) + 0.01, pal.door);
    };
    for (let k = 0; k < 4; k++) car((k - 1.5) * CL, k === 0);
    // lot 7c : nez profilé aux deux bouts (rame réversible 2026) — capot effilé, pare-brise sombre plongeant, LED fines
    const nose = (x0, d) => {
      const P = (pts) => pts.map(([a, b]) => [x0 + d * a, b]);
      prism(B, P([[0, -W_ / 2], [2.2, -1.2], [3.6, -0.55], [3.9, 0], [3.6, 0.55], [2.2, 1.2], [0, W_ / 2]]), 0.75, 2.0, pal.body);
      prism(B, P([[0, -W_ / 2 + 0.05], [1.6, -1.15], [2.6, -0.5], [2.8, 0], [2.6, 0.5], [1.6, 1.15], [0, W_ / 2 - 0.05]]), 2.0, 3.0, 0x16181a);
      prism(B, P([[0, -W_ / 2 + 0.15], [0.9, -1.05], [1.3, 0], [0.9, 1.05], [0, W_ / 2 - 0.15]]), 3.0, 0.75 + H, pal.body);
      prism(B, P([[0, -W_ / 2 + 0.02], [2.3, -1.2], [3.7, -0.56], [3.95, 0], [3.7, 0.56], [2.3, 1.2], [0, W_ / 2 - 0.02]]), 1.0, 1.15, pal.stripe);
      for (const s of [-1, 1]) B.box(Math.min(x0 + d * 2.95, x0 + d * 3.55), 1.62, s * 0.7 - 0.22, Math.max(x0 + d * 2.95, x0 + d * 3.55), 1.7, s * 0.7 + 0.22, 0xfff2d8);
    };
    nose(1.5 * CL + CL / 2 - 0.25, 1); nose(-1.5 * CL - CL / 2 + 0.25, -1);
    const m = meshOf(B); m.userData.len = 4 * CL; return m;
  }

  /* ---- avion de ligne (axe +x) ---- */
  function buildPlane(liv) {
    const B = new LY.Builder(), body = 0xf4f4f2;
    B.geom(cylG(2.0, 2.0, 30, 14), mtx(0, 4.2, 0, 0, 0, Math.PI / 2), body);
    B.geom(cylG(2.0, 0.55, 8, 14), mtx(19, 4.2, 0, 0, 0, -Math.PI / 2), body);
    B.geom(cylG(0.9, 2.0, 8, 14), mtx(-19, 4.5, 0, 0, 0, -Math.PI / 2), body);
    B.geom(cylG(2.04, 2.04, 30, 14), mtx(0, 3.6, 0, 0, 0, Math.PI / 2), liv.band);
    B.box(18.4, 4.5, -1.2, 21, 5.6, 1.2, 0x16181a);
    for (let k = 0; k < 20; k++) for (const s of [-1, 1]) B.box(-13 + k * 1.45, 4.9, s * 2.01 - 0.02, -12.4 + k * 1.45, 5.35, s * 2.01 + 0.02, 0x3a2a20);
    for (const s of [-1, 1]) { // ailes en flèche
      const wp = [[-2, 0.0], [3.5, 0.0], [-9, s * 17], [-11.5, s * 17]]; prism(B, wp, 2.8, 3.1, 0xe4d4b8);
      B.box(-10.8, 3.1, s * 17 - 0.15, -9.6, 4.4, s * 17 + 0.15, liv.tail);
      B.geom(cylG(0.95, 0.95, 4, 12), mtx(-1.5, 2.1, s * 6.5, 0, 0, Math.PI / 2), 0xb8a890); B.geom(cylG(0.8, 0.8, 0.3, 12), mtx(0.7, 2.1, s * 6.5, 0, 0, Math.PI / 2), 0x4a3a30);
      prism(B, [[-16, 0], [-12.2, 0], [-18.6, s * 6], [-20, s * 6]], 4.6, 4.8, 0xe4d4b8);
    }
    B.quad([-9, 6.0, -0.2], [-12.2, 6.0, -0.2], [-19.4, 14.4, -0.2], [-21.4, 14.4, -0.2], new THREE_.Color(liv.tail));
    B.quad([-12.2, 6.0, 0.2], [-9, 6.0, 0.2], [-21.4, 14.4, 0.2], [-19.4, 14.4, 0.2], new THREE_.Color(liv.tail));
    B.box(-21.4, 14.2, -0.25, -19.4, 14.5, 0.25, liv.tail);
    for (const [x, z] of [[14, 0], [-2, -2.2], [-2, 2.2]]) { B.box(x - 0.1, 0.6, z - 0.1, x + 0.1, 2.4, z + 0.1, 0x6a5a4a); B.geom(cylG(0.62, 0.62, 0.35, 10), mtx(x, 0.62, z, Math.PI / 2, 0, 0), 0x2a1c14); }
    const m = meshOf(B); m.userData.gear = 0.45; return m;
  }

  /* ---- bateaux (proue +x) ---- */
  function buildFerry() {
    const B = new LY.Builder(), L = 44, w = 7;
    prism(B, [[-L / 2, -w / 2], [L / 2 - 8, -w / 2], [L / 2 + 3, 0], [L / 2 - 8, w / 2], [-L / 2, w / 2]], -1.6, 1.6, 0xf4f4f2);
    B.box(-L / 2 + 1, 1.6, -w / 2 + 0.6, L / 2 - 10, 3.9, w / 2 - 0.6, 0xf6f6f4);
    B.box(-L / 2 + 1.1, 2.3, -w / 2 + 0.55, L / 2 - 10.1, 3.1, w / 2 - 0.55, 0x16181a);
    B.box(-L / 2 + 6, 3.9, -w / 2 + 1.2, L / 2 - 16, 6.2, w / 2 - 1.2, 0xf6f6f4);
    B.box(-L / 2 + 6.1, 4.6, -w / 2 + 1.1, L / 2 - 16.1, 5.5, w / 2 - 1.1, 0x16181a);
    B.geom(cylG(0.9, 1.1, 3.4, 10), mtx(-L / 2 + 5, 7.4, 0), 0xc8602a);
    B.box(-L / 2 + 3, 1.6, -w / 2, L / 2 - 8, 1.9, w / 2, 0x2a2a2c);
    return meshOf(B);
  }
  function buildCargo() {
    const B = new LY.Builder(), L = 92, w = 15;
    prism(B, [[-L / 2, -w / 2], [L / 2 - 14, -w / 2], [L / 2 + 4, 0], [L / 2 - 14, w / 2], [-L / 2, w / 2]], -3, 3.2, 0x5a2c20);
    prism(B, [[-L / 2, -w / 2], [L / 2 - 14, -w / 2], [L / 2 + 4, 0], [L / 2 - 14, w / 2], [-L / 2, w / 2]], -3, -0.6, 0x7a3a22);
    B.box(-L / 2 + 2, 3.2, -w / 2 + 1, -L / 2 + 16, 12, w / 2 - 1, 0xe8d6b4);
    for (let k = 0; k < 4; k++) B.box(-L / 2 + 2.2, 5 + k * 1.7, -w / 2 + 0.9, -L / 2 + 16.2, 5.7 + k * 1.7, w / 2 - 0.9, 0x16181a);
    B.geom(cylG(1.2, 1.5, 4, 10), mtx(-L / 2 + 9, 14, 0), 0xc8602a);
    const cc = [0xb4532a, 0xd29a3c, 0x7a8a4a, 0xa04030, 0xe0c8a0, 0x8a5a3a];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 2 + (i + j) % 2; k++) { const x0 = -L / 2 + 20 + i * 11, z0 = -w / 2 + 1.5 + j * 4.1; B.box(x0, 3.2 + k * 2.6, z0, x0 + 10, 3.2 + (k + 1) * 2.6 - 0.1, z0 + 3.7, cc[(i * 3 + j * 5 + k) % 6]); }
    return meshOf(B);
  }
  function buildBoat(col) {
    const B = new LY.Builder();
    prism(B, [[-4, -1.5], [2.4, -1.5], [5, 0], [2.4, 1.5], [-4, 1.5]], -0.6, 0.7, col);
    // lot 7c : superstructure basse et blanche, vitrage sombre en bandeau, hardtop sur arceau, plateforme de bain
    B.box(-1.6, 0.7, -1.1, 1.6, 1.6, 1.1, 0xf6f6f4); B.box(-1.4, 1.15, -1.12, 1.45, 1.5, 1.12, 0x16181a); B.box(1.6, 0.7, -0.9, 2.3, 1.15, 0.9, 0x16181a);
    B.box(-1.2, 1.6, -0.06, -1.05, 2.6, 0.06, 0xf6f6f4); B.box(-1.5, 2.6, -1.0, 0.8, 2.7, 1.0, 0xf6f6f4); B.box(-0.4, 2.7, -0.2, -0.1, 2.85, 0.2, 0xe8e8e6);
    B.box(-4.6, 0.15, -1.3, -4, 0.25, 1.3, 0x9a7a58);
    return meshOf(B);
  }

  /* ---- passant et voiture instanciés (géométrie fusionnée) ---- */
  function pedGeoms() {
    const b = new LY.Builder(), h = new LY.Builder();
    b.box(-0.17, 0.0, -0.1, -0.02, 0.88, 0.1, 0x5a4a3a); b.box(0.02, 0.0, -0.1, 0.17, 0.88, 0.1, 0x5a4a3a);
    b.box(-0.22, 0.86, -0.13, 0.22, 1.42, 0.13, 0xffffff);
    b.box(-0.31, 0.88, -0.09, -0.22, 1.36, 0.09, 0xf4ece0); b.box(0.22, 0.88, -0.09, 0.31, 1.36, 0.09, 0xf4ece0);
    h.box(-0.1, 1.45, -0.1, 0.1, 1.68, 0.1, 0xffffff); h.box(-0.105, 1.6, -0.105, 0.105, 1.7, 0.1, 0x3a2418);
    return [b, h].map((x) => { const m = x.mesh(MAT); return m.geometry; });
  }
  /* voiture lointaine des autres villes : berline Sculta (niveau _l2) fusionnée en une géométrie, couleurs de sommet RVB */
  function glbCarGeom() {
    const G = LY.Glb, M = G && G.ready && G.models['voiture_berline_l2']; if (!M) return null;
    const P = [], N = [], C = []; const v = new THREE_.Vector3();
    for (const p of M.parts) {
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo, pa = g.attributes.position, na = g.attributes.normal, ca = g.attributes.color;
      for (let i = 0; i < pa.count; i++) { P.push(pa.getX(i), pa.getY(i), pa.getZ(i)); v.set(na.getX(i), na.getY(i), na.getZ(i)); N.push(v.x, v.y, v.z);
        if (ca) C.push(ca.getX(i), ca.getY(i), ca.getZ(i)); else C.push(1, 1, 1); }
    }
    const g = new THREE_.BufferGeometry(); g.setAttribute('position', new THREE_.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE_.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE_.Float32BufferAttribute(C, 3)); g.computeBoundingSphere(); return g;
  }
  function carGeom() {
    const B = new LY.Builder();
    B.box(-2.1, 0.32, -0.9, 2.1, 0.95, 0.9, 0xffffff); B.box(-1.1, 0.95, -0.8, 1.2, 1.5, 0.8, 0xe8e0d0); B.box(-1.12, 1.0, -0.82, 1.22, 1.45, 0.82, 0x16181a);
    B.box(-0.9, 0.97, -0.81, 1.0, 1.48, 0.81, 0xf2e8d8); B.box(2.08, 0.5, -0.7, 2.14, 0.7, -0.4, 0xffe2a0); B.box(2.08, 0.5, 0.4, 2.14, 0.7, 0.7, 0xffe2a0);
    for (const x of [-1.3, 1.3]) for (const z of [-0.88, 0.88]) B.geom(cylG(0.32, 0.32, 0.22, 10), mtx(x, 0.32, z, Math.PI / 2, 0, 0), 0x1e1612);
    return B.mesh(MAT).geometry;
  }

  LY.makeTransport = function (o) {
    const { scene, P } = o, W = o.W;
    const toast = o.toast || (() => {}), G = new THREE_.Group(); G.name = 'transport'; scene.add(G);
    const geo = { ped: null, car: null };
    const pool = { peds: null, heads: null, cars: null, nPed: 0, nCar: 0 };
    const D = new THREE_.Object3D(), col = new THREE_.Color();
    const states = new Map(); let curR = null;
    const SKIN = [0xe8c4a0, 0xc99a70, 0x9a6a46, 0x6a4430, 0xf0d2b0], CLOTH = [0xb4532a, 0xd29a3c, 0x7a8a4a, 0xe0c8a0, 0x8a5a3a, 0xa04030, 0xc8862e, 0x6a7a5a, 0xf0e2c8, 0x7a3a22];
    const PANTS = [0x2a1e18, 0x3a2a20, 0x4a3a2a, 0x6a5a48, 0x1e1612, 0x5a3424];
    const CARC = [0xe6e6e3, 0x1c1d20, 0x8d9196, 0x5a5e63, 0xc2c5c8, 0x2a3850, 0xe6e6e3, 0x66788a, 0x74201f, 0x3a3d41, 0x33443a, 0xcfcabd];   // parc automobile courant : blancs, gris, noirs, bleus, un peu de rouge et de vert
    const PALS = [{ body: 0xf2f2f0, stripe: 0xc8602a, roof: 0x8a8a8c, door: 0x2a2a2c }, { body: 0xe8e6e2, stripe: 0x8a1a1c, roof: 0x7a7a7c, door: 0x2a2a2c }, { body: 0x3a3a3c, stripe: 0xd8a050, roof: 0x2a2a2c, door: 0x16181a }];   // rames 2026 : livrées claires/graphite
    const LIVS = [{ band: 0xc8602a, tail: 0xc8602a }, { band: 0x7a8a4a, tail: 0x7a8a4a }, { band: 0xd29a3c, tail: 0x8a3a22 }];

    /* voitures : vrais modèles Sculta, un jeu d'instances par modèle et par niveau, créé à la première utilisation */
    const jeux = new Map(); let halos = null; const HQ = new THREE_.Quaternion(), HM = new THREE_.Matrix4(), HV = new THREE_.Vector3(), HS = new THREE_.Vector3(1, 1, 1), HU = new THREE_.Vector3(0, 1, 0);
    function jeuVoiture(t, lv) {
      const nm = LY.Glb.car(t, lv); let d = jeux.get(nm);
      if (d === undefined) { d = LY.Glb.dynamic(nm, pool.nCar, { shadow: LY.gfx.lod >= 1 && lv < 2, shiny: true }); jeux.set(nm, d); if (d) { d.n = 0; G.add(d.group); } }
      return d;
    }
    function halosVoiture() { // nuit : lueur des phares et des feux au sol
      if (halos || !LY.carPools) return halos;
      const mk = (w, l, dx, m) => { const g = new THREE_.PlaneGeometry(w, l); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2); g.translate(dx, 0.08, 0);
        const im = new THREE_.InstancedMesh(g, m, pool.nCar); im.count = 0; im.frustumCulled = false; im.renderOrder = 2; im.instanceMatrix.setUsage(THREE_.DynamicDrawUsage); G.add(im); return im; };
      const feu = (x, y, r, sens, c0, c1) => {   // la lampe elle-même, vue de face : deux ronds lumineux par voiture
        const p = [], u = [], ix = []; for (const s of [-1, 1]) { const o = p.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y + b * r, s * 0.64 - a * r * sens); u.push((a + 1) / 2, (b + 1) / 2); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
        const g = new THREE_.BufferGeometry(); g.setAttribute('position', new THREE_.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE_.Float32BufferAttribute(u, 2)); g.setIndex(ix);
        const m = new THREE_.MeshBasicMaterial({ map: LY.glowTexture(c0, c1), transparent: true, opacity: 0, depthWrite: false, blending: THREE_.AdditiveBlending }); m.userData.feu = true;
        const im = new THREE_.InstancedMesh(g, m, pool.nCar); im.count = 0; im.frustumCulled = false; im.renderOrder = 5; im.instanceMatrix.setUsage(THREE_.DynamicDrawUsage); G.add(im); return im; };
      return (halos = [mk(6, 14, 9.2, LY.carPools.head), mk(3, 2.2, -3.1, LY.carPools.tail), feu(2.28, 0.66, 0.42, 1, 'rgba(255,250,236,1)', 'rgba(255,226,170,0.5)'), feu(-2.32, 0.78, 0.3, -1, 'rgba(255,90,60,1)', 'rgba(255,30,16,0.5)')]);
    }

    function ensurePools() {
      if (pool.peds) return;
      const [gb, gh] = pedGeoms(); geo.car = glbCarGeom() || carGeom();
      const np = Math.max(24, (LY.gfx.peds || 14) * 4), nc = Math.max(10, (LY.gfx.cars || 10) * 2);
      pool.nPed = np; pool.nCar = nc;
      pool.peds = new THREE_.InstancedMesh(gb, MAT, np); pool.heads = new THREE_.InstancedMesh(gh, MAT, np); pool.cars = new THREE_.InstancedMesh(geo.car, MAT, nc);
      for (const m of [pool.peds, pool.heads, pool.cars]) { m.instanceMatrix.setUsage(THREE_.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; G.add(m); }
      pool.peds.instanceColor = new THREE_.InstancedBufferAttribute(new Float32Array(np * 3), 3); pool.heads.instanceColor = new THREE_.InstancedBufferAttribute(new Float32Array(np * 3), 3); pool.cars.instanceColor = new THREE_.InstancedBufferAttribute(new Float32Array(nc * 3), 3);
      pool.walk = []; pool.drive = []; pool.stat = [];
    }

    function stateFor(R) {
      let S = states.get(R); if (S) return S;
      S = { R, trains: new Map(), planes: null, boats: null, grp: new THREE_.Group() }; G.add(S.grp); states.set(R, S); return S;
    }

    /* ---- interactions (objets fixes dont la position suit le site le plus proche) ---- */
    const IT = {
      train: { x: 0, z: 0, y: 0, r: 9, label: '', on: false, when() { return this.on; }, act: () => rideTrain() },
      air: { x: 0, z: 0, y: 0, r: 9, label: '', on: false, when() { return this.on; }, act: () => { if (LY.planet && LY.planet.open) LY.planet.open(); } },
      port: { x: 0, z: 0, y: 0, r: 9, label: '', on: false, when() { return this.on; }, act: () => rideFerry() },
    };
    W.interactions.push(IT.train, IT.air, IT.port);
    let stCity = null, portSite = null;
    const stations = (R) => R.cities.filter((c) => !c.cap && c.station);
    function nextOf(list, cur) { const i = list.indexOf(cur); return list[(i + 1) % list.length]; }
    function rideTrain() {
      const R = curR; if (!R || !stCity) return; const L = stations(R), n = nextOf(L, stCity); if (!n || n === stCity) return;
      const km = Math.round(Math.hypot(n.x - stCity.x, n.z - stCity.z) / 100) / 10, mn = Math.max(2, Math.round(km * 1000 / 30 / 60));
      const hk = LY.planet && LY.planet.hook; const spot = () => ({ x: n.station.x + 2, z: n.rail.T + 20 });
      if (hk) hk.go(spot, TX('Gare de ' + n.name + ' · ' + mn + ' min', 'Station ' + n.name + ' · ' + mn + ' min')); else toast(n.name);
    }
    function rideFerry() {
      const R = curR; if (!R || !portSite) return; const L = R.ports, n = nextOf(L, portSite);
      const hk = LY.planet && LY.planet.hook;
      if (n === portSite) { toast(TX('Le ferry de ' + portSite.name + ' prend le large — pas d’autre port dans cette région.', 'The ' + portSite.name + ' ferry sails out — no other port in this region.'), 4); return; }
      if (hk) hk.go(() => ({ x: n.door.x + 2, z: n.door.z }), TX('Port de ' + n.name, n.name + ' harbour')); else toast(n.name);
    }

    /* ---- trains ---- */
    const PERIOD = 110;
    function trainPos(c, t, dirn) { // renvoie x du centre du train, ou null si absent
      const r = c.rail, half = 41, a = r.x0 + half + 3, b = r.x1 - half - 3, sx = r.sx;
      const ph = ((t + c.id * 17 + (dirn < 0 ? PERIOD / 2 : 0)) % PERIOD + PERIOD) % PERIOD;
      let u; // 0..1 le long du trajet a→b
      if (ph < 30) u = (sx - a) / (b - a) * (1 - Math.pow(1 - ph / 30, 2));
      else if (ph < 52) u = (sx - a) / (b - a);
      else if (ph < 82) { const p = (ph - 52) / 30; u = (sx - a) / (b - a) + (1 - (sx - a) / (b - a)) * p * p; } else return null;
      return dirn > 0 ? a + (b - a) * u : b - (b - a) * u;
    }
    function updTrains(S, T) {
      const R = S.R;
      for (const c of stations(R)) {
        const d = Math.hypot(P.pos.x - c.station.x, P.pos.z - c.station.z), near = d < 900;
        let tr = S.trains.get(c.id);
        if (!near) { if (tr) tr.visible = false; continue; }
        if (!tr) {
          tr = new THREE_.Group(); for (const dn of [1, -1]) { const m = buildTrain(PALS[(c.id + (dn > 0 ? 0 : 1)) % 3]); m.userData.dn = dn; tr.add(m); }
          S.grp.add(tr); S.trains.set(c.id, tr);
        }
        tr.visible = true;
        for (const m of tr.children) {
          const dn = m.userData.dn, x = trainPos(c, T, dn); if (x === null) { m.visible = false; continue; } m.visible = true;
          m.position.set(x, c.rail.y + 0.1, c.rail.zc + (dn > 0 ? -1.9 : 1.9)); m.rotation.y = dn > 0 ? 0 : Math.PI;
        }
      }
    }

    /* ---- avions ---- */
    function planeState(a, t) { // départ + arrivée : renvoie [{x,y,z,yaw,pitch}] pour 2 avions
      const out = [], x0 = a.x - 560, y0 = a.y + 0.12 + 0.45, z = a.rwz;
      const c = (t % 200); // départ : décolle de x0, roule 22 s
      if (c < 70) { const tt = c; let x, y, pitch = 0; if (tt <= 24) { x = x0 + 0.5 * 2.6 * tt * tt; y = 0; } else { const s = tt - 24; x = x0 + 0.5 * 2.6 * 576 + 68 * s; y = Math.min(420, s * 68 * 0.13); pitch = 0.13; } out.push({ x, y: y0 + y, z, yaw: 0, pitch, id: 0 }); }
      // arrivée : vers -x, touche à a.x+560, roule ~950 m en freinant
      const q = (t + 100) % 200;
      if (q < 70) {
        let x, y = 0, pitch = 0;
        if (q < 40) { x = a.x + 3400 - 70 * q; const rem = x - (a.x + 560); y = Math.max(0, rem * 0.075); pitch = rem > 0 ? -0.075 : 0; }
        else { const s = q - 40; x = a.x + 560 - (70 * s - 1.27 * s * s); }
        out.push({ x, y: y0 + y, z, yaw: Math.PI, pitch, id: 1 });
      }
      return out;
    }
    function updAir(S, T) {
      const a = S.R.airport; if (!a) return;
      const near = Math.hypot(P.pos.x - a.x, P.pos.z - a.z) < 2600;
      if (!S.planes) {
        S.planes = { air: [], park: [] };
        for (let k = 0; k < 2; k++) { const m = buildPlane(LIVS[(a.city.id + k) % 3]); S.grp.add(m); S.planes.air.push(m); }
        const spots = [[-70, 0.5], [-30, 0.5], [30, 0.5], [90, 0.5]];
        for (let k = 0; k < spots.length; k++) { const m = buildPlane(LIVS[(k + a.city.id) % 3]); m.position.set(a.x + spots[k][0], a.y + 0.57, a.twz + 62); m.rotation.y = -Math.PI / 2 + (k % 2 ? 0.12 : -0.12) * 0; S.grp.add(m); S.planes.park.push(m); }
        const hangar = buildPlane(LIVS[(a.city.id + 2) % 3]); hangar.position.set(a.x - 130, a.y + 0.57, a.twz + 40); hangar.rotation.y = -Math.PI / 2; S.grp.add(hangar); S.planes.park.push(hangar);
      }
      for (const m of S.planes.park) m.visible = near;
      const st = near ? planeState(a, T) : [];
      for (let k = 0; k < 2; k++) {
        const m = S.planes.air[k], s = st.find((e) => e.id === k);
        if (!s) { m.visible = false; continue; } m.visible = true; m.position.set(s.x, s.y, s.z); m.rotation.set(0, s.yaw, 0, 'YXZ'); m.rotateZ(s.yaw === 0 ? s.pitch : -s.pitch);
      }
    }

    /* ---- bateaux ---- */
    function updBoats(S, T) {
      const R = S.R; if (!R.ports.length) return;
      if (!S.boats) {
        S.boats = [];
        for (const p of R.ports) {
          const set = { p, ferry: buildFerry(), cargo: buildCargo(), small: [buildBoat(0xf4f4f2), buildBoat(0x3a3a3c), buildBoat(0xe8e6e0)], ship: buildFerry() };
          for (const m of [set.ferry, set.cargo, set.ship, ...set.small]) S.grp.add(m);
          set.ferry.scale.set(1, 1, 1); S.boats.push(set);
        }
      }
      const sea = R.SEA_Y !== undefined ? R.SEA_Y : -1.45;
      for (const set of S.boats) {
        const p = set.p, near = Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 1400;
        for (const m of [set.ferry, set.cargo, set.ship, ...set.small]) m.visible = near;
        if (!near) continue;
        const bob = (k, a) => Math.sin(T * 0.8 + k) * a;
        set.ferry.position.set(p.x - 38, sea + 0.9 + bob(1, 0.05), p.z + 6.5); set.ferry.rotation.set(bob(2, 0.006), 0, bob(3, 0.01));
        set.cargo.position.set(p.x + 80, sea + 2.2 + bob(4, 0.05), p.z + 9.5); set.cargo.rotation.set(bob(5, 0.004), 0, bob(6, 0.008));
        set.small.forEach((m, i) => { m.position.set(p.x - 100 + i * 18 + (i === 2 ? 40 : 0), sea + 0.4 + bob(i * 2, 0.07), p.z + 14 + (i % 2) * 7); m.rotation.set(bob(i, 0.02), 0.15 * i, bob(i + 2, 0.04)); });
        // ferry en navigation : boucle elliptique au large
        const cx = p.x, cz = p.z + 360, rx = 420, rz = 110, w = 0.012, a = T * w + p.x * 0.001;
        const x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz, dx = -Math.sin(a) * rx, dz = Math.cos(a) * rz;
        const wet = R.water ? R.water(x, z) && R.water(cx, cz) : true;
        set.ship.visible = !!wet; set.ship.position.set(x, sea + 0.9 + bob(7, 0.06), z); set.ship.rotation.set(bob(8, 0.008), -Math.atan2(dz, dx), bob(9, 0.012));
      }
    }

    /* ---- foule et voitures ---- */
    const walkers = [], drivers = []; let popR = null;
    function bandLines(c, x, z) { // lignes de rue proches
      const PITCH = 56, i0 = Math.round((x - c.x) / PITCH), j0 = Math.round((z - c.z) / PITCH); return { i0, j0, PITCH };
    }
    const hwOf = (n) => (n % 4 === 0 ? 10 : 7);
    /* villes au plan réel (villes-osm.js) : voitures et passants suivent les vraies rues, pas la grille de 56 m */
    const cle = (q) => Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2);
    const okRue = (S, r, k, drive) => { if (drive ? r.cls > 4 || r.w < 5 : r.cls < 1 || r.cls > 6) return false; const a = r.p[k], b = r.p[k + 1]; return !S.inRail((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2); };
    function noeuds(S, drive) { const n = drive ? 'ndV' : S.flane ? 'ndF' : 'ndP'; if (S[n]) return S[n]; const M = (S[n] = new Map());
      for (const r of S.roads) for (let k = 0; k + 1 < r.p.length; k++) if (okRue(S, r, k, drive)) for (const e of [0, 1]) { const q = cle(r.p[k + e]); let L = M.get(q); if (!L) M.set(q, (L = [])); L.push({ r, k, d: e ? -1 : 1 }); }
      if (!drive && S.flane) for (const B of S.flane.values()) for (const r of B) for (const e of [0, 1]) { const q = cle(r.p[e]); let L = M.get(q); if (!L) M.set(q, (L = [])); L.push({ r, k: 0, d: e ? -1 : 1 }); }   // places et parvis
      return M; }
    const prox = [null, null];   // tronçons proches du joueur, refaits quand il a bougé de 25 m
    function proches(S, drive) { const i = drive ? 1 : 0, o = prox[i]; if (o && o.S === S && Math.hypot(o.x - P.pos.x, o.z - P.pos.z) < 25) return o.L;
      const L = [], R0 = drive ? 140 : 75, CH = 400, gx = Math.floor(P.pos.x / CH), gz = Math.floor(P.pos.z / CH);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const B = S.bucket.get((gx + a) + ',' + (gz + b)); if (B) for (const it of B.rd) { const p = it.r.p[it.k], q = it.r.p[it.k + 1]; if (Math.hypot((p[0] + q[0]) / 2 - P.pos.x, (p[1] + q[1]) / 2 - P.pos.z) < R0 && okRue(S, it.r, it.k, drive)) L.push({ r: it.r, k: it.k, l: Math.hypot(q[0] - p[0], q[1] - p[1]) }); } }
      if (!drive && S.flane) { const fx = Math.floor(P.pos.x / 64), fz = Math.floor(P.pos.z / 64); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const r of S.flane.get((fx + a) + ',' + (fz + b)) || []) if (Math.hypot(r.p[0][0] - P.pos.x, r.p[0][1] - P.pos.z) < 60) L.push({ r, k: 0, l: 8 }); }
      let np = 0; if (!drive && S.vie) for (const q of L) if (q.r.fl && Math.hypot(q.r.p[0][0] - P.pos.x, q.r.p[0][1] - P.pos.z) < 26) np++;   // joueur sur une place : les passants la traversent
      let t = 0; for (const q of L) q.c = (t += q.l * (drive || !S.vie ? 1 : q.r.fl ? (np > 12 ? 0.9 : 0.22) : q.r.cls === 5 ? 2.5 : q.r.cls === 4 ? 0.4 : q.r.cls === 6 || !q.r.cls ? 0.9 : 1.6));   // les passants préfèrent les vraies rues aux ruelles de service
      prox[i] = { S, x: P.pos.x, z: P.pos.z, L }; return L; }
    function suivre(S, w, drive, net, dt) {   // place l'usager sur son tronçon : net = pose directe, sinon virage adouci
      const p = w.r.p, a = p[w.k + (w.d > 0 ? 0 : 1)], b = p[w.k + (w.d > 0 ? 1 : 0)], l = (w.l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.01), fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l;
      const e = drive ? w.r.voie || Math.max(1.3, w.r.w * 0.24) : w.r.cls <= 4 ? w.cote * (w.r.w / 2 + (LY.VillesVie ? LY.VillesVie.pied(w) : 1.2)) : w.cote * w.r.w * (w.r.w <= 8 ? 0.16 : 0.3);
      const x = a[0] + fx * w.u - fz * e, z = a[1] + fz * w.u + fx * e, cap = Math.atan2(fx, fz);
      if (net) { w.x = x; w.z = z; w.yaw = cap; } else { const g = Math.min(1, dt * (drive ? 4.5 : 3)); w.x += (x - w.x) * g; w.z += (z - w.z) * g; let q = cap - w.yaw; q -= Math.round(q / (2 * Math.PI)) * 2 * Math.PI; w.yaw += q * g; }
      w.fx = Math.sin(w.yaw); w.fz = Math.cos(w.yaw); w.y = S.rh(w.x, w.z) + (!drive && w.r.cls > 0 ? 0.18 : 0.24);
    }
    function avancer(S, w, drive, d) {
      w.u += d; let g = 0;
      if (drive && w.l > 12 && w.u > w.l - 6 && (noeuds(S, drive).get(cle(w.r.p[w.k + (w.d > 0 ? 1 : 0)])) || []).length < 2) { w.d = -w.d; w.u = w.l - w.u; return; }   // rue sans suite : demi-tour avant les bornes
      while (w.u > w.l && g++ < 6) { w.u -= w.l; const b = w.r.p[w.k + (w.d > 0 ? 1 : 0)], a = w.r.p[w.k + (w.d > 0 ? 0 : 1)], fx = (b[0] - a[0]) / w.l, fz = (b[1] - a[1]) / w.l; let best = null, bs = -9;
        for (const o of noeuds(S, drive).get(cle(b)) || []) { if (o.r === w.r && o.k === w.k) continue; const q = o.r.p[o.k + (o.d > 0 ? 1 : 0)], v = Math.hypot(q[0] - b[0], q[1] - b[1]) || 1, cs = ((q[0] - b[0]) * fx + (q[1] - b[1]) * fz) / v; if (cs < -0.75) continue; const sc = cs + Math.random() * 0.9; if (sc > bs) { bs = sc; best = o; } }
        if (best) { w.r = best.r; w.k = best.k; w.d = best.d; } else { w.d = -w.d; w.u = 0; }   // bout de rue : demi-tour
        const p = w.r.p[w.k], q = w.r.p[w.k + 1]; w.l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 0.01; }
    }
    function naitre(S, w, drive, loin) {
      const L = proches(S, drive); w.vide = !L.length; if (w.vide) return w; const tot = L[L.length - 1].c;
      for (let e = 0; e < 8; e++) { const t = Math.random() * tot, s = L.find((q) => q.c >= t) || L[0]; w.r = s.r; w.k = s.k; w.d = Math.random() < 0.5 ? 1 : -1; w.cote = Math.random() < 0.5 ? 1 : -1; w.u = Math.random() * s.l; suivre(S, w, drive, true, 0);
        const dj = Math.hypot(w.x - P.pos.x, w.z - P.pos.z), pr = LY.gfx.touch || LY.gfx.lod < 2 ? 0.7 : 1; if (dj < (loin ? (drive ? 60 : 30 * pr) : 6) || !drive && e < 6 && dj > (loin ? 65 : 50) * pr) continue; if (drive && drivers.some((q) => q !== w && !q.gone && q.r && Math.hypot(q.x - w.x, q.z - w.z) < 9)) continue; return w; }
      w.vide = true; return w;
    }
    function spawn(R, c, w, drive, loin) {
      if (c.osm) { w.sp = drive ? 6 + Math.random() * 3 : 1 + Math.random() * 0.6; w.ph = Math.random() * 6.28; w.col = (Math.random() * 1e6) | 0; w.sk = (Math.random() * 5) | 0; w.v = null; return naitre(c.osm, w, drive, loin); }
      const b = bandLines(c, P.pos.x, P.pos.z), vert = Math.random() < 0.5, k = (Math.random() * 3 | 0) - 1;
      const ax = vert ? 'x' : 'z', idx = (vert ? b.i0 : b.j0) + k, hw = hwOf(idx), cen = (vert ? c.x : c.z) + idx * b.PITCH;
      if (vert && c.station && c.rail && Math.abs(cen - c.station.x) < 32 + hw && Math.abs(c.rail.zc - P.pos.z) < 300 && (w.essai = (w.essai | 0) + 1) < 12) return spawn(R, c, w, drive, loin);   // la gare barre ces rues-là
      w.essai = 0; const side = Math.random() < 0.5 ? 1 : -1;
      w.ax = ax; w.lane = cen + side * (drive ? hw * 0.4 : hw + 0.55); w.dir = drive ? (vert ? -side : side) : (Math.random() < 0.5 ? 1 : -1);
      w.s = (vert ? P.pos.z : P.pos.x) + (Math.random() * 2 - 1) * (drive ? 120 : 70); w.sp = drive ? 6 + (idx & 3) * 1.1 : 1.0 + Math.random() * 0.6;
      w.c = c; w.ph = Math.random() * 6.28; w.col = (Math.random() * 1e6) | 0; w.stop = 0; w.sk = (Math.random() * 5) | 0;
      return w;
    }
    let foule = null;   // foule.js : passants par milliers dans les villes au plan réel
    function popUpdate(R, c, dt, T) {
      ensurePools(); if (!foule && LY.Foule) foule = LY.Foule.creer({ scene, P });
      const fo = foule && (c.osm && c.osm.vie ? foule.maj(LY.Foule.sourceOsm(c), dt, T) : foule.off());
      const tl = LY.gfx.touch || LY.gfx.lod < 2, nPed = Math.max(1, Math.round(LY.rythme('foule', LY.heure) * Math.min(pool.nPed, c.osm ? (tl ? 25 : 60) : Math.max(8, Math.round((LY.gfx.peds || 14) * 3))))), rt = LY.rythme('trafic', LY.heure), nCar = Math.max(1, Math.round(rt * Math.min(pool.nCar, c.osm ? (tl ? 10 : 25) : Math.max(4, Math.round((LY.gfx.cars || 10) * 1.6)))));   // villes au plan réel : 25 passants et 10 voitures autour du joueur sur téléphone, 60 et 25 sur ordinateur
      if (popR !== c) { walkers.length = 0; drivers.length = 0; popR = c; }
      if (fo) walkers.length = 0; else while (walkers.length < nPed) walkers.push(spawn(R, c, {}, false));
      while (drivers.length < nCar) drivers.push(spawn(R, c, {}, true));
      const partir = (L, max, d) => { for (let i = L.length - 1; i >= 0 && L.length > max; i--) { const w = L[i], x = c.osm ? w.x : w.ax === 'x' ? w.lane : w.s, z = c.osm ? w.z : w.ax === 'x' ? w.s : w.lane; if (w.vide || w.gone || !(Math.hypot(x - P.pos.x, z - P.pos.z) < d)) L.splice(i, 1); } };   // le soir, on rentre chez soi : personne ne disparaît sous les yeux
      partir(walkers, nPed, 45); partir(drivers, nCar, 110);
      const vj = o.getDrive && o.getDrive(), arret = vj ? 5 : 3.2;   // les voitures freinent devant le joueur, à pied ou au volant, et l'une derrière l'autre
      const allure = (w) => { let lib = 99; const px = w.ax === 'x' ? P.pos.x : P.pos.z, ps = w.ax === 'x' ? P.pos.z : P.pos.x, dj = (ps - w.s) * w.dir;
        if (dj > 0 && Math.abs(px - w.lane) < 1.9 && Math.abs(P.pos.y - c.base) < 3) lib = dj - arret;
        for (const q of drivers) if (q !== w && !q.gone && q.ax === w.ax && q.dir === w.dir && Math.abs(q.lane - w.lane) < 1.5) { const d = (q.s - w.s) * w.dir; if (d > 0) lib = Math.min(lib, d - 6.5); }
        return freiner(w, lib); };
      const freiner = (w, lib) => { const but = w.sp * Math.max(0, Math.min(1, lib / 9)); w.v = w.v == null ? w.sp : w.v + Math.max(-14 * dt, Math.min(4 * dt, but - w.v)); return w.v; };
      const allureRue = (w) => { let lib = 99; const voir = (x, z, lat, marge) => { const dx = x - w.x, dz = z - w.z, av = dx * w.fx + dz * w.fz; if (av > 0 && av < 40 && Math.abs(dx * w.fz - dz * w.fx) < lat) lib = Math.min(lib, av - marge); };
        if (Math.abs(P.pos.y - w.y) < 3) voir(P.pos.x, P.pos.z, 1.9, arret); for (const q of drivers) if (q !== w && !q.gone && !q.vide && q.fx * w.fx + q.fz * w.fz > 0.3) voir(q.x, q.z, 1.5, 6.5); return freiner(w, lib); };
      const S = c.osm;
      const upd = (w, drive) => {
        if (S) { if (w.vide) { naitre(S, w, drive, true); if (w.vide) return; } avancer(S, w, drive, (drive ? allureRue(w) : w.sp) * dt); suivre(S, w, drive, false, dt); if (Math.hypot(w.x - P.pos.x, w.z - P.pos.z) > (drive ? 170 : tl ? 54 : 80)) spawn(R, c, w, drive, true); return; }
        w.s += w.dir * (drive ? allure(w) : w.sp) * dt; const x = w.ax === 'x' ? w.lane : w.s, z = w.ax === 'x' ? w.s : w.lane;
        const dd = Math.hypot(x - P.pos.x, z - P.pos.z);
        if (dd > (drive ? 170 : 95) || !R.cityAt(x, z, 0.9)) spawn(R, c, w, drive, true);
      };
      let n = 0;
      if (!fo && !pool.foule && LY.Glb && LY.Glb.ready && LY.Glb.foule) { pool.foule = LY.Glb.foule(pool.nPed, { shadow: false }); if (pool.foule) G.add(pool.foule.group); }
      if (pool.foule) { // passants GLB arrondis, 8 morphologies (peau, coiffure, carrure) tirées par passant
        const F = pool.foule; F.begin();
        for (const w of walkers) {
          upd(w, false); if (S && w.vide) continue; const vx = w.ax === 'x', x = S ? w.x : vx ? w.lane : w.s, z = S ? w.z : vx ? w.s : w.lane, fx = S ? w.fx : vx ? 0 : w.dir, fz = S ? w.fz : vx ? w.dir : 0;
          const ph = T * 4.3 * w.sp + w.ph, sw = Math.sin(ph) * 0.5, y = S ? w.y : c.base + 0.12;
          F.add(w.col * 3 + w.sk, x, y, z, Math.atan2(-fz, fx), 0.92 + (w.sk % 3) * 0.05, CLOTH[w.col % CLOTH.length], PANTS[(w.col + w.sk) % PANTS.length], sw, -sw * 0.8, sw * 0.8, ph);
        }
        F.end(); pool.peds.count = pool.heads.count = 0;
      } else
      for (const w of walkers) {
        upd(w, false); if (S && w.vide) continue; const x = S ? w.x : w.ax === 'x' ? w.lane : w.s, z = S ? w.z : w.ax === 'x' ? w.s : w.lane, yaw = S ? w.yaw : w.ax === 'x' ? (w.dir > 0 ? 0 : Math.PI) : (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        const bob = Math.abs(Math.sin(T * 7 * w.sp + w.ph)) * 0.04;
        D.position.set(x, (S ? w.y : c.base + 0.12) + bob, z); D.rotation.set(0, yaw, Math.sin(T * 3.5 * w.sp + w.ph) * 0.03); D.scale.setScalar(0.94 + (w.sk % 3) * 0.04); D.updateMatrix();
        pool.peds.setMatrixAt(n, D.matrix); pool.heads.setMatrixAt(n, D.matrix); pool.peds.setColorAt(n, col.setHex(CLOTH[w.col % CLOTH.length])); pool.heads.setColorAt(n, col.setHex(SKIN[w.sk])); n++;
      }
      if (!pool.foule) pool.peds.count = pool.heads.count = n; pool.peds.instanceMatrix.needsUpdate = pool.heads.instanceMatrix.needsUpdate = true; pool.peds.instanceColor.needsUpdate = pool.heads.instanceColor.needsUpdate = true;
      n = 0; const VL = (LY.vehLive = []); // voitures de la région : montables (rue.js)
      const GL = LY.Glb && LY.Glb.ready && LY.Glb.car && LY.Glb.dynamic ? LY.Glb : null, cl0 = LY.gfx.carLod || [16, 45], ck = LY.gfx.touch ? Math.sqrt(LY.gfx.budgetK || 1) : 1, hal = GL && halosVoiture(); let nh = 0;
      for (const d of jeux.values()) if (d) d.n = 0;
      for (const w of drivers) {
        if (w.gone) { if (T < w.gone) continue; w.gone = 0; spawn(R, c, w, true, true); }   // voiture prise par le joueur : une autre arrive plus tard
        upd(w, true); if (S && w.vide) continue; const x = S ? w.x : w.ax === 'x' ? w.lane : w.s, z = S ? w.z : w.ax === 'x' ? w.s : w.lane, y = S ? w.y : c.base + 0.1, yaw = S ? w.yaw : w.ax === 'x' ? (w.dir > 0 ? 0 : Math.PI) : (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        const pente = S ? Math.atan2(S.rh(x + w.fx * 1.8, z + w.fz * 1.8) - S.rh(x - w.fx * 1.8, z - w.fz * 1.8), 3.6) : 0, teinte = CARC[w.col % CARC.length], mod = GL ? GL.pickCar((w.col % 9973) / 9973) : 0;   // les voitures ont l'avant en +X
        VL.push({ x, z, y, rot: yaw, id: GL ? GL.CARS[mod] : 'berline', col: teinte, v: w.v, take: () => { w.gone = T + 25; } });
        const dj = Math.hypot(x - P.pos.x, z - P.pos.z), jv = GL && jeuVoiture(mod, dj < cl0[0] * ck ? 0 : dj < cl0[1] * ck ? 1 : 2);
        if (jv) {
          if (jv.n < pool.nCar) jv.set(jv.n++, x, y, z, yaw - Math.PI / 2, 1, teinte, pente);
          if (hal && dj < (LY.gfx.touch ? 140 : 260) && nh < pool.nCar) { HQ.setFromAxisAngle(HU, yaw - Math.PI / 2); HM.compose(HV.set(x, y, z), HQ, HS); for (const h of hal) h.setMatrixAt(nh, HM); nh++; }
          continue;
        }
        D.position.set(x, y, z); D.rotation.set(0, yaw - Math.PI / 2, pente); D.scale.setScalar(1); D.updateMatrix();
        pool.cars.setMatrixAt(n, D.matrix); pool.cars.setColorAt(n, col.setHex(teinte)); n++;
      }
      for (const d of jeux.values()) if (d) { d.count(d.n); d.flush(); }
      if (hal) for (const h of hal) { if (h.material.userData.feu) h.material.opacity = LY.uNuit.value; h.count = nh; h.visible = nh > 0 && h.material.opacity > 0.01; h.instanceMatrix.needsUpdate = true; }
      pool.cars.count = n; pool.cars.instanceMatrix.needsUpdate = true; pool.cars.instanceColor.needsUpdate = true;
    }
    let vieC = null;   // ville au plan réel animée par villes-vie.js
    function popOff() { LY.vehLive = []; if (foule) foule.off(); if (pool.peds) pool.peds.count = pool.heads.count = pool.cars.count = 0; if (pool.foule) { pool.foule.begin(); pool.foule.end(); } for (const d of jeux.values()) if (d) d.count(0); if (halos) for (const h of halos) h.count = 0; popR = null; }

    /* ---- mise à jour par image ---- */
    function update(dt, T) {
      const reg = LY.planet && LY.planet.region ? LY.planet.region() : null;
      for (const S of states.values()) S.grp.visible = S.R === reg && !!reg.active;
      IT.train.on = IT.air.on = IT.port.on = false;
      if (!reg || !reg.active || !reg.cities || !P.pos) { popOff(); return; }
      if (reg !== curR) { curR = reg; popOff(); }
      const S = stateFor(reg); if (!reg.cities.length) return;
      const px = P.pos.x, pz = P.pos.z;
      updTrains(S, T); updAir(S, T); updBoats(S, T);
      // interactions
      stCity = null; for (const c of reg.cities) if (c.station && Math.hypot(px - c.station.x, pz - (c.rail.T + 20)) < 40) { stCity = c; break; }
      if (stCity) { const L = stations(reg), n = nextOf(L, stCity); IT.train.on = n !== stCity; IT.train.x = stCity.station.x; IT.train.z = stCity.rail.T + 20; IT.train.y = stCity.base + 0.12; IT.train.r = 14; IT.train.label = TX('Prendre le train → ' + n.name, 'Take the train → ' + n.name); }
      const a = reg.airport; if (a && Math.hypot(px - a.door.x, pz - a.door.z) < 22) { IT.air.on = true; IT.air.x = a.door.x; IT.air.z = a.door.z - 4; IT.air.y = a.y + 0.12; IT.air.r = 16; IT.air.label = TX('Prendre un vol — aéroport de ' + a.name, 'Take a flight — ' + a.name + ' airport'); }
      portSite = null; for (const p of reg.ports) if (Math.hypot(px - p.door.x, pz - p.door.z) < 30) { portSite = p; break; }
      if (portSite) { IT.port.on = true; IT.port.x = portSite.door.x; IT.port.z = portSite.door.z; IT.port.y = 0.9; IT.port.r = 18; IT.port.label = TX('Embarquer sur le ferry — port de ' + portSite.name, 'Board the ferry — ' + portSite.name + ' harbour'); }
      // foule/voitures dans la ville la plus proche
      const c = reg.cityAt(px, pz, 1.0);
      if (c && Math.abs(P.pos.y - (c.osm ? c.osm.rh(px, pz) : c.base)) < 6) popUpdate(reg, c, Math.min(dt, 0.1), T); else popOff();
      const cv = LY.VillesVie && c && c.osm ? c : null; if (vieC && cv !== vieC) LY.VillesVie.vider(); vieC = cv; if (cv) LY.VillesVie.update(cv, P, dt, T, scene);
    }
    return { update, group: G };
  };
})();
