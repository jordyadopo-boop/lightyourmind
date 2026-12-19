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
    const CARC = [0xb4532a, 0xe0c8a0, 0xd29a3c, 0x7a3a22, 0xf0e2c8, 0x8a8a5a, 0xa04030];
    const PALS = [{ body: 0xf2f2f0, stripe: 0xc8602a, roof: 0x8a8a8c, door: 0x2a2a2c }, { body: 0xe8e6e2, stripe: 0x8a1a1c, roof: 0x7a7a7c, door: 0x2a2a2c }, { body: 0x3a3a3c, stripe: 0xd8a050, roof: 0x2a2a2c, door: 0x16181a }];   // rames 2026 : livrées claires/graphite
    const LIVS = [{ band: 0xc8602a, tail: 0xc8602a }, { band: 0x7a8a4a, tail: 0x7a8a4a }, { band: 0xd29a3c, tail: 0x8a3a22 }];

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
    function spawn(R, c, w, drive) {
      const b = bandLines(c, P.pos.x, P.pos.z), vert = Math.random() < 0.5, k = (Math.random() * 3 | 0) - 1;
      const ax = vert ? 'x' : 'z', idx = (vert ? b.i0 : b.j0) + k, hw = hwOf(idx), cen = (vert ? c.x : c.z) + idx * b.PITCH;
      const side = Math.random() < 0.5 ? 1 : -1;
      w.ax = ax; w.lane = cen + side * (drive ? hw * 0.4 : hw + 0.55); w.dir = drive ? side : (Math.random() < 0.5 ? 1 : -1);
      w.s = (vert ? P.pos.z : P.pos.x) + (Math.random() * 2 - 1) * (drive ? 120 : 70); w.sp = drive ? 6 + (idx & 3) * 1.1 : 1.0 + Math.random() * 0.6;
      w.c = c; w.ph = Math.random() * 6.28; w.col = (Math.random() * 1e6) | 0; w.stop = 0; w.sk = (Math.random() * 5) | 0;
      return w;
    }
    function popUpdate(R, c, dt, T) {
      ensurePools();
      const nPed = Math.min(pool.nPed, Math.max(8, Math.round((LY.gfx.peds || 14) * 3))), nCar = Math.min(pool.nCar, Math.max(4, Math.round((LY.gfx.cars || 10) * 1.6)));
      if (popR !== c) { walkers.length = 0; drivers.length = 0; popR = c; }
      while (walkers.length < nPed) walkers.push(spawn(R, c, {}, false));
      while (drivers.length < nCar) drivers.push(spawn(R, c, {}, true));
      while (walkers.length > nPed) walkers.pop(); while (drivers.length > nCar) drivers.pop();
      const upd = (w, drive) => {
        w.s += w.dir * w.sp * dt; const x = w.ax === 'x' ? w.lane : w.s, z = w.ax === 'x' ? w.s : w.lane;
        const dd = Math.hypot(x - P.pos.x, z - P.pos.z);
        if (dd > (drive ? 170 : 95) || !R.cityAt(x, z, 0.9)) spawn(R, c, w, drive);
      };
      let n = 0;
      if (!pool.foule && LY.Glb && LY.Glb.ready && LY.Glb.foule) { pool.foule = LY.Glb.foule(pool.nPed, { shadow: false }); if (pool.foule) G.add(pool.foule.group); }
      if (pool.foule) { // passants GLB arrondis, 8 morphologies (peau, coiffure, carrure) tirées par passant
        const F = pool.foule; F.begin();
        for (const w of walkers) {
          upd(w, false); const x = w.ax === 'x' ? w.lane : w.s, z = w.ax === 'x' ? w.s : w.lane, fx = w.ax === 'x' ? 0 : w.dir, fz = w.ax === 'x' ? w.dir : 0;
          const ph = T * 4.3 * w.sp + w.ph, sw = Math.sin(ph) * 0.5, y = c.base + 0.12;
          F.add(w.col * 3 + w.sk, x, y, z, Math.atan2(-fz, fx), 0.92 + (w.sk % 3) * 0.05, CLOTH[w.col % CLOTH.length], PANTS[(w.col + w.sk) % PANTS.length], sw, -sw * 0.8, sw * 0.8, ph);
        }
        F.end(); pool.peds.count = pool.heads.count = 0;
      } else
      for (const w of walkers) {
        upd(w, false); const x = w.ax === 'x' ? w.lane : w.s, z = w.ax === 'x' ? w.s : w.lane, yaw = w.ax === 'x' ? (w.dir > 0 ? 0 : Math.PI) : (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        const bob = Math.abs(Math.sin(T * 7 * w.sp + w.ph)) * 0.04;
        D.position.set(x, c.base + 0.12 + bob, z); D.rotation.set(0, yaw, Math.sin(T * 3.5 * w.sp + w.ph) * 0.03); D.scale.setScalar(0.94 + (w.sk % 3) * 0.04); D.updateMatrix();
        pool.peds.setMatrixAt(n, D.matrix); pool.heads.setMatrixAt(n, D.matrix); pool.peds.setColorAt(n, col.setHex(CLOTH[w.col % CLOTH.length])); pool.heads.setColorAt(n, col.setHex(SKIN[w.sk])); n++;
      }
      if (!pool.foule) pool.peds.count = pool.heads.count = n; pool.peds.instanceMatrix.needsUpdate = pool.heads.instanceMatrix.needsUpdate = true; pool.peds.instanceColor.needsUpdate = pool.heads.instanceColor.needsUpdate = true;
      n = 0; const VL = (LY.vehLive = []); // voitures de la région : montables (rue.js)
      for (const w of drivers) {
        if (w.gone) continue;
        upd(w, true); const x = w.ax === 'x' ? w.lane : w.s, z = w.ax === 'x' ? w.s : w.lane, yaw = w.ax === 'x' ? (w.dir > 0 ? 0 : Math.PI) : (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        D.position.set(x, c.base + 0.1, z); D.rotation.set(0, yaw - (w.ax === 'x' ? 0 : 0), 0); D.scale.setScalar(1); D.updateMatrix();
        VL.push({ x, z, y: c.base + 0.1, rot: yaw, id: 'citadine', take: () => { w.gone = true; } });
        pool.cars.setMatrixAt(n, D.matrix); pool.cars.setColorAt(n, col.setHex(CARC[w.col % CARC.length])); n++;
      }
      pool.cars.count = n; pool.cars.instanceMatrix.needsUpdate = true; pool.cars.instanceColor.needsUpdate = true;
    }
    function popOff() { LY.vehLive = []; if (pool.peds) pool.peds.count = pool.heads.count = pool.cars.count = 0; if (pool.foule) { pool.foule.begin(); pool.foule.end(); } popR = null; }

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
      if (c && Math.abs(P.pos.y - c.base) < 6) popUpdate(reg, c, Math.min(dt, 0.1), T); else popOff();
    }
    return { update, group: G };
  };
})();
