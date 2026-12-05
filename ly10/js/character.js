/* LY10 — personnages low-poly articulés + animations procédurales. */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  const matCache = {};
  function mat(hex, vc) {
    const key = hex + (vc ? 'v' : '');
    if (!matCache[key]) matCache[key] = new THREE.MeshLambertMaterial({ color: hex, vertexColors: !!vc });
    return matCache[key];
  }
  /* ---------- géométries détaillées (r128 : pas de CapsuleGeometry → tour + sphères fusionnées) ---------- */
  const geoCache = {};
  function cached(key, fn) { return geoCache[key] || (geoCache[key] = fn()); }
  // fusion simple de géométries (non indexées), couleur de sommet optionnelle par morceau
  function merge(list) {
    let n = 0; const parts = list.map(([g, col]) => { const q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; return [q, col]; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), colA = new Float32Array(n * 3); let o = 0, anyCol = false;
    parts.forEach(([q, col]) => {
      const c = new THREE.Color(col === undefined ? 0xffffff : col); if (col !== undefined) anyCol = true;
      pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3);
      for (let i = 0; i < q.attributes.position.count; i++) { colA[(o + i) * 3] = c.r; colA[(o + i) * 3 + 1] = c.g; colA[(o + i) * 3 + 2] = c.b; }
      o += q.attributes.position.count;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (anyCol) g.setAttribute('color', new THREE.BufferAttribute(colA, 3));
    g.computeBoundingSphere(); return g;
  }
  const sph = (r, x, y, z, sx, sy, sz, ws, hs) => { const g = new THREE.SphereGeometry(r, ws || 10, hs || 8); g.scale(sx || 1, sy || 1, sz || 1); g.translate(x || 0, y || 0, z || 0); return g; };
  // segment de membre arrondi : profil (rayon haut → mollet/biceps → rayon bas), bouts en dôme, section ovale
  function limb(rt, rb, len, bulge, at, flat) {
    return cached(['limb', rt, rb, len, bulge, at, flat].join(), () => {
      const pts = [];
      for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * rb, -len - Math.cos(a) * rb * 0.6)); }
      for (let i = 1; i < 8; i++) { const u = i / 8, r = rb + (rt - rb) * u + bulge * Math.exp(-Math.pow((u - at) / 0.25, 2)); pts.push(new THREE.Vector2(r, -len + len * u)); }
      for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * rt, Math.sin(a) * rt * 0.6)); }
      const g = new THREE.LatheGeometry(pts, 12); g.scale(1, 1, flat || 0.9); g.computeVertexNormals(); return g;
    });
  }
  // buste : épaules larges, taille marquée, poitrine (femme) ; section ovale
  function chestG(f) {
    return cached('chest' + f, () => {
      const prof = f ? [[0.0, 0.15], [0.12, 0.135], [0.26, 0.15], [0.38, 0.17], [0.47, 0.175], [0.52, 0.15], [0.555, 0.08]]
                     : [[0.0, 0.16], [0.12, 0.155], [0.26, 0.175], [0.38, 0.2], [0.47, 0.21], [0.52, 0.18], [0.555, 0.09]];
      const g = new THREE.LatheGeometry(prof.map(([y, r]) => new THREE.Vector2(r, y)), 16); g.scale(1, 1, 0.62);
      const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { // omoplates plates, poitrine bombée devant
        const y = P.getY(i), z = P.getZ(i);
        if (z < 0) P.setZ(i, z * 0.92);
        else if (f) { const b = Math.exp(-Math.pow((y - 0.36) / 0.07, 2)); const x = P.getX(i); P.setZ(i, z + b * 0.045 * Math.exp(-Math.pow((Math.abs(x) - 0.075) / 0.06, 2))); }
      }
      g.computeVertexNormals(); return merge([[g]]);
    });
  }
  function pelvisG(f) { return cached('pelvis' + f, () => { const g = sph(1, 0, -0.01, 0, f ? 0.19 : 0.175, 0.11, 0.12, 14, 10); return g; }); }
  // tête : crâne ovale, mâchoire affinée, nez, oreilles, menton
  function headG(f) {
    return cached('head' + f, () => {
      const g = new THREE.SphereGeometry(1, 20, 16), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        const low = Math.max(0, -y); x *= 1 - low * (f ? 0.32 : 0.24); z *= 1 - low * 0.12 + (z > 0 ? 0 : -0.05); // mâchoire
        if (z > 0.5 && y < 0.25 && y > -0.2) z += 0.03; // pommettes
        P.setXYZ(i, x * 0.118, y * 0.145, z * 0.13);
      }
      g.computeVertexNormals(); g.translate(0, 0.15, 0);
      const nose = new THREE.ConeGeometry(0.022, 0.06, 6); nose.rotateX(-1.25); nose.translate(0, 0.135, 0.135);
      const tip = sph(0.017, 0, 0.122, 0.148, 1, 0.8, 1, 8, 6);
      const earL = sph(0.03, -0.117, 0.15, -0.005, 0.35, 1, 0.75, 8, 6), earR = sph(0.03, 0.117, 0.15, -0.005, 0.35, 1, 0.75, 8, 6);
      const chin = sph(0.04, 0, 0.035, 0.085, 1.1, 0.7, 0.8, 8, 6);
      return merge([[g], [nose], [tip], [earL], [earR], [chin]]);
    });
  }
  // yeux (sclère + iris chaud, jamais bleu) + sourcils + bouche → un seul mesh à couleurs de sommet
  const IRIS = [0x3a2212, 0x5a3418, 0x6a4a1c, 0x4a3a1a, 0x7a5222];
  function faceG(iris, brow, lip, f) {
    return cached(['face', iris, brow, lip, f].join(), () => {
      const L = [];
      [-1, 1].forEach((s) => {
        L.push([sph(0.019, s * 0.042, 0.168, 0.112, 1, 0.75, 0.6, 10, 8), 0xf4ece0]);
        L.push([sph(0.0105, s * 0.042, 0.168, 0.124, 1, 1, 0.5, 8, 6), iris]);
        L.push([sph(0.005, s * 0.042, 0.168, 0.129, 1, 1, 0.4, 6, 4), 0x0e0806]);
        const b = new THREE.BoxGeometry(0.044, f ? 0.008 : 0.012, 0.012); b.rotateZ(-s * (f ? 0.18 : 0.08)); b.translate(s * 0.044, 0.198, 0.119); L.push([b, brow]);
      });
      const m = new THREE.BoxGeometry(0.046, 0.008, 0.01); m.translate(0, 0.085, 0.118); L.push([m, lip]);
      const ml = new THREE.BoxGeometry(0.04, 0.009, 0.012); ml.translate(0, 0.076, 0.113); L.push([ml, lip]);
      return merge(L);
    });
  }
  // cheveux : calotte inclinée (front dégagé) + mèches selon le style ; barbe optionnelle
  function hairG(style, beard) {
    return cached(['hair', style, beard].join(), () => {
      const L = [];
      const thick = style === 'buzz' ? 1.03 : 1.1;
      const cap = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * (style === 'buzz' ? 0.5 : 0.56));
      cap.scale(0.118 * thick, 0.145 * thick, 0.13 * thick); cap.rotateX(-0.42); cap.translate(0, 0.165, -0.008); L.push([cap]);
      if (style === 'long') { const b = limb(0.1, 0.085, 0.24, 0.0, 0.5, 0.5); const q = b.clone(); q.translate(0, 0.17, -0.06); L.push([q]); }
      if (style === 'bun') L.push([sph(0.055, 0, 0.27, -0.1, 1, 0.9, 1, 10, 8)]);
      if (style === 'tail') { L.push([sph(0.035, 0, 0.21, -0.14, 1, 1, 1, 8, 6)]); const t = limb(0.032, 0.018, 0.18, 0.01, 0.6); const q = t.clone(); q.rotateX(0.25); q.translate(0, 0.2, -0.16); L.push([q]); }
      if (style === 'short') L.push([sph(0.06, 0, 0.27, 0.06, 1.6, 0.6, 0.9, 10, 6)]); // houppe
      if (beard) { const g = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.4); g.scale(0.122, 0.15, 0.134); g.translate(0, 0.148, 0.004); L.push([g]); }
      return merge(L);
    });
  }
  // main : paume, quatre doigts (pliés légèrement), pouce opposé
  function handG(side) {
    return cached('hand' + side, () => {
      const L = [[sph(1, 0, -0.04, 0, 0.026, 0.045, 0.045, 8, 6)]];
      for (let i = 0; i < 4; i++) {
        const len = [0.055, 0.062, 0.058, 0.046][i], f = limb(0.0085, 0.007, len, 0, 0.5, 1).clone();
        f.rotateX(-0.25); f.translate(0, -0.075, 0.03 - i * 0.02); L.push([f]);
      }
      const th = limb(0.01, 0.008, 0.045, 0, 0.5, 1).clone(); th.rotateZ(side * 0.6); th.rotateX(-0.5); th.translate(side * 0.012, -0.035, 0.04); L.push([th]);
      return merge(L);
    });
  }
  // chaussure : origine à la cheville (pivot du pied), empeigne arrondie, talon ; semelle à part
  function shoeG() { return cached('shoe', () => { const u = sph(1, 0, -0.045, 0.05, 0.068, 0.045, 0.14, 12, 8); const P = u.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < -0.06) P.setY(i, -0.06); u.computeVertexNormals(); return merge([[u], [sph(0.05, 0, -0.03, -0.035, 1.1, 1, 1, 8, 6)]]); }); }
  function soleG() { return cached('sole', () => { const g = new THREE.BoxGeometry(0.13, 0.02, 0.29); g.translate(0, -0.07, 0.045); return g; }); }
  function mesh(parent, geo, color, x, y, z, shadow, vc) {
    const m = new THREE.Mesh(geo, mat(color, vc)); m.position.set(x, y, z); m.castShadow = !!shadow; parent.add(m); return m;
  }
  function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
  const HAIR_F = ['long', 'bun', 'tail', 'long'], HAIR_M = ['short', 'buzz', 'short', 'crop'];

  LY.makeCharacter = function (o) {
    o = Object.assign({ skin: 0xd9a07a, top: 0xc94f2c, pants: 0x3a2a24, shoes: 0x1e1612, hair: 0x2a1a12, shadow: true, female: false }, o);
    const f = !!o.female, rnd = Math.random();
    const style = o.hairStyle && /^(long|bun|tail|short|buzz|crop)$/.test(o.hairStyle) ? o.hairStyle : (f ? HAIR_F : HAIR_M)[Math.floor(rnd * 4)];
    const beard = !f && (Math.floor(rnd * 97) % 3 === 0);
    const root = new THREE.Group();
    const hips = pivot(root, 0, 0.95, 0);
    const sh = o.shadow;
    mesh(hips, pelvisG(f), o.pants, 0, 0, 0, sh);                                   // hips.children[0] : bassin
    const torso = pivot(hips, 0, 0.06, 0);
    const chest = mesh(torso, chestG(f), o.top, 0, 0.0, 0, sh);                      // buste
    const collar = mesh(torso, cached('collar', () => { const g = new THREE.CylinderGeometry(0.075, 0.09, 0.05, 14, 1, true); g.translate(0, 0.565, 0); return g; }), o.top, 0, 0, 0, false);
    const neckP = pivot(torso, 0, 0.58, 0);
    mesh(neckP, cached('neck', () => limb(0.048, 0.054, 0.07, 0, 0.5, 0.95).clone().translate(0, 0.075, 0)), o.skin, 0, 0, 0, false);
    const head = pivot(neckP, 0, 0.07, 0);
    mesh(head, headG(f), o.skin, 0, 0, 0, sh);
    const brow = new THREE.Color(o.hair).multiplyScalar(0.8).getHex(), lip = new THREE.Color(o.skin).lerp(new THREE.Color(0x8a3a2a), 0.45).getHex();
    const face = mesh(head, faceG(IRIS[Math.floor(rnd * 53) % IRIS.length], brow, lip, f), 0xffffff, 0, 0, 0, false, true);
    const hair = mesh(head, hairG(style, beard), o.hair, 0, 0, 0, false);
    function arm(side) {
      const s = pivot(torso, side * (f ? 0.205 : 0.235), 0.5, 0);
      mesh(s, limb(f ? 0.052 : 0.06, f ? 0.04 : 0.046, 0.28, 0.008, 0.6), o.top, 0, 0, 0, sh);   // haut du bras (manche)
      const e = pivot(s, 0, -0.31, 0);
      mesh(e, limb(f ? 0.042 : 0.048, f ? 0.032 : 0.036, 0.25, 0.007, 0.7), o.top, 0, 0, 0, sh); // avant-bras
      mesh(e, handG(side), o.skin, 0, -0.27, 0, false);                                           // main
      return { s, e };
    }
    function leg(side) {
      const t = pivot(hips, side * 0.095, -0.04, 0);
      mesh(t, limb(f ? 0.085 : 0.082, 0.058, 0.4, 0.01, 0.75), o.pants, 0, 0, 0, sh);           // cuisse
      const k = pivot(t, 0, -0.43, 0);
      mesh(k, limb(0.056, 0.04, 0.36, 0.014, 0.7), o.pants, 0, 0, 0, sh);                        // jambe (mollet)
      const shoe = mesh(k, shoeG(), o.shoes, 0, -0.40, 0, sh);                                    // chaussure (pivot cheville)
      mesh(shoe, soleG(), 0xd8c8b0, 0, 0, 0, false);
      return { t, k, foot: shoe };
    }
    const L = arm(-1), R = arm(1), LL = leg(-1), RL = leg(1);
    const belt = mesh(hips, cached('belt', () => { const g = new THREE.CylinderGeometry(0.168, 0.168, 0.035, 18, 1, true); g.scale(1, 1, 0.72); g.translate(0, 0.08, 0); return merge([[g, 0x3a2418], [new THREE.BoxGeometry(0.035, 0.03, 0.01).translate(0, 0.08, 0.124), 0xc8944a]]); }), 0xffffff, 0, 0, 0, false, true);
    const c = { root, hips, torso, head, neckP, chest, collar, face, hair, belt, armL: L, armR: R, legL: LL, legR: RL, phase: Math.random() * 6, opts: o, hairStyle: style };
    c.setTop = function (hex) { chest.material = mat(hex); collar.material = mat(hex); [L, R].forEach((a) => { a.s.children[0].material = mat(hex); a.e.children[0].material = mat(hex); }); };
    return c;
  };

  const lerp = (a, b, t) => a + (b - a) * t;
  function blendRot(obj, x, y, z, k) { obj.rotation.x = lerp(obj.rotation.x, x, k); obj.rotation.y = lerp(obj.rotation.y, y || 0, k); obj.rotation.z = lerp(obj.rotation.z, z || 0, k); }

  // state : 'idle' | 'move' | 'air' | 'dance' ; speed en m/s
  LY.animate = function (c, dt, state, speed, t, style) {
    const k = 1 - Math.exp(-dt * 14);
    let hipY = 0.95;
    let moving = false;
    if (state === 'move') {
      moving = true;
      const run = Math.min(1, Math.max(0, (speed - 3.4) / 3));
      c.phase += dt * (speed * 1.75 + 1.5);
      const p = c.phase, sp = Math.sin(p), cp = Math.cos(p), amp = lerp(0.5, 0.9, run);
      // jambe : la cuisse balance, le genou plie en phase d'oscillation (plus haut en course) et reste presque tendu à l'appui
      blendRot(c.legL.t, sp * amp - run * 0.12, 0, 0, k);
      blendRot(c.legR.t, -sp * amp - run * 0.12, 0, 0, k);
      const swL = Math.max(0, -cp), swR = Math.max(0, cp);
      blendRot(c.legL.k, swL * lerp(0.95, 1.9, run) + Math.max(0, cp) * 0.08 * (1 - run) + 0.04, 0, 0, k);
      blendRot(c.legR.k, swR * lerp(0.95, 1.9, run) + Math.max(0, -cp) * 0.08 * (1 - run) + 0.04, 0, 0, k);
      // bras opposés aux jambes, coude plus plié en course
      blendRot(c.armL.s, -sp * amp * 0.85, 0, -0.07, k);
      blendRot(c.armR.s, sp * amp * 0.85, 0, 0.07, k);
      blendRot(c.armL.e, -0.3 - run * 1.0 - Math.max(0, -sp) * 0.25, 0, 0, k);
      blendRot(c.armR.e, -0.3 - run * 1.0 - Math.max(0, sp) * 0.25, 0, 0, k);
      // bassin qui pivote avec la jambe avant, épaules en contre-rotation, tête stabilisée face à la marche
      blendRot(c.hips, 0, -sp * lerp(0.07, 0.1, run), 0, k);
      blendRot(c.torso, 0.05 + run * 0.22, sp * lerp(0.15, 0.2, run), 0, k);
      blendRot(c.head, -run * 0.18, -sp * 0.06, 0, k);
    } else if (state === 'air') {
      blendRot(c.legL.t, -0.7, 0, 0, k); blendRot(c.legR.t, 0.15, 0, 0, k);
      blendRot(c.legL.k, 1.1, 0, 0, k); blendRot(c.legR.k, 0.5, 0, 0, k);
      blendRot(c.armL.s, -0.4, 0, -0.7, k); blendRot(c.armR.s, 0.3, 0, 0.7, k);
      blendRot(c.armL.e, -0.6, 0, 0, k); blendRot(c.armR.e, -0.6, 0, 0, k);
      blendRot(c.torso, 0.12, 0, 0, k); blendRot(c.head, 0, 0, 0, k);
    } else if (state === 'dance') {
      const b = t * (124 / 60) * Math.PI * 2 + c.phase; // 124 BPM
      const s = style || 0;
      const bounce = Math.abs(Math.sin(b / 2));
      hipY = 0.92 + bounce * 0.06;
      if (s === 0) { // bras en l'air
        blendRot(c.armL.s, -2.6 + Math.sin(b) * 0.3, 0, -0.3, k); blendRot(c.armR.s, -2.6 - Math.sin(b) * 0.3, 0, 0.3, k);
        blendRot(c.armL.e, -0.4, 0, 0, k); blendRot(c.armR.e, -0.4, 0, 0, k);
        blendRot(c.torso, 0, Math.sin(b / 2) * 0.3, Math.sin(b / 2) * 0.12, k);
      } else if (s === 1) { // balancement
        blendRot(c.armL.s, -0.6 + Math.sin(b / 2) * 0.6, 0, -0.4, k); blendRot(c.armR.s, -0.6 - Math.sin(b / 2) * 0.6, 0, 0.4, k);
        blendRot(c.armL.e, -1.5, 0, 0, k); blendRot(c.armR.e, -1.5, 0, 0, k);
        blendRot(c.torso, 0.1, 0, Math.sin(b / 2) * 0.2, k);
      } else if (s === 2) { // pointe vers le ciel
        const up = Math.sin(b / 4) > 0;
        blendRot(c.armR.s, up ? -2.9 : -0.3, 0, 0.2, k); blendRot(c.armL.s, up ? -0.2 : -2.9, 0, -0.2, k);
        blendRot(c.armL.e, -0.2, 0, 0, k); blendRot(c.armR.e, -0.2, 0, 0, k);
        blendRot(c.torso, 0, Math.sin(b / 4) * 0.4, 0, k);
      } else { // pas chassés
        blendRot(c.armL.s, -1.2, 0, -0.9 + Math.sin(b) * 0.3, k); blendRot(c.armR.s, -1.2, 0, 0.9 - Math.sin(b) * 0.3, k);
        blendRot(c.armL.e, -1.2, 0, 0, k); blendRot(c.armR.e, -1.2, 0, 0, k);
        blendRot(c.torso, 0.15, Math.sin(b) * 0.25, 0, k);
      }
      blendRot(c.legL.t, -bounce * 0.35, 0, -0.06, k); blendRot(c.legR.t, -(1 - bounce) * 0.35, 0, 0.06, k);
      blendRot(c.legL.k, bounce * 0.6, 0, 0, k); blendRot(c.legR.k, (1 - bounce) * 0.6, 0, 0, k);
      blendRot(c.head, Math.sin(b) * 0.12, 0, 0, k);
    } else if (state === 'wipe') { // barman
      const w = t * 3 + c.phase;
      blendRot(c.armR.s, -1.0, Math.sin(w) * 0.4, 0.2, k); blendRot(c.armR.e, -0.8, 0, 0, k);
      blendRot(c.armL.s, -0.6, 0, -0.1, k); blendRot(c.armL.e, -1.0, 0, 0, k);
      ['legL', 'legR'].forEach((n) => { blendRot(c[n].t, 0, 0, 0, k); blendRot(c[n].k, 0, 0, 0, k); });
      blendRot(c.torso, 0.25, 0, 0, k); blendRot(c.head, 0.3, Math.sin(t * 0.7) * 0.4, 0, k);
    } else { // idle
      const br = Math.sin(t * 1.8 + c.phase);
      ['legL', 'legR'].forEach((n) => { blendRot(c[n].t, 0, 0, 0, k); blendRot(c[n].k, 0.03, 0, 0, k); });
      blendRot(c.armL.s, br * 0.03, 0, -0.08, k); blendRot(c.armR.s, -br * 0.03, 0, 0.08, k);
      blendRot(c.armL.e, -0.12, 0, 0, k); blendRot(c.armR.e, -0.12, 0, 0, k);
      blendRot(c.torso, br * 0.015, 0, 0, k); blendRot(c.head, 0, Math.sin(t * 0.4 + c.phase) * 0.25, 0, k);
      hipY = 0.95 + br * 0.005;
    }
    if (!moving) blendRot(c.hips, 0, 0, 0, k);
    // pieds : à plat au sol pendant l'appui (compensation cuisse + genou), talon puis pointe en oscillation
    const fp = (leg, swing) => {
      if (!leg.foot) return 0;
      const sh = leg.t.rotation.x + leg.k.rotation.x;
      let x = -sh;
      if (swing >= 0) x += 0.42 * Math.pow(1 - swing, 3) - 0.2 * swing * swing; // décollement de la pointe, puis attaque talon
      leg.foot.rotation.x = lerp(leg.foot.rotation.x, x, moving ? 1 : k);
      return sh;
    };
    let uL = -1, uR = -1;
    if (moving) { const q = ((c.phase % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); uL = q > Math.PI / 2 && q < 1.5 * Math.PI ? (q - Math.PI / 2) / Math.PI : -1; const r = (q + Math.PI) % (2 * Math.PI); uR = r > Math.PI / 2 && r < 1.5 * Math.PI ? (r - Math.PI / 2) / Math.PI : -1; }
    fp(c.legL, uL); fp(c.legR, uR);
    if (moving && c.legL.foot) {
      // hauteur du bassin : le pied le plus bas touche le sol (ni flottant, ni enfoncé)
      const drop = (leg) => {
        const t = leg.t.rotation.x, kk = leg.k.rotation.x, pa = t + kk + leg.foot.rotation.x;
        return 0.04 + 0.43 * Math.cos(t) + 0.40 * Math.cos(t + kk) + 0.08 * Math.cos(pa) + Math.max(0, Math.sin(pa)) * 0.19 + Math.max(0, -Math.sin(pa)) * 0.1;
      };
      hipY = Math.max(drop(c.legL), drop(c.legR));
      c.hips.position.y = hipY; return;
    }
    c.hips.position.y = lerp(c.hips.position.y, hipY, k);
  };
})();
