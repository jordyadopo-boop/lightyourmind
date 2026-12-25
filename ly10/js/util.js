/* LY10 — utilitaires : géométrie fusionnée, textures générées en code. */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});

  // Palette (règle : jamais de bleu)
  LY.C = {
    asphalt: 0x2c2c2d, road: 0x282828, walk: 0x8a6a52, curb: 0x6e5240,
    sunset: 0xe8a25a, roof: 0xc94f2c, facade: 0xf4e2c8, amber: 0xffb347,
    copper: 0xc8782a, rose: 0xff4fd8, green: 0xc8ff6a, gold: 0xffc86b
  };
  LY.FACADES = [0xe6d8c0, 0xd8bf98, 0xc9a27a, 0xdcc4b0, 0xb89a7c, 0xa85a40, 0x8e4c38, 0xb46a4c, 0xd6cec2, 0xcbc4b8, 0x9e9a94, 0x8a8580];   // enduits/crépis, briques, pierres, bétons (teintes réelles)

  LY.rand = (function () {
    let s = 1077;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  })();
  LY.rr = (a, b) => a + LY.rand() * (b - a);
  LY.pick = (arr) => arr[Math.floor(LY.rand() * arr.length)];

  /* Accumulateur de géométrie : tout le décor statique finit en quelques draw calls. */
  /* Matériau lumineux commun (fenêtres, bandeaux, affiches) : terne en plein jour, allumé sans éblouir la nuit. */
  LY.uNuit = { value: 0 };
  /* la nuit en ville, faible lumière ambiante sur la chaussée, les trottoirs et le sol : jamais de noir complet entre deux lampadaires */
  LY.uVille = { value: 0 };
  /* Rythme de vie réel (DESIGN.md) : part de la pleine journée selon l'heure, courbes douces sans marche, bouclées sur 24 h. */
  const RYTHME = {
    foule: [[0, .10], [1, .08], [2, .05], [2.75, .03], [4.25, .022], [5, .05], [6, .10], [6.75, .22], [7.5, .6], [9, .8], [10, .75], [11.5, .77], [12.25, 1], [13.5, 1], [14.5, .8], [16.5, .8], [17.25, 1], [18.5, 1], [19.5, .65], [20.5, .58], [21.25, .32], [22.9, .2], [23.25, .13]],
    trafic: [[0, .12], [2, .06], [4, .04], [5, .08], [6, .2], [7, .65], [8, 1], [9, .85], [10, .65], [12, .7], [14, .65], [16.5, .8], [17.5, 1], [18.5, 1], [20, .6], [21, .4], [22, .28], [23, .18]],
    fenetres: [[0, .25], [1, .12], [2, .05], [5, .05], [6, .1], [7, .45], [8, .35], [9, .1], [17, .3], [18, .6], [20, .8], [22, .7], [23, .45]],
    terrasse: [[0, .4], [1, .3], [2, .2], [7, .15], [9, .45], [11, .5], [12.25, 1], [13.5, 1], [15, .6], [17.5, .8], [19.5, .95], [21, .9], [22.5, .6]]
  };
  LY.rythme = function (nom, h) {
    const t = RYTHME[nom], n = t.length; h = ((h == null ? 12 : h) % 24 + 24) % 24; let i = n - 1; while (i > 0 && t[i][0] > h) i--;
    const a = t[i], b = t[(i + 1) % n], e = ((b[0] - a[0]) + 24) % 24, u = Math.min(1, Math.max(0, (h - a[0]) / e)); return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u);
  };
  LY.ouvert = (o, f, h) => h >= o && h < f || h + 24 < f;   // horaires : la fermeture dépasse 24 après minuit
  LY.uHeure = { value: 12 };
  /* fenêtres des façades : elles s'éteignent une à une après 22 h et se rallument à partir de 6 h */
  LY.uFen = { value: 1 };
  LY.fenetresVie = function (m) {
    if (!m || m.userData.fen) return; m.userData.fen = true; const p = m.onBeforeCompile, k = m.customProgramCacheKey;
    m.onBeforeCompile = function (sh, r) { if (p) p.call(this, sh, r); sh.uniforms.uFen = LY.uFen;
      sh.fragmentShader = 'uniform float uFen;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#ifdef USE_UV\n { vec2 cF = floor(vUv * 8.0); float hF = fract(sin(dot(cF, vec2(12.9898, 78.233)) + dot(vColor.rgb, vec3(37.7, 91.3, 53.1))) * 43758.5453); totalEmissiveRadiance *= smoothstep(hF - 0.02, hF + 0.02, uFen * 1.04); }\n#endif\n#include <emissivemap_fragment>'); };
    m.customProgramCacheKey = () => 'fen|' + (k ? k.call(m) : ''); m.needsUpdate = true;
  };
  LY.lueurVille = function (m) {
    const p = m.onBeforeCompile, k = m.customProgramCacheKey;
    m.onBeforeCompile = function (sh, r) { if (p) p.call(this, sh, r); sh.uniforms.uVille = LY.uVille; sh.fragmentShader = 'uniform float uVille;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += (diffuseColor.rgb * 0.8 + 0.02) * vec3(0.30, 0.24, 0.19) * uVille;'); };
    m.customProgramCacheKey = () => 'ville|' + (k ? k.call(m) : ''); return m;
  };
  LY.matLueur = function (jour, nuit, o) {
    const m = new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true }, o)), a = jour.toFixed(3), b = nuit.toFixed(3);
    m.onBeforeCompile = (sh) => { sh.uniforms.uNuit = LY.uNuit;
      sh.fragmentShader = 'uniform float uNuit;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(' + a + ', ' + b + ', uNuit);'); };
    m.customProgramCacheKey = () => 'lylueur' + a + '/' + b;
    return m;
  };
  class Builder {
    constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; }
    _tri(a, b, c, nx, ny, nz, col, uvs) {
      this.p.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) { this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); }
      this.uv.push(...(uvs || [0.01, 0.01, 0.01, 0.01, 0.01, 0.01]));
    }
    quad(a, b, c, d, col, uvq) { // a b c d dans le sens trigo vu de l'extérieur
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const u = uvq || [0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01];
      this._tri(a, b, c, nx, ny, nz, col, [u[0], u[1], u[2], u[3], u[4], u[5]]);
      this._tri(a, c, d, nx, ny, nz, col, [u[0], u[1], u[4], u[5], u[6], u[7]]);
    }
    // Boîte alignée ; opts.facade = true → UV de fenêtres (1 cellule = 3 m)
    box(x0, y0, z0, x1, y1, z1, color, opts) {
      const col = color instanceof THREE.Color ? color : new THREE.Color(color);
      const o = opts || {};
      const S = o.cell || 24, ou = o.ou || 0, ov = o.ov || 0, top = o.top !== false, bottom = !!o.bottom;
      const fu = (a0, a1, h0, h1) => o.facade
        ? [ou + a0 / S, ov + h0 / S, ou + a1 / S, ov + h0 / S, ou + a1 / S, ov + h1 / S, ou + a0 / S, ov + h1 / S]
        : null;
      const w = x1 - x0, d = z1 - z0;
      // +Z
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, fu(0, w, y0, y1));
      // -Z
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, fu(0, w, y0, y1));
      // +X
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, fu(0, d, y0, y1));
      // -X
      this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, fu(0, d, y0, y1));
      if (top) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], o.topColor ? new THREE.Color(o.topColor) : col);
      if (bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col);
    }
    // Ajoute une géométrie THREE quelconque transformée par une matrice
    geom(g, m, color) {
      const col = color instanceof THREE.Color ? color : new THREE.Color(color);
      const ng = (g.index ? g.toNonIndexed() : g.clone());
      ng.applyMatrix4(m);
      if (!g.userData.lisse) ng.computeVertexNormals();   // lisse : garde les normales d'origine (feuillage sans facettes)
      const P = ng.attributes.position.array, N = ng.attributes.normal.array, K = ng.attributes.ombre ? ng.attributes.ombre.array : null;   // ombre : facteur de teinte par sommet (creux plus sombres)
      for (let i = 0; i < P.length; i += 3) {
        this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]);
        if (K) { const k = K[i / 3]; this.c.push(col.r * k, col.g * k, col.b * k); } else this.c.push(col.r, col.g, col.b); this.uv.push(0.01, 0.01);
      }
    }
    // Toit à deux pans le long de l'axe le plus long
    gable(x0, z0, x1, z1, y, h, color) {
      const col = new THREE.Color(color), dark = col.clone().multiplyScalar(0.82);
      const ov = 0.4; x0 -= ov; z0 -= ov; x1 += ov; z1 += ov;
      if (x1 - x0 >= z1 - z0) {
        const zm = (z0 + z1) / 2;
        this.quad([x0, y, z1], [x1, y, z1], [x1, y + h, zm], [x0, y + h, zm], col);
        this.quad([x1, y, z0], [x0, y, z0], [x0, y + h, zm], [x1, y + h, zm], dark);
        this._tri([x0, y, z0], [x0, y, z1], [x0, y + h, zm], -1, 0, 0, dark);
        this._tri([x1, y, z1], [x1, y, z0], [x1, y + h, zm], 1, 0, 0, dark);
      } else {
        const xm = (x0 + x1) / 2;
        this.quad([x1, y, z1], [x1, y, z0], [xm, y + h, z0], [xm, y + h, z1], col);
        this.quad([x0, y, z0], [x0, y, z1], [xm, y + h, z1], [xm, y + h, z0], dark);
        this._tri([x0, y, z1], [x1, y, z1], [xm, y + h, z1], 0, 0, 1, dark);
        this._tri([x1, y, z0], [x0, y, z0], [xm, y + h, z0], 0, 0, -1, dark);
      }
    }
    mesh(material) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      g.computeBoundingSphere();
      return new THREE.Mesh(g, material);
    }
    /* Même maillage découpé en cellules carrées (taille size) : chaque morceau est écarté hors champ et au-delà de la distance d'affichage (LY.cellMeshes). */
    meshCells(material, size, name) {
      size = size || 96; const P = this.p, n = P.length / 9, cells = new Map();
      for (let t = 0; t < n; t++) { const o = t * 9, k = Math.floor((P[o] + P[o + 3] + P[o + 6]) / 3 / size) + ',' + Math.floor((P[o + 2] + P[o + 5] + P[o + 8]) / 3 / size);
        let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(t); }
      const grp = new THREE.Group(); grp.name = name || ''; grp.material = material;
      const src = [[this.p, 3, 'position'], [this.n, 3, 'normal'], [this.c, 3, 'color'], [this.uv, 2, 'uv']];
      for (const tl of cells.values()) {
        const g = new THREE.BufferGeometry();
        for (const [A, k, nm] of src) { const d = new Float32Array(tl.length * 3 * k); tl.forEach((t, i) => { for (let e = 0; e < 3 * k; e++) d[i * 3 * k + e] = A[t * 3 * k + e]; }); g.setAttribute(nm, new THREE.BufferAttribute(d, k)); }
        g.computeBoundingSphere(); const m = new THREE.Mesh(g, material); m.name = grp.name; grp.add(m);
        (LY.cellMeshes = LY.cellMeshes || []).push(m);
      }
      return grp;
    }
  }
  LY.Builder = Builder;
  /* Maillage indexé ou non, déjà construit, découpé en cellules de `size` m : attributs partagés, un index et une sphère par cellule,
     donc le moteur écarte ce qui est hors champ, à l'image comme dans l'ombre. Aucune coupure de distance (enseignes, stores). */
  LY.decoupe = function (mesh, size) {
    const g0 = mesh.geometry, P = g0.attributes.position, I = g0.index ? g0.index.array : null, T = I ? I.length : P.count, cells = new Map(), v = new THREE.Vector3();
    for (let t = 0; t < T; t += 3) { const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2;
      const k = Math.floor((P.getX(a) + P.getX(b) + P.getX(c)) / 3 / size) + ',' + Math.floor((P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3 / size);
      let L = cells.get(k); if (!L) cells.set(k, L = []); L.push(a, b, c); }
    const grp = new THREE.Group(); grp.name = mesh.name; grp.material = mesh.material;
    for (const L of cells.values()) {
      const g = new THREE.BufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(L);
      const bx = new THREE.Box3(); for (const i of L) bx.expandByPoint(v.fromBufferAttribute(P, i));
      g.boundingBox = bx; g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(g, mesh.material); m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.renderOrder = mesh.renderOrder; grp.add(m);
    }
    return grp;
  };

  // Façades : 8×8 cellules de fenêtres (map + emissiveMap)
  LY.facadeTextures = function () {
    const N = 512, cell = N / 8;
    const a = document.createElement('canvas'); a.width = a.height = N;
    const b = document.createElement('canvas'); b.width = b.height = N * 2;   // carte de nuit deux fois plus fine : on voit la pièce derrière la vitre
    const ca = a.getContext('2d'), cb = b.getContext('2d'); cb.scale(2, 2);
    ca.fillStyle = '#ffffff'; ca.fillRect(0, 0, N, N);
    cb.fillStyle = '#000000'; cb.fillRect(0, 0, N, N);
    const r = (() => { let s = 99; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    // Pièce éclairée vue de la rue : plafond clair, murs qui s'assombrissent, lampe, meuble ou plante, rideaux. Jamais un aplat.
    const piece = (x, y, w, h, warm, dim, rid, n) => {
      const q = (k) => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
      const C = (k, t) => '#' + new THREE.Color(warm).lerp(new THREE.Color(0x7a3a18), t || 0).multiplyScalar(Math.min(1, k * dim)).getHexString();
      cb.save(); cb.beginPath(); cb.rect(x, y, w, h); cb.clip();
      let g = cb.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, C(0.5)); g.addColorStop(0.2, C(0.62)); g.addColorStop(0.75, C(0.36, 0.25)); g.addColorStop(1, C(0.2, 0.4));
      cb.fillStyle = g; cb.fillRect(x, y, w, h);
      cb.fillStyle = C(0.74); cb.beginPath(); cb.moveTo(x, y); cb.lineTo(x + w, y); cb.lineTo(x + w * 0.8, y + h * 0.12); cb.lineTo(x + w * 0.2, y + h * 0.12); cb.fill();   // plafond en perspective
      cb.fillStyle = 'rgba(0,0,0,0.2)'; cb.beginPath(); cb.moveTo(x, y); cb.lineTo(x + w * 0.2, y + h * 0.12); cb.lineTo(x + w * 0.2, y + h * 0.86); cb.lineTo(x, y + h); cb.fill();   // mur de côté
      const lx = x + w * (0.34 + 0.34 * q(1)), ly = y + h * (0.27 + 0.1 * q(2));
      g = cb.createRadialGradient(lx, ly, 0.5, lx, ly, w * 0.6); g.addColorStop(0, C(1)); g.addColorStop(0.22, C(0.74)); g.addColorStop(1, 'rgba(0,0,0,0)'); cb.globalAlpha = 0.75; cb.fillStyle = g; cb.fillRect(x, y, w, h); cb.globalAlpha = 1;
      cb.fillStyle = C(0.16, 0.6); cb.fillRect(lx - 0.25, y + h * 0.1, 0.5, ly - y - h * 0.1);   // suspension
      cb.fillStyle = C(1); cb.beginPath(); cb.ellipse(lx, ly, w * 0.085, h * 0.04, 0, 0, 7); cb.fill();
      const k = Math.floor(q(3) * 4), sb = C(0.1, 0.7), b0 = y + h;
      cb.fillStyle = sb;
      if (k === 0) { cb.fillRect(x + w * 0.56, y + h * 0.36, w * 0.3, h * 0.64); cb.fillStyle = C(0.34, 0.5); for (let e = 0; e < 4; e++) for (let l = 0; l < 6; l++) if (q(20 + e * 7 + l) > 0.25) cb.fillRect(x + w * (0.58 + l * 0.044), y + h * (0.41 + e * 0.14) + q(e * 3 + l), w * 0.03, h * 0.09); }   // bibliothèque
      else if (k === 1) { cb.fillRect(x + w * 0.12, b0 - h * 0.2, w * 0.6, h * 0.2); cb.beginPath(); cb.ellipse(x + w * 0.42, b0 - h * 0.2, w * 0.3, h * 0.07, 0, 0, 7); cb.fill(); }   // canapé
      else if (k === 2) { cb.fillRect(x + w * 0.2, b0 - h * 0.14, w * 0.14, h * 0.14); for (let e = 0; e < 7; e++) { const an = -2.6 + e * 0.35; cb.beginPath(); cb.ellipse(x + w * 0.27 + Math.cos(an) * w * 0.12, b0 - h * 0.2 + Math.sin(an) * h * 0.13, w * 0.11, h * 0.026, an, 0, 7); cb.fill(); } }   // plante
      else { cb.fillRect(x + w * 0.16, y + h * 0.3, w * 0.24, h * 0.2); cb.fillStyle = C(0.42, 0.3); cb.fillRect(x + w * 0.19, y + h * 0.325, w * 0.18, h * 0.15); cb.fillStyle = sb; cb.fillRect(x + w * 0.3, b0 - h * 0.13, w * 0.5, h * 0.03); cb.fillRect(x + w * 0.34, b0 - h * 0.1, w * 0.03, h * 0.1); cb.fillRect(x + w * 0.72, b0 - h * 0.1, w * 0.03, h * 0.1); }   // cadre et table
      if (rid) for (const s of [0, 1]) for (let e = 0; e < 4; e++) { cb.fillStyle = C(e % 2 ? 0.3 : 0.4, 0.3); cb.fillRect(x + (s ? w * 0.76 : 0) + e * w * 0.06, y, w * 0.06, h); }   // rideaux plissés
      cb.fillStyle = '#000'; cb.fillRect(x + w / 2 - 1, y, 2, h); for (let e = 1; e < 3; e++) cb.fillRect(x, y + h * e / 3 - 0.5, w, 1);
      cb.restore();
    };
    // grain de pierre / enduit et joints d'assises (relief peint, teinté par la couleur de façade)
    for (let k = 0; k < 9000; k++) { const v = 222 + Math.floor(r() * 34); ca.fillStyle = 'rgb(' + v + ',' + (v - 4) + ',' + (v - 10) + ')'; ca.fillRect(r() * N, r() * N, 1 + r() * 2, 1 + r() * 2); }
    ca.fillStyle = 'rgba(120,96,80,0.16)';
    for (let y = 0; y < N; y += 8) { ca.fillRect(0, y, N, 1); for (let x = ((y / 8) % 2) * 12; x < N; x += 24) ca.fillRect(x, y, 1, 8); }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const x = i * cell, y = j * cell;
      // léger relief de bandeau d'étage
      ca.fillStyle = '#e6ddd2'; ca.fillRect(x, y + cell - 5, cell, 5); ca.fillStyle = 'rgba(90,70,60,0.25)'; ca.fillRect(x, y + cell - 1, cell, 1);
      const wx = x + cell * 0.27, wy = y + cell * 0.2, ww = cell * 0.46, wh = cell * 0.56;
      ca.fillStyle = '#cbbfb2'; ca.fillRect(wx - 3, wy - 3, ww + 6, wh + 8); // encadrement
      ca.fillStyle = 'rgba(70,50,40,0.35)'; ca.fillRect(wx - 3, wy + wh + 4, ww + 6, 1); // ombre de l'appui
      const lit = r() < 0.3, dim = 0.55 + r() * 0.45;
      const warm = ['#ffc27a', '#ffb060', '#ffd9a0', '#ff9f6a', '#ffe0b0'][Math.floor(r() * 5)];
      { // de jour toutes les vitres sont sombres (reflet de ciel) ; l'éclairage intérieur ne passe que par la carte émissive (nuit)
        const g = ca.createLinearGradient(wx, wy, wx + ww * 0.6, wy + wh);
        g.addColorStop(0, '#93a6b6'); g.addColorStop(0.45, r() < 0.5 ? '#3d4c59' : '#4c5a66'); g.addColorStop(1, '#1c242b');   // vitre de jour : reflet de ciel bleuté
        ca.fillStyle = g; ca.fillRect(wx, wy, ww, wh);
      }
      const cur = r(); // rideaux à demi tirés (une fenêtre sur deux)
      if (cur < 0.5) { ca.fillStyle = lit ? 'rgba(255,236,200,0.55)' : 'rgba(232,214,190,0.5)'; ca.fillRect(wx, wy, ww * 0.22, wh); ca.fillRect(wx + ww * 0.78, wy, ww * 0.22, wh); }
      ca.fillStyle = 'rgba(255,240,220,0.22)'; ca.beginPath(); ca.moveTo(wx, wy); ca.lineTo(wx + ww * 0.4, wy); ca.lineTo(wx, wy + wh * 0.6); ca.fill(); // reflet oblique
      ca.fillStyle = '#d8ccbe'; ca.fillRect(wx + ww / 2 - 1, wy, 2, wh); // meneau
      for (let q = 1; q < 3; q++) ca.fillRect(wx, wy + wh * q / 3 - 0.5, ww, 1); // petits-bois
      if (lit) piece(wx, wy, ww, wh, warm, dim, cur < 0.5, i * 8 + j);
    }
    const t1 = new THREE.CanvasTexture(a), t2 = new THREE.CanvasTexture(b);
    [t1, t2].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; });
    return { map: t1, emissive: t2 };
  };

  LY.glowTexture = function (inner, outer) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, inner || 'rgba(255,230,180,1)');
    gr.addColorStop(0.25, outer || 'rgba(255,170,80,0.55)');
    gr.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  };

  LY.textTexture = function (text, opts) {
    const o = opts || {};
    const c = document.createElement('canvas'); c.width = o.w || 512; c.height = o.h || 128;
    const g = c.getContext('2d');
    if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, c.width, c.height); }
    g.font = `${o.weight || 700} ${o.size || 84}px ${o.font || 'Jost, sans-serif'}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = o.glow || o.color || '#ff4fd8'; g.shadowBlur = o.blur == null ? 24 : o.blur;
    g.fillStyle = o.color || '#ff4fd8';
    g.fillText(text, c.width / 2, c.height / 2);
    if (o.blur !== 0) g.fillText(text, c.width / 2, c.height / 2);
    return new THREE.CanvasTexture(c);
  };
})();
