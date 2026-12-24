/* LY10 — Flotte aérienne détaillée (16 sexies ter) : avions (ligne, affaires, monomoteur, bimoteur, biplan, hydravions,
   planeur, voltige, ULM) et hélicoptères (reportage, police, SAMU, militaire, VIP, cargo, tandem, Robinson).
   Les modèles s'enregistrent dans LY.AERO (vehicles.js) : même moteur de carrosserie fusionnée, vitrage translucide,
   hélices/rotors avec flou, immatriculations, reflet des hydravions. Détail réduit selon LY.gfx.lod. */
(function () {
  const A = LY.AERO; if (!A) return;
  const PI = Math.PI;
  let ell, tube, rod, fin, slab, SENT, DARK, GLASS, TRIM, CHROME, HEAD, TAILC, AMBER, put, M, G, B, Gl, LV;
  const col = (h) => new THREE.Color(h);
  const use = (K, b, g, lod) => { ({ ell, tube, rod, fin, slab, G, SENT, DARK, GLASS, TRIM, CHROME, HEAD, TAILC, AMBER, put, M } = K); B = b; Gl = g; LV = lod; };
  const e = (x, y, z, sx, sy, sz, c, ry) => ell(B, x, y, z, sx, sy, sz, c, LV, ry);
  const t = (x, y, z, r0, r1, len, c, rx, ry) => tube(B, x, y, z, r0, r1, len, c, LV, rx, ry);
  const rd = (a, b, r, c) => rod(B, a, b, r, c == null ? TRIM : c, 6);
  const sl = (pts, y, th, c) => slab(B, pts, y, th, c, LV);
  const fn = (pts, x, th, c) => fin(B, pts, x, th, c, LV);
  const gl = (x, y, z, sx, sy, sz) => ell(G, x, y, z, sx, sy, sz, GLASS, LV);
  const lamp = (x, y, z, c, s) => { s = s || 0.1; Gl.box(x - s / 2, y - s / 2, z - s / 2, x + s / 2, y + s / 2, z + s / 2, col(c)); };
  // aile trapézoïdale : demi-envergure sp, corde d'emplanture c0 (bord d'attaque en zl), corde d'extrémité c1, flèche sw
  const wing = (sp, zl, c0, c1, sw, y, th, c) => sl([[-sp, zl - sw], [-sp, zl - sw - c1], [0, zl - c0], [sp, zl - sw - c1], [sp, zl - sw], [0, zl]], y, th, c);
  const tail = (sp, zl, ch, y, c) => sl([[-sp, zl - ch * 0.5], [-sp, zl - ch], [sp, zl - ch], [sp, zl - ch * 0.5], [0, zl]], y, 0.07, c);
  const reg = (txt, x, y, z, w, c) => [1, -1].map((s) => ({ t: txt, c: c == null ? 0x2a1a12 : c, w, h: w * 0.24, p: [s * x, y, z], ry: s * PI / 2 }));
  // pilote assis (buste, bras, jambes, pieds posés sur le plancher fy) : renvoie la hauteur des pieds pour le contrôle e2e
  const pilot = (x, fy, z, o) => {
    o = o || {}; const sh = o.shirt == null ? 0xe8d8c0 : o.shirt, pants = 0x4a3a30;
    e(x, fy + 0.2, z - 0.02, 0.22, 0.2, 0.2, TRIM);                                        // siège
    e(x, fy + 0.66, z - 0.04, 0.2, 0.27, 0.13, sh);                                        // torse
    e(x, fy + 1.04, z, 0.1, 0.12, 0.11, 0xd9a77a);                                         // tête
    e(x, fy + 1.13, z - 0.01, 0.115, 0.06, 0.12, o.cap == null ? DARK : o.cap);            // casquette / casque
    if (LV > 0) for (const sx of [-1, 1]) {
      rd([x + sx * 0.2, fy + 0.84, z - 0.04], [x + sx * 0.16, fy + 0.62, z + 0.38], 0.04, sh);          // bras
      rd([x + sx * 0.1, fy + 0.4, z - 0.06], [x + sx * 0.1, fy + 0.42, z + 0.4], 0.07, pants);          // cuisses
      rd([x + sx * 0.1, fy + 0.4, z + 0.4], [x + sx * 0.1, fy + 0.07, z + 0.5], 0.06, pants);           // jambes
      e(x + sx * 0.1, fy + 0.035, z + 0.57, 0.06, 0.035, 0.1, DARK);                                    // pieds
      if (o.head) e(x + sx * 0.12, fy + 1.06, z, 0.03, 0.05, 0.07, o.head);                             // casque audio
    }
    return fy;
  };
  const navs = (xr, y, z) => { lamp(-xr, y, z, TAILC, 0.12); lamp(xr, y, z, AMBER, 0.12); };
  const blade = (r) => (r);
  const lights = (zt, yt, nose) => { lamp(0, yt, zt, 0xffffff, 0.1); if (nose) lamp(0, nose[0], nose[1], HEAD, 0.14); };
  const wheelLegs = (list, yTop, wr) => { for (const [x, z] of list) rd([x * 0.7, yTop, z], [x, wr, z], 0.05, TRIM); };
  const out = (o) => Object.assign({ thrusters: [], trails: [], marks: [] }, o);

  /* ---------- Hélices / rotors pilotés par les données de la fiche (s.aero) ---------- */
  A.spinAll = (s, lod, K) => {
    const a = s.aero || {}, res = [], P = K.PAINT;
    const seg = [10, 14, 18, 24][lod];
    for (const p of a.props || []) { // hélices (axe z)
      const Bd = new LY.Builder(), n = p.n || 2;
      for (let i = 0; i < n; i++) K.put(Bd, new THREE.BoxGeometry(p.r * 0.11, p.r, 0.035), p.col || K.DARK, K.M(0, 0, 0, 0, 0.28, i * 2 * PI / n).multiply(K.M(0, p.r / 2 + 0.08, 0)));
      K.put(Bd, new THREE.ConeGeometry(p.r * 0.16, p.r * 0.5, 10).rotateX(PI / 2), K.CHROME, K.M(0, 0, 0.1));
      res.push({ g: Bd.mesh(P).geometry, at: p.at, axis: 'z', k: p.k || 1 });
      res.push({ g: new THREE.CircleGeometry(p.r, seg), at: [p.at[0], p.at[1], p.at[2] + 0.05], axis: 'z', k: p.k || 1, blur: true });
    }
    for (const q of a.rotors || []) { // rotors principaux (axe y)
      const Bd = new LY.Builder(), n = lod >= 1 ? q.n : Math.min(q.n, 3);
      for (let i = 0; i < n; i++) K.put(Bd, new THREE.BoxGeometry(q.w || 0.28, 0.04, q.R), i ? K.DARK : 0x5a3a2a, K.M(0, 0, 0, 0, i * 2 * PI / n, 0).multiply(K.M(0, 0, q.R / 2 + 0.3)));
      K.put(Bd, new THREE.CylinderGeometry(0.2, 0.26, 0.2, 10), K.CHROME, null);
      res.push({ g: Bd.mesh(P).geometry, at: q.at, axis: 'y', k: q.k || 1 });
      res.push({ g: new THREE.CircleGeometry(q.R + 0.3, seg).rotateX(-PI / 2), at: [q.at[0], q.at[1] + 0.02, q.at[2]], axis: 'y', k: q.k || 1, blur: true });
    }
    if (a.tailRotor) { // rotor anticouple (axe x)
      const q = a.tailRotor, Bd = new LY.Builder();
      for (const k of [0, PI]) K.put(Bd, new THREE.BoxGeometry(0.03, q.h, 0.1), K.DARK, K.M(0, 0, 0, k, 0, 0).multiply(K.M(0, q.h / 2, 0)));
      res.push({ g: Bd.mesh(P).geometry, at: q.at, axis: 'x', k: 1 });
      res.push({ g: new THREE.CircleGeometry(q.h, 14).rotateY(PI / 2), at: [q.at[0] + 0.03, q.at[1], q.at[2]], axis: 'x', k: 1, blur: true });
    }
    return res;
  };

  /* ---------- Avion à aile haute (tourisme, hydravions, ULM classique) ---------- */
  function hiwing(s, B_, Gl_, lod, K, id) {
    use(K, B_, Gl_, lod);
    const p = s.aero, a = s.accent, { r, hl, y, sp, ch } = p, zc = 0.3, zn = zc + hl, zt = zc - hl - hl * 1.1, wy = y + r * 1.0;
    e(0, y, zc, r, r * 1.1, hl, SENT);                                                   // fuselage
    t(0, y + r * 0.2, zt, r * 0.18, r * 0.9, hl * 1.2, SENT, -0.07);                      // cône de queue
    e(0, y - r * 0.12, zc, r * 1.02, r * 0.15, hl * 0.95, a);                             // liseré de livrée
    e(0, y - r * 0.05, zn - 0.05, r * 0.86, r * 0.86, r * 0.9, p.rad ? DARK : a);         // capot moteur
    if (p.rad) { for (let i = 0; i < (lod > 1 ? 9 : 5); i++) { const q = i * 2 * PI / (lod > 1 ? 9 : 5); e(Math.sin(q) * r * 0.74, y - r * 0.05 + Math.cos(q) * r * 0.74, zn + 0.1, 0.11 * r, 0.11 * r, 0.3 * r, CHROME); } } // cylindres du moteur en étoile
    else e(0, y - r * 0.28, zn + 0.28, r * 0.55, r * 0.3, 0.22, DARK);                    // entrée d'air
    gl(0, y + r * 0.62, zc + hl * 0.34, r * 0.82, r * 0.52, hl * 0.5);                    // pare-brise et verrière
    for (const sx of [-1, 1]) { gl(sx * r * 0.9, y + r * 0.35, zc - hl * 0.1, 0.05, r * 0.38, hl * 0.4); e(sx * r * 1.0, y + r * 0.1, zc + hl * 0.1, 0.02, r * 0.6, 0.02, DARK); } // vitres latérales et porte
    wing(sp, zc + hl * 0.5, ch, ch * 0.7, 0.2, wy, 0.12, SENT);                           // aile haute
    for (const sx of [-1, 1]) {
      const zs = zc + hl * 0.5 - ch * 0.45;
      rd([sx * r * 0.9, y - r * 0.35, zs + 0.2], [sx * sp * 0.55, wy, zs + 0.2], 0.05);   // mât avant (N)
      if (p.fl) rd([sx * r * 0.9, y - r * 0.35, zs - 0.5], [sx * sp * 0.55, wy, zs - 0.5], 0.04); // mât arrière
      e(sx * sp, wy + 0.05, zc + hl * 0.5 - 0.2 - ch * 0.4, 0.13, 0.08, ch * 0.4, a);   // saumon
      e(sx * sp * 0.78, wy + 0.04, zc + hl * 0.5 - ch * 0.82, sp * 0.2, 0.025, ch * 0.13, a); // aileron
      lamp(sx * sp, wy + 0.04, zc + hl * 0.5 - 0.5, sx < 0 ? TAILC : AMBER, 0.12);
    }
    lamp(0, wy + 0.1, zc + hl * 0.5 + 0.05, HEAD, 0.14);
    tail(sp * 0.36, zt + hl * 0.85, hl * 0.62, y + r * 0.22, SENT);                        // empennage horizontal
    fn([[zt + 0.25, y + r * 0.2], [zt + hl * 0.62, y + r * 0.2], [zt + hl * 0.3, y + r * 2.1], [zt + 0.02, y + r * 2.2]], 0, 0.09, a); // dérive
    lamp(0, y + r * 2.25, zt + 0.1, TAILC, 0.1);
    let feet;
    if (p.fl) { // flotteurs, mâts en N, traverses, échelle et gouvernail d'eau
      const fx = r * 1.7, fy = 0.4, fh = r * 0.42;
      for (const sx of [-1, 1]) {
        e(sx * fx, fy, zc - 0.1, r * 0.36, fh, hl * 1.15, SENT); e(sx * fx, fy + 0.04, zc + hl * 1.05, r * 0.26, fh * 0.9, 0.7, a); // flotteur + étrave
        e(sx * fx, fy - fh * 0.5, zc - 0.1, r * 0.2, 0.05, hl * 1.0, a);                  // quille
        for (const zz of [zc + hl * 0.55, zc - hl * 0.45]) { rd([sx * r * 0.7, y - r * 0.7, zz + 0.1], [sx * fx, fy + fh * 0.7, zz + 0.4], 0.05); rd([sx * r * 0.7, y - r * 0.7, zz + 0.1], [sx * fx, fy + fh * 0.7, zz - 0.3], 0.04); }
      }
      for (const zz of [zc + hl * 0.55, zc - hl * 0.45]) rd([-fx, fy + fh * 0.8, zz], [fx, fy + fh * 0.8, zz], 0.045);
      e(0, 0.5, zt + 0.1, 0.04, r * 0.4, 0.25, DARK);                                      // gouvernail d'eau
      if (lod > 0) { const lx = fx + r * 0.38, lz = zc - hl * 0.1; rd([lx, fy + fh, lz], [lx - 0.1, y - r * 0.4, lz], 0.03, CHROME); rd([lx, fy + fh, lz + 0.35], [lx - 0.1, y - r * 0.4, lz + 0.35], 0.03, CHROME); for (let k = 1; k < 4; k++) rd([lx, fy + fh + k * 0.28, lz], [lx, fy + fh + k * 0.28, lz + 0.35], 0.025, CHROME); } // échelle d'accès
    } else wheelLegs(s.gear.map((q) => [q[0], q[1]]), y - r * 0.6, s.wheelR);
    feet = pilot(-r * 0.36, y - r * 0.62, zc + hl * 0.3, p.pil);
    if (lod > 0) pilot(r * 0.36, y - r * 0.62, zc + hl * 0.3, { shirt: 0xb86a3a, cap: 0x8a5a32 });
    return out({ trails: [[-sp, wy, zc - 0.3], [sp, wy, zc - 0.3]], pilotFeet: [feet, y - r * 0.62],
      marks: reg(p.reg, r * 1.03, y + r * 0.15, zc - hl * 0.55, hl * 0.65) });
  }

  /* ---------- Avion à aile basse ou médiane (monomoteur, bimoteur, voltige) ---------- */
  function lowwing(s, B_, Gl_, lod, K, id) {
    use(K, B_, Gl_, lod);
    const p = s.aero, a = s.accent, { r, hl, y, sp, ch } = p, zc = 0.2, zn = zc + hl, zt = zc - hl - hl * 1.0, wy = y - r * (p.mid ? 0.2 : 0.7);
    e(0, y, zc, r, r * 1.05, hl, SENT);                                                  // fuselage
    t(0, y + r * 0.1, zt, r * 0.15, r * 0.88, hl * 1.1, SENT, -0.06);                     // cône de queue
    e(0, y - r * 0.15, zc, r * 1.02, r * 0.14, hl * 0.95, a);                             // liseré
    if (!p.twin) { e(0, y, zn - 0.05, r * 0.8, r * 0.8, r * 0.85, a); e(0, y - r * 0.3, zn + 0.1, r * 0.5, r * 0.3, 0.2, DARK); } // capot + entrée d'air
    else e(0, y, zn - 0.1, r * 0.6, r * 0.6, r * 0.7, a);                                // nez du bimoteur
    if (p.bub) gl(0, y + r * 0.8, zc + hl * 0.1, r * 0.72, r * 0.62, hl * 0.62);          // verrière bulle
    else { gl(0, y + r * 0.62, zc + hl * 0.25, r * 0.8, r * 0.5, hl * 0.5); for (const sx of [-1, 1]) gl(sx * r * 0.92, y + r * 0.3, zc - hl * 0.1, 0.05, r * 0.35, hl * 0.42); }
    wing(sp, zc + hl * 0.28, ch, ch * 0.62, p.sw || 0.15, wy, 0.13, SENT);                // aile
    for (const sx of [-1, 1]) {
      e(sx * sp, wy + 0.06, zc + hl * 0.28 - ch * 0.35, 0.1, 0.07, ch * 0.34, a);       // saumon
      e(sx * sp * 0.78, wy + 0.1, zc + hl * 0.28 - ch * 0.85, sp * 0.2, 0.025, ch * 0.14, a); // aileron
      lamp(sx * sp, wy + 0.07, zc + hl * 0.28 - 0.4, sx < 0 ? TAILC : AMBER, 0.12);
      if (p.stripe) sl([[sx * sp * 0.1, zc - 0.5], [sx * sp * 0.95, zc - 0.2], [sx * sp * 0.95, zc + 0.3], [sx * sp * 0.1, zc + 0.6]], wy + 0.135, 0.01, a); // bande de voltige
    }
    const props = [];
    if (p.twin) for (const sx of [-1, 1]) {                                              // nacelles moteurs
      const ex = sx * p.ex;
      t(ex, wy + 0.1, zc + hl * 0.28 - 1.8, r * 0.42, r * 0.5, 2.8, SENT); e(ex, wy + 0.1, zc + hl * 0.28 + 1.05, r * 0.5, r * 0.5, 0.5, a);
      e(ex, wy + 0.05, zc + hl * 0.28 + 1.4, 0.16, 0.16, 0.18, CHROME);
      if (lod > 0) rd([ex, wy - 0.3, zc + hl * 0.28 + 0.2], [ex, s.wheelR, zc + hl * 0.28 + 0.2], 0.05);
    }
    tail(sp * 0.36, zt + hl * 0.9, hl * 0.62, y + r * 0.3, SENT);
    fn([[zt + 0.25, y + r * 0.25], [zt + hl * 0.6, y + r * 0.25], [zt + hl * 0.28, y + r * (p.twin ? 2.4 : 2.2)], [zt + 0.02, y + r * (p.twin ? 2.5 : 2.3)]], 0, 0.09, a);
    lamp(0, y + r * 2.3, zt + 0.1, TAILC, 0.1); lamp(0, wy + 0.1, zc + hl * 0.28 + 0.4, HEAD, 0.14);
    wheelLegs(s.gear.map((q) => [q[0], q[1]]), y - r * 0.4, s.wheelR);
    if (p.tdrag) e(0, 0.5, zt + 0.5, 0.04, 0.3, 0.1, DARK);                              // béquille arrière
    const feet = pilot(0, y - r * 0.55, zc + hl * (p.bub ? 0.05 : 0.25), p.pil);
    if (!p.bub && lod > 0) pilot(r * 0.36, y - r * 0.55, zc + hl * 0.25, { shirt: 0xb86a3a, cap: 0x8a5a32 });
    return out({ trails: [[-sp, wy, zc - 0.3], [sp, wy, zc - 0.3]], pilotFeet: [feet, y - r * 0.55],
      marks: reg(p.reg, r * 1.03, y + r * 0.1, zc - hl * 0.6, hl * 0.6) });
  }

  /* ---------- Avion de ligne bimoteur (25 m) ---------- */
  function liner(s, B_, Gl_, lod, K) {
    use(K, B_, Gl_, lod);
    const a = s.accent, y = 3.2, r = 1.75;
    e(0, y, 2.5, r, r * 1.04, 11, SENT);                                                 // fuselage
    t(0, y + 0.45, -17.2, 0.35, r * 0.96, 10.5, SENT, -0.075);                             // cône arrière
    e(0, y + 0.1, 13.4, 1.15, 1.2, 1.6, SENT);                                           // nez
    e(0, y - 0.55, 2.5, r * 1.02, 0.22, 11, a);                                          // bande de livrée
    gl(0, y + 0.72, 13.15, 1.18, 0.5, 0.75);                                             // cockpit
    for (const sx of [-1, 1]) {
      e(sx * (r - 0.02), y + 0.35, 4.5, 0.05, 0.16, 8.2, GLASS);                         // hublots (bande)
      if (lod > 1) for (let z = -3.5; z < 11.5; z += 1.5) e(sx * (r + 0.01), y + 0.35, z, 0.02, 0.17, 0.13, 0xf4e2c8); // hublots
      e(sx * (r - 0.02), y + 0.35, 11.4, 0.05, 0.3, 0.2, DARK);                           // porte avant
    }
    wing(13, 4.8, 5.6, 2.1, 4.6, 1.95, 0.3, SENT);                                       // aile basse en flèche
    for (const sx of [-1, 1]) {
      e(sx * 13, 2.55, 0.2, 0.12, 0.7, 1.5, a);                                          // winglet
      e(sx * 5.2, 2.0, 3.2, 3.3, 0.12, 0.4, a);                                          // becs
      for (let k = 0; k < 2; k++) {                                                      // réacteurs sous l'aile
        const ex = sx * 5.2;
        t(ex, 1.1, 1.8, 0.78, 0.7, 3.4, SENT); e(ex, 1.1, 5.25, 0.78, 0.78, 0.45, CHROME); e(ex, 1.1, 5.4, 0.62, 0.62, 0.2, DARK);
        e(ex, 1.1, 1.8, 0.8, 0.12, 3.0, a); rd([ex, 1.9, 2.8], [ex, 1.7, 2.8], 0.12);
        break;
      }
      lamp(sx * 13, 2.2, 0.9, sx < 0 ? TAILC : 0x7fff9a, 0.2);
    }
    tail(5.4, -12.6, 3.4, 4.4, SENT);                                                    // empennage horizontal
    fn([[-14.6, 4.3], [-8.8, 4.5], [-12.2, 10.3], [-15.3, 10.4]], 0, 0.22, a);           // dérive
    lamp(0, 10.5, -15.2, 0xffffff, 0.22); lamp(0, y - 1.4, 13, HEAD, 0.25);
    for (const [x, z] of [[0, 10.6], [-2.1, -0.6], [2.1, -0.6]]) { rd([x * 0.6, 2.4, z], [x, 0.55, z], 0.1); if (x) rd([x * 0.5, 2.0, z + 0.4], [x, 0.9, z], 0.07); } // trains
    const feet = pilot(-0.6, y - 1.05, 12.35, { shirt: 0xf4e2c8, cap: 0x3a2c24, head: 0x3a2c24 });
    pilot(0.6, y - 1.05, 12.35, { shirt: 0xf4e2c8, cap: 0x3a2c24 });
    return out({ trails: [[-13, 2.5, 0.6], [13, 2.5, 0.6]], pilotFeet: [feet, y - 1.05],
      marks: reg(s.aero.reg, r * 1.0, y + 0.8, -2.5, 6.5, 0xf4e2c8) });
  }

  /* ---------- Jet d'affaires à moteurs arrière et empennage en T ---------- */
  function jetprive(s, B_, Gl_, lod, K) {
    use(K, B_, Gl_, lod);
    const a = s.accent, y = 1.9, r = 0.86;
    e(0, y, 1.0, r, r * 1.02, 4.6, SENT);                                                // fuselage
    e(0, y - 0.05, 5.5, 0.62, 0.62, 1.9, SENT);                                          // nez effilé
    t(0, y + 0.3, -8.2, 0.2, r * 0.95, 5.2, SENT, -0.1);                                   // cône arrière
    e(0, y - 0.3, 1.0, r * 1.02, 0.15, 4.6, a);
    gl(0, y + 0.42, 5.1, 0.6, 0.34, 0.85);                                               // cockpit
    for (const sx of [-1, 1]) e(sx * (r - 0.01), y + 0.22, 1.2, 0.04, 0.17, 3.6, GLASS);  // hublots
    wing(6.4, 1.8, 2.6, 1.1, 1.8, y - 0.55, 0.16, SENT);                                 // aile basse en flèche
    for (const sx of [-1, 1]) {
      e(sx * 6.4, y - 0.2, 0.15, 0.08, 0.38, 0.8, a);                                    // winglet
      t(sx * 1.35, y + 0.35, -7.4, 0.42, 0.45, 2.0, SENT); e(sx * 1.35, y + 0.35, -5.35, 0.43, 0.43, 0.3, CHROME); // réacteurs arrière
      t(sx * 1.05, y + 0.1, -6.6, 0.1, 0.1, 1.2, SENT, 0, -sx * 0.5);                    // pylônes
      lamp(sx * 6.4, y - 0.3, 0.3, sx < 0 ? TAILC : 0x7fff9a, 0.14);
    }
    fn([[-9.4, y + 0.2], [-6.0, y + 0.3], [-8.0, y + 3.2], [-9.6, y + 3.3]], 0, 0.14, a);   // dérive
    tail(2.0, -8.4, 1.4, y + 3.15, SENT);                                                // empennage en T
    lamp(0, y + 3.35, -9.6, TAILC, 0.14); lamp(0, y - 0.6, 6.3, HEAD, 0.18);
    for (const [x, z] of [[0, 4.4], [-1.0, -0.5], [1.0, -0.5]]) { rd([x * 0.6, y - 0.4, z], [x, s.wheelR, z], 0.06); }
    const feet = pilot(-0.3, y - 0.52, 4.6, { shirt: 0xf4e2c8, cap: 0x3a2c24 });
    return out({ trails: [[-6.4, y - 0.4, 0.6], [6.4, y - 0.4, 0.6]], pilotFeet: [feet, y - 0.52],
      marks: reg(s.aero.reg, r * 1.0, y + 0.2, -3.4, 2.6, 0x2a1a12) });
  }

  /* ---------- Biplan Stearman : moteur en étoile, haubans et câbles ---------- */
  function biplan(s, B_, Gl_, lod, K) {
    use(K, B_, Gl_, lod);
    const a = s.accent, wc = 0xe8782a;
    e(0, 1.25, -0.1, 0.5, 0.55, 2.2, SENT);                                              // fuselage
    t(0, 1.35, -4.2, 0.08, 0.42, 2.8, SENT, -0.1);                                        // cône arrière
    e(0, 1.2, 2.15, 0.62, 0.62, 0.55, DARK); e(0, 1.2, 2.45, 0.66, 0.66, 0.1, CHROME);    // carter et couronne du moteur
    for (let i = 0; i < (lod > 1 ? 9 : 5); i++) { const q = i * 2 * PI / (lod > 1 ? 9 : 5); e(Math.sin(q) * 0.5, 1.2 + Math.cos(q) * 0.5, 2.45, 0.12, 0.12, 0.34, CHROME); } // cylindres
    e(0, 1.55, 0.9, 0.5, 0.3, 0.55, a);                                                  // capot supérieur
    e(0, 1.62, -0.55, 0.32, 0.2, 0.5, DARK); e(0, 1.78, 0.5, 0.3, 0.12, 0.05, GLASS);      // cockpits ouverts + pare-brise
    gl(0, 1.78, 0.5, 0.32, 0.14, 0.04);
    wing(4.5, 0.95, 1.55, 1.3, 0, 2.55, 0.1, SENT);                                      // aile supérieure
    wing(4.3, 0.55, 1.4, 1.15, 0, 1.25, 0.1, SENT);                                      // aile inférieure (décalée)
    for (const sx of [-1, 1]) {
      e(sx * 4.5, 2.58, 0.3, 0.12, 0.07, 0.62, a); e(sx * 4.3, 1.28, -0.05, 0.11, 0.07, 0.55, a); // saumons
      for (const xx of [1.65, 3.7]) { rd([sx * xx, 2.55, 0.65], [sx * xx, 1.3, 0.3], 0.05); rd([sx * xx, 2.55, -0.2], [sx * xx, 1.3, -0.35], 0.05); } // mâts d'entreplan
      rd([sx * 0.35, 1.6, 0.7], [sx * 1.65, 2.55, 0.65], 0.04); rd([sx * 0.35, 1.6, 0], [sx * 1.65, 2.55, -0.2], 0.04); // mâts de cabane
      if (lod > 0) { rd([sx * 1.65, 2.55, 0.65], [sx * 3.7, 1.3, 0.3], 0.015, DARK); rd([sx * 1.65, 1.3, 0.3], [sx * 3.7, 2.55, 0.65], 0.015, DARK); rd([sx * 3.7, 2.55, 0.65], [sx * 4.4, 1.3, 0.3], 0.015, DARK); } // câbles de flèche
      lamp(sx * 4.5, 2.6, 0.2, sx < 0 ? TAILC : AMBER, 0.12);
      rd([sx * 0.4, 1.0, 0.9], [sx * 0.9, s.wheelR, 0.9], 0.06); e(sx * 0.9, 0.7, 0.9, 0.04, 0.4, 0.4, a); // jambes de train et carénages
    }
    rd([-0.9, s.wheelR, 0.9], [0.9, s.wheelR, 0.9], 0.04);
    tail(1.5, -2.5, 1.2, 1.75, SENT);
    fn([[-3.7, 1.4], [-2.6, 1.5], [-3.05, 2.8], [-3.6, 2.85]], 0, 0.08, a);              // dérive
    lamp(0, 2.88, -3.6, TAILC, 0.1); rd([0, 1.2, -3.5], [0, 0.35, -3.7], 0.05);
    const feet = pilot(0, 0.88, -0.58, { shirt: 0xf4e2c8, cap: 0x6a3a22, head: 0x6a3a22 });
    return out({ trails: [[-4.5, 2.6, 0.3], [4.5, 2.6, 0.3]], pilotFeet: [feet, 0.88],
      marks: reg(s.aero.reg, 0.52, 1.35, -1.9, 1.5, 0xf4e2c8) });
  }

  /* ---------- Planeur : fuselage fin, longue aile, verrière, monoroue ---------- */
  function planeur(s, B_, Gl_, lod, K) {
    use(K, B_, Gl_, lod);
    const a = s.accent;
    e(0, 0.95, 0.9, 0.36, 0.42, 1.55, SENT);                                             // nez et habitacle
    t(0, 1.0, -6.6, 0.07, 0.3, 6.2, SENT, -0.03);                                         // poutre arrière fine
    gl(0, 1.3, 1.0, 0.3, 0.26, 1.15);                                                    // verrière
    e(0, 0.78, 0.9, 0.37, 0.1, 1.5, a);
    wing(7.6, 0.5, 1.1, 0.4, 0.15, 1.18, 0.07, SENT);                                    // aile très allongée
    for (const sx of [-1, 1]) {
      e(sx * 7.6, 1.3, 0.1, 0.06, 0.14, 0.3, a); lamp(sx * 7.6, 1.2, 0.1, sx < 0 ? TAILC : AMBER, 0.1);
      sl([[sx * 3.2, -0.2], [sx * 7.2, -0.1], [sx * 7.2, 0.05], [sx * 3.2, -0.1]], 1.255, 0.01, a); // aérofreins / ailerons
    }
    tail(1.4, -6.4, 0.7, 2.65, SENT);                                                    // empennage en T
    fn([[-7.3, 1.1], [-6.0, 1.15], [-6.4, 2.55], [-7.0, 2.6]], 0, 0.06, a);
    rd([0, 0.6, 2.2], [0, 0.45, 2.45], 0.05); e(0, 0.5, 2.2, 0.03, 0.03, 0.4, DARK);     // patin avant
    rd([0, 0.9, -0.5], [0, 0.3, -0.5], 0.05); rd([0, 0.9, -6.7], [0, 0.8, -6.95], 0.03);  // monoroue et béquille
    rd([-7.6, 1.25, 0.1], [-7.6, 0.9, 0.1], 0.02);
    const feet = pilot(0, 0.62, 0.72, { shirt: 0xb86a3a, cap: 0xf4e2c8 });
    return out({ trails: [[-7.6, 1.3, 0.1], [7.6, 1.3, 0.1]], pilotFeet: [feet, 0.62],
      marks: reg(s.aero.reg, 0.33, 0.95, -2.8, 1.4, 0x2a1a12) });
  }

  /* ---------- Hélicoptère léger à patins (reportage, police, SAMU, VIP, militaire) ---------- */
  function heli(s, B_, Gl_, lod, K) {
    use(K, B_, Gl_, lod);
    const p = s.aero, a = s.accent, k = p.k, y = 1.45 * k;
    e(0, y, 0.3, 1.0 * k, 0.95 * k, 1.55 * k, SENT);                                      // cabine
    gl(0, y + 0.1, 1.25 * k, 0.9 * k, 0.8 * k, 0.9 * k);                                  // bulle vitrée
    for (const sx of [-1, 1]) gl(sx * 0.98 * k, y + 0.25, 0.1, 0.04, 0.4 * k, 0.8 * k);  // vitres latérales
    e(0, y + 0.95 * k, -0.1, 0.62 * k, 0.34 * k, 1.1 * k, p.cowl == null ? TRIM : p.cowl); // capot turbine
    t(0, y + 0.2, -p.boom - 0.3, 0.1, 0.32 * k, p.boom + 0.4, SENT, -0.05);                // poutre de queue
    e(0, y - 0.45 * k, 0.3, 1.0 * k, 0.1, 1.5 * k, a);                                    // bandeau de livrée
    t(0, y + 1.2 * k, 0.3, 0.1, 0.1, 0.5, DARK, PI / 2);                                  // mât rotor
    fn([[-p.boom - 0.15, y + 0.2], [-p.boom + 0.5, y + 0.3], [-p.boom + 0.2, y + 1.15 * k + 0.3], [-p.boom - 0.2, y + 1.25 * k + 0.3]], 0, 0.08, a); // dérive
    tail(0.85, -p.boom + 0.7, 0.5, y + 0.35, SENT);                                      // stabilisateur
    for (const sx of [-1, 1]) {                                                          // patins
      t(sx * 0.9 * k, 0.1, 0.3 - 1.5 * k, 0.05, 0.05, 3.0 * k, CHROME);
      e(sx * 0.9 * k, 0.2, 0.3 + 1.55 * k, 0.05, 0.11, 0.14, CHROME);
      rd([sx * 0.9 * k, 0.1, 0.3 + 0.7 * k], [sx * 0.6 * k, y - 0.55 * k, 0.3 + 0.6 * k], 0.045);
      rd([sx * 0.9 * k, 0.1, 0.3 - 0.7 * k], [sx * 0.6 * k, y - 0.55 * k, 0.3 - 0.6 * k], 0.045);
      if (lod > 0) e(sx * 1.02 * k, 0.5 * k, 0.4, 0.04, 0.03, 0.3, DARK);                // marchepied
    }
    lamp(0, y + 1.3 * k + 0.3, -p.boom - 0.2, TAILC, 0.12); lamp(0, y - 0.45 * k, 1.85 * k, HEAD, 0.2); lamp(0, y + 0.7 * k, -0.9, 0xffffff, 0.1);
    const marks = [];
    let feet;
    if (p.kind === 'news') {                                                             // AS350 reportage : porte ouverte, caméraman, nacelle caméra
      e(0.99 * k, y + 0.1, -0.35, 0.03, 0.42 * k, 0.55, DARK);                           // porte coulissante ouverte
      e(0, y - 0.8 * k, 1.45 * k, 0.2, 0.2, 0.22, DARK); gl(0, y - 0.82 * k, 1.58 * k, 0.1, 0.1, 0.08); // boule gyrostabilisée
      pilot(-0.38 * k, y - 0.72 * k, 0.75, { shirt: 0xe8d8c0, cap: 0x2a1c14, head: 0x2a1c14 });
      feet = y - 0.72 * k;
      if (lod > 0) { pilot(0.42 * k, y - 0.72 * k, -0.2, { shirt: 0xc8462a, cap: 0x2a1c14 }); e(0.7 * k, y + 0.12, 0.28, 0.14, 0.12, 0.22, DARK); t(0.7 * k, y + 0.12, 0.38, 0.05, 0.08, 0.3, DARK); } // cameraman et sa caméra
      marks.push({ t: p.reg, c: 0xf4e2c8, w: 1.6, h: 0.38, p: [0, y + 0.98 * k + 0.38 * k, -0.1], rx: -PI / 2 });
    } else if (p.kind === 'police') {
      e(0, y + 1.0 * k, 0.9, 0.42, 0.06, 0.22, DARK); lamp(-0.3, y + 1.06 * k, 0.9, TAILC, 0.18); lamp(0.3, y + 1.06 * k, 0.9, 0x6aa8ff && 0xffb347, 0.18); // rampe lumineuse
      e(0.75 * k, y - 0.8 * k, 1.1 * k, 0.17, 0.17, 0.3, DARK); lamp(0.75 * k, y - 0.82 * k, 1.38 * k, HEAD, 0.2); // projecteur
      feet = pilot(-0.38 * k, y - 0.72 * k, 0.75, { shirt: 0x3a2c24, cap: 0x3a2c24, head: 0x3a2c24 });
      if (lod > 0) pilot(0.38 * k, y - 0.72 * k, 0.75, { shirt: 0x3a2c24, cap: 0xf4e2c8 });
      for (const sx of [-1, 1]) e(sx * 1.0 * k, y - 0.1, 0.3, 0.03, 0.1, 0.9, 0xf4e2c8); // damier du flanc (simplifié)
      marks.push(...reg('POLICE', 0.36, y + 0.55, -p.boom * 0.45, 2.2, 0xf4e2c8).map((q) => Object.assign(q, { p: [q.p[0] > 0 ? 0.33 : -0.33, y + 0.3, q.p[2]] })));
    } else if (p.kind === 'samu') {
      lamp(0, y + 1.05 * k, 0.9, TAILC, 0.2);                                            // feu à éclats
      for (const sx of [-1, 1]) { e(sx * 1.0 * k, y - 0.12, 0.3, 0.03, 0.34, 0.6, 0xc8462a); e(sx * 1.01 * k, y - 0.12, 0.3, 0.03, 0.09, 0.3, 0xf4e2c8); e(sx * 1.01 * k, y - 0.12, 0.3, 0.03, 0.3, 0.09, 0xf4e2c8); } // croix rouge
      e(0, y + 0.1, -1.1 * k, 0.9 * k, 0.8 * k, 0.1, a);                                 // hayon arrière
      feet = pilot(-0.38 * k, y - 0.72 * k, 0.75, { shirt: 0xe8782a, cap: 0xf4e2c8 });
      if (lod > 0) pilot(0.38 * k, y - 0.72 * k, 0.75, { shirt: 0xc8462a, cap: 0xf4e2c8 });
      marks.push(...reg('SAMU', 0.36, y + 0.35, -p.boom * 0.4, 2.0, 0xc8462a).map((q) => Object.assign(q, { p: [q.p[0] > 0 ? 0.33 : -0.33, y + 0.3, q.p[2]] })));
    } else if (p.kind === 'mil') {
      for (const sx of [-1, 1]) {                                                        // ailettes d'emport avec nacelles
        sl([[sx * 0.9, 0.2], [sx * 2.6, 0.1], [sx * 2.6, -0.45], [sx * 0.9, -0.6]], y + 0.05, 0.06, SENT);
        t(sx * 2.1, y - 0.18, -0.55, 0.16, 0.17, 1.3, DARK); e(sx * 2.1, y - 0.18, 0.78, 0.16, 0.16, 0.2, TRIM);
        rd([sx * 2.1, y + 0.05, 0], [sx * 2.1, y - 0.1, 0], 0.04);
        t(sx * 0.5, y + 1.18 * k, -0.9, 0.18, 0.2, 0.9, DARK);                           // échappement filtré
      }
      lamp(-2.6, y + 0.12, 0.1, TAILC, 0.12); lamp(2.6, y + 0.12, 0.1, AMBER, 0.12);
      feet = pilot(-0.38 * k, y - 0.72 * k, 0.75, { shirt: 0x6a6a3a, cap: 0x4a4a28, head: 0x4a4a28 });
      if (lod > 0) pilot(0.38 * k, y - 0.72 * k, 0.75, { shirt: 0x6a6a3a, cap: 0x4a4a28 });
      marks.push(...reg(p.reg, 0.36, y + 0.25, -p.boom * 0.45, 1.2, 0x2a1a12).map((q) => Object.assign(q, { p: [q.p[0] > 0 ? 0.33 : -0.33, y + 0.3, q.p[2]] })));
    } else {                                                                             // taxi / VIP : verre fumé, filets dorés, roues sur patins
      e(0, y - 0.18, 0.3, 1.02 * k, 0.05, 1.5 * k, 0xd8b48a);
      for (const sx of [-1, 1]) { gl(sx * 0.99 * k, y + 0.1, -0.5, 0.04, 0.4 * k, 0.55); e(sx * 0.7 * k, y + 0.75 * k, 0.3, 0.04, 0.05, 1.3, CHROME); }
      feet = pilot(-0.38 * k, y - 0.72 * k, 0.75, { shirt: 0xf4e2c8, cap: 0x2a1c14, head: 0x2a1c14 });
      if (lod > 0) pilot(0.4 * k, y - 0.72 * k, -0.65, { shirt: 0xb86a3a, cap: 0x8a5a32 });
      marks.push(...reg(p.reg, 0.36, y + 0.25, -p.boom * 0.45, 1.3, 0xf4e2c8).map((q) => Object.assign(q, { p: [q.p[0] > 0 ? 0.33 : -0.33, y + 0.3, q.p[2]] })));
    }
    return out({ pilotFeet: [feet, y - 0.72 * k], marks });
  }

  /* ---------- Petit hélicoptère type Robinson : cabine en goutte, queue grêle, rotor à deux pales ---------- */
  function robinson(s, B_, Gl_, lod, K) {
    use(K, B_, Gl_, lod);
    const a = s.accent, y = 1.3;
    e(0, y, 0.45, 0.78, 0.82, 1.3, SENT);                                                // cabine
    gl(0, y + 0.1, 1.05, 0.7, 0.7, 0.8);                                                 // bulle
    for (const sx of [-1, 1]) gl(sx * 0.77, y + 0.2, 0.2, 0.04, 0.36, 0.55);
    e(0, y + 0.75, -0.55, 0.38, 0.32, 0.7, TRIM);                                         // capot
    t(0, y + 0.45, -3.9, 0.07, 0.26, 3.6, SENT, 0.04);                                    // poutre effilée montante
    e(0, y - 0.38, 0.45, 0.8, 0.07, 1.25, a);
    rd([0, y + 0.8, -0.2], [0, y + 1.5, -0.2], 0.08, DARK); e(0, y + 1.5, -0.2, 0.12, 0.05, 0.12, CHROME); // mât
    fn([[-3.9, y + 0.7], [-3.4, y + 0.72], [-3.65, y + 1.5], [-3.95, y + 1.55]], 0, 0.06, a); // dérive
    tail(0.5, -3.1, 0.35, y + 0.55, SENT);
    for (const sx of [-1, 1]) {                                                          // patins hauts
      t(sx * 0.82, 0.12, -0.9, 0.04, 0.04, 2.3, CHROME); e(sx * 0.82, 0.22, 1.45, 0.04, 0.09, 0.12, CHROME);
      rd([sx * 0.82, 0.12, 0.5], [sx * 0.5, y - 0.4, 0.5], 0.04); rd([sx * 0.82, 0.12, -0.5], [sx * 0.5, y - 0.4, -0.5], 0.04);
    }
    lamp(0, y + 1.55, -3.95, TAILC, 0.1); lamp(0, y - 0.3, 1.45, HEAD, 0.16);
    const feet = pilot(-0.3, y - 0.62, 0.55, { shirt: 0xb86a3a, cap: 0xf4e2c8 });
    if (lod > 0) pilot(0.3, y - 0.62, 0.55, { shirt: 0xe8d8c0, cap: 0xf4e2c8 });
    return out({ pilotFeet: [feet, y - 0.62], marks: reg(s.aero.reg, 0.8, y + 0.15, -1.2, 1.1, 0x2a1a12).map((q) => Object.assign(q, { p: [q.p[0] * 0.98, y + 0.3, -2.2], w: 1.1 })) });
  }

  /* ---------- Hélicoptère de transport lourd (rotor unique de 9 m) ---------- */
  function cargo(s, B_, Gl_, lod, K) {
    use(K, B_, Gl_, lod);
    const a = s.accent, y = 2.7;
    e(0, y, -0.5, 1.75, 1.85, 5.6, SENT);                                                // soute
    e(0, y + 0.2, 5.6, 1.4, 1.35, 1.7, SENT);                                            // nez
    gl(0, y + 0.6, 6.2, 1.3, 0.75, 1.0);                                                 // cockpit
    for (const sx of [-1, 1]) { gl(sx * 1.6, y + 0.7, 5.2, 0.04, 0.42, 0.65); e(sx * 1.78, y - 0.2, 0.5, 0.04, 0.8, 0.9, a); } // vitres + porte coulissante
    t(0, y + 0.6, -10.5, 0.4, 1.0, 5.4, SENT, -0.05);                                      // arrière relevé
    sl([[-1.2, -5.0], [1.2, -5.0], [1.0, -6.3], [-1.0, -6.3]], y - 1.5, 0.08, a);         // rampe de chargement
    e(0, y + 1.9, 0.5, 1.15, 0.55, 2.3, TRIM);                                           // boîte de transmission
    for (const sx of [-1, 1]) { e(sx * 1.0, y + 1.95, -0.9, 0.45, 0.4, 1.4, SENT); t(sx * 1.0, y + 1.95, -2.4, 0.2, 0.26, 0.7, DARK); } // turbines + échappements
    t(0, y + 2.4, 0.5, 0.2, 0.2, 0.5, DARK, PI / 2);
    fn([[-14.0, y + 1.6], [-11.6, y + 1.7], [-12.4, y + 5.0], [-14.2, y + 5.1]], 0, 0.18, a); // dérive de queue
    lamp(0, y + 5.15, -14.1, TAILC, 0.18); lamp(0, y - 0.6, 6.9, HEAD, 0.24);
    for (const sx of [-1, 1]) {                                                          // sponsons et roues
      e(sx * 1.9, y - 1.25, 0.4, 0.38, 0.5, 3.0, a);
      rd([sx * 1.9, y - 1.3, 3.0], [sx * 1.9, s.wheelR, 3.0], 0.09); rd([sx * 1.9, y - 1.3, -1.4], [sx * 1.9, s.wheelR, -1.4], 0.09);
    }
    rd([0, y - 1.8, 4.6], [0, s.wheelR, 5.2], 0.09);
    rd([0, y - 1.9, 0.4], [0, y - 3.0 * 0.5, 0.4], 0.04, DARK);                          // câble de crochet
    const feet = pilot(-0.6, y - 0.95, 5.8, { shirt: 0xe8782a, cap: 0xf4e2c8, head: 0x3a2c24 });
    pilot(0.6, y - 0.95, 5.8, { shirt: 0xe8782a, cap: 0xf4e2c8 });
    return out({ pilotFeet: [feet, y - 0.95], marks: reg(s.aero.reg, 1.8, y + 0.4, -3.4, 3.4, 0xf4e2c8) });
  }

  /* ---------- Hélicoptère à rotors en tandem (type Chinook) ---------- */
  function tandem(s, B_, Gl_, lod, K) {
    use(K, B_, Gl_, lod);
    const a = s.accent, y = 2.55;
    e(0, y, 0, 1.6, 1.7, 7.2, SENT);                                                     // fuselage
    e(0, y + 0.1, 6.9, 1.35, 1.35, 1.7, SENT);                                           // nez
    gl(0, y + 0.55, 7.6, 1.25, 0.75, 1.0);                                               // cockpit
    for (const sx of [-1, 1]) { gl(sx * 1.45, y + 0.6, 6.2, 0.04, 0.45, 0.7); e(sx * 1.62, y - 0.25, 2.2, 0.04, 0.8, 0.9, a); for (let z = -2; z < 4; z += 1.4) lamp(sx * 1.62, y + 0.2, z, 0xffd9a0, 0.14); } // vitres, porte, hublots
    e(0, y + 1.05, -6.4, 0.9, 1.7, 1.8, SENT);                                           // pylône arrière
    e(0, y + 2.6, -6.4, 0.85, 0.5, 1.5, TRIM);                                           // moteurs arrière
    e(0, y + 1.8, 5.2, 0.6, 0.3, 0.9, TRIM);                                             // pylône avant
    sl([[-1.1, -6.8], [1.1, -6.8], [0.9, -8.1], [-0.9, -8.1]], y - 1.6, 0.08, a);         // rampe
    e(0, y - 0.55, 0, 1.62, 0.12, 7.0, a);                                               // bande de livrée
    for (const sx of [-1, 1]) {                                                          // carénages-sponsons et roues
      e(sx * 1.55, y - 1.25, 0.8, 0.4, 0.52, 3.8, a);
      rd([sx * 1.55, y - 1.4, 4.3], [sx * 1.3, s.wheelR, 4.4], 0.08); rd([sx * 1.55, y - 1.4, -3.9], [sx * 1.3, s.wheelR, -4.0], 0.08);
    }
    lamp(0, y + 3.2, -7.0, TAILC, 0.18); lamp(0, y - 0.7, 8.5, HEAD, 0.22); lamp(-1.6, y, 2.0, TAILC, 0.14); lamp(1.6, y, 2.0, AMBER, 0.14);
    const feet = pilot(-0.6, y - 0.9, 7.1, { shirt: 0xe8782a, cap: 0xf4e2c8, head: 0x3a2c24 });
    pilot(0.6, y - 0.9, 7.1, { shirt: 0xe8782a, cap: 0xf4e2c8 });
    return out({ pilotFeet: [feet, y - 0.9], marks: reg(s.aero.reg, 1.64, y + 0.5, -3.2, 2.8, 0x2a1a12) });
  }

  /* ---------- Fiches des aéronefs (données + registre) ---------- */
  const PL = { kind: 'plane', air: true, reverse: 3, brake: 12, grip: 8, drift: 3, boost: 1.3, spinK: 55 };
  const HE = { kind: 'heli', air: true, accel: 3, maxSpeed: 4, reverse: 2, brake: 10, grip: 9, drift: 3, steer: 1.6, boost: 1.2 };
  const tri = (zn, xm, zm) => [[0, zn, true], [-xm, zm, false], [xm, zm, false]];
  const plane = (o) => Object.assign({}, PL, { steer: 1.4, ground: 1 }, o);
  const SPECS = {
    liner: plane({ model: 'liner', name: 'Cormoran · avion de ligne', color: 0xf4e2c8, accent: 0xd8642a, len: 31, wid: 4, hgt: 8, wheelbase: 11, track: 4.2, wheelR: 0.55, accel: 7, maxSpeed: 52, camDist: 34, camH: 8, price: 0, stars: 3, span: 26,
      gear: tri(10.6, 2.1, -0.6), spinK: 0, aero: { reg: 'F-LYNR' }, flight: { plane: true, vr: 30, vmin: 26, hover: 0, climb: 11, accel: 7, maxSpeed: 90, grip: 3, turn: 0.55, maxAlt: 300, lanes: [] } }),
    jetprive: plane({ model: 'jetprive', name: 'Faucon · jet d’affaires', color: 0xe8d8c0, accent: 0x8a3a1e, len: 15, wid: 2.6, hgt: 5, wheelbase: 4.9, track: 2.0, wheelR: 0.32, accel: 11, maxSpeed: 60, camDist: 20, camH: 5, price: 0, stars: 3, span: 13,
      gear: tri(4.4, 1.0, -0.5), spinK: 0, aero: { reg: 'F-LYJP' }, flight: { plane: true, vr: 26, vmin: 22, hover: 0, climb: 15, accel: 11, maxSpeed: 100, grip: 3, turn: 0.75, maxAlt: 320, lanes: [] } }),
    monomoteur: plane({ model: 'monomoteur', name: 'Pivert · monomoteur', color: 0xf0d8a8, accent: 0xc8462a, len: 8, wid: 2.2, hgt: 2.8, wheelbase: 2.5, track: 2.3, wheelR: 0.3, accel: 9, maxSpeed: 44, camDist: 14, camH: 3.4, price: 0, stars: 2, span: 10,
      gear: tri(2.3, 1.1, -0.1), aero: { r: 0.58, hl: 2.3, y: 1.2, sp: 4.9, ch: 1.5, reg: 'F-LYPV', props: [{ at: [0, 1.2, 3.0], r: 0.95, n: 2 }] },
      flight: { plane: true, vr: 22, vmin: 20, hover: 0, climb: 13, accel: 9, maxSpeed: 74, grip: 3, turn: 0.95, maxAlt: 260, lanes: [] } }),
    bimoteur: plane({ model: 'bimoteur', name: 'Tandem · bimoteur', color: 0xe8dcc8, accent: 0x8a3a1e, len: 10.5, wid: 2.6, hgt: 3.2, wheelbase: 3.0, track: 3.8, wheelR: 0.3, accel: 10, maxSpeed: 50, camDist: 17, camH: 4, price: 0, stars: 3, span: 12,
      gear: tri(2.9, 1.9, 0.1), aero: { r: 0.68, hl: 2.9, y: 1.35, sp: 5.9, ch: 1.8, twin: true, ex: 2.3, reg: 'F-LYBM',
        props: [{ at: [-2.3, 1.45, 4.35], r: 1.0, n: 3 }, { at: [2.3, 1.45, 4.35], r: 1.0, n: 3 }] },
      flight: { plane: true, vr: 24, vmin: 21, hover: 0, climb: 14, accel: 10, maxSpeed: 82, grip: 3, turn: 0.85, maxAlt: 300, lanes: [] } }),
    biplan: plane({ model: 'biplan', name: 'Bidule · biplan', color: 0xe8782a, accent: 0xf4e2c8, len: 7.6, wid: 2.2, hgt: 3.2, wheelbase: 3.4, track: 1.8, wheelR: 0.3, accel: 8, maxSpeed: 36, camDist: 13, camH: 3.2, price: 0, stars: 2, span: 9,
      gear: [[-0.9, 0.9, false], [0.9, 0.9, false], [0, -3.7, false]], aero: { reg: 'F-LYBI', props: [{ at: [0, 1.2, 2.6], r: 1.05, n: 2 }] },
      flight: { plane: true, vr: 18, vmin: 16, hover: 0, climb: 12, accel: 8, maxSpeed: 56, grip: 3, turn: 1.3, maxAlt: 220, lanes: [] } }),
    beaver: plane({ model: 'beaver', name: 'Castor · hydravion à flotteurs', color: 0xc8462a, accent: 0xf4e2c8, len: 10.4, wid: 3.4, hgt: 3.8, wheelbase: 3.4, track: 3.0, wheelR: 0.3, accel: 8, maxSpeed: 34, camDist: 16, camH: 4, price: 0, stars: 2, span: 13,
      gear: [], aero: { r: 0.9, hl: 3.2, y: 2.05, sp: 6.6, ch: 2.0, fl: true, rad: true, reg: 'C-LYCB', props: [{ at: [0, 2.0, 4.35], r: 1.2, n: 3 }] },
      flight: { plane: true, float: true, vr: 20, vmin: 18, hover: 0, climb: 12, accel: 8, maxSpeed: 62, grip: 3, turn: 0.85, maxAlt: 260, lanes: [] } }),
    cessnaflot: plane({ model: 'cessnaflot', name: 'Mouette · Cessna à flotteurs', color: 0xf4e2c8, accent: 0xe08a2e, len: 7.8, wid: 3.0, hgt: 3.2, wheelbase: 2.5, track: 2.8, wheelR: 0.3, accel: 8, maxSpeed: 32, camDist: 14, camH: 3.6, price: 0, stars: 2, span: 11,
      gear: [], aero: { r: 0.66, hl: 2.4, y: 1.75, sp: 5.4, ch: 1.5, fl: true, reg: 'F-LYMO', props: [{ at: [0, 1.7, 3.4], r: 0.95, n: 2 }] },
      flight: { plane: true, float: true, vr: 19, vmin: 17, hover: 0, climb: 12, accel: 8, maxSpeed: 62, grip: 3, turn: 0.9, maxAlt: 260, lanes: [] } }),
    planeur: plane({ model: 'planeur', name: 'Thermique · planeur', color: 0xf4ead8, accent: 0xd8642a, len: 9, wid: 2.2, hgt: 2.2, wheelbase: 0.1, track: 0.1, wheelR: 0.24, accel: 5, maxSpeed: 30, camDist: 14, camH: 3, price: 0, stars: 1, span: 15, spinK: 0,
      gear: [[0, -0.5, true]], aero: { reg: 'F-CLYP' },
      flight: { plane: true, vr: 14, vmin: 12, hover: 0, climb: 9, accel: 6, maxSpeed: 56, grip: 3, turn: 1.0, maxAlt: 320, lanes: [] } }),
    voltige: plane({ model: 'voltige', name: 'Fusée · avion de voltige', color: 0xf2b84a, accent: 0xc8462a, len: 7, wid: 2.0, hgt: 2.6, wheelbase: 2.6, track: 2.2, wheelR: 0.28, accel: 12, maxSpeed: 50, camDist: 12, camH: 3, price: 0, stars: 3, span: 8,
      gear: [[-1.0, 0.7, false], [1.0, 0.7, false], [0, -3.2, false]], aero: { r: 0.52, hl: 2.1, y: 1.15, sp: 3.9, ch: 1.5, mid: true, bub: true, tdrag: true, stripe: true, sw: 0.1, reg: 'F-LYVX', props: [{ at: [0, 1.15, 2.95], r: 0.95, n: 3 }] },
      flight: { plane: true, vr: 18, vmin: 15, hover: 0, climb: 17, accel: 12, maxSpeed: 86, grip: 3, turn: 1.8, maxAlt: 260, lanes: [] } }),
    c42: plane({ model: 'c42', name: 'Criquet · ULM classique', color: 0xe8a25a, accent: 0x8a3a1e, len: 6.2, wid: 2.0, hgt: 2.6, wheelbase: 1.9, track: 1.9, wheelR: 0.24, accel: 6, maxSpeed: 28, camDist: 11, camH: 3, price: 0, stars: 1, span: 9, spinK: 50,
      gear: tri(1.7, 0.95, -0.1), aero: { r: 0.5, hl: 1.8, y: 1.05, sp: 4.3, ch: 1.2, reg: '12-LY', props: [{ at: [0, 1.0, 2.55], r: 0.8, n: 2 }] },
      flight: { plane: true, vr: 12, vmin: 10, hover: 0, climb: 8, accel: 6, maxSpeed: 38, grip: 3, turn: 1.1, maxAlt: 180, lanes: [] } }),
  };
  const heli_ = (o) => Object.assign({}, HE, o);
  Object.assign(SPECS, {
    heliNews: heli_({ model: 'heliNews', name: 'Scoop · hélico reportage', color: 0xf4e2c8, accent: 0xc82a1e, len: 7.4, wid: 2.0, hgt: 3, wheelbase: 2.4, track: 1.8, wheelR: 0.3, camDist: 12, camH: 3, price: 0, stars: 3, gear: [],
      aero: { kind: 'news', k: 1, boom: 3.9, reg: 'F-HLYN', cowl: DARKC(), rotors: [{ at: [0, 2.75, 0.3], R: 5.1, n: 3 }], tailRotor: { at: [0.16, 2.2, -4.3], h: 0.65 } },
      flight: { hover: 0.05, climb: 9, accel: 12, maxSpeed: 46, grip: 2.2, turn: 1.4, maxAlt: 200, lanes: [] } }),
    heliPolice: heli_({ model: 'heliPolice', name: 'Vigie · hélico de police', color: 0x3a2c24, accent: 0xe8d8c0, len: 7.4, wid: 2.0, hgt: 3, wheelbase: 2.4, track: 1.8, wheelR: 0.3, camDist: 12, camH: 3, price: 0, stars: 3, gear: [],
      aero: { kind: 'police', k: 1, boom: 3.9, rotors: [{ at: [0, 2.75, 0.3], R: 5.0, n: 4 }], tailRotor: { at: [0.16, 2.2, -4.3], h: 0.65 } },
      flight: { hover: 0.05, climb: 10, accel: 13, maxSpeed: 52, grip: 2.2, turn: 1.5, maxAlt: 200, lanes: [] } }),
    heliSamu: heli_({ model: 'heliSamu', name: 'Secours · hélico SAMU', color: 0xf4c030, accent: 0xc82a1e, len: 7.8, wid: 2.1, hgt: 3.1, wheelbase: 2.6, track: 1.9, wheelR: 0.3, camDist: 13, camH: 3.2, price: 0, stars: 3, gear: [],
      aero: { kind: 'samu', k: 1.08, boom: 4.1, rotors: [{ at: [0, 2.95, 0.3], R: 5.4, n: 4 }], tailRotor: { at: [0.16, 2.35, -4.5], h: 0.7 } },
      flight: { hover: 0.05, climb: 9, accel: 12, maxSpeed: 48, grip: 2.2, turn: 1.4, maxAlt: 200, lanes: [] } }),
    heliMil: heli_({ model: 'heliMil', name: 'Faucon noir · hélico militaire', color: 0x7a6a3c, accent: 0x3a2c24, len: 8.2, wid: 2.2, hgt: 3.2, wheelbase: 2.8, track: 2.0, wheelR: 0.3, camDist: 13, camH: 3.2, price: 0, stars: 4, gear: [],
      aero: { kind: 'mil', k: 1.1, boom: 4.4, reg: 'AE-12', cowl: 0x4a4a28, rotors: [{ at: [0, 3.1, 0.3], R: 5.6, n: 4 }], tailRotor: { at: [0.16, 2.5, -4.8], h: 0.75 } },
      flight: { hover: 0.05, climb: 11, accel: 14, maxSpeed: 58, grip: 2.2, turn: 1.5, maxAlt: 220, lanes: [] } }),
    heliVip: heli_({ model: 'heliVip', name: 'Salon · hélico taxi VIP', color: 0xe8c890, accent: 0x8a5a2a, len: 7.6, wid: 2.1, hgt: 3, wheelbase: 2.5, track: 1.8, wheelR: 0.3, camDist: 12, camH: 3, price: 0, stars: 3, gear: [],
      aero: { kind: 'vip', k: 1.05, boom: 4.0, reg: 'F-HLVP', cowl: 0xb89878, rotors: [{ at: [0, 2.85, 0.3], R: 5.2, n: 4 }], tailRotor: { at: [0.16, 2.3, -4.4], h: 0.68 } },
      flight: { hover: 0.05, climb: 9, accel: 12, maxSpeed: 50, grip: 2.2, turn: 1.4, maxAlt: 200, lanes: [] } }),
    heliCargo: heli_({ model: 'heliCargo', name: 'Mammouth · hélico de transport lourd', color: 0x7a6a3c, accent: 0xe8782a, len: 21, wid: 4.4, hgt: 7, wheelbase: 5.6, track: 3.8, wheelR: 0.5, camDist: 24, camH: 6, price: 0, stars: 4,
      gear: [[0, 5.2, true], [-1.9, 3.0, false], [1.9, 3.0, false], [-1.9, -1.4, false], [1.9, -1.4, false]], spinK: 22,
      aero: { reg: 'AE-77', rotors: [{ at: [0, 5.35, 0.5], R: 9, n: 5, w: 0.5 }], tailRotor: { at: [0.3, 6.9, -14.2], h: 1.5 } },
      flight: { hover: 0.05, climb: 7, accel: 9, maxSpeed: 40, grip: 2.2, turn: 0.9, maxAlt: 220, lanes: [] } }),
    heliTandem: heli_({ model: 'heliTandem', name: 'Bourdon · hélico à deux rotors', color: 0xe8782a, accent: 0xf4e2c8, len: 17, wid: 4.2, hgt: 6.5, wheelbase: 8.2, track: 2.6, wheelR: 0.42, camDist: 22, camH: 6, price: 0, stars: 4,
      gear: [[-1.3, 4.4, true], [1.3, 4.4, true], [-1.3, -4.0, false], [1.3, -4.0, false]], spinK: 22,
      aero: { reg: 'F-HLBT', rotors: [{ at: [0, 4.6, 5.2], R: 6.4, n: 3, w: 0.45 }, { at: [0, 6.0, -6.4], R: 6.4, n: 3, w: 0.45, k: -1 }] },
      flight: { hover: 0.05, climb: 7, accel: 9, maxSpeed: 38, grip: 2.2, turn: 0.9, maxAlt: 220, lanes: [] } }),
    heliRobinson: heli_({ model: 'heliRobinson', name: 'Moustique · petit hélico', color: 0xf4e2c8, accent: 0xc8462a, len: 5.8, wid: 1.8, hgt: 2.8, wheelbase: 2.0, track: 1.6, wheelR: 0.3, camDist: 10, camH: 2.8, price: 0, stars: 2, gear: [],
      aero: { reg: 'F-HLRB', rotors: [{ at: [0, 2.85, -0.2], R: 3.9, n: 2, w: 0.22 }], tailRotor: { at: [0.12, 2.0, -3.95], h: 0.45 } },
      flight: { hover: 0.05, climb: 8, accel: 11, maxSpeed: 42, grip: 2.2, turn: 1.6, maxAlt: 180, lanes: [] } }),
  });
  function DARKC() { return 0x2a1c14; }
  const BUILD = { liner, jetprive, monomoteur: lowwing, bimoteur: lowwing, voltige: lowwing, biplan, beaver: hiwing, cessnaflot: hiwing, c42: hiwing, planeur,
    heliNews: heli, heliPolice: heli, heliSamu: heli, heliMil: heli, heliVip: heli, heliCargo: cargo, heliTandem: tandem, heliRobinson: robinson };
  for (const id of Object.keys(SPECS)) { A.build[id] = BUILD[id]; A.spin[id] = A.spinAll; }
  Object.assign(LY.VEHICLES, SPECS);
  A.ids = Object.keys(SPECS);
})();

/* LY10 — Aéroport de Solène (étape 12 octies) :
   aéroport à l'ouest de la ville, avion de tourisme et hélicoptère (achat ou vol → recherche),
   vols vers deux quartiers lointains à explorer, école de pilotage (anneaux), chronos libres sur tous les véhicules. */
(function () {
  LY.makeAviation = function (ctx) {
    const { scene, W, P, VS, getMis, getDrive, toast, fade, isTouch } = ctx;
    const enterNow = ctx.enter, enter = (v) => (ctx.board ? ctx.board(v) : enterNow(v));
    const LOD = LY.gfx.lod;
    const $ = (id) => document.getElementById(id);
    const sfx = (n) => LY.sfx && LY.sfx(n);
    const C = (h) => new THREE.Color(h);
    let seed = 12807; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const flat = (B, x0, z0, x1, z1, y, col) => B.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], C(col));
    const geo = (B, g, x, y, z, col, rx) => { const m = new THREE.Matrix4().makeTranslation(x, y, z); if (rx) m.multiply(new THREE.Matrix4().makeRotationX(rx)); B.geom(g, m, col); };
    const solid = (B, fp, x0, z0, x1, z1, h, col, opts) => {
      B.box(x0, 0, z0, x1, h, z1, C(col), opts);
      W.addCollider({ x0, x1, z0, z1, y0: 0, y1: h, on: true }); fp.push([x0, z0, x1, z1, h]);
    };
    const signTex = (txt, w, h, bg, fg, px) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = fg; g.font = '700 ' + (px || 56) + 'px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3);
      return new THREE.CanvasTexture(c);
    };
    const sign = (txt, sw, sh, x, y, z, ry, bg, fg) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: signTex(txt, 512, Math.round(512 * sh / sw), bg || '#2a1a10', fg || '#ffc86b', Math.min(64, 330 * sh / sw)) }));
      m.position.set(x, y, z); m.rotation.y = ry || 0; scene.add(m); return m;
    };
    const padTex = (letter) => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
      g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
      g.strokeStyle = '#ffb347'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke();
      g.fillStyle = '#ffc86b'; g.font = '700 130px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, 128, 136);
      return new THREE.CanvasTexture(c);
    };
    const pad = (x, z, r, letter) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ map: padTex(letter) })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, z); scene.add(m); return m; };
    const finish = (B, Gl) => {
      const a = B.mesh(new THREE.MeshPhongMaterial({ shininess: 0, specular: 0, vertexColors: true })); a.receiveShadow = true; a.castShadow = LOD > 0; scene.add(a);
      if (Gl.p.length) scene.add(Gl.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));
    };
    const kiosk = (B, Gl, x, z, col, txt) => { // guichet : comptoir + auvent + enseigne (face au sud, +z)
      B.box(x - 1.3, 0, z - 0.5, x + 1.3, 1.05, z + 0.5, C(0x5a3a2a)); B.box(x - 1.4, 1.05, z - 0.6, x + 1.4, 1.15, z + 0.6, C(0xe8cfa8));
      B.box(x - 1.3, 0, z - 1.4, x - 1.15, 2.6, z - 1.25, C(0x3a2a20)); B.box(x + 1.15, 0, z - 1.4, x + 1.3, 2.6, z - 1.25, C(0x3a2a20));
      B.box(x - 1.6, 2.6, z - 1.6, x + 1.6, 2.8, z + 0.9, C(col)); Gl.box(x - 1.2, 2.45, z - 0.1, x + 1.2, 2.55, z, C(0xffc86b));
      sign(txt, 2.6, 0.55, x, 3.15, z + 0.92, 0);
    };
    const owned = () => { const m = getMis(); return (m && m.flags.avions) || {}; };
    const flags = (k) => { const m = getMis(); if (!m) return {}; return (m.flags[k] = m.flags[k] || {}); };
    const fmt = (t) => Math.floor(t / 60) + ':' + ('0' + (t % 60).toFixed(1)).slice(-4);

    /* ---------- Aéroport ---------- */
    W.bounds.x0 = -472; // la ville s'ouvre à l'ouest jusqu'aux pistes
    const SOL = Object.assign({}, W.bounds);
    const RW = { x0: -450, x1: -190, z0: -112, z1: -94 }, RZ = (RW.z0 + RW.z1) / 2;
    const AP = { x0: -330, x1: -185, z0: -90, z1: -48 }, PL = { x0: -300, x1: -150, z0: -26, z1: -6 };
    const TERM = { x0: -270, x1: -205, z0: -44, z1: -26 };
    const HPAD = { x: -200, z: -64 };
    const A = new LY.Builder(), AG = new LY.Builder(), FP = [];
    flat(A, -470, -135, -152, 32, 0.012, 0x6b5240); // herbe sèche, ocre
    flat(A, RW.x0, RW.z0, RW.x1, RW.z1, 0.022, 0x2a201c);
    flat(A, AP.x0, AP.z0, AP.x1, AP.z1, 0.022, 0x3a2c24);
    flat(A, -300, RW.z1, -280, AP.z0, 0.022, 0x3a2c24); // bretelle
    flat(A, PL.x0, PL.z0, PL.x1, PL.z1, 0.022, 0x8a6a50);
    flat(A, -205, -48, -185, PL.z0, 0.022, 0x8a6a50);
    for (let x = RW.x0 + 8; x < RW.x1 - 8; x += 14) flat(A, x, RZ - 0.4, x + 7, RZ + 0.4, 0.03, 0xf4e2c8); // axe
    for (const z of [RW.z0 + 1, RW.z1 - 1.6]) flat(A, RW.x0 + 2, z, RW.x1 - 2, z + 0.6, 0.03, 0xf4e2c8);
    for (const xe of [RW.x0 + 4, RW.x1 - 10]) for (let k = 0; k < 6; k++) flat(A, xe, RW.z0 + 2.5 + k * 2.2, xe + 6, RW.z0 + 3.5 + k * 2.2, 0.03, 0xf4e2c8); // seuils
    const EL = [30, 20, 15, 12][LOD];
    for (let x = RW.x0; x <= RW.x1; x += EL) for (const z of [RW.z0 - 0.6, RW.z1 + 0.6]) { A.box(x - 0.12, 0, z - 0.12, x + 0.12, 0.35, z + 0.12, C(0x3a2a20)); AG.box(x - 0.16, 0.35, z - 0.16, x + 0.16, 0.6, z + 0.16, C(0xffb347)); }
    // terminal
    solid(A, FP, TERM.x0, TERM.z0, TERM.x1, TERM.z1, 9, 0xe8cfa8);
    A.box(TERM.x0 - 0.4, 9, TERM.z0 - 0.4, TERM.x1 + 0.4, 9.7, TERM.z1 + 0.4, C(0x8a5a3a));
    for (const z of [TERM.z1 + 0.05, TERM.z0 - 0.15]) AG.box(TERM.x0 + 3, 3.2, z, TERM.x1 - 3, 7.4, z + 0.1, C(0xd88a3a));
    A.box(TERM.x0 + 10, 3.6, TERM.z1, TERM.x1 - 10, 3.85, TERM.z1 + 4.2, C(0x8a5a3a)); // auvent des guichets
    sign('AÉROPORT DE SOLÈNE', 26, 2.6, (TERM.x0 + TERM.x1) / 2, 11.2, TERM.z1 + 0.2, 0);
    // tour de contrôle
    solid(A, FP, -292, -44, -284, -36, 20, 0xd8b48a);
    A.box(-294.5, 20, -46.5, -281.5, 20.6, -33.5, C(0x5a3a2a)); AG.box(-294, 20.6, -46, -282, 23.6, -34, C(0xffb347));
    A.box(-294.8, 23.6, -46.8, -281.2, 24.4, -33.2, C(0x5a3a2a)); A.box(-288.2, 24.4, -40.2, -287.8, 28, -39.8, C(0x3a2a20)); AG.box(-288.4, 28, -40.4, -287.6, 28.6, -39.6, C(0xff4a2a));
    // hangar
    solid(A, FP, -380, -62, -335, -30, 9, 0xb5532a); A.gable(-380, -62, -335, -30, 9, 4, 0x6b3a22);
    A.box(-372, 0, -62.15, -343, 7.5, -62, C(0x3a2420)); sign('HANGAR · ÉCOLE', 12, 1.6, -357.5, 8.2, -62.2, Math.PI);
    pad(HPAD.x, HPAD.z, 7, 'H');
    // manche à air
    A.box(-196.1, 0, -118.1, -195.9, 7, -117.9, C(0x3a2a20));
    const sock = new THREE.Group(); sock.position.set(-196, 6.6, -118); scene.add(sock);
    { const g = new THREE.CylinderGeometry(0.22, 0.45, 3, 10, 1, true); g.rotateZ(Math.PI / 2); g.translate(-1.6, 0, 0);
      const s = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xff7a2a, side: THREE.DoubleSide, roughness: 0.8 })); sock.add(s); }
    // guichets
    kiosk(A, AG, -246, -23.6, 0xc8462a, 'VOLS · DUNES');
    kiosk(A, AG, -230, -23.6, 0xd8642a, 'VOLS · BRAISES');
    kiosk(A, AG, -296, -22, 0xe0a060, 'ÉCOLE DE PILOTAGE');
    kiosk(A, AG, -214, -86, 0xc8462a, 'AVION');
    kiosk(A, AG, -190, -50, 0xd8642a, 'HÉLICO');
    // route vers la ville
    flat(A, -190, -22, -150, -12, 0.024, 0x3a2c24);
    for (let x = -186; x < -152; x += 8) flat(A, x, -17.2, x + 4, -16.8, 0.03, 0xf4e2c8);
    sign('✈ AÉROPORT', 4, 1, -153, 3.2, -24, -Math.PI / 2); A.box(-153.1, 0, -24.1, -152.9, 2.7, -23.9, C(0x3a2a20));
    finish(A, AG);
    for (const f of FP) W.footprints.push(f);

    /* ---------- Avion et hélicoptère ---------- */
    const HOME = { avion: { x: RW.x1 - 15, z: RZ, yaw: -Math.PI / 2 }, helico: { x: HPAD.x, z: HPAD.z, yaw: Math.PI } };
    const avion = VS.add('avion', HOME.avion.x, 0.16, HOME.avion.z, HOME.avion.yaw);
    const helico = VS.add('helico', HOME.helico.x, 0.16, HOME.helico.z, HOME.helico.yaw);
    const AIR = { avion, helico };
    /* Ciel (16 quater ter) : balade libre (pas de recherche) — hydravion sur la baie, ULM, autogire et montgolfière au bord de la piste */
    const WY = W.waterY + 0.05;
    const FREE = {
      hydravion: { x: -30, y: WY, z: 80, yaw: 0 }, ulm: { x: -380, y: 0.1, z: -124, yaw: Math.PI / 2 },
      autogire: { x: -340, y: 0.1, z: -124, yaw: Math.PI / 2 }, montgolfiere: { x: -300, y: 0.1, z: -124, yaw: 0 }
    };
    const libres = {};
    for (const id of Object.keys(FREE)) {
      const h = FREE[id], v = VS.add(id, h.x, h.y, h.z, h.yaw); libres[id] = v; AIR[id] = v; HOME[id] = h;
      W.interactions.push({
        get x() { return v.pos.x; }, get z() { return v.pos.z; }, get y() { return v.pos.y; }, r: id === 'montgolfiere' ? 3 : 4,
        get label() { return 'Monter — ' + v.spec.name; }, act: () => enter(v)
      });
      W.interactions.push({
        x: h.x, z: h.z, y: 0, r: 1.5, label: 'Faire ramener — ' + v.spec.name, when: () => Math.hypot(v.pos.x - h.x, v.pos.z - h.z) > 8 && v.driver == null,
        act: () => { v.teleport(h.x, h.y, h.z, h.yaw); toast(v.spec.name + ' est de retour.'); sfx('ui'); }
      });
    }
    /* Flotte détaillée (16 sexies ter) : avions et hélicoptères de tous types, libres d'accès, rangés sur l'aire et au bord de la baie */
    const PI2 = Math.PI / 2, flotte = {};
    const FLOT = {
      liner: [-355, 0.1, -78, PI2], jetprive: [-276, 0.1, -82, 0], monomoteur: [-232, 0.1, -82, 0], bimoteur: [-250, 0.1, -82, 0],
      biplan: [-322, 0.1, -68, 0], voltige: [-300, 0.1, -68, 0], c42: [-280, 0.1, -68, 0], planeur: [-258, 0.1, -68, 0],
      heliNews: [-318, 0.1, -54, 0], heliPolice: [-306, 0.1, -54, 0], heliSamu: [-294, 0.1, -54, 0], heliVip: [-282, 0.1, -54, 0],
      heliMil: [-268, 0.1, -54, 0], heliRobinson: [-254, 0.1, -54, 0], heliCargo: [-322, 0.1, -24, 0], heliTandem: [-352, 0.1, -14, 0],
      beaver: [-52, WY, 78, 0], cessnaflot: [14, WY, 76, 0]
    };
    for (const id of Object.keys(FLOT)) {
      if (!LY.VEHICLES[id]) continue;
      const q = FLOT[id], h = { x: q[0], y: q[1], z: q[2], yaw: q[3] }, v = VS.add(id, h.x, h.y, h.z, h.yaw); flotte[id] = v; AIR[id] = v; HOME[id] = h;
      W.interactions.push({
        get x() { return v.pos.x; }, get z() { return v.pos.z; }, get y() { return v.pos.y; }, r: v.spec.len > 14 ? 7 : 4,
        get label() { return 'Monter — ' + v.spec.name; }, act: () => enter(v)
      });
      W.interactions.push({
        x: h.x, z: h.z, y: 0, r: 1.5, label: 'Faire ramener — ' + v.spec.name, when: () => Math.hypot(v.pos.x - h.x, v.pos.z - h.z) > 8 && v.driver == null,
        act: () => { v.teleport(h.x, h.y, h.z, h.yaw); toast(v.spec.name + ' est de retour.'); sfx('ui'); }
      });
    }
    {  // petit ponton en bois à côté du Castor
      const D = new LY.Builder(), wd = new THREE.Color(0x9a6a3a), dk = new THREE.Color(0x5a3a22);
      D.box(-58, W.waterY - 0.1, 70, -55.2, W.waterY + 0.2, 84, wd);
      for (const z of [71, 83]) for (const x of [-57.8, -55.4]) D.box(x - 0.12, W.waterY + 0.2, z - 0.12, x + 0.12, W.waterY + 0.65, z + 0.12, dk);
      const dm = D.mesh(new THREE.MeshPhongMaterial({ shininess: 0, specular: 0, vertexColors: true })); dm.receiveShadow = true; scene.add(dm);
    }
    let lesson = null, chrono = null;
    const board = (v) => {
      if (!owned()[v.id] && !(lesson && lesson.v === v)) {
        LY.wanted.report(v.spec.stars, v.pos.x, v.pos.z);
        toast('Tu voles ' + v.spec.name + ' ! La tour de contrôle prévient la police.', 2.5);
      }
      enter(v);
    };
    for (const v of [avion, helico]) W.interactions.push({
      get x() { return v.pos.x; }, get z() { return v.pos.z; }, get y() { return v.pos.y; }, r: 4,
      get label() { return (owned()[v.id] ? 'Monter — ' : 'Voler — ') + v.spec.name; }, act: () => board(v)
    });
    const atHome = (v) => Math.hypot(v.pos.x - HOME[v.id].x, v.pos.z - HOME[v.id].z) < 6;
    function buy(v) {
      const m = getMis(), s = v.spec;
      if (!m.pay(-s.price)) { toast('Pas assez de crédits (' + s.price + ' ₡).'); sfx('fail'); return; }
      m.flags.avions = Object.assign({}, m.flags.avions, { [v.id]: true }); m.save(); sfx('win');
      toast(s.name + ' acheté ! ' + (v.id === 'avion' ? 'Il t’attend en bout de piste.' : 'Il t’attend sur l’hélisurface.'), 3);
    }
    for (const [v, kx, kz] of [[avion, -214, -84.6], [helico, -190, -48.6]]) W.interactions.push({
      x: kx, z: kz, y: 0, r: 2.2,
      get label() { return owned()[v.id] ? 'Faire ramener — ' + v.spec.name : 'Acheter — ' + v.spec.name + ' · ' + v.spec.price + ' ₡'; },
      when: () => !owned()[v.id] || (!atHome(v) && v.driver == null),
      act: () => {
        if (!owned()[v.id]) return buy(v);
        const h = HOME[v.id]; v.teleport(h.x, 0.16, h.z, h.yaw); toast(v.spec.name + ' est de retour.'); sfx('ui');
      }
    });

    /* ---------- Quartiers lointains (vols) ---------- */
    const DIST = [
      { id: 'dunes', name: 'Dunes d’Ocre', zone: 'Dunes d’Ocre', cx: -900, cz: -420, half: 70, ground: 0xd9a066, street: 0xb9844e, plaza: 0xe8c08a,
        walls: [0xd98a4a, 0xe0a060, 0xc8743a, 0xf0c08a], roof: null, hmin: 4, hmax: 9, price: 60, desk: -246 },
      { id: 'braises', name: 'Hautes-Braises', zone: 'Hautes-Braises', cx: 900, cz: -520, half: 70, ground: 0x6b4a3a, street: 0x4a3428, plaza: 0x8a6a52,
        walls: [0xd8b48a, 0xc89a6a, 0xe8cfa8, 0xb5845a], roof: 0x8a3a22, hmin: 5, hmax: 11, price: 60, desk: -230 }
    ];
    const LANT = [[-55, 0], [38, 0], [0, -58], [0, -30], [11, -11]];
    const lanterns = [];
    const lantG = new THREE.SphereGeometry(0.32, 10, 8), lantM = new THREE.MeshBasicMaterial({ color: 0xffc86b });
    for (const D of DIST) {
      const { cx, cz, half: H } = D, B = new LY.Builder(), Gl = new LY.Builder(), fp = [];
      D.b = { x0: cx - H, x1: cx + H, z0: cz - H, z1: cz + H, trip: true };
      flat(B, cx - H - 30, cz - H - 30, cx + H + 30, cz + H + 30, 0.015, D.ground);
      flat(B, cx - H, cz - 4, cx + H, cz + 4, 0.025, D.street); flat(B, cx - 4, cz - H, cx + 4, cz + H, 0.025, D.street);
      flat(B, cx - 14, cz - 14, cx + 14, cz + 14, 0.03, D.plaza);
      flat(B, cx - 25, cz + 47, cx + 25, cz + H, 0.03, D.plaza);
      const glowC = C(0xffb347);
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
        if (i === 0 || j === 0 || (Math.abs(i) <= 1 && Math.abs(j) <= 1) || (j === 3 && Math.abs(i) <= 1)) continue;
        const w = 8 + rnd() * 5, d = 8 + rnd() * 5, h = D.hmin + rnd() * (D.hmax - D.hmin);
        const x0 = cx + i * 18 - w / 2 + (rnd() - 0.5) * 2, z0 = cz + j * 18 - d / 2 + (rnd() - 0.5) * 2, x1 = x0 + w, z1 = z0 + d;
        const col = D.walls[Math.floor(rnd() * D.walls.length)];
        solid(B, fp, x0, z0, x1, z1, h, col);
        if (D.roof) { B.gable(x0, z0, x1, z1, h, 2.4, D.roof); if (LOD > 0) B.box(x1 - 2, h, z0 + 1.5, x1 - 1.2, h + 3, z0 + 2.3, C(0x5a3a2a)); }
        else B.box(x0 - 0.2, h, z0 - 0.2, x1 + 0.2, h + 0.6, z1 + 0.2, C(col).multiplyScalar(0.8));
        B.box(x0 + w / 2 - 0.7, 0, z1, x0 + w / 2 + 0.7, 2.2, z1 + 0.08, C(0x3a2420));
        const nw = LOD === 0 ? 1 : 2;
        for (let k = 0; k < nw; k++) { const wx = x0 + (k + 1) * w / (nw + 1); if (rnd() < 0.7) Gl.box(wx - 0.5, h * 0.55, z1, wx + 0.5, h * 0.55 + 1, z1 + 0.06, glowC); if (rnd() < 0.6) Gl.box(wx - 0.5, h * 0.55, z0 - 0.06, wx + 0.5, h * 0.55 + 1, z0, glowC); }
      }
      if (D.id === 'dunes') { // fontaine de cuivre, étals, palmiers
        solid(B, fp, cx - 3, cz - 3, cx + 3, cz + 3, 0.8, 0xb5532a); Gl.box(cx - 2.6, 0.8, cz - 2.6, cx + 2.6, 0.85, cz + 2.6, C(0xffb347));
        B.box(cx - 0.4, 0.8, cz - 0.4, cx + 0.4, 2.6, cz + 0.4, C(0x8a5a3a));
        const aw = [0xc8462a, 0xe0a060, 0xd8642a, 0xf4e2c8];
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, sx = cx + Math.cos(a) * 10, sz = cz + Math.sin(a) * 10;
          B.box(sx - 1.4, 0, sz - 0.8, sx + 1.4, 0.95, sz + 0.8, C(0x6b4a33)); B.box(sx - 1.7, 2.3, sz - 1.1, sx + 1.7, 2.45, sz + 1.1, C(aw[k]));
          for (const [px, pz] of [[-1.5, -0.9], [1.5, -0.9], [-1.5, 0.9], [1.5, 0.9]]) B.box(sx + px - 0.06, 0, sz + pz - 0.06, sx + px + 0.06, 2.3, sz + pz + 0.06, C(0x3a2a20)); }
        const NP = [6, 10, 14, 18][LOD], palms = [];
        for (let k = 0; k < NP; k++) { const a = rnd() * Math.PI * 2, r = 30 + rnd() * 34, px = cx + Math.cos(a) * r, pz = cz + Math.sin(a) * r;
          if (Math.abs(px - cx) < 6 || Math.abs(pz - cz) < 6 || W.near(px, pz, 1).size) continue;
          palms.push({ x: px, y: 0, z: pz, rot: a * 3, s: 0.95 + 0.25 * ((k * 0.37) % 1) }); }
        if (LY.Glb && LY.Glb.promise) LY.Glb.promise.then(() => { const Gb = LY.Glb; if (Gb.ready && Gb.models['p:palmier']) scene.add(Gb.place('p:palmier', palms, { wind: true })); }).catch(() => {});
      } else { // beffroi et lanternes
        solid(B, fp, cx - 3, cz - 3, cx + 3, cz + 3, 22, 0xc89a6a); B.box(cx - 3.4, 22, cz - 3.4, cx + 3.4, 22.6, cz + 3.4, C(0x5a3a2a));
        B.gable(cx - 3, cz - 3, cx + 3, cz + 3, 22.6, 4, 0x8a3a22);
        for (const z of [cz + 3.02, cz - 3.08]) Gl.box(cx - 1.4, 16, z, cx + 1.4, 18.8, z + 0.06, C(0xffc86b));
        const NL = [8, 12, 16, 20][LOD];
        for (let k = 0; k < NL; k++) { const t = (k / NL) * 4, side = Math.floor(t), u = (t - side) * 2 - 1;
          const px = cx + (side < 2 ? u * (H - 8) : (side === 2 ? 5.5 : -5.5)), pz = cz + (side < 2 ? (side === 0 ? 5.5 : -5.5) : u * (H - 8));
          B.box(px - 0.08, 0, pz - 0.08, px + 0.08, 3.2, pz + 0.08, C(0x3a2a20)); Gl.box(px - 0.22, 3.2, pz - 0.22, px + 0.22, 3.7, pz + 0.22, C(0xffa040)); }
      }
      kiosk(B, Gl, cx + 8, cz + 62, 0xc8462a, 'VOL RETOUR');
      pad(cx, cz + 58, 5, '✈');
      sign(D.name.toUpperCase(), 10, 1.6, cx, 4.2, cz + 47.2, Math.PI);
      finish(B, Gl);
      for (const f of fp) W.footprints.push(f);
      D.fp = fp; D.arrive = { x: cx, z: cz + 56 };
      W.interactions.push({ x: cx + 8, z: cz + 62 - 1.4, y: 0, r: 2.2, label: 'Vol retour — Aéroport de Solène · ' + D.price + ' ₡', act: () => fly(null) });
      W.interactions.push({ x: D.desk, z: -23.6 + 1.4, y: 0, r: 2.2, label: 'Vol pour ' + D.name + ' · ' + D.price + ' ₡', act: () => fly(D) });
      LANT.forEach(([dx, dz], k) => {
        const m = new THREE.Mesh(lantG, lantM); m.position.set(cx + dx, 1.3, cz + dz); scene.add(m);
        lanterns.push({ m, key: D.id + k, d: D });
      });
      // carte du quartier
      const S = 2, c = document.createElement('canvas'); c.width = c.height = (2 * H) * S; const g = c.getContext('2d');
      const X = (x) => (x - (cx - H)) * S, Z = (z) => (z - (cz - H)) * S, hex = (n) => '#' + n.toString(16).padStart(6, '0');
      g.fillStyle = hex(D.ground); g.fillRect(0, 0, c.width, c.height); g.fillStyle = hex(D.plaza);
      g.fillRect(X(cx - 4), 0, 8 * S, c.height); g.fillRect(0, Z(cz - 4), c.width, 8 * S); g.fillRect(X(cx - 14), Z(cz - 14), 28 * S, 28 * S);
      g.fillStyle = '#cfc3b4'; g.strokeStyle = '#a89a88'; g.lineWidth = 0.8; for (const [x0, z0, x1, z1] of fp) { g.fillRect(X(x0), Z(z0), (x1 - x0) * S, (z1 - z0) * S); g.strokeRect(X(x0), Z(z0), (x1 - x0) * S, (z1 - z0) * S); }
      D.map = { c, X, Z };
    }
    const inD = (D, x, z, m) => x > D.b.x0 - m && x < D.b.x1 + m && z > D.b.z0 - m && z < D.b.z1 + m;
    function region(x, z) {
      for (const D of DIST) if (inD(D, x, z, 40)) return D;
      return null;
    }
    function fly(D) {
      if (getDrive()) return;
      if (LY.wanted.level > 0) { toast('Embarquement refusé : la police te recherche.'); sfx('fail'); return; }
      const m = getMis(), price = D ? D.price : 60;
      if (!m.pay(-price)) { toast('Pas assez de crédits (' + price + ' ₡).'); sfx('fail'); return; }
      m.save(); sfx('ui');
      fade(() => {
        const p = D ? D.arrive : { x: -238, z: -18 };
        P.pos.set(p.x, 0.02, p.z); P.vel.set(0, 0); P.vy = 0; P.yaw = Math.PI;
      }, D ? 'Atterrissage à ' + D.name + ' — explore le quartier, des lanternes d’ambre s’y cachent.' : 'De retour à l’aéroport de Solène.');
    }
    const zn = W.zoneName;
    W.zoneName = (x, z) => {
      for (const D of DIST) if (inD(D, x, z, 30)) return D.zone;
      if (x < -152 && z > -150 && z < 45) return 'Solène · Aéroport';
      return zn(x, z);
    };

    /* ---------- École de pilotage ---------- */
    const LESSONS = {
      avion: { limit: 150, reward: 300, start: HOME.avion, rings: [
        [-330, 8, RZ, 9], [-430, 28, -85, 9], [-470, 45, -20, 10], [-400, 55, 25, 10], [-280, 55, 30, 10],
        [-170, 50, -10, 10], [-150, 45, -80, 10], [-175, 22, RZ, 10], { land: true, x: -320, z: RZ, r: 140, vmax: 12 }] },
      helico: { limit: 120, reward: 250, start: HOME.helico, rings: [
        [HPAD.x, 12, HPAD.z, 6], [-160, 30, -15, 6], [-100, 48, -30, 6], [-60, 50, -90, 6], [-120, 40, -130, 6],
        [-190, 25, -120, 6], [-215, 14, -85, 6], { land: true, x: HPAD.x, z: HPAD.z, r: 7, vmax: 3 }] }
    };
    const ringG = new THREE.TorusGeometry(1, 0.09, 6, 28);
    const ringM = new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.55, depthWrite: false });
    const ringN = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, depthWrite: false });
    function startLesson(id) {
      if (getDrive() || lesson) return;
      const v = AIR[id], L = LESSONS[id];
      if (v.driver) return;
      fade(() => {
        v.teleport(L.start.x, 0.16, L.start.z, L.start.yaw);
        const rings = L.rings.map((r, k) => {
          const o = r.land ? r : { x: r[0], y: r[1], z: r[2], r: r[3] };
          const m = new THREE.Mesh(ringG, ringM); m.scale.setScalar(o.land ? Math.min(o.r, 8) : o.r);
          m.position.set(o.x, o.land ? 0.4 : o.y, o.z);
          if (o.land) m.rotation.x = Math.PI / 2;
          else { const n = L.rings[k + 1]; if (n) m.lookAt(n.land ? n.x : n[0], n.land ? 2 : n[1], n.land ? n.z : n[2]); }
          scene.add(m); return Object.assign({ m }, o);
        });
        lesson = { id, v, rings, i: 0, t: 0, limit: L.limit };
        if (chrono) stopChrono();
        rings[0].m.material = ringN;
        enter(v);
      }, 'École de pilotage — passe les ' + (L.rings.length - 1) + ' anneaux puis pose-toi ' + (id === 'avion' ? 'sur la piste' : 'sur l’hélisurface') + ' en moins de ' + L.limit + ' s.');
    }
    function endLesson(ok) {
      const L = lesson; lesson = null;
      for (const r of L.rings) scene.remove(r.m);
      if (!ok) return;
      const m = getMis(), best = flags('ecole'), prev = best[L.id], first = prev == null;
      if (first || L.t < prev) best[L.id] = Math.round(L.t * 10) / 10;
      if (first) m.pay(LESSONS[L.id].reward);
      m.save(); sfx('win');
      toast('Leçon réussie en ' + fmt(L.t) + (first ? ' — brevet obtenu ! +' + LESSONS[L.id].reward + ' ₡' : (L.t < prev ? ' — nouveau record !' : ' (record ' + fmt(prev) + ')')), 4);
    }
    for (const [id, dx] of [['avion', -1], ['helico', 1]]) W.interactions.push({
      x: -296 + dx, z: -22 + 1.4, y: 0, r: 1.6,
      get label() { const b = flags('ecole')[id]; return 'Leçon ' + (id === 'avion' ? 'avion' : 'hélico') + (b != null ? ' · record ' + fmt(b) : ' · brevet +' + LESSONS[id].reward + ' ₡'); },
      when: () => !lesson, act: () => startLesson(id)
    });
    function lessonStep(dt) {
      const L = lesson;
      if (getDrive() !== L.v) { endLesson(false); toast('Leçon interrompue.'); sfx('fail'); return; }
      L.t += dt;
      if (L.t > L.limit) { endLesson(false); toast('Temps écoulé — retente ta chance à l’école.'); sfx('fail'); return; }
      const r = L.rings[L.i], v = L.v;
      const hit = r.land ? (v.mode !== 'air' && Math.abs(v.speed) < r.vmax && Math.hypot(v.pos.x - r.x, v.pos.z - r.z) < r.r && (!r.r || L.i > 0))
        : Math.hypot(v.pos.x - r.x, v.pos.y + 1 - r.y, v.pos.z - r.z) < r.r + 1;
      if (r.land && L.id === 'avion' && hit && (v.pos.z < RW.z0 - 2 || v.pos.z > RW.z1 + 2)) return; // posé hors de la piste
      if (!hit) return;
      r.m.visible = false; L.i++; sfx('ui');
      if (L.i >= L.rings.length) return endLesson(true);
      L.rings[L.i].m.material = ringN;
    }

    /* ---------- Chronos libres ---------- */
    const hudC = $('chrono');
    function stopChrono(msg) { chrono = null; if (msg) toast(msg); }
    function toggleChrono() {
      const v = getDrive();
      if (lesson) return;
      if (chrono) return stopChrono('Chrono annulé.');
      if (!v) { toast('Monte dans un véhicule pour lancer un chrono libre.'); return; }
      chrono = { v, id: v.id || v.spec.id || v.spec.name, x: v.pos.x, z: v.pos.z, lx: v.pos.x, lz: v.pos.z, t: 0, dist: 0 };
      const b = flags('chronos')[chrono.id];
      toast('Chrono lancé — fais un tour et reviens au point de départ' + (b != null ? ' (record ' + fmt(b) + ')' : '') + '.', 3); sfx('ui');
    }
    function chronoStep(dt) {
      const c = chrono, v = c.v;
      if (getDrive() !== v) return stopChrono('Chrono annulé.');
      c.t += dt; c.dist += Math.hypot(v.pos.x - c.lx, v.pos.z - c.lz); c.lx = v.pos.x; c.lz = v.pos.z;
      if (c.dist > 200 && Math.hypot(v.pos.x - c.x, v.pos.z - c.z) < 14) {
        const all = flags('chronos'), prev = all[c.id], rec = prev == null || c.t < prev;
        if (rec) all[c.id] = Math.round(c.t * 10) / 10;
        const m = getMis(); if (m) m.save();
        sfx(rec ? 'win' : 'ui');
        toast('Tour bouclé en ' + fmt(c.t) + (rec ? ' — record pour ' + v.spec.name + ' !' : ' (record ' + fmt(prev) + ')'), 4);
        chrono = null;
      }
    }

    /* ---------- Mise à jour ---------- */
    let sockT = 0;
    function update(dt) {
      sockT += dt; sock.rotation.y = 0.6 + Math.sin(sockT * 0.4) * 0.35; sock.rotation.z = -0.15 + Math.sin(sockT * 2.3) * 0.05;
      if (lesson) lessonStep(dt);
      if (chrono) chronoStep(dt);
      const v = getDrive(), px = v ? v.pos.x : P.pos.x, pz = v ? v.pos.z : P.pos.z;
      for (const id in flotte) { const f = flotte[id]; if (f.m && f.m.root) f.m.root.visible = !!f.driver || Math.hypot(f.pos.x - px, f.pos.z - pz) < 320; }
      for (const L of lanterns) {
        if (!L.m.visible) continue;
        const mm = getMis(); if (mm && mm.flags.lanternes && mm.flags.lanternes[L.key]) { L.m.visible = false; continue; }
        if (Math.abs(px - L.m.position.x) > 60 || Math.abs(pz - L.m.position.z) > 60) continue;
        L.m.position.y = 1.3 + Math.sin(sockT * 2 + L.m.position.x) * 0.15;
        if (Math.hypot(px - L.m.position.x, pz - L.m.position.z) < 1.8) {
          const f = flags('lanternes'); f[L.key] = true; L.m.visible = false;
          const n = lanterns.filter((o) => o.d === L.d && f[o.key]).length, m = getMis();
          m.pay(30); m.save(); sfx('win'); toast('Lanterne d’ambre trouvée à ' + L.d.name + ' (' + n + '/' + LANT.length + ') · +30 ₡');
        }
      }
      if (hudC) {
        const txt = lesson ? 'École · anneau ' + Math.min(lesson.i + 1, lesson.rings.length) + '/' + lesson.rings.length + ' · ' + fmt(Math.max(0, lesson.limit - lesson.t))
          : chrono ? '⏱ ' + fmt(chrono.t) + (chrono.dist > 200 ? ' · reviens au départ' : '') : '';
        if (hudC.textContent !== txt) hudC.textContent = txt;
        hudC.classList.toggle('on', !!txt);
      }
    }
    function bounds() {
      const v = getDrive(), D = region(v ? v.pos.x : P.pos.x, v ? v.pos.z : P.pos.z);
      return D ? D.b : SOL;
    }
    function map() { const D = region(P.pos.x, P.pos.z); return D ? D.map : null; }
    function marks() {
      const out = [];
      if (lesson) { const r = lesson.rings[lesson.i]; if (r) out.push({ x: r.x, z: r.z, col: '#ffd27a', lbl: String(lesson.i + 1), edge: true }); }
      else if (chrono) out.push({ x: chrono.x, z: chrono.z, col: '#ffc86b', lbl: '⏱', edge: true });
      if (!region(P.pos.x, P.pos.z)) out.push({ x: -238, z: -21, col: '#ffb347', lbl: '✈', edge: false });
      return out;
    }
    function paintMap(g, X, Z, S) {
      g.fillStyle = '#c4d9a8'; g.fillRect(X(-470), Z(-135), (470 - 152) * S, 167 * S);
      g.fillStyle = '#9aa0a6'; g.fillRect(X(RW.x0), Z(RW.z0), (RW.x1 - RW.x0) * S, (RW.z1 - RW.z0) * S);
      g.fillStyle = '#c3c7cb'; g.fillRect(X(AP.x0), Z(AP.z0), (AP.x1 - AP.x0) * S, (AP.z1 - AP.z0) * S);
      g.fillStyle = '#d4d0c8'; g.fillRect(X(PL.x0), Z(PL.z0), (PL.x1 - PL.x0) * S, (PL.z1 - PL.z0) * S);
      g.fillStyle = '#c3c7cb'; g.fillRect(X(-190), Z(-22), 40 * S, 10 * S);
      g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1, S * 0.5); g.setLineDash([6 * S, 6 * S]); g.beginPath(); const rz = (RW.z0 + RW.z1) / 2; g.moveTo(X(RW.x0 + 10), Z(rz)); g.lineTo(X(RW.x1 - 10), Z(rz)); g.stroke(); g.setLineDash([]);
    }
    return { avion, helico, libres, flotte, HOME, DIST, LESSONS, update, bounds, map, marks, paintMap, fly, startLesson, toggleChrono,
      get lesson() { return lesson; }, get chrono() { return chrono; }, lanterns, RW, HPAD };
  };
})();
