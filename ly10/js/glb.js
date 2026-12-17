/* LY10 — chargeur GLB (modèles légers de la ville) : instancing des répétitions, repli sur la géométrie simple si le chargement échoue.
   Groupes de maillage par suffixe de nom : « _tint » (teinte par instance), « _glow » (émissif, sans éclairage), sinon éclairé normal.
   Fichiers dans models/city/ (précachés : jeu hors ligne). Générés par tools/make_glb.py (Blender). */
(function () {
  'use strict';
  const LY = window.LY = window.LY || {};
  /* Voitures (tools/make_voitures.py) : 6 modèles de marques inventées, chacun en 3 niveaux de détail (L0 ~15k, L1 ~5k, L2 ~0,8k triangles). */
  const CARS = ['citadine', 'berline', 'suv', 'sportive', 'utilitaire', 'taxi'], CAR_LV = ['', '_l1', '_l2'];
  const CAR_NAMES = []; for (const c of CARS) for (const l of CAR_LV) CAR_NAMES.push('voiture_' + c + l);
  const NAMES = CAR_NAMES.concat(['pieton', 'lampadaire', 'banc', 'arbre', 'palmier', 'poubelle', 'panneau', 'feux', 'passant_corps', 'passant_jambe', 'passant_bras', 'globe', 'etal', 'arbre_b', 'arbre_c', 'passant_corps_b','passant_corps_c','passant_corps_d','passant_corps_e','passant_corps_f','passant_corps_g','passant_corps_h','passant_bras_c','passant_bras_f']);
  const G = LY.Glb = { ready: false, failed: false, models: {}, loaded: 0, wanted: NAMES.length, dir: 'models/city/', stats: { instances: 0, draws: 0 } };
  const mats = {};
  function mat(kind, shiny) {
    const k = kind + (shiny ? 's' : '');
    if (mats[k]) return mats[k];
    const m = kind === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true })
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
  G.CARS = CARS;
  /* Modèle de voiture : type (index ou nom) et niveau de détail 0/1/2 ; en « bas », L0 n'est jamais utilisé. */
  G.car = function (t, lv) { const c = typeof t === 'number' ? CARS[t % CARS.length] : t; return 'voiture_' + c + CAR_LV[Math.max(lv | 0, LY.gfx && LY.gfx.lod < 1 ? 1 : 0)]; };
  /* Vent : balancement des feuillages par sommet (hauteur locale au carré), phase par instance. G.wind.uWind piloté par le jeu. */
  G.wind = { uTime: { value: 0 }, uWind: { value: 0.4 } };
  G.hLum = { uNuit: { value: 0 }, uDore: { value: 0 } };   // passants : liseré néon la nuit, contre-jour doré au soleil rasant (piloté par le jeu)
  function windMat(kind) {
    const k = 'w' + kind; if (mats[k]) return mats[k];
    const m = kind === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 0, specular: 0 });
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
    };
    m.customProgramCacheKey = () => 'lywind' + kind;
    if (kind === 'base' && LY.Mat) LY.Mat.apply(m, 'objet');
    return mats[k] = m;
  }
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
  function loadOne(name) {
    return new Promise((res, rej) => new THREE.GLTFLoader().load(G.dir + name + '.glb', (gl) => {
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
  G.humainsLod = [];
  function prepHum(geo, i, nom) {
    const A = geo && geo.attributes;
    if (!geo || !A.uv || !A.uv2 || !A.texcoord_2 || !A.texcoord_3) throw new Error('humain_' + i + ' ' + nom + ' incomplet');
    const n = A.position.count, rg = new Float32Array(n * 3), J = new Float32Array(n * 4), W = new Float32Array(n * 4), u = A.uv, u2 = A.uv2, u3 = A.texcoord_2, u4 = A.texcoord_3;
    for (let k = 0; k < n; k++) {  // les 1 − v écrits côté Blender sont déjà défaits par l'exporteur glTF
      const p = Math.round(u2.getX(k)), q = Math.round(u2.getY(k)), w0 = u3.getX(k), w1 = u3.getY(k), w2 = u.getY(k);
      rg[k * 3] = u.getX(k); rg[k * 3 + 1] = u4.getX(k); rg[k * 3 + 2] = u4.getY(k);
      J.set([p >> 5, p & 31, q >> 5, q & 31], k * 4); W.set([w0, w1, w2, Math.max(0, 1 - w0 - w1 - w2)], k * 4);
    }
    geo.setAttribute('aReg', new THREE.BufferAttribute(rg, 3)); geo.setAttribute('aJ', new THREE.BufferAttribute(J, 4)); geo.setAttribute('aSW', new THREE.BufferAttribute(W, 4));
    for (const k of ['uv', 'uv2', 'texcoord_2', 'texcoord_3']) geo.deleteAttribute(k);
    ourlet(geo, rg); lisseNormales(geo);
    if (LY.Mode) LY.Mode.chaussures(geo, null, i);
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
  function loadHum(i) {
    const hd = LY.gfx && LY.gfx.lod >= 1;  // L0 (lisse) dès « moyen », réservé aux tout proches
    return Promise.all([glbMeshes(G.dir + 'humain_' + i + '.glb'), hd ? glbMeshes(G.dir + 'humain_' + i + '_hd.glb').catch((e) => { console.warn('LY10 : humain_' + i + '_hd indisponible', e && e.message); return {}; }) : Promise.resolve({})]).then(([m, h]) => {
      const L1 = prepHum(m.L1, i, 'L1'), L2 = m.L2 ? prepHum(m.L2, i, 'L2') : L1, L0 = h.L0 ? prepHum(h.L0, i, 'L0') : null;
      G.humainsLod[i] = [L0, L1, L2]; G.humains[i] = L1;
    });
  }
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
        for (let i = 0; i < c.n; i++) { const o = at(v.row + c.row + i, 0); s += Math.asin(Math.max(-1, Math.min(1, f[o + 4 * W * 0 + 4] / Math.hypot(f[o], f[o + 4], f[o + 8])))); }
        const d = Math.max(0, Math.min(0.9, (TETE[nm] != null ? TETE[nm] : -4) * Math.PI / 180 - s / c.n)); if (d < 0.01) return;
        const co = Math.cos(d), si = Math.sin(d);
        for (let i = 0; i < c.n; i++) { const o = at(v.row + c.row + i, 0);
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
  G.humains = [];
  G.promise = (!THREE.GLTFLoader ? Promise.reject(new Error('GLTFLoader indisponible')) : Promise.all(NAMES.map(loadOne)))
    .then(() => Promise.all([loadAnim(), loadAtlas()].concat(Array.from({ length: HUM }, (_, i) => loadHum(i)))).catch((e) => { G.humains = []; console.warn('LY10 : humains indisponibles, anciens passants.', e && e.message); }))
    .then(() => { G.ready = true; })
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
      const cg = new THREE.Group(); cg.userData.cell = { c: ctr, r: rad, car: !!o.lo }; if (!one) CELLS.push(cg);
      const lv = !one && M.lo ? [cg, new THREE.Group()] : [cg]; if (lv[1]) { lv[1].visible = false; cg.add(lv[1]); cg.userData.cell.lo = lv[1]; }
      for (const L of lv) for (let pi = 0; pi < M.parts.length; pi++) {
        const p = M.parts[pi], src = L === cg ? p.geo : M.lo[pi];
        const wrap = (src) => { if (one) return src; const geo = new THREE.BufferGeometry(); for (const k in src.attributes) geo.setAttribute(k, src.attributes[k]); geo.setIndex(src.index); geo.groups = src.groups;
          geo.boundingSphere = new THREE.Sphere(ctr, rad); geo.boundingBox = new THREE.Box3(); return geo; };
        const geo = wrap(src);
        const im = new THREE.InstancedMesh(geo, o.wind ? windMat(p.kind) : mat(p.kind, o.shiny && p.kind === 'tint'), cl.length);
        cl.forEach((it, i) => {
          qq.setFromAxisAngle(up, it.rot || 0); const k = it.s || 1;
          m4.compose(vv.set(it.x, it.y || 0, it.z), qq, ss.set(k, k, k)); im.setMatrixAt(i, m4);
          if (p.kind === 'tint') im.setColorAt(i, cc.set(it.col === undefined ? 0xffffff : it.col));
        });
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = p.kind !== 'glow' && p.kind !== 'feu' && o.shadow !== false && L === cg; im.receiveShadow = p.kind !== 'glow'; im.frustumCulled = !one;
        if (L === cg && M.mid) { im.userData.lv = [geo, wrap(M.mid[pi])]; MIDS.push(im); if (G.lite) im.geometry = im.userData.lv[1]; }
        L.add(im); if (L === cg && lv[1]) (cg.userData.cell.hi = cg.userData.cell.hi || []).push(im); G.stats.draws++;
      }
      grp.add(cg);
    }
    G.stats.instances += list.length;
    return grp;
  };
  /* Version allégée d'une géométrie par regroupement de sommets sur une grille (pas q) : pour les modèles lointains. */
  function allege(g0, q) {
    const g = g0.index ? g0 : g0, P = g.attributes.position, n = P.count, map = new Int32Array(n), key = new Map(), keep = [];
    for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) / q) + ',' + Math.round(P.getY(i) / q) + ',' + Math.round(P.getZ(i) / q); let r = key.get(k); if (r === undefined) { key.set(k, r = keep.length); keep.push(i); } map[i] = r; }
    const idx = g.index ? g.index.array : null, T = idx ? idx.length : n, out = [];
    for (let t = 0; t < T; t += 3) { const a = map[idx ? idx[t] : t], b = map[idx ? idx[t + 1] : t + 1], c = map[idx ? idx[t + 2] : t + 2]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
    const r = new THREE.BufferGeometry();
    for (const k in g.attributes) { const A = g.attributes[k], d = new A.array.constructor(keep.length * A.itemSize);
      keep.forEach((i, j) => { for (let e = 0; e < A.itemSize; e++) d[j * A.itemSize + e] = A.array[i * A.itemSize + e]; }); r.setAttribute(k, new THREE.BufferAttribute(d, A.itemSize, A.normalized)); }
    r.setIndex(out); r.computeBoundingSphere(); return r;
  }
  G.allege = allege;
  const CELL = 48, CELLS = [], MIDS = [], cw0 = new THREE.Vector3(), cw1 = new THREE.Vector3();
  /* Écarte les cellules au-delà de la distance d'affichage du niveau graphique (appelé à chaque image). */
  G.cull = function (camera) {
    if (LY.gfx && LY.gfx.budget) LY.gfx.budget(LY.frameTris);
    const D = LY.gfx && LY.gfx.dist ? LY.gfx.dist(LY.gfx.drawDist, 600) : Infinity, kL = LY.gfx && LY.gfx.touch ? Math.sqrt(LY.gfx.budgetK) : 1, Lo = globalThis.__lod === 0 ? Infinity : ((LY.gfx && LY.gfx.treeLod) || 60) * kL, Lc = globalThis.__lod === 0 ? Infinity : (LY.gfx && LY.gfx.carLod ? LY.gfx.carLod[1] : 45) * kL;
    camera.getWorldPosition(cw0);
    const lite = LY.gfx && LY.gfx.touch && LY.gfx.lod < 2 ? 1 : 0;  // téléphone bas/moyen : arbres proches allégés (budget ≤ 300 000 triangles)
    if (lite !== G.lite) { G.lite = lite; for (const im of MIDS) im.geometry = im.userData.lv[lite]; }
    for (const g of CELLS) { const c = g.userData.cell; g.updateWorldMatrix(true, false); cw1.copy(c.c).applyMatrix4(g.matrixWorld); const d = cw1.distanceTo(cw0) - c.r; g.visible = d < D;
      if (c.lo) { const near = d < (c.car ? Lc : Lo); c.lo.visible = !near; for (const im of c.hi) im.visible = near; } }
    if (LY.Vehicle && LY.Vehicle.ALL) for (const v of LY.Vehicle.ALL) v.m.root.visible = !!v.driver || D === Infinity || v.pos.distanceTo(cw0) < D + 8;
    if (LY.cellMeshes) for (const m of LY.cellMeshes) { const s = m.geometry.boundingSphere; m.visible = D === Infinity || s.center.distanceTo(cw0) - s.radius < D; if (m.userData.cs0 == null) m.userData.cs0 = m.castShadow; m.castShadow = m.userData.cs0 && !(lite && m.name === 'ville'); }  // téléphone bas/moyen : détails de toits/corniches sans ombre portée (budget)
  };
  /* Arbres variés : essence choisie par cellule de ~40 m (rues homogènes, quartiers différents).
     list : [{x, y, z, rot, s}] avec s relatif au modèle « arbre » ; mix : poids [feuillu, pin parasol, cyprès]. */
  function hgt(name) { const M = G.models[name]; if (!M) return 1; let h = 0; for (const p of M.parts) { p.geo.computeBoundingBox(); h = Math.max(h, p.geo.boundingBox.max.y); } return h || 1; }
  G.placeTrees = function (list, o, mix) {
    mix = mix || [0.55, 0.25, 0.2]; const names = ['arbre', 'arbre_b', 'arbre_c'], fac = [1, 0.95, 1.12], buck = [[], [], []], h0 = hgt('arbre');
    for (const it of list) {
      const cx = Math.floor(it.x / 40), cz = Math.floor(it.z / 40); let h = Math.sin(cx * 127.1 + cz * 311.7) * 43758.5453; h -= Math.floor(h);
      const j = Math.sin(it.x * 12.9898 + it.z * 78.233) * 43758.5453; let k = h < mix[0] ? 0 : h < mix[0] + mix[1] ? 1 : 2;
      if (j - Math.floor(j) < 0.12) k = (k + 1) % 3; // quelques intrus
      if (!G.models[names[k]]) k = 0;
      buck[k].push(Object.assign({}, it, { s: (it.s || 1) * fac[k] * h0 / hgt(names[k]) }));
    }
    const grp = new THREE.Group(); grp.name = 'glb:arbres';
    names.forEach((n, i) => { if (buck[i].length) grp.add(G.place(n, buck[i], o)); });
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
      count(n) { for (const im of ims) im.count = n; },
      flush() { for (const im of ims) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } }
    };
  };
  /* foule : 8 morphologies (peau, coiffure, barbe, carrure, robe) tirées au hasard par passant ; bras à la teinte de peau du corps */
  const CORPS = ['passant_corps', 'passant_corps_b', 'passant_corps_c', 'passant_corps_d', 'passant_corps_e', 'passant_corps_f', 'passant_corps_g', 'passant_corps_h'],
    BRAS = ['passant_bras', 'passant_bras_c', 'passant_bras_f'], BRAS_DE = [0, 2, 2, 1, 0, 2, 0, 0];
  G.VARIANTES = HUM;
  /* seuils L0/L1 des personnages, resserrés quand le budget de triangles (téléphone) est dépassé */
  // téléphone bas/moyen : un seul personnage en détail maximal (L0) par image, les autres en L1 (budget ≤ 300 000 triangles)
  // tactile : un seul L0 par image, réservé au plus proche de l'image précédente
  G.l0 = function (d) { const g = LY.gfx; if (!g || !g.touch || g.lod >= 2 || globalThis.__lod != null) return 0; const f = LY.frameNo | 0;
    if (f !== G._l0f) { G._l0f = f; G._l0p = G._l0m == null ? 1e9 : G._l0m; G._l0m = 1e9; G._l0n = 0; }
    if (d < G._l0m) G._l0m = d; return G._l0n < 1 && d <= G._l0p + 0.05 ? (G._l0n++, 0) : 1; };
  G.hl = function () { const g = LY.gfx || {}, h = g.hLod || [7, 22], k = g.budgetK || 1; return k >= 1 ? h : [h[0] * Math.max(0.6, k), h[1] * Math.max(0.35, k)]; };
  G.foule = function (max, o) { return (G.humains.length === HUM && G.anim && !G.ancienneFoule) ? fouleHumaine(max, o || {}) : fouleSimple(max, o); };
  /* Peau par texture : chaque instance lit deux images de la capture (aAnim = ligne A, ligne B, mélange) et mélange 4 os par sommet. */
  const HUM_VS = `
    uniform sampler2D uAnim; uniform vec2 uAnimSz;
    attribute vec3 aReg; attribute vec4 aJ; attribute vec4 aSW; attribute vec4 aAnim;
    attribute vec3 aC1; attribute vec4 aC2; attribute vec4 aC3; attribute vec4 aC4;
    #define aSh vec4(aC2.w, aC3.w, aC4.w, aAnim.w)  // style rangé dans les w (limite de 16 attributs)
    varying vec3 vSc; varying vec4 vA; varying vec2 vB; varying vec2 vAt;
    varying vec3 vHP; varying vec3 vHN; varying float vHR; varying vec3 vPat; varying float vNeo; uniform float uNuit, uDore;
    mat4 hBone(float b, float row) {
      float bl = floor(row / uAnimSz.y); row -= bl * uAnimSz.y;            // au-delà de la hauteur maxi : blocs de 66 texels côte à côte
      float y = (row + 0.5) / uAnimSz.y, x = (bl * 66.0 + b * 3.0 + 0.5) / uAnimSz.x, dx = 1.0 / uAnimSz.x;
      vec4 r0 = texture2D(uAnim, vec2(x, y)), r1 = texture2D(uAnim, vec2(x + dx, y)), r2 = texture2D(uAnim, vec2(x + 2.0 * dx, y));
      return mat4(r0.x, r1.x, r2.x, 0.0, r0.y, r1.y, r2.y, 0.0, r0.z, r1.z, r2.z, 0.0, r0.w, r1.w, r2.w, 1.0);
    }
    mat4 hBoneT(float b) { return hBone(b, aAnim.x) * (1.0 - aAnim.z) + hBone(b, aAnim.y) * aAnim.z; }
    mat4 hSkin() { return hBoneT(aJ.x) * aSW.x + hBoneT(aJ.y) * aSW.y + hBoneT(aJ.z) * aSW.z + hBoneT(aJ.w) * aSW.w; }
    vec3 hHex(float f) { float r = floor(f / 65536.0), g = floor((f - r * 65536.0) / 256.0); return vec3(r, g, f - r * 65536.0 - g * 256.0) / 255.0; }
    float hTy() { return mod(aSh.x, 8.0); }
    bool hOff() { float r = floor(aReg.x + 0.5); return r > 9.5 && abs(floor((r - 10.0) / 4.0) - hTy()) > 0.5; }  // chaussure d'un autre modèle : repliée
    vec3 hPied() { float ty = hTy(), so = floor(aSh.x / 512.0); return (ty > 2.5 && ty < 4.5) ? aC3.xyz : vec3(so > 0.5 ? 0.06 : 0.9); }  // mocassin/escarpin : peau ; sinon chaussette
    vec3 hTint() { float r = floor(aReg.x + 0.5); return r < 0.5 ? vec3(1.0) : r < 1.5 ? aC1 - 2.0 * floor(aC1 * 0.5) : r < 2.5 ? aC2.xyz : r < 3.5 ? aC3.xyz : r < 4.5 ? aC4.xyz : (r > 6.5 && r < 7.5) ? hPied() : (r > 7.5 && r < 8.5) ? vec3(0.93, 0.89, 0.8) : vec3(1.0); }
  `;
  /* Tissus : motif propre à chaque passant (type, teinte 2, échelle codés dans la partie entière de aC1), calé sur le maillage au repos → il suit le corps.
     Haut : uni, rayures, imprimé à fleurs, carreaux, rayures fines ; bas : toile/jean (sergé diagonal). Grain fin partout. */
  const HUM_FS = `
    uniform sampler2D uLogo, uAtA, uAtB; varying vec3 vSc; varying vec4 vA; varying vec2 vB; varying vec2 vAt; float gHL = 0.5;
    varying vec3 vHP; varying vec3 vHN; varying float vHR; varying vec3 vPat; varying float vNeo; uniform float uNuit, uDore; float gA = 1.0;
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
    vec3 hTissu(vec3 c) {
      float r = floor(vHR + 0.5);
      if (r > 9.5) return hShoe(c);
      if (r > 3.5 && r < 4.5) {                                                          // cheveux, sourcils, cils : cartes de l'atlas B (un élément par canal)
        float ch = floor(vAt.x * 0.5); vec4 t = texture2D(uAtB, vec2(vAt.x - 2.0 * ch, vAt.y)); float e = ch < 0.5 ? t.r : ch < 1.5 ? t.g : t.b;
        #ifdef HUM_A2C
        if (e < 0.06) discard; gA = smoothstep(0.08, 0.62, e);   // bords fondus (couverture MSAA) : lisière, sourcils et cils sans escaliers
        #else
        if (e < 0.25) discard;
        #endif
        gHL = clamp((e - 0.5) * 2.0, 0.0, 1.0); gHL = smoothstep(0.35, 1.0, gHL); float hm = hMeche(); return c * (0.18 + 1.45 * gHL) * (0.62 + 0.7 * hm) * (0.8 + 0.25 * smoothstep(0.0, 0.05, vHN.y)); }  // creux sombres entre mèches, dessus plus clair (volume)
      if (r > 4.5 && r < 5.5) { vec3 t = texture2D(uAtA, vAt).rgb; float l = hLu(t);       // yeux : sclère blanc cassé, iris brun-noisette, aucune teinte rouge
        float rs = smoothstep(0.0, 0.08, t.r - t.g * 1.04);
        t = mix(t, vec3(0.86, 0.84, 0.8) * (0.8 + 0.25 * l), max(smoothstep(0.24, 0.42, l), rs * smoothstep(0.16, 0.3, l)));
        t = mix(t, vec3(0.3, 0.19, 0.1) * (0.6 + 2.0 * l), rs * (1.0 - smoothstep(0.16, 0.3, l)));
        t.r = min(t.r, t.g * 1.06 + 0.02);
        return t * (1.05 + 0.2 * smoothstep(0.45, 0.8, l)); }
      if (r > 2.5 && r < 3.5) {                                                          // peau : atlas MakeHuman (pores, rides, lèvres) × teinte
        vec3 t = texture2D(uAtA, vAt).rgb; t = mix(t, vec3(0.5), smoothstep(0.62, 0.8, hLu(t))) * 2.0; vec2 q = vec2(atan(vHP.z, vHP.x), vHP.y);  // fond blanc de l'atlas (couture manche) ramené au ton moyen : plus de carrés clairs
        float tl = hLu(t); t *= clamp(tl, 0.8, 1.1) / max(tl, 0.01);                     // relief de peau borné : plus de plaques claires sur les bras
        return c * mix(vec3(hLu(t)), t, 0.5) * mix(vec3(1.0), vec3(1.03, 0.98, 0.98), 0.6 * hN(q * 9.0)) * (0.97 + 0.06 * hN(q * 2.5)); }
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
    vHP = position; vHN = normal; vHR = aReg.x; vAt = aReg.yz; vNeo = fract(aAnim.x * 0.1379 + aC2.x * 3.17 + aC2.z * 1.9); vec3 hPk = floor(aC1 * 0.5); vPat = vec3(hPk.x, hPk.y / 16.0, 0.8 + hPk.z / 14.0);
    mat4 hK = hSkin(); if (hOff()) { hK = mat4(1e-5); hK[3][3] = 1.0; } objectNormal = normalize(mat3(hK) * objectNormal);`;
  const HUM_P = `#include <begin_vertex>
    if (abs(aReg.x - 3.0) < 0.5 && position.y > 0.55 && position.y < floor(aSh.w / 64.0) / 100.0 + 0.1) transformed -= normal * 0.0025;  // peau des bras rentrée sous les manches : ourlet net
    transformed = (hK * vec4(transformed, 1.0)).xyz;`;
  const HUM_PD = `#include <begin_vertex>
    transformed = (hOff() || abs(aReg.x - 4.0) < 0.5) ? vec3(0.0) : (hSkin() * vec4(transformed, 1.0)).xyz;  // cartes de cheveux : pas d'ombre en aplat`;
  function humMat(depth, tex) {
    const m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 6, specular: 0x1a1612, side: THREE.DoubleSide });
    if (!depth) m.extensions = { derivatives: true };   // relief des plis (dFdx/dFdy)
    const T = tex || G.anim.tex;
    const U = { uNuit: G.hLum.uNuit, uDore: G.hLum.uDore, uAnim: { value: T }, uAnimSz: { value: new THREE.Vector2(T.image.width, T.image.height) }, uLogo: { value: LY.Mode ? LY.Mode.logoTex() : null }, uAtA: { value: G.atlas && G.atlas.a }, uAtB: { value: G.atlas && G.atlas.b } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      let v = HUM_VS + sh.vertexShader;
      v = depth ? v.replace('#include <begin_vertex>', HUM_PD) : v.replace('#include <beginnormal_vertex>', HUM_N).replace('#include <begin_vertex>', HUM_P).replace('#include <color_vertex>', '#include <color_vertex>\n  vSc = color; vA = vec4(hHex(aSh.z), floor(aSh.w / 64.0) / 100.0); vB = vec2(mod(floor(aSh.x / 8.0), 64.0), mod(aSh.w, 64.0));\n  if (aReg.x > 9.5) vColor.xyz = hHex(aSh.y); else vColor.xyz *= hTint();');
      sh.vertexShader = v;
      if (!depth) sh.fragmentShader = HUM_FS + sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  { float hR0 = floor(vHR + 0.5); if (hR0 > 0.5 && hR0 < 2.5 || hR0 > 7.5 && hR0 < 8.5) normal = hBosse(normal, -vViewPosition, hPli() * 0.006); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = hTissu(diffuseColor.rgb); diffuseColor.a = gA;')
        .replace('#include <lights_phong_fragment>', '#include <lights_phong_fragment>\n  float hRg = floor(vHR + 0.5);\n  if (hRg > 2.5 && hRg < 3.5) { material.specularColor = vec3(0.16, 0.14, 0.12); material.specularShininess = 34.0; }\n  else if (hRg > 3.5 && hRg < 4.5) { material.specularColor = (diffuseColor.rgb * 0.7 + 0.03) * (0.25 + 0.45 * gHL); material.specularShininess = 26.0; }\n  else if (hRg > 4.5 && hRg < 5.5) { material.specularColor = vec3(0.9); material.specularShininess = 120.0; }\n  else if (hRg > 5.5 && hRg < 6.5) { material.specularColor = vec3(0.02); }\n  else if (hRg > 9.5) { float hT = floor((hRg - 10.0) / 4.0), hP = hRg - 10.0 - hT * 4.0;\n    if (hP > 0.5 && hP < 1.5) { material.specularColor = vec3(0.1); material.specularShininess = 20.0; }\n    else if (hT > 3.5 && hT < 4.5) { material.specularColor = vec3(0.9); material.specularShininess = 140.0; }\n    else if (hT > 4.5 || (hT > 1.5 && hT < 2.5)) { material.specularColor = vec3(0.03); material.specularShininess = 8.0; }\n    else { material.specularColor = vec3(0.25); material.specularShininess = 40.0; } }')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  if (hRg > 2.5 && hRg < 3.5) { float hV = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);\n    reflectedLight.directDiffuse += reflectedLight.directDiffuse * vec3(0.14, 0.05, 0.02) + diffuseColor.rgb * vec3(0.8, 0.45, 0.3) * pow(hV, 3.0) * 0.26;\n    reflectedLight.indirectDiffuse *= vec3(1.02, 0.99, 0.98); }\n  { float hF = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 2.5), hSk = (hRg > 2.5 && hRg < 3.5) ? 1.0 : 0.45;\n    vec3 hNeo = mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.7, 0.42), vNeo);\n    vec3 hL = hNeo * uNuit * 0.3 + vec3(1.0, 0.62, 0.3) * uDore * 0.75;\n    reflectedLight.directDiffuse += diffuseColor.rgb * hL * hF * hSk; reflectedLight.directSpecular += hL * hF * hF * 0.12 * hSk; }');
    };
    const a2c = !depth && !!(LY.gfx && LY.gfx.msaa); if (a2c) { m.alphaToCoverage = true; m.defines = { HUM_A2C: '' }; }
    m.customProgramCacheKey = () => 'lyhum10' + (depth ? 'd' : a2c ? 'a' : 'c');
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
  function fouleHumaine(max, o) {
    const grp = new THREE.Group(); grp.name = 'glb:humains';
    const M = G.anim.meta, NW = M.walk, NI = M.idle;
    const matC = humMat(false), matD = o.shadow ? humMat(true) : null;
    // niveaux de détail : L0 (proche, si chargé), L1 (moyen), L2 (loin) — un InstancedMesh par variante et par niveau
    const mk = (geo0) => {
      const geo = geo0.clone(), at = {};
      for (const [k, d] of [['aC1', 3], ['aC2', 4], ['aC3', 4], ['aC4', 4], ['aAnim', 4]]) {
        const a = at[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * d), d); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); }
      const im = new THREE.InstancedMesh(geo, matC, max); im.count = 0; im.frustumCulled = false;
      im.castShadow = !!o.shadow; im.receiveShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (matD) im.customDepthMaterial = matD;
      grp.add(im); G.stats.draws++;
      return { im, at, n: 0 };
    };
    const V = G.humains.map((g1, i) => (G.humainsLod[i] || [null, g1, null]).map((g) => g ? mk(g) : null));
    const VL = [].concat(...V).filter(Boolean), wp = new THREE.Vector3(), cw = new THREE.Vector3(), cf = new THREE.Vector3();
    const c1 = new THREE.Color(), ETAT = new Map();
    function niveau(c, x, y, z) { // distance à la caméra → niveau de détail disponible le plus proche
      const L = V[c]; if (!LY.camera) return L[1];
      wp.set(x, y, z).applyMatrix4(grp.matrixWorld); const d = wp.distanceTo(LY.camera.getWorldPosition(cw));
      if (d > 6 && globalThis.__lod == null && wp.sub(cw).dot(LY.camera.getWorldDirection(cf)) < 0.2 * d) return null; // derrière la caméra : non dessiné
      if (globalThis.__lod == null && LY.gfx && LY.gfx.distP && d > LY.gfx.distP(LY.gfx.vivDist, 150)) return null; // au-delà de la distance des personnages
      const hl = G.hl(), want = globalThis.__lod != null ? globalThis.__lod : d < hl[0] ? G.l0(d) : d < hl[1] ? 1 : 2; return L[want] || L[1];
    }
    function col(a, j, hex) { c1.set(hex); a.setXYZ(j, c1.r, c1.g, c1.b); }
    return {
      group: grp,
      begin() { for (const v of VL) v.n = 0; if (ETAT.size > 4 * max) { const t = performance.now() / 1000 - 2; for (const [k, e] of ETAT) if (e.t < t) ETAT.delete(k); } },
      // ph : phase de marche de l'appelant (4,3 rad par mètre parcouru) ; ph absent/null = à l'arrêt (sw, aL, aR ne servent plus)
      add(v, x, y, z, rot, k, shirt, pants, sw, aL, aR, ph) {
        let sd = ((v | 0) * 2654435761 ^ Math.round(k * 977) * 40503 ^ (shirt | 0) * 31 ^ (pants | 0) * 7) >>> 0; const id0 = sd;
        const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
        const H = 1 + (rnd() + rnd() + rnd() - 1.5) * 0.05, W = 1 + (rnd() + rnd() - 1) * 0.08;  // petite variation propre à chacun autour de la morphologie
        const c = ((v | 0) % HUM + HUM) % HUM, D = niveau(c, x, y, z), mv = M.variants[c];
        if (!D) return;
        const peau = PEAUX[Math.max(0, Math.min(PEAUX.length - 1, Math.round(PEAU_C[c] + (rnd() - 0.5) * 3.2)))];  // teinte cohérente avec la morphologie de la variante
        let hc = CHEV[Math.floor(rnd() * (rnd() < 0.8 ? 3 : CHEV.length))]; if (rnd() < AGE[c]) hc = AGE[c] > 0.5 ? (rnd() < 0.5 ? 0xb9b4ae : 0x8c8781) : 0x5c5650;
        const s = 0.97 + (k - 1) * 0.5, j = D.n++, A = D.at, t0 = rnd();
        const pr = rnd(), pt = pr < 0.4 ? 0 : pr < 0.55 ? 1 : pr < 0.72 ? 2 : pr < 0.86 ? 3 : 4;
        const now = performance.now() / 1000, mar = ph !== undefined && ph !== null;
        let sr = (id0 ^ 0x9e3779b9) >>> 0; const r2 = () => { sr = (sr * 1664525 + 1013904223) >>> 0; return sr / 4294967296; };
        const sty = LY.Mode ? LY.Mode.tirage(r2, SEXE.f.includes(c)) : null;
        // état propre à chaque passant : vitesse mesurée, style de marche, fondus (~0,35 s) entre attente, marche, course et demi-tour
        let st = ETAT.get(id0);
        if (!st) { st = { w: mar ? 1 : 0, wf: 0, t: now, ph: ph || 0, v: -1, rot, cl: null, x: 1, prev: null, dt: null }; ETAT.set(id0, st); }
        const dt = Math.min(0.1, now - st.t);
        if (mar && dt > 1e-3) { const vi = Math.abs(ph - st.ph) / 4.3 / dt; st.v = st.v < 0 ? vi : st.v + (Math.min(vi, 8) - st.v) * Math.min(1, dt * 3); }
        st.w = Math.max(0, Math.min(1, st.w + (mar ? 1 : -1) * dt / 0.35)); st.t = now; st.ph = ph || 0;
        const CL = mv.clips, ech = s * H, vn = (q) => q.stride * ech * q.fps / q.n;
        let pose; // [rangée A, rangée B, mélange]
        if (!CL) { // ancien format (marche + attente seulement)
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
          if (!st.dt) st.rot = rot;
          const fr = (n) => { const q = CL[n]; const f = (((ph / 4.3 / (q.stride * ech) + t0) % 1) + 1) % 1 * q.n; return [q.row + Math.floor(f) % q.n, q.row + (Math.floor(f) + 1) % q.n, f - Math.floor(f)]; };
          const ia = CL.attente, fi = ((now * ia.fps + t0 * ia.n) % ia.n + ia.n) % ia.n, idl = [ia.row + Math.floor(fi) % ia.n, ia.row + (Math.floor(fi) + 1) % ia.n, fi - Math.floor(fi)];
          let wk = mar || st.w > 0 ? fr(st.cl) : idl;
          if (st.x < 1 && st.prev && mar) { const a = fr(st.prev); wk = [a[0], wk[0], st.x * st.x * (3 - 2 * st.x)]; }
          if (st.dt) { const q = CL.demitour, e = (now - st.dt.t) * q.fps;
            if (e >= q.n - 1 + 0.35 * q.fps) { st.rot = st.dt.fin; st.dt = null; }
            else { const i0 = Math.min(q.n - 1, Math.floor(e)), u = Math.min(1, e / (q.n - 1)); let rr = st.dt.fin - (st.dt.r + q.lacet); rr = Math.atan2(Math.sin(rr), Math.cos(rr));
              rot = st.dt.r + rr * u * u * (3 - 2 * u);
              const dtp = e < q.n - 1 ? [q.row + i0, q.row + Math.min(q.n - 1, i0 + 1), e - i0] : null;
              if (dtp) wk = dtp; else { const k2 = (e - (q.n - 1)) / (0.35 * q.fps); rot = st.dt.fin; wk = [q.row + q.n - 1, wk[0], k2 * k2 * (3 - 2 * k2)]; } } }
          if (st.dt || st.w >= 1) pose = wk;
          else if (st.w <= 0) pose = idl;
          else pose = [idl[0], wk[0], st.w * st.w * (3 - 2 * st.w)];
        }
        A.aAnim.setXYZ(j, pose[0], pose[1], pose[2]);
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
    const at = {}; for (const k of ['aC1', 'aC2', 'aC3', 'aC4', 'aAnim']) { const n = k === 'aC1' ? 3 : 4; at[k] = new THREE.InstancedBufferAttribute(new Float32Array(n), n); }
    // niveaux de détail (L0 proche, L1, L2) partageant les mêmes attributs d'instance ; choisis à chaque pose selon la distance caméra
    const GEO = (G.humainsLod[v] || [null, G.humains[v], null]).map((g0) => { if (!g0) return null; const g = new THREE.BufferGeometry();
      for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); for (const k in at) g.setAttribute(k, at[k]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5); return g; });
    const geo = GEO[0] || GEO[1], lw = new THREE.Vector3(), lc = new THREE.Vector3();
    function lodVivant() {
      if (!LY.camera) return; im.getWorldPosition(lw); const d = lw.distanceTo(LY.camera.getWorldPosition(lc)), hl = G.hl();
      const want = globalThis.__lod != null ? globalThis.__lod : d < hl[0] ? G.l0(d) : d < hl[1] ? 1 : 2; const g = GEO[want] || GEO[1] || GEO[0]; if (im.geometry !== g) im.geometry = g;
      im.count = globalThis.__lod != null || d < (LY.gfx && LY.gfx.distP ? LY.gfx.distP(LY.gfx.vivDist, 150) : Infinity) ? 1 : 0;
    }
    const im = new THREE.InstancedMesh(geo, humMat(false, tex), 1); im.frustumCulled = true; im.name = 'humain-vivant';
    im.customDepthMaterial = humMat(true, tex); im.castShadow = !!o.shadow; im.receiveShadow = false;
    m4.makeRotationY(-Math.PI / 2); im.setMatrixAt(0, m4);  // repère du maillage (x avant, z droite) → personnage (avant +z)
    const pt = o.motif != null ? o.motif : 0, mot = [Math.floor(rnd() * 16), Math.floor(rnd() * 8)];
    let hc = o.hair != null ? o.hair : CHEV[1];
    const peau = o.skin != null ? o.skin : PEAUX[ip];
    const sty = LY.Mode ? LY.Mode.tirage(rnd, !!o.female) : null;
    function couleurs(top, pants, shoes) { // shoes : { type, col, acc } (facultatif)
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
    const iHead = ix('head');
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
      for (let i = 0; i < NB; i++) { // matrice de peau 3×4 : [G | H − G·h]
        const e = Gm[i].elements; dv.copy(h[i]).applyMatrix4(Gm[i]); const o12 = i * 12;
        for (let r = 0; r < 3; r++) { data[o12 + r * 4] = e[r]; data[o12 + r * 4 + 1] = e[4 + r]; data[o12 + r * 4 + 2] = e[8 + r]; data[o12 + r * 4 + 3] = Hp[i].getComponent(r) - dv.getComponent(r); }
      }
      tex.needsUpdate = true;
    }
    G.stats.draws++;
    /** ancre(os, out) : matrice de peau courante de l'os (repère du maillage, repos → posé) ; repos(os) : tête de l'os au repos. */
    function ancre(nom, out) { const i = ix(nom); out.copy(Gm[i]); dv.copy(h[i]).applyMatrix4(Gm[i]); return out.setPosition(dv.subVectors(Hp[i], dv)); }
    return { mesh: im, variant: v, poser, couleurs, ancre, repos: (nom) => h[ix(nom)], setTop(x, p) { couleurs(x, p); },
      dispose() { im.material.dispose(); im.customDepthMaterial.dispose(); tex.dispose(); geo.dispose(); } };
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
