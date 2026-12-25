/* LY10 — chargeur GLB (modèles légers de la ville) : instancing des répétitions, repli sur la géométrie simple si le chargement échoue.
   Groupes de maillage par suffixe de nom : « _tint » (teinte par instance), « _glow » (émissif, sans éclairage), sinon éclairé normal.
   Fichiers dans models/city/ (précachés : jeu hors ligne). Générés par tools/make_glb.py (Blender). */
(function () {
  'use strict';
  const LY = window.LY = window.LY || {};
  /* Voitures (tools/sculta/voitures.js) : 16 modèles de marques inventées, chacun en 3 niveaux de détail (L0 11,4 à 12,6k triangles, L1 2,3 à 2,8k, L2 0,85 à 1,04k). */
  const CARS = ['citadine', 'berline', 'suv', 'sportive', 'utilitaire', 'taxi', 'electrique', 'suv_compact', 'suv_luxe', 'tout_terrain', 'pickup', 'supercar', 'gt', 'berline_luxe', 'coupe', 'cabriolet'], CAR_LV = ['', '_l1', '_l2'];
  /* lot 7d : fréquence de chaque silhouette dans la circulation (ville 2026 : citadines et SUV d'abord, supercars rares) et demi-longueur (m) pour les collisions */
  const CAR_W = [4, 2, 3, 0.6, 1.5, 1.5, 2, 3, 1, 0.8, 0.8, 0.5, 0.5, 1.2, 0.7, 0.6], CAR_HL = [2.0, 2.42, 2.38, 2.26, 2.62, 2.4, 2.36, 2.12, 2.52, 2.4, 2.66, 2.38, 2.36, 2.64, 2.4, 1.96];
  const CAR_NAMES = []; for (const c of CARS) for (const l of CAR_LV) CAR_NAMES.push('voiture_' + c + l);
  const BOAT_NAMES = []; for (const b of ['jetski', 'vedette', 'voilier', 'yacht']) BOAT_NAMES.push('bateau_' + b, 'bateau_' + b + '_l1');
  for (const b of ['cargo', 'ferry', 'chalutier', 'voilier']) BOAT_NAMES.push('navire_' + b, 'navire_' + b + '_l1');
  const NAMES = CAR_NAMES.concat(BOAT_NAMES, ['avion_ligne', 'avion_ligne_l1', 'pieton', 'lampadaire', 'banc', 'arbre', 'palmier', 'poubelle', 'panneau', 'feux', 'passant_corps', 'passant_jambe', 'passant_bras', 'globe', 'etal', 'arbre_b', 'arbre_c', 'passant_corps_b','passant_corps_c','passant_corps_d','passant_corps_e','passant_corps_f','passant_corps_g','passant_corps_h','passant_bras_c','passant_bras_f']);
  const G = LY.Glb = { ready: false, failed: false, models: {}, loaded: 0, wanted: NAMES.length, dir: 'models/city/', stats: { instances: 0, draws: 0 } };
  const mats = {};
  function mat(kind, shiny) {
    const k = kind + (shiny ? 's' : '');
    if (mats[k]) return mats[k];
    const m = kind === 'glow' ? LY.matLueur(0.7, 0.8)
      : kind === 'feu' ? feuMat()
      : new THREE.MeshPhongMaterial({ vertexColors: true, shininess: shiny ? 38 : 0, specular: shiny ? 0x5a4a3a : 0 });
    if ((kind === 'base' || (kind === 'tint' && shiny)) && LY.Mat) LY.Mat.apply(m, 'objet'); // bois, écorce, métal, verre, laque (id matière dans l'alpha des couleurs)
    return mats[k] = m;
  }
  /* Feux des voitures : optiques éteintes le jour (verre teinté), allumées la nuit (G.hLum.uNuit). */
  function feuMat() {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true });
    m.onBeforeCompile = (sh) => { sh.uniforms.uNuit = G.hLum.uNuit;
      sh.fragmentShader = 'uniform float uNuit;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.42, 1.25, uNuit);'); };
    m.customProgramCacheKey = () => 'lyfeu';
    return m;
  }
  G.CARS = CARS; G.CAR_HL = CAR_HL; G.TAXI = CARS.indexOf('taxi'); G.VTC = CARS.indexOf('berline_luxe');
  const CAR_SUM = CAR_W.reduce((a, b) => a + b, 0);
  G.pickCar = function (r) { let u = r * CAR_SUM; for (let i = 0; i < CAR_W.length; i++) { u -= CAR_W[i]; if (u < 0) return i; } return 0; };   // r ∈ [0, 1)
  /* Modèle de voiture : type (index ou nom) et niveau de détail 0/1/2 ; en « bas », L0 n'est jamais utilisé. */
  G.car = function (t, lv) { const c = typeof t === 'number' ? CARS[t % CARS.length] : t; return 'voiture_' + c + CAR_LV[Math.max(lv | 0, LY.gfx && LY.gfx.lod < 1 ? 1 : 0)]; };
  /* Vent : balancement des feuillages par sommet (hauteur locale au carré), phase par instance. G.wind.uWind piloté par le jeu. */
  G.wind = { uTime: { value: 0 }, uWind: { value: 0.4 } };
  G.hLum = { uNuit: LY.uNuit, uDore: { value: 0 } };   // passants : liseré néon la nuit, contre-jour doré au soleil rasant (piloté par le jeu)
  /* Lampes du lieu de fête où l'on se trouve (toit, piscine, bars, cabaret) : la foule reçoit les mêmes couleurs que les personnages principaux.
     G.lampes.donne(U) quand le lieu est visible (U.uLa, U.uLc : 6 lampes, portée et couleur), G.lampes.rend(U) quand on le quitte. */
  G.lampes = { la: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -999, 0, 1)) }, lc: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, n: { value: 0 }, de: null,
    donne(U) { this.de = U; this.la.value = U.uLa.value; this.lc.value = U.uLc.value; this.n.value = 1; }, rend(U) { if (this.de === U) { this.de = null; this.n.value = 0; } } };
  function windMat(kind) {
    const k = 'w' + kind; if (mats[k]) return mats[k];
    const m = kind === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true }) : kind === 'feuille' ? LY.Feuillage.materiau() : new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 0, specular: 0 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = G.wind.uTime; sh.uniforms.uWind = G.wind.uWind;
      sh.vertexShader = 'uniform float uTime; uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        { float ph = uTime * 1.3 + instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
          float h = max(transformed.y - 1.5, 0.0);
          float a = (sin(ph) + 0.5 * sin(2.3 * ph + 1.0)) * uWind * 0.012 * h * h;
          float f = step(2.5, transformed.y) * uWind * 0.05 * sin(uTime * 7.0 + transformed.x * 3.1 + transformed.z * 2.3 + ph);
          transformed.x += a + f; transformed.z += 0.6 * a + f * 0.7; transformed.y += f * 0.5; }
        #endif`);
      if (kind === 'feuille') LY.Feuillage.patch(sh);
    };
    m.customProgramCacheKey = () => 'lywind' + kind;
    if (kind === 'base' && LY.Mat) LY.Mat.apply(m, 'objet');
    return mats[k] = m;
  }
  G.windMat = windMat; G.allege = (g, c) => allege(g, c);
  function part(mesh) {
    mesh.updateWorldMatrix(true, false);
    const geo = mesh.geometry.clone(); geo.applyMatrix4(mesh.matrixWorld);
    const nv = geo.attributes.position.count, id = new Float32Array(nv).fill(1);
    if (!geo.attributes.color) { // sécurité : sans couleurs de sommet, tout blanc
      geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(nv * 3).fill(1), 3));
    } else if (geo.attributes.color.itemSize === 4) { // r128 : couleur RGB ; l'alpha porte l'id de matière (1 mat, .88 écorce, .75 bois, .5 métal, .25 verre)
      const a = geo.attributes.color, o = new Float32Array(nv * 3), C = a.array.constructor, k = a.normalized ? 1 / (C === Uint8Array ? 255 : C === Uint16Array ? 65535 : 1) : 1;  // r128 : getX ne dénormalise pas
      for (let i = 0; i < nv; i++) { o[i * 3] = a.getX(i) * k; o[i * 3 + 1] = a.getY(i) * k; o[i * 3 + 2] = a.getZ(i) * k; id[i] = a.getW(i) * k; }
      geo.setAttribute('color', new THREE.BufferAttribute(o, 3));
    }
    geo.setAttribute('mtid', new THREE.BufferAttribute(id, 1));
    const nm = mesh.name || '';
    return { geo, kind: /glow/.test(nm) ? 'glow' : /_feu\b/.test(nm) ? 'feu' : /tint/.test(nm) ? 'tint' : 'base' };
  }
  function loadOne(name, file) {
    return new Promise((res, rej) => new THREE.GLTFLoader().load(file || G.dir + name + '.glb', (gl) => {
      const parts = []; gl.scene.updateMatrixWorld(true);
      gl.scene.traverse((o) => { if (o.isMesh) parts.push(part(o)); });
      if (!parts.length) return rej(new Error(name + ' : aucun maillage'));
      G.models[name] = { parts }; G.loaded++; res();
    }, undefined, rej));
  }
  /* Humains (maillage MakeHuman CC0, 8 morphologies) avec squelette de 22 os et peau 4 os par sommet.
     Les mouvements viennent de captures de mouvement réelles (marche + attente), cuites dans passants_anim.bin
     (matrices de peau 3×4 par os et par image, demi-flottants) par tools/anim_passants.py. S'ils manquent, la foule garde les anciens passants. */
  const HUM = 12;
  /* Humains MPFB2 (MakeHuman CC0) : humain_i.glb porte L1 (~7 000 tri., visage et mains gardés fins) et L2 (~1 500 tri.), humain_i_hd.glb porte L0 (~28 000 tri.,
     chargé seulement en haut/ultra/ciné). uv = (région, w2), uv2 = (j0·32+j1, j2·32+j3), texcoord_2 = (w0, w1), texcoord_3 = atlas (v du haut). */
  G.humainsLod = []; G.refJ = [];
  /* Têtes scannées (mint.gg, CC0 1.0) : une tête par variante, posée sur le cou MPFB (coupe inclinée), texture photo + relief + rugosité.
     tete_i.bin = 3 niveaux (h0 8 000 tri., h1 3 000, h2 1 450) ; tete_i_hd.bin = tête pleine (~18 000 tri.) en haut/ultra. */
  function peauTete(i, u) { const r = G.tetes[i].ref, k = 0.94 + 0.1 * u; return ((Math.min(255, r[0] * k * 255) << 16) | (Math.min(255, r[1] * k * 255) << 8) | Math.min(255, r[2] * k * 255)) >>> 0; }  // corps à la couleur de la photo, ± 5 % selon le passant
  G.tetes = null; G.teteBin = [];
  G.teteU = { a: { value: null }, n: { value: null }, ref: { value: Array.from({ length: HUM }, () => new THREE.Vector3(1, 1, 1)) }, eye: { value: Array.from({ length: HUM }, () => new THREE.Vector4(0.14, 1.6, 0.03, 0.012)) } };
  function loadTetes() {
    const hi = LY.gfx && LY.gfx.lod >= 2, L = new THREE.TextureLoader(), bin = (n) => fetch(G.dir + n).then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); });
    const ld = (n) => new Promise((res, rej) => L.load(G.dir + n + (hi ? '' : '_bas') + '.jpg', (t) => {
      t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; res(t); }, undefined, rej));
    return fetch(G.dir + 'tetes.json').then((r) => { if (!r.ok) throw new Error('tetes.json'); return r.json(); }).then((T) =>
      Promise.all([ld('tete_a'), ld('tete_n')].concat(T.map((t, i) => Promise.all([bin('tete_' + i + '.bin'), hi && t.hd ? bin('tete_' + i + '_hd.bin').catch(() => null) : null]).then(([b, h]) => { G.teteBin[i] = { bas: b, hd: h }; }))))
        .then(([a, n]) => {
          G.teteU.a.value = a; G.teteU.n.value = n;
          T.forEach((t, i) => { G.teteU.ref.value[i].set(t.ref[0], t.ref[1], t.ref[2]);
            G.teteU.eye.value[i].set((t.eyes[0][0] + t.eyes[1][0]) / 2, (t.eyes[0][1] + t.eyes[1][1]) / 2, (Math.abs(t.eyes[0][2]) + Math.abs(t.eyes[1][2])) / 2, t.hw); });
          G.tetes = T; }))
      .catch((e) => { G.tetes = null; console.warn('LY10 : têtes scannées indisponibles, visages MPFB.', e && e.message); });
  }
  /* Greffe : on retire du corps ce qui est au-dessus de la coupe du cou (peau, sourcils, cils, yeux, dents, bonnet), on borde proprement la peau
     du cou sous la coupe et on ajoute la tête (région 50 + variante). Raccord : le bas du cou scanné est recalé sur le cou du corps
     (même rayon, mêmes normales) → plus de dents de scie. Cheveux : les mèches MPFB (cartes alpha, coupes et teintes du passant) sont gardées
     et poussées hors du crâne scanné ; le « casque » du scan sous les mèches prend la teinte des cheveux (fraction négative de aReg.x). */
  function greffeTete(geo, i, nom, nu) {
    const t = G.tetes[i], B = G.teteBin[i]; if (!B) return;
    const useHd = nom === 'L0' && B.hd && t.hd, src = useHd ? t.hd : t.bas, buf = useHd ? B.hd : B.bas;
    const lv = src.lod[nom === 'L0' ? 'h0' : nom === 'L1' && LY.gfx && LY.gfx.lod >= (nu ? 1 : 2) ? 'h1' : 'h2'] || src.lod.h0;
    const m = src.nv, hp = new Float32Array(buf, src.pos, m * 3).slice(), hn = new Int8Array(buf, src.nor, m * 4), hu = new Uint16Array(buf, src.uv, m * 2), hj = new Uint8Array(buf, src.jw, m * 8);
    const hi = new Uint16Array(buf, lv[0], lv[1]);
    const P = geo.attributes.position, N = geo.attributes.normal, R = geo.attributes.aReg, I = geo.index, n = P.count;
    const [ox, oy, oz, nx, ny, nz] = t.plane, dd = (k) => (P.getX(k) - ox) * nx + (P.getY(k) - oy) * ny + (P.getZ(k) - oz) * nz;
    const sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
    const hnx = new Float32Array(m * 3); for (let k = 0; k < m; k++) { const x = hn[k * 4], y = hn[k * 4 + 1], z = hn[k * 4 + 2], l = Math.hypot(x, y, z) || 1; hnx[k * 3] = x / l; hnx[k * 3 + 1] = y / l; hnx[k * 3 + 2] = z / l; }
    const isHair = (k, r) => r === 4 && R.getY(k) < 2.0;   // atlas B : canal 0 = mèches ; 1–2 = sourcils, cils (ceux du scan suffisent)
    /* 1. Cou : chaque sommet du bas du cou scanné est recalé sur la surface réelle du cou du corps (point le plus proche des triangles de peau
       sous la coupe, normale interpolée) : 1,2 mm devant le bord du corps, puis 2 mm dedans plus bas → bord net, sans dents de scie, à tout niveau de détail. */
    const CUT = -0.004, tri = [], TG = 0.015, th = new Map(), tk = (x, y, z) => Math.floor(x / TG) + ',' + Math.floor(y / TG) + ',' + Math.floor(z / TG);
    for (let q = 0; q < I.count; q += 3) { const a = I.getX(q), b = I.getX(q + 1), c = I.getX(q + 2);
      if (Math.round(R.getX(a)) !== 3 || Math.round(R.getX(b)) !== 3 || Math.round(R.getX(c)) !== 3) continue;
      const da = dd(a), db = dd(b), dc = dd(c); if (Math.min(da, db, dc) > 0.004 || Math.max(da, db, dc) < -0.06) continue;
      const id = tri.length; tri.push([a, b, c]);
      const xs = [P.getX(a), P.getX(b), P.getX(c)], ys = [P.getY(a), P.getY(b), P.getY(c)], zs = [P.getZ(a), P.getZ(b), P.getZ(c)];
      for (let X = Math.floor(Math.min(...xs) / TG); X <= Math.floor(Math.max(...xs) / TG); X++) for (let Y = Math.floor(Math.min(...ys) / TG); Y <= Math.floor(Math.max(...ys) / TG); Y++)
        for (let Z = Math.floor(Math.min(...zs) / TG); Z <= Math.floor(Math.max(...zs) / TG); Z++) { const key = X + ',' + Y + ',' + Z; let L = th.get(key); if (!L) th.set(key, L = []); L.push(id); } }
    const V3 = THREE.Vector3, tA = new V3(), tB = new V3(), tC = new V3(), tP = new V3(), tQ = new V3(), TR = new THREE.Triangle(), BC = new V3();
    const proche = (x, y, z) => { let best = null, bd = 0.03; tP.set(x, y, z); const X = Math.floor(x / TG), Y = Math.floor(y / TG), Z = Math.floor(z / TG), vu = new Set();
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) { const L = th.get((X + a) + ',' + (Y + b) + ',' + (Z + c)); if (!L) continue;
        for (const id of L) { if (vu.has(id)) continue; vu.add(id); const [i0, i1, i2] = tri[id]; tA.set(P.getX(i0), P.getY(i0), P.getZ(i0)); tB.set(P.getX(i1), P.getY(i1), P.getZ(i1)); tC.set(P.getX(i2), P.getY(i2), P.getZ(i2));
          TR.set(tA, tB, tC); TR.closestPointToPoint(tP, tQ); const e = tQ.distanceTo(tP); if (e < bd) { bd = e; TR.getBarycoord(tQ, BC);
            let mx = N.getX(i0) * BC.x + N.getX(i1) * BC.y + N.getX(i2) * BC.z, my = N.getY(i0) * BC.x + N.getY(i1) * BC.y + N.getY(i2) * BC.z, mz = N.getZ(i0) * BC.x + N.getZ(i1) * BC.y + N.getZ(i2) * BC.z; const l = Math.hypot(mx, my, mz) || 1;
            best = [tQ.x, tQ.y, tQ.z, mx / l, my / l, mz / l, e]; } } }
      return best; };
    const off = (d) => 0.0012 - 0.0032 * sm(-0.006, -0.014, d);
    for (let k = 0; k < m; k++) { const x = hp[k * 3], y = hp[k * 3 + 1], z = hp[k * 3 + 2], d = (x - ox) * nx + (y - oy) * ny + (z - oz) * nz; let w = 1 - sm(-0.004, 0.026, d); if (w <= 0) continue;
      const b = proche(x, y, z); if (!b) continue; w *= 1 - sm(0.015, 0.03, b[6]);
      const o = off(d), tx = b[0] + b[3] * o, ty = b[1] + b[4] * o, tz = b[2] + b[5] * o;
      hp[k * 3] = x + (tx - x) * w; hp[k * 3 + 1] = y + (ty - y) * w; hp[k * 3 + 2] = z + (tz - z) * w;
      let qx = hnx[k * 3] + (b[3] - hnx[k * 3]) * w, qy = hnx[k * 3 + 1] + (b[4] - hnx[k * 3 + 1]) * w, qz = hnx[k * 3 + 2] + (b[5] - hnx[k * 3 + 2]) * w; const l2 = Math.hypot(qx, qy, qz) || 1;
      hnx[k * 3] = qx / l2; hnx[k * 3 + 1] = qy / l2; hnx[k * 3 + 2] = qz / l2; }
    /* 2. Mèches : écart de rayon crâne scanné − crâne MPFB par direction (grille 24 × 12 autour du centre de la tête), mèches poussées d'autant. */
    const [ex, ey] = t.eyes[0], GA = 24, GE = 12; let cx = 0, cy = 0, cz = 0, cn = 0;
    for (let k = 0; k < m; k++) { const d = (hp[k * 3] - ox) * nx + (hp[k * 3 + 1] - oy) * ny + (hp[k * 3 + 2] - oz) * nz; if (d > 0.1 && Math.abs(hp[k * 3 + 2]) < 0.15) { cx += hp[k * 3]; cy += hp[k * 3 + 1]; cz += hp[k * 3 + 2]; cn++; } }
    if (cn) { cx /= cn; cy /= cn; cz /= cn; } else { cx = ex - 0.07; cy = ey; }
    const cell = (x, y, z) => { x -= cx; y -= cy; z -= cz; const l = Math.hypot(x, y, z) || 1e-6, a = Math.floor((Math.atan2(z, x) + Math.PI) / (2 * Math.PI) * GA) % GA, e = Math.min(GE - 1, Math.floor((Math.asin(y / l) + Math.PI / 2) / Math.PI * GE)); return [e * GA + a, l]; };
    const smax = new Float32Array(GA * GE), bmax = new Float32Array(GA * GE);
    for (let k = 0; k < m; k++) { const d = (hp[k * 3] - ox) * nx + (hp[k * 3 + 1] - oy) * ny + (hp[k * 3 + 2] - oz) * nz; if (d < 0.02) continue; const [c, l] = cell(hp[k * 3], hp[k * 3 + 1], hp[k * 3 + 2]); if (l < 0.16) smax[c] = Math.max(smax[c], l); }
    for (let k = 0; k < n; k++) { const r = Math.round(R.getX(k)); if (r !== 3 && r !== 6) continue; if (dd(k) < 0.02) continue; const [c, l] = cell(P.getX(k), P.getY(k), P.getZ(k)); bmax[c] = Math.max(bmax[c], l); }
    let dl = new Float32Array(GA * GE), ok = new Uint8Array(GA * GE);
    for (let c = 0; c < GA * GE; c++) if (smax[c] > 0 && bmax[c] > 0) { dl[c] = smax[c] - bmax[c]; ok[c] = 1; }
    for (let it = 0; it < 12; it++) { const d2 = dl.slice(), o2 = ok.slice(); for (let e = 0; e < GE; e++) for (let a = 0; a < GA; a++) { const c = e * GA + a; if (ok[c]) continue; let s = 0, q = 0;
      for (const [ee, aa] of [[e, a - 1], [e, a + 1], [e - 1, a], [e + 1, a]]) { if (ee < 0 || ee >= GE) continue; const p = ee * GA + ((aa % GA) + GA) % GA; if (ok[p]) { s += dl[p]; q++; } }
      if (q) { d2[c] = s / q; o2[c] = 1; } } dl = d2; ok = o2; }
    const hairP = [];
    for (let k = 0; k < n; k++) { const r = Math.round(R.getX(k)); if (!isHair(k, r)) continue;
      const [c, l] = cell(P.getX(k), P.getY(k), P.getZ(k)), f = (Math.min(0.05, Math.max(-0.006, dl[c])) + 0.003) / l;
      P.setXYZ(k, P.getX(k) + (P.getX(k) - cx) * f, P.getY(k) + (P.getY(k) - cy) * f, P.getZ(k) + (P.getZ(k) - cz) * f); hairP.push(P.getX(k), P.getY(k), P.getZ(k)); }
    const HG = 0.02, hash = new Map(), hk = (x, y, z) => Math.floor(x / HG) + ',' + Math.floor(y / HG) + ',' + Math.floor(z / HG);
    for (let q = 0; q < hairP.length; q += 3) { const key = hk(hairP[q], hairP[q + 1], hairP[q + 2]); let a = hash.get(key); if (!a) hash.set(key, a = []); a.push(q); }
    const hairD = (x, y, z) => { let b = 1; const X = Math.floor(x / HG), Y = Math.floor(y / HG), Z = Math.floor(z / HG);
      for (let a = -1; a <= 1; a++) for (let b2 = -1; b2 <= 1; b2++) for (let c = -1; c <= 1; c++) { const L = hash.get((X + a) + ',' + (Y + b2) + ',' + (Z + c)); if (L) for (const q of L) b = Math.min(b, Math.hypot(hairP[q] - x, hairP[q + 1] - y, hairP[q + 2] - z)); }
      return b; };
    const sp = hairP.length > 3000 ? 0.012 : 0.02;   // niveaux lointains : mèches plus clairsemées
    /* 3. Coupe du corps et assemblage. La peau du cou (3/6) garde tout triangle qui a un sommet sous la coupe ; ses sommets au-dessus sont
       ramenés sur la coupe le long de l'arête vers le plus bas voisin → bord du corps rectiligne, sans trou même aux niveaux grossiers. */
    const cut = new Uint8Array(n), skin = (r) => r === 3 || r === 6, epaule = (k) => Math.abs(P.getZ(k) - oz) > 0.078 && dd(k) < 0.07;  // épaules nues au-dessus du plan de coupe : gardées (sinon aplaties en plateau)
    for (let k = 0; k < n; k++) { const r = Math.round(R.getX(k)); cut[k] = ((r === 4 && !isHair(k, r)) || r === 5 || r === 9) ? 1 : skin(r) && dd(k) > CUT && !(nu && epaule(k)) ? 2 : 0; }
    const idx = [], bas = new Int32Array(n).fill(-1), Dk = new Float32Array(n); for (let k = 0; k < n; k++) Dk[k] = cut[k] === 2 ? dd(k) : 0;
    for (let q = 0; q < I.count; q += 3) { const t3 = [I.getX(q), I.getX(q + 1), I.getX(q + 2)]; if (t3.some((v) => cut[v] === 1)) continue;
      const lo = t3.filter((v) => cut[v] !== 2); if (!lo.length) continue;
      if (lo.length < 3) { if (t3.some((v) => cut[v] !== 2 && !skin(Math.round(R.getX(v))))) continue;
        let b = lo[0], bd = dd(lo[0]); for (const v of lo) { const e = dd(v); if (e < bd) { bd = e; b = v; } }
        for (const v of t3) if (cut[v] === 2 && (bas[v] < 0 || bd < dd(bas[v]))) bas[v] = b; }
      idx.push(t3[0], t3[1], t3[2]); }
    for (let k = 0; k < n; k++) { const b = bas[k]; if (b < 0) continue; const db = dd(b), f = (CUT - db) / Math.max(1e-6, Dk[k] - db);
      P.setXYZ(k, P.getX(b) + (P.getX(k) - P.getX(b)) * f, P.getY(b) + (P.getY(k) - P.getY(b)) * f, P.getZ(b) + (P.getZ(k) - P.getZ(b)) * f);
      const mx = N.getX(b) + (N.getX(k) - N.getX(b)) * f, my = N.getY(b) + (N.getY(k) - N.getY(b)) * f, mz = N.getZ(b) + (N.getZ(k) - N.getZ(b)) * f, l = Math.hypot(mx, my, mz) || 1; N.setXYZ(k, mx / l, my / l, mz / l); }
    // tête 7 : le scan garde une bande d'épaules plate (jusqu'à 33 cm) au niveau de la coupe, visible sur un corps en maillot → retirée
    const robe = nu === 'robe', bande = (k) => (i === 7 || robe && i !== 4) && Math.abs(hp[k * 3 + 2] - oz) > (robe ? 0.068 : 0.075) && (hp[k * 3] - ox) * nx + (hp[k * 3 + 1] - oy) * ny + (hp[k * 3 + 2] - oz) * nz < 0.05;
    for (let q = 0; q < hi.length; q += 3) if (!bande(hi[q]) && !bande(hi[q + 1]) && !bande(hi[q + 2])) idx.push(n + hi[q], n + hi[q + 1], n + hi[q + 2]);
    for (const key of Object.keys(geo.attributes)) {
      const A = geo.attributes[key], d = A.itemSize, o = new Float32Array((n + m) * d);
      for (let k = 0; k < n; k++) for (let c = 0; c < d; c++) o[k * d + c] = c === 0 ? A.getX(k) : c === 1 ? A.getY(k) : c === 2 ? A.getZ(k) : A.getW(k);
      if (key === 'aReg') for (let k = 0; k < n; k++) if (Math.round(R.getX(k)) === 3) { const f = sm(-0.065, -0.03, dd(k)); if (f > 0.001) o[k * d] = 3 - Math.min(f, 0.999) * 0.4; }  // peau du corps près de la coupe : unie (même ton que le bas du cou scanné)
      for (let k = 0; k < m; k++) { const w = n * d + k * d;
        if (key === 'position') { o[w] = hp[k * 3]; o[w + 1] = hp[k * 3 + 1]; o[w + 2] = hp[k * 3 + 2]; }
        else if (key === 'normal') { o[w] = hnx[k * 3]; o[w + 1] = hnx[k * 3 + 1]; o[w + 2] = hnx[k * 3 + 2]; }
        else if (key === 'aReg') { const X = hp[k * 3], Y = hp[k * 3 + 1], Z = hp[k * 3 + 2], px = X - ox, py = Y - oy, pz = Z - oz, dh = px * nx + py * ny + pz * nz, rx = px - nx * dh, rz = pz - nz * dh;
          const bl = Math.max(Math.max(0, hn[k * 4 + 3]) / 127, (1 - sm(0.012, 0.06, dh)) * (1 - sm(0.06, 0.075, Math.hypot(rx, rz))));  // cou : peau unie sur 1–6 cm (le scan y est taché), pas les cheveux longs
          let hz = 0; if (bl < 0.01 && hairP.length && dh > 0.03) { const face = sm(ex - 0.065, ex - 0.035, X) * (1 - sm(ey + 0.025, ey + 0.05, Y)); hz = (1 - sm(sp * 0.6, sp * 1.4, hairD(X, Y, Z))) * (1 - face);
            hz = Math.max(hz, (1 - sm(ex - 0.125, ex - 0.105, X)) * sm(ey - 0.05, ey - 0.025, Y), (1 - sm(ex - 0.075, ex - 0.055, X)) * sm(ey + 0.012, ey + 0.03, Y), sm(ey + 0.07, ey + 0.085, Y) * (1 - sm(ex - 0.05, ex - 0.03, X))); }  // nuque et dessus du crâne : jamais le bonnet lisse du scan
          o[w] = 50 + i + (bl > 0.001 ? Math.min(bl, 0.999) * 0.4 : -Math.min(hz, 0.999) * 0.4); o[w + 1] = hu[k * 2] / 65535; o[w + 2] = hu[k * 2 + 1] / 65535; }
        else if (key === 'aJ') { for (let c = 0; c < 4; c++) o[w + c] = hj[k * 8 + c] + Math.min(1, hj[k * 8 + 4 + c] / 255) * 0.99; }
        else if (key === 'color') { const rf = G.tetes[i].ref; for (let c = 0; c < d; c++) o[w + c] = c < 3 ? rf[c] : 1; } }  // couleur = peau de référence du scan (raccord du cou)
      geo.setAttribute(key, new THREE.BufferAttribute(o, d));
    }
    geo.setIndex(new THREE.BufferAttribute(n + m > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  }
  function prepHum(geo, i, nom, nu) {
    const A = geo && geo.attributes;
    if (geo) geo.morphAttributes = {};
    if (!geo || !A.uv || !A.uv2 || !A.texcoord_2 || !A.texcoord_3) throw new Error('humain_' + i + ' ' + nom + ' incomplet');
    const n = A.position.count, rg = new Float32Array(n * 3), J = new Float32Array(n * 4), u = A.uv, u2 = A.uv2, u3 = A.texcoord_2, u4 = A.texcoord_3;
    for (let k = 0; k < n; k++) {  // les 1 − v écrits côté Blender sont déjà défaits par l'exporteur glTF
      const p = Math.round(u2.getX(k)), q = Math.round(u2.getY(k)), w0 = u3.getX(k), w1 = u3.getY(k), w2 = u.getY(k);
      rg[k * 3] = u.getX(k); rg[k * 3 + 1] = u4.getX(k); rg[k * 3 + 2] = u4.getY(k);
      const w3 = Math.max(0, 1 - w0 - w1 - w2); J.set([(p >> 5) + w0 * 0.99, (p & 31) + w1 * 0.99, (q >> 5) + w2 * 0.99, (q & 31) + w3 * 0.99], k * 4);  // os + poids dans un seul attribut (limite de 16)
    }
    /* L2 : la décimation de Blender moyenne les UV où sont rangés les numéros d'os → quelques sommets liés au mauvais os (pointe à l'épaule,
       tête cassée vers l'avant). On reprend os et poids du sommet L1 le plus proche de même région. */
    if (nom === 'L1') G.refJ[i] = { P: A.position.array.slice(), J: J.slice(), R: rg.slice() };
    else if (nom === 'L2' && G.refJ[i]) { const F = G.refJ[i], C = 0.04, H = new Map(), key = (x, y, z) => Math.floor(x / C) + ',' + Math.floor(y / C) + ',' + Math.floor(z / C);
      for (let k = 0; k < F.P.length / 3; k++) { const s = key(F.P[k * 3], F.P[k * 3 + 1], F.P[k * 3 + 2]); let L = H.get(s); if (!L) H.set(s, L = []); L.push(k); }
      const P = A.position;
      for (let k = 0; k < n; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), r = Math.round(rg[k * 3]), X = Math.floor(x / C), Y = Math.floor(y / C), Z = Math.floor(z / C); let b = -1, bd = Infinity;
        for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (let e = -1; e <= 1; e++) { const L = H.get((X + a) + ',' + (Y + c) + ',' + (Z + e)); if (L) for (const q of L) {
          const d = (F.P[q * 3] - x) ** 2 + (F.P[q * 3 + 1] - y) ** 2 + (F.P[q * 3 + 2] - z) ** 2 + (Math.round(F.R[q * 3]) === r ? 0 : 0.0004); if (d < bd) { bd = d; b = q; } } }
        if (b >= 0) for (let c = 0; c < 4; c++) J[k * 4 + c] = F.J[b * 4 + c]; }
      delete G.refJ[i]; }
    geo.setAttribute('aReg', new THREE.BufferAttribute(rg, 3)); geo.setAttribute('aJ', new THREE.BufferAttribute(J, 4));
    for (const k of ['uv', 'uv2', 'texcoord_2', 'texcoord_3']) geo.deleteAttribute(k);
    if (nu !== true) ourlet(geo, rg); lisseNormales(geo);
    if (LY.Mode && nu !== true) LY.Mode.chaussures(geo, null, i);  // nu : corps de baigneur (maillot modelé, pieds nus)
    cavite(geo);
    if (G.tetes && G.tetes[i]) greffeTete(geo, i, nom, nu);
    const R = geo.attributes.aReg;
    geo.setAttribute('aRegV', R); geo.deleteAttribute('aReg');
    geo.computeBoundingSphere();
    return geo;
  }
  /* Ourlet du haut : les sommets du bord inférieur du haut (région 1) sont ramenés à une même hauteur → bas de t-shirt droit, sans dents. */
  function ourlet(geo, rg) {
    const P = geo.attributes.position, I = geo.index; if (!I) return;
    const id = new Int32Array(P.count), K = new Map();
    for (let k = 0; k < P.count; k++) { const s = Math.round(P.getX(k) * 2000) + ',' + Math.round(P.getY(k) * 2000) + ',' + Math.round(P.getZ(k) * 2000); let v = K.get(s); if (v === undefined) K.set(s, v = k); id[k] = v; }
    const top = (k) => Math.round(rg[k * 3]) === 1, E = new Map(); let ymin = Infinity, ymax = -Infinity;
    for (let t = 0; t < I.count; t += 3) { const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); if (!top(a) || !top(b) || !top(c)) continue;
      for (const [u, w] of [[a, b], [b, c], [c, a]]) { const p = id[u], q = id[w], s = p < q ? p + ':' + q : q + ':' + p; E.set(s, (E.get(s) || 0) + 1); }
      for (const k of [a, b, c]) { ymin = Math.min(ymin, P.getY(k)); ymax = Math.max(ymax, P.getY(k)); } }
    if (!isFinite(ymin)) return;
    const B = new Set(); for (const [s, n] of E) if (n === 1) { const [p, q] = s.split(':'); B.add(+p); B.add(+q); }
    const lim = ymin + Math.min(0.12, (ymax - ymin) * 0.2), bas = [...B].filter((k) => P.getY(k) < lim);
    if (bas.length < 6) return;
    const ys = bas.map((k) => P.getY(k)).sort((x, y) => x - y), med = ys[ys.length >> 1], W = new Set(bas.filter((k) => Math.abs(P.getY(k) - med) < 0.07));
    for (let k = 0; k < P.count; k++) if (W.has(id[k]) && top(k)) P.setY(k, med);
    /* ourlets de manches : bord libre du haut lissé le long de sa boucle (plus de dents de scie) */
    const NB = new Map(); for (const [s, n] of E) if (n === 1) { const [p, q] = s.split(':').map(Number); if (W.has(p) || W.has(q)) continue;
      (NB.get(p) || NB.set(p, []).get(p)).push(q); (NB.get(q) || NB.set(q, []).get(q)).push(p); }
    const V = new Map(); for (const k of NB.keys()) V.set(k, [P.getX(k), P.getY(k), P.getZ(k)]);
    for (let it = 0; it < 4; it++) { const N = new Map();
      for (const [k, nb] of NB) { const v = V.get(k); if (nb.length !== 2) { N.set(k, v); continue; } const a = V.get(nb[0]), b = V.get(nb[1]);
        N.set(k, [0, 1, 2].map((j) => v[j] * 0.5 + (a[j] + b[j]) * 0.25)); }
      for (const [k, v] of N) V.set(k, v); }
    for (let k = 0; k < P.count; k++) { const v = V.get(id[k]); if (v && top(k)) P.setXYZ(k, v[0], v[1], v[2]); }
    P.needsUpdate = true;
  }
  /* Normales lissées entre sommets confondus (coutures d'UV) : plus d'épaules à facettes ; arêtes vives (> 60°) conservées. */
  /* Visage : occlusion des creux (orbites, ailes du nez, commissures, sous le menton), zone de barbe, cernes et zone T,
     calculées une fois au chargement et rangées dans la longueur de la normale (1 − code × 0,0008), décodées par le shader. */
  function cavite(geo) {
    const P = geo.attributes.position, N0 = geo.attributes.normal, Rg = geo.attributes.aReg; if (!N0 || !Rg) return;
    const N = N0.array instanceof Float32Array && !N0.normalized ? N0 : new THREE.BufferAttribute(Float32Array.from({ length: N0.count * 3 }, (_, k) => [N0.getX, N0.getY, N0.getZ][k % 3].call(N0, Math.floor(k / 3))), 3);
    const n = P.count, reg = (k) => Math.round(Rg.array[k * 3]);
    let ex = 0, ey = 0, ez = 0, ne = 0; for (let k = 0; k < n; k++) if (reg(k) === 5) { ex += P.getX(k); ey += P.getY(k); ez += P.getZ(k); ne++; }
    if (!ne) return; ex /= ne; ey /= ne; ez /= ne;
    let cx = 0, cz = 0, nc = 0; for (let k = 0; k < n; k++) if (reg(k) === 3 && P.getY(k) > ey - 0.03 && Math.hypot(P.getX(k) - ex, P.getZ(k) - ez) < 0.16) { cx += P.getX(k); cz += P.getZ(k); nc++; }
    if (!nc) return; cx /= nc; cz /= nc; let fx = ex - cx, fz = ez - cz; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;   // avant du visage
    const C = 0.03, G = new Map(), cle = (a, b, c) => ((a + 512) * 1024 + b + 512) * 1024 + c + 512, key = (x, y, z) => cle(Math.floor(x / C), Math.floor(y / C), Math.floor(z / C)), RR = [0.022, 0.05];  // clés entières et positions à plat : même résultat, chargement bien plus court
    const XYZ = new Float32Array(n * 3); for (let k = 0; k < n; k++) { XYZ[k * 3] = P.getX(k); XYZ[k * 3 + 1] = P.getY(k); XYZ[k * 3 + 2] = P.getZ(k); }
    const tete = (k) => P.getY(k) > ey - 0.24 && Math.hypot(P.getX(k) - ex, P.getZ(k) - ez) < 0.24;
    for (let k = 0; k < n; k++) { const r = reg(k); if (r === 4 || !tete(k)) continue; const s = key(P.getX(k), P.getY(k), P.getZ(k)); let a = G.get(s); if (!a) G.set(s, a = []); a.push(k); }
    const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let k = 0; k < n; k++) {
      const r = reg(k); if ((r !== 3 && r !== 5) || !tete(k)) continue;
      const x = P.getX(k), y = P.getY(k), z = P.getZ(k), nx = N.getX(k), ny = N.getY(k), nz = N.getZ(k);
      const gx = Math.floor(x / C), gy = Math.floor(y / C), gz = Math.floor(z / C); let ao = 0;
      for (const Rr of RR) { let o = 0, w = 0; const m = Math.ceil(Rr / C);
        for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) for (let l = -m; l <= m; l++) { const a = G.get(cle(gx + i, gy + j, gz + l)); if (!a) continue;
          for (const q of a) { const dx = XYZ[q * 3] - x, dy = XYZ[q * 3 + 1] - y, dz = XYZ[q * 3 + 2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < 4e-6 || d2 > Rr * Rr) continue; const d = Math.sqrt(d2);
            const f = 1 - d / Rr; o += Math.max(0, (dx * nx + dy * ny + dz * nz) / d) * f; w += f; } }
        if (w > 0) ao = Math.max(ao, Math.min(1, (o / w) * (Rr < 0.03 ? 3.2 : 2.6))); }
      const dx = x - ex, dy = y - ey, dz = z - ez, df = dx * fx + dz * fz, ds = Math.abs(dx * fz - dz * fx);
      const barbe = r === 3 ? ss(-0.15, -0.125, dy) * (1 - ss(-0.06, -0.047, dy)) * (1 - ss(0.052, 0.07, ds)) * ss(-0.07, -0.04, df) : 0;
      const cerne = r === 3 ? ss(-0.032, -0.022, dy) * (1 - ss(-0.012, -0.004, dy)) * ss(0.012, 0.02, ds) * (1 - ss(0.042, 0.052, ds)) * ss(-0.01, 0.005, df) : 0;
      const zt = r === 3 ? (1 - ss(0.012, 0.022, ds)) * ss(-0.06, -0.05, dy) * (1 - ss(0.0, 0.015, dy)) * ss(-0.005, 0.01, df) : 0;
      const code = Math.round(ao * 15) + 16 * Math.round(barbe * 7) + 128 * Math.round(cerne * 3) + 512 * Math.round(zt);
      if (code) { const L = (1 - code * 0.0008) / (Math.hypot(nx, ny, nz) || 1); N.setXYZ(k, nx * L, ny * L, nz * L); }
    }
    if (N !== N0) geo.setAttribute('normal', N); N.needsUpdate = true;
  }
  function lisseNormales(geo) {
    const P = geo.attributes.position, Nn = geo.attributes.normal; if (!Nn) return;
    const K = new Map();
    for (let k = 0; k < P.count; k++) { const s = Math.round(P.getX(k) * 4000) + ',' + Math.round(P.getY(k) * 4000) + ',' + Math.round(P.getZ(k) * 4000);
      let a = K.get(s); if (!a) K.set(s, a = [0, 0, 0]); a[0] += Nn.getX(k); a[1] += Nn.getY(k); a[2] += Nn.getZ(k); }
    for (let k = 0; k < P.count; k++) { const s = Math.round(P.getX(k) * 4000) + ',' + Math.round(P.getY(k) * 4000) + ',' + Math.round(P.getZ(k) * 4000), a = K.get(s);
      const l = Math.hypot(a[0], a[1], a[2]) || 1, x = a[0] / l, y = a[1] / l, z = a[2] / l;
      if (x * Nn.getX(k) + y * Nn.getY(k) + z * Nn.getZ(k) > 0.5) Nn.setXYZ(k, x, y, z); }
    Nn.needsUpdate = true;
  }
  function glbMeshes(url) {
    return new Promise((res, rej) => new THREE.GLTFLoader().load(url, (gl) => {
      const m = {}; gl.scene.updateMatrixWorld(true);
      gl.scene.traverse((o) => { if (o.isMesh) m[o.name.replace(/\..*$/, '').replace(/^(L\d)\d{3}$/, '$1')] = part(o).geo; });  // « L0.001 » devient « L0001 » une fois nettoyé par GLTFLoader
      res(m);
    }, undefined, rej));
  }
  function loadHum(i, tp) {
    const hd = LY.gfx && LY.gfx.lod >= 1;  // L0 (lisse) dès « moyen », réservé aux tout proches
    return Promise.all([glbMeshes(G.dir + 'humain_' + i + '.glb'), hd ? glbMeshes(G.dir + 'humain_' + i + '_hd.glb').catch((e) => { console.warn('LY10 : humain_' + i + '_hd indisponible', e && e.message); return {}; }) : Promise.resolve({}), tp]).then(([m, h]) => {
      const L1 = prepHum(m.L1, i, 'L1'), L2 = m.L2 ? prepHum(m.L2, i, 'L2') : L1, L0 = h.L0 ? prepHum(h.L0, i, 'L0') : null;
      const L3 = LY.gfx && LY.gfx.touch && LY.gfx.lod < 2 && m.L2 ? allege(L2, 0.05, 'aRegV') : null;  // silhouette lointaine (~1 200 tri.), téléphone bas/moyen
      G.humainsLod[i] = [L0, L1, L2, L3]; G.humains[i] = L1;
    });
  }
  /* Mêmes 12 personnes, autre tenue, chargées à la demande, une fois par personne (tools/mpfb_humains.py) :
     baigneur (BAIN=1, corps pieds nus et maillot modelé), soiree (SOIR=1, robes et costumes ; sept personnes : LY.Glb.SOIREE). */
  G.baigneursLod = []; G.soireesLod = []; G.SOIREE = { f: [4, 5, 10, 11], h: [0, 1, 2] };
  function loadTenue(nom, i, nu, sortie, P) {
    if (P[i]) return P[i];
    const hd = LY.gfx && LY.gfx.lod >= 2;
    return (P[i] = Promise.all([glbMeshes(G.dir + nom + '_' + i + '.glb'), hd ? glbMeshes(G.dir + nom + '_' + i + '_hd.glb').catch(() => ({})) : {}]).then(([m, h]) => {
      const pres = LY.gfx && LY.gfx.lod === 1 ? m.L1.clone() : null;  // « moyen » : de tout près, même corps et tête du scan non simplifiée
      const L1 = prepHum(m.L1, i, 'L1', nu), L2 = prepHum(m.L2, i, 'L2', nu), L0 = h.L0 ? prepHum(h.L0, i, 'L0', nu) : pres ? prepHum(pres, i, 'L0', nu) : null;
      const L3 = nu !== true && LY.gfx && LY.gfx.touch && LY.gfx.lod < 2 ? allege(L2, 0.05, 'aRegV') : null;
      return (sortie[i] = [L0, L1, L2, L3]);
    }).catch((e) => { console.warn('LY10 : ' + nom + '_' + i + ' indisponible', e && e.message); return null; }));
  }
  const bainP = [], soirP = [], loadBaigneur = (i) => loadTenue('baigneur', i, true, G.baigneursLod, bainP);
  /** Tenues de soirée : rend une promesse, vraie quand les personnes demandées sont prêtes. */
  G.chargeSoiree = (L) => Promise.all((L || G.SOIREE.f.concat(G.SOIREE.h)).map((i) => loadTenue('soiree', i, G.SOIREE.f.includes(i) ? 'robe' : false, G.soireesLod, soirP))).then((r) => r.every(Boolean));
  /* Atlas : A = peaux (4 tuiles 1024, valeur × 0,5), reliefs des 11 tenues (512), yeux ; B = cheveux/sourcils/cils, un élément par canal. */
  G.atlas = null;
  function loadAtlas() {
    const bas = LY.gfx && LY.gfx.lod < 1, L = new THREE.TextureLoader(), ld = (n) => new Promise((res, rej) => L.load(G.dir + n + (bas ? '_bas' : '') + '.jpg', (t) => {
      t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; res(t); }, undefined, rej));
    return Promise.all([ld('humains_a'), ld('humains_b')]).then(([a, b]) => { G.atlas = { a, b }; });
  }
  function h2f(h) { const e = (h >> 10) & 31, m = h & 1023, sg = h & 0x8000 ? -1 : 1; return e === 0 ? sg * m * 5.960464477539063e-8 : e === 31 ? (m ? NaN : sg * Infinity) : sg * (1 + m / 1024) * Math.pow(2, e - 15); }
  /* Les clips reciblés gardent la tête trop penchée (regard au sol, yeux qui semblent fermés) : on relève la tête de chaque clip
     vers un angle cible (moyenne du clip), en tournant l'os « head » autour de son articulation de repos (axe latéral z). */
  const TETE = { telephone: -24, age: -22 };
  function redresseTete(M, f) {
    const hb = M.os ? M.os.indexOf('head') : -1; if (hb < 0 || !M.variants) return;
    const W = M.width, at = (r, k) => (r * W + hb * 3 + k) * 4;
    M.variants.forEach((v) => { const p = v.h && v.h[hb]; if (!p || !v.clips) return;
      Object.keys(v.clips).forEach((nm) => { const c = v.clips[nm]; let s = 0;
        for (let i = 0; i < c.n; i++) { const o = at(c.row + i, 0); s += Math.asin(Math.max(-1, Math.min(1, f[o + 4 * W * 0 + 4] / Math.hypot(f[o], f[o + 4], f[o + 8])))); }
        const d = Math.max(0, Math.min(0.9, (TETE[nm] != null ? TETE[nm] : -4) * Math.PI / 180 - s / c.n)); if (d < 0.01) return;
        const co = Math.cos(d), si = Math.sin(d);
        for (let i = 0; i < c.n; i++) { const o = at(c.row + i, 0);
          for (let k = 0; k < 3; k++) { const q = o + k * 4, a = f[q], b = f[q + 1], z = f[q + 2], tr = f[q + 3];
            const na = a * co + b * si, nb = -a * si + b * co;            // L·Rz(d)
            const rx = p[0] - (p[0] * co - p[1] * si), ry = p[1] - (p[0] * si + p[1] * co); // p - R p
            f[q] = na; f[q + 1] = nb; f[q + 3] = tr + a * rx + b * ry; void z; } } }); });
  }
  function loadAnim() {
    return Promise.all([fetch(G.dir + 'passants_anim.json').then((r) => r.json()), fetch(G.dir + 'passants_anim.bin').then((r) => r.arrayBuffer())]).then(([M, buf]) => {
      const h = new Uint16Array(buf), f = new Float32Array(h.length);
      if (h.length !== M.rows * M.width * 4) throw new Error('passants_anim : taille');
      for (let k = 0; k < h.length; k++) f[k] = h2f(h[k]);
      redresseTete(M, f);
      const t = new THREE.DataTexture(f, M.width, M.rows, THREE.RGBAFormat, THREE.FloatType);
      t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
      G.anim = { meta: M, tex: t };
    });
  }
  /* Mobilier urbain Sculta (tools/sculta/, assets/props/) : courbes lissées, ≤ 2 000 tri. ; « p:nom » = niveau proche (« _m » sur téléphone bas/moyen),
     « p:nom_l » = niveau lointain. Absent → les anciens modèles / formes simples restent. */
  const PROPS = ['lampadaire', 'banc', 'poubelle', 'panneau', 'fontaine', 'abribus', 'potelet', 'borne', 'jardiniere', 'cypres', 'feuillu', 'palmier', 'etal'];
  G.propsDir = 'assets/props/';
  function loadProps() {
    const near = LY.gfx && LY.gfx.lod < 2 ? '_m' : '';
    return Promise.all(PROPS.map((n) => Promise.all([loadOne('p:' + n, G.propsDir + n + near + '.glb'), loadOne('p:' + n + '_l', G.propsDir + n + '_l.glb')])
      .catch((e) => { delete G.models['p:' + n]; console.warn('LY10 : mobilier ' + n + ' indisponible.', e && e.message); })));
  }
  /* Modules de façade Sculta (lot 7, tools/sculta/batiments/) : téléphone bas/moyen → niveau léger « _l » seul, comme modèle proche. */
  const FAC = ['fenetre', 'fenetre_nu', 'balcon', 'cheminee', 'corniche'];
  const XL = ['balcon'];  // téléphone : niveau très lointain en plus du niveau léger
  function loadFac() {
    const tel = LY.gfx && LY.gfx.lod < 2;
    return Promise.all(FAC.map((n) => (tel ? Promise.all([loadOne('p:' + n, G.propsDir + n + '_l.glb')].concat(XL.includes(n) ? [loadOne('p:' + n + '_l', G.propsDir + n + '_xl.glb')] : [])) : Promise.all([loadOne('p:' + n, G.propsDir + n + '.glb'), loadOne('p:' + n + '_l', G.propsDir + n + '_l.glb')]))
      .catch((e) => { delete G.models['p:' + n]; console.warn('LY10 : module de façade ' + n + ' indisponible.', e && e.message); })));
  }
  G.loadOne = loadOne;
  G.prop = (n) => G.models['p:' + n] ? 'p:' + n : null;
  G.humains = [];
  G.promise = (!THREE.GLTFLoader ? Promise.reject(new Error('GLTFLoader indisponible')) : Promise.all(NAMES.map((n) => loadOne(n)).concat([loadProps(), loadFac()])))
    .then(() => { const tp = loadTetes(); return Promise.all([loadAnim(), loadAtlas(), tp].concat(Array.from({ length: HUM }, (_, i) => loadHum(i, tp)))).catch((e) => { G.humains = []; console.warn('LY10 : humains indisponibles, anciens passants.', e && e.message); }); })
    .then(() => { if (LY.Feuillage) try { LY.Feuillage.installe(G); } catch (e) { console.warn('LY10 : feuillage simple conservé.', e && e.message); } G.ready = true; })
    .catch((e) => { G.failed = true; console.warn('LY10 : modèles GLB indisponibles, formes simples conservées.', e && e.message); });
  // tests : forcer l'échec (LY.Glb.dir = 'absent/' avant chargement n'est pas possible : le chargement démarre au script) — voir G.simulateFail
  G.simulateFail = function () { G.ready = false; G.failed = true; G.models = {}; };

  const lq = new THREE.Quaternion(), zax = new THREE.Vector3(0, 0, 1), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), cc = new THREE.Color();

  /* Occlusion ambiante de contact : taches sombres douces au sol sous chaque objet (une seule instance de dessin). Force réglée par LY.gfx.ao (0 = coupée). */
  let aoTex = null;
  function aoTexture() {
    if (aoTex) return aoTex;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(20,10,4,0.85)'); g.addColorStop(0.55, 'rgba(20,10,4,0.38)'); g.addColorStop(1, 'rgba(20,10,4,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return aoTex = new THREE.CanvasTexture(c);
  }
  /* list : [{x, z, y, rx, rz, rot}] (rayons de la tache en mètres) */
  G.contactAO = function (list) {
    const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mt = new THREE.MeshBasicMaterial({ map: aoTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true });
    const im = new THREE.InstancedMesh(geo, mt, Math.max(1, list.length)); im.count = list.length; im.frustumCulled = false; im.renderOrder = 2;
    list.forEach((o, i) => { qq.setFromAxisAngle(up, o.rot || 0); m4.compose(vv.set(o.x, (o.y || 0.16) + 0.02, o.z), qq, ss.set(o.rx, 1, o.rz)); im.setMatrixAt(i, m4); });
    im.instanceMatrix.needsUpdate = true;
    const apply = () => { const a = (LY.gfx && LY.gfx.ao) || 0; im.visible = a > 0; mt.opacity = Math.min(1, a); };
    apply(); if (LY.gfx && LY.gfx.onChange) LY.gfx.onChange(apply);
    return im;
  };

  /* Ombres de contact sous les pieds de tous les personnages proches (moins de 25 m) : une tache par pied, qui pâlit quand il se lève,
     et une tache large et douce sous le corps. Une seule instance de dessin pour toute la scène ; force réglée par LY.gfx.ao (0 = coupée). */
  const PIED = { viv: new Set(), fixes: new Map(), foules: [], max: 200, n: 0, im: null, a: null };
  const pw = new THREE.Vector3(), pw2 = new THREE.Vector3(), pc = new THREE.Vector3(), pM = new THREE.Matrix4(), pR = new THREE.Matrix4();
  function solPret() {
    if (PIED.im) return PIED.im;
    const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); PIED.a = new THREE.InstancedBufferAttribute(new Float32Array(PIED.max), 1); PIED.a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aF', PIED.a);
    const mt = new THREE.ShaderMaterial({ uniforms: { uF: { value: 1 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute float aF; varying vec2 vP; varying float vA; void main(){ vP = position.xz; vA = aF; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uF; varying vec2 vP; varying float vA; void main(){ float r = 1. - smoothstep(.15, 1., length(vP)); gl_FragColor = vec4(.05, .03, .02, r * vA * uF); }' });
    const im = PIED.im = new THREE.InstancedMesh(geo, mt, PIED.max); im.name = 'ombres-pieds'; im.count = 0; im.frustumCulled = false; im.renderOrder = 2; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    SC.add(im); return im;
  }
  function tache(x, y, z, ang, rx, rz, a) {
    if (PIED.n >= PIED.max || a < 0.03) return;
    qq.setFromAxisAngle(up, ang); m4.compose(vv.set(x, y + 0.012, z), qq, ss.set(rx, 1, rz)); PIED.im.setMatrixAt(PIED.n, m4); PIED.a.setX(PIED.n++, a);
  }
  const visible = (o) => { let r = o; for (; o; o = o.parent) { if (!o.visible) return false; r = o; } return r === SC; };
  /* Personnage fixe (corps posé hors ligne) : pieds retrouvés une fois pour toutes dans les sommets au ras du sol. */
  G.piedsFixe = function (g) { PIED.fixes.set(g, null); };
  G.piedsOte = function (g) { PIED.fixes.delete(g); };
  function cherchePieds(g) {
    const pts = []; g.updateMatrixWorld(true); pM.copy(g.matrixWorld).invert();
    g.traverse((o) => { const P = o.isMesh && o.geometry.attributes.position; if (!P) return; pR.multiplyMatrices(pM, o.matrixWorld);
      for (let i = 0; i < P.count; i++) { pw.fromBufferAttribute(P, i).applyMatrix4(pR); if (pw.y > -0.03 && pw.y < 0.035) pts.push([pw.x, pw.z]); } });
    if (pts.length < 12) return [];
    let A = pts[0], B = pts[0], m = 0; const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
    for (const p of pts) if (d2(p, A) > m) { m = d2(p, A); B = p; }
    A = B; m = 0; for (const p of pts) if (d2(p, A) > m) { m = d2(p, A); B = p; }
    for (let k = 0; k < 8; k++) { const s = [[0, 0, 0], [0, 0, 0]]; for (const p of pts) { const q = s[d2(p, A) < d2(p, B) ? 0 : 1]; q[0] += p[0]; q[1] += p[1]; q[2]++; } if (!s[0][2] || !s[1][2]) break; A = [s[0][0] / s[0][2], s[0][1] / s[0][2]]; B = [s[1][0] / s[1][2], s[1][1] / s[1][2]]; }
    return [A, B].map((c, k) => { let xx = 0, zz = 0, xz = 0, n = 0; for (const p of pts) if ((d2(p, A) < d2(p, B) ? 0 : 1) === k) { const x = p[0] - c[0], z = p[1] - c[1]; xx += x * x; zz += z * z; xz += x * z; n++; }
      const an = 0.5 * Math.atan2(2 * xz, zz - xx), t = (xx + zz) / 2 / n, e = Math.hypot((zz - xx) / 2, xz) / n; return { x: c[0], z: c[1], an, l: Math.sqrt(t + e) * 2, w: Math.sqrt(Math.max(0, t - e)) * 2 }; }).filter((q) => q.l < 0.3);
  }
  function ombresPieds() {
    const F = (LY.gfx && LY.gfx.ao) || 0; if (!SC) return; const im = solPret(); im.visible = F > 0; if (!F) return;
    im.material.uniforms.uF.value = Math.min(1, F * 1.1); PIED.n = 0;
    for (const V of PIED.viv) { const o = V.im; if (!V.sol || !o.count) continue;
      pc.setFromMatrixPosition(o.matrixWorld); const d = pc.distanceTo(cw0); if (d > 25 || !visible(o)) continue;
      o.updateWorldMatrix(true, false); o.getMatrixAt(0, pR); pM.multiplyMatrices(o.matrixWorld, pR); const y = o.matrixWorld.elements[13], f = Math.min(1, (25 - d) / 6); let mx = 0, mz = 0;
      for (let k = 0; k < 2; k++) { pw.copy(V.p[k * 2]).applyMatrix4(pM); pw2.copy(V.p[k * 2 + 1]).applyMatrix4(pM); const l = Math.max(0, V.lev[k]);
        const an = Math.atan2(pw2.x - pw.x, pw2.z - pw.z), x = pw.x * 0.42 + pw2.x * 0.58, z = pw.z * 0.42 + pw2.z * 0.58; mx += x / 2; mz += z / 2; tache(x, y, z, an, 0.085 + l * 0.4, 0.18 + l * 0.3, 0.8 * f * Math.exp(-l * 11)); }
      tache(mx, y, mz, 0, 0.36, 0.36, 0.3 * f); }
    for (const [g, T0] of PIED.fixes) { if (!visible(g)) continue; let T = T0; if (!T) PIED.fixes.set(g, T = cherchePieds(g)); if (!T.length) continue;
      g.updateWorldMatrix(true, false); pc.setFromMatrixPosition(g.matrixWorld); const d = pc.distanceTo(cw0); if (d > 25) continue; const ry = Math.atan2(g.matrixWorld.elements[8], g.matrixWorld.elements[10]), f = Math.min(1, (25 - d) / 6); let mx = 0, mz = 0;
      for (const q of T) { pw.set(q.x, 0, q.z).applyMatrix4(g.matrixWorld); mx += pw.x / T.length; mz += pw.z / T.length; tache(pw.x, pc.y, pw.z, ry + q.an, Math.max(0.07, q.w + 0.035), Math.max(0.1, q.l + 0.05), 0.8 * f); }
      tache(mx, pc.y, mz, 0, 0.36, 0.36, 0.3 * f); }
    for (const S of PIED.foules) { if (!S.t.length || !visible(S.g)) continue; for (const q of S.t) { pw.set(q[0], q[1], q[2]).applyMatrix4(S.g.matrixWorld); const d = pw.distanceTo(cw0); if (d < 25) tache(pw.x, pw.y, pw.z, q[3], 0.2, 0.27, 0.55 * Math.min(1, (25 - d) / 6)); } }
    im.count = PIED.n; im.instanceMatrix.needsUpdate = true; PIED.a.needsUpdate = true;
  }

  /* Place un modèle en N instances. list : [{x, y, z, rot, s, col}] → Group d'InstancedMesh (1 par groupe de matériaux). */
  G.place = function (name, list, o) {
    o = o || {};
    const M = G.models[name], grp = new THREE.Group(); grp.name = 'glb:' + name;
    if (!M || !list.length) return grp;
    // budget triangles : instances regroupées par cellules de ~48 m, chacune écartée hors champ (frustum) ou au-delà de la distance d'affichage
    let R = 0; for (const p of M.parts) { if (!p.geo.boundingSphere) p.geo.computeBoundingSphere(); R = Math.max(R, p.geo.boundingSphere.center.length() + p.geo.boundingSphere.radius); }
    const tris = M.parts.reduce((a, p) => a + (p.geo.index ? p.geo.index.count : p.geo.attributes.position.count) / 3, 0);
    if (o.lo && G.models[o.lo] && !M.lo) { const Lm = G.models[o.lo]; M.lo = M.parts.map((p) => (Lm.parts.find((q) => q.kind === p.kind) || p).geo); }  // niveau lointain fourni (voitures)
    if (tris > 300 && !M.lo) M.lo = M.parts.map((p) => allege(p.geo, R / 9));
    if (o.wind && tris > 1500 && !M.mid) M.mid = M.parts.map((p) => allege(p.geo, R / 35));  // arbres : niveau intermédiaire (téléphone bas/moyen)
    const cells = new Map();
    const CS = o.cell || CELL; for (const it of list) { const k = Math.floor(it.x / CS) + ',' + Math.floor(it.z / CS); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(it); }
    const one = cells.size === 1 || (list.length < 12 && !o.lo);
    for (const cl of one ? [list] : cells.values()) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity, km = 0;
      for (const it of cl) { x0 = Math.min(x0, it.x); x1 = Math.max(x1, it.x); z0 = Math.min(z0, it.z); z1 = Math.max(z1, it.z); y0 = Math.min(y0, it.y || 0); y1 = Math.max(y1, it.y || 0); km = Math.max(km, it.s || 1); }
      const ctr = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), rad = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + R * km;
      const cg = new THREE.Group(); cg.userData.cell = { c: ctr, r: rad, car: !!o.lo, far: o.far || Infinity }; if (!one) CELLS.push(cg);
      const lv = !one && M.lo ? [cg, new THREE.Group()] : [cg]; if (lv[1]) { lv[1].visible = false; cg.add(lv[1]); cg.userData.cell.lo = lv[1]; }
      for (const L of lv) for (let pi = 0; pi < M.parts.length; pi++) {
        const p = M.parts[pi], src = L === cg ? p.geo : M.lo[pi];
        const wrap = (src) => { if (one) return src; const geo = new THREE.BufferGeometry(); for (const k in src.attributes) geo.setAttribute(k, src.attributes[k]); geo.setIndex(src.index); geo.groups = src.groups;
          geo.boundingSphere = new THREE.Sphere(ctr, rad); geo.boundingBox = new THREE.Box3(); return geo; };
        const geo = wrap(src);
        const im = new THREE.InstancedMesh(geo, o.wind || p.kind === 'feuille' ? windMat(p.kind) : mat(p.kind, o.shiny && p.kind === 'tint'), cl.length);
        cl.forEach((it, i) => {
          qq.setFromAxisAngle(up, it.rot || 0); const k = it.s || 1;
          m4.compose(vv.set(it.x, it.y || 0, it.z), qq, ss.set(k, k, k)); im.setMatrixAt(i, m4);
          if (p.kind === 'tint') im.setColorAt(i, cc.set(it.col === undefined ? 0xffffff : it.col));
        });
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        if (p.kind === 'feuille') im.customDepthMaterial = LY.Feuillage.profondeur();
        im.castShadow = p.kind !== 'glow' && p.kind !== 'feu' && o.shadow !== false && L === cg; im.receiveShadow = p.kind !== 'glow'; im.frustumCulled = !one;
        if (L === cg && M.mid) { im.userData.lv = [geo, wrap(M.mid[pi])]; MIDS.push(im); if (G.lite) im.geometry = im.userData.lv[1]; }
        if (im.castShadow && (/^p:/.test(name) && !/^p:(feuillu|cypres|tilleul|pin)$/.test(name) || /^navire_/.test(name))) { PSH.push(im); if (G.lite) im.castShadow = false; }  // mobilier Sculta et bateaux (sur l'eau) : sans ombre portée sur téléphone bas/moyen (budget)
        L.add(im); if (L === cg && lv[1]) (cg.userData.cell.hi = cg.userData.cell.hi || []).push(im); G.stats.draws++;
        if (o.wind || o.camFade) cl.forEach((it, i) => camFadeAdd(M, it, im, i));  // couronnes : effacées si la caméra y entre ou si elles masquent le joueur
      }
      grp.add(cg);
    }
    G.stats.instances += list.length;
    return grp;
  };
  /* Version allégée d'une géométrie par regroupement de sommets sur une grille (pas q) : pour les modèles lointains. */
  function allege(g0, q, reg) {  // reg : attribut dont la partie entière (région du corps) ne doit pas être mélangée
    const g = g0.index ? g0 : g0, P = g.attributes.position, n = P.count, map = new Int32Array(n), key = new Map(), keep = [];
    for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) / q) + ',' + Math.round(P.getY(i) / q) + ',' + Math.round(P.getZ(i) / q) + (reg ? ',' + Math.round(g.attributes[reg].getX(i)) : ''); let r = key.get(k); if (r === undefined) { key.set(k, r = keep.length); keep.push(i); } map[i] = r; }
    const idx = g.index ? g.index.array : null, T = idx ? idx.length : n, out = [];
    for (let t = 0; t < T; t += 3) { const a = map[idx ? idx[t] : t], b = map[idx ? idx[t + 1] : t + 1], c = map[idx ? idx[t + 2] : t + 2]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
    const r = new THREE.BufferGeometry();
    for (const k in g.attributes) { const A = g.attributes[k], d = new A.array.constructor(keep.length * A.itemSize);
      keep.forEach((i, j) => { for (let e = 0; e < A.itemSize; e++) d[j * A.itemSize + e] = A.array[i * A.itemSize + e]; }); r.setAttribute(k, new THREE.BufferAttribute(d, A.itemSize, A.normalized)); }
    r.setIndex(out); r.computeBoundingSphere(); return r;
  }
  G.allege = allege;
  const CELL = 48, CELLS = [], MIDS = [], PSH = [], cw0 = new THREE.Vector3(), cw1 = new THREE.Vector3();
  /* Caméra jamais obstruée : registre des instances « volumineuses » (couronnes d'arbres…) par cases de 8 m ;
     G.camFade(cam, cible) efface (échelle nulle) celles où la caméra pénètre ou qui coupent la ligne caméra → joueur, et les rétablit ensuite. */
  const FADE = new Map(), FADED = new Map(), fv = new THREE.Vector3(), fw = new THREE.Vector3(), Z16 = new THREE.Matrix4().makeScale(0, 0, 0);
  function camFadeAdd(M, it, im, i) {
    if (!M.crown) { const bx = new THREE.Box3(); for (const p of M.parts) { if (!p.geo.boundingBox) p.geo.computeBoundingBox(); bx.union(p.geo.boundingBox); }
      const r = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z) / 2; M.crown = { r, y: Math.max(bx.min.y + r, bx.max.y - r), cx: (bx.min.x + bx.max.x) / 2, cz: (bx.min.z + bx.max.z) / 2 }; }
    const k = it.s || 1, C = M.crown, a = it.rot || 0, ca = Math.cos(a), sa = Math.sin(a);
    const key = Math.floor(it.x / 8) + ',' + Math.floor(it.z / 8), id = it.x.toFixed(2) + ',' + it.z.toFixed(2);
    let L = FADE.get(key); if (!L) FADE.set(key, L = []);
    let e = L.find((q) => q.id === id);
    if (!e) L.push(e = { id, x: it.x + (C.cx * ca + C.cz * sa) * k, y: (it.y || 0) + C.y * k, z: it.z + (-C.cx * sa + C.cz * ca) * k, r: C.r * k, ims: [] });
    const m = new THREE.Matrix4(); im.getMatrixAt(i, m); e.ims.push({ im, i, m });
  }
  G.camFade = function (cam, tgt) {
    const seen = new Set(), cx = Math.floor(cam.x / 8), cz = Math.floor(cam.z / 8);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const L = FADE.get((cx + dx) + ',' + (cz + dz)); if (!L) continue;
      for (const e of L) {
        fv.set(e.x, e.y, e.z); const was = FADED.has(e), pad = was ? 1.0 : 0.6;
        let hit = fv.distanceTo(cam) < e.r + pad;  // caméra dans (ou au ras de) la couronne
        if (!hit) { fw.subVectors(tgt, cam); const t = Math.max(0, Math.min(1, fv.clone().sub(cam).dot(fw) / Math.max(1e-6, fw.lengthSq()))); hit = fw.multiplyScalar(t).add(cam).distanceTo(fv) < e.r * 0.8 + (was ? 0.3 : 0); }
        if (hit) seen.add(e);
      } }
    for (const e of seen) if (!FADED.has(e)) { FADED.set(e, 1); for (const q of e.ims) { q.im.setMatrixAt(q.i, Z16); q.im.instanceMatrix.needsUpdate = true; } }
    for (const e of FADED.keys()) if (!seen.has(e)) { FADED.delete(e); for (const q of e.ims) { q.im.setMatrixAt(q.i, q.m); q.im.instanceMatrix.needsUpdate = true; } }
    return FADED.size;
  };
  /* Écarte les cellules au-delà de la distance d'affichage du niveau graphique (appelé à chaque image). */
  /* Ombre portée d'un personnage en détail L2 sur téléphone bas/moyen (il ne reçoit pas d'ombre lui-même : aucune tache possible).
     L'image garde la géométrie choisie : elle est relevée avant le calcul des ombres ; on la remet juste après. */
  const OMB = [];
  G.ombreLegere = function (light, scene) {
    SC = scene;
    const s = light.shadow, f = s.updateMatrices, ech = [];
    s.updateMatrices = function () { if (G.lite && !ech.length) for (const im of OMB) if (im.userData.ombre && im.geometry !== im.userData.ombre) { ech.push(im, im.geometry); im.geometry = im.userData.ombre; } return f.apply(this, arguments); };
    const a = scene.onAfterRender; scene.onAfterRender = function () { for (let i = 0; i < ech.length; i += 2) ech[i].geometry = ech[i + 1]; ech.length = 0; a.apply(this, arguments); };
  };
  /* Décors rapportés (fête foraine, circuit, ponton, rencontres), téléphone bas/moyen : un maillage lointain ou de quelques pixels n'est pas dessiné.
     Par le masque de calques, pour ne pas toucher à .visible que ces modules pilotent eux-mêmes. */
  LY.decorLoin = LY.decorLoin || [];
  let tour = 0, LM = [], PL = [], SC = null, pg = null; const pm = new THREE.Matrix4(), lp = new THREE.Vector3();
  function cullLoin() {
    if (tour++ % 6) return;
    if (tour % (PL.length ? 120 : 12) === 1 || !pg) { const N = []; for (const g of LY.decorLoin) g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry.attributes.position) { N.push(o); if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); } }); LM = N;
      PL = []; pg = SC && SC.getObjectByName('plage'); if (pg) pg.traverse((o) => { if (o.isInstancedMesh && (o.castShadow || o.userData.omb0)) { o.userData.omb0 = true; PL.push(o); } }); }
    // mobilier de plage : ombre seulement s'il est à moins de 45 m (bas/moyen)
    for (const o of PL) { let v = !G.lite; for (let i = 0; i < o.count && !v; i++) { o.getMatrixAt(i, pm); v = lp.setFromMatrixPosition(pm).applyMatrix4(o.matrixWorld).distanceToSquared(cw0) < 2025; } o.castShadow = v && !o.userData.sansOmbre; }
    const D = G.lite && globalThis.__lod == null ? LY.gfx.distP(420, 420) : Infinity;
    for (const o of LM) { const s = o.geometry.boundingSphere, d = lp.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(cw0), r = s.radius; o.layers.mask = D === Infinity || (d - r < D && r > d * 0.006) ? 1 : 0; }
  }
  G.cull = function (camera) {
    if (LY.gfx && LY.gfx.budget) LY.gfx.budget(LY.frameTris);
    const D = LY.gfx && LY.gfx.dist ? LY.gfx.dist(LY.gfx.drawDist, 600) : Infinity, kL = LY.gfx && LY.gfx.touch ? Math.sqrt(LY.gfx.budgetK) : 1, Lo = globalThis.__lod === 0 ? Infinity : ((LY.gfx && LY.gfx.treeLod) || 60) * kL, Lc = globalThis.__lod === 0 ? Infinity : (LY.gfx && LY.gfx.carLod ? LY.gfx.carLod[1] : 45) * kL;
    camera.getWorldPosition(cw0);
    const lite = LY.gfx && LY.gfx.touch && LY.gfx.lod < 2 ? 1 : 0;  // téléphone bas/moyen : arbres proches allégés (budget ≤ 300 000 triangles)
    if (lite !== G.lite) { G.lite = lite; for (const im of MIDS) im.geometry = im.userData.lv[lite]; for (const im of PSH) im.castShadow = !lite; }
    cullLoin(); ombresPieds();
    for (const g of CELLS) { const c = g.userData.cell; g.updateWorldMatrix(true, false); cw1.copy(c.c).applyMatrix4(g.matrixWorld); const d = cw1.distanceTo(cw0) - c.r; g.visible = d < Math.min(D, c.far * kL);
      if (c.lo) { const near = d < (c.car ? Lc : Lo); c.lo.visible = !near; for (const im of c.hi) im.visible = near; } }
    if (LY.Vehicle && LY.Vehicle.ALL) for (const v of LY.Vehicle.ALL) v.m.root.visible = !!v.driver || D === Infinity || v.pos.distanceTo(cw0) < D + 8;
    if (LY.lueurs) { const jour = G.hLum.uNuit.value < 0.35; for (const m of LY.lueurs) { const s = m.geometry.boundingSphere; m.visible = !jour || D === Infinity || s.center.distanceTo(cw0) - s.radius < D; } } // couronnes des tours : cachées avec leur tour le jour, gardées la nuit
    if (LY.cellMeshes) for (const m of LY.cellMeshes) { const s = m.geometry.boundingSphere; m.visible = D === Infinity || s.center.distanceTo(cw0) - s.radius < D; if (m.userData.cs0 == null) m.userData.cs0 = m.castShadow; m.castShadow = m.userData.cs0 && !(lite && m.name === 'ville'); }  // téléphone bas/moyen : détails de toits/corniches sans ombre portée (budget)
  };
  /* Arbres variés : essence choisie par cellule de ~40 m (rues homogènes, quartiers différents).
     list : [{x, y, z, rot, s}] avec s relatif au modèle « arbre » ; mix : poids [feuillu, pin parasol, cyprès]. */
  function hgt(name) { const M = G.models[name]; if (!M) return 1; let h = 0; for (const p of M.parts) { p.geo.computeBoundingBox(); h = Math.max(h, p.geo.boundingBox.max.y); } return h || 1; }
  G.placeTrees = function (list, o, mix) {
    mix = mix || [0.55, 0.25, 0.2]; const names = ['arbre', 'arbre_b', 'arbre_c'], fac = [1, 0.95, 1.12], buck = [[], [], []], vrai = G.prop('tilleul') && G.prop('pin'), h0 = hgt('arbre');
    for (const it of list) {
      const cx = Math.floor(it.x / 40), cz = Math.floor(it.z / 40); let h = Math.sin(cx * 127.1 + cz * 311.7) * 43758.5453; h -= Math.floor(h);
      const j = Math.sin(it.x * 12.9898 + it.z * 78.233) * 43758.5453; let k = h < mix[0] ? 0 : h < mix[0] + mix[1] ? 1 : 2;
      if (j - Math.floor(j) < 0.12) k = (k + 1) % 3; // quelques intrus
      if (!G.models[names[k]]) k = 0;
      buck[k].push(Object.assign({}, it, { s: (it.s || 1) * fac[k] * h0 / hgt(names[k]) }));
    }
    const grp = new THREE.Group(); grp.name = 'glb:arbres';
    // cyprès : modèle Sculta lisse (évite les éclats du niveau allégé sur téléphone), repli sur arbre_c
    // feuillus : couronne ronde Sculta lissée (au lieu des éclats anguleux du modèle allégé), hauteur alignée sur « arbre »
    const cy = G.prop && G.prop('cypres'), fe = G.prop && G.prop('feuillu');
    names.forEach((n, i) => { if (!buck[i].length) return;
      if (i === 2 && cy) grp.add(G.place(cy, buck[i], Object.assign({}, o, { lo: G.prop('cypres_l') })));
      else if (i < 2 && vrai) { // vrai feuillage (js/feuillage.js) : platanes et tilleuls par quartier, pins parasols
        const L = [[], []]; for (const it of buck[i]) { const q = Math.sin(Math.floor(it.x / 40) * 91.7 + Math.floor(it.z / 40) * 47.3) * 9631.7; L[!i && q - Math.floor(q) > 0.55 ? 1 : 0].push(it); }
        [i ? 'p:pin' : 'p:feuillu', 'p:tilleul'].forEach((m, j) => { if (!L[j].length) return; const k = h0 / hgt(m) * (i ? 0.95 : 1); grp.add(G.place(m, L[j].map((it) => Object.assign({}, it, { s: it.s * hgt(n) / h0 * k })), o)); }); }
      else if (i < 2 && fe) { const k = h0 / hgt(fe) * (i ? 0.92 : 1); grp.add(G.place(fe, buck[i].map((it) => Object.assign({}, it, { s: it.s * hgt(n) / h0 * k })), Object.assign({}, o, { lo: G.prop('feuillu_l') }))); }
      else grp.add(G.place(n, buck[i], o)); });
    return grp;
  };
  /* Instances dynamiques (mises à jour par image) : renvoie { group, set(i, x, y, z, rot, scale, col), count(n), flush() } */
  G.dynamic = function (name, max, o) {
    o = o || {}; const M = G.models[name], grp = new THREE.Group(), ims = [];
    if (!M) return null;
    for (const p of M.parts) {
      const im = new THREE.InstancedMesh(p.geo, mat(p.kind, !!o.shiny && p.kind === 'tint'), max); im.count = 0; im.frustumCulled = false; im.userData.kind = p.kind;
      im.castShadow = p.kind !== 'glow' && p.kind !== 'feu' && o.shadow !== false; im.receiveShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (p.kind === 'tint') { // r128 : setColorAt alloue count*3 — count vaut déjà 0 ici, d'où un tampon vide (passants/voitures noirs). On alloue max.
        im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); }
      grp.add(im); ims.push(im);
    }
    return {
      group: grp,
      set(i, x, y, z, rot, sc, col, lean, sy, sz) {     // sy/sz facultatifs : échelle non uniforme (profondeur, hauteur, largeur)
        qq.setFromAxisAngle(up, rot); if (lean) qq.multiply(lq.setFromAxisAngle(zax, lean));
        m4.compose(vv.set(x, y, z), qq, sy === undefined ? ss.set(sc, sc, sc) : ss.set(sc, sy, sz));
        for (const im of ims) { im.setMatrixAt(i, m4); if (im.userData.kind === 'tint') im.setColorAt(i, cc.set(col)); }
      },
      count(n) { for (const im of ims) { im.count = n; im.visible = n > 0; } },   // 16 modèles × 3 niveaux : pas d'appel de dessin pour les jeux vides
      flush() { for (const im of ims) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } }
    };
  };
  /* foule : 8 morphologies (peau, coiffure, barbe, carrure, robe) tirées au hasard par passant ; bras à la teinte de peau du corps */
  const CORPS = ['passant_corps', 'passant_corps_b', 'passant_corps_c', 'passant_corps_d', 'passant_corps_e', 'passant_corps_f', 'passant_corps_g', 'passant_corps_h'],
    BRAS = ['passant_bras', 'passant_bras_c', 'passant_bras_f'], BRAS_DE = [0, 2, 2, 1, 0, 2, 0, 0];
  G.VARIANTES = HUM;
  /* seuils L0/L1 des personnages, resserrés quand le budget de triangles (téléphone) est dépassé */
  // téléphone bas/moyen : un seul personnage en détail maximal (L0) par image, les autres en L1 (budget ≤ 300 000 triangles)
  // tactile : un L0 par image, réservé au plus proche de l'image précédente
  G.l0 = function (d) { const g = LY.gfx; if (!g || !g.touch || g.lod >= 2 || globalThis.__lod != null) return 0; if ((g.budgetK || 1) < 0.2) return 1; const f = LY.frameNo | 0;
    if (f !== G._l0f) { G._l0f = f; G._l0p = G._l0m == null ? 1e9 : G._l0m; G._l0m = 1e9; G._l0n = 0; }
    if (d < G._l0m) G._l0m = d; return G._l0n < 1 && d <= G._l0p + 0.05 ? (G._l0n++, 0) : 1; };
  G.hl = function () { const g = LY.gfx || {}, h = g.hLod || [7, 22], k = g.budgetK || 1; return k >= 1 ? h : [h[0] * Math.max(0.45, k), h[1] * Math.max(0.35, k)]; };
  G.foule = function (max, o) { return (G.humains.length === HUM && G.anim && !G.ancienneFoule) ? fouleHumaine(max, o || {}) : fouleSimple(max, o); };
  /* Peau par texture : chaque instance lit deux images de la capture (aAnim = ligne A, ligne B, mélange) et mélange 4 os par sommet. */
  const HUM_VS = `
    uniform sampler2D uAnim; uniform vec2 uAnimSz;
    attribute vec3 aRegV; attribute vec4 aFace; vec3 aReg; attribute vec4 aJ; attribute vec4 aAnim;
    attribute vec3 aC1; attribute vec4 aC2; attribute vec4 aC3; attribute vec4 aC4;
    #define aSh vec4(aC2.w, aC3.w, aC4.w, aAnim.w)  // style rangé dans les w (limite de 16 attributs)
    varying vec3 vSc; varying vec4 vA; varying vec2 vB; varying vec2 vAt;
    varying vec3 vHP; varying vec3 vHN; varying float vHR; varying vec3 vPat; varying float vNeo; varying vec4 vFx; uniform float uNuit, uDore; varying float vBn; varying vec3 vSk;
    uniform vec3 uTRef[12]; uniform vec4 uTEye[12];
    mat4 hBone(float b, float row) {
      float bl = floor(row / uAnimSz.y); row -= bl * uAnimSz.y;            // au-delà de la hauteur maxi : blocs de 66 texels côte à côte
      float y = (row + 0.5) / uAnimSz.y, x = (bl * 66.0 + b * 3.0 + 0.5) / uAnimSz.x, dx = 1.0 / uAnimSz.x;
      vec4 r0 = texture2D(uAnim, vec2(x, y)), r1 = texture2D(uAnim, vec2(x + dx, y)), r2 = texture2D(uAnim, vec2(x + 2.0 * dx, y));
      return mat4(r0.x, r1.x, r2.x, 0.0, r0.y, r1.y, r2.y, 0.0, r0.z, r1.z, r2.z, 0.0, r0.w, r1.w, r2.w, 1.0);
    }
    // pendant un fondu (attente ↔ marche, changement de style, demi-tour), la partie décimale de x / y interpole aussi entre deux images de chaque clip : plus d'à-coups
    mat4 hLig(float b, float r) { float f = fract(r), i = floor(r); return f > 0.004 ? hBone(b, i) * (1.0 - f) + hBone(b, i + 1.0) * f : hBone(b, i); }
    mat4 hBoneT(float b) { return hLig(b, aAnim.x) * (1.0 - aAnim.z) + hLig(b, aAnim.y) * aAnim.z; }
    mat4 hSkin() { vec4 j = floor(aJ), w = (aJ - j) / 0.99; return hBoneT(j.x) * w.x + hBoneT(j.y) * w.y + hBoneT(j.z) * w.z + hBoneT(j.w) * w.w; }
    vec3 hHex(float f) { float r = floor(f / 65536.0), g = floor((f - r * 65536.0) / 256.0); return vec3(r, g, f - r * 65536.0 - g * 256.0) / 255.0; }
    float hTy() { return mod(aSh.x, 8.0); }
    bool hOff() { float r = floor(aReg.x + 0.5); return r > 9.5 && r < 49.5 && abs(floor((r - 10.0) / 4.0) - hTy()) > 0.5; }  // chaussure d'un autre modèle : repliée
    vec3 hPied() { float ty = hTy(), so = floor(aSh.x / 512.0); return ty > 2.5 && ty < 3.5 && so > 0.5 ? vec3(0.03) : (ty > 2.5 && ty < 4.5) ? aC3.xyz : vec3(so > 0.5 ? 0.06 : 0.9); }  // mocassin/escarpin : peau ; sinon chaussette
    vec3 hTint() { float r = floor(aReg.x + 0.5); return r > 49.5 ? clamp(aC3.xyz / uTRef[int(r - 49.5)], vec3(0.85), vec3(1.15)) : r < 0.5 ? vec3(1.0) : r < 1.5 ? aC1 - 2.0 * floor(aC1 * 0.5) : r < 2.5 ? aC2.xyz : r < 3.5 ? aC3.xyz : r < 4.5 ? aC4.xyz : (r > 4.5 && r < 5.5) ? aC3.xyz : (r > 6.5 && r < 7.5) ? hPied() : (r > 7.5 && r < 8.5) ? vec3(0.93, 0.89, 0.8) : (r > 8.5 && r < 9.5) ? (aReg.y < 0.5 ? vec3(0.86, 0.82, 0.72) : vec3(0.6, 0.27, 0.26)) : vec3(1.0); }
  `;
  /* Tissus : motif propre à chaque passant (type, teinte 2, échelle codés dans la partie entière de aC1), calé sur le maillage au repos → il suit le corps.
     Haut : uni, rayures, imprimé à fleurs, carreaux, rayures fines ; bas : toile/jean (sergé diagonal). Grain fin partout. */
  const HUM_FS = `
    uniform sampler2D uLogo, uAtA, uAtB; varying vec3 vSc; varying vec4 vA; varying vec2 vB; varying vec2 vAt; float gHL = 0.5, hSkF = 0.0;
    varying vec3 vHP; varying vec3 vHN; varying float vHR; varying vec3 vPat; varying float vNeo; varying vec4 vFx; uniform float uNuit, uDore; varying float vBn; varying vec3 vSk; float gA = 1.0; uniform float uTime;
    float hH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec3 hHue(float h) { h = fract(h * 0.19 - 0.04); return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }  // teintes chaudes seulement (rouge → ocre → jaune) : jamais de violet/magenta/bleu
    float hN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hH(i), hH(i + vec2(1.0, 0.0)), f.x), mix(hH(i + vec2(0.0, 1.0)), hH(i + 1.0), f.x), f.y); }
    float hMeche() { float a = atan(vHP.z, vHP.x) + 0.35 * sin(vHP.y * 7.0); return hN(vec2(a * 16.0, vHP.y * 1.5)) * 0.45 + hN(vec2(a * 70.0, vHP.y * 3.0)) * 0.35 + hH(floor(vec2(a * 260.0, vHP.y * 9.0))) * 0.2; }  // mèches : touffes larges + brins fins, ondulées
    float hSym(float b, vec2 q) { if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 0.0; return texture2D(uLogo, vec2(q.x * 0.125, (b + q.y) * 0.125)).a; }
    float hWord(float b, vec2 q) { if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 0.0; return texture2D(uLogo, vec2(0.125 + q.x * 0.875, (b + q.y) * 0.125)).a; }
    float hLu(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
    /* Chaussures : vSc = (u talon→pointe, h bas→haut, côté) ; tige : (angle 0 = avant, hauteur, pied). */
    vec3 hShoe(vec3 c) {
      float r = floor(vHR + 0.5) - 10.0, ty = floor(r / 4.0), pt = r - ty * 4.0;
      float u = vSc.x, h = vSc.y, l = vSc.z * 2.0 - 1.0, bs = mod(vB.x, 8.0);
      vec3 ac = vA.rgb, P = vHP * 1000.0;
      bool sport = ty < 2.5;
      if (pt > 0.5 && pt < 1.5) {                                              // semelle
        vec3 so = sport ? mix(vec3(0.94, 0.93, 0.9), ac, ty > 1.5 ? 0.0 : 0.12) : ac;
        if (ty > 1.5 && ty < 2.5) so = mix(so, ac, step(abs(h - 0.55 - 0.18 * sin(u * 18.0)), 0.09));   // vague de la running
        if (sport) so = mix(so, ac * 0.8 + 0.04, step(h, 0.3));                 // bande de gomme
        if (h < 0.05) so *= 0.45 + 0.25 * step(0.5, fract(u * 40.0 + step(0.5, fract(vHP.z * 160.0)) * 0.5));  // crampons
        if (ty > 3.5 && ty < 4.5 && u < 0.21) so = mix(so, ac * 0.7, 0.5);
        return so * (0.95 + 0.05 * hN(P.xz * 1.5));
      }
      if (pt > 1.5) {                                                          // tige
        float a = vSc.x;
        if (ty > 4.5) {                                                        // chelsea : soufflets élastiques en V, tirette arrière
          float w = 0.02 + 0.06 * h, gore = max(step(abs(a - 0.25), w), step(abs(a - 0.75), w));
          c *= 0.88 + 0.18 * hN(P.xz * 1.2 + P.y);
          c = mix(c, vec3(0.06) * (0.8 + 0.4 * step(0.5, fract(vHP.y * 450.0))), gore);
          c = mix(c, ac * 0.9, step(abs(a - 0.5), 0.035) * step(0.78, h));
          return c * (1.0 - 0.25 * step(0.92, h));
        }
        c *= 0.95 + 0.07 * hN(P.xz * 2.0 + P.y);                                // montante : cuir, lacets devant, col rembourré, logo
        float fr = min(a, 1.0 - a);
        if (fr < 0.07) c = mix(c * 0.8, mix(vec3(0.95), ac, 0.3), step(0.5, fract(h * 9.0)) * step(fr, 0.05));
        c = mix(c, ac, step(abs(fr - 0.5), 0.06) * step(0.25, h));             // contrefort arrière
        c *= 1.0 - 0.2 * step(0.88, h);
        float sd = abs(a - (vSc.z > 0.5 ? 0.25 : 0.75));
        return mix(c, ac, hSym(bs, vec2(0.5 + (a - (vSc.z > 0.5 ? 0.25 : 0.75)) / 0.16, (h - 0.15) / 0.6)) * step(sd, 0.1));
      }
      // dessus
      if (ty > 1.5 && ty < 2.5) c *= 0.84 + 0.2 * step(0.45, fract(vHP.x * 650.0 + 0.5 * step(0.5, fract(vHP.y * 520.0))));   // maille
      else if (ty > 4.5) c *= 0.86 + 0.2 * hN(P.xz * 1.6 + P.y * 1.3);                                                          // daim
      else if (ty > 3.5) c *= 0.97 + 0.04 * hN(P.xz * 0.5);                                                                     // vernis
      else c *= 0.95 + 0.07 * hN(P.xz * 2.2 + P.y * 1.7);                                                                       // cuir grainé
      if (ty < 3.5 || ty > 4.5) c = mix(c, c * 0.55, step(0.5, fract(u * 110.0)) * step(abs(h - 0.1), 0.018));                   // surpiqûre au-dessus de la semelle
      if (sport) {
        if (ty < 0.5) c = mix(c, c * 0.9, step(0.86, u) * step(h, 0.6));                                                          // bout rapporté
        float lz = abs(l), zone = step(lz, 0.3) * step(0.6, h) * step(0.42, u) * step(u, 0.8);
        vec3 lace = hLu(c) > 0.5 ? mix(vec3(0.97), ac, 0.25) : vec3(0.92);
        c = mix(c, c * 0.82, zone);                                                                                               // languette
        c = mix(c, lace, zone * step(lz, 0.24) * step(0.62, fract(u * 30.0)));                                                    // lacets
        c = mix(c, vec3(0.75), zone * step(abs(lz - 0.27), 0.025) * step(0.7, fract(u * 30.0)));                                  // œillets
        c = mix(c, ac, step(u, 0.1) * step(0.3, h));                                                                              // talonnette
        c = mix(c, ac, hSym(bs, vec2((u - 0.36) / 0.3, (h - 0.2) / 0.55)) * step(0.5, lz));                                       // symbole latéral
        if (ty > 1.5) c = mix(c, ac, step(abs(h - 0.32 - 0.25 * u), 0.03) * step(0.15, u) * step(u, 0.4));                       // renfort running
      } else if (ty < 3.5) {                                                                                                      // mocassin
        c = mix(c, c * 0.7, step(abs(u - 0.6), 0.03) * step(abs(l), 0.75) * step(0.5, h));                                         // bride
        c = mix(c, vec3(0.05), step(abs(u - 0.6), 0.012) * step(abs(l), 0.22) * step(0.6, h));                                     // fente
        float d = length(vec2((u - 0.8) / 0.2, l / 0.6));
        c = mix(c, c * 0.6, step(abs(d - 1.0), 0.05) * step(0.5, fract(atan(l, u - 0.8) * 14.0)) * step(0.6, u));                  // couture mocassin
        c = mix(c, vec3(0.85, 0.66, 0.3), hSym(bs, vec2((u - 0.5) / 0.1, (h - 0.68) / 0.22)));                                     // symbole doré
      } else {                                                                                                                    // escarpin
        c = mix(c, c * 1.15, step(0.85, h) * step(0.6, u));
      }
      return c;
    }
    /* Marque sur les hauts : vB.y = coupe (0 uni … 7) + 8·style du bas ; vA.w = hauteur de poitrine. */
    vec3 hMarque(vec3 c) {
      float ts = mod(vB.y, 8.0), bt = floor(vB.x / 8.0), cy = vA.w;
      if (ts < 0.5) return c;
      vec3 lc = hLu(c) > 0.45 ? vec3(0.06) : vec3(0.95);
      float fr = step(0.4, vHN.x) * step(abs(vHP.z), 0.16), y = vHP.y, z = vHP.z;
      if (ts < 1.5) return mix(c, lc, fr * hSym(bt, vec2((-0.09 - z) / 0.06 + 0.5, (y - cy - 0.06) / 0.06 + 0.5)));             // petit logo cœur gauche
      if (ts < 2.5) { float m = hSym(bt, vec2(-z / 0.15 + 0.5, (y - cy + 0.03) / 0.15 + 0.5)) + hWord(bt, vec2(-z / 0.26 + 0.5, (y - cy + 0.13) / 0.036 + 0.5));
        return mix(c, lc, fr * min(m, 1.0)); }
      if (ts < 3.5) { vec3 bd = mix(mix(hHue(vPat.y) * 0.8 + 0.1, c, 0.45), lc, 0.15); float inb = step(abs(y - cy + 0.04), 0.045);
        c = mix(c, bd, inb); return mix(c, hLu(bd) > 0.45 ? vec3(0.06) : vec3(0.95), fr * inb * hWord(bt, vec2(-z / 0.22 + 0.5, (y - cy + 0.04) / 0.032 + 0.5))); }
      if (ts < 4.5) {                                                           // sweat : poche kangourou, cordons, logo
        float pk = fr * step(abs(z), 0.12) * step(abs(y - cy + 0.3), 0.075);
        c = mix(c, c * 0.8, pk * (step(0.11, abs(z)) + step(0.065, abs(y - cy + 0.3))));
        c = mix(c, lc, fr * step(abs(abs(z) - 0.035), 0.005) * step(abs(y - cy - 0.05), 0.07));
        return mix(c, lc, fr * hSym(bt, vec2(-z / 0.1 + 0.5, (y - cy + 0.08) / 0.1 + 0.5)));
      }
      if (ts < 5.5) { vec3 n = abs(vHN); vec2 p = n.x > n.z ? vec2(vHP.z, vHP.y) : vec2(vHP.x, vHP.y); vec2 q = fract(p * 9.0 + vec2(0.0, 0.5 * step(0.5, fract(p.x * 4.5))));
        return mix(c, mix(c, lc, 0.35), hSym(bt, (q - 0.15) / 0.7)); }                                                          // imprimé du symbole, ton sur ton
      if (ts < 6.5) return mix(c, lc, step(0.6, abs(vHN.z)) * step(abs(vHP.x), 0.011) * step(y, cy + 0.2));                       // liseré latéral unique
      return mix(c, lc, fr * hWord(bt, vec2(-z / 0.3 + 0.5, (y - cy + 0.02) / 0.04 + 0.5)));                                      // nom de marque
    }
    vec3 hBas(vec3 c, vec2 p) {
      float bst = floor(vB.y / 8.0), sd = step(0.6, abs(vHN.z));
      if (bst < 0.5) { float tw = step(0.5, fract((p.x + p.y) * 260.0)); return c * (0.93 + 0.1 * tw); }                          // jean
      if (bst < 1.5) { c *= 0.96 + 0.06 * hN(p * 500.0);                                                                          // jogging : bande latérale, chevilles côtelées
        c = mix(c, hLu(c) > 0.45 ? vec3(0.08) : vec3(0.93), sd * step(abs(vHP.x), 0.009) * step(0.14, vHP.y));
        return c * (1.0 - 0.18 * step(vHP.y, 0.12) * step(0.5, fract(vHP.z * 300.0 + vHP.x * 300.0))); }
      if (bst < 2.5) { c *= 0.94 + 0.08 * step(0.5, fract(p.y * 300.0));                                                          // cargo : poche de cuisse à rabat
        float pk = sd * step(abs(vHP.x), 0.075) * step(abs(vHP.y - 0.52), 0.08);
        return mix(c, c * 0.78, pk * (step(0.065, abs(vHP.x)) + step(0.07, abs(vHP.y - 0.52)) + step(abs(vHP.y - 0.57), 0.006))); }
      return c * (0.97 + 0.04 * hN(p * 700.0));                                                                                    // chino
    }
    vec3 hMotif(vec3 c, vec2 p);
    float hPli() { float a = atan(vHP.z, vHP.x); return hN(vec2(a * 5.0 + vHP.y * 4.0, vHP.y * 24.0)) * 0.7 + hN(vec2(a * 2.0, vHP.y * 9.0)) * 0.5 + hN(vec2(a * 14.0, vHP.y * 60.0)) * 0.12; }
    vec3 hBosse(vec3 n, vec3 sp, float h) { vec3 dx = dFdx(sp), dy = dFdy(sp), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
      vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - g); }
    uniform sampler2D uTete, uTeteN; float gEy = 0.0;
    vec3 hTete(vec3 c) {                                                                 // tête scannée : photo × teinte du passant, yeux peints animés (regard, clignement)
      float r = floor(vHR + 0.5), bl = clamp((vHR - r) / 0.4, 0.0, 1.0), hz = clamp((r - vHR) / 0.4, 0.0, 1.0); vec3 e = vPat; vec2 uv = vAt; vec3 rf = max(vSc, vec3(0.05)); c /= rf;  // c = teinte du passant (relative), rf = peau du scan
      float w = 1.0 - e.x * e.x, en = e.y / max(w, 0.05), m = smoothstep(0.0, 0.18, w - abs(e.y)) * (1.0 - smoothstep(1.8, 2.6, abs(e.z)));
      vec2 ex = dFdx(e.xy), ey = dFdy(e.xy); float dt = ex.x * ey.y - ex.y * ey.x;
      mat2 J = abs(dt) > 1e-9 ? mat2(dFdx(uv), dFdy(uv)) * mat2(ey.y, -ex.y, -ey.x, ex.x) / dt : mat2(0.0);  // repère de l'œil → uv (dérivées écran)
      float cov = 0.0;
      if (m > 0.0) { vec2 g = J * vec2(-sign(e.z) * vFx.z * 0.32, vFx.w * 0.55); uv -= g * (min(1.0, 0.004 / max(length(g), 1e-6)) * m);   // l'iris suit le regard
        cov = m * smoothstep(-0.08, 0.08, en - (1.0 - 2.2 * vFx.y)); }                     // paupière qui descend
      vec3 t = texture2D(uTete, uv).rgb;
      if (m > 0.0) { float l = hLu(t), sat = max(t.r, max(t.g, t.b)) - min(t.r, min(t.g, t.b));
        t = mix(t, t * vec3(0.84, 0.8, 0.78), m * smoothstep(0.4, 0.6, l) * (1.0 - smoothstep(0.08, 0.2, sat)));    // sclère jamais blanche
        t *= 1.0 - m * (0.3 * smoothstep(0.1, 1.0, en) + 0.25 * e.x * e.x);                                         // ombre de la paupière et des coins
        vec2 lu = J * vec2(0.0, w + 0.7 - e.y); vec3 lid = texture2D(uTete, vAt + lu * min(1.0, 0.01 / max(length(lu), 1e-6))).rgb * 0.88;
        t = mix(t, lid * (1.0 - 0.45 * smoothstep(0.25, 0.0, abs(en - (1.0 - 2.2 * vFx.y)))), cov);                  // peau de la paupière, ligne de cils
        gEy = m * (1.0 - cov); }
      vec3 tb = texture2D(uTete, vAt, 3.0).rgb; t = mix(t, rf * (0.94 + 0.06 * clamp(hLu(t) / max(hLu(tb), 0.05), 0.85, 1.15)), smoothstep(0.0, 0.35, bl) * smoothstep(0.30, 0.48, hLu(tb) / max(hLu(rf), 0.05)));  // près de la coupe : peau unie au ton du corps (le scan y est taché)
      float lt = hLu(t), lr = max(hLu(rf), 0.02), q = lt / lr, st = (max(t.r, max(t.g, t.b)) - min(t.r, min(t.g, t.b))) / max(max(t.r, max(t.g, t.b)), 0.02), sr = (max(rf.r, max(rf.g, rf.b)) - min(rf.r, min(rf.g, rf.b))) / max(max(rf.r, max(rf.g, rf.b)), 0.02);
      t = mix(t, rf * min(q, 1.1), smoothstep(1.22, 1.55, q) * smoothstep(0.25, 0.6, 1.0 - st / max(sr, 0.05)) * (1.0 - smoothstep(0.0, 0.2, m)) * (1.0 - hz));  // taches pâles du scan (reflets, bords d'îlots) → peau
      vec3 hc = vA.rgb; if (hz > 0.0) { float ha = atan(vHP.z, vHP.x), hf = clamp(0.04 / max(fwidth(vHP.y) * 8.0 + 0.04, 1e-4), 0.0, 1.0), hg = hN(vec2(ha * 34.0 + hN(vHP.xz * 30.0) * 2.0, vHP.y * 26.0)) * 0.55 + hN(vec2(ha * 90.0, vHP.y * 60.0)) * 0.45;   // coupe rase : épis peignés du sommet vers la nuque, pas un crâne lisse
        hc *= mix(0.72, 0.42 + 0.72 * smoothstep(0.2, 0.8, hg), hf); }
      t = mix(t, hc * (0.62 + 0.38 * clamp(lt / max(hLu(tb), 0.05), 0.6, 1.5)), hz); c = mix(c, vec3(1.0), hz);  // crâne sous les mèches : teinte des cheveux du passant
      return t * c;
    }
    vec3 hTN(vec3 n, vec3 p) {                                                                   // relief photo (pores, rides) : repère tangent par dérivées
      vec3 mp = texture2D(uTeteN, vAt).xyz * 2.0 - 1.0; mp.y = -mp.y; mp.xy *= 1.0 - smoothstep(0.0, 0.6, clamp((vHR - floor(vHR + 0.5)) / 0.4, 0.0, 1.0)); mp.z = sqrt(max(1.0 - dot(mp.xy, mp.xy), 0.0));  // cou : pas de relief (bords du scan)
      vec3 q0 = dFdx(p), q1 = dFdy(p); vec2 s0 = dFdx(vAt), s1 = dFdy(vAt);
      vec3 a = cross(q1, n), b = cross(n, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float dm = max(dot(T, T), dot(B, B));
      return dm > 0.0 ? normalize(T * (mp.x * inversesqrt(dm)) + B * (mp.y * inversesqrt(dm)) + n * mp.z) : n;
    }
    vec3 hTissu(vec3 c) {
      float r = floor(vHR + 0.5);
      if (vBn > 4.5) { if (r > 0.5 && r < 2.5) {                                          // corps de baigneur : maille fine et mate, rayures pour une personne sur quatre
        float ry = fract(vNeo * 7.31) < 0.26 ? smoothstep(-0.12, 0.12, sin(vHP.y * 150.0)) : 0.0;
        return mix(c, c * 0.2 + 0.62, ry) * (0.95 + 0.07 * hN(vHP.zy * 420.0)); } }
      else if (vBn > 2.5 && ((r > 0.5 && r < 1.5 && vHP.y < vA.w - 0.085) || (r > 1.5 && r < 2.5 && vHP.y > 0.985))) return vSk * (0.93 + 0.05 * vHN.y); // deux-pièces : taille nue
      if (vBn > 0.5 && vBn < 4.5 && ((r > 0.5 && r < 1.5 && (vBn < 1.5 || abs(vHP.z) > 0.15 || vHP.y > vA.w + 0.07)) || (r > 1.5 && r < 2.5 && vHP.y < (vBn < 1.5 ? 0.76 : 0.86))))
        return vSk * (0.93 + 0.05 * vHN.y);  // maillot de bain (1 = slip, 2 = une-pièce) : hors du maillot, le tissu prend la teinte de la peau
      if (r > 49.5) return hTete(c);
      if (r > 9.5) return hShoe(c);
      if (r > 3.5 && r < 4.5) {                                                          // cheveux, sourcils, cils : cartes de l'atlas B (un élément par canal)
        float ch = floor(vAt.x * 0.5); vec4 t = texture2D(uAtB, vec2(vAt.x - 2.0 * ch, vAt.y)); float e = ch < 0.5 ? t.r : ch < 1.5 ? t.g : t.b;
        #ifdef HUM_A2C
        if (e < 0.06) discard; gA = smoothstep(0.08, 0.62, e);   // bords fondus (couverture MSAA) : lisière, sourcils et cils sans escaliers
        #else
        if (e < 0.25) discard;
        #endif
        gHL = clamp((e - 0.5) * 2.0, 0.0, 1.0); gHL = smoothstep(0.35, 1.0, gHL); float hm = hMeche(); float hk = smoothstep(0.18, 0.5, hLu(c)); return c * mix(0.18 + 1.45 * gHL, 0.45 + 0.7 * gHL, hk) * (0.62 + 0.7 * hm) * (0.8 + 0.25 * smoothstep(0.0, 0.05, vHN.y)); }  // creux sombres entre mèches, dessus plus clair (volume)
      if (r > 4.5 && r < 5.5) {                                                          // globes oculaires (regard et paupières : morphoses du visage)
        if (fract(vAt.x * 4.0) > 0.86 && vAt.y * 8.0 - 7.0 > 0.86) discard;                // cornée MakeHuman (pastille d'atlas) : retirée, l'iris apparaît
        vec3 t = texture2D(uAtA, vAt).rgb; float l = hLu(t);                               // texture d'œil fidèle : iris net et pupille noire, sclère grisée-rosée
        float sc = smoothstep(0.3, 0.5, l), rs = smoothstep(0.0, 0.08, t.r - t.g * 1.04) * (1.0 - sc);
        t = mix(t, vec3(0.42, 0.26, 0.15) * (0.35 + 1.6 * l), rs * 0.85);                  // iris rouge de l'atlas ramené au brun foncé
        t = mix(t, pow(t, vec3(1.35)) * 1.15, (1.0 - sc) * 0.6);                           // iris plus contrasté, pupille plus noire
        t = mix(t, t * vec3(0.8, 0.75, 0.73) + vec3(0.015, 0.0, 0.0), sc);                // sclère jamais blanche
        t *= (1.0 - 0.72 * vFx.x) * (1.0 - 0.45 * smoothstep(0.05, 0.5, vHN.y));          // ombre des paupières et des coins
        return t; }
      if (r > 2.5 && r < 3.5) {                                                          // peau : atlas MakeHuman (pores, rides, lèvres) × teinte
        vec3 t = texture2D(uAtA, vAt).rgb; t = mix(t, vec3(0.5), smoothstep(0.62, 0.8, hLu(t))) * 2.0; vec2 q = vec2(atan(vHP.z, vHP.x), vHP.y);  // fond blanc de l'atlas (couture manche) ramené au ton moyen : plus de carrés clairs
        float cu = clamp((floor(vHR + 0.5) - vHR) / 0.4, 0.0, 1.0), cr = 1.0 - cu; t = mix(t, vec3(1.0), cu);  // cou sous la coupe : peau unie, raccord invisible avec le scan
        float tl = hLu(t); t *= clamp(tl, 0.8, 1.1) / max(tl, 0.01);                     // relief de peau borné : plus de plaques claires sur les bras
        c *= mix(vec3(1.0), vec3(1.1, 0.86, 0.84), 0.5 * clamp((vHR - floor(vHR + 0.5)) / 0.24, 0.0, 1.0));  // rougeur des joues
        float rr = fract(vNeo * 13.7), cl = clamp((vHR - floor(vHR + 0.5)) / 0.24, 0.0, 1.0);
        c *= mix(vec3(1.0), vec3(1.1, 0.87, 0.86), rr * 0.55 * (cl + 0.7 * vFx.w));                                  // rougeurs (joues, nez) selon la personne
        c *= mix(vec3(1.0), vec3(0.9, 0.85, 0.88), vFx.z * (0.2 + 0.5 * fract(vNeo * 5.3)));                       // cernes
        c *= pow(vec3(1.0 - 0.5 * vFx.x * cr), vec3(1.0, 1.18, 1.35));                                                     // creux du visage : ombre chaude
        vec3 o = c * mix(vec3(hLu(t)), t, 0.5) * mix(vec3(1.0), vec3(1.03, 0.98, 0.98), 0.6 * hN(q * 9.0)) * (0.97 + 0.06 * hN(q * 2.5));
        if (vFx.y > 0.01) { float lv = smoothstep(0.0, 0.06, t.r - t.g * 1.1); vec2 bq = vec2(vHP.x * 0.7 + vHP.z, vHP.y) * 1400.0;  // barbe de trois jours (hors lèvres)
          float dn = mix(0.78, 0.65 + 0.35 * smoothstep(0.3, 0.8, hN(bq) * 0.6 + hN(bq * 2.3) * 0.4), 1.0 - smoothstep(0.8, 2.5, 1.0 / gl_FragCoord.w));
          o = mix(o, o * vec3(0.5, 0.5, 0.53), vFx.y * cr * dn * (1.0 - lv) * (0.6 + 0.4 * fract(vNeo * 3.1))); }
        float ol = hLu(o); o = mix(vec3(ol), o, 1.0 + 0.08 * (1.0 - smoothstep(0.06, 0.2, ol)));                    // peaux foncées : chaudes, jamais grises
        return o; }
      if (r > 7.5 && r < 8.5) return c * hLu(texture2D(uAtA, vAt).rgb) * 2.0;          // second haut clair : relief seul
      if (r > 5.5 && r < 6.5) { vec3 n = abs(vHN); vec2 p = n.x > n.z ? vec2(vHP.z, vHP.y) : vec2(vHP.x, vHP.y); return c * (0.9 + 0.16 * hN(p * vec2(300.0, 120.0))); }  // laine (bonnet)
      if (r < 0.5 || r > 2.5) return c;
      c *= mix(1.0, clamp(hLu(texture2D(uAtA, vAt).rgb) * 2.0, 0.6, 1.15), 0.55);         // plis, coutures, poches du vêtement MakeHuman (adoucis)
      vec3 n = abs(vHN); vec2 p = n.x > n.z ? vec2(vHP.z, vHP.y) : vec2(vHP.x, vHP.y);
      float g = hH(floor(p * 900.0)); c *= 0.94 + 0.1 * g;                           // grain de la trame
      if (r > 1.5) return hBas(c, p);
      vec3 m = mix(c, hMotif(c, p), 0.7);                                                // motif teint dans la trame (moins plaqué)
      float pl = hN(vec2(p.x * 9.0 + vHP.y * 6.0, vHP.y * 26.0)), pl2 = hN(vec2(p.x * 3.0, vHP.y * 11.0));
      vec3 mk = hMarque(m); mk = mix(mk, m, 0.25 * g * step(0.02, length(mk - m)));       // impression : encre absorbée par la trame (grain visible au travers)
      return mk * (0.84 + 0.13 * pl + 0.07 * pl2);                                        // ombrage des plis appliqué aussi sur motifs et logos (pas de décalque plat)
    }
    vec3 hMotif(vec3 c, vec2 p) {
      float t = floor(vPat.x + 0.5), sc = vPat.z; vec3 c2 = mix(hHue(vPat.y) * 0.85 + 0.08, vec3(0.92), 0.35);
      if (t < 0.5) return c;
      if (t < 1.5) return mix(c, c2, step(0.55, fract(p.y * 14.0 * sc)));
      if (t < 2.5) {                                                                     // fleurs + feuilles
        vec2 q = p * 11.0 * sc; vec2 id = floor(q); vec2 f = fract(q) - 0.5 + (vec2(hH(id), hH(id + 7.0)) - 0.5) * 0.35;
        float a = atan(f.y, f.x) + hH(id + 3.0) * 6.28, d = length(f);
        float fl = smoothstep(0.03, -0.03, d - 0.15 - 0.05 * cos(5.0 * a)), co = smoothstep(0.065, 0.04, d);
        vec2 l = f - vec2(0.28, -0.22); float lf = smoothstep(0.15, 0.11, length(l * vec2(1.0, 2.2)));
        c = mix(c, mix(c, vec3(0.2, 0.3, 0.16), 0.7), lf * (1.0 - fl)); c = mix(c, mix(c, c2, 0.6), fl * 0.8); return mix(c, mix(c2, vec3(0.9, 0.75, 0.35), 0.4), co * 0.45);   // imprimé discret
      }
      if (t < 3.5) { vec2 q = fract(p * 7.0 * sc); float a = step(0.72, q.x), b = step(0.72, q.y); return c * (1.0 - 0.28 * a - 0.28 * b) + c2 * 0.18 * a * b; }
      return mix(c, c * 0.62, step(0.82, fract(p.y * 40.0 * sc)));
    }
  `;
  const HUM_N = `#include <beginnormal_vertex>
    vHP = position; vHN = normalize(normal); vHR = aReg.x; vBn = floor(aSh.x / 1024.0); if (mod(aSh.x, 8.0) > 3.5 && mod(aSh.x, 8.0) < 4.5 && mod(floor(aSh.x / 512.0), 2.0) > 0.5) vBn = 5.0;  /* robe de soirée : cou et épaules nus, même lumière que le corps */ vSk = aC3.xyz; { float hC = floor((1.0 - length(normal)) / 0.0008 + 0.5); vFx = vec4(mod(hC, 16.0) / 15.0, mod(floor(hC / 16.0), 8.0) / 7.0 * step(7.5, aFace.x), mod(floor(hC / 128.0), 4.0) / 3.0, floor(hC / 512.0)); } vAt = aReg.yz; vNeo = fract(aAnim.x * 0.1379 + aC2.x * 3.17 + aC2.z * 1.9); vec3 hPk = floor(aC1 * 0.5); vPat = vec3(hPk.x, hPk.y / 16.0, 0.8 + hPk.z / 14.0);
    if (aReg.x > 49.5) { vec4 hE = uTEye[int(aReg.x - 49.5)]; vFx = aFace;  /* tête scannée : clignement et regard ; vPat = repère de l'œil (x latéral en demi-largeurs, y en demi-hauteurs, z = côté × profondeur) */
      vPat = vec3((abs(position.z) - hE.z) / hE.w, (position.y - hE.y) / (hE.w * 0.325), sign(position.z + 1e-6) * (1.0 + max(0.0, hE.x - 0.012 - position.x) / hE.w)); }
    mat4 hK = hSkin(); if (hOff()) { hK = mat4(1e-5); hK[3][3] = 1.0; } objectNormal = normalize(mat3(hK) * objectNormal);`;
  const HUM_P = `#include <begin_vertex>
    if (abs(aReg.x - 3.0) < 0.5 && aSh.x < 1023.5 && position.y > 0.55 && position.y < floor(aSh.w / 64.0) / 100.0 + 0.1) transformed -= normal * 0.006;  // peau des bras rentrée sous les manches : ourlet net
    transformed = (hK * vec4(transformed, 1.0)).xyz;`;
  const HUM_PD = `#include <begin_vertex>
    transformed = (hOff() || abs(aReg.x - 4.0) < 0.5) ? vec3(0.0) : (hSkin() * vec4(transformed, 1.0)).xyz;  // cartes de cheveux : pas d'ombre en aplat`;
  // peau : éclairage enveloppant (diffusion sous la surface), lisière ombre/lumière teintée de rouge
  const HUM_SSS = () => THREE.ShaderChunk.lights_phong_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Diffuse_Lambert( material.diffuseColor );',
    `if (hSkF > 0.5) { float hD = dot(geometry.normal, directLight.direction), hW = saturate((hD + 0.33) / 1.33), hT = smoothstep(-0.3, 0.02, hD) * (1.0 - smoothstep(0.02, 0.4, hD));
      vec3 hI = directLight.color * (vec3(hW) * 0.92 + vec3(0.1, 0.022, 0.0) * hT);
      #ifndef PHYSICALLY_CORRECT_LIGHTS
      hI *= PI;
      #endif
      reflectedLight.directDiffuse += hI * BRDF_Diffuse_Lambert( material.diffuseColor ); }
    else reflectedLight.directDiffuse += irradiance * BRDF_Diffuse_Lambert( material.diffuseColor );`);
  /* Corps dans un bassin : au-dessus de la surface rien ne change ; dessous, la lumière est filtrée (bleu-vert, plus sombre) selon l'épaisseur d'eau traversée.
     u : xyz = centre de la surface, w = rayon du bassin au carré (0 : pas de bassin affiché). */
  LY.SousEau = { u: { value: new THREE.Vector4(0, -999, 0, 0) }, glsl: `
    if (uEau.w > 0.) { vec3 wE = cameraPosition - vViewPosition * mat3(viewMatrix), dE = wE - uEau.xyz; if (dE.y < 0. && dE.y > -2. && dot(dE.xz, dE.xz) < uEau.w) {
      float cE = min(-dE.y / max(normalize(cameraPosition - wE).y, .3), 3.), nE = clamp(uNuit, 0., 1.); // de nuit le bassin est éclairé : eau claire ; le bord monte en dégradé sous la surface, sans coupure nette
      vec3 tE = exp(-mix(vec3(1.5, .42, .30), vec3(.85, .26, .22), nE) * cE), oE = gl_FragColor.rgb;
      gl_FragColor.rgb = mix(oE, oE * tE * mix(.62, .78, nE) + mix(vec3(.015, .16, .22), vec3(.02, .15, .19), nE) * (1. - exp(-.8 * cE)), smoothstep(-.02, .42, cE) * .85 + .15); } }
    ` };
  function humMat(depth, tex) {
    const m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 6, specular: 0x1a1612, side: THREE.DoubleSide });
    if (!depth) m.extensions = { derivatives: true };   // relief des plis (dFdx/dFdy)
    const T = tex || G.anim.tex;
    const U = { uLa: G.lampes.la, uLc: G.lampes.lc, uLn: G.lampes.n, uNuit: G.hLum.uNuit, uDore: G.hLum.uDore, uTime: G.wind.uTime, uEau: LY.SousEau.u, uAnim: { value: T }, uAnimSz: { value: new THREE.Vector2(T.image.width, T.image.height) }, uLogo: { value: LY.Mode ? LY.Mode.logoTex() : null }, uAtA: { value: G.atlas && G.atlas.a }, uAtB: { value: G.atlas && G.atlas.b }, uTete: G.teteU.a, uTeteN: G.teteU.n, uTRef: G.teteU.ref, uTEye: G.teteU.eye };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      let v = HUM_VS + sh.vertexShader.replace('void main() {', 'void main() {\n  aReg = aRegV; if (abs(aReg.x - 6.0) < 0.3) aReg.x = floor(aSh.x / 1024.0) > 5.5 ? 3.0 : 2.0;');
      v = depth ? v.replace('#include <begin_vertex>', HUM_PD) : v.replace('#include <beginnormal_vertex>', HUM_N).replace('#include <begin_vertex>', HUM_P).replace('#include <color_vertex>', '#include <color_vertex>\n  vSc = color; vA = vec4(hHex(aSh.z), floor(aSh.w / 64.0) / 100.0); vB = vec2(mod(floor(aSh.x / 8.0), 64.0), mod(aSh.w, 64.0));\n  if (aReg.x > 9.5 && aReg.x < 49.5) vColor.xyz = hHex(aSh.y); else vColor.xyz *= hTint();\n  if (aReg.x > 49.4) vA = vec4(aC4.xyz, 0.0);');
      sh.vertexShader = v;
      if (!depth) sh.fragmentShader = HUM_FS + 'uniform vec4 uEau; uniform vec4 uLa[6]; uniform vec3 uLc[6]; uniform float uLn;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', LY.SousEau.glsl + '#include <tonemapping_fragment>').replace('#include <lights_phong_pars_fragment>', HUM_SSS()).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  { float hR0 = floor(vHR + 0.5); if (hR0 > 0.5 && hR0 < 2.5 || hR0 > 7.5 && hR0 < 8.5) normal = hBosse(normal, -vViewPosition, hPli() * 0.006);\n    else if (hR0 > 49.5) { if (vBn > 4.5 && (vHR - hR0 > 0.01 || dot(diffuseColor.rgb, vec3(0.333)) > 0.1)) normal = normalize(vNormal);  // cou recalé : quelques petits triangles sont retournés, leur normale reste vers le dehors\n      normal = hTN(normal, -vViewPosition); }\n    else if (hR0 > 2.5 && hR0 < 3.5 && length(vViewPosition) < 3.0) { vec2 hq = vec2(vHP.z + vHP.x * 0.7, vHP.y);  // pores et rides légères, près de la caméra seulement\n      normal = hBosse(normal, -vViewPosition, (hN(hq * 380.0) * 0.00013 + hN(hq * 900.0) * 0.00005 + hN(hq * vec2(60.0, 340.0)) * 0.00006) * (1.0 - smoothstep(1.5, 3.0, length(vViewPosition)))); } }')
        .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = hTissu(diffuseColor.rgb); diffuseColor.a = gA; { float hR1 = floor(vHR + 0.5); hSkF = hR1 > 2.5 && hR1 < 3.5 || hR1 > 49.5 ? 1.0 : 0.0; }\n  { float hMx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), hKn = 0.46 + max(hMx - 0.46, 0.0) * 0.42; if (hMx > 0.46) diffuseColor.rgb *= mix(hKn / hMx, 1.0, clamp(uNuit, 0.0, 1.0)); }')
        .replace('#include <lights_phong_fragment>', '#include <lights_phong_fragment>\n  float hRg = floor(vHR + 0.5);\n  if (hRg > 49.5) { float hRo = mix(texture2D(uTeteN, vAt).b, 0.75, smoothstep(0.0, 0.6, (vHR - hRg) / 0.4)), hGl = 1.0 - hRo; material.specularColor = mix(vec3(0.05, 0.047, 0.045) + vec3(0.2) * hGl * hGl, vec3(0.7), gEy); material.specularShininess = mix(8.0 + 70.0 * hGl * hGl, 900.0, gEy); }  // rugosité du scan ; cornée humide\n  else if (hRg > 2.5 && hRg < 3.5) { float hFz = (vHR - hRg) / 0.24; float hTz = max(max(-hFz, 0.0), vFx.w), hDk = 1.0 - smoothstep(0.08, 0.3, hLu(diffuseColor.rgb)); material.specularColor = vec3(0.1, 0.095, 0.09) * (1.0 + 1.1 * hTz + 0.9 * hDk) * (1.0 - 0.7 * vFx.x); material.specularShininess = 12.0 + 22.0 * hTz; if (vBn > 4.5) material.specularColor *= 0.6; float hNk = smoothstep(0.35, 0.95, (hRg - vHR) / 0.4); material.specularColor *= 1.0 - hNk; }  // front plus brillant\n  else if (hRg > 3.5 && hRg < 4.5) { material.specularColor = (diffuseColor.rgb * 0.5 + 0.07) * (0.3 + 0.6 * gHL); material.specularShininess = 38.0; }\n  else if (hRg > 4.5 && hRg < 5.5) { material.specularColor = vec3(0.35) * (1.0 - vFx.x); material.specularShininess = 400.0; }\n  else if (hRg > 5.5 && hRg < 6.5) { material.specularColor = vec3(0.02); }\n  else if (hRg > 9.5) { float hT = floor((hRg - 10.0) / 4.0), hP = hRg - 10.0 - hT * 4.0;\n    if (hP > 0.5 && hP < 1.5) { material.specularColor = vec3(0.1); material.specularShininess = 20.0; }\n    else if (hT > 3.5 && hT < 4.5) { material.specularColor = vec3(0.9); material.specularShininess = 140.0; }\n    else if (hT > 4.5 || (hT > 1.5 && hT < 2.5)) { material.specularColor = vec3(0.03); material.specularShininess = 8.0; }\n    else { material.specularColor = vec3(0.25); material.specularShininess = 40.0; } }')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  float hLd = dot(reflectedLight.directDiffuse, vec3(0.333)), hFw = fwidth(hLd) / (hLd + 0.004);\n  float hNk = 0.0; if (hRg > 49.5) { float hBn = smoothstep(0.0, 0.5, (vHR - hRg) / 0.4); reflectedLight.directSpecular *= 1.0 - hBn; if (vBn > 4.5) { reflectedLight.directDiffuse *= 1.0 - hBn * smoothstep(0.25, 0.6, hFw); hBn = 0.0; }  /* épaules nues : même lumière que le corps, sans les points de fuite de la carte des ombres */\n    hNk = hBn; reflectedLight.indirectDiffuse *= 1.0 + 0.5 * hBn; }  // cou sous le menton : ombre douce (le scan y laisse passer la lumière)\n  if (hRg > 2.5 && hRg < 3.5 || hRg > 49.5) { float hV = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);\n    reflectedLight.directDiffuse += reflectedLight.directDiffuse * vec3(0.05, 0.015, 0.0) + diffuseColor.rgb * vec3(0.8, 0.45, 0.3) * pow(hV, 3.0) * 0.26;\n    reflectedLight.indirectDiffuse *= vec3(1.02, 0.99, 0.98); reflectedLight.directDiffuse *= 1.0 - hNk; }\n  if (hRg > 3.5 && hRg < 4.5) { vec3 hVh = normalize(vViewPosition), hTg = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float hm2 = hMeche();\n    vec3 hH = normalize(normalize(vec3(-0.3, 0.75, 0.55)) + hVh); float hS1 = dot(normalize(hTg + normal * (0.12 + 0.3 * (hm2 - 0.5))), hH), hS2 = dot(normalize(hTg - normal * 0.15), hH);\n    float hK = pow(sqrt(max(1.0 - hS1 * hS1, 0.0)), 90.0) * 0.22 + pow(sqrt(max(1.0 - hS2 * hS2, 0.0)), 24.0) * 0.12;  // reflets anisotropes le long des mèches\n    reflectedLight.directSpecular += mix(vec3(1.0, 0.95, 0.85), diffuseColor.rgb * 1.6 + 0.04, 0.4) * hK * smoothstep(0.25, 0.75, hm2) * (1.0 - 0.75 * uNuit) * max(dot(normal, hVh), 0.0); }\n  if (hRg > 4.5 && hRg < 5.5) { vec3 hVv = normalize(vViewPosition); float hC = pow(max(dot(reflect(-hVv, normal), normalize(vec3(-0.35, 0.55, 0.75))), 0.0), 700.0);\n    reflectedLight.directSpecular += vec3(1.0, 0.95, 0.88) * (hC * 0.9 * (1.0 - vFx.x) + pow(1.0 - max(dot(normal, hVv), 0.0), 4.0) * 0.06 * (0.5 + uNuit)); }\n  { float hF = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 2.5), hSk = (hRg > 2.5 && hRg < 3.5) ? 1.0 : 0.45;\n    vec3 hNeo = mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.7, 0.42), vNeo);\n    vec3 hL = hNeo * uNuit * 0.3 + vec3(1.0, 0.62, 0.3) * uDore * 0.75;\n    reflectedLight.directDiffuse += diffuseColor.rgb * hL * hF * hSk * (1.0 - hNk); reflectedLight.directSpecular += hL * hF * hF * 0.12 * hSk * (1.0 - hNk); }\n  if (uLn * uNuit > 0.02) for (int i = 0; i < 6; i++) { vec3 hLv = (viewMatrix * vec4(uLa[i].xyz, 1.0)).xyz + vViewPosition; float hDl = length(hLv), hPo = uLa[i].w; if (hDl < hPo) {\n    float hAt = 1.0 - pow(hDl / hPo, 4.0), hWr = hRg > 2.5 && hRg < 3.5 || hRg > 49.5 ? 0.22 : 0.1; reflectedLight.directDiffuse += diffuseColor.rgb * uLc[i] * (uLn * uNuit * 0.75 * hAt * hAt / (1.0 + hDl * hDl * 0.35) * max((dot(normal, hLv / hDl) + hWr) / (1.0 + hWr), 0.0) * (1.0 - 0.6 * hNk)); } }');
    };
    const a2c = !depth && !!(LY.gfx && LY.gfx.msaa); if (a2c) { m.alphaToCoverage = true; m.defines = { HUM_A2C: '' }; }
    m.customProgramCacheKey = () => 'lyhum31' + (depth ? 'd' : a2c ? 'a' : 'c');
    return m;
  }
  // peaux réelles (très claire → très foncée) et cheveux (noir, bruns, châtain, blond, roux) ; gris avec l'âge
  const PEAUX = [0xedcfbb, 0xe0b99d, 0xd1a383, 0xbb8b69, 0x9f7152, 0x835940, 0x66432f, 0x4e3223, 0x3a251a],
    CHEV = [0x0d0a08, 0x1b130d, 0x2e1f15, 0x4a3221, 0x6b4a2e, 0xa57d4f, 0x8a3e1e], AGE = [0.03, 0.25, 0.03, 0.85, 0.03, 0.03, 0.25, 0.85, 0.03, 0.7, 0.0, 0.0],
    PEAU_C = [2.4, 4.8, 1.6, 1.6, 2.4, 4.8, 2.4, 0.8, 6.8, 4.4, 7.4, 5.6];  // centre de teinte par variante (part africaine de la morphologie × 8)
  const SEXE = { f: [4, 5, 6, 7, 10, 11], h: [0, 1, 2, 3, 8, 9] }, sh4 = [0, 0, 0, 0], PCM = {};
  function poitrine(v) { // hauteur de poitrine (cm) de la variante, pour placer les logos des hauts
    if (PCM[v] == null) { const m = G.anim.meta, i = m.os ? m.os.indexOf('upperarm_L') : -1, hv = m.variants[v] && m.variants[v].h;
      PCM[v] = i >= 0 && hv ? Math.round((hv[i][1] - 0.13) * 100) : 125; }
    return PCM[v];
  }
  /* Visage vivant : humeur propre à chacun, clignements toutes les 2 à 6 s, regard vers la caméra (le joueur) à moins de 4 m, micro-saccades sinon.
     (dx, dy, dz) : des yeux vers la cible dans le repère du visage (x avant, y haut, z droite). Sortie : aFace = (humeur + intensité, paupières, regard g/d, regard h/b). */
  const cl1 = (x) => Math.max(-1, Math.min(1, x));
  /* humeur au repos : visages surtout neutres et détendus, quelques sourires lèvres closes, rares vrais sourires (dents) ; mood + intensité */
  function humeur(seed) { const r = (seed >>> 4) % 100, f = ((seed >>> 11) % 100) / 100;
    return r < 52 ? 1 + 0.04 + 0.1 * f : r < 78 ? 1 + 0.24 + 0.22 * f : r < 86 ? 2 + 0.12 + 0.18 * f : r < 91 ? 3 + 0.12 + 0.16 * f : r < 97 ? 0.55 + 0.3 * f : 4 + 0.2 + 0.15 * f; }
  function visage(st, seed, now, dx, dy, dz, a, j) {
    if (st.fm == null) { st.fm = humeur(seed); st.bk = now + 0.4 + ((seed >>> 3) % 100) / 30; st.gx = st.gy = st.tx = st.ty = 0; st.sc = now; st.ft = now; }
    const dt = Math.min(0.1, Math.max(0, now - st.ft)); st.ft = now;
    let b = 0; const e = now - st.bk;
    if (e >= 0.17) st.bk = now + 2 + 4 * Math.random(); else if (e >= 0) b = e < 0.07 ? e / 0.07 : 1 - (e - 0.07) / 0.1;
    const d = Math.hypot(dx, dy, dz);
    if (d < 4 && dx > 0.3 * d) { st.tx = cl1(Math.atan2(-dz, dx) / 0.44); st.ty = cl1(Math.atan2(dy, Math.hypot(dx, dz)) / 0.26); st.sc = now + 0.4; }
    else if (now >= st.sc) { st.tx = (Math.random() - 0.5) * 0.6; st.ty = (Math.random() - 0.5) * 0.35; st.sc = now + 0.3 + 1.2 * Math.random(); }
    const k = Math.min(1, dt * 22); st.gx += (st.tx - st.gx) * k; st.gy += (st.ty - st.gy) * k;
    a.setXYZW(j, st.fm + (st.tr ? 8 : 0), b, st.gx, st.gy);
  }
  G.visage = visage;
  const camL = new THREE.Vector3();
  function fouleHumaine(max, o) {
    const grp = new THREE.Group(); grp.name = 'glb:humains';
    const M = G.anim.meta, NW = M.walk, NI = M.idle;
    const matC = humMat(false, o.clips && o.clips.tex), matD = o.shadow ? humMat(true, o.clips && o.clips.tex) : null;  // o.clips : poses cuites (js/fete.js)
    // niveaux de détail : L0 (proche, si chargé), L1 (moyen), L2 (loin) — un InstancedMesh par variante et par niveau
    const mk = (geo0) => {
      const geo = geo0.clone(), at = {};
      for (const [k, d] of [['aC1', 3], ['aC2', 4], ['aC3', 4], ['aC4', 4], ['aAnim', 4], ['aFace', 4]]) {
        const a = at[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * d), d); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); }
      const im = new THREE.InstancedMesh(geo, matC, max); im.count = 0; im.frustumCulled = false;
      im.castShadow = !!o.shadow; im.receiveShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (matD) im.customDepthMaterial = matD;
      grp.add(im); G.stats.draws++;
      return { im, at, n: 0 };
    };
    const V = G.humains.map((g1, i) => (o.variantes && !o.variantes.includes(i) ? [] : (o.soir ? G.soireesLod[i] : G.humainsLod[i]) || (o.soir ? [] : [null, g1, null])).map((g) => g ? mk(g) : null));
    const VL = [].concat(...V).filter(Boolean), wp = new THREE.Vector3(), cw = new THREE.Vector3(), cf = new THREE.Vector3();
    const c1 = new THREE.Color(), ETAT = new Map();
    function niveau(c, x, y, z) { // distance à la caméra → niveau de détail disponible le plus proche  (distance mesurée au visage : pieds + 1,5 m)
      const L = V[c]; if (!LY.camera) return L[1];
      wp.set(x, y + 1.5, z).applyMatrix4(grp.matrixWorld); const d = wp.distanceTo(LY.camera.getWorldPosition(cw));
      if (d > 6 && globalThis.__lod == null && wp.sub(cw).dot(LY.camera.getWorldDirection(cf)) < 0.2 * d) return null; // derrière la caméra : non dessiné
      if (globalThis.__lod == null && LY.gfx && LY.gfx.distP && d > LY.gfx.distP(LY.gfx.vivDist, 150)) return null; // au-delà de la distance des personnages
      const hl = G.hl(), want = globalThis.__lod != null ? globalThis.__lod : d < hl[0] ? G.l0(d) : d < hl[1] ? 1 : d < Math.max((LY.gfx && LY.gfx.hLoin) || 8, hl[1]) || !L[3] ? 2 : 3; return L[want] || L[1];
    }
    function col(a, j, hex) { c1.set(hex); a.setXYZ(j, c1.r, c1.g, c1.b); }
    const SO = { g: grp, t: [] }; PIED.foules.push(SO);
    return {
      group: grp,
      begin() { SO.t.length = 0; for (const v of VL) v.n = 0; if (LY.camera) { grp.updateMatrixWorld(); grp.worldToLocal(LY.camera.getWorldPosition(camL)); } if (ETAT.size > 4 * max) { const t = performance.now() / 1000 - 2; for (const [k, e] of ETAT) if (e.t < t) ETAT.delete(k); } },
      // ph : phase de marche de l'appelant (4,3 rad par mètre parcouru) ; ph absent/null = à l'arrêt (sw, aL, aR ne servent plus)
      add(v, x, y, z, rot, k, shirt, pants, sw, aL, aR, ph, ex) {  // ex (scènes de js/fete.js) : { id, clip, t, vit, hum, uni }
        let sd = ((v | 0) * 2654435761 ^ Math.round(k * 977) * 40503 ^ (shirt | 0) * 31 ^ (pants | 0) * 7) >>> 0; if (ex) sd = (sd ^ Math.imul(ex.id + 1, 73856093)) >>> 0; const id0 = sd;
        const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
        const H = 1 + (rnd() + rnd() + rnd() - 1.5) * 0.05, W = 1 + (rnd() + rnd() - 1) * 0.08;  // petite variation propre à chacun autour de la morphologie
        const c = ((v | 0) % HUM + HUM) % HUM, D = niveau(c, x, y, z), mv = M.variants[c];
        if (!D) return;
        if (SO.t.length < 40 && Math.hypot(camL.x - x, camL.z - z) < 25) SO.t.push([x, y, z, rot]);
        const peau = G.tetes && G.tetes[c] ? peauTete(c, rnd()) : PEAUX[Math.max(0, Math.min(PEAUX.length - 1, Math.round(PEAU_C[c] + (rnd() - 0.5) * 3.2)))];  // teinte cohérente avec la morphologie (ou la tête scannée) de la variante
        let hc = CHEV[Math.floor(rnd() * (rnd() < 0.8 ? 3 : CHEV.length))]; const ag = rnd(); if (ag < (ex && ex.uni ? 0.08 : AGE[c])) hc = AGE[c] > 0.5 ? (rnd() < 0.5 ? 0x9d958b : 0x7a736b) : 0x5c5650;
        const s = 0.97 + (k - 1) * 0.5, j = D.n++, A = D.at, t0 = rnd();
        const pr = rnd(), pt = ex && ex.uni || pr < 0.4 ? 0 : pr < 0.55 ? 1 : pr < 0.72 ? 2 : pr < 0.86 ? 3 : 4;
        const now = performance.now() / 1000, mar = ph !== undefined && ph !== null;
        let sr = (id0 ^ 0x9e3779b9) >>> 0; const r2 = () => { sr = (sr * 1664525 + 1013904223) >>> 0; return sr / 4294967296; };
        const sty = LY.Mode ? LY.Mode.tirage(r2, SEXE.f.includes(c)) : null;
        if (sty && ex && ex.uni) { sty.type = SEXE.f.includes(c) ? 4 : 3; sty.col = SEXE.f.includes(c) ? ex.sou || 0x17121a : 0x15110f; sty.acc = 0x0b0909; sty.ts = sty.bst = sty.bs = sty.bt = 0; sty.sock = 1; }  // soirée : escarpins ou mocassins, tissu uni, sans marque
        // état propre à chaque passant : vitesse mesurée, style de marche, fondus (~0,35 s) entre attente, marche, course et demi-tour
        let st = ETAT.get(id0);
        if (!st) { st = { w: mar ? 1 : 0, wf: 0, t: now, ph: ph || 0, v: -1, rot, cl: null, x: 1, prev: null, dt: null }; ETAT.set(id0, st); }
        const trou = now - st.t, dt = Math.min(0.1, trou);
        if (mar && dt > 1e-3) { const vi = Math.abs(ph - st.ph) / 4.3 / dt; st.v = st.v < 0 ? vi : st.v + (Math.min(vi, 8) - st.v) * Math.min(1, dt * 3); }
        st.w = Math.max(0, Math.min(1, st.w + (mar ? 1 : -1) * dt / 0.35)); st.t = now; st.ph = ph || 0;
        const CL = mv.clips, ech = s * H, vn = (q) => q.stride * ech * q.fps / q.n;
        let pose; // [rangée A, rangée B, mélange]
        if (ex && o.clips) { const q = o.clips.de[c][ex.clip], f = (((now * q.fps * (ex.vit || 1) + (ex.t || 0) * q.n) % q.n) + q.n) % q.n, i0 = Math.floor(f); pose = [q.row + i0, q.row + (i0 + 1) % q.n, f - i0]; }
        else if (!CL) { // ancien format (marche + attente seulement)
          if (mar) st.wf = (((ph / 4.3 / (mv.stride * ech) + t0) % 1) + 1) % 1 * NW;
          const fi = ((now * 12 + t0 * NI) % NI + NI) % NI;
          if (st.w >= 1) { const i0 = Math.floor(st.wf) % NW; pose = [mv.row + i0, mv.row + (i0 + 1) % NW, st.wf - Math.floor(st.wf)]; }
          else if (st.w <= 0) { const i0 = Math.floor(fi) % NI; pose = [mv.row + NW + i0, mv.row + NW + (i0 + 1) % NI, fi - Math.floor(fi)]; }
          else pose = [mv.row + NW + Math.floor(fi) % NI, mv.row + Math.floor(st.wf) % NW, st.w * st.w * (3 - 2 * st.w)];
        } else {
          // style préféré, tiré une fois pour toutes ; gardé seulement si la vitesse réelle lui convient (sinon marche neutre, ou course si rapide)
          if (!st.pref) { const tr = ((id0 >>> 8) % 1000) / 1000;
            st.pref = sty && sty.type === 4 && CL.talons ? 'talons' : AGE[c] > 0.5 && tr < 0.6 ? 'age'
              : tr < 0.42 ? 'neutre' : tr < 0.56 ? 'telephone' : tr < 0.68 ? 'poches' : tr < 0.78 ? 'flaneur' : tr < 0.88 ? 'presse' : 'neutre'; }
          let want = st.cl || 'neutre';
          if (st.v >= 0) { const ok = (n) => CL[n] && st.v > vn(CL[n]) * 0.55 && st.v < vn(CL[n]) * 1.7;
            want = st.v > vn(CL.neutre) * 1.9 && CL.course ? 'course' : ok(st.pref) ? st.pref : 'neutre'; }
          if (!st.cl) st.cl = want;
          else if (want !== st.cl && st.x >= 1) { st.prev = st.cl; st.cl = want; st.x = 0; }
          st.x = Math.min(1, st.x + dt / 0.35);
          // demi-tour : la direction bascule d'un coup → le clip de demi-tour joue la rotation, le passant garde son ancienne orientation
          let da = rot - st.rot; da = Math.atan2(Math.sin(da), Math.cos(da));
          if (mar && CL.demitour && Math.abs(da) > 2.4 && !st.dt) st.dt = { t: now, r: st.rot, fin: rot };
          if (!st.dt) { st.rot = rot;  // virages : le corps tourne en douceur au lieu de pivoter d'un bloc à chaque angle de trottoir
            if (st.rl === undefined || trou > 0.4) st.rl = rot; else { const e = rot - st.rl; st.rl += Math.atan2(Math.sin(e), Math.cos(e)) * (1 - Math.exp(-dt * 7)); }
            rot = st.rl; }
          const fr = (n) => { const q = CL[n]; const f = (((ph / 4.3 / (q.stride * ech) + t0) % 1) + 1) % 1 * q.n; return [q.row + Math.floor(f) % q.n, q.row + (Math.floor(f) + 1) % q.n, f - Math.floor(f)]; };
          const ia = CL.attente, fi = ((now * ia.fps + t0 * ia.n) % ia.n + ia.n) % ia.n, idl = [ia.row + Math.floor(fi) % ia.n, ia.row + (Math.floor(fi) + 1) % ia.n, fi - Math.floor(fi)];
          const fin = (p) => p[1] === p[0] + 1 ? p[0] + Math.min(0.99, p[2]) : p[0];  // rangée + fraction (voir hLig)
          let wk = mar || st.w > 0 ? fr(st.cl) : idl;
          if (st.x < 1 && st.prev && mar) { const a = fr(st.prev); wk = [fin(a), fin(wk), st.x * st.x * (3 - 2 * st.x)]; }
          if (st.dt) { const q = CL.demitour, e = (now - st.dt.t) * q.fps;
            if (e >= q.n - 1 + 0.35 * q.fps) { st.rot = st.dt.fin; st.dt = null; }
            else { const i0 = Math.min(q.n - 1, Math.floor(e)), u = Math.min(1, e / (q.n - 1)); let rr = st.dt.fin - (st.dt.r + q.lacet); rr = Math.atan2(Math.sin(rr), Math.cos(rr));
              rot = st.dt.r + rr * u * u * (3 - 2 * u);
              const dtp = e < q.n - 1 ? [q.row + i0, q.row + Math.min(q.n - 1, i0 + 1), e - i0] : null;
              if (dtp) wk = dtp; else { const k2 = (e - (q.n - 1)) / (0.35 * q.fps); rot = st.dt.fin; wk = [q.row + q.n - 1, wk[2] > 0 && wk[0] % 1 === 0 && wk[1] === wk[0] + 1 ? fin(wk) : wk[0], k2 * k2 * (3 - 2 * k2)]; } } }
          if (st.dt || st.w >= 1) pose = wk;
          else if (st.w <= 0) pose = idl;
          else pose = [fin(idl), wk[0] % 1 ? wk[1] : fin(wk), st.w * st.w * (3 - 2 * st.w)];
        }
        if (st.dt) st.rl = rot;
        A.aAnim.setXYZ(j, pose[0], pose[1], pose[2]);
        { const dx = camL.x - x, dy = camL.y - y - 1.6 * s * H, dz = camL.z - z, cr = Math.cos(rot), sr2 = Math.sin(rot);
          if (st.tr == null) st.tr = SEXE.h.includes(c) && ((id0 >>> 7) % 100) < 55;  // barbe de trois jours chez certains hommes
          visage(st, id0, now, dx * cr - dz * sr2, dy, dx * sr2 + dz * cr, A.aFace, j); if (ex && ex.hum) st.fm = ex.hum; }
        qq.setFromAxisAngle(up, rot);
        if (sty) LY.Mode.pack(sty, poitrine(c), sh4); else sh4.fill(0); A.aC2.setW(j, sh4[0]); A.aC3.setW(j, sh4[1]); A.aC4.setW(j, sh4[2]); A.aAnim.setW(j, sh4[3]);
        m4.compose(vv.set(x, y + (sty && sty.type === 4 ? LY.Mode.LEVE * s * H : 0), z), qq, ss.set(s * W, s * H, s * W)); D.im.setMatrixAt(j, m4);
        col(A.aC1, j, shirt); col(A.aC2, j, pants); col(A.aC3, j, peau); col(A.aC4, j, hc);
        A.aC1.setXYZ(j, A.aC1.getX(j) + 2 * pt, A.aC1.getY(j) + 2 * Math.floor(rnd() * 16), A.aC1.getZ(j) + 2 * Math.floor(rnd() * 8)); // motif codé dans la partie entière (limite de 16 attributs)
      },
      end() {
        for (const D of VL) { D.im.count = D.n; D.im.instanceMatrix.needsUpdate = true; for (const k in D.at) D.at[k].needsUpdate = true; }
      }
    };
  }
  /* Personnages animés en direct (héros, PNJ, figurants, commerçants…) : leur squelette riggé joue toujours ses clips
     (assis, volant, danse, course…), on recale ses directions d'os sur le squelette de 22 os des humains, comme
     tools/anim_passants.py le fait pour la capture de mouvement → même maillage, même peau, mêmes cheveux que la foule.
     Une ligne de matrices par personnage (texture 66×1), recalculée une fois par image et seulement s'il est dessiné. */
  const v3 = () => new THREE.Vector3();
  function repere(a, u, out) { // colonnes (x, y, z) : z = latéral, y = haut orthogonalisé
    const z = a.clone().normalize(), y = u.clone().addScaledVector(z, -u.dot(z)).normalize(), x = v3().crossVectors(y, z);
    return out.makeBasis(x, y, z);
  }
  function swing(a, b, out) { // rotation minimale qui amène la direction a sur b
    const qa = new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
    return out.makeRotationFromQuaternion(qa);
  }
  G.vivant = function (o) {
    if (!G.anim || G.humains.length !== HUM || !G.anim.meta.os) return null;
    const meta = G.anim.meta, OS = meta.os, PAR = meta.parent, NB = OS.length, ix = (n) => OS.indexOf(n);
    let sd = (o.seed * 4294967296) >>> 0;
    const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    // morphologie choisie pour coller au sexe et à la teinte de peau demandées
    cc.set(o.skin != null ? o.skin : PEAUX[3]); const Lp = cc.r * 0.3 + cc.g * 0.59 + cc.b * 0.11;
    let ip = 0, best = 9; PEAUX.forEach((h, i) => { cc.set(h); const d = Math.abs(cc.r * 0.3 + cc.g * 0.59 + cc.b * 0.11 - Lp); if (d < best) { best = d; ip = i; } });
    const pool = (o.female ? SEXE.f : SEXE.h).filter((v) => o.lunettes || v !== 8);
    let v = o.variant; if (v == null && o.lunettes && !o.female) v = 8;
    if (v == null) { const sc = pool.map((c) => Math.abs(PEAU_C[c] - ip) + rnd() * 2.2); v = pool[sc.indexOf(Math.min(...sc))]; }
    const mv = meta.variants[v], h = mv.h.map((p) => new THREE.Vector3().fromArray(p)), t = mv.t.map((p) => new THREE.Vector3().fromArray(p));
    const data = new Float32Array(NB * 3 * 4), tex = new THREE.DataTexture(data, NB * 3, 1, THREE.RGBAFormat, THREE.FloatType);
    tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    for (let b = 0; b < NB; b++) { data[b * 12] = 1; data[b * 12 + 5] = 1; data[b * 12 + 10] = 1; } // repos
    tex.needsUpdate = true;
    const at = {}; for (const k of ['aC1', 'aC2', 'aC3', 'aC4', 'aAnim', 'aFace']) { const n = k === 'aC1' ? 3 : 4; at[k] = new THREE.InstancedBufferAttribute(new Float32Array(n), n); }
    // niveaux de détail (L0 proche, L1, L2) partageant les mêmes attributs d'instance ; choisis à chaque pose selon la distance caméra
    const niveaux = (L) => L.map((g0) => { if (!g0) return null; const g = new THREE.BufferGeometry();
      for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); for (const k in at) g.setAttribute(k, at[k]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5); return g; });
    let GEO = niveaux(G.humainsLod[v] || [null, G.humains[v], null]), corpsBain = false, mort = false;
    const geo = GEO[0] || GEO[1], lw = new THREE.Vector3(), lc = new THREE.Vector3();
    function lodVivant() {
      if (!LY.camera) return; im.getWorldPosition(lw); lw.y += 1.5; const d = lw.distanceTo(LY.camera.getWorldPosition(lc)), hl = G.hl();
      let vu = true; for (let o = im; o && vu; o = o.parent) vu = o.visible;  // caché : ne prend pas la place du L0 sur téléphone
      const want = globalThis.__lod != null ? globalThis.__lod : corpsBain && G.lite && d < 5 && LY.gfx.budgetK > 0.4 ? 0 : d < hl[0] ? (vu ? G.l0(d) : 1) : d < hl[1] ? 1 : 2; const g = GEO[want] || GEO[1] || GEO[0]; if (im.geometry !== g) im.geometry = g;
      im.userData.ombre = G.lite && g !== GEO[2] ? GEO[2] : null;
      im.count = globalThis.__lod != null || d < (LY.gfx && LY.gfx.distP ? LY.gfx.distP(LY.gfx.vivDist, 150) : Infinity) ? 1 : 0;
    }
    const im = new THREE.InstancedMesh(geo, humMat(false, tex), 1); im.frustumCulled = true; im.name = 'humain-vivant';
    im.customDepthMaterial = humMat(true, tex); im.castShadow = !!o.shadow; im.receiveShadow = false; if (o.shadow) OMB.push(im);
    m4.makeRotationY(-Math.PI / 2); im.setMatrixAt(0, m4);  // repère du maillage (x avant, z droite) → personnage (avant +z)
    const pt = o.motif != null ? o.motif : 0, mot = [Math.floor(rnd() * 16), Math.floor(rnd() * 8)];
    let hc = o.hair != null ? o.hair : CHEV[1];
    let peau = o.skin != null ? o.skin : G.tetes && G.tetes[v] ? peauTete(v, rnd()) : PEAUX[ip];
    const sty = LY.Mode ? LY.Mode.tirage(rnd, !!o.female) : null;
    /* bain : 1 slip, 2 une-pièce, 3 bikini, 4 short de bain → corps de baigneur dès qu'il est chargé (code 5 : tissu partout ; 6 : slip ou bikini) */
    function couleurs(top, pants, shoes) { // shoes : { type, col, acc } (facultatif)
      if (shoes && shoes.bain) { const t = shoes.bain; shoes = Object.assign({}, shoes, { bain: corpsBain ? (t === 2 || t === 4 ? 5 : 6) : t === 4 ? 1 : t });
        if (G.tetes && G.tetes[v]) peau = peauTete(v, 0.5);  // corps à la teinte exacte du visage
        if (!corpsBain) loadBaigneur(v).then((L) => { if (!L || mort || corpsBain) return; corpsBain = true; const vieux = GEO; GEO = niveaux(L); im.geometry = GEO[1]; vieux.forEach((g) => g && g.dispose()); couleurs(top, pants, Object.assign({}, shoes, { bain: t })); lodVivant(); }); }
      if (sty) { if (shoes) Object.assign(sty, shoes); if (!o.female && sty.type === 4) sty.type = 0;
        const s4 = LY.Mode.pack(sty, poitrine(v), [0, 0, 0, 0]); at.aC2.setW(0, s4[0]); at.aC3.setW(0, s4[1]); at.aC4.setW(0, s4[2]); at.aAnim.setW(0, s4[3]);
        m4.makeRotationY(-Math.PI / 2); m4.setPosition(0, sty.type === 4 ? LY.Mode.LEVE : 0, 0); im.setMatrixAt(0, m4); im.instanceMatrix.needsUpdate = true; }
      cc.set(top); at.aC1.setXYZ(0, cc.r + 2 * pt, cc.g + 2 * mot[0], cc.b + 2 * mot[1]);
      cc.set(pants); at.aC2.setXYZ(0, cc.r, cc.g, cc.b); cc.set(peau); at.aC3.setXYZ(0, cc.r, cc.g, cc.b); cc.set(hc); at.aC4.setXYZ(0, cc.r, cc.g, cc.b);
      for (const k in at) at[k].needsUpdate = true;
    }
    couleurs(o.top != null ? o.top : 0x6a5a4a, o.pants != null ? o.pants : 0x2a2420, o.shoes);
    // repos : longueur de jambe et ancrage des hanches
    const iUL = ix('upperleg_L'), iUR = ix('upperleg_R'), legM = h[iUL + 1].distanceTo(h[iUL]) + h[iUL + 2].distanceTo(h[iUL + 1]);
    const mid0 = h[iUL].clone().add(h[iUR]).multiplyScalar(0.5);
    const Gm = Array.from({ length: NB }, () => new THREE.Matrix4()), Hp = Array.from({ length: NB }, v3), R0 = new THREE.Matrix4(), R1 = new THREE.Matrix4(), dv = v3(), dw = v3();
    const SEG = { spine05: ['spine_01', 'spine_02'], spine03: ['spine_02', 'spine_03'], neck: ['neck_01', 'Head'],
      upperarm: ['upperarm', 'lowerarm'], lowerarm: ['lowerarm', 'hand'], hand: ['hand', 'middle_01'], upperleg: ['thigh', 'calf'], lowerleg: ['calf', 'foot'], foot: ['foot', 'ball'], toes: ['ball', 'ball_leaf'] };
    const seg = OS.map((b) => { const m = /^(.*)_([LR])$/.exec(b); if (!m) return SEG[b] || null; const s = '_' + m[2].toLowerCase(); return SEG[m[1]] ? SEG[m[1]].map((x) => x + s) : null; });
    const iHead = ix('head'), IP = [ix('foot_L'), ix('toes_L'), ix('foot_R'), ix('toes_R')], SV = { im, sol: false, p: [v3(), v3(), v3(), v3()], lev: [0, 0] }; PIED.viv.add(SV);
    /** P : positions des articulations du squelette riggé, déjà dans le repère du maillage (x avant, y haut, z droite). */
    function poser(P) {
      lodVivant();
      const legQ = P.calf_l.distanceTo(P.thigh_l) + P.foot_l.distanceTo(P.calf_l), k = legQ > 1e-4 ? legM / legQ : 1;
      for (let i = 0; i < NB; i++) {
        const b = OS[i], p = PAR[i];
        if (b === 'root') {
          repere(dv.subVectors(P.thigh_r, P.thigh_l), dw.subVectors(P.spine_03, P.pelvis), R1);
          repere(v3().subVectors(h[iUR], h[iUL]), v3().subVectors(t[ix('spine03')], h[0]), R0);
          Gm[0].multiplyMatrices(R1, R0.transpose());
          const qm = P.thigh_l.clone().add(P.thigh_r).multiplyScalar(0.5 * k);
          Hp[0].copy(qm).sub(v3().subVectors(mid0, h[0]).applyMatrix4(Gm[0]));
          continue;
        }
        Hp[i].copy(h[i]).sub(h[p]).applyMatrix4(Gm[p]).add(Hp[p]);
        if (b === 'spine01') {
          repere(dv.subVectors(P.upperarm_r, P.upperarm_l), dw.subVectors(P.Head, P.spine_03), R1);
          repere(v3().subVectors(h[ix('upperarm_R')], h[ix('upperarm_L')]), v3().subVectors(t[ix('neck')], h[i]), R0);
          Gm[i].multiplyMatrices(R1, R0.transpose()); continue;
        }
        if (i === iHead && P.headD) { Gm[i].copy(P.headD); continue; } // tête : rotation propre de l'os Head (hochements, regards)
        if (b.startsWith('clavicle') || !seg[i]) { Gm[i].copy(Gm[p]); continue; }
        dv.subVectors(t[i], h[i]).applyMatrix4(Gm[p]); dw.subVectors(P[seg[i][1]], P[seg[i][0]]);
        swing(dv, dw, R1); Gm[i].multiplyMatrices(R1, Gm[p]);
      }
      if (P.capte) P.capte(Gm, Hp, h, v);  // démarches captées (js/demarche.js)
      SV.sol = !!P.sol; if (SV.sol) IP.forEach((i, j) => { SV.p[j].copy(Hp[i]); if (j & 1) SV.lev[j >> 1] = Math.min(Hp[IP[j - 1]].y - h[IP[j - 1]].y, Hp[i].y - h[i].y); });  // ombres de contact
      for (let i = 0; i < NB; i++) { // matrice de peau 3×4 : [G | H − G·h]
        const e = Gm[i].elements; dv.copy(h[i]).applyMatrix4(Gm[i]); const o12 = i * 12;
        for (let r = 0; r < 3; r++) { data[o12 + r * 4] = e[r]; data[o12 + r * 4 + 1] = e[4 + r]; data[o12 + r * 4 + 2] = e[8 + r]; data[o12 + r * 4 + 3] = Hp[i].getComponent(r) - dv.getComponent(r); }
      }
      tex.needsUpdate = true;
      if (LY.camera && im.count) { // regard : caméra ramenée dans le repère de la tête
        im.updateMatrixWorld(); im.getMatrixAt(0, R0); R1.multiplyMatrices(im.matrixWorld, R0).invert(); LY.camera.getWorldPosition(dw).applyMatrix4(R1);
        dv.set(0.08, 0.07, 0).applyMatrix4(R0.extractRotation(Gm[iHead])).add(Hp[iHead]); dw.sub(dv).applyMatrix4(R0.transpose());
        visage(EV, vseed, performance.now() / 1000, dw.x, dw.y, dw.z, at.aFace, 0); at.aFace.needsUpdate = true; }
    }
    const EV = {}, vseed = (o.seed * 4294967296 + 12345) >>> 0;
    G.stats.draws++;
    /** ancre(os, out) : matrice de peau courante de l'os (repère du maillage, repos → posé) ; repos(os) : tête de l'os au repos. */
    function ancre(nom, out) { const i = ix(nom); out.copy(Gm[i]); dv.copy(h[i]).applyMatrix4(Gm[i]); return out.setPosition(dv.subVectors(Hp[i], dv)); }
    return { mesh: im, variant: v, os: h, poser, couleurs, ancre, repos: (nom) => h[ix(nom)], setTop(x, p) { couleurs(x, p); },
      get corpsBain() { return corpsBain; }, get peau() { return peau; },
      dispose() { mort = true; PIED.viv.delete(SV); im.material.dispose(); im.customDepthMaterial.dispose(); tex.dispose(); geo.dispose(); } };
  };
  function fouleSimple(max, o) {
    o = o || {}; const grp = new THREE.Group(), C = [], B = [], cn = [], bn = [];
    for (const n of CORPS) { const d = G.dynamic(n, max, { shadow: !!o.shadow }); C.push(d); cn.push(0); if (d) grp.add(d.group); }
    for (const n of BRAS) { const d = G.dynamic(n, max * 2, { shadow: false }); B.push(d); bn.push(0); if (d) grp.add(d.group); }
    const J = G.dynamic('passant_jambe', max * 2, { shadow: false });
    if (!C[0] || !B[0] || !J) return null;
    grp.add(J.group); let nj = 0;
    return {
      group: grp,
      begin() { cn.fill(0); bn.fill(0); nj = 0; },
      add(v, x, y, z, rot, k, shirt, pants, sw, aL, aR) {
        // gabarit propre à chaque personne, stable d'une image à l'autre : taille, corpulence, longueur de jambes, carrure
        let sd = ((v | 0) * 2654435761 ^ Math.round(k * 977) * 40503 ^ (shirt | 0) * 31 ^ (pants | 0) * 7) >>> 0;
        const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
        const H = 1 + (rnd() + rnd() + rnd() - 1.5) * 0.12,                       // ± 16 % de taille, distribution en cloche
          W = 1 + (rnd() + rnd() - 1) * 0.12 + (rnd() < 0.22 ? 0.15 + rnd() * 0.25 : 0) - (rnd() < 0.18 ? 0.1 : 0), // mince … corpulent
          Dp = W * (0.94 + rnd() * 0.14), LL = 0.94 + rnd() * 0.12, SH = W * (0.93 + rnd() * 0.12),
          TL = 1 + (W - 1) * 0.85, TA = 1 + (W - 1) * 0.7, hip = 0.93 * k * H * LL, dy = 0.93 * k * H * (LL - 1);
        sw *= (1.12 - 0.12 * W) * (0.9 + 0.1 * H * LL);                          // corrélations : plus corpulent → pas plus courts, grandes jambes → foulée plus ample
        v = ((v | 0) % CORPS.length + CORPS.length) % CORPS.length; const c = C[v] ? v : 0, b = B[BRAS_DE[c]] ? BRAS_DE[c] : 0;
        let bl = 0, sl = 0;
        if (Math.abs(sw) < 0.03) {                     // à l'arrêt : pose propre à chacun + respiration, balancement, regard
          const h = ((v * 7 + Math.floor(x * 2) * 13 + Math.floor(z * 2) * 29) % 97 + 97) % 97, t = performance.now() / 1000 + h * 0.37, P = h % 5;
          bl = Math.sin(t * 1.7) * 0.012 + Math.sin(t * 0.43) * 0.02;                         // souffle + balancement d'appui
          rot += Math.sin(t * 0.31 + h) * 0.22 * (P === 3 ? 1.6 : 1);                          // regarde autour de lui
          sl = (h % 3 - 1) * 0.07;                                                              // un pied en avant
          const a = Math.sin(t * 0.9) * 0.03;
          if (P === 1) { aL -= 0.38; aR -= 0.38; }                                              // mains dans le dos
          else if (P === 2) { aR += 0.55 + Math.sin(t * 2.3) * 0.12; }                          // téléphone / geste
          else if (P === 4) { aL += 0.12 + a; aR -= 0.1 - a; }                                  // bras détendus, poids déporté
          aL += a; aR -= a;
        }
        const lx = Math.sin(rot), lz = Math.cos(rot);
        const lo = 0.1 * k * TL, so = 0.25 * k * SH, sh = y + dy + 1.42 * k * H;
        C[c].set(cn[c]++, x, y + dy, z, rot, k * Dp, shirt, bl, k * H, k * W);
        J.set(nj++, x + lx * lo, y + hip, z + lz * lo, rot, k * TL, pants, sw + sl, k * H * LL, k * TL);
        J.set(nj++, x - lx * lo, y + hip, z - lz * lo, rot, k * TL, pants, -sw - sl * 0.4, k * H * LL, k * TL);
        B[b].set(bn[b]++, x + lx * so, sh, z + lz * so, rot, k * TA, shirt, aL, k * H, k * TA);
        B[b].set(bn[b]++, x - lx * so, sh, z - lz * so, rot, k * TA, shirt, aR, k * H, k * TA);
      },
      end() {
        C.forEach((d, i) => { if (d) { d.count(cn[i]); d.flush(); } }); B.forEach((d, i) => { if (d) { d.count(bn[i]); d.flush(); } });
        J.count(nj); J.flush();
      }
    };
  }
})();
