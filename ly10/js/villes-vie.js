/* LY10 — Villes vivantes : tout ce qui anime les rues d'une ville au plan réel (villes-osm.js), quelle que soit la ville.
   Devantures (portes, vitrines à intérieur visible, stores, enseignes), terrasses occupées, arbres d'alignement, bancs, réverbères,
   corbeilles, kiosques, colonnes d'affichage, voitures garées et montables. Une ville = une ligne de VIE (noms, bois peints, teintes). */
(function () {
  'use strict';
  const LY = window.LY = window.LY || {}, T3 = window.THREE, V = (LY.VillesVie = {});
  const hs = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + (c || 0) * 74.7) * 43758.5453; return s - Math.floor(s); };
  const col = (h) => new T3.Color(h), bas = () => LY.gfx.touch || LY.gfx.lod < 2;
  /* Noms inventés ; les 8 premiers sont des cafés et restaurants (terrasse possible). bois : [devanture, lettres]. */
  const VIE = {
    defaut: {
      noms: ['Café du Marché', 'Le Petit Zinc', 'Bistrot Gaston', 'Brasserie Lune', 'Salon Darjeeling', 'Pizza Fiamma', 'Crêperie Blé Noir', 'Le Grand Bol',
        'Boulangerie Mie Dorée', 'Librairie Folio', 'Fleurs & Rosée', 'Pharmacie du Pont', 'Fromagerie Affinée', 'Optique Clair', 'Épicerie Rossignol', 'Tabac du Coin'],
      bois: [['#1f3b2c', '#f0d69a'], ['#1d2b45', '#f2e8cf'], ['#5a1a1e', '#f3dcae'], ['#1d1b1a', '#f2efe6'], ['#7a4a22', '#fbeccb'], ['#2d4f56', '#f1ead6'], ['#e7dcc2', '#3a2a1c'], ['#3b2a20', '#f0cf8e']],
      stores: [[0x7a2226, 0xefe6d2], [0x23503a, 0xefe8d6], [0x24395e, 0xf0eadc], [0xb8722c, 0xf3e8cf], [0x4a4642, 0xe9e2d2]] },
    parisse: { noms: ['Café de la Flûte', 'Le Zinc Bleu', 'Bistrot Gaston', 'Brasserie Lupin', 'Au Bon Cornichon', 'Chez Mireille', 'Crêperie Ty Beurre', 'Le Petit Zèbre',
      "Boulangerie Croûte d'Or", 'Librairie des Quais', 'Fleurs de Minuit', 'Pharmacie du Dôme', 'Fromagerie Affinée', 'Chapellerie Melon', 'Vins & Bulles', 'Tabac du Passage',
      'Chocolats Praline', 'Papeterie Plume', 'Optique Clair', 'Salon Boucle', 'Épicerie Rossignol', 'Cordonnerie Semelle', 'Disques Sillon', 'Pâtisserie Nuage'] },
    namuse: { noms: ['Café du Confluent', 'Brasserie Blonde', 'Friterie Cornet', 'Taverne du Pont', 'Salon Spéculoos', 'Le Vieux Fourneau', 'Gaufres Dorées', 'La Petite Meuse',
      'Boulangerie Cramique', 'Librairie du Beffroi', 'Fleurs de Rive', 'Pharmacie des Arcades', 'Chocolaterie Pralin', 'Bières & Verres', 'Coutellerie Lame', 'Presse du Quai',
      'Épicerie Verger', 'Laine & Fil', 'Optique Citadelle', 'Salon Boucle', 'Boucherie Ardenne', 'Jouets Toupie', 'Vélos Rayon', 'Thés & Tasses'],
      bois: [['#26343f', '#f2e8cf'], ['#5b2420', '#f3dcae'], ['#20302a', '#f0d69a'], ['#6d6f70', '#fbf6e8'], ['#1d1b1a', '#f2efe6'], ['#3a2a20', '#f3d9a4'], ['#ddd6c6', '#2b2a28'], ['#33506a', '#f4ecd8']],
      stores: [[0x7a2226, 0xf0e4c8], [0x2c2f33, 0xe8b93c], [0x35505e, 0xe9e4d8], [0x5a5c5e, 0xd9d4c8]] },
  };
  const fiche = (n) => Object.assign({}, VIE.defaut, VIE[n] || {});

  /* ---------- 1. Au montage de la ville : trames fines (1 m), chaussées élargies pour le stationnement, largeur des trottoirs ---------- */
  function trait(M, N, X0, Z0, r, val) {   // chaussée d'une rue, au mètre près
    const hw = r.w / 2;
    for (let k = 0; k + 1 < r.p.length; k++) {
      const a = r.p[k], b = r.p[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-6;
      const i0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - hw - X0)), i1 = Math.min(N - 1, Math.ceil(Math.max(a[0], b[0]) + hw - X0));
      const j0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - hw - Z0)), j1 = Math.min(N - 1, Math.ceil(Math.max(a[1], b[1]) + hw - Z0));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = X0 + i + 0.5, z = Z0 + j + 0.5; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = x - a[0] - dx * t, ez = z - a[1] - dz * t; if (ex * ex + ez * ez > hw * hw) continue;
        const q = j * N + i; if (!M[q] || M[q] > val) M[q] = val;
      }
    }
  }
  const code = (cls) => cls >= 1 && cls <= 4 ? 1 : cls === 5 ? 2 : 0;
  V.preparer = function (o) {   // { roads, blds, isW, inRail, X0, Z0, E } → S.vie
    const { roads, blds, isW, X0, Z0, E } = o, N = Math.ceil(2 * E), BM = new Uint8Array(N * N), xs = [];
    for (const b of blds) {   // bâtiments : balayage par lignes
      const p = b.p, m = p.length; let z0 = Infinity, z1 = -Infinity; for (const q of p) { z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
      for (let j = Math.max(0, Math.floor(z0 - Z0)); j <= Math.min(N - 1, Math.ceil(z1 - Z0)); j++) {
        const z = Z0 + j + 0.5; xs.length = 0;
        for (let k = 0; k < m; k++) { const a = p[k], c = p[(k + 1) % m]; if ((a[1] <= z) !== (c[1] <= z)) xs.push(a[0] + (z - a[1]) / (c[1] - a[1]) * (c[0] - a[0])); }
        xs.sort((a, c) => a - c);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.round(xs[k] - X0)); i < Math.min(N, Math.round(xs[k + 1] - X0)); i++) BM[j * N + i] = 1;
      }
    }
    const at = (M, x, z) => { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= N || j >= N ? 0 : M[j * N + i]; };
    let RD = new Uint8Array(N * N); for (const r of roads) if (code(r.cls)) trait(RD, N, X0, Z0, r, code(r.cls));
    for (const r of roads) {   // une rue qui a la place des deux côtés reçoit deux files de stationnement
      if (r.cls < 1 || r.cls > 3 || r.w < 6 || r.w >= 9.2) continue; let n = 0, mur = 0, rue = 0, etroit = 0; const hw = r.w / 2;
      for (let k = 0; k + 1 < r.p.length; k++) {
        const a = r.p[k], b = r.p[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
        for (let t = Math.min(3, l / 2); t < l; t += 6) for (const sd of [-1, 1]) { n++; let v = 0;
          for (let s = 1.2; s <= 4.8 && !v; s += 1.2) { const x = a[0] + dx * t - dz * sd * (hw + s), z = a[1] + dz * t + dx * sd * (hw + s); if (at(BM, x, z) || isW(x, z)) { v = 1; if (s < 3) etroit++; } else if (at(RD, x, z) === 1) v = 2; }
          if (v === 1) mur++; else if (v === 2) rue++; }
      }
      if (n && mur / n <= 0.04 && rue / n <= 0.3) r.w += 4.4;
      else if (n && etroit / n <= 0.04 && rue / n <= 0.4 && r.w <= 7.5 && hs(r.p[0][0], r.p[0][1], 78) < 0.7) r.w = 10;   // trottoirs de 3 à 4 m : file plus serrée, il reste 2 m pour marcher ; trois rues sur dix gardent leurs terrasses
    }
    RD = new Uint8Array(N * N); for (const r of roads) if (code(r.cls)) trait(RD, N, X0, Z0, r, code(r.cls));
    const vie = { BM, RD, N, bat: (x, z) => at(BM, x, z), rue: (x, z) => at(RD, x, z), cols: new Map(), sieges: [], cellules: [], stats: {} };
    vie.libre = (x, z, nx, nz, max) => { let s = 0.4; for (; s < max; s += 0.4) { const u = x + nx * s, w = z + nz * s; if (at(BM, u, w) || at(RD, u, w) === 1 || isW(u, w)) break; } return s; };
    for (const r of roads) {   // trottoirs : à quelle distance de la bordure marcher sans raser le mur ; file de circulation si l'on se gare
      if (r.cls < 1 || r.cls > 4) continue; r.gare = r.cls <= 3 && r.w >= 10; if (r.gare) r.voie = Math.max(1.35, (r.w / 2 - 2.1) * 0.5);
      r.pg = new Float32Array(r.p.length * 2).fill(1.2);
      for (let k = 0; k + 1 < r.p.length; k++) for (const sd of [0, 1]) {
        const a = r.p[k], b = r.p[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, g = sd ? 1 : -1; let m = 3;
        for (let t = Math.min(1, l / 2); t < l; t += 3) m = Math.min(m, vie.libre(a[0] + dx * t - dz * g * r.w / 2, a[1] + dz * t + dx * g * r.w / 2, -dz * g, dx * g, 3));
        r.pg[k * 2 + sd] = Math.max(0.35, Math.min(1.9, m - 0.5));
      }
    }
    return vie;
  };
  V.pied = (w) => { const g = w.r.pg; return g ? g[w.k * 2 + (w.cote * w.d > 0 ? 1 : 0)] : 1.2; };   // écart à la bordure d'un passant
  V.cols = (S, key) => { const L = S.vie && S.vie.cols.get(key); return L ? L.filter((b) => !(b.auto && b.auto.taken)).map((b) => Object.assign({}, b)) : []; };   // collisions d'une maille ; une voiture prise par le joueur n'en a plus

  /* ---------- 2. Modèles écrits par code (formes tournées, arrondies) ---------- */
  function tourne(B, prof, n, c, x, z, y) { const g = new T3.LatheGeometry(prof.map((p) => new T3.Vector2(p[0], p[1])), n); B.geom(g, new T3.Matrix4().makeTranslation(x || 0, y || 0, z || 0), col(c)); }
  function tube(B, x, y, z, r, h, n, c, incl) { const m = new T3.Matrix4().makeRotationX(incl || 0); m.setPosition(x, y + h / 2, z); B.geom(new T3.CylinderGeometry(r, r, h, n, 1), m, col(c)); }
  function depose(G, nom, f) { if (G.models[nom]) return; const B = new LY.Builder(); f(B); const geo = B.mesh(new T3.MeshBasicMaterial()).geometry; geo.computeBoundingSphere(); G.models[nom] = { parts: [{ geo, kind: 'base' }] }; }
  function arc(B, r, y0, y1, a0, a1, n, c) { const g = new T3.CylinderGeometry(r, r, y1 - y0, n, 1, true, a0, a1 - a0); B.geom(g, new T3.Matrix4().makeTranslation(0, (y0 + y1) / 2, 0), col(c)); }
  function modeles(G) {
    const fin = bas(), n = fin ? 10 : 18, m = fin ? 4 : 6;
    depose(G, 'vie-table', (B) => {   // guéridon et deux chaises de bistrot face à face (axe X)
      tourne(B, [[0, 0.75], [0.36, 0.75], [0.38, 0.735], [0.36, 0.71], [0.04, 0.7], [0.03, 0.06], [0.24, 0.02], [0.25, 0]].reverse(), n, 0xb9b2a4);
      if (!fin) { tourne(B, [[0.035, 0], [0.04, 0.09], [0, 0.09]], 8, 0xf4efe6, 0.14, 0.05, 0.75); tourne(B, [[0.035, 0], [0.04, 0.09], [0, 0.09]], 8, 0xf4efe6, -0.13, -0.07, 0.75); }
      for (const s of [-1, 1]) {
        tourne(B, [[0.2, 0], [0.215, 0.02], [0.2, 0.04], [0, 0.045]], n, 0xb08a52, s * 0.72, 0, 0.43);
        for (const e of [-1, 1]) { tube(B, s * 0.72 - s * 0.15, 0, e * 0.15, 0.014, 0.44, m, 0x3a2c22); tube(B, s * 0.72 + s * 0.17, 0, e * 0.15, 0.014, 0.86, m, 0x3a2c22); }
        for (const h of fin ? [0.84] : [0.62, 0.84]) { const g = new T3.TorusGeometry(0.21, h > 0.8 ? 0.022 : 0.014, m, fin ? 5 : 9, 1.7), M = new T3.Matrix4().makeRotationX(Math.PI / 2); M.premultiply(new T3.Matrix4().makeRotationY(s > 0 ? 0.85 : Math.PI + 0.85)); M.setPosition(s * 0.71, h, 0); B.geom(g, M, col(0x8a5f34)); }
      }
    });
    for (const [i, c] of [[0, 0x8a2a2a], [1, 0xefe4cc], [2, 0x24503c]]) depose(G, 'vie-parasol' + i, (B) => {
      tube(B, 0, 0, 0, 0.025, 2.35, 8, 0x5a4634); tourne(B, [[0.28, 0], [0.26, 0.07], [0, 0.08]], n, 0x4a4844);
      const k = fin ? 8 : 16; tourne(B, [[1.35, 2.02], [1.36, 2.16], [0.95, 2.38], [0.45, 2.54], [0.04, 2.62], [0, 2.72]], k, c); tourne(B, [[0, 2.55], [0.95, 2.34], [1.34, 2.12]], k, c);
    });
    depose(G, 'vie-kiosque', (B) => {   // kiosque à journaux : corps rond, étal cintré, dôme côtelé
      const v = 0x1f3b2c, d = 0x2a4c39, or = 0xc2a25a, q = fin ? 14 : 28;
      tourne(B, [[1.32, 0], [1.32, 0.16], [1.22, 0.22], [1.22, 2.45], [1.34, 2.5], [1.34, 2.62]], q, v);
      arc(B, 1.26, 0.95, 2.2, -0.95, 0.95, q >> 1, 0x2a211a);
      const mags = [0xc8432f, 0xe9c04a, 0x3f7fa8, 0xf0e8d8, 0x5a8f4e, 0xd87a9a, 0x2c3e66, 0xe07b2c];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { const a = -0.88 + i * 0.198; arc(B, 1.275, 1.02 + j * 0.4, 1.34 + j * 0.4, a, a + 0.16, 2, mags[(i * 3 + j * 5) % 8]); }
      tourne(B, [[1.3, 0.78], [1.62, 0.84], [1.62, 0.9], [1.24, 0.92]], q, d);
      tourne(B, [[1.28, 2.62], [1.86, 2.44], [1.88, 2.5], [1.3, 2.78]], q, d);
      tourne(B, [[1.3, 2.74], [1.24, 3.0], [0.98, 3.3], [0.55, 3.5], [0.14, 3.58], [0.12, 3.74], [0.2, 3.86], [0.1, 3.98], [0.02, 4.3], [0, 4.32]], q, v); tourne(B, [[1.35, 2.6], [1.38, 2.66], [1.35, 2.72]], q, or);
    });
    depose(G, 'vie-colonne', (B) => {   // colonne d'affichage
      const v = 0x24382e, q = fin ? 12 : 24, af = [0xd9a441, 0xb23a2e, 0xe9e0cc, 0x2f5d78, 0xc96f4a, 0x40604a];
      tourne(B, [[0.8, 0], [0.8, 0.3], [0.68, 0.4], [0.66, 2.9], [0.86, 3.0], [0.9, 3.12]], q, v);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; arc(B, 0.685, 0.6, 2.7, a + 0.05, a + 0.99, 4, af[i]); arc(B, 0.695, 1.75, 2.45, a + 0.2, a + 0.84, 3, af[(i + 2) % 6]); arc(B, 0.695, 0.85, 1.05, a + 0.2, a + 0.84, 3, af[(i + 3) % 6]); }
      tourne(B, [[0.9, 3.1], [0.84, 3.3], [0.6, 3.56], [0.24, 3.72], [0.1, 3.8], [0.14, 3.92], [0.02, 4.2], [0, 4.2]], q, v);
    });
  }

  /* ---------- 3. Enseignes peintes de la ville ---------- */
  const PEINT = {};
  function enseignes(nom) {
    if (PEINT[nom]) return PEINT[nom];
    const F = fiche(nom), n = F.noms.length, S = LY.gfx.lod >= 2 ? 2 : 1, H = 1024, c = document.createElement('canvas'); c.width = 1024 * S; c.height = H * S; const x = c.getContext('2d'); x.scale(S, S);
    for (let i = 0; i < n; i++) {
      const X = (i % 2) * 512, Y = (i >> 1) * 80, b = F.bois[i % F.bois.length];
      x.fillStyle = b[0]; x.fillRect(X, Y, 512, 80); x.strokeStyle = b[1]; x.globalAlpha = 0.55; x.lineWidth = 2; x.beginPath(); const r = 14, X0 = X + 12, Y0 = Y + 10, W = 488, h = 60;
      x.moveTo(X0 + r, Y0); x.arcTo(X0 + W, Y0, X0 + W, Y0 + h, r); x.arcTo(X0 + W, Y0 + h, X0, Y0 + h, r); x.arcTo(X0, Y0 + h, X0, Y0, r); x.arcTo(X0, Y0, X0 + W, Y0, r); x.stroke(); x.globalAlpha = 1;
      const f = ['bold ', 'italic bold ', 'bold '][i % 3], p = ['Georgia, serif', 'Georgia, serif', 'Arial, sans-serif'][i % 3]; let t = 46; do { x.font = f + t + 'px ' + p; t -= 2; } while (x.measureText(F.noms[i]).width > 440);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = b[1]; x.fillText(F.noms[i], X + 256, Y + 42);
    }
    const tex = new T3.CanvasTexture(c); tex.encoding = T3.sRGBEncoding; tex.anisotropy = 8;
    return (PEINT[nom] = { F, n, tex, uv: (i) => { const u = (i % 2) / 2, v = 1 - ((i >> 1) * 80) / H; return [u + 0.004, v - 78 / H, u + 0.496, v - 2 / H]; } });
  }

  /* Accumulateur de quadrilatères : position, normale, couleur, uv ; un maillage par cellule de 64 m. */
  function Tas() { this.p = []; this.n = []; this.c = []; this.u = []; }
  Tas.prototype.q = function (a, b, c, d, k, uv) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    for (const v of [a, b, c, a, c, d]) { this.p.push(v[0], v[1], v[2]); this.n.push(x, y, z); this.c.push(k.r, k.g, k.b); }
    if (uv) this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[1], uv[2], uv[3], uv[0], uv[3]);
  };
  Tas.prototype.maille = function (mat) {
    if (!this.p.length) return null; const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(this.c, 3));
    if (this.u.length) g.setAttribute('uv', new T3.Float32BufferAttribute(this.u, 2)); g.computeBoundingSphere(); return new T3.Mesh(g, mat);
  };
  const MAT = { uBois: { value: 0 } };
  /* horaires dans l'attribut color : r ouverture/24, g fermeture/24 (dépasse 1 après minuit), b rideau de fer. Fermé : vitrine sombre
     avec une veilleuse, ou rideau baissé ; plus de lumière au sol ; enseigne éteinte. */
  const TOUJOURS = { r: 0, g: 2, b: 0 }, FLAQUE = { r: 0, g: 2, b: 2 };
  const FERME = {
    vitre: 'vec3 som = diffuseColor.rgb * mix(vec3(0.5), vec3(0.10, 0.075, 0.05), uNuit); float la = 0.5 + 0.5 * sin(vHy * 70.0); vec3 rid = mix(vec3(0.30, 0.31, 0.32), vec3(0.030, 0.027, 0.026), uNuit) * (0.62 + 0.38 * la); diffuseColor.rgb = mix(mix(som, rid, step(0.5, vHo.z)), diffuseColor.rgb, ouv);',
    sol: 'if (vHo.z > 1.5) { float f = smoothstep(0.0, 1.0, 1.0 - length(vUv * 2.0 - 1.0)); diffuseColor = vec4(1.0, 0.85, 0.66, 0.8 * f * f * f * opacity); } diffuseColor.a *= ouv; diffuseColor.rgb *= ouv;',   // b = 2 : flaque de lampadaire, vive au pied puis vite éteinte (entre deux lampes l’asphalte reste gris)
    enseigne: 'diffuseColor.rgb *= mix(1.0 - 0.72 * uNuit, 1.0, ouv);'
  };
  function horaire(m, quoi) {
    m.onBeforeCompile = (sh) => { sh.uniforms.uNuit = LY.uNuit; sh.uniforms.uHeure = LY.uHeure;
      sh.vertexShader = 'attribute vec3 color; varying vec3 vHo; varying float vHy;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHo = color; vHy = position.y;');
      sh.fragmentShader = 'uniform float uNuit, uHeure; varying vec3 vHo; varying float vHy;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { vec2 ho = vHo.xy * 24.0; float ouv = max(smoothstep(ho.x - 0.05, ho.x + 0.05, uHeure) * (1.0 - smoothstep(ho.y - 0.05, ho.y + 0.05, uHeure)), 1.0 - smoothstep(ho.y - 24.05, ho.y - 23.95, uHeure)); ' + FERME[quoi] + ' }'); };
    m.customProgramCacheKey = () => 'horaire-' + quoi; return m;
  }
  function matieres(nom) {
    if (!MAT.bois) {
      MAT.bois = new T3.MeshLambertMaterial({ vertexColors: true, side: T3.DoubleSide });   // bois peint ; la nuit, éclairé par la vitrine
      MAT.bois.onBeforeCompile = (sh) => { sh.uniforms.uNuit = MAT.uBois; sh.fragmentShader = 'uniform float uNuit;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor * uNuit * vec3(0.42, 0.29, 0.16);'); };
      MAT.bois.customProgramCacheKey = () => 'vie-bois';
      const A = LY.RueDense.atlas(); MAT.A = A; MAT.vitre = horaire(new T3.MeshBasicMaterial({ map: A.tex }), 'vitre');
      MAT.sol = new T3.MeshBasicMaterial({ map: LY.glowTexture('rgba(255,222,172,0.9)', 'rgba(255,196,132,0.38)'), color: 0xffffff, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -8 }); horaire(MAT.sol, 'sol');
      MAT.ombre = new T3.MeshBasicMaterial({ map: LY.glowTexture('rgba(0,0,0,0.8)', 'rgba(0,0,0,0.42)'), color: 0x000000, transparent: true, depthWrite: false, opacity: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -6 });
      MAT.face = new T3.MeshLambertMaterial({ map: planche(), vertexColors: true, alphaTest: 0.4, side: T3.DoubleSide });
      MAT.halo = new T3.PointsMaterial({ map: LY.glowTexture('rgba(255,236,200,1)', 'rgba(255,186,104,0.4)'), size: 3.4, sizeAttenuation: true, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, opacity: 0 });
    }
    const k = 'e_' + nom; if (!MAT[k]) MAT[k] = horaire(new T3.MeshBasicMaterial({ map: enseignes(nom).tex }), 'enseigne');
    return MAT;
  }

  /* ---------- 3 bis. Façades : ferronnerie, volets et lucarnes peints sur une seule planche découpée (une travée de large, répétée) ---------- */
  const PL = { rail1: [0.002, 0.156], rail2: [0.158, 0.311], volets: [0.316, 0.66], garde: [0.664, 0.80], lucarne: [0.804, 0.96], plein: [0.975, 0.99] };
  function planche() {
    const W = 512, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const Y = (v) => H * (1 - v), FER = '#23262a', trait = (e, f) => { g.lineWidth = e; g.strokeStyle = FER; g.beginPath(); f(); g.stroke(); };
    const rail = (z, x0, x1, pas, dessin) => {   // lisses haute et basse, barreaux, motif
      const y1 = Y(z[1]) + 2, y0 = Y(z[0]) - 2, h = y0 - y1; g.fillStyle = FER; g.fillRect(x0, y1, x1 - x0, 11); g.fillRect(x0, y0 - 9, x1 - x0, 9); g.fillRect(x0, y1 + h * 0.2, x1 - x0, 5);
      for (let x = x0 + pas / 2; x < x1; x += pas) dessin(x, y1, h, pas); };
    const volute = (x, y1, h, pas) => { trait(6, () => { g.moveTo(x - pas / 2, y1); g.lineTo(x - pas / 2, y1 + h); }); const m = y1 + h * 0.58, a = pas * 0.3;
      trait(5, () => { g.ellipse(x, m, a, h * 0.2, 0, 0, 7); }); trait(5, () => { g.arc(x - a * 0.5, m + h * 0.27, a * 0.5, 0, 6.3); }); trait(5, () => { g.arc(x + a * 0.5, m + h * 0.27, a * 0.5, 0, 6.3); });
      trait(5, () => { g.arc(x, y1 + h * 0.12, h * 0.05, 0, 6.3); }); trait(4, () => { g.moveTo(x, m - h * 0.2); g.lineTo(x, m + h * 0.2); }); };
    const barreau = (x, y1, h) => { trait(6, () => { g.moveTo(x, y1); g.lineTo(x, y1 + h); }); };
    rail(PL.rail1, 0, W, 64, volute); rail(PL.rail2, 0, W, 25.6, barreau); rail(PL.garde, 0.24 * W, 0.76 * W, 38, volute);
    {   // volets persiennés ouverts de part et d'autre de la fenêtre, et garde-corps
      const y1 = Y(PL.volets[1]) + 3, y0 = Y(PL.volets[0]) - 3, h = y0 - y1;
      for (const x of [0.03, 0.785]) { const X = x * W, l = 0.185 * W; g.fillStyle = '#e4e2dc'; g.fillRect(X, y1, l, h); g.fillStyle = '#7d7b76'; g.fillRect(X + l - 5, y1, 5, h); g.fillRect(X, y0 - 4, l, 4);
        for (const [a, b] of [[0.05, 0.47], [0.53, 0.95]]) for (let y = y1 + h * a; y < y1 + h * b; y += 9) { g.fillStyle = '#8c8a84'; g.fillRect(X + 10, y, l - 22, 4); g.fillStyle = '#f6f4ee'; g.fillRect(X + 10, y + 4, l - 22, 2); } }
      const G0 = y0 - h * 0.36; g.fillStyle = FER; g.fillRect(0.24 * W, G0, 0.52 * W, 9); g.fillRect(0.24 * W, y0 - 8, 0.52 * W, 8); for (let x = 0.25 * W; x < 0.76 * W; x += 24) barreau(x, G0, y0 - G0); }
    {   // lucarne à fronton cintré
      const y1 = Y(PL.lucarne[1]) + 2, y0 = Y(PL.lucarne[0]), h = y0 - y1; g.fillStyle = '#d6d0c2'; g.beginPath(); g.moveTo(0, y0); g.lineTo(0, y1 + h * 0.3); g.quadraticCurveTo(W / 2, y1 - h * 0.26, W, y1 + h * 0.3); g.lineTo(W, y0); g.fill();
      g.fillStyle = '#9a948a'; g.fillRect(0, y0 - 6, W, 6); const q = g.createLinearGradient(0, y1, W, y0); q.addColorStop(0, '#8fa0ac'); q.addColorStop(0.5, '#3c4650'); q.addColorStop(1, '#20262c');
      g.fillStyle = q; g.beginPath(); g.moveTo(W * 0.2, y0 - 12); g.lineTo(W * 0.2, y1 + h * 0.36); g.quadraticCurveTo(W / 2, y1 + h * 0.08, W * 0.8, y1 + h * 0.36); g.lineTo(W * 0.8, y0 - 12); g.fill(); g.fillStyle = '#e8e4da'; g.fillRect(W / 2 - 9, y1 + h * 0.2, 18, h * 0.78); g.fillRect(W * 0.2, y1 + h * 0.6, W * 0.6, 5); }
    g.fillStyle = '#fff'; g.fillRect(0, Y(0.995), W, H * 0.03);
    const t = new T3.CanvasTexture(c); t.wrapS = T3.RepeatWrapping; t.anisotropy = 8; return t;
  }
  /* usages par ville : part d'immeubles à balcons filants, à volets, à simples garde-corps ; `lucarnes` vaut pour les toits mansardés */
  const FACES = { parisse: { balcons: 0.72, volets: 0.34, garde: 0.8 }, namuse: { balcons: 0, volets: 0.3, garde: 0.18 }, _: { balcons: 0.12, volets: 0.3, garde: 0.25 } };
  const VOLETS = [0xf0eee8, 0xd9dbd8, 0xa9b4b6, 0x7f8d86, 0xc9c0ae];
  function habiller(c, S, vie, caseDe, ok) {
    const R = FACES[c.parody] || FACES._, V0 = LY.villes, BL = new T3.Color(1, 1, 1); let nb = 0, nl = 0, nv = 0;
    for (const b of S.keep) {
      if (b.h < 5.5 || !(b.ty === 0 || b.ty === 2 || b.ty === 4 || b.ty === 8) || b.A < 30) continue; const p = b.p, n = p.length, h = (k) => hs(b.cx, b.cz, 60 + k);
      const pierre = col(b.wc), dalle = pierre.clone().multiplyScalar(0.92), sous = pierre.clone().multiplyScalar(0.55), bal = h(1) < R.balcons, vol = h(2) < R.volets, gar = h(3) < R.garde, tv = col(VOLETS[Math.floor(h(4) * VOLETS.length)]), zinc = col(b.rc).multiplyScalar(0.9), motif = h(5) < 0.6 ? PL.rail1 : PL.rail2;
      for (let k = 0; k < n; k++) {
        if (b.eb[k] !== null) continue; const a = p[k], q = p[(k + 1) % n], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 3) continue;
        const nx = (q[1] - a[1]) / l, nz = -(q[0] - a[0]) / l, ux = (a[0] - q[0]) / l, uz = (a[1] - q[1]) / l, mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2; if (!ok(mx + nx, mz + nz) || vie.libre(mx + nx * 0.6, mz + nz * 0.6, nx, nz, 4) < 3) continue;
        const T = V0.baies(b, k, l), C = caseDe(mx, mz), w = l / Math.max(1, T.n), hf = b.hf, P = (t, y, o) => [q[0] + ux * t + nx * o, y, q[1] + uz * t + nz * o];
        const face = (t0, y0, t1, y1, o, cl, uv) => C.f.q(P(t0, y0, o), P(t1, y0, o), P(t1, y1, o), P(t0, y1, o), cl, uv), PN = [0.1, PL.plein[0], 0.2, PL.plein[1]];
        const hautBal = b.nf >= 6 ? 5 : b.nf - 1, filants = bal ? (b.nf >= 5 ? [2, hautBal] : b.nf >= 4 ? [2] : []) : [];
        for (let e = 1; e < b.nf; e++) { const y = b.yb + e * hf;
          if (filants.includes(e)) { const D = e === 2 ? 0.78 : 0.6, t0 = 0.12, t1 = l - 0.12, yd = y + 0.12, yr = yd + 0.98, nr = Math.max(1, Math.round((t1 - t0) / 3)); nb++;   // dalle en pierre, rive, garde-corps en fer
            face(t0, yd - 0.2, t1, yd, D, dalle, PN); if (!lw()) C.f.q(P(t0, yd, D), P(t1, yd, D), P(t1, yd, 0), P(t0, yd, 0), dalle, PN); C.f.q(P(t0, yd - 0.2, 0), P(t1, yd - 0.2, 0), P(t1, yd - 0.2, D), P(t0, yd - 0.2, D), sous, PN);
            face(t0, yd, t1, yr, D - 0.04, BL, [0, motif[0], nr, motif[1]]);
            for (const t of [t0, t1]) { C.f.q(P(t, yd, 0), P(t, yd, D - 0.04), P(t, yr, D - 0.04), P(t, yr, 0), BL, [0, motif[0], D / 3, motif[1]]); if (!lw()) C.f.q(P(t, yd - 0.2, 0), P(t, yd - 0.2, D), P(t, yd, D), P(t, yd, 0), dalle, PN); }
          } else if (T.n && vol) { face(0, y + hf * 0.21, l, y + hf * 0.8, 0.07, tv, [0, PL.volets[0], T.n, PL.volets[1]]); nv++; }
          else if (T.n && gar) face(0, y + hf * 0.21, l, y + hf * 0.21 + 0.85, 0.1, BL, [0, PL.garde[0], T.n, PL.garde[1]]);
        }
        if (b.mans && b.A >= 40 && T.n && l > 4) { const mh = V0.hautMans(b), pas = lw() && T.n > 4 ? 2 : 1, d = (y) => -1.5 * y / mh, lg = Math.min(1.25, w * 0.46), yt = b.top;   // lucarnes dans l'axe des fenêtres
          for (let i = 0; i < T.n; i += pas) { const t = (i + 0.5) * w; if (t < 1.6 || t > l - 1.6) continue; const y0 = yt + 0.35, y1 = yt + 2.2, o0 = d(0.35) + 0.04, o1 = d(2.2); nl++;
            face(t - lg / 2, y0, t + lg / 2, y1, o0, BL, [0, PL.lucarne[0], 1, PL.lucarne[1]]);
            const m = y0 + (y1 - y0) * 0.74, om = d(m - yt), P0 = P(t, y1, o0), P1 = P(t, y1, o1);
            for (const s of [-1, 1]) { const A = P(t + s * lg / 2, m, o0), B = P(t + s * lg / 2, m, om), D0 = P(t + s * lg / 2, y0, o0); if (s < 0) { C.f.q(A, P0, P1, B, zinc, PN); if (!lw()) C.f.q(D0, A, B, B, zinc, PN); } else { C.f.q(P0, A, B, P1, zinc, PN); if (!lw()) C.f.q(D0, B, A, A, zinc, PN); } } }
        }
      }
    }
    Object.assign(vie.stats, { balcons: nb, lucarnes: nl, volets: nv });
  }
  const lw = () => bas();

  /* ---------- 4. Mise en place ---------- */
  V.post = function (c, g, S) {
    const G = LY.Glb, vie = S.vie; if (!vie || !G) return;
    const lw = bas(), F = enseignes(c.parody), M = matieres(c.parody), st = vie.stats; modeles(G);
    const y0 = (x, z) => LY.villes.pose(S, x, z), ok = (x, z) => !S.inRail(x, z, 3) && !S.inTel(x, z, 2) && S.fadeAt(x, z) > 0.6 && !S.isW(x, z);
    const colle = (x, z, hx, hz, y, h, plus) => { const k = Math.floor(x / 400) + ',' + Math.floor(z / 400); let L = vie.cols.get(k); if (!L) vie.cols.set(k, (L = [])); L.push(Object.assign({ x0: x - hx, x1: x + hx, y0: y - 0.5, y1: y + h, z0: z - hz, z1: z + hz, on: true, tag: 'region' }, plus)); };

    /* carrefours : rien à moins de quelques mètres */
    const nd = new Map(), CR = new Map();
    for (const r of S.roads) if (r.cls >= 1 && r.cls <= 4) r.p.forEach((q, k) => { const e = Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2); let o = nd.get(e); if (!o) nd.set(e, (o = { x: q[0], z: q[1], n: 0, w: 0 })); o.n += k && k < r.p.length - 1 ? 2 : 1; o.w = Math.max(o.w, r.w / 2); });
    for (const o of nd.values()) if (o.n >= 3) { const k = Math.floor(o.x / 32) + ',' + Math.floor(o.z / 32); let L = CR.get(k); if (!L) CR.set(k, (L = [])); L.push(o); }
    const carref = (x, z, d) => { const i = Math.floor(x / 32), j = Math.floor(z / 32); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = CR.get((i + a) + ',' + (j + b)); if (L) for (const o of L) if (Math.hypot(o.x - x, o.z - z) < o.w + d) return true; } return false; };

    const lampes = [], arbres = [], bancs = [], bacs = [], kios = [], colon = [], autos = new Map(), bouts = [], pris = new Set();
    const place = (x, z, r) => { const k = Math.round(x / 2) + ',' + Math.round(z / 2); if (pris.has(k)) return false; for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (vie.bat(x + a, z + b) || vie.rue(x + a, z + b) === 1) return false; return true; };
    const pots = [], prend = (x, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) pris.add((Math.round(x / 2) + a) + ',' + (Math.round(z / 2) + b)); };
    const lampe = (x, z, nx, nz) => { const y = y0(x, z); lampes.push({ x, y, z, rot: Math.atan2(nz, -nx), hx: x - nx * 1.2, hz: z - nz * 1.2 }); colle(x, z, 0.16, 0.16, y, 4.6); prend(x, z); };   // la crosse avance au-dessus de la chaussée
    const T = G.CARS, pasL = lw ? 8 : 7;
    for (const r of S.roads) {
      if (r.cls < 1 || r.cls > 4) continue; const p = r.p, hw = r.w / 2, cum = [0]; for (let k = 1; k < p.length; k++) cum.push(cum[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
      const L = cum[cum.length - 1]; if (L < 8) continue; let ki = 0, li = 0;
      const en = (s) => { while (ki > 0 && cum[ki] > s) ki--; while (ki < p.length - 2 && cum[ki + 1] < s) ki++; const l = cum[ki + 1] - cum[ki] || 1, t = (s - cum[ki]) / l, a = p[ki], b = p[ki + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      const plante = r.cls <= 2 || hs(p[0][0], p[0][1], 5) > 0.35;
      for (const sd of [-1, 1]) {
        li = sd > 0 ? 2 : 2 + (pasL >> 1);   // un réverbère tous les 28 m de chaque côté, en quinconce ; si la place est prise, 4 m plus loin
        for (let i = 1; i * 4 < L - 2; i++) {
          const e = en(i * 4), nx = -e[3] * sd, nz = e[2] * sd, bx = e[0] + nx * hw, bz = e[1] + nz * hw;
          const lp = i >= li; if (!ok(bx, bz)) continue; const pont = S.brAt(bx, bz) > 0.3;
          if (lp) { const x = bx + nx * 0.6, z = bz + nz * 0.6; if (!vie.bat(x, z) && vie.rue(x, z) !== 1 && !carref(x, z, 1)) { lampe(x, z, nx, nz); li = i + pasL; continue; } }
          if (pont || carref(bx, bz, 5)) continue; const f = vie.libre(bx, bz, nx, nz, 8); if (f < 1.8) continue;
          const x = bx + nx * 0.7, z = bz + nz * 0.7; if (!place(x, z, 0.35)) continue;
          if (i % (pasL * 2) === (sd > 0 ? 3 : 3 + pasL)) { bacs.push({ x, y: y0(x, z), z, rot: Math.atan2(-nx, -nz) }); colle(x, z, 0.3, 0.3, y0(x, z), 1); prend(x, z); continue; }
          if (r.cls <= 2 && f >= 6 && i % 22 === (sd > 0 ? 9 : 20) && place(bx + nx * 2.2, bz + nz * 2.2, 1.6)) {
            const X = bx + nx * 2.2, Z = bz + nz * 2.2, k = hs(X, Z, 3) < 0.5, y = y0(X, Z); (k ? kios : colon).push({ x: X, y, z: Z, rot: Math.atan2(nx, nz) }); colle(X, Z, k ? 1.15 : 0.62, k ? 1.15 : 0.62, y, 3.4); prend(X, Z); continue; }
          if (plante && f >= 1.8 && i % (lw ? 3 : 2) === 0) { const s = Math.min(1, Math.max(0.62, (f - 0.4) / 3.6)) * (0.92 + hs(x, z, 4) * 0.16); arbres.push({ x, y: y0(x, z), z, rot: hs(x, z, 6) * 6.28, s }); colle(x, z, 0.2, 0.2, y0(x, z), 3); prend(x, z); continue; }
          if (f >= 3.4 && i % 6 === 5) { bancs.push({ x, y: y0(x, z), z, rot: Math.atan2(nx, nz) }); colle(x, z, Math.abs(nz) * 0.85 + 0.25, Math.abs(nx) * 0.85 + 0.25, y0(x, z), 0.6); prend(x, z); }
        }
        if (!r.gare) continue;
        for (let s = 7 + hs(p[0][0], sd, 7) * 3; s < L - 7; s += 5.7 + hs(s, p[0][1], 8) * 0.9) {   // file de voitures garées, avec des places vides
          if (hs(s, p[0][0], sd) > 0.74) continue; const a = en(s - 1.8), b = en(s + 1.8); if (a[2] * b[2] + a[3] * b[3] < 0.985) continue;
          const h = hw - 1.02, ax = a[0] - a[3] * sd * h, az = a[1] + a[2] * sd * h, qx = b[0] - b[3] * sd * h, qz = b[1] + b[2] * sd * h, x = (ax + qx) / 2, z = (az + qz) / 2;
          if (!ok(x, z) || S.brAt(x, z) > 0.15 || carref(x, z, 9)) continue;
          let dx = (qx - ax) / 3.6, dz = (qz - az) / 3.6; const ll = Math.hypot(dx, dz) || 1; dx /= ll; dz /= ll; const nx = -dz * sd, nz = dx * sd;
          let v = false; for (const t of [-4.5, -2.2, 0, 2.2, 4.5]) for (const o of [1.6, 3]) { const u = x + dx * t + nx * o, w = z + dz * t + nz * o; if (vie.rue(u, w) === 1 || (o < 2 && vie.bat(u, w))) v = true; } if (v) continue;
          const ty = G.pickCar(hs(x, z, 9)), id = T[ty], y = S.rh(x, z) + 0.24, sens = sd > 0 ? 1 : -1, rot = Math.atan2(dx * sens, dz * sens), it = { x, y, z, rot, id, col: [0xf2efe8, 0xd8d5ce, 0xa9a7a3, 0x5b5d60, 0x1e1e20, 0x7a1d1f, 0x24405e, 0x3c4a3a, 0xb5a488][Math.floor(hs(z, x, 10) * 9)] };
          let A = autos.get(ty); if (!A) autos.set(ty, (A = [])); A.push({ x, y, z, rot: rot - Math.PI / 2, col: it.col, s: 1 }); (LY.vehDecor = LY.vehDecor || []).push(it); bouts.push(it);
          const e = 0.72 * (Math.abs(dx) + Math.abs(dz)); for (const t of [-1.45, 0, 1.45]) colle(x + dx * t, z + dz * t, e, e, y, 1.5, { auto: it });
        }
      }
    }
    /* rues piétonnes, passages et ruelles : un lampadaire quand il y a la place, sinon une lanterne au mur */
    const cel = new Map(), caseDe = (x, z) => { const k = Math.floor(x / 64) + ',' + Math.floor(z / 64); let q = cel.get(k); if (!q) cel.set(k, (q = { b: new Tas(), v: new Tas(), e: new Tas(), s: new Tas(), f: new Tas(), x: (Math.floor(x / 64) + 0.5) * 64, z: (Math.floor(z / 64) + 0.5) * 64 })); return q; };
    const lanternes = [], FERL = col(0x24262a);
    const lanterne = (x, z, nx, nz) => {   // x, z au ras du mur ; n va du mur vers la rue
      const y = y0(x, z), C = caseDe(x, z), hx = x + nx * 0.75, hz = z + nz * 0.75, tx = -nz, tz = nx, Q = (o, t, h) => [x + nx * o + tx * t, y + h, z + nz * o + tz * t];
      C.b.q(Q(-0.9, 0, 3.92), Q(0.75, 0, 3.92), Q(0.75, 0, 3.98), Q(-0.9, 0, 3.98), FERL); C.b.q(Q(-0.9, -0.03, 3.98), Q(0.75, -0.03, 3.98), Q(0.75, 0.03, 3.98), Q(-0.9, 0.03, 3.98), FERL);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, b = a + Math.PI / 3, p = (g, r, h) => Q(0.75 + Math.cos(g) * r, Math.sin(g) * r, h); C.b.q(p(a, 0.17, 3.84), p(b, 0.17, 3.84), p(b, 0.03, 3.98), p(a, 0.03, 3.98), FERL); C.b.q(p(a, 0.1, 3.42), p(b, 0.1, 3.42), p(b, 0.15, 3.84), p(a, 0.15, 3.84), LUML); }
      lanternes.push({ x, y, z, hx, hz, hy: y + 3.66, mur: true });
    }, LUML = col(0xffe2b0);
    for (const r of S.roads) {
      if (r.cls !== 5 && r.cls !== 6) continue; const p = r.p; let s = 7, i = Math.floor(hs(p[0][0], p[0][1], 90) * 2);
      for (let k = 1; k < p.length; k++) { const a = p[k - 1], b = p[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.3) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
        for (; s < l; s += lw ? 15 : 11) { const x = a[0] + dx * s, z = a[1] + dz * s; if (!ok(x, z) || S.brAt(x, z) > 0.3 || S.isW(x, z) || vie.bat(x, z) || vie.rue(x, z) === 1) continue; const sd = i++ % 2 ? 1 : -1;
          if (lampes.some((q) => Math.abs(q.x - x) < 11 && Math.abs(q.z - z) < 11) || lanternes.some((q) => Math.abs(q.x - x) < 9 && Math.abs(q.z - z) < 9)) continue;
          let fait = false; for (const g of [sd, -sd]) { const nx = -dz * g, nz = dx * g, f = vie.libre(x, z, nx, nz, 7); if (f < 5.5 && vie.bat(x + nx * (f + 0.3), z + nz * (f + 0.3))) { let e = f - 0.4; while (e < f + 0.6 && !vie.bat(x + nx * e, z + nz * e)) e += 0.1; lanterne(x + nx * e, z + nz * e, -nx, -nz); fait = true; break; } }
          if (!fait) { const nx = -dz * sd, nz = dx * sd, e = r.w / 2 + 0.3, X = x + nx * e, Z = z + nz * e; if (r.cls === 5 && place(X, Z, 0.5) && !lampes.some((q) => Math.hypot(q.x - X, q.z - Z) < 15)) lampe(X, Z, nx, nz); } }
        s -= l; } }

    /* places : bancs, réverbères et arbres sur le pourtour */
    const dans = (P, x, z) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; return d; };
    for (const q of S.parks) { if (q.k !== 4) continue; let s = 0, i = 0;
      for (let k = 0; k < q.p.length; k++) { const a = q.p[k], b = q.p[(k + 1) % q.p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.5) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
        for (; s < l; s += 7) { i++; const X = a[0] + dx * s, Z = a[1] + dz * s; let nx = -dz, nz = dx; if (!dans(q.p, X + nx * 4, Z + nz * 4)) { nx = dz; nz = -dx; if (!dans(q.p, X + nx * 4, Z + nz * 4)) continue; }
          const x = X + nx * 4, z = Z + nz * 4; if (!ok(x, z) || !place(x, z, 1.4)) continue; const y = y0(x, z);
          if (i % 3 === 1) lampe(x, z, -nx, -nz); else if (i % 4 === 3) { bancs.push({ x, y, z, rot: Math.atan2(nx, nz) }); colle(x, z, Math.abs(nz) * 0.85 + 0.25, Math.abs(nx) * 0.85 + 0.25, y, 0.6); prend(x, z); }
          else if (i % 24 === 10) { kios.push({ x, y, z, rot: Math.atan2(nx, nz) }); colle(x, z, 1.15, 1.15, y, 3.4); prend(x, z); }
          else if (!lw || i % 8 === 2) { arbres.push({ x, y, z, rot: i, s: 0.9 }); colle(x, z, 0.2, 0.2, y, 3); prend(x, z); } }
        s -= l; } }

    /* parvis et esplanades non dessinés comme des places : arbres et bancs à distance des façades, réverbères plus au large */
    const vue = (x, z, dx, dz) => { for (let q = 0.8; q < 48; q += 0.8) { const u = x + dx * q, w = z + dz * q; if (vie.bat(u, w) || S.isW(u, w)) return false; if (vie.rue(u, w)) return true; } return false; };
    const D8 = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
    for (let i = 0; i * 8 < vie.N; i++) for (let j = 0; j * 8 < vie.N; j++) {
      const x = S.X0 + i * 8 + 6.4 + hs(i, j, 50) * 0.8, z = S.Z0 + j * 8 + 4 + hs(j, i, 51) * 0.8; if (vie.bat(x, z) || vie.rue(x, z) || S.cls8(x, z) !== 0 || !ok(x, z) || S.brAt(x, z) > 0.1 || S.hAt(x, z) - S.base > 3) continue;
      let m = 20; for (const e of D8) { m = Math.min(m, vie.libre(x, z, e[0], e[1], 20)); if (m < 4) break; } if (m < 4 || !place(x, z, 1.2)) continue; const y = y0(x, z), k = i + j * 2;
      if (k % 5 === 0) { const a = Math.floor(hs(i, j, 52) * 4) * Math.PI / 2; lampe(x, z, Math.cos(a), Math.sin(a)); }
      else if (k % 5 === 2) { bancs.push({ x, y, z, rot: 0 }); colle(x, z, 1.1, 0.4, y, 0.6);
        if (m >= 14) for (const e of [-1.9, 1.9]) if (place(x + e, z, 0.6)) { pots.push({ x: x + e, y: y0(x + e, z), z, rot: 0, s: 1 }); colle(x + e, z, 0.55, 0.55, y0(x + e, z), 0.9); } prend(x, z); }   // milieu d'une grande place : banc entre deux jardinières
      else if (m < 11 && !(lw && k % 5 === 4) && k % 5) { arbres.push({ x, y, z, rot: hs(x, z, 6) * 6.28, s: 0.85 + hs(x, z, 4) * 0.2 }); colle(x, z, 0.2, 0.2, y, 3); prend(x, z); }
    }

    /* flânerie : sur les places et les parvis, sans rue tracée, les passants suivent un maillage de 8 m à l'écart des murs et du mobilier */
    const fl = new Map(), FL = (S.flane = new Map()), kf = (i, j) => i * 1000 + j, libreF = (x, z) => { const s = S.cls8(x, z); return (s === 0 || s === 4) && !vie.bat(x, z) && !vie.rue(x, z) && !S.isW(x, z) && S.brAt(x, z) < 0.1 && Math.abs(S.hAt(x, z) - S.base) < 3 && place(x, z, 0.9); }; FL.libre = libreF;
    for (let i = 0; i * 8 < vie.N; i++) for (let j = 0; j * 8 < vie.N; j++) {
      const x = S.X0 + i * 8 + 1.5 + hs(i, j, 60) * 2, z = S.Z0 + j * 8 + hs(j, i, 61) * 2; if (!libreF(x, z) || !ok(x, z)) continue; let m = 20; for (const e of D8) { m = Math.min(m, vie.libre(x, z, e[0], e[1], 8)); if (m < 6) break; } if (m >= 6) fl.set(kf(i, j), { p: [x, z], n: [] }); }
    for (const [k, a] of fl) for (const dk of [1000, 1, 1001, 999]) { const b = fl.get(k + dk); if (!b) continue; let bon = true; for (let t = 0.1; t < 1 && bon; t += 0.1) bon = libreF(a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t); if (bon) { a.n.push(b); b.n.push(a); } }
    for (const a of fl.values()) if (a.n.length > 1) for (const b of a.n) if (b.n.length > 1 && (a.p[0] < b.p[0] || a.p[0] === b.p[0] && a.p[1] < b.p[1])) { const q = Math.floor(a.p[0] / 64) + ',' + Math.floor(a.p[1] / 64); let L = FL.get(q); if (!L) FL.set(q, (L = [])); L.push({ cls: 5, w: 4, fl: 1, p: [a.p, b.p] }); }

    /* devantures : façade libre à moins de 12 m d'une rue, pas sur les maisons ni les entrepôts */
    const tables = [], paras = [[], [], []], BL = col(0xffffff); let nb = 0;
    for (const b of S.keep) {
      if (b.h < 5.5 || !(b.ty === 0 || b.ty === 2 || b.ty === 4) || b.A < 30) continue; const p = b.p, n = p.length;
      for (let k = 0; k < n; k++) {
        if (b.eb[k] !== null) continue; const a = p[k], q = p[(k + 1) % n], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 4.2) continue;
        const nx = (q[1] - a[1]) / l, nz = -(q[0] - a[0]) / l, mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2; if (!ok(mx + nx, mz + nz)) continue;
        let d = 0, cd = 0; for (let s = 0.8; s <= 12; s += 0.8) { const x = mx + nx * s, z = mz + nz * s; if (vie.bat(x, z) || S.isW(x, z)) break; if ((cd = vie.rue(x, z))) { d = s; break; } }
        if (!d) {   // façade sur une place ou un parvis : le sol est pavé et une rue se voit par-dessus ; une cour fermée n'a pas de commerce
          const sol = S.cls8(mx + nx * 6, mz + nz * 6); if (sol !== 4 && !(sol === 0 && vie.libre(mx, mz, nx, nz, 12) > 11 && [-0.7, 0, 0.7].some((g) => vue(mx, mz, nx * Math.cos(g) - nz * Math.sin(g), nx * Math.sin(g) + nz * Math.cos(g))))) continue; d = 9; cd = 2; }
        if (hs(b.cx, b.cz, 21) > (cd === 2 ? 0.98 : d < 6 ? 0.86 : 0.72)) continue;
        if (vie.bat(a[0] + (q[0] - a[0]) * 0.12 + nx * 1.6, a[1] + (q[1] - a[1]) * 0.12 + nz * 1.6) || vie.bat(a[0] + (q[0] - a[0]) * 0.88 + nx * 1.6, a[1] + (q[1] - a[1]) * 0.88 + nz * 1.6)) continue;
        const morc = b.porte === k ? [[0.1, l / 2 - 1.3], [l / 2 + 1.3, l - 0.1]] : [[0.1, l - 0.1]];
        for (const [t0, t1] of morc) { const m = Math.max(1, Math.round((t1 - t0) / 5.4)), w = (t1 - t0) / m; if (w < 2.4) continue;
          for (let i = 0; i < m; i++) { const o = l - t0 - w * i, ox = a[0] + (q[0] - a[0]) * o / l, oz = a[1] + (q[1] - a[1]) * o / l; boutique(b, ox, oz, (a[0] - q[0]) / l, (a[1] - q[1]) / l, nx, nz, w, d, cd); } }
      }
    }
    /* hauteur d'une nappe de lumière : au ras du revêtement le plus haut dessous (pavé 0,16 m, chaussée 0,24 m), pour ne pas éclairer les chaussures par-dessus */
    function ras(L) { return 0.015 + Math.max(0.05, ...L.map(([x, z]) => LY.villes.leve(S, x, z))); }
    function boutique(b, ox, oz, ux, uz, nx, nz, w, d, cd) {   // repère : t vers la droite vu de la rue, y depuis le sol, o vers la rue
      const cx = ox + ux * w / 2, cz = oz + uz * w / 2, h0 = S.hAt(ox + nx, oz + nz), h1 = S.hAt(ox + ux * w + nx, oz + uz * w + nz); if (Math.abs(h0 - h1) > 0.9) return;
      const Y = Math.max(b.yb, h0, h1, S.hAt(cx + nx * 0.8, cz + nz * 0.8)) + 0.1, C = caseDe(cx, cz), h = (n) => hs(Math.round(cx * 3), Math.round(cz * 3), n), id = Math.floor(h(1) * F.n), bo = F.F.bois[id % F.F.bois.length];
      const jh = (h(6) - 0.5) * 0.6, tard = id < 8 && h(7) < 0.45, hor = id < 8 ? tard ? [7.5 + jh, 26 + jh] : [11 + jh, 23.2 + jh] : id === 8 ? [6.5, 19.5 + jh] : id === 11 ? h(7) < 0.2 ? [0, 48] : [8.7 + jh, 20 + jh] : [9.2 + jh, 19.2 + jh], HO = { r: hor[0] / 24, g: hor[1] / 24, b: h(8) < 0.45 ? 1 : 0 };
      if (id < 8) (vie.ouverts = vie.ouverts || []).push([cx + nx * 2, cz + nz * 2, tard ? 1 : 0.7, nx, nz, w]);   // lieux du soir : bars jusqu'à 2 h, restaurants jusqu'à 23 h
      const K = col(bo[0]).convertSRGBToLinear(), K2 = K.clone().lerp(BL, 0.12), K3 = K.clone().multiplyScalar(0.55), OR = col(0xb89a50), P = (t, y, o) => [ox + ux * t + nx * o, Y + y, oz + uz * t + nz * o]; nb++; (vie.vitrines = vie.vitrines || []).push([cx, cz, nx, nz, w, d]);
      const face = (t0, y0, t1, y1, o, k, T, uv) => (T || C.b).q(P(t0, y0, o), P(t1, y0, o), P(t1, y1, o), P(t0, y1, o), k, uv);
      const boite = (t0, y0, t1, y1, o0, o1, k, dess) => { face(t0, y0, t1, y1, o1, k); C.b.q(P(t0, y0, o0), P(t0, y0, o1), P(t0, y1, o1), P(t0, y1, o0), k); C.b.q(P(t1, y0, o1), P(t1, y0, o0), P(t1, y1, o0), P(t1, y1, o1), k); if (dess !== 1) C.b.q(P(t0, y1, o1), P(t1, y1, o1), P(t1, y1, o0), P(t0, y1, o0), k); if (dess) C.b.q(P(t0, y0, o0), P(t1, y0, o0), P(t1, y0, o1), P(t0, y0, o1), k); };
      face(0, -0.9, w, 3.6, 0.05, K3); boite(0, -0.9, 0.2, 2.9, 0.05, 0.2, K, 1); boite(w - 0.2, -0.9, w, 2.9, 0.05, 0.2, K, 1);   // fond et piliers
      boite(0, 2.9, w, 3.52, 0.05, 0.26, K, 1); boite(-0.03, 3.52, w + 0.03, 3.62, 0.05, 0.4, K2, 2);   // bandeau et corniche
      const dr = h(2) < 0.5, dt = dr ? w - 1.24 : 0.24, v0 = dr ? 0.24 : 1.36, v1 = dr ? w - 1.36 : w - 0.24, wi = M.A.win(Math.floor(h(3) * 16)), lu = wi[2] - wi[0], lv = wi[3] - wi[1];
      const vitre = (t0, y0, t1, y1, o, f0) => { const la = Math.min(1, (t1 - t0) / 4.4), u0 = wi[0] + lu * Math.min(1 - la, f0); face(t0, y0, t1, y1, o, HO, C.v, [u0 + 0.002, wi[1] + lv * Math.max(0.01, (y0 - 0.45) / 2.2), u0 + lu * la - 0.002, wi[1] + lv * Math.min(0.99, (y1 - 0.45) / 2.2)]); };
      boite(v0, -0.9, v1, 0.45, 0.05, 0.17, K, 0); vitre(v0, 0.45, v1, 2.65, 0.1, 0); boite(v0, 2.6, v1, 2.72, 0.05, 0.17, K2, 1);   // allège, vitrine, traverse
      const mu = Math.max(1, Math.round((v1 - v0) / 1.7)); for (let i = 1; i < mu; i++) { const t = v0 + (v1 - v0) * i / mu; boite(t - 0.035, 0.45, t + 0.035, 2.62, 0.1, 0.16, K2, 0); }
      boite(dt - 0.02, -0.9, dt + 1.02, 0.06, 0.05, 0.3, col(0x6a665e), 0); vitre(dt + 0.12, 0.45, dt + 0.88, 2.2, 0.12, 0.35); vitre(dt + 0.04, 2.42, dt + 0.96, 2.8, 0.1, 0.5);   // seuil, porte vitrée, imposte
      boite(dt + 0.02, 0.06, dt + 0.12, 2.32, 0.05, 0.15, K2, 0); boite(dt + 0.88, 0.06, dt + 0.98, 2.32, 0.05, 0.15, K2, 0); boite(dt + 0.12, 0.06, dt + 0.88, 0.47, 0.05, 0.15, K2, 0); boite(dt + 0.12, 2.2, dt + 0.88, 2.32, 0.05, 0.15, K2, 1); boite(dt + (dr ? 0.8 : 0.13), 0.95, dt + (dr ? 0.86 : 0.19), 1.45, 0.15, 0.2, OR, 0);
      const sw = Math.min(w - 0.3, 4.2), sh = Math.min(0.56, sw * 0.156), ym = 3.21; face(w / 2 - sw / 2, ym - sh / 2, w / 2 + sw / 2, ym + sh / 2, 0.275, HO, C.e, F.uv(id));   // enseigne
      const cafe = id < 8, prof = cd === 2 ? 1.1 : Math.min(1.35, d - 1.0), store = prof > 0.7 && (cafe ? h(4) < 0.85 : h(4) < 0.45);
      if (store) { const s2 = F.F.stores[Math.floor(h(5) * F.F.stores.length)], n = Math.round((v1 - v0) / (lw ? 0.8 : 0.45)), z = lw ? 2 : 5, t0 = cafe ? 0.1 : v0, t1 = cafe ? w - 0.1 : v1, D = prof + (cafe ? 0.35 : 0), cou = s2.map((q) => col(q).convertSRGBToLinear());   // toile cintrée à rayures et lambrequin
        const pr = (i) => { const a = i / z * Math.PI / 2; return [0.27 + D * Math.sin(a), 2.9 - 0.62 * (1 - Math.cos(a))]; };
        for (let i = 0; i < n; i++) { const a = t0 + (t1 - t0) * i / n, e = t0 + (t1 - t0) * (i + 1) / n, k = cou[i & 1]; for (let j = 0; j < z; j++) { const A = pr(j), B = pr(j + 1); C.b.q(P(a, B[1], B[0]), P(e, B[1], B[0]), P(e, A[1], A[0]), P(a, A[1], A[0]), k); } const q = pr(z); face(a, q[1] - 0.2, e, q[1], q[0], k); } }
      { const e = 2.6, R = (t, o) => { const x = ox + ux * t + nx * o, z = oz + uz * t + nz * o; return [x, Math.max(S.hAt(x, z) + 0.05, S.rh(x, z) + ep), z]; }; const ep = ras([[1, 1], [w / 2, 1.5], [w - 1, 1], [w / 2, 3], [w / 2, 5]].map(([t, o]) => [ox + ux * t + nx * o, oz + uz * t + nz * o])); C.s.q(R(w + 1.6, 0.1), R(-1.6, 0.1), R(-1.6, 0.1 + e * 2), R(w + 1.6, 0.1 + e * 2), HO, [0, 0.5, 1, 1]); }   // lumière de la vitrine au sol : vive au pied du mur, éteinte sur les côtés et vers la rue
      /* terrasse */
      const large = cd === 2 ? (d + 2.4 >= 3 ? 3.4 : 0) : d; if (!cafe || large < 3.3) return;
      const rangs = large >= 6.5 && !lw ? 2 : 1, nt = Math.floor((w - 0.5) / 2.05), yt = (x, z) => Math.max(S.hAt(x, z) + 0.02, y0(x, z));
      for (let j = 0; j < rangs; j++) for (let i = 0; i < nt; i++) { const t = (w - (nt - 1) * 2.05) / 2 + i * 2.05, o = 0.95 + j * 1.5; if (j === 0 && Math.abs(t - dt - 0.5) < 1.1) continue;
        const x = ox + ux * t + nx * o, z = oz + uz * t + nz * o; if (vie.bat(x + nx * 0.5, z + nz * 0.5) || vie.rue(x + nx * 0.6, z + nz * 0.6) === 1 || !place(x, z, 0.4)) continue; const y = yt(x, z);
        tables.push({ x, y, z, rot: Math.atan2(-uz, ux) }); colle(x, z, Math.abs(ux) * 0.85 + 0.25, Math.abs(uz) * 0.85 + 0.25, y, 0.95);
        for (const s of [-1, 1]) if (hs(x, z, 30 + s) < 0.7) vie.sieges.push({ x: x + ux * 0.72 * s, y, z: z + uz * 0.72 * s, yaw: Math.atan2(-ux * s, -uz * s), g: Math.floor(hs(z, x, 40 + s) * 997), hor });
        if (j === rangs - 1 && (!store || j) && i % 2 === 0) paras[id % 3].push({ x: x + nx * 0.45, y, z: z + nz * 0.45, rot: 0 }); }
      if (nt > 1 && !lw) for (const t of [0.45, w - 0.45]) { const x = ox + ux * t + nx * (1 + rangs * 0.9), z = oz + uz * t + nz * (1 + rangs * 0.9); if (vie.rue(x + nx * 0.5, z + nz * 0.5) !== 1 && !vie.bat(x, z)) { pots.push({ x, y: yt(x, z), z, rot: Math.atan2(nx, nz), s: 0.8 }); colle(x, z, 0.5, 0.5, yt(x, z), 0.9); } }
    }

    habiller(c, S, vie, caseDe, ok);

    /* rassemblement en maillages */
    const loin = lw ? 110 : 240, prop = (n) => G.prop && G.prop(n), pose = (n, L, f, o) => { if (!L.length) return; const m = prop(n) || n; if (G.models[m]) g.add(G.place(m, L, Object.assign({ cell: 48, far: f }, prop(n + '_l') ? { lo: prop(n + '_l') } : null, o))); };
    /* lumière des lanternes sur les vraies façades voisines (celle qui les porte, celle d'en face, les retours d'angle) : sans elle, une ruelle est noire la nuit */
    if (lanternes.length) { const M8 = new Map(), c8 = (x, z) => Math.floor(x / 8) + ',' + Math.floor(z / 8), pres = new Set(); for (const L of lanternes) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) pres.add(c8(L.hx + i * 8, L.hz + j * 8));
      for (const b of S.keep) { const p = b.p; for (let k = 0; k < p.length; k++) { if (b.eb[k] !== null) continue; const a = p[k], q = p[(k + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.4) continue; const e = { a, l, ux: (q[0] - a[0]) / l, uz: (q[1] - a[1]) / l, h: b.h }, vu = new Set(); for (let t = 0; t < l + 2; t += 2) { const u = Math.min(t, l), kk = c8(a[0] + e.ux * u, a[1] + e.uz * u); if (!pres.has(kk) || vu.has(kk)) continue; vu.add(kk); let T = M8.get(kk); if (!T) M8.set(kk, (T = [])); T.push(e); } } }
      for (const L of lanternes) { const F = new Set(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const e of M8.get(c8(L.hx + i * 8, L.hz + j * 8)) || []) F.add(e);
        for (const e of F) { const nx = e.uz, nz = -e.ux, dx = L.hx - e.a[0], dz = L.hz - e.a[1], d = dx * nx + dz * nz; if (d < 0.15 || d > 7) continue; const t = dx * e.ux + dz * e.uz, R = 3.8 + d * 0.35, t0 = Math.max(0, t - R), t1 = Math.min(e.l, t + R); if (t1 - t0 < 0.3) continue;
          const m = Math.min(e.l, Math.max(0, t)), X = e.a[0] + e.ux * m + nx * 0.8, Z = e.a[1] + e.uz * m + nz * 0.8; if (d > 1.6 && vie.bat((X + L.hx) / 2, (Z + L.hz) / 2)) continue;   // un autre bâtiment entre les deux
          const h = Math.min(6.6, e.h), P = (t, h) => [e.a[0] + e.ux * t + nx * 0.06, L.y + h, e.a[1] + e.uz * t + nz * 0.06], u = (q) => 0.5 + (q - t) / (2 * R); caseDe(L.hx, L.hz).s.q(P(t1, 0.02), P(t0, 0.02), P(t0, h), P(t1, h), TOUJOURS, [u(t1), 0.02, u(t0), 0.02 + 0.98 * h / 6.6]); } } }
    for (const L of [...lampes, ...lanternes]) { const R = L.hy ? 6.5 : 12, C = caseDe(L.hx, L.hz), ep = ras([[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5], [4, 4], [-4, 4], [4, -4], [-4, -4]].map(([a, b]) => [L.hx + a, L.hz + b])), H = (a, b) => { const x = L.hx + a * R, z = L.hz + b * R; return [x, S.rh(x, z) + (!L.mur ? ep : ras([[x, z], [x + 1.6, z], [x - 1.6, z], [x, z + 1.6], [x, z - 1.6]])), z]; }; const n = lw ? 4 : 6; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i / n, b = j / n, A = (i + 1) / n, B = (j + 1) / n, h = (u, v) => H(u * 2 - 1, v * 2 - 1); C.s.q(h(a, b), h(a, B), h(A, B), h(A, b), FLAQUE, [b, a, B, A]); } }
    for (const C of cel.values()) { const gr = new T3.Group(); gr.name = 'vie-cellule'; const mb = C.b.maille(M.bois), mv = C.v.maille(M.vitre), me = C.e.maille(M['e_' + c.parody]), ms = C.s.maille(M.sol), mf = C.f.maille(M.face); if (mb) { mb.receiveShadow = true; mb.castShadow = !lw; } if (mf) { mf.receiveShadow = true; mf.name = 'vie-facade'; } for (const m of [mb, mv, me, ms, mf]) if (m) gr.add(m); gr.userData = { x: C.x, z: C.z, sol: ms, proche: [mb, mv, me, ms].filter(Boolean), tris: (C.b.p.length + C.f.p.length) / 9 }; if (ms) ms.renderOrder = 3; gr.visible = false; g.add(gr); vie.cellules.push(gr); }
    pose('lampadaire', lampes.map((l) => ({ x: l.x, y: l.y, z: l.z, rot: l.rot, s: 1.2 })), lw ? 95 : 260, { shadow: !lw }); pose('banc', bancs, lw ? 60 : 130); pose('poubelle', bacs, lw ? 50 : 110);
    pose('tilleul', arbres, lw ? 100 : 280, { wind: true }); pose('jardiniere', pots, 90); pose('vie-kiosque', kios, lw ? 110 : 260); pose('vie-colonne', colon, lw ? 110 : 260); pose('vie-table', tables, lw ? 40 : 90, { shadow: !lw }); paras.forEach((L, i) => pose('vie-parasol' + i, L, lw ? 70 : 160));
    const parc = new Map(), mp = new T3.Matrix4(); vie.parc = { g, L: [], pres: new Map(), x: 1e9, z: 1e9 };   // voitures garées : la plus proche reçoit le modèle détaillé (vraies jantes)
    for (const [t, L] of autos) { const a = G.place(G.car(t, lw ? 2 : 1), L, { cell: 48, far: lw ? 55 : 220, shiny: true, lo: G.car(t, 2), shadow: !lw }); g.add(a);
      a.traverse((im) => { if (im.isInstancedMesh) for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, mp); const k = mp.elements[12] + '|' + mp.elements[14]; let u = parc.get(k); if (!u) parc.set(k, (u = [])); u.push({ im, i }); } });
      for (const it of L) vie.parc.L.push({ it, t, im: parc.get(Math.fround(it.x) + '|' + Math.fround(it.z)) || [] }); }
    if (lampes.length) { const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute([...lampes.map((l) => [l.hx, l.y + 4.72, l.hz]), ...lanternes.map((l) => [l.hx, l.hy, l.hz])].flat(), 3)); q.computeBoundingSphere(); vie.halo = new T3.Points(q, M.halo); vie.halo.renderOrder = 4; g.add(vie.halo); }
    /* ombre de contact : une tache douce posée sous chaque meuble, toute la ville en un seul dessin (le téléphone n'a pas d'ombres portées ici) */
    { const P = [], U = [], I = [], tache = (o, a, b) => { const c0 = Math.cos(o.rot || 0), s0 = Math.sin(o.rot || 0), n = P.length / 3; for (const [u, v] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) { P.push(o.x + u * a * c0 + v * b * s0, o.y + 0.025, o.z - u * a * s0 + v * b * c0); U.push((u + 1) / 2, (v + 1) / 2); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
      for (const [L, a, b] of [[bancs, 1.25, 0.62], [pots, 0.95, 0.95], [bacs, 0.5, 0.5], [arbres, 0.75, 0.75], [lampes, 0.42, 0.42], [kios, 1.9, 1.9], [colon, 1.05, 1.05], [tables, 1.35, 0.75]]) for (const o of L) tache(o, a, b);
      if (P.length) { const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new T3.Float32BufferAttribute(U, 2)); q.setIndex(I); q.index.setUsage(T3.DynamicDrawUsage); q.setDrawRange(0, 0); const m = new T3.Mesh(q, M.ombre); vie.ombres = { q, P, x: 1e9, z: 0 }; m.name = 'vie-ombres'; m.renderOrder = 2; m.frustumCulled = false; g.add(m); } }
    S.lamps = lampes; vie.autos = bouts; vie.poses = { bancs, pots, bacs, arbres, lampes, kios, colon, tables };
    Object.assign(st, { boutiques: nb, tables: tables.length, sieges: vie.sieges.length, arbres: arbres.length, bancs: bancs.length, lampes: lampes.length, lanternes: lanternes.length, corbeilles: bacs.length, kiosques: kios.length, colonnes: colon.length, garees: bouts.length });
  };

  /* ---------- 5. À chaque image : jour et nuit, portée, clients assis près du joueur ---------- */
  const POOL = []; let tC = 0, nuitVue = -1;
  const m0 = new T3.Matrix4().makeScale(0, 0, 0), m1 = new T3.Matrix4(), q1 = new T3.Quaternion(), v1 = new T3.Vector3(), v2 = new T3.Vector3(1, 1, 1), AXE = new T3.Vector3(0, 1, 0);
  /* Jantes à branches : les modèles de niveau 1 ont un disque uni. On retrouve les quatre disques (un même gris, 66 sommets par roue)
     et on pose devant un rond de 16 triangles qui porte une jante dessinée. */
  const JANTES = {}; let matJante = null;
  function dessinJante() {
    const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), R = N / 2; g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, N, N); g.translate(R, R);
    g.fillStyle = '#2b2c30'; g.beginPath(); g.arc(0, 0, R * 0.62, 0, 7); g.fill();   // disque de frein, au fond
    g.fillStyle = '#0b0b0d'; g.beginPath(); g.arc(0, 0, R * 0.34, 0, 7); g.fill();
    const m = g.createLinearGradient(-R, -R, R, R); m.addColorStop(0, '#e9ebee'); m.addColorStop(0.5, '#a4a8ae'); m.addColorStop(1, '#6f7379');
    g.fillStyle = g.strokeStyle = m; g.lineCap = 'round';
    for (let k = 0; k < 5; k++) { g.save(); g.rotate(k * Math.PI * 2 / 5); for (const d of [-1, 1]) { g.lineWidth = R * 0.12; g.beginPath(); g.moveTo(d * R * 0.09, -R * 0.12); g.lineTo(d * R * 0.2, -R * 0.88); g.stroke(); } g.restore(); }
    g.lineWidth = R * 0.12; g.beginPath(); g.arc(0, 0, R * 0.92, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, R * 0.24, 0, 7); g.fill();
    g.fillStyle = '#26272b'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(Math.cos(k * 1.2566) * R * 0.165, Math.sin(k * 1.2566) * R * 0.165, R * 0.03, 0, 7); g.fill(); } g.beginPath(); g.arc(0, 0, R * 0.08, 0, 7); g.fill();
    const t = new T3.CanvasTexture(cv); t.generateMipmaps = true; t.anisotropy = 4; return t;
  }
  function jantes(nom, grp) {
    if (JANTES[nom] !== undefined) return JANTES[nom]; let out = null;
    grp.traverse((k) => {
      const at = k.isMesh && k.geometry.attributes; if (out || !at || !at.color || !at.position) return; const P = at.position, C = at.color, H = {};
      for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 0.85) continue; const q = [C.getX(i), C.getY(i), C.getZ(i)].map((v) => v.toFixed(2)).join(); (H[q] = H[q] || []).push(i); }
      for (const q in H) {
        const I = H[q], B = [0, 1, 2, 3].map(() => ({ n: 0, x0: 9, x1: -9, y0: 9, y1: -9, z: 0 })); if (I.length < 200 || I.length > 300) continue;
        for (const i of I) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), b = B[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)]; b.n++; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); if (Math.abs(z) > Math.abs(b.z)) b.z = z; }
        if (!B.every((b) => b.n === I.length / 4 && b.x1 - b.x0 > 0.35 && b.x1 - b.x0 < 0.8 && Math.abs((b.x1 - b.x0) - (b.y1 - b.y0)) < 0.08)) continue;   // quatre ronds, sinon ce ne sont pas des roues
        const p = [], n = [], u = [], ix = [], K = 16;
        for (const b of B) { const s = Math.sign(b.z), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, r = (b.y1 - b.y0) / 2, o = p.length / 3; p.push(cx, cy, b.z + s * 0.012); n.push(0, 0, s); u.push(0.5, 0.5);
          for (let k = 0; k <= K; k++) { const a = k / K * Math.PI * 2, c = Math.cos(a), e = Math.sin(a); p.push(cx + c * r, cy + e * r, b.z + s * 0.012); n.push(0, 0, s); u.push(0.5 + c * 0.49, 0.5 + e * 0.49); if (k < K) s > 0 ? ix.push(o, o + 1 + k, o + 2 + k) : ix.push(o, o + 2 + k, o + 1 + k); } }
        out = new T3.BufferGeometry(); out.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); out.setAttribute('normal', new T3.Float32BufferAttribute(n, 3)); out.setAttribute('uv', new T3.Float32BufferAttribute(u, 2)); out.setIndex(ix); break;
      }
    });
    return JANTES[nom] = out;
  }
  function autosPres(o, x, z) {
    if (!o || Math.hypot(o.x - x, o.z - z) < 1.5) return; o.x = x; o.z = z; const lb = bas(), R = lb ? 15 : 24;
    const V = o.L.filter((a) => Math.abs(a.it.x - x) < R && Math.abs(a.it.z - z) < R && a.im.length).sort((a, b) => Math.hypot(a.it.x - x, a.it.z - z) - Math.hypot(b.it.x - x, b.it.z - z)).slice(0, 4);
    const met = (a, vu) => { v1.set(a.it.x, a.it.y, a.it.z); m1.compose(v1, q1.setFromAxisAngle(AXE, a.it.rot), v2); if (!vu) m1.multiply(m0); for (const { im, i } of a.im) { im.setMatrixAt(i, m1); im.instanceMatrix.needsUpdate = true; } };
    for (const [a, m] of o.pres) if (!V.includes(a)) { met(a, true); o.g.remove(m); m.traverse((k) => k.isInstancedMesh && k.dispose()); o.pres.delete(a); }
    for (const a of V) if (!o.pres.has(a)) { const m = LY.Glb.place(LY.Glb.car(a.t, lb ? 1 : 0), [a.it], { shiny: true, shadow: !lb }); m.name = 'vie-auto-proche'; o.g.add(m); const jg = lb && jantes(a.t, m);
      if (jg) { matJante = matJante || new T3.MeshLambertMaterial({ map: dessinJante() }); const j = new T3.Mesh(jg, matJante); j.name = 'vie-jante'; j.position.set(a.it.x, a.it.y, a.it.z); j.rotation.y = a.it.rot; m.add(j); } o.pres.set(a, m); met(a, false); }
  }
  function ombresPres(o, x, z, R) {   // seules les taches proches sont envoyées à la carte graphique
    if (!o || Math.hypot(o.x - x, o.z - z) < R * 0.15) return; o.x = x; o.z = z; const I = o.q.index, A = I.array, P = o.P; let k = 0;
    for (let n = 0; n * 3 < P.length; n += 4) { const e = P[n * 3] - x, f = P[n * 3 + 2] - z; if (e * e + f * f > R * R) continue; A[k++] = n; A[k++] = n + 1; A[k++] = n + 2; A[k++] = n; A[k++] = n + 2; A[k++] = n + 3; }
    I.needsUpdate = true; o.q.setDrawRange(0, k);
  }
  V.update = function (c, P, dt, T, scene) {
    const S = c.osm, vie = S && S.vie; if (!vie || !vie.cellules.length) return; const n = LY.uNuit.value, A = MAT.A;
    if (Math.abs(n - nuitVue) > 0.01) { nuitVue = n; const t = n > 0.5 ? A.texNuit : A.tex; if (MAT.vitre.map !== t) { MAT.vitre.map = t; } MAT.vitre.color.setRGB(0.62 + 0.38 * n, 0.62 + 0.1 * n, 0.62 - 0.18 * n); MAT['e_' + c.parody].color.setScalar(0.78 - 0.06 * n); MAT.sol.opacity = 0.5 * n; MAT.ombre.opacity = 0.6 - 0.25 * n; MAT.halo.opacity = 0.75 * n; }
    const hr = LY.heure == null ? 12 : LY.heure;
    MAT.uBois.value = n * (hr > 6.3 && hr < 18.8 ? 1 : hr >= 18.8 && hr < 20 ? 1 - 0.6 * (hr - 18.8) / 1.2 : 0.4);
    LY.uVille.value = n; if (vie.halo) vie.halo.visible = n > 0.05;
    if ((tC -= dt) < 0) { tC = 0.35; const D = (bas() ? 75 * Math.sqrt(LY.gfx.budgetK || 1) : 260) + 45; ombresPres(vie.ombres, P.pos.x, P.pos.z, bas() ? 70 : 150); autosPres(vie.parc, P.pos.x, P.pos.z); for (const q of vie.cellules) { const u = q.userData; const d = Math.hypot(u.x - P.pos.x, u.z - P.pos.z); q.visible = d < D * (bas() ? 1.15 : 1.5); for (const m of u.proche) m.visible = d < D; if (u.sol) u.sol.visible = d < D && n > 0.05; } clients(vie, P, scene); }
    for (const q of POOL) if (q.s) {   // pose assise, refaite quand le modèle détaillé arrive
      const viv = !!(q.c.gltf && q.c.gltf.viv); if (!q.lie || q.viv !== viv) { q.lie = true; q.viv = viv; LY.Postures.freeze(q.c, 'assis', { x: q.s.x, y: q.s.y + 0.56, z: q.s.z, yaw: q.s.yaw, floor: q.s.y }); q.tr = q.ph; } else if ((q.tr -= dt) < 0) { q.tr = 0.6; if (LY.retarget) LY.retarget(q.c); }
    }
  };
  function clients(vie, P, scene) {
    if (!LY.makeCharacter || !LY.Postures || !scene) return; const max = bas() ? 5 : 18, port = bas() ? 28 : 50;
    const hr = LY.heure == null ? 12 : LY.heure, occ = LY.rythme('terrasse', hr);
    const pr = vie.sieges.filter((s) => (s.pris || s.g / 997 < occ) && (!s.hor || LY.ouvert(s.hor[0], s.hor[1], hr)) && Math.abs(s.x - P.pos.x) < port && Math.abs(s.z - P.pos.z) < port).map((s) => [Math.hypot(s.x - P.pos.x, s.z - P.pos.z), s]).filter((a) => a[0] < port).sort((a, b) => a[0] - b[0]).slice(0, max).map((a) => a[1]);
    for (const q of POOL) if (q.s && !pr.includes(q.s)) { q.s.pris = null; q.s = null; q.c.root.visible = false; }
    let cree = 0;
    for (const s of pr) { if (s.pris) continue; let q = POOL.find((o) => !o.s);
      if (!q) { if (POOL.length >= max || cree++) continue; const i = POOL.length, f = i % 2 === 0, k = [0xe8b890, 0xc58a62, 0x8a5a3c, 0xf0c8a4, 0xa8734e][i % 5], ch = LY.makeCharacter({ variant: f ? [10, 11, 5, 4][(i >> 1) % 4] : [1, 9, 2, 8, 0, 3][(i >> 1) % 6], female: f, skin: k, top: [0x3b5d7a, 0xb0413a, 0xe6dfd0, 0x4b6a4a, 0xc99a4a][i % 5], pants: [0x2c3440, 0x5a4a3a, 0x3a3a3e][i % 3], hair: [0x2a1c14, 0x5a3820, 0x14110f, 0xa8773e][i % 4], shadow: !bas(), shoes: 0x2a2420 });
        ch.root.rotation.order = 'YXZ'; scene.add(ch.root); q = { c: ch, ph: (i * 0.37) % 0.6 }; POOL.push(q); }
      q.s = s; s.pris = q; q.lie = false; q.c.root.visible = true; }
  }
  V.vider = () => { LY.uVille.value = 0; for (const q of POOL) if (q.s) { q.s.pris = null; q.s = null; q.c.root.visible = false; } };
  V.clients = () => POOL.filter((q) => q.s).length;
})();
