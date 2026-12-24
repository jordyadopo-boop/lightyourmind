/* LY10 — étape 13 bis : population vivante, diversité, séduction, couples, scènes suggérées (fondu au noir),
   collisions solides et postures réalistes (assis, accoudé, accroupi, allongé, véhicules et montures). */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const V3 = THREE.Vector3;

  LY.makeAmours = function (ctx) {
    const { scene, W, P, hero, camera, renderer } = ctx;
    const POS = LY.Postures;
    // aléa déterministe (graine fixe) : la place et les habitants sont identiques à chaque partie
    let seed = 13013;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const pick = (a) => a[Math.floor(rnd() * a.length) % a.length];
    const SKINS = LY.SKINS12 || [0x3b2219, 0x6a4028, 0xa06a44, 0xd9a07a, 0xf0c8a0, 0xf6dcc0];
    const BODIES = LY.BODIES || { moyen: [1, 1, 1] };
    const BODY_K = Object.keys(BODIES);
    const TOPS = [0xc94f2c, 0xe8a25a, 0xf4e2c8, 0x7a2a4a, 0xc8782a, 0xb8473a, 0xffc86b, 0x8a3a1a, 0x4a5a22, 0xd9b48a, 0xe07a5a];
    const PANTS = [0x3a2a24, 0x2a201c, 0x5a2a3a, 0x4a3a2a, 0x1e1612, 0x6a4a3a, 0x7a5a3a];
    const HAIRS = [0x1a0e0a, 0x2a1a12, 0x5a2a12, 0x8a3a1a, 0xe8c9a0, 0x3a1a0a, 0xb06a3a];
    const UNDER = [0xf4e2c8, 0x2a1a14, 0xc94f2c, 0x7a2a4a, 0xe8b8a0];

    /* ---------- Sol (rayon vers le bas sur les maillages du décor) ---------- */
    const ray = new THREE.Raycaster(), DOWN = new V3(0, -1, 0);
    let ground = null;
    function gy(x, z) {
      if (!ground) { ground = []; scene.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.geometry) ground.push(o); }); }
      ray.set(new V3(x, 6, z), DOWN); ray.far = 9;
      const h = ray.intersectObjects(ground, false).find((i) => i.point.y < 2.5);
      return h ? h.point.y : 0.03;
    }

    /* ---------- Registre des habitants : chacun a sa propre vie ---------- */
    const PRENOMS_F = ['Maëlle', 'Awa', 'Sofia', 'Inès', 'Fatou', 'Léa', 'Nadia', 'Chloé', 'Aminata', 'Jade', 'Mariam', 'Zoé', 'Yasmine', 'Clara', 'Aïcha', 'Lina'];
    const PRENOMS_H = ['Yanis', 'Lucas', 'Karim', 'Moussa', 'Hugo', 'Ibrahim', 'Théo', 'Kofi', 'Nathan', 'Malik', 'Jules', 'Sékou', 'Adam', 'Omar', 'Louis', 'Bakary'];
    const METIERS = ['boulangère', 'pêcheur', 'infirmière', 'mécanicien', 'serveuse', 'chauffeur de bus', 'enseignante', 'docker', 'fleuriste', 'cuisinier', 'architecte', 'jardinier', 'vendeuse', 'musicien'];
    const LOGEMENTS = ['studio du port', 'maison des quais', 'appartement de la corniche', 'villa des collines', 'chambre de la place', 'péniche du canal'];
    const habitants = [];
    for (let i = 0; i < 128; i++) {
      const female = i % 2 === 0;
      habitants.push({
        id: i, nom: female ? PRENOMS_F[(i >> 1) % 16] : PRENOMS_H[(i >> 1) % 16], female,
        age: 20 + Math.floor(rnd() * 51), body: BODY_K[i % BODY_K.length], skin: SKINS[(i * 7) % SKINS.length],
        logement: pick(LOGEMENTS), travail: pick(METIERS), dec: Math.floor(rnd() * 3) - 1, ped: null
      });
    }
    // emploi du temps : sommeil, trajet, travail, repas, sorties (décalé d'une heure selon l'habitant)
    function activity(h, hr) {
      const t = (((hr - h.dec) % 24) + 24) % 24;
      if (t >= 23 || t < 7) return 'dort';
      if (t < 8) return 'trajet';
      if (t >= 12 && t < 13.5) return 'repas';
      if (t < 17) return 'travail';
      if (t < 18) return 'trajet';
      return 'sortie';
    }
    const ACT_TXT = { dort: 'dort chez soi', trajet: 'en trajet', travail: 'au travail', repas: 'au repas', sortie: 'en sortie' };
    // les passants de la ville portent la vie d'un habitant
    if (ctx.life && ctx.life.peds) ctx.life.peds.forEach((p, i) => { const h = habitants[i % habitants.length]; h.ped = p; p.hab = h; });

    /* ---------- Matériaux ---------- */
    const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
    const GLASS = new THREE.MeshLambertMaterial({ color: 0xffd9a8, transparent: true, opacity: 0.32, depthWrite: false });
    const grp = new THREE.Group(); grp.name = 'amours'; scene.add(grp); (LY.decorLoin = LY.decorLoin || []).push(grp);
    const C = (h) => new THREE.Color(h);
    const mtx = (x, y, z, rx, ry, rz, s) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), s ? new V3(s[0], s[1], s[2]) : new V3(1, 1, 1));
    const cyl = (r0, r1, h, n) => new THREE.CylinderGeometry(r0, r1, h, n || 10);
    function finish(B, local, glass) {
      const m = B.mesh(glass ? GLASS : MAT);
      if (local) m.matrix.copy(local), m.matrixAutoUpdate = false;
      m.castShadow = !glass; m.receiveShadow = true; grp.add(m); return m;
    }
    // tube entre deux points
    function rod(B, a, b, r, col, n) {
      const A = new V3(...a), Bv = new V3(...b), d = Bv.clone().sub(A), L = d.length();
      const g = cyl(r, r, L, n || 6).translate(0, L / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize());
      B.geom(g, new THREE.Matrix4().compose(A, q, new V3(1, 1, 1)), C(col));
    }

    /* ---------- Collisions : chaque accessoire est solide ---------- */
    const cols = [];
    function col(x0, x1, y0, y1, z0, z1, extra) { const b = W.addCollider(Object.assign({ x0, x1, y0, y1, z0, z1, on: true, tag: 'amours' }, extra || {})); cols.push(b); return b; }
    // boîte orientée (lacet) → boîte englobante alignée, réduite pour rester fidèle à la forme
    function colLocal(ox, oz, yaw, lx0, lx1, ly0, ly1, lz0, lz1) {
      const c = Math.cos(yaw), s = Math.sin(yaw), xs = [], zs = [];
      for (const lx of [lx0, lx1]) for (const lz of [lz0, lz1]) { xs.push(ox + lx * c + lz * s); zs.push(oz - lx * s + lz * c); }
      return col(Math.min(...xs), Math.max(...xs), ly0, ly1, Math.min(...zs), Math.max(...zs));
    }
    const toW = (ox, oz, yaw, lx, lz) => [ox + lx * Math.cos(yaw) + lz * Math.sin(yaw), oz - lx * Math.sin(yaw) + lz * Math.cos(yaw)];

    /* ---------- Figurants (corps et peaux variés) ---------- */
    const figs = []; // { c, kind, a, occ (occupant d'un véhicule), seatY, hab }
    let hi = 0;
    function person(o) {
      o = o || {};
      const h = habitants[(hi++ * 5 + 3) % habitants.length];
      const female = o.female !== undefined ? o.female : h.female;
      const c = LY.makeCharacter({ skin: o.skin || h.skin, top: o.top || pick(TOPS), pants: o.pants || pick(PANTS), hair: pick(HAIRS), female, shadow: false, ped: true });
      c.body = o.body || h.body; c.root.scale.fromArray(BODIES[c.body] || [1, 1, 1]);
      c.hab = h; c.under = pick(UNDER);
      if (!o.free) scene.add(c.root);
      return c;
    }
    function seatFig(c, kind, a, info) {
      c.root.position.set(a.x, a.y || 0, a.z);
      POS.freeze(c, kind, a);
      const f = Object.assign({ c, kind, a }, info || {}); figs.push(f); return f;
    }

    const CX = -410, CZ = 2;
    const y0 = gy(CX, CZ);

    /* ===== Café de la place : comptoir, tables, chaises ===== */
    {
      const B = new LY.Builder();
      // comptoir (x -433..-427, z -8..-7.4), plateau débordant
      B.box(-433, y0, -8.0, -427, y0 + 1.0, -7.45, C(0x7a4a2a));
      B.box(-433.1, y0 + 1.0, -8.05, -426.9, y0 + 1.06, -7.38, C(0xe8c08a));
      for (let x = -432.5; x < -427; x += 0.9) B.box(x, y0 + 0.1, -7.46, x + 0.6, y0 + 0.9, -7.43, C(0x8a5a32));
      col(-433.1, -426.9, y0, y0 + 1.06, -8.05, -7.38);
      // enseigne et auvent du café
      B.box(-433.4, y0, -8.6, -433.2, y0 + 2.9, -8.4, C(0x5a3a26)); B.box(-426.8, y0, -8.6, -426.6, y0 + 2.9, -8.4, C(0x5a3a26));
      col(-433.4, -433.2, y0, y0 + 2.9, -8.6, -8.4); col(-426.8, -426.6, y0, y0 + 2.9, -8.6, -8.4);
      for (let i = 0; i < 8; i++) B.box(-433.6 + i * 0.85, y0 + 2.9, -9.0, -432.75 + i * 0.85, y0 + 3.0, -6.6, C(i % 2 ? 0xf2dcb0 : 0xc94f2c));
      // tables rondes à pied central + chaises à dossier
      const tables = [[-436, -2], [-431, -2], [-434, 3]]; // la 1re table laisse passer les couloirs des passants (x ≤ -437.1)
      for (const [tx, tz] of tables) {
        B.geom(cyl(0.45, 0.45, 0.05, 16), mtx(tx, y0 + 0.74, tz), C(0xe8c08a));
        B.geom(cyl(0.05, 0.05, 0.7, 8), mtx(tx, y0 + 0.37, tz), C(0x3a2418));
        B.geom(cyl(0.25, 0.28, 0.04, 12), mtx(tx, y0 + 0.02, tz), C(0x3a2418));
        col(tx - 0.45, tx + 0.45, y0 + 0.71, y0 + 0.77, tz - 0.45, tz + 0.45);
        col(tx - 0.06, tx + 0.06, y0, y0 + 0.71, tz - 0.06, tz + 0.06);
        for (const s of [-1, 1]) { // chaises face à face (axe z)
          const cz = tz + s * 0.85, back = cz + s * 0.22;
          B.box(tx - 0.22, y0 + 0.42, cz - 0.22, tx + 0.22, y0 + 0.46, cz + 0.22, C(0xb06a3a));
          for (const lx of [-0.19, 0.19]) for (const lz of [-0.19, 0.19]) B.box(tx + lx - 0.02, y0, cz + lz - 0.02, tx + lx + 0.02, y0 + 0.42, cz + lz + 0.02, C(0x3a2418));
          B.box(tx - 0.22, y0 + 0.46, back - 0.025, tx + 0.22, y0 + 0.95, back + 0.025, C(0xb06a3a));
          col(tx - 0.22, tx + 0.22, y0, y0 + 0.46, cz - 0.22, cz + 0.22);
          col(tx - 0.22, tx + 0.22, y0 + 0.46, y0 + 0.95, Math.min(back, back) - 0.025, back + 0.025);
        }
      }
      finish(B);
      // clients assis (les deux premières tables), un client accoudé au comptoir
      for (let t = 0; t < 2; t++) for (const s of [-1, 1]) {
        const [tx, tz] = tables[t], cz = tz + s * 0.85;
        seatFig(person(), 'assis', { x: tx, y: y0 + 0.46 + 0.1, z: cz - s * 0.02, yaw: s > 0 ? PI : 0, floor: y0 }, { seatY: y0 + 0.46 });
      }
      const ac = person({ body: 'grand' });
      seatFig(ac, 'accoude', { x: -430, z: -7.12, yaw: PI, floor: y0, H: [new V3(-429.76, y0 + 1.07, -7.56), new V3(-430.24, y0 + 1.07, -7.56)] }, { stand: true });
    }

    /* ===== Jardinier accroupi devant un bac à fleurs ===== */
    {
      const B = new LY.Builder(), x = -446, z = 8;
      B.box(x - 1.2, y0, z + 0.7, x + 1.2, y0 + 0.45, z + 1.3, C(0x8a5a3a));
      B.box(x - 1.12, y0 + 0.45, z + 0.78, x + 1.12, y0 + 0.5, z + 1.22, C(0x4a2a14));
      for (let i = 0; i < 9; i++) { const fx = x - 1 + i * 0.25; B.geom(cyl(0.012, 0.012, 0.3, 4), mtx(fx, y0 + 0.65, z + 1), C(0x5a6a22)); B.geom(new THREE.SphereGeometry(0.07, 6, 4), mtx(fx, y0 + 0.82, z + 1), C(i % 3 ? 0xe86a3a : 0xffc86b)); }
      col(x - 1.2, x + 1.2, y0, y0 + 0.5, z + 0.7, z + 1.3);
      finish(B);
      seatFig(person({ body: 'gros' }), 'accroupi', { x, y: y0 + 0.5, z: z - 0.05, yaw: 0, floor: y0 }, { stand: false });
    }

    /* ===== Transat : quelqu'un allongé au soleil ===== */
    {
      const B = new LY.Builder(), x = -441, z = 15;
      B.box(x - 0.35, y0 + 0.24, z - 0.95, x + 0.35, y0 + 0.3, z + 0.95, C(0xe8a25a));
      for (const lx of [-0.32, 0.32]) for (const lz of [-0.9, 0.9]) B.box(x + lx - 0.03, y0, z + lz - 0.03, x + lx + 0.03, y0 + 0.24, z + lz + 0.03, C(0x5a3a26));
      B.geom(new THREE.BoxGeometry(0.7, 0.06, 0.7), mtx(x, y0 + 0.5, z - 1.12, -0.9, 0, 0), C(0xe8a25a));
      col(x - 0.35, x + 0.35, y0, y0 + 0.3, z - 0.95, z + 0.95);
      finish(B);
      // tête vers -z (dossier relevé), sur le dos
      seatFig(person({ body: 'mince' }), 'allonge', { x, y: y0 + 0.44, z: z + 0.05, yaw: 0, spin: 0 }, { seatY: y0 + 0.3, lie: true });
    }

    /* ===== Bus détaillé : conducteur, passager assis, voyageurs debout tenant la barre ===== */
    const bus = { x0: -397, x1: -387, z0: -13.25, z1: -10.75, floor: y0 + 0.45 };
    {
      const B = new LY.Builder(), b = bus, f = b.floor, top = y0 + 3.1;
      B.box(b.x0, y0 + 0.28, b.z0, b.x1, f, b.z1, C(0x3a2418)); // plancher
      B.box(b.x0, f, b.z0, b.x1, y0 + 1.25, b.z0 + 0.08, C(0xd8662a)); B.box(b.x0, f, b.z1 - 0.08, b.x1, y0 + 1.25, b.z1, C(0xd8662a));
      B.box(b.x0, y0 + 0.28, b.z0 - 0.02, b.x1, y0 + 0.62, b.z0, C(0xffc86b)); B.box(b.x0, y0 + 0.28, b.z1, b.x1, y0 + 0.62, b.z1 + 0.02, C(0xffc86b));
      for (let x = b.x0; x <= b.x1 + 0.01; x += 1.25) { // montants des fenêtres
        B.box(x - 0.06, y0 + 1.25, b.z0, x + 0.06, top - 0.3, b.z0 + 0.08, C(0xd8662a)); B.box(x - 0.06, y0 + 1.25, b.z1 - 0.08, x + 0.06, top - 0.3, b.z1, C(0xd8662a));
      }
      B.box(b.x0 - 0.05, top - 0.3, b.z0 - 0.05, b.x1 + 0.05, top, b.z1 + 0.05, C(0xf2dcb0), { topColor: C(0xe8c9a0) }); // toit
      B.box(b.x0, f, b.z0, b.x0 + 0.08, top - 0.3, b.z1, C(0xd8662a)); // arrière
      B.box(b.x1 - 0.08, f, b.z0, b.x1, y0 + 1.15, b.z1, C(0xd8662a)); // avant (sous le pare-brise)
      B.box(b.x1 - 0.1, y0 + 0.4, b.z0 + 0.2, b.x1 + 0.03, y0 + 0.6, b.z0 + 0.6, C(0xfff0c0)); B.box(b.x1 - 0.1, y0 + 0.4, b.z1 - 0.6, b.x1 + 0.03, y0 + 0.6, b.z1 - 0.2, C(0xfff0c0));
      for (const wx of [b.x0 + 1.8, b.x1 - 1.9]) for (const wz of [b.z0 + 0.12, b.z1 - 0.12]) { // roues
        B.geom(cyl(0.5, 0.5, 0.3, 16), mtx(wx, y0 + 0.5, wz, PI / 2, 0, 0), C(0x1e1612));
        B.geom(cyl(0.28, 0.28, 0.32, 10), mtx(wx, y0 + 0.5, wz, PI / 2, 0, 0), C(0xc8a070));
      }
      // sièges (deux rangées le long des côtés), barre de maintien au plafond
      for (let x = b.x0 + 0.8; x < b.x1 - 2.6; x += 1.1) for (const sz of [b.z0 + 0.5, b.z1 - 0.5]) {
        B.box(x - 0.22, f, sz - 0.24, x + 0.22, f + 0.45, sz + 0.24, C(0x8a3a1a));
        B.box(x - 0.26, f + 0.45, sz - 0.24, x - 0.2, f + 1.05, sz + 0.24, C(0x8a3a1a));
      }
      rod(B, [b.x0 + 0.3, top - 0.45, (b.z0 + b.z1) / 2 + 0.35], [b.x1 - 0.6, top - 0.45, (b.z0 + b.z1) / 2 + 0.35], 0.025, 0xd9b48a);
      // poste de conduite : siège, volant incliné, tableau de bord
      B.box(b.x1 - 1.35, f, b.z0 + 0.45, b.x1 - 0.95, f + 0.45, b.z0 + 0.95, C(0x5a2a1a));
      B.box(b.x1 - 0.55, f, b.z0 + 0.1, b.x1 - 0.1, f + 0.95, b.z1 - 0.1, C(0x3a2418));
      finish(B);
      const G = new LY.Builder();
      G.box(b.x0, y0 + 1.25, b.z0 - 0.01, b.x1, top - 0.3, b.z0 + 0.01, C(0xffd9a8)); G.box(b.x0, y0 + 1.25, b.z1 - 0.01, b.x1, top - 0.3, b.z1 + 0.01, C(0xffd9a8));
      G.box(b.x1 - 0.01, y0 + 1.15, b.z0, b.x1 + 0.01, top - 0.3, b.z1, C(0xffd9a8)); G.box(b.x0 - 0.01, y0 + 1.25, b.z0, b.x0 + 0.01, top - 0.3, b.z1, C(0xffd9a8));
      finish(G, null, true);
      const S = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.4), new THREE.MeshBasicMaterial({ map: signTex('Ligne 10 · Place des Amours'), side: THREE.DoubleSide }));
      S.position.set(b.x1 + 0.02, top - 0.18, (b.z0 + b.z1) / 2); S.rotation.y = PI / 2; grp.add(S);
      // parois solides : on ne traverse pas le bus
      col(b.x0, b.x1, y0, f, b.z0, b.z1);
      col(b.x0, b.x1, f, top, b.z0, b.z0 + 0.08); col(b.x0, b.x1, f, top, b.z1 - 0.08, b.z1);
      col(b.x0, b.x0 + 0.08, f, top, b.z0, b.z1); col(b.x1 - 0.08, b.x1, f, top, b.z0, b.z1);
      col(b.x0, b.x1, top - 0.3, top, b.z0, b.z1);
      // conducteur (face à +x), volant sous ses mains
      const dr = person({ body: 'ronde' });
      const dh = { x: b.x1 - 1.15, y: f + 0.45 + 0.1, z: b.z0 + 0.7 };
      seatFig(dr, 'conducteur', { x: dh.x, y: dh.y, z: dh.z, yaw: PI / 2, floor: f }, { occ: true, seatY: f + 0.45 });
      const W2 = new LY.Builder(), wc = new V3(dh.x + 0.44, dh.y + 0.32, dh.z);
      W2.geom(new THREE.TorusGeometry(0.2, 0.025, 6, 18), mtx(wc.x, wc.y, wc.z, 0, PI / 2, 0).multiply(mtx(0, 0, 0, -0.5, 0, 0)), C(0x1e1612));
      rod(W2, [wc.x, wc.y, wc.z], [wc.x + 0.3, wc.y - 0.45, wc.z], 0.03, 0x1e1612);
      finish(W2);
      // passager assis
      const sx = b.x0 + 0.8 + 1.1 * 2;
      seatFig(person({ body: 'petit' }), 'passager', { x: sx + 0.02, y: f + 0.45 + 0.1, z: b.z1 - 0.5, yaw: PI / 2, floor: f }, { occ: true, seatY: f + 0.45 });
      // voyageurs debout : une main sur la barre (sangle jusqu'à la main), l'autre le long du corps
      const S2 = new LY.Builder();
      [b.x0 + 1.4, b.x0 + 3.0, b.x0 + 4.6].forEach((x, i) => {
        const c = person({ body: ['grand', 'moyen', 'mince'][i] });
        const zc = (b.z0 + b.z1) / 2 - 0.05;
        const hand = new V3(x + 0.06, top - 0.45 - 0.58, zc + 0.22);
        seatFig(c, 'bus', { x, z: zc, yaw: PI / 2, floor: f, H: [null, hand] }, { occ: true, stand: true, seatY: f });
        rod(S2, [hand.x, top - 0.45, hand.z], [hand.x, hand.y + 0.06, hand.z], 0.012, 0x5a3a26, 4);
        S2.geom(new THREE.TorusGeometry(0.06, 0.012, 4, 10), mtx(hand.x, hand.y, hand.z, 0, PI / 2, 0), C(0xd9b48a));
      });
      finish(S2);
    }
    function signTex(txt) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96;
      const g = cv.getContext('2d'); g.fillStyle = '#2a1a12'; g.fillRect(0, 0, 512, 96);
      g.fillStyle = '#ffc86b'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 256, 50);
      const t = new THREE.CanvasTexture(cv); return t;
    }

    /* ===== Voitures : conducteur + passager, quelqu'un assis sur un capot ===== */
    const cars = {};
    function carCols(v, hoodY) {
      const s = v.spec, L = s.len / 2, Wd = s.wid / 2, yaw = v.yaw, x = v.pos.x, z = v.pos.z, yb = v.pos.y;
      colLocal(x, z, yaw, -Wd, Wd, yb, yb + (hoodY ? Math.min(0.86, hoodY - yb - 0.04) : 0.86), -L, L);
      colLocal(x, z, yaw, -Wd + 0.06, Wd - 0.06, yb + 0.86, yb + s.hgt, -L * 0.5, L * 0.35);
    }
    function hoodTop(v, lz) {
      const [wx, wz] = toW(v.pos.x, v.pos.z, v.yaw, 0, lz);
      v.m.root.updateMatrixWorld(true);
      ray.set(new V3(wx, v.pos.y + 4, wz), DOWN); ray.far = 6;
      const h = ray.intersectObject(v.m.root, true)[0];
      return h ? h.point.y : v.pos.y + 0.8;
    }
    {
      const yb = gy(-378, 6);
      const v = new LY.Vehicle('citadine', -378, yb, 6, PI / 2, scene); v.sync(0.016, null);
      cars.city = v; carCols(v);
      const seatY = yb + 0.36;
      const [dx, dz] = toW(v.pos.x, v.pos.z, v.yaw, 0.38, -0.25), [px, pz] = toW(v.pos.x, v.pos.z, v.yaw, -0.38, -0.25);
      cars.cityD = seatFig(person({ body: 'mince' }), 'conducteur', { x: dx, y: seatY + 0.1, z: dz, yaw: v.yaw, floor: yb + 0.1 }, { occ: true, seatY });
      cars.cityP = seatFig(person({ body: 'petit' }), 'passager', { x: px, y: seatY + 0.1, z: pz, yaw: v.yaw, floor: yb + 0.1 }, { occ: true, seatY });
      cars.seat = { dx, dz, px, pz, y: seatY };
    }
    {
      const yb = gy(-378, 14);
      const v = new LY.Vehicle('sportive', -378, yb, 14, PI / 2, scene); v.sync(0.016, null);
      cars.sport = v;
      const lz = v.spec.len / 2 - 0.25, hood = hoodTop(v, lz);
      carCols(v, hood);
      const [hx, hz] = toW(v.pos.x, v.pos.z, v.yaw, 0, lz);
      seatFig(person({ body: 'maigre' }), 'capot', { x: hx, y: hood + 0.1, z: hz, yaw: v.yaw }, { seatY: hood });
    }
    /* ===== Moto : motard en selle (mains au guidon, pieds aux repose-pieds) ===== */
    {
      const yb = gy(-371, -4);
      const v = new LY.Vehicle('moto', -371, yb, -4, 0, scene); v.sync(0.016, null);
      cars.moto = v;
      colLocal(v.pos.x, v.pos.z, 0, -0.14, 0.14, yb, yb + 0.62, -1.0, 1.0);
      const c = person({ body: 'moyen', free: true });
      v.m.seat.add(c.root); c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0);
      for (let i = 0; i < 6; i++) LY.animate(c, 0.5, 'drive', 0, 0, 0);
      POS.ride(c, v, 10); // bassin sur la selle, mains aux poignées, pieds aux repose-pieds
      c._frz = { kind: 'moto', a: { keepHip: true }, g: !!c.gltf, seat: v };
      v.m.seat.updateMatrixWorld(true);
      figs.push({ c, kind: 'moto', a: { keepHip: true }, occ: true, get seatY() { return v.m.tilt.localToWorld(new V3(0, 0.86, -0.42)).y; } /* centre de la selle */ });
    }

    /* ===== Vélo de ville : selle, guidon relevé, pédalier ===== */
    {
      const x = -371, z = 3, yaw = 0, yb = gy(x, z), B = new LY.Builder();
      const L = (lx, ly, lz) => [x + lx, yb + ly, z + lz];
      const crank = [0, 0.33, -0.15], pl = [-0.16, 0.39, 0.01], pr = [0.16, 0.27, -0.31];
      for (const wz of [-0.62, 0.45]) {
        B.geom(new THREE.TorusGeometry(0.33, 0.025, 6, 22), mtx(x, yb + 0.35, z + wz, 0, PI / 2, 0), C(0x1e1612));
        for (let k = 0; k < 6; k++) { const a = k * PI / 6; rod(B, L(0, 0.35 + Math.sin(a) * 0.32, wz + Math.cos(a) * 0.32), L(0, 0.35 - Math.sin(a) * 0.32, wz - Math.cos(a) * 0.32), 0.004, 0xd9b48a, 3); }
      }
      rod(B, L(...crank), L(0, 0.92, -0.3), 0.022, 0xc94f2c); // tube de selle
      rod(B, L(...crank), L(0, 0.95, 0.32), 0.024, 0xc94f2c); // tube diagonal
      rod(B, L(0, 0.88, -0.28), L(0, 0.95, 0.32), 0.02, 0xc94f2c); // tube horizontal
      rod(B, L(...crank), L(0, 0.35, -0.62), 0.016, 0xc94f2c); rod(B, L(0, 0.88, -0.28), L(0, 0.35, -0.62), 0.014, 0xc94f2c);
      rod(B, L(0, 1.05, 0.34), L(0, 0.35, 0.45), 0.02, 0x8a3a1a); // fourche
      rod(B, L(0, 1.05, 0.34), L(0, 1.36, 0.28), 0.02, 0x8a3a1a); // potence
      rod(B, L(-0.22, 1.41, 0.2), L(0, 1.36, 0.28), 0.014, 0x8a3a1a); rod(B, L(0.22, 1.41, 0.2), L(0, 1.36, 0.28), 0.014, 0x8a3a1a);
      for (const s of [-1, 1]) B.geom(cyl(0.02, 0.02, 0.1, 6), mtx(x + s * 0.24, yb + 1.41, z + 0.2, 0, 0, PI / 2), C(0x3a2418));
      B.box(x - 0.09, yb + 0.92, z - 0.42, x + 0.09, yb + 0.97, z - 0.16, C(0x3a2418)); // selle
      rod(B, L(...crank), L(...pl), 0.012, 0x5a3a26); rod(B, L(...crank), L(...pr), 0.012, 0x5a3a26);
      B.box(x + pl[0] - 0.05, yb + pl[1] - 0.012, z + pl[2] - 0.05, x + pl[0] + 0.05, yb + pl[1] + 0.012, z + pl[2] + 0.05, C(0x1e1612));
      B.box(x + pr[0] - 0.05, yb + pr[1] - 0.012, z + pr[2] - 0.05, x + pr[0] + 0.05, yb + pr[1] + 0.012, z + pr[2] + 0.05, C(0x1e1612));
      finish(B);
      col(x - 0.04, x + 0.04, yb, yb + 0.9, z - 0.95, z + 0.78);
      seatFig(person({ body: 'mince' }), 'velo', {
        x, y: yb + 1.03, z: z - 0.28, yaw,
        H: [new V3(x - 0.22, yb + 1.41, z + 0.2), new V3(x + 0.22, yb + 1.41, z + 0.2)],
        F: [new V3(x + pl[0], yb + pl[1] + 0.05, z + pl[2]), new V3(x + pr[0], yb + pr[1] + 0.05, z + pr[2])]
      }, { seatY: yb + 0.95, bike: true });
    }

    /* ===== Cheval sellé : rênes en main, pieds dans les étriers ===== */
    {
      const x = -447, z = -4, yb = gy(x, z), B = new LY.Builder();
      const brown = 0x7a4a2a, dark = 0x3a2418;
      B.geom(new THREE.SphereGeometry(1, 16, 10), mtx(x, yb + 1.28, z, 0, 0, 0, [0.31, 0.3, 0.82]), C(brown)); // corps
      for (const lx of [-0.17, 0.17]) for (const lz of [-0.58, 0.55]) {
        rod(B, [x + lx, yb + 1.1, z + lz], [x + lx, yb + 0.52, z + lz + (lz > 0 ? 0.03 : -0.05)], 0.075, brown);
        rod(B, [x + lx, yb + 0.52, z + lz + (lz > 0 ? 0.03 : -0.05)], [x + lx, yb + 0.06, z + lz], 0.045, brown);
        B.geom(cyl(0.06, 0.07, 0.08, 8), mtx(x + lx, yb + 0.04, z + lz), C(dark)); // sabots
      }
      rod(B, [x, yb + 1.38, z + 0.62], [x, yb + 1.95, z + 1.0], 0.15, brown); // encolure
      B.geom(new THREE.BoxGeometry(0.2, 0.22, 0.55), mtx(x, yb + 1.9, z + 1.2, 0.6, 0, 0), C(brown)); // tête
      B.geom(new THREE.BoxGeometry(0.06, 0.42, 0.3), mtx(x, yb + 1.85, z + 0.85, -0.5, 0, 0), C(dark)); // crinière
      for (const s of [-1, 1]) B.geom(new THREE.ConeGeometry(0.035, 0.12, 4), mtx(x + s * 0.06, yb + 2.12, z + 1.04), C(brown));
      rod(B, [x, yb + 1.42, z - 0.8], [x, yb + 0.8, z - 1.05], 0.06, dark); // queue
      B.box(x - 0.3, yb + 1.53, z - 0.42, x + 0.3, yb + 1.64, z + 0.18, C(0x5a2a1a)); // selle
      B.box(x - 0.08, yb + 1.64, z + 0.1, x + 0.08, yb + 1.74, z + 0.18, C(0x5a2a1a)); // pommeau
      const stirrup = [new V3(x - 0.42, yb + 1.12, z - 0.07), new V3(x + 0.42, yb + 1.12, z - 0.07)];
      for (const st of stirrup) {
        rod(B, [Math.sign(st.x - x) * 0.3 + x, yb + 1.58, st.z], [st.x, st.y + 0.05, st.z], 0.012, dark, 4);
        B.box(st.x - 0.06, st.y - 0.01, st.z - 0.06, st.x + 0.06, st.y + 0.01, st.z + 0.06, C(0xc8a070));
      }
      const hands = [new V3(x - 0.12, yb + 2.0, z + 0.32), new V3(x + 0.12, yb + 2.0, z + 0.32)];
      for (const h of hands) rod(B, [h.x, h.y, h.z], [x + Math.sign(h.x - x) * 0.1, yb + 1.86, z + 1.36], 0.008, dark, 3); // rênes
      finish(B);
      col(x - 0.3, x + 0.3, yb + 0.95, yb + 1.53, z - 0.85, z + 0.82);
      col(x - 0.24, x + 0.24, yb, yb + 0.95, z - 0.7, z + 0.65);
      col(x - 0.12, x + 0.12, yb + 1.53, yb + 2.2, z + 0.62, z + 1.5);
      seatFig(person({ body: 'petit' }), 'cheval', { x, y: yb + 1.72, z: z - 0.12, yaw: 0, H: hands, F: [stirrup[0].clone().setY(stirrup[0].y + 0.06), stirrup[1].clone().setY(stirrup[1].y + 0.06)] }, { seatY: yb + 1.64, mount: true });
    }

    /* ===== Ponton et barque : un rameur sur l'eau ===== */
    const boat = {};
    {
      const wY = W.waterY !== undefined ? W.waterY : -1.3;
      // le tablier repose sur le quai réel (sol mesuré juste avant le ponton) : ni marche flottante, ni planches enfoncées
      const px0 = -401, px1 = -399, pz0 = 60.5, pz1 = 70.5, bankY = gy((px0 + px1) / 2, pz0 - 0.4), dy = bankY + 0.06, B = new LY.Builder();
      boat.deck = { px0, px1, pz0, pz1, dy, bankY };
      for (let zz = pz0; zz < pz1; zz += 0.3) B.box(px0, dy - 0.06, zz, px1, dy, zz + 0.26, C(0x9a6a3a));
      for (let zz = pz0 + 0.5; zz < pz1; zz += 2.5) for (const xx of [px0 + 0.1, px1 - 0.1]) B.geom(cyl(0.09, 0.09, dy - wY + 1.2, 8), mtx(xx, (dy + wY - 1.2) / 2 + 0.3, zz), C(0x5a3a26));
      finish(B);
      col(px0, px1, wY - 1.5, dy, pz0, pz1);
      // barque (coque en lattes, banc, avirons dans les dames de nage)
      const bx = -397, bz = 68.5, H = new LY.Builder();
      const f = wY - 0.08, gun = wY + 0.36;
      H.geom(new THREE.SphereGeometry(1, 14, 8, 0, TAU, PI / 2, PI / 2), mtx(bx, gun, bz, 0, 0, 0, [0.62, 0.48, 1.6]), C(0xb8582a));
      H.box(bx - 0.5, f - 0.02, bz - 1.2, bx + 0.5, f, bz + 1.2, C(0x8a5a32));
      H.box(bx - 0.6, gun - 0.03, bz - 1.45, bx - 0.54, gun + 0.02, bz + 1.45, C(0xf2dcb0)); H.box(bx + 0.54, gun - 0.03, bz - 1.45, bx + 0.6, gun + 0.02, bz + 1.45, C(0xf2dcb0));
      const seatY = wY + 0.2;
      for (const sz of [-0.15, 0.85, -0.95]) H.box(bx - 0.55, seatY - 0.04, bz + sz - 0.14, bx + 0.55, seatY, bz + sz + 0.14, C(0xd9a05a));
      const hip = new V3(bx, seatY + 0.07, bz - 0.15);
      const handL = new V3(bx - 0.36, hip.y + 0.1, hip.z + 0.36), handR = new V3(bx + 0.36, hip.y + 0.1, hip.z + 0.36);
      for (const [hd, s] of [[handL, -1], [handR, 1]]) {
        const lock = [bx + s * 0.6, gun + 0.04, hip.z + 0.15];
        H.geom(cyl(0.02, 0.02, 0.1, 5), mtx(lock[0], lock[1], lock[2]), C(0x3a2418));
        rod(H, [hd.x, hd.y, hd.z], [bx + s * 2.0, wY - 0.05, hip.z - 0.25], 0.022, 0xd9a05a, 6);
        H.geom(new THREE.BoxGeometry(0.04, 0.16, 0.5), mtx(bx + s * 2.1, wY - 0.06, hip.z - 0.28), C(0xc94f2c));
      }
      finish(H);
      col(bx - 0.62, bx + 0.62, wY - 0.5, f - 0.14, bz - 1.6, bz + 1.6);
      boat.r = seatFig(person({ body: 'grand' }), 'bateau', { x: hip.x, y: hip.y, z: hip.z, yaw: 0, H: [handL, handR], F: [new V3(bx - 0.15, f + 0.09, hip.z + 0.5), new V3(bx + 0.15, f + 0.09, hip.z + 0.5)] }, { occ: true, seatY });
      Object.assign(boat, { bx, bz, seatY, f, wY });
    }

    /* ===== Studio sous pergola : lit sans draps (matelas, oreillers) ===== */
    const room = { x0: -455, x1: -449, z0: 15, z1: 20 };
    {
      const r = room, yb = gy((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2), fy = yb + 0.12, hgt = 2.45, B = new LY.Builder();
      room.fy = fy;
      B.box(r.x0, yb, r.z0, r.x1, fy, r.z1, C(0xc8925a), { topColor: C(0xd9a46a) });
      const wall = (x0, x1, z0, z1) => { B.box(x0, fy, z0, x1, fy + hgt, z1, C(0xf2d8b0)); col(x0, x1, fy, fy + hgt, z0, z1); };
      wall(r.x0, r.x1, r.z1 - 0.12, r.z1); wall(r.x0, r.x0 + 0.12, r.z0, r.z1 - 0.12); wall(r.x1 - 0.12, r.x1, r.z0, r.z1 - 0.12);
      wall(r.x0 + 0.12, -452.6, r.z0, r.z0 + 0.12); wall(-451.4, r.x1 - 0.12, r.z0, r.z0 + 0.12); // porte ouverte au milieu
      B.box(-452.6, fy + 2.1, r.z0, -451.4, fy + hgt, r.z0 + 0.12, C(0xf2d8b0));
      for (let x = r.x0; x <= r.x1; x += 0.5) B.box(x - 0.04, fy + hgt, r.z0 - 0.3, x + 0.04, fy + hgt + 0.14, r.z1 + 0.3, C(0x8a5a32)); // pergola
      for (let i = 0; i < 18; i++) { const x = r.x0 + (i % 6) + 0.3, z = r.z0 + 0.4 + Math.floor(i / 6) * 1.8; B.geom(new THREE.SphereGeometry(0.22, 6, 4), mtx(x, fy + hgt + 0.25, z, 0, 0, 0, [1.6, 0.5, 1.2]), C(i % 3 ? 0x6a7a2a : 0xe86a3a)); }
      // lit : tête contre le mur ouest (-x), matelas nu, deux oreillers, aucun drap
      const bx0 = -454.85, bx1 = -452.75, bz0 = 17.6, bz1 = 19.5;
      B.box(bx0, fy, bz0, bx1, fy + 0.32, bz1, C(0x6a3a22));
      B.box(bx0 + 0.04, fy + 0.32, bz0 + 0.04, bx1 - 0.04, fy + 0.52, bz1 - 0.04, C(0xf2e4cc), { topColor: C(0xf6ead6) });
      B.box(bx0 - 0.02, fy, bz0 - 0.02, bx0 + 0.08, fy + 1.1, bz1 + 0.02, C(0x5a2a1a));
      for (const pz of [bz0 + 0.45, bz1 - 0.45]) B.geom(new THREE.SphereGeometry(0.3, 10, 6), mtx(bx0 + 0.32, fy + 0.58, pz, 0, 0, 0, [0.6, 0.25, 1.1]), C(0xe8a25a));
      B.box(-450.4, fy, 19.2, -449.6, fy + 0.6, 19.85, C(0x7a4a2a)); col(-450.4, -449.6, fy, fy + 0.6, 19.2, 19.85); // table de nuit
      finish(B);
      col(r.x0, r.x1, yb, fy, r.z0, r.z1);
      col(bx0, bx1, fy, fy + 0.52, bz0, bz1);
      room.bed = { x0: bx0, x1: bx1, z0: bz0, z1: bz1, top: fy + 0.52 };
      const lamp = new THREE.PointLight(0xffb070, 0.6, 7); lamp.position.set(-450, fy + 1.4, 19.5); grp.add(lamp);
    }

    /* ---------- Passants sur la place : face au sens de marche, cachés la nuit ---------- */
    const walkers = [];
    {
      // chaque marcheur a son couloir (rectangle décalé) : sens opposés séparés, même vitesse dans un couloir → jamais de collision
      const X0 = -438.6, X1 = -382, Z0 = -16, Z1 = 24;
      const n = Math.max(6, Math.min(12, Math.round((LY.gfx.peds || 8) * 0.6)));
      for (let i = 0; i < n; i++) {
        const c = person({ body: BODY_K[(i * 3 + 1) % BODY_K.length] });
        const dir = i % 2 ? -1 : 1, sub = Math.floor(i / 2) % 3, ins = (dir === 1 ? -1 : 1) * (0.5 + sub * 0.5);
        const loop = [[X0 + ins, Z0 + ins], [X1 - ins, Z0 + ins], [X1 - ins, Z1 - ins], [X0 + ins, Z1 - ins]];
        const segs = loop.map((p, k) => { const q = loop[(k + 1) % 4]; return { a: p, b: q, L: Math.hypot(q[0] - p[0], q[1] - p[1]) }; });
        const per = segs.reduce((t, g) => t + g.L, 0);
        walkers.push({ c, s: (per / n) * i, sp: 1.1 + sub * 0.12, dir, lane: 0, segs, per, hab: c.hab });
      }
    }
    function walkPos(w, s) {
      let d = ((s % w.per) + w.per) % w.per;
      for (const g of w.segs) {
        if (d <= g.L) { const t = d / g.L, dx = (g.b[0] - g.a[0]) / g.L, dz = (g.b[1] - g.a[1]) / g.L; return { x: g.a[0] + dx * d - dz * w.lane, z: g.a[1] + dz * d + dx * w.lane, dx, dz, t }; }
        d -= g.L;
      }
      return { x: w.segs[0].a[0], z: w.segs[0].a[1], dx: 1, dz: 0 };
    }

    /* ---------- Célibataires à séduire ---------- */
    const SINGLES = [
      { nom: 'Maëlle', female: true, age: 27, skin: SKINS[10], body: 'ronde', top: 0xc94f2c, x: -420, z: -3, yaw: -PI / 2 },
      { nom: 'Yanis', female: false, age: 31, skin: SKINS[1], body: 'grand', top: 0xe8a25a, x: -416, z: 6, yaw: PI },
      { nom: 'Awa', female: true, age: 24, skin: SKINS[0], body: 'mince', top: 0xffc86b, x: -404, z: -4, yaw: 0 },
      { nom: 'Lucas', female: false, age: 38, skin: SKINS[11], body: 'gros', top: 0x7a2a4a, x: -400, z: 8, yaw: -PI / 2 },
      { nom: 'Sofia', female: true, age: 45, skin: SKINS[6], body: 'petit', top: 0x4a5a22, x: -411, z: 13, yaw: PI / 2 },
      { nom: 'Karim', female: false, age: 29, skin: SKINS[4], body: 'maigre', top: 0xd9b48a, x: -424, z: 10, yaw: PI / 3 }
    ];
    const rels = [];
    SINGLES.forEach((s, i) => {
      const c = person({ female: s.female, skin: s.skin, body: s.body, top: s.top });
      c.root.position.set(s.x, gy(s.x, s.z), s.z); c.root.rotation.y = s.yaw;
      const h = habitants[i * 2 + (s.female ? 0 : 1)];
      Object.assign(h, { nom: s.nom, age: s.age, female: s.female, body: s.body, skin: s.skin });
      c.hab = h;
      const r = { i, nom: s.nom, age: s.age, female: s.female, c, home: { x: s.x, z: s.z, yaw: s.yaw }, aff: 0, couple: false, live: false, jal: 0, dates: 0, nights: 0, hab: h, ex: false };
      rels.push(r);
      W.interactions.push({ get x() { return r.c.root.position.x; }, get z() { return r.c.root.position.z; }, y: c.root.position.y, r: 2.2, label: 'Parler à ' + s.nom,
        when: () => !A.busy && r.c.root.visible && !(ctx.getDrive && ctx.getDrive()), act: () => openTalk(r) });
    });
    // personne ne se chevauche : chaque célibataire a un petit cylindre solide (repoussé par le héros)
    rels.forEach((r) => { const p = r.c.root.position; r.col = col(p.x - 0.22, p.x + 0.22, p.y, p.y + 1.7, p.z - 0.22, p.z + 0.22, { npc: true }); });

    /* ---------- Option « Contenu adulte » (18+), désactivée par défaut ---------- */
    const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } } };
    const A = { busy: false, scene: null, talk: null, adult: store.get('ly10_adult') === '1' && store.get('ly10_age') === '18', ageOk: store.get('ly10_age') === '18' };
    function setAdult(on) { A.adult = !!on && A.ageOk; store.set('ly10_adult', A.adult ? '1' : '0'); syncUI(); }
    function verifyAge(ok) { A.ageOk = !!ok; store.set('ly10_age', ok ? '18' : 'non'); setAdult(!!ok); const g = $('ageGate'); if (g) g.classList.remove('on'); }

    /* ---------- Interface : dialogue tactile, fondu, flou ---------- */
    const $ = (id) => document.getElementById(id);
    function syncUI() {
      const b = $('btnAdult'); if (b) { b.textContent = 'Contenu adulte : ' + (A.adult ? 'oui' : 'non'); b.dataset.confirm = ''; }
    }
    function bindUI() {
      const g = $('ageGate');
      if (g && store.get('ly10_age') === null) g.classList.add('on');
      const y = $('ageYes'), n = $('ageNo');
      if (y) y.addEventListener('click', (e) => { e.stopPropagation(); verifyAge(true); });
      if (n) n.addEventListener('click', (e) => { e.stopPropagation(); verifyAge(false); });
      const b = $('btnAdult');
      if (b) b.addEventListener('click', () => {
        if (A.adult) { setAdult(false); return; }
        if (A.ageOk || b.dataset.confirm === '1') { if (!A.ageOk) { A.ageOk = true; store.set('ly10_age', '18'); } setAdult(true); return; }
        b.dataset.confirm = '1'; b.textContent = 'Confirmer : j\'ai 18 ans ou plus';
      });
      syncUI();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindUI); else bindUI();

    function panel(title, text, opts) {
      const box = $('amoursBox'); if (!box) return;
      box.innerHTML = '';
      const h = document.createElement('div'); h.className = 'amT'; h.textContent = title; box.appendChild(h);
      const p = document.createElement('div'); p.className = 'amP'; p.textContent = text; box.appendChild(p);
      const row = document.createElement('div'); row.className = 'amR'; box.appendChild(row);
      A.opts = opts;
      opts.forEach((o, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm' + (o.ghost ? ' ghost' : ''); b.dataset.k = String(i + 1);
        b.innerHTML = '<small>' + (i + 1) + '</small> ' + o.t; b.disabled = !!o.off;
        b.addEventListener('click', (e) => { e.stopPropagation(); if (!o.off) o.f(); });
        row.appendChild(b);
      });
      box.classList.add('on');
    }
    function closePanel() { const box = $('amoursBox'); if (box) box.classList.remove('on'); A.opts = null; A.talk = null; if (!A.scene) A.busy = false; }
    window.addEventListener('keydown', (e) => {
      if (!A.opts) return;
      const m = /^(Digit|Numpad)([1-6])$/.exec(e.code);
      if (m) { const o = A.opts[+m[2] - 1]; if (o && !o.off) { e.preventDefault(); e.stopImmediatePropagation(); o.f(); } }
      else if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closePanel(); }
    }, true);
    function say(txt) { const t = $('amoursTalk'); if (t) { t.textContent = txt; t.classList.toggle('on', !!txt); } }
    function setFade(v) { const f = $('amoursFade'); if (f) f.style.opacity = String(clamp(v, 0, 1)); A.fadeV = v; }
    function setBlur(px) { renderer.domElement.style.filter = px > 0.05 ? 'blur(' + px.toFixed(2) + 'px)' : ''; A.blurV = px; }

    /* ---------- Relations : séduction, rendez-vous, couple, emménagement, jalousie, rupture ---------- */
    const hourNow = () => (ctx.getHour ? ctx.getHour() : 12);
    function partners() { return rels.filter((r) => r.couple); }
    function jealous(except, amount) {
      for (const r of partners()) if (r !== except) {
        r.jal += amount;
        if (r.jal >= 100) breakUp(r, r.nom + ' a tout découvert : c\'est fini. Rupture.');
        else if (r.jal >= 60) ctx.toast && ctx.toast(r.nom + ' est jaloux·se et te fait une scène !', 2600);
      }
    }
    function breakUp(r, msg) {
      r.couple = false; r.live = false; r.aff = 15; r.jal = 0; r.ex = true;
      r.c.root.position.set(r.home.x, gy(r.home.x, r.home.z), r.home.z); r.c.root.rotation.y = r.home.yaw; moveCol(r);
      if (ctx.toast) ctx.toast(msg || ('Rupture avec ' + r.nom + '.'), 2600);
    }
    function moveCol(r) { const p = r.c.root.position; Object.assign(r.col, { x0: p.x - 0.22, x1: p.x + 0.22, z0: p.z - 0.22, z1: p.z + 0.22, y0: p.y, y1: p.y + 1.7 }); }
    function statusTxt(r) {
      const act = ACT_TXT[activity(r.hab, hourNow())];
      const etat = r.live ? 'vous vivez ensemble' : r.couple ? 'en couple avec toi' : r.ex ? 'ton ex' : r.aff >= 50 ? 'sous le charme' : r.aff > 0 ? 'intéressé·e' : 'célibataire';
      return r.nom + ', ' + r.age + ' ans · ' + r.hab.travail + ' · ' + r.hab.logement + ' (' + act + ')\nAffinité ' + r.aff + '/100 · ' + etat + (r.couple ? ' · jalousie ' + r.jal + '/100' : '');
    }
    function openTalk(r) {
      A.busy = true; A.talk = r;
      const opts = [
        { t: 'Séduire', off: r.couple || r.aff >= 100, f: () => { r.aff = Math.min(100, r.aff + 25); r.ex = false; say(r.nom + ' : « ' + (r.aff >= 50 ? 'Tu me fais rire… on se voit bientôt ?' : 'Ah oui ? Raconte-moi ça.') + ' »'); openTalk(r); } },
        { t: 'Rendez-vous', off: r.aff < 50, f: () => date(r) },
        { t: 'Emménager ensemble', off: !r.couple || r.live, f: () => { r.live = true; r.hab.logement = 'studio sous la pergola (avec toi)'; say(r.nom + ' : « On emménage ? Oui ! J\'apporte mes cartons au studio. »'); openTalk(r); } },
        { t: 'Moment intime…', off: !r.couple, f: () => intimeMenu(r) },
        { t: 'Rompre', off: !r.couple, ghost: true, f: () => { breakUp(r, 'Tu as rompu avec ' + r.nom + '.'); closePanel(); } },
        { t: 'Fermer', ghost: true, f: closePanel }
      ];
      panel(r.nom, statusTxt(r), opts);
    }
    function intimeMenu(r) {
      panel('Moment intime avec ' + r.nom, 'Entre adultes consentants. Où ?' + (A.adult ? '' : '\n(Contenu adulte désactivé : la scène passe directement au noir.)'), [
        { t: 'Le studio', f: () => startScene(r, 'studio') },
        { t: 'La voiture', f: () => startScene(r, 'voiture') },
        { t: 'Le bateau', f: () => startScene(r, 'bateau') },
        { t: 'Retour', ghost: true, f: () => openTalk(r) }
      ]);
    }
    function date(r) {
      const others = partners().filter((p) => p !== r);
      ctx.fade ? ctx.fade(() => {}, 'Rendez-vous avec ' + r.nom + ' au café…') : null;
      r.dates++; r.aff = Math.min(100, r.aff + 30);
      if (others.length) jealous(r, 40);
      if (r.aff >= 100 && !r.couple) { r.couple = true; r.jal = 0; say(r.nom + ' : « Je crois que je suis amoureux·se… On se met ensemble ? »'); if (ctx.toast) ctx.toast('Tu es en couple avec ' + r.nom + ' !', 2600); }
      else say(r.nom + ' : « C\'était une super soirée. »');
      openTalk(r);
    }

    /* ---------- Sous-vêtements (jamais de nudité) ---------- */
    function undress(c, on) {
      if (on === !!c._uw) return;
      const G = c.gltf;
      if (G && G.mat && G.mat.userData.u) {
        const u = G.mat.userData.u;
        if (on) {
          c._uw = { top: u.uTop.value.clone(), pants: u.uPants.value.clone(), shoes: u.uShoes.value.clone(), f: {} };
          for (const k of ['uSleeve', 'uLeg', 'uNeck', 'uWaist', 'uPrint', 'uJk', 'uGap0', 'uGap1']) if (u[k]) c._uw.f[k] = u[k].value;
          const skin = new THREE.Color(c.opts.skin), uc = new THREE.Color(c.under);
          u.uTop.value.copy(uc); u.uPants.value.copy(uc); u.uShoes.value.copy(skin);
          u.uSleeve.value = 0; u.uLeg.value = u.uWaist.value - 0.17; if (u.uJk) u.uJk.value = 0; if (u.uPrint) u.uPrint.value = 0;
          if (c.opts.female) { u.uGap0.value = u.uWaist.value; u.uGap1.value = 1.22; u.uNeck.value = 1.4; }
          else { u.uGap0.value = 9; u.uGap1.value = 9; u.uNeck.value = 1.5; } // maillot de corps + caleçon
        } else {
          u.uTop.value.copy(c._uw.top); u.uPants.value.copy(c._uw.pants); u.uShoes.value.copy(c._uw.shoes);
          for (const k in c._uw.f) u[k].value = c._uw.f[k];
          c._uw = null;
        }
      } else {
        const skinM = new THREE.MeshLambertMaterial({ color: c.opts.skin }), uM = new THREE.MeshLambertMaterial({ color: c.under });
        const parts = [c.armL.s.children[0], c.armL.e.children[0], c.armR.s.children[0], c.armR.e.children[0], c.legL.t.children[0], c.legL.k.children[0], c.legR.t.children[0], c.legR.k.children[0], c.legL.k.children[1], c.legR.k.children[1]];
        if (on) {
          c._uw = { parts: parts.map((m) => m.material), hips: c.hips.children[0].material, chest: c.chest.material, collar: c.collar.material };
          parts.forEach((m) => { m.material = skinM; });
          c.hips.children[0].material = uM; c.chest.material = uM; c.collar.material = skinM;
        } else {
          parts.forEach((m, i) => { m.material = c._uw.parts[i]; });
          c.hips.children[0].material = c._uw.hips; c.chest.material = c._uw.chest; c.collar.material = c._uw.collar;
          c._uw = null;
        }
      }
    }
    // bandes couvertes en sous-vêtements (pour les tests : aucune nudité)
    function coverage(c) {
      if (c.gltf && c.gltf.mat && c.gltf.mat.userData.u) {
        const u = c.gltf.mat.userData.u;
        return { gltf: true, under: !!c._uw, briefs: u.uWaist.value - u.uLeg.value, bra: c.opts.female ? u.uNeck.value - u.uGap1.value : u.uNeck.value - u.uWaist.value, female: !!c.opts.female };
      }
      return { gltf: false, under: !!c._uw, briefs: c._uw ? 0.16 : 1, bra: c._uw ? 0.5 : 1, female: !!c.opts.female, hipsCovered: c.hips.children[0].material !== undefined && (!c._uw || c.hips.children[0].material.color.getHex() === new THREE.Color(c.under).getHex()), chestCovered: !c._uw || c.chest.material.color.getHex() === new THREE.Color(c.under).getHex() };
    }

    /* ---------- Scène intime : consentement → (option) étreinte → caméra rapprochée + flou → fondu au noir → scène d'après ---------- */
    const SPOTS = {
      studio: () => {
        const fy = room.fy, b = room.bed, zc = (b.z0 + b.z1) / 2, lyY = b.top + 0.17, hx = (b.x0 + b.x1) / 2 + 0.15;
        return {
          stand: [{ x: -451.25, z: 16.75, yaw: PI / 2 }, { x: -450.83, z: 16.75, yaw: -PI / 2 }], floor: fy,
          lie: [{ x: hx, y: lyY, z: zc - 0.33, yaw: PI / 2, spin: -PI / 2 }, { x: hx, y: lyY, z: zc + 0.33, yaw: PI / 2, spin: PI / 2 }],
          after: [{ x: -451.9, z: 16.4, yaw: PI / 2 }, { x: -451.0, z: 16.4, yaw: -PI / 2 }], cam: new V3(-451, fy + 1.0, 17.5)
        };
      },
      voiture: () => {
        const s = cars.seat, v = cars.city;
        const [ax, az] = toW(v.pos.x, v.pos.z, v.yaw, 0.6, -2.8), [bx2, bz2] = toW(v.pos.x, v.pos.z, v.yaw, -0.6, -2.8);
        return { sit: [{ kind: 'conducteur', x: s.dx, y: s.y + 0.1, z: s.dz, yaw: v.yaw }, { kind: 'passager', x: s.px, y: s.y + 0.1, z: s.pz, yaw: v.yaw }], floor: v.pos.y + 0.1,
          hide: [cars.cityD.c, cars.cityP.c], after: [{ x: ax, z: az, yaw: v.yaw + PI }, { x: bx2, z: bz2, yaw: v.yaw + PI }], cam: new V3(v.pos.x, v.pos.y + 0.9, v.pos.z) };
      },
      bateau: () => ({ sit: [{ kind: 'bateau', x: boat.bx, y: boat.seatY + 0.07, z: boat.bz - 0.95, yaw: 0 }, { kind: 'bateau', x: boat.bx, y: boat.seatY + 0.07, z: boat.bz + 0.85, yaw: PI }], floor: boat.f,
        hide: [boat.r.c], after: [{ x: -400.4, z: 67, yaw: PI }, { x: -399.6, z: 67, yaw: PI }], afterY: y0 + 0.25, cam: new V3(boat.bx, boat.wY + 0.6, boat.bz) })
    };
    function startScene(r, where) {
      const sp = SPOTS[where]();
      A.scene = { r, where, sp, t: 0, adult: A.adult, undressed: false, phase: 'consent', stripped: false, blackOnly: !A.adult, maxBlur: 0, minFadeBeforeUndress: 1 };
      A.busy = true; A.opts = null; const box = $('amoursBox'); if (box) box.classList.remove('on');
      (sp.hide || []).forEach((c) => { c.visible0 = c.root.visible; c.root.visible = false; });
      r.c.root.visible = true; r.col.on = false;
      say(r.nom + ' : « Tu es sûr·e ? » — Toi : « Oui, j\'en ai envie. » — ' + r.nom + ' : « Moi aussi. »');
    }
    function placeFor(c, i, S, isHero) {
      const sp = S.sp, t = S.t;
      if (t < 2.5 || S.blackOnly || t >= 10) {
        if (sp.sit) { const s = sp.sit[i]; return { kind: s.kind, a: { x: s.x, y: s.y, z: s.z, yaw: s.yaw, floor: sp.floor } }; }
        const s = sp.stand[i]; return { kind: 'etreinte', a: { x: s.x, z: s.z, yaw: s.yaw, floor: sp.floor }, idle: t < 2.5 };
      }
      if (sp.sit) { const s = sp.sit[i]; return { kind: s.kind, a: { x: s.x, y: s.y, z: s.z, yaw: s.yaw, floor: sp.floor } }; }
      if (t < 5) { const s = sp.stand[i]; return { kind: 'etreinte', a: { x: s.x, z: s.z, yaw: s.yaw, floor: sp.floor } }; }
      const l = sp.lie[i]; return { kind: 'cote', a: { x: l.x, y: l.y, z: l.z, yaw: l.yaw, spin: l.spin } };
    }
    function sceneStep(dt) {
      const S = A.scene; if (!S) return;
      S.t += dt;
      const t = S.t;
      if (S.blackOnly) { // option désactivée : écran noir direct, sans déshabillage
        if (t >= 2.5 && t < 4) { setFade(1); say(''); }
        if (t >= 4) endScene();
        return;
      }
      if (t >= 2.5 && !S.undressed) { undress(hero, true); undress(S.r.c, true); S.undressed = true; S.stripped = true; say(''); }
      if (t >= 5 && t < 8) { setBlur(12 * sstep(5, 8, t)); S.maxBlur = Math.max(S.maxBlur, A.blurV || 0); }
      if (t >= 8) { setBlur(12); setFade(sstep(8, 10, t)); }
      if (t >= 10) endScene();
    }
    function endScene() {
      const S = A.scene; if (!S) return;
      const r = S.r;
      undress(hero, false); undress(r.c, false);
      setBlur(0); setFade(1);
      (S.sp.hide || []).forEach((c) => { c.root.visible = c.visible0 !== false; });
      // scène d'après : on se rhabille, on discute ; conséquences sur la relation
      const a0 = S.sp.after[0], a1 = S.sp.after[1], ay = S.sp.afterY !== undefined ? S.sp.afterY : gy(a0.x, a0.z);
      P.pos.set(a0.x, ay, a0.z); if (P.vel) P.vel.set(0, 0); P.speed = 0;
      hero.root.position.copy(P.pos); hero.root.rotation.set(0, a0.yaw, 0); hero.root.quaternion.setFromEuler(hero.root.rotation);
      if (ctx.setHeroYaw) ctx.setHeroYaw(a0.yaw);
      r.c.root.quaternion.setFromEuler(new THREE.Euler(0, a1.yaw, 0)); r.c.root.position.set(a1.x, gy(a1.x, a1.z), a1.z);
      if (S.where === 'bateau') r.c.root.position.y = ay;
      r.nights++; r.aff = Math.min(100, r.aff + 10); r.jal = Math.max(0, r.jal - 10);
      jealous(r, 40);
      A.lastScene = { where: S.where, adult: S.adult, stripped: S.stripped, maxBlur: S.maxBlur, nom: r.nom };
      A.scene = null; A.after = { t: 0, r };
      const lines = { studio: 'On reste encore un peu ? J\'aime bien ce studio avec toi.', voiture: 'La prochaine fois, on choisit un endroit plus grand que ta citadine !', bateau: 'Le clapotis de l\'eau… je m\'en souviendrai.' };
      panel(r.nom, 'Plus tard… vous vous rhabillez et discutez.\n' + r.nom + ' : « ' + lines[S.where] + ' »' + (partners().length > 1 ? '\nAttention : tes autres relations risquent d\'être jalouses.' : ''), [
        { t: 'Lui dire des mots doux', f: () => { r.aff = Math.min(100, r.aff + 5); closeAfter(); } },
        { t: 'Rentrer', ghost: true, f: closeAfter }
      ]);
      A.busy = true;
    }
    function closeAfter() { A.after = null; setFade(0); const r = A.talk; closePanel(); A.busy = false; rels.forEach((q) => { q.col.on = true; moveCol(q); }); void r; }

    /* ---------- API appelée par la boucle principale ---------- */
    A.anim = () => {
      const S = A.scene; if (!S) return null;
      const p = placeFor(hero, 0, S, true); return p.idle ? 'idle' : POS.base(p.kind);
    };
    A.pose = (h) => {
      const S = A.scene; if (!S) return;
      const p = placeFor(h, 0, S, true);
      if (p.idle) { h.root.position.set(p.a.x, p.a.floor, p.a.z); h.root.quaternion.setFromEuler(new THREE.Euler(0, p.a.yaw, 0)); return; }
      POS.apply(h, p.kind, Object.assign({ iters: 8 }, p.a));
    };
    let lastHour = null, dayJ = 0;
    A.update = function (dt, T) {
      const hr = hourNow();
      if (lastHour !== null && hr < lastHour - 12) { dayJ++; rels.forEach((r) => { r.jal = Math.max(0, r.jal - 20); }); }
      lastHour = hr;
      // figés : refaits quand le modèle détaillé arrive
      for (const f of figs) if (f.c._frz && f.c._frz.g !== !!f.c.gltf) {
        if (f.c._frz.seat) { for (let i = 0; i < 6; i++) LY.animate(f.c, 0.5, 'drive', 0, 0, 0); POS.ride(f.c, f.c._frz.seat, 10); f.c._frz.g = !!f.c.gltf; }
        else POS.refresh(f.c);
      }
      // passants : routine (cachés la nuit), toujours tournés vers où ils vont
      const night = activity({ dec: 0 }, hr) === 'dort';
      for (const w of walkers) {
        const sleep = activity(w.hab, hr) === 'dort';
        w.c.root.visible = !sleep;
        if (sleep) { w.c.st = 'idle'; continue; }
        w.s += w.sp * w.dir * dt;
        const p = walkPos(w, w.s);
        const fx = p.dx * w.dir, fz = p.dz * w.dir;
        w.c.root.position.set(p.x, gy0(p.x, p.z), p.z);
        w.c.root.rotation.set(0, Math.atan2(fx, fz), 0);
        LY.animate(w.c, dt, 'move', w.sp, T);
      }
      // célibataires : présents sur la place hors sommeil (on les retrouve chez eux la nuit)
      for (const r of rels) {
        if (A.scene && A.scene.r === r) continue;
        const asleep = activity(r.hab, hr) === 'dort' && !r.live && !(A.talk === r);
        r.c.root.visible = !asleep; r.col.on = !asleep && !(A.scene);
        if (!asleep) LY.animate(r.c, dt, A.talk === r ? 'wipe' : 'idle', 0, T);
      }
      void night;
      // scène en cours : le partenaire suit sa posture
      const S = A.scene;
      if (S) {
        sceneStep(dt);
        if (A.scene) {
          const p = placeFor(S.r.c, 1, A.scene, false);
          LY.animate(S.r.c, dt, p.idle ? 'idle' : POS.base(p.kind), 0, T);
          if (p.idle) { S.r.c.root.position.set(p.a.x, p.a.floor, p.a.z); S.r.c.root.quaternion.setFromEuler(new THREE.Euler(0, p.a.yaw, 0)); }
          else POS.apply(S.r.c, p.kind, Object.assign({ iters: 8 }, p.a));
        }
      } else if (A.after) {
        A.after.t += dt;
        setFade(1 - sstep(0, 1.2, A.after.t));
        LY.animate(A.after.r.c, dt, 'wipe', 0, T);
      }
    };
    // sol sous les passants (mis en cache par case de 2 m)
    const gyc = new Map();
    function gy0(x, z) { const k = Math.round(x / 2) * 10000 + Math.round(z / 2); if (!gyc.has(k)) gyc.set(k, gy(x, z)); return gyc.get(k); }

    // caméra : plan moyen → rapprochée pendant le flou
    const camT = new V3(), camP = new V3();
    A.camera = function (dt) {
      const S = A.scene; if (!S) return false;
      const t = S.t, c = S.sp.cam;
      const close = S.blackOnly ? 0 : sstep(4.5, 8, t);
      const d = 5.5 - close * 4.0, ang = 0.7 - close * 0.3;
      camT.set(c.x, c.y, c.z);
      camP.set(c.x + Math.sin(ang) * d, c.y + 1.2 + d * 0.25 - close * 0.6, c.z + Math.cos(ang) * d);
      const k = 1 - Math.exp(-dt * 4);
      if (!S.camInit) { camera.position.copy(camP); S.camInit = true; } else camera.position.lerp(camP, k);
      camera.lookAt(camT);
      return true;
    };
    // pas de simulation déterministe (tests) : 0,05 s par pas
    A.step = function (sec) { const n = Math.round(sec / 0.05); for (let i = 0; i < n; i++) { A.update(0.05, (A._T = (A._T || 0) + 0.05)); if (A.scene) A.pose(hero); } };

    Object.assign(A, {
      habitants, rels, figs, walkers, cols, bus, room, cars, boat, activity, undress, coverage, setAdult, verifyAge, openTalk, closePanel, startScene, date,
      center: { x: CX, z: CZ }
    });
    Object.defineProperty(A, 'partners', { get: partners });
    return A;
  };
})();
