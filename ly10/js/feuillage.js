/* LY10 — vrai feuillage : touffes de feuilles découpées (alpha) posées sur les troncs et branches Sculta.
   Atlas dessiné au démarrage (aucun fichier image) : feuilles larges, petites feuilles, aiguilles de pin, rameaux de cyprès, palmes, conifère.
   Essences : platane, tilleul, pin parasol, cyprès, palmier, arbustes des jardinières ; forêts de la région en version très légère.
   Trois niveaux par arbre : proche (ordinateur), moyen (téléphone bas/moyen), lointain. Vent : js/glb.js (windMat « feuille »). */
(function () {
  'use strict';
  const LY = window.LY = window.LY || {}, F = LY.Feuillage = {}, PI = Math.PI;
  const alea = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  /* ---------- Atlas 4 × 2 ---------- */
  const COLS = 4, ROWS = 2, CASE = { large: [0, 0], fine: [1, 0], pin: [2, 0], cypres: [3, 0], palme: [0, 1], conifere: [1, 1], masse: [2, 1], herbe: [3, 1] };
  let tex = null;
  function atlas() {
    if (tex) return tex;
    const S = LY.gfx && LY.gfx.lod < 2 ? 192 : 256, W = S * COLS, H = S * ROWS, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d'); };
    const C = mk(), A = mk(); C.fillStyle = '#8f9a70'; C.fillRect(0, 0, W, H); A.fillStyle = '#000'; A.fillRect(0, 0, W, H);
    let R = alea(7);
    /* une feuille : même tracé dans la couleur et dans le masque ; clair = 0 (à l'ombre) à 1 (au soleil) */
    const feuille = (x, y, a, L, l, clair, chaud) => {
      for (const g of [C, A]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.25, -l, L * 0.7, -l * 0.8, L, 0); g.bezierCurveTo(L * 0.7, l * 0.8, L * 0.25, l, 0, 0);
        if (g === A) g.fillStyle = '#fff'; else { const v = 78 + clair * 170; g.fillStyle = 'rgb(' + [v * (0.92 + chaud * 0.16), v, v * (0.7 - chaud * 0.2)].map(Math.round) + ')'; } g.fill();
        if (g === C && l > 2.2) { g.strokeStyle = 'rgba(235,240,190,.45)'; g.lineWidth = Math.max(0.6, l * 0.13); g.beginPath(); g.moveTo(L * 0.05, 0); g.lineTo(L * 0.92, 0); g.stroke(); g.fillStyle = 'rgba(20,30,10,.16)'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.25, l, L * 0.7, l * 0.8, L, 0); g.fill(); }
        g.restore(); } };
    const trait = (x0, y0, x1, y1, w, col) => { for (const g of [C, A]) { g.strokeStyle = g === A ? '#fff' : col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } };
    const dans = (n, f) => { const [cx, cy] = CASE[n]; for (const g of [C, A]) { g.save(); g.beginPath(); g.rect(cx * S + 2, cy * S + 2, S - 4, S - 4); g.clip(); g.translate(cx * S, cy * S); g.scale(S / 256, S / 256); } f(); for (const g of [C, A]) g.restore(); };
    /* touffe : rameaux partant du centre, feuilles de part et d'autre, des plus sombres (dessous) aux plus claires (dessus) */
    const touffe = (nr, nf, L, l, portee) => { for (let c = 0; c < 3; c++) for (let r = 0; r < nr; r++) {
      const a = (r + R() * 0.8) / nr * 2 * PI + c, p = portee * (0.62 + 0.38 * R()) * (1 - c * 0.17), co = Math.cos(a), si = Math.sin(a), cb = (R() - 0.5) * 0.5; if (!c) trait(128, 128, 128 + co * p * 0.85, 128 + si * p * 0.85, 2.2, '#6d6248');
      for (let i = 1; i <= nf; i++) { const t = i / nf, d = p * t, x = 128 + co * d - si * cb * d * t, y = 128 + si * d + co * cb * d * t, k = 0.75 + R() * 0.45;
        for (const s of [-1, 1]) feuille(x, y, a + s * (0.5 + R() * 0.6) + cb * t, L * k, l * k, Math.min(1, c * 0.3 + R() * 0.42), R());
        if (i === nf) feuille(x, y, a + cb, L * k, l * k, 0.5 + R() * 0.4, R()); } } };
    dans('large', () => touffe(9, 5, 31, 10, 92));
    dans('fine', () => touffe(12, 9, 19, 5, 104));
    dans('masse', () => touffe(17, 11, 12, 4.4, 113));
    dans('pin', () => { for (let c = 0; c < 3; c++) for (let b = 0; b < 26; b++) { const a = R() * 2 * PI, d = Math.sqrt(R()) * 84 * (1 - c * 0.12), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; if (!c) trait(128, 128, x, y, 1.6, '#6a523c');
      for (let i = 0; i < 20; i++) feuille(x, y, i / 20 * 2 * PI + R() * 0.3, 25 + R() * 13, 1.5, Math.min(1, c * 0.28 + R() * 0.4), R() * 0.5); } });
    dans('cypres', () => { for (let c = 0; c < 3; c++) for (let b = 0; b < 30; b++) { const x = 26 + R() * 204, y0 = 250 - R() * 150, h = 55 + R() * 80, lean = (x - 128) * 0.12 + (R() - 0.5) * 16;   // rameaux dressés, en écailles
      for (let i = 0; i < 16; i++) { const t = i / 15, w = (1 - t) * 13 + 3; for (const s of [-1, 1]) feuille(x + lean * t, y0 - h * t, -PI / 2 + s * (0.42 + R() * 0.3), w * 1.25, 2.6, Math.min(1, c * 0.25 + t * 0.25 + R() * 0.3), R() * 0.3); } } });
    dans('conifere', () => { for (let c = 0; c < 2; c++) for (let y = 14; y < 246; y += 9) { const w = Math.pow((y - 8) / 240, 0.85) * 108 * (0.72 + 0.28 * ((y / 9 | 0) % 3) / 2);   // sapin entier : étages de branches retombantes
      for (const s of [-1, 1]) { const n = Math.ceil(w / 6); for (let i = 0; i <= n; i++) { const t = i / n, x = 128 + s * w * t * (0.9 + R() * 0.1), yy = y + t * t * 20 + R() * 5; for (let k = 0; k < 3; k++) feuille(x, yy, (s > 0 ? 0.55 : PI - 0.55) + (R() - 0.5) * 1.5, 13 + R() * 8, 2.4, Math.min(1, c * 0.25 + (1 - t) * 0.1 + R() * 0.45), R() * 0.3); } } } });
    dans('palme', () => { for (let i = 0; i <= 44; i++) { const t = i / 44, x = 6 + t * 236, L = 104 * Math.pow(Math.sin(PI * (0.1 + 0.86 * t)), 0.6);   // rachis de gauche à droite, folioles inclinées vers la pointe
      for (const s of [-1, 1]) feuille(x, 128, s * (1.08 - 0.62 * t + (R() - 0.5) * 0.16), L * (0.8 + R() * 0.24), 2.9, 0.25 + R() * 0.6, R() * 0.5); } trait(2, 128, 246, 128, 3.4, '#b5b277'); });
    dans('herbe', () => { for (let c = 0; c < 2; c++) for (let i = 0; i < 46; i++) feuille(128 + (R() - 0.5) * 150, 252, -PI / 2 + (R() - 0.5) * 1.1, 110 + R() * 125, 4.5, c * 0.3 + R() * 0.5, R()); });
    const c = C.getImageData(0, 0, W, H).data, m = A.getImageData(0, 0, W, H).data, d = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, j = ((H - 1 - y) * W + x) * 4; d[j] = c[i]; d[j + 1] = c[i + 1]; d[j + 2] = c[i + 2]; d[j + 3] = m[i]; }
    tex = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = LY.gfx && LY.gfx.lod < 2 ? 1 : 4; tex.needsUpdate = true;
    F.taille = W; return tex;
  }
  F.atlas = atlas;
  /* Matière : normale « en boule » gardée des deux côtés (pas de carte noire), contre-jour léger, contour conservé au loin. */
  F.patch = function (sh) {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n { vec2 ft = vUv * vec2(' + F.taille.toFixed(1) + ', ' + (F.taille / 2).toFixed(1) + '); vec2 fx = dFdx(ft), fy = dFdy(ft); float lv = max(0.0, 0.5 * log2(max(dot(fx, fx), dot(fy, fy)))); diffuseColor.a = texelColor.a * (1.0 + lv * 0.28); }')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          { float nl = dot(geometry.normal, directionalLights[0].direction); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * (0.24 * (1.0 - clamp(nl, 0.0, 1.0)) + 0.16 * pow(max(dot(-geometry.viewDir, directionalLights[0].direction), 0.0), 3.0)); }
        #endif`);
  };
  F.materiau = function () { return new THREE.MeshPhongMaterial({ vertexColors: true, map: atlas(), alphaTest: 0.42, side: THREE.DoubleSide, shininess: 0, specular: 0 }); };
  let prof = null;
  F.profondeur = function () { return prof || (prof = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas(), alphaTest: 0.4, side: THREE.DoubleSide })); };
  /* ---------- Constructeur de cartes ---------- */
  function Cartes() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  const v = (x, y, z) => new THREE.Vector3(x, y, z), col = new THREE.Color();
  const vert = (h) => { col.set(h).convertSRGBToLinear(); const g = (col.r + col.g + col.b) / 3; col.r = (col.r * 0.78 + g * 0.22) * 1.6; col.g = (col.g * 0.78 + g * 0.22) * 1.5; col.b = (col.b * 0.78 + g * 0.22) * 1.5; };   // vert réaliste, un peu éteint
  Cartes.prototype = {
    /* carte centrée en o, axes a (largeur) et b (hauteur) ; normale par sommet = du cœur q vers le sommet */
    carte(o, a, b, q, nom, teinte, ombre, haut) {
      const [cx, cy] = CASE[nom], k = this.p.length / 3; vert(teinte);
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = o.x + a.x * s + b.x * t, y = o.y + a.y * s + b.y * t, z = o.z + a.z * s + b.z * t; this.p.push(x, y, z);
        const n = v(x - q.x, (y - q.y) * 1.1 + (haut || 0.35), z - q.z).normalize(); this.n.push(n.x, n.y, n.z);
        const e = ombre * (0.94 + 0.06 * t); this.c.push(col.r * e, col.g * e, col.b * e);
        this.u.push((cx + 0.5 + s * 0.49) / COLS, 1 - (cy + 0.5 - t * 0.49) / ROWS); }
      this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    },
    geo() { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
      g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('mtid', f(new Float32Array(this.p.length / 3).fill(1), 1)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
  };
  /* Couronne : lobes [x, y, z, rx, ry, rz] garnis de touffes ; k = { n, t (demi-taille), nom, teintes, couche } */
  function couronne(lobes, k, graine) {
    const R = alea(graine), B = new Cartes(), tot = lobes.reduce((a, l) => a + l[3] * l[4], 0), q = v(0, 0, 0); let y0 = 1e9, y1 = -1e9;
    for (const l of lobes) { q.x += l[0] / lobes.length; q.y += l[1] / lobes.length; q.z += l[2] / lobes.length; y0 = Math.min(y0, l[1] - l[4]); y1 = Math.max(y1, l[1] + l[4]); }
    q.y -= (y1 - y0) * 0.12;
    lobes.forEach((l, li) => { const n = Math.max(1, Math.round(k.n * l[3] * l[4] / tot)), ph = R() * 6.28, tl = k.teintes[li % k.teintes.length];
      for (let i = 0; i < n; i++) {
        const h = n === 1 ? 0.3 : 1 - 1.8 * (i + 0.5) / n, r = Math.sqrt(Math.max(0, 1 - h * h)), a = ph + i * 2.39996 + R() * 0.5, m = (k.creux || 0.62) + (1 - (k.creux || 0.62)) * Math.sqrt(R());
        const d = v(Math.cos(a) * r, h, Math.sin(a) * r), o = v(l[0] + d.x * l[3] * m, l[1] + d.y * l[4] * m, l[2] + d.z * l[5] * m);
        // face tournée vers l'extérieur, bien inclinée au hasard : silhouette déchiquetée
        const f = d.clone().add(v(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(k.fou == null ? 1.7 : k.fou)).normalize(), ax = v(0, 1, 0).cross(f); if (ax.lengthSq() < 1e-3) ax.set(1, 0, 0); ax.normalize(); const by = f.clone().cross(ax), g = k.droit ? (R() - 0.5) * 0.5 : R() * 6.28, t = k.t * (0.78 + R() * 0.44);
        const A = ax.clone().multiplyScalar(Math.cos(g)).addScaledVector(by, Math.sin(g)).multiplyScalar(t), Bv = by.multiplyScalar(Math.cos(g)).addScaledVector(ax, -Math.sin(g)).multiplyScalar(t * (k.plat || 1));
        const clair = 0.5 + 0.5 * Math.max(0, Math.min(1, (o.y - y0) / (y1 - y0))) * (0.55 + 0.45 * m); B.carte(o, A, Bv, q, k.nom, tl, clair * (0.88 + R() * 0.24)); } });
    return B.geo();
  }
  /* Palmes : rubans arqués en V, texture découpée ; nb palmes, seg tronçons, deux côtés (ou un seul ruban plat au loin) */
  function palmes(nb, seg, plat, cx, cy) {
    const R = alea(41), B = new Cartes();
    for (let k = 0; k < nb; k++) {
      const et = (k + 0.5) / nb, a = k * 2.39996 + R() * 0.25, up = 1.6 - 1.85 * Math.pow(et, 1.25), L = 2.7 + R() * 0.5, dx = Math.cos(a), dz = Math.sin(a), w = 0.62 + R() * 0.12, b0 = B.p.length / 3, nl = plat ? 2 : 3;
      vert(et > 0.9 ? 0x6e6250 : [0x4f6636, 0x5b723c, 0x495f34][k % 3]);
      for (let i = 0; i <= seg; i++) { const t = i / seg, r = L * (t - 0.16 * t * t * (1.2 - up * 0.4)) * Math.cos(up * 0.55), y = L * (up * 0.7 * t - (0.5 + 0.34 * et) * t * t), e = 0.66 + 0.34 * t;
        for (let j = 0; j < nl; j++) { const s = plat ? j * 2 - 1 : j - 1, vv = Math.abs(s) * (plat ? 0 : 0.24) * w; B.p.push(cx + dx * r - dz * s * w, cy + y - vv, dz * r + dx * s * w);
          const n = v(dx * 0.35 - dz * s * 0.35, 1, dz * 0.35 + dx * s * 0.35).normalize(); B.n.push(n.x, n.y, n.z); B.c.push(col.r * e, col.g * e, col.b * e); B.u.push((0.01 + t * 0.95) / COLS, 1 - (1.5 + s * 0.42) / ROWS); } }
      for (let i = 0; i < seg; i++) for (let j = 0; j < nl - 1; j++) { const p = b0 + i * nl + j; B.i.push(p, p + 1, p + nl, p + 1, p + nl + 1, p + nl); }
    }
    return B.geo();
  }
  /* Partie d'un modèle sans son ancien feuillage (sommets verts) : tronc, branches, bac, fleurs */
  function sansVert(g) {
    const c = g.attributes.color, ix = g.index ? g.index.array : null, n = ix ? ix.length : c.count, out = [], verte = (i) => c.getY(i) > c.getX(i) * 1.03 && c.getY(i) > c.getZ(i) * 1.25;
    for (let t = 0; t < n; t += 3) { const a = ix ? ix[t] : t, b = ix ? ix[t + 1] : t + 1, d = ix ? ix[t + 2] : t + 2; if (!verte(a) && !verte(b) && !verte(d)) out.push(a, b, d); }
    const r = new THREE.BufferGeometry(), garde = [], map = new Map(); const idx = out.map((i) => { let k = map.get(i); if (k === undefined) { map.set(i, k = garde.length); garde.push(i); } return k; });   // sommets inutiles retirés : boîtes justes
    for (const k in g.attributes) { const A = g.attributes[k], d = new Float32Array(garde.length * A.itemSize); garde.forEach((i, j) => { for (let e = 0; e < A.itemSize; e++) d[j * A.itemSize + e] = A.array[i * A.itemSize + e]; }); r.setAttribute(k, new THREE.BufferAttribute(d, A.itemSize)); }
    r.setIndex(idx); r.computeBoundingSphere(); return r;
  }
  const V1 = [0x5c7031, 0x6b7d38, 0x51662c, 0x748440, 0x637a35], V2 = [0x68793b, 0x758440, 0x5c6d35, 0x70803c], VP = [0x5b7540, 0x677e44, 0x526c3b], VC = [0x4b6439, 0x566f40];
  /* Lobes : le platane reprend les bouts de branches du script Sculta (7 charpentières) + un cœur ; les autres en dérivent */
  const L_PLATANE = [[0, 5.0, 0, 1.25, 0.95, 1.25]], L_TILLEUL = [[0, 4.35, 0, 1.45, 1.2, 1.45], [0.2, 5.45, 0.1, 1.3, 1.0, 1.3], [-0.1, 6.45, 0, 0.85, 0.8, 0.85]], L_PIN = [[0, 5.75, 0, 1.6, 0.5, 1.6]];
  { const R = alea(23); for (let j = 0; j < 6; j++) { const a = j * PI / 3 + R() * 0.5, r = 1.75 + R() * 0.5, y = 4.0 + R() * 1.5; L_PLATANE.push([Math.cos(a) * r, y, Math.sin(a) * r, 0.85 + R() * 0.3, 0.55 + R() * 0.2, 0.85 + R() * 0.3]);
      if (j % 2) L_TILLEUL.push([Math.cos(a) * 1.3, 3.7 + j * 0.35 + R() * 0.5, Math.sin(a) * 1.3, 0.75, 0.65, 0.75]); L_PIN.push([Math.cos(a) * 1.75, 5.35 + R() * 0.5, Math.sin(a) * 1.75, 1.1, 0.36, 1.1]); }
    L_PLATANE.push([0.45, 6.25, -0.3, 0.85, 0.55, 0.85], [-0.7, 5.95, 0.5, 0.7, 0.5, 0.7]); }
  const L_CYP = []; for (let i = 0; i < 7; i++) { const t = i / 6, r = 0.78 * Math.pow(Math.sin(PI * (0.16 + 0.8 * t)), 0.75) + 0.03; L_CYP.push([Math.sin(i * 2.1) * 0.05, 0.9 + t * 5.75, Math.cos(i * 2.1) * 0.05, r, 0.62, r]); }
  const L_BAC = [[-0.5, 0.74, 0, 0.27, 0.2, 0.22], [0.02, 0.8, 0, 0.29, 0.26, 0.23], [0.5, 0.73, 0, 0.27, 0.2, 0.22]];
  F.stats = {};
  /* Tronc lointain : anneaux relevés sur le vrai tronc (courbure et épaisseur), puis quatre branches simples sous la couronne.
     L'allègement par grille effaçait les troncs fins : les arbres semblaient flotter. */
  function troncLoin(g) {
    const P = g.attributes.position, C = g.attributes.color, b = [], A = [], N = 5, p = [], n = [], c = [], ix = [];
    for (let i = 0; i < P.count; i++) { const k = Math.max(0, Math.floor(P.getY(i) / 0.5)); (b[k] = b[k] || []).push(i); }
    let large = false, r0 = Infinity;
    for (let k = 0; k < b.length && !large; k++) { const L = b[k]; if (!L || L.length < 8) continue; let x = 0, z = 0; for (const i of L) { x += P.getX(i) / L.length; z += P.getZ(i) / L.length; }
      const d = L.map((i) => Math.hypot(P.getX(i) - x, P.getZ(i) - z)).sort((a, q) => a - q); if (d[d.length - 1] > 0.75) { large = true; break; }
      r0 = Math.min(r0, d[d.length >> 1]); A.push([x, k ? k * 0.5 + 0.25 : 0, z, r0, L[0]]); }
    if (A.length < 2) return null;
    const tube = (R) => { const o = p.length / 3; for (const [x, y, z, r, i] of R) for (let e = 0; e <= N; e++) { const a = e * 2 * PI / N, u = Math.cos(a), w = Math.sin(a); p.push(x + u * r, y, z + w * r); n.push(u, 0.1, w); c.push(C ? C.getX(i) : 0.3, C ? C.getY(i) : 0.24, C ? C.getZ(i) : 0.18); }
      for (let k = 0; k < R.length - 1; k++) for (let e = 0; e < N; e++) { const q = o + k * (N + 1) + e, h = q + N + 1; ix.push(q, h, q + 1, q + 1, h, h + 1); } };
    tube(A); const T = A[A.length - 1];
    if (large) for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.6; tube([[T[0], T[1] - 0.1, T[2], Math.max(0.06, T[3] * 0.8), T[4]], [T[0] + Math.cos(a) * 1.15, T[1] + 1.5, T[2] + Math.sin(a) * 1.15, 0.035, T[4]]]); }
    const o = new THREE.BufferGeometry(); for (const [k, v] of [['position', p], ['normal', n], ['color', c]]) o.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), 3)); o.setIndex(ix); o.computeBoundingSphere(); return o;
  }
  /* À la fin du chargement des GLB : remplace les couronnes des modèles d'arbres (tronc Sculta gardé). */
  F.installe = function (G) {
    if (!THREE.InstancedMesh) return; const M = G.models, lite = LY.gfx && LY.gfx.lod < 2;
    const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
    /* niveaux : [proche, téléphone, lointain] ; tronc : [proche, allégé, lointain] */
    const pose = (nom, src, f) => { const m = M['p:' + src], l = M['p:' + src + '_l'] || m; if (!m) return; const base = m.parts.find((p) => p.kind === 'base'), bl = l.parts.find((p) => p.kind === 'base'); if (!base || !bl) return;
      const t = sansVert(base.geo), tl = sansVert(bl.geo), feu = [f(0), f(1), f(2)], loin = src !== 'jardiniere' && troncLoin(t) || G.allege(tl, 0.22);
      M['p:' + nom] = { parts: [{ geo: t, kind: 'base' }, { geo: feu[0], kind: 'feuille' }], mid: [lite ? t : tl, feu[1]], lo: [loin, feu[2]] };
      delete M['p:' + nom + '_l']; F.stats[nom] = [tri(t) + tri(feu[0]), tri(lite ? t : tl) + tri(feu[1]), tri(loin) + tri(feu[2])]; };
    const nv = (a, b, c) => (i) => [a, b, c][i];
    const gn = nv(330, 105, 34), gt = nv(0.6, 0.86, 1.3);
    pose('tilleul', 'feuillu', (i) => couronne(L_TILLEUL, { n: gn(i), t: gt(i) * 0.92, nom: i > 1 ? 'masse' : 'fine', teintes: V2 }, 5));
    pose('pin', 'feuillu', (i) => couronne(L_PIN, { n: nv(300, 100, 34)(i), t: gt(i) * 0.95, nom: 'pin', teintes: VP, fou: 1.3, plat: 0.85 }, 9));
    pose('cypres', 'cypres', (i) => couronne(L_CYP, { n: nv(210, 80, 24)(i), t: nv(0.42, 0.6, 0.85)(i), nom: 'cypres', teintes: VC, droit: true, fou: 0.9, plat: 1.35, creux: 0.45 }, 13));
    pose('palmier', 'palmier', (i) => palmes([30, 20, 13][i], [6, 4, 2][i], i > 1, 0.9, 5.72));
    pose('jardiniere', 'jardiniere', (i) => couronne(L_BAC, { n: nv(110, 44, 14)(i), t: nv(0.13, 0.19, 0.3)(i), nom: i > 1 ? 'masse' : 'fine', teintes: V2 }, 17));
    pose('feuillu', 'feuillu', (i) => couronne(L_PLATANE, { n: gn(i), t: gt(i), nom: i > 1 ? 'masse' : 'large', teintes: V1 }, 3));   // en dernier : ses branches servent aux autres
  };
  /* Forêts de la région : trois essences en 20 à 32 triangles, sans tronc détaillé (vues de loin ou en vol). */
  F.foret = function () {
    const tronc = (B, h, r) => { const o = v(0, h / 2, 0), q = v(0, h / 2, 0); void o; for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3, b = a + 2 * PI / 3, k = B.p.length / 3; for (const [an, y] of [[a, 0], [b, 0], [b, h], [a, h]]) { B.p.push(Math.cos(an) * r, y, Math.sin(an) * r); B.n.push(Math.cos(an), 0.1, Math.sin(an)); B.c.push(0.2, 0.155, 0.11); B.u.push(2.5 / COLS, 1 - 1.5 / ROWS); } B.i.push(k, k + 2, k + 1, k, k + 3, k + 2); } return q; };
    const fin = (g, h, r) => { const B = new Cartes(); tronc(B, h, r); const t = B.geo(), L = [t, g], out = new THREE.BufferGeometry(), n = L.map((x) => x.attributes.position.count); for (const k of ['position', 'normal', 'color', 'uv']) { const s = t.attributes[k].itemSize, d = new Float32Array((n[0] + n[1]) * s); d.set(t.attributes[k].array); d.set(g.attributes[k].array, n[0] * s); out.setAttribute(k, new THREE.BufferAttribute(d, s)); }
      out.setIndex(Array.from(t.index.array).concat(Array.from(g.index.array, (i) => i + n[0]))); out.computeBoundingSphere(); return out; };
    // sapin : silhouette en trois plans croisés, puis étages de branches retombantes tout autour (plus de « carte en croix » de près)
    const sapin = new Cartes(), R = alea(53), q = v(0, -1, 0); for (let i = 0; i < 3; i++) { const a = i * PI / 3; sapin.carte(v(0, 4.8, 0), v(Math.cos(a) * 1.95, 0, Math.sin(a) * 1.95), v(0, 4.1, 0), q, 'conifere', 0x4f683f, 0.85); }
    for (let e = 0; e < 5; e++) { const y = 1.75 + e * 1.3, r = 2.5 - e * 0.42, n = e < 3 ? 6 : 5; for (let i = 0; i < n; i++) { const a = (i + e * 0.5) * 2 * PI / n + (R() - 0.5) * 0.4, rr = r * (0.88 + R() * 0.24), c = Math.cos(a), s = Math.sin(a);
      sapin.carte(v(c * rr * 0.52, y + (R() - 0.5) * 0.3, s * rr * 0.52), v(-s * rr * 0.62, (R() - 0.5) * 0.3, c * rr * 0.62), v(c * rr * 0.52, -rr * 0.3, s * rr * 0.52), q, 'pin', [0x4f683f, 0x597346, 0x486039][i % 3], 0.86 + e * 0.05); } }
    return [fin(sapin.geo(), 1.4, 0.2),
      fin(couronne([[0, 5.2, 0, 2.1, 1.9, 2.1], [0.9, 4.2, 0.5, 1.6, 1.2, 1.6], [-0.9, 4.4, -0.4, 1.6, 1.3, 1.6]], { n: 11, t: 1.75, nom: 'masse', teintes: V1, creux: 0.4 }, 31), 3.6, 0.22),
      fin(couronne([[0, 6.6, 0, 2.6, 0.7, 2.6]], { n: 9, t: 1.8, nom: 'pin', teintes: VP, fou: 0.8, creux: 0.4 }, 37), 6.2, 0.2)];
  };
})();
