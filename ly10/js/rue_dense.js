/* LY10 — Rue dense : devantures (vitrines, enseignes, stores, néons en drapeau), câbles et guirlandes, lampes-globes, étals,
   reflets sur sol mouillé, foule GLB animée (groupes, traversées aux feux) et trafic GLB réglé par des feux cohérents.
   Générique : toute ville à grille orthogonale l'utilise via LY.RueDense.create({...}). Noms et enseignes inventés. */
(function () {
  'use strict';
  const LY = window.LY = window.LY || {};
  const TAU = Math.PI * 2;
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

  /* ---------- Atlas d'enseignes et de vitrines (canvas, partagé par toutes les villes) ---------- */
  const SIGNS = ['Café Brasero', 'Chez Maëlle', 'Le Comptoir Roux', 'Bazar Soleil', 'Ramen Ardent', "Fleurs d'Ocre", 'Librairie Sable', 'Ciné Lumen',
    'Hôtel Cannelle', 'Pâtisserie Brune', 'Laverie 24h', 'Barbier Aldo', 'Épices Kéra', 'Bar Le Phare', 'Night Market', 'Taqueria Sol'];
  const BLADES = ['BAR', 'HÔTEL', 'RAMEN', 'CAFÉ', 'CINÉ', 'JAZZ', 'THÉ', 'TABAC', 'NUIT', 'GRILL', 'OPEN', 'DÉLICES', 'SOUPE', 'CLUB', 'MOKA', 'FOUR'];
  const SIGN_BG = ['#2a120a', '#4a1a10', '#1d4650', '#1a1410', '#6a2a14', '#3a2014', '#24402c', '#5a1e1a'];
  const SIGN_FG = ['#ffcf7a', '#ffe8c0', '#f2f0e2', '#ffb070', '#ffe0a0', '#ffc890', '#f0e6c4', '#ffd890'];
  const NEON = ['#ff8a3c', '#ffcf6a', '#ff5a3a', '#ff7aa0', '#ffe0a0', '#ff6a2a', '#ffb347', '#ff9070'];
  let atlas = null;
  function makeAtlas() {
    if (atlas) return atlas;
    const S = LY.gfx && LY.gfx.lod >= 2 ? 2 : 1;   // enseignes nettes de près sur PC
    const c = document.createElement('canvas'); c.width = c.height = 1024 * S; const x = c.getContext('2d'); x.scale(S, S);
    x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024);
    // enseignes horizontales 256×64 (4×4) : y 0..256
    SIGNS.forEach((t, i) => {
      const cx = (i % 4) * 256, cy = ((i / 4) | 0) * 64, k = i % SIGN_BG.length;
      x.fillStyle = SIGN_BG[k]; x.fillRect(cx + 2, cy + 2, 252, 60);
      x.strokeStyle = SIGN_FG[k]; x.lineWidth = 2; x.globalAlpha = 0.6; x.strokeRect(cx + 7, cy + 7, 242, 50); x.globalAlpha = 1;
      x.font = (i % 3 === 0 ? 'italic bold ' : 'bold ') + '30px ' + (i % 2 ? 'Georgia, serif' : 'Arial, sans-serif');
      x.textAlign = 'center'; x.textBaseline = 'middle';
      let fs = 30; while (x.measureText(t).width > 228 && fs > 14) { fs -= 2; x.font = 'bold ' + fs + 'px ' + (i % 2 ? 'Georgia, serif' : 'Arial, sans-serif'); }
      x.shadowColor = 'rgba(0,0,0,0.75)'; x.shadowBlur = 4;   // lettres claires détourées : lisibles de jour comme de nuit
      x.fillStyle = SIGN_FG[k]; x.fillText(t, cx + 128, cy + 33); x.shadowBlur = 0;
    });
    // vitrines 256×128 (4×4) : y 256..768 — vitre réelle : intérieur sombre en profondeur (plafond, éclairage, rayonnages, comptoir,
    // silhouettes), reflet du ciel et de la rue d'en face sur le verre, menuiserie fine avec arêtes éclairées
    const ROOM = [['#2a2420', '#d8b080'], ['#1e2226', '#c8d0d8'], ['#2a201a', '#e0a060'], ['#24221e', '#f0e0c0'], ['#201a1a', '#d89080'], ['#22201a', '#e8c070']];
    const vitrine = (x, i, cy0, nuit) => {   // nuit : intérieur éclairé bien visible, presque plus de reflet de ciel
      const cx = (i % 4) * 256, cy = cy0 + ((i / 4) | 0) * 128, w = ROOM[i % ROOM.length], h = (k) => hash(i * 13 + 5, k);
      x.save(); x.beginPath(); x.rect(cx, cy, 256, 128); x.clip();
      // pièce en perspective : mur du fond, plafond, sol
      let g = x.createLinearGradient(0, cy, 0, cy + 128); g.addColorStop(0, '#0c0a09'); g.addColorStop(0.35, w[0]); g.addColorStop(1, '#0e0c0b');
      x.fillStyle = g; x.fillRect(cx, cy, 256, 128);
      if (nuit) { x.globalAlpha = 0.42; x.fillStyle = w[1]; x.fillRect(cx, cy, 256, 128); x.globalAlpha = 0.25; x.fillRect(cx + 40, cy + 20, 176, 72); x.globalAlpha = 1; }
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.moveTo(cx, cy + 128); x.lineTo(cx + 40, cy + 92); x.lineTo(cx + 216, cy + 92); x.lineTo(cx + 256, cy + 128); x.fill();
      x.filter = 'blur(1.2px)';
      for (let k = 0; k < 4; k++) {   // spots du plafond + halo
        const lx = cx + 30 + k * 64 + (h(k) - 0.5) * 16, rg = x.createRadialGradient(lx, cy + 18, 1, lx, cy + 30, 46);
        rg.addColorStop(0, w[1]); rg.addColorStop(0.15, w[1] + '80'); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = rg; x.fillRect(lx - 50, cy, 100, 90);
      }
      for (let r = 0; r < 3; r++) {   // rayonnages du fond, articles serrés et peu saturés
        const sy = cy + 40 + r * 17; x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(cx + 44, sy, 168, 2);
        for (let px = cx + 46; px < cx + 210;) { const ww = 3 + h(px + r * 7) * 7, hh = 6 + h(px * 3 + r) * 8; x.fillStyle = 'hsla(' + ((h(px) * 360) | 0) + (nuit ? ',34%,' : ',15%,') + (nuit ? 22 + h(px + 1) * 44 : 14 + h(px + 1) * 22) + '%,0.85)'; x.fillRect(px, sy - hh, ww, hh); px += ww + 1 + h(px + 2) * 3; }
      }
      x.fillStyle = 'rgba(20,14,10,0.92)'; x.fillRect(cx + 20 + h(3) * 120, cy + 84, 90, 26);   // comptoir / présentoir
      x.fillStyle = 'rgba(255,240,220,0.12)'; x.fillRect(cx + 20 + h(3) * 120, cy + 84, 90, 2);
      if (i % 3 !== 1) { const mx = cx + 30 + h(4) * 190; x.fillStyle = 'rgba(8,6,5,0.85)';   // silhouette (client, vendeur, mannequin)
        x.beginPath(); x.ellipse(mx, cy + 54, 6, 7.5, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(mx - 11, cy + 128); x.lineTo(mx - 10, cy + 70); x.quadraticCurveTo(mx, cy + 60, mx + 10, cy + 70); x.lineTo(mx + 11, cy + 128); x.fill(); }
      x.filter = 'none';
      // reflet : ciel en haut, rue d'en face (silhouettes d'immeubles) au milieu, bande diagonale de lumière
      g = x.createLinearGradient(0, cy, 0, cy + 128); g.addColorStop(0, nuit ? 'rgba(20,26,40,0.3)' : 'rgba(200,215,230,0.42)'); g.addColorStop(0.45, nuit ? 'rgba(20,26,40,0.05)' : 'rgba(160,170,180,0.12)'); g.addColorStop(1, 'rgba(60,60,60,0.05)');
      x.fillStyle = g; x.fillRect(cx, cy, 256, 128);
      x.fillStyle = nuit ? 'rgba(10,10,14,0.08)' : 'rgba(30,30,34,0.22)'; for (let bx = cx; bx < cx + 256;) { const bw = 20 + h(bx) * 50, bh = 22 + h(bx + 9) * 36; x.fillRect(bx, cy + 64 - bh, bw - 3, bh); bx += bw; }
      const d0 = cx + h(6) * 160; g = x.createLinearGradient(d0, cy, d0 + 70, cy + 40); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, nuit ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(d0, cy); x.lineTo(d0 + 46, cy); x.lineTo(d0 + 46 - 70, cy + 128); x.lineTo(d0 - 70, cy + 128); x.fill();
      // menuiserie : cadre, meneau central, imposte, arête claire côté haut/gauche
      x.fillStyle = '#16100c'; x.fillRect(cx, cy, 256, 5); x.fillRect(cx, cy + 123, 256, 5); x.fillRect(cx, cy, 5, 128); x.fillRect(cx + 251, cy, 5, 128);
      x.fillRect(cx + 126, cy, 4, 128); x.fillRect(cx, cy + 24, 256, 3);
      x.fillStyle = 'rgba(255,245,225,0.35)'; x.fillRect(cx + 5, cy + 5, 246, 1); x.fillRect(cx + 5, cy + 27, 246, 1); x.fillRect(cx + 5, cy + 5, 1, 118); x.fillRect(cx + 130, cy + 5, 1, 118);
      if (i % 2) { x.fillStyle = 'rgba(255,250,240,0.85)'; x.font = 'italic 11px Georgia, serif'; x.textAlign = 'center'; x.fillText(['Ouvert', 'Entrée libre', 'Depuis 1962', 'Fait maison'][i % 4], cx + 64 + (i % 4 > 1 ? 128 : 0), cy + 46); }   // lettrage sur le verre
      x.restore();
    };
    for (let i = 0; i < 16; i++) vitrine(x, i, 256, false);
    const cn = document.createElement('canvas'); cn.width = 1024 * S; cn.height = 512 * S; const xn = cn.getContext('2d'); xn.scale(S, S);
    for (let i = 0; i < 16; i++) vitrine(xn, i, 0, true);
    // néons verticaux 64×256 (16) : y 768..1024
    BLADES.forEach((t, i) => {
      const cx = i * 64, cy = 768, col = NEON[i % NEON.length];
      x.fillStyle = '#140a06'; x.fillRect(cx + 2, cy + 2, 60, 252);
      x.strokeStyle = col; x.lineWidth = 3; x.shadowColor = col; x.shadowBlur = 8; x.strokeRect(cx + 6, cy + 6, 52, 244);
      x.fillStyle = col; x.font = 'bold 34px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const ch = [...t], step = Math.min(42, 232 / ch.length);
      ch.forEach((l, k) => x.fillText(l, cx + 32, cy + 128 + (k - (ch.length - 1) / 2) * step));
      x.shadowBlur = 0;
    });
    const tex = new THREE.CanvasTexture(c), texNuit = new THREE.CanvasTexture(cn); tex.anisotropy = texNuit.anisotropy = 4;
    texNuit.repeat.set(1, 2); texNuit.offset.set(0, -0.5);   // mêmes uv que l'atlas de jour (bande des vitrines)
    return atlas = { tex, texNuit, sign: (i) => { i %= 16; const u = (i % 4) / 4, v = 1 - ((i / 4) | 0) * 64 / 1024; return [u, v - 64 / 1024, u + 0.25, v]; },
      win: (i) => { i %= 16; const u = (i % 4) / 4, v = 1 - (256 + ((i / 4) | 0) * 128) / 1024; return [u, v - 128 / 1024, u + 0.25, v]; },
      blade: (i) => { i %= 16; const u = i / 16; return [u, 0, u + 1 / 16, 256 / 1024]; } };
  }
  let streakTex = null;
  function streak() {   // reflet mouillé : traînée douce allongée
    if (streakTex) return streakTex;
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), im = x.createImageData(64, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) {   // cloche en largeur, extinction douce aux deux bouts, stries horizontales (rides de l'eau)
      const u = i / 31.5 - 1, v = j / 127, k = Math.pow(Math.max(0, 1 - u * u), 2) * Math.min(1, v * 9) * Math.pow(1 - v, 1.7) * (0.72 + 0.28 * Math.sin(j * 1.9 + Math.sin(i * 0.35) * 2.2)), o = (j * 64 + i) * 4;
      im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = 235 * k;
    }
    x.putImageData(im, 0, 0);
    return streakTex = new THREE.CanvasTexture(c);
  }

  /* ---------- Lot de quadrilatères (géométrie fusionnée par matériau) ---------- */
  function Quads() { this.p = []; this.u = []; this.c = []; this.i = []; }
  Quads.prototype.add = function (a, b, c, d, uv, col) {   // a,b,c,d : coins (sens trigo vus de face) ; uv [u0,v0,u1,v1]
    const n = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d);
    const r = uv || [0, 0, 1, 1]; this.u.push(r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[3]);
    for (let k = 0; k < 4; k++) this.c.push(col.r, col.g, col.b);
    this.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  Quads.prototype.mesh = function (mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m;
  };

  const SHIRT = [0xb8502a, 0xd8a050, 0xe8dcc0, 0x7a2a1e, 0x6a6a30, 0xa8442a, 0xc89038, 0x5a3a28, 0xf0e6d0, 0x6a4a3a, 0xc87a6a, 0x8a5a3a, 0x9a3020, 0xe0c090];
  const PANTS = [0x3e3228, 0x3a302a, 0x5a4a38, 0x4a3c30, 0x6a5a40, 0x4a3a2a, 0xb8a888, 0x2e2a26];
  const CARS = [0xf2efe8, 0xe6e2da, 0xb8b4ae, 0x8a8682, 0x4a4846, 0x1e1c1c, 0x8a1a1c, 0x6a5440, 0xc8b090, 0x3a4436, 0xa04a2a, 0x5a2a2e];   // métallisés 2026 : blanc nacré, argent, graphite, noir, rouge profond, bronze, champagne, vert sombre
  const WCOL = [0xfff4e6, 0xf4f6ff, 0xfff0e0, 0xffffff, 0xfff2ee, 0xfff6e0];   // teinte légère : la couleur vient de l'intérieur peint

  LY.RueDense = {
    atlas: makeAtlas,   // vitrines peintes, jour et nuit : partagées avec villes-vie.js
    create(o) {
      const xs = o.xs.slice().sort((a, b) => a - b), zs = o.zs.slice().sort((a, b) => a - b), rw = o.rw, Y = o.y, RY = o.roadY || 0;
      const lod = Math.max(0, Math.min(3, (LY.gfx && LY.gfx.lod) | 0));
      const rng = (() => { let s = o.seed || 7771; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
      const root = new THREE.Group(); root.name = 'rueDense'; (o.parent).add(root);
      const A = makeAtlas(), lanes = o.lanes || [rw + 1.3, rw + 1.8], ext = o.ext || 0;
      const avoid = (o.avoid || []).map(p => Array.isArray(p) ? p : [p.x, p.z]);
      const near = (x, z, r) => avoid.some(p => Math.abs(p[0] - x) < r && Math.abs(p[1] - z) < r);
      const box = (x0, y0, z0, x1, y1, z1) => o.addCollider && o.addCollider({ x0, x1, y0, y1, z0, z1, on: true, tag: 'rueDense' });
      const inFp = (x, z, m) => (o.footprints || []).some(f => x > f[0] - m && x < f[2] + m && z > f[1] - m && z < f[3] + m);

      /* ===== Devantures ===== */
      const qWin = new Quads(), qSign = new Quads(), qBlade = new Quads(), qLit = new Quads(), qAwn = new Quads(), qRef = new Quads();
      const shops = [], cov = {};   // cov[axis:line:side] = intervalles couverts (pour les câbles)
      const lines = (arr, v) => arr.filter(L => true);
      function edgeShops(axis, L, side, u0, u1, fH) {   // façade parallèle à l'axe, sur la ligne L, côté side (±1), entre u0 et u1, à distance d
        const key = axis + ':' + L + ':' + side; (cov[key] = cov[key] || []).push([u0, u1]);
        let u = u0;
        while (u1 - u > 3) {
          const len = Math.min(u1 - u, 4 + rng() * 3); if (u1 - u - len < 3) { } // dernier morceau absorbé
          const a = u, b = (u1 - u - len < 3) ? u1 : u + len; u = b;
          shops.push({ axis, L, side, a, b, H: fH, id: shops.length });
        }
      }
      const cross = (axis) => axis === 'x' ? xs : zs;           // lignes qui coupent une rue de l'axe donné
      for (const f of (o.footprints || [])) {
        const H = f[4] || 30;
        // arêtes nord/sud (parallèles à x) : rue de l'axe 'x' sur ligne Z
        for (const [zf, side] of [[f[1], -1], [f[3], 1]]) {
          for (const Z of zs) { const d = (Z - zf) * side; if (d > rw + 0.8 && d < rw + (o.gap || 4.5)) clipEdge('x', Z, -side, zf, f[0], f[2], H, d); }
        }
        for (const [xf, side] of [[f[0], -1], [f[2], 1]]) {
          for (const X of xs) { const d = (X - xf) * side; if (d > rw + 0.8 && d < rw + (o.gap || 4.5)) clipEdge('z', X, -side, xf, f[1], f[3], H, d); }
        }
      }
      function clipEdge(axis, L, side, fpos, u0, u1, H, d) {   // side : côté de la rue où est la façade (−1/+1 par rapport à L)
        const cr = cross(axis); let segs = [[u0 + 0.4, u1 - 0.4]];
        for (const C of cr) segs = segs.flatMap(([a, b]) => { const c0 = C - rw - 1.5, c1 = C + rw + 1.5; if (b <= c0 || a >= c1) return [[a, b]]; const r = []; if (a < c0) r.push([a, c0]); if (b > c1) r.push([c1, b]); return r; });
        const lo = cr[0] - ext, hi = cr[cr.length - 1] + ext;
        for (const [a, b] of segs) { const aa = Math.max(a, lo), bb = Math.min(b, hi); if (bb - aa > 3) edgeShops(axis, L, side, aa, bb, H, d); }
      }
      // point monde : axe, ligne, côté, u (le long), off (distance au centre de la rue), y
      const P = (axis, L, side, u, off, y) => axis === 'x' ? [u, y, L + side * off] : [L + side * off, y, u];
      const facadeOff = (s) => { // distance façade réelle (recherche de l'empreinte) — par défaut la plus proche
        return s.off; };
      // calcule l'offset de chaque boutique (distance façade) depuis les empreintes
      for (const s of shops) {
        const m = (s.a + s.b) / 2; let best = null;
        for (let off = rw + 0.8; off < rw + (o.gap || 4.5) + 0.05; off += 0.05) { const p = P(s.axis, s.L, s.side, m, off, 0); if (inFp(p[0], p[2], 0.02)) { best = off; break; } }
        s.off = best || rw + 3;
      }
      const C3 = (h, k) => new THREE.Color(h).multiplyScalar(k == null ? 1 : k);
      const dark = C3(0x2a1a12), frame = C3(0x4a2e1e), white = C3(0xffffff);
      let nBlade = 0, nAwn = 0, nStall = 0; const stalls = [];
      for (const s of shops) {
        const { axis, L, side, a, b } = s, off = s.off - 0.04, len = b - a;
        // sens de lecture : face vers la rue → u croissant à gauche/droite selon le côté
        const fw = (u, y, d) => P(axis, L, side, u, off - (d || 0), y);
        const flip = (axis === 'x') === (side > 0);   // ordre des coins pour être vu depuis la rue
        const quad = (q, u0, u1, y0, y1, d, uv, col) => { const p0 = fw(flip ? u1 : u0, Y + y0, d), p1 = fw(flip ? u0 : u1, Y + y0, d), p2 = fw(flip ? u0 : u1, Y + y1, d), p3 = fw(flip ? u1 : u0, Y + y1, d); q.add(p0, p1, p2, p3, uv, col); };
        const door = hash(a, L) < 0.5 ? a + 0.3 : b - 1.3;
        const w0 = door < (a + b) / 2 ? door + 1.15 : a + 0.3, w1 = door < (a + b) / 2 ? b - 0.3 : door - 0.15;
        const wc = C3(WCOL[s.id % WCOL.length]);
        quad(qWin, w0, w1, 0.35, 2.55, 0, A.win(s.id * 7 + (L | 0)), wc);
        quad(qLit, a, b, 2.55, 2.85, 0.002, null, frame); quad(qLit, a, b, 0, 0.35, 0.002, null, frame);
        quad(qLit, door, door + 1, 0, 2.4, 0.003, null, dark);
        quad(qWin, door + 0.15, door + 0.85, 1.9, 2.3, 0.006, A.win(s.id + 3), C3(WCOL[(s.id + 2) % 6], 0.8));   // imposte
        const si = (s.id * 5 + (L | 0)) % 16;
        const sw = Math.min(b - a - 0.5, 3.6) / 2, sm = (a + b) / 2;   // panneau aux proportions des lettres, centré sur le bandeau
        quad(qSign, sm - sw, sm + sw, 2.95, 3.65, 0.12, A.sign(si), white);
        quad(qLit, a + 0.15, b - 0.15, 2.9, 3.7, 0.08, null, dark);
        // reflet du sol mouillé devant la vitrine
        const rc = C3(WCOL[s.id % 6]);
        const r0 = P(axis, L, side, w0 + 0.2, off - 0.1, Y + 0.012), r1 = P(axis, L, side, w1 - 0.2, off - 0.1, Y + 0.012), r2 = P(axis, L, side, w1 - 0.2, off - 3.2, Y + 0.012), r3 = P(axis, L, side, w0 + 0.2, off - 3.2, Y + 0.012);
        qRef.add(r0, r1, r2, r3, [0, 1, 1, 0], rc);
        // store rayé (environ la moitié)
        if (hash(s.id, 3.3) < 0.5) {
          nAwn++; const cs = [[0xb83a20, 0xf0e0c0], [0x8a2a18, 0xe8c890], [0xd88a2a, 0xf4ead0], [0x5a3a20, 0xe0c8a0], [0x9a4a2a, 0xffe8c8]][s.id % 5];
          const n = Math.max(3, Math.round(len / 0.5)), du = len / n;
          for (let k = 0; k < n; k++) {
            const u0 = a + k * du, u1 = u0 + du, col = C3(cs[k % 2]);
            const p0 = P(axis, L, side, flip ? u1 : u0, off, Y + 2.88), p1 = P(axis, L, side, flip ? u0 : u1, off, Y + 2.88), p2 = P(axis, L, side, flip ? u0 : u1, off - 1.4, Y + 2.45), p3 = P(axis, L, side, flip ? u1 : u0, off - 1.4, Y + 2.45);
            qAwn.add(p3, p2, p1, p0, null, col); qAwn.add(p0, p1, p2, p3, null, col.clone().multiplyScalar(0.55));   // dessus + dessous
            // lambrequin
            const q0 = P(axis, L, side, flip ? u1 : u0, off - 1.4, Y + 2.45), q1 = P(axis, L, side, flip ? u0 : u1, off - 1.4, Y + 2.45), q2 = P(axis, L, side, flip ? u0 : u1, off - 1.4, Y + 2.2), q3 = P(axis, L, side, flip ? u1 : u0, off - 1.4, Y + 2.2);
            qAwn.add(q3, q2, q1, q0, null, col.clone().multiplyScalar(0.8)); qAwn.add(q0, q1, q2, q3, null, col.clone().multiplyScalar(0.8));
          }
        }
        // néon en drapeau (perpendiculaire à la façade)
        if ((s.H || 30) > 6.5 && hash(s.id, 7.7) < (lod >= 2 ? 0.42 : 0.3)) {
          nBlade++; const u = hash(s.id, 1.1) < 0.5 ? a + 0.2 : b - 0.2, bi = (s.id * 3 + nBlade) % 16, y0 = Y + 3.9, y1 = Y + 6.1;
          const pa = P(axis, L, side, u, off - 0.15, 0), pb = P(axis, L, side, u, off - 0.85, 0);
          qBlade.add([pa[0], y0, pa[2]], [pb[0], y0, pb[2]], [pb[0], y1, pb[2]], [pa[0], y1, pa[2]], A.blade(bi), white);
          qBlade.add([pb[0], y0, pb[2]], [pa[0], y0, pa[2]], [pa[0], y1, pa[2]], [pb[0], y1, pb[2]], A.blade(bi), white);
          const nc = C3(NEON[bi % NEON.length]);   // reflet sur la chaussée : traînée longue
          const c0 = P(axis, L, side, u - 0.35, rw - 0.2, RY + 0.012), c1 = P(axis, L, side, u + 0.35, rw - 0.2, RY + 0.012), c2 = P(axis, L, side, u + 0.35, rw - 5.5, RY + 0.012), c3 = P(axis, L, side, u - 0.35, rw - 5.5, RY + 0.012);
          qRef.add(c0, c1, c2, c3, [0, 1, 1, 0], nc.multiplyScalar(1.2));
          const d0 = P(axis, L, side, u - 0.3, off - 0.3, Y + 0.013), d1 = P(axis, L, side, u + 0.3, off - 0.3, Y + 0.013), d2 = P(axis, L, side, u + 0.3, off - 3.4, Y + 0.013), d3 = P(axis, L, side, u - 0.3, off - 3.4, Y + 0.013);
          qRef.add(d0, d1, d2, d3, [0, 1, 1, 0], C3(NEON[bi % NEON.length]));
        }
        // enseigne : reflet sur la chaussée (doux)
        { const c0 = P(axis, L, side, a + 0.5, rw - 0.3, RY + 0.011), c1 = P(axis, L, side, b - 0.5, rw - 0.3, RY + 0.011), c2 = P(axis, L, side, b - 0.5, rw - 3.2, RY + 0.011), c3 = P(axis, L, side, a + 0.5, rw - 3.2, RY + 0.011);
          qRef.add(c0, c1, c2, c3, [0, 1, 1, 0], C3(SIGN_FG[si % 8]).multiplyScalar(0.6)); }
        // étal de marché devant certaines boutiques
        if (hash(s.id, 5.5) < 0.16 && len > 4.5) {
          const u = (w0 + w1) / 2, p = P(axis, L, side, u, off - 0.55, Y);
          if (!near(p[0], p[2], 3)) {
            const nx = axis === 'x' ? 0 : -side, nz = axis === 'x' ? -side : 0;   // normale vers la rue
            stalls.push({ x: p[0], y: Y, z: p[2], rot: Math.atan2(-nz, nx), s: 0.85, col: [0xb83a20, 0xd88a2a, 0x7a3a20, 0xe8c890][s.id % 4] });
            if (axis === 'x') box(p[0] - 0.95, 0, p[2] - 0.45, p[0] + 0.95, 1.0, p[2] + 0.45); else box(p[0] - 0.45, 0, p[2] - 0.95, p[0] + 0.45, 1.0, p[2] + 0.95);
            nStall++;
          }
        }
      }
      const tex = A.tex;
      const mWin = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide });
      const mSign = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide });
      const mBlade = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide });
      const mLit = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      const mRef = new THREE.MeshBasicMaterial({ map: streak(), vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const meshes = [qWin.mesh(mWin), qSign.mesh(mSign), qBlade.mesh(mBlade), qLit.mesh(mLit), qAwn.mesh(mLit), qRef.mesh(mRef)];
      meshes[3].receiveShadow = meshes[4].receiveShadow = true; meshes[4].castShadow = lod > 0; meshes[5].renderOrder = 3;
      for (const m of meshes) root.add(m === meshes[5] ? m : LY.decoupe(m, 32));  // vitrines, enseignes, stores : écartés hors champ

      /* ===== Câbles aériens + guirlandes ===== */
      const cab = [], bulbs = [], bcol = [];
      const covered = (axis, L, side, u) => (cov[axis + ':' + L + ':' + side] || []).some(([a, b]) => u > a && u < b);
      for (const axis of ['x', 'z']) {
        const ls = axis === 'x' ? zs : xs, cr = cross(axis), lo = cr[0] - ext, hi = cr[cr.length - 1] + ext;
        for (const L of ls) {
          for (let u = lo + 6; u < hi - 6; u += 8 + hash(L, u) * 4) {
            if (cr.some(C => Math.abs(u - C) < rw + 2) || !covered(axis, L, -1, u) || !covered(axis, L, 1, u)) continue;
            const h0 = Y + 5.6 + hash(u, L) * 2, h1 = Y + 5.6 + hash(L, u + 1) * 2, du = (hash(u, u) - 0.5) * 3, sag = 0.5 + hash(L, u) * 0.7;
            const fest = hash(u * 3, L) < (lod >= 2 ? 0.45 : 0.3), N = 10;
            let prev = null;
            for (let k = 0; k <= N; k++) {
              const t = k / N, off = -rw - 2.9 + t * (2 * rw + 5.8), y = h0 + (h1 - h0) * t - sag * 4 * t * (1 - t);
              const p = P(axis, L, 1, u + du * t, off, y);
              if (prev) cab.push(...prev, ...p); prev = p;
              if (fest && k > 0 && k < N) for (const kk of [0, 0.5]) { if (kk && k === N - 1) continue; const t2 = (k + kk) / N, y2 = h0 + (h1 - h0) * t2 - sag * 4 * t2 * (1 - t2) - 0.08;
                bulbs.push(...P(axis, L, 1, u + du * t2, -rw - 2.9 + t2 * (2 * rw + 5.8), y2)); const c = new THREE.Color([0xffd28a, 0xffb060, 0xff8a50, 0xfff0c0][(k + (kk ? 1 : 0)) % 4]); bcol.push(c.r, c.g, c.b); }
            }
          }
        }
      }
      const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cab, 3));
      const cables = new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0x140c08 })); cables.frustumCulled = false; root.add(cables);
      const glowT = LY.glowTexture ? LY.glowTexture('rgba(255,235,200,1)', 'rgba(255,160,80,0.45)') : null;
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bcol, 3));
      const bMat = new THREE.PointsMaterial({ size: 0.55, map: glowT, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
      const bulbPts = new THREE.Points(bg, bMat); bulbPts.frustumCulled = false; root.add(bulbPts);

      /* ===== Lampes-globes (trottoir, côté bordure) ===== */
      const globes = [], halo = [];
      for (const axis of ['x', 'z']) {
        const ls = axis === 'x' ? zs : xs, cr = cross(axis);
        for (const L of ls) for (const side of [-1, 1]) for (let u = cr[0] + rw + 9; u < cr[cr.length - 1] - rw - 9; u += 22) {
          if (cr.some(C => Math.abs(u - C) < rw + 7)) continue;
          const uu = u + (side > 0 ? 11 : 0), p = P(axis, L, side, uu, rw + 0.55, Y);
          if (near(p[0], p[2], 4.5) || inFp(p[0], p[2], 0.5) || !covered(axis, L, side, uu)) continue;
          globes.push({ x: p[0], y: Y, z: p[2], rot: axis === 'x' ? 0 : Math.PI / 2 }); box(p[0] - 0.14, 0, p[2] - 0.14, p[0] + 0.14, 3.6, p[2] + 0.14);
          avoid.push([p[0], p[2]]);
          for (const [dx, dy] of [[-0.55, 3.28], [0.55, 3.28], [0, 3.94]]) { const q = axis === 'x' ? [p[0] + dx, p[2]] : [p[0], p[2] + dx]; halo.push(q[0], Y + dy, q[1]); }
        }
      }
      const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(halo, 3));
      const hMat = new THREE.PointsMaterial({ size: 1.6, map: glowT, color: 0xffd9a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
      const haloPts = new THREE.Points(hg, hMat); haloPts.frustumCulled = false; root.add(haloPts);

      /* ===== Feux : phase par carrefour (cycle 24 s) ===== */
      const CYC = 24;
      const phase = (X, Z, axis, T) => {   // 'g' | 'a' | 'r' pour le trafic de l'axe
        const t = ((T + hash(X * 0.1, Z * 0.1) * CYC) % CYC + CYC) % CYC, tt = axis === 'x' ? t : (t + 12) % CYC;
        return tt < 9 ? 'g' : tt < 11.5 ? 'a' : 'r';
      };
      const nearest = (arr, v) => { let b = arr[0]; for (const a of arr) if (Math.abs(a - v) < Math.abs(b - v)) b = a; return b; };
      const lens = [];   // { x, y, z, ry, axis, X, Z, ped, dy:[r,a,g] }
      for (const f of (o.feux || [])) {
        const ax = Math.abs(f.fx) > Math.abs(f.fz) ? 'x' : 'z';
        lens.push({ x: f.x + f.fx * 0.012, y: f.y, z: f.z + f.fz * 0.012, ry: Math.atan2(f.fx, f.fz), axis: ax, X: nearest(xs, f.x), Z: nearest(zs, f.z), ped: f.ped, dy: f.ped ? [0, 0, 0] : [0, -0.27, -0.54], r: f.ped ? 0.06 : 0.075 });
      }
      let feuxPlaced = null;
      function addGlbFeux(list) {   // list : [{x,y,z,rot,s}] de modèles « feux » (bras selon +x local)
        for (const f of list) {
          const k = f.s || 1, c = Math.cos(f.rot || 0), sn = Math.sin(f.rot || 0);
          const wp = (lx, ly) => [f.x + lx * k * c, (f.y || 0) + ly * k, f.z - lx * k * sn];
          const ax = Math.abs(c) > 0.5 ? 'x' : 'z', X = nearest(xs, f.x), Z = nearest(zs, f.z), ry = (f.rot || 0) + Math.PI / 2;
          for (const [bx, bz] of [[0.07, 3.2], [0.9, 3.92]]) { const p = wp(bx + 0.17, bz + 0.29); lens.push({ x: p[0], y: p[1], z: p[2], ry, axis: ax, X, Z, ped: false, dy: [0, -0.29 * k, -0.58 * k], r: 0.095 * k }); }
          const p = wp(0.21, 2.06); lens.push({ x: p[0], y: p[1], z: p[2], ry, axis: ax, X, Z, ped: true, dy: [0, 0, -0.1 * k], r: 0.06 * k });
        }
        buildLens();
      }
      let lensIM = null, lensHalo = null, lastLens = -1;
      function buildLens() {
        if (lensIM) { root.remove(lensIM, lensHalo); lensIM.geometry.dispose(); }
        const geo = new THREE.CircleGeometry(1, 12);
        lensIM = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), Math.max(1, lens.length)); lensIM.count = lens.length; lensIM.frustumCulled = false;
        lensIM.setColorAt(0, new THREE.Color(1, 1, 1)); lensIM.instanceColor.setUsage(THREE.DynamicDrawUsage); lensIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(lens.length * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(lens.length * 3), 3));
        lensHalo = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, map: glowT, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); lensHalo.frustumCulled = false;
        root.add(lensIM, lensHalo); lastLens = -1;
      }
      if (lens.length) buildLens();
      const LC = { r: new THREE.Color(0xff3a1c).multiplyScalar(1.4), a: new THREE.Color(0xffa02c).multiplyScalar(1.4), g: new THREE.Color(0xa8d040).multiplyScalar(1.3), pr: new THREE.Color(0xff4a2a).multiplyScalar(1.3), pg: new THREE.Color(0xf0e8c0) };
      const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      function updateLens(T) {
        if (!lensIM) return; const tick = Math.floor(T * 4); if (tick === lastLens) return; lastLens = tick;
        const hp = lensHalo.geometry.attributes.position, hc = lensHalo.geometry.attributes.color;
        lens.forEach((l, i) => {
          const ph = phase(l.X, l.Z, l.axis, T); let dy, col;
          if (l.ped) { const ok = ph === 'g' && phase(l.X, l.Z, l.axis, T + 2.5) === 'g'; dy = ok ? l.dy[2] : 0; col = ok ? LC.pg : LC.pr; }
          else { dy = ph === 'r' ? l.dy[0] : ph === 'a' ? l.dy[1] : l.dy[2]; col = LC[ph]; }
          qq.setFromAxisAngle(up, l.ry); mm.compose(vv.set(l.x, l.y + dy, l.z), qq, ss.set(l.r, l.r, 1)); lensIM.setMatrixAt(i, mm); lensIM.setColorAt(i, col);
          hp.setXYZ(i, l.x, l.y + dy, l.z); hc.setXYZ(i, col.r * 0.8, col.g * 0.8, col.b * 0.8);
        });
        lensIM.instanceMatrix.needsUpdate = true; lensIM.instanceColor.needsUpdate = true; hp.needsUpdate = hc.needsUpdate = true;
      }

      /* ===== GLB : globes, étals, trafic, foule ===== */
      const NW = [70, 110, 160, 220][lod], NC = [16, 24, 30, 36][lod], RW_ = [55, 70, 85, 100][lod], RC = [90, 110, 130, 150][lod];
      const walkers = [], cars = []; let dyn = null, player = { x: 0, z: 0 }, lastP = null;
      const D = { walkers, cars, shops: shops.length, blades: nBlade, awnings: nAwn, stalls: nStall, globes: globes.length, cables: cab.length / 6, bulbs: bulbs.length / 3, lens: () => lens.length, phase, root };
      const ready = LY.Glb ? LY.Glb.promise.then(() => {
        if (!LY.Glb.ready) return;
        const G = LY.Glb;
        if (o.glbFeux) { const L0 = o.glbFeux(); if (L0 && L0.length) addGlbFeux(L0); }
        if (globes.length) root.add(G.place('globe', globes));
        if (stalls.length) root.add(G.place(G.prop && G.prop('etal') || 'etal', stalls, { lo: G.prop && G.prop('etal_l') }));
        if (o.makeFeux) {   // ville sans feux : en poser aux carrefours (2 par carrefour, bras au-dessus de la chaussée)
          const L1 = [];
          for (const X of xs) for (const Z of zs) {
            if (o.skip && o.skip(X, Z)) continue;
            L1.push({ x: X + rw + 0.9, y: Y, z: Z + rw + 0.9, rot: Math.PI }, { x: X - rw - 0.9, y: Y, z: Z - rw - 0.9, rot: 0 });
            L1.push({ x: X - rw - 0.9, y: Y, z: Z + rw + 0.9, rot: -Math.PI / 2 }, { x: X + rw + 0.9, y: Y, z: Z - rw - 0.9, rot: Math.PI / 2 });
          }
          root.add(G.place('feux', L1, { shadow: false })); addGlbFeux(L1);
          for (const f of L1) box(f.x - 0.15, 0, f.z - 0.15, f.x + 0.15, 4.2, f.z + 0.15);
        }
        dyn = {
          foule: G.foule(NW, { shadow: lod >= 2 }),
        };
        // voitures : un jeu d'instances par modèle et par niveau de détail (proche / moyen / lointain)
        if (G.car) for (let t = 0; t < G.CARS.length; t++) for (let lv = 0; lv < 3; lv++) {
          const nm = G.car(t, lv); if (dyn['c' + nm]) continue;
          const d = G.dynamic(nm, NC, { shadow: lod >= 1 && lv < 2, shiny: true }); if (d) { dyn['c' + nm] = d; d.n = 0; }
        }
        if (LY.carPools) { // nuit : flaques de phares (devant) et de feux rouges (derrière), 2 triangles chacune, instanciées
          const mk = (w, l, dx, m) => { const g = new THREE.PlaneGeometry(w, l); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2); g.translate(dx, 0.04, 0);
            const im = new THREE.InstancedMesh(g, m, NC); im.count = 0; im.frustumCulled = false; im.renderOrder = 2; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(im); return im; };
          pools = [mk(6, 14, 9.2, LY.carPools.head), mk(3, 2.2, -3.1, LY.carPools.tail)];
        }
        for (const k in dyn) if (dyn[k]) root.add(dyn[k].group);
        D.glb = true;
      }) : Promise.resolve();

      /* ----- Trafic ----- */
      const streets = [];   // { axis, L, lo, hi }
      for (const Z of zs) streets.push({ axis: 'x', L: Z, lo: xs[0] - ext, hi: xs[xs.length - 1] + ext });
      for (const X of xs) streets.push({ axis: 'z', L: X, lo: zs[0] - ext, hi: zs[zs.length - 1] + ext });
      const camFwd = new THREE.Vector3();
      function visibleSpot(x, z) {
        if (!o.camera) return false; o.camera.getWorldDirection(camFwd);
        const dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz) || 1;
        return (dx * camFwd.x + dz * camFwd.z) / d > 0.35;
      }
      const carPos = (c) => c.tn ? c.tn.p : c.axis === 'x' ? [c.s, c.L + c.dir * c.lane] : [c.L - c.dir * c.lane, c.s];
      const cap = (c) => c.tn ? c.tn.f : c.axis === 'x' ? [c.dir, 0] : [0, c.dir];   // sens de marche
      const suite = (axis, s, dir) => cross(axis).some(k => (k - s) * dir > 1);        // reste-t-il un carrefour devant ?
      // dernier carrefour d'une rue : la voiture tourne dans la rue qui la croise (courbe de Bézier) au lieu de disparaître au bout
      function virage(c, C) {
        const ax = c.axis === 'x' ? 'z' : 'x', ds = [1, -1].filter(d => suite(ax, c.L, d)); if (!ds.length) return null;
        const dir = ds[(rng() * ds.length) | 0], sg = c.axis === 'x' ? 1 : -1;
        return { C, ax, dir, coin: C - sg * dir * c.lane, s: c.L + sg * c.dir * c.lane };
      }
      function tourner(c, dt, extra) {
        const t = c.tn, dev = (e, g) => { const dx = e.x - t.p[0], dz = e.z - t.p[1], a = dx * t.f[0] + dz * t.f[1]; return a > 0 && a < g && Math.abs(dx * t.f[1] - dz * t.f[0]) < 1.8; };
        const vt = dev(player, 5.5) || extra.some(e => dev(e, 7.5)) ? 0 : 4.5;
        c.v = Math.max(0, c.v + Math.max(-9 * dt, Math.min(3 * dt, vt - c.v))); t.u = Math.min(1, t.u + c.v * dt / (t.R * 1.62));
        const u = t.u, w = 1 - u, A = t.a, K = t.k, B = t.b, gx = w * (K[0] - A[0]) + u * (B[0] - K[0]), gz = w * (K[1] - A[1]) + u * (B[1] - K[1]), n = Math.hypot(gx, gz) || 1;
        t.p = [w * w * A[0] + 2 * w * u * K[0] + u * u * B[0], w * w * A[1] + 2 * w * u * K[1] + u * u * B[1]]; t.f = [gx / n, gz / n];
        if (u >= 1) c.tn = null;
      }
      function spawnCar(c, far) {
        c.tn = c.vi = null;
        for (let t = 0; t < 30; t++) {
          const st = streets[(rng() * streets.length) | 0], other = st.axis === 'x' ? player.z : player.x, along = st.axis === 'x' ? player.x : player.z;
          if (Math.abs(st.L - other) > RC * 0.95) continue;
          const s = Math.max(st.lo + 3, Math.min(st.hi - 3, along + (rng() * 2 - 1) * RC));
          c.axis = st.axis; c.L = st.L; c.lo = st.lo; c.hi = st.hi; c.dir = rng() < 0.5 ? 1 : -1; c.s = s; c.lane = o.lane || rw * 0.45;
          if (!suite(c.axis, s, c.dir)) continue;   // jamais lancée vers un cul-de-sac
          const p = carPos(c), d = Math.hypot(p[0] - player.x, p[1] - player.z);
          if (d > RC * 0.95 || d < (far ? Math.max(25, RC * 0.6) : 10)) continue;
          if (far && t < 25 && d < RC * 0.8 && visibleSpot(p[0], p[1])) continue;
          if (cross(c.axis).some(C => Math.abs(s - C) < rw + 1)) continue;
          if (cars.some(k => k !== c && k.axis === c.axis && k.L === c.L && k.dir === c.dir && Math.abs(k.s - c.s) < 10)) continue;
          if (o.blocked && o.blocked(p[0], p[1])) continue;
          c.vmax = (o.carSpeed || 9) * (0.8 + rng() * 0.45); c.v = far ? c.vmax * 0.7 : c.vmax * rng(); const G0 = LY.Glb; c.m = G0.pickCar ? G0.pickCar(rng()) : (rng() * 6) | 0; const cc = CARS[(rng() * CARS.length) | 0]; c.col = c.m === G0.TAXI ? 0xd8a030 : c.m === G0.VTC && cc > 0x606060 ? 0x1a1816 : cc;   // lot 7d : 16 silhouettes tirées selon leur fréquence ; taxi en livrée, la berline de luxe souvent en VTC noir
          c.on = true; return true;
        }
        c.on = false; return false;
      }
      function updateCars(dt, T) {
        const extra = o.otherCars ? o.otherCars() : [];
        for (const c of cars) {
          if (!c.on) { if (rng() < 0.05) spawnCar(c, true); continue; }
          if (c.tn) { tourner(c, dt, extra); continue; }
          const cr = cross(c.axis); let stopAt = Infinity;
          // prochain carrefour devant
          let C = null; for (const k of cr) { const d = (k - c.s) * c.dir; if (d > -rw * 0.6 && (C === null || d < (C - c.s) * c.dir)) C = k; }
          if (C !== null) {
            const X = c.axis === 'x' ? C : c.L, Z = c.axis === 'x' ? c.L : C, ph = phase(X, Z, c.axis, T);
            const line = C - c.dir * (rw + 2.2 + 2.3), d = (line - c.s) * c.dir;
            if (d > -0.5 && ph !== 'g' && !(ph === 'a' && d < c.v * 0.9)) stopAt = Math.max(0, d);
          }
          // véhicule devant (même voie)
          for (const k of cars) if (k !== c && k.on && k.axis === c.axis && k.L === c.L && k.dir === c.dir) { const d = (k.s - c.s) * c.dir; if (d > 0 && d - 7 < stopAt) stopAt = Math.max(0, d - 7); }
          const p = carPos(c), fx = c.axis === 'x' ? c.dir : 0, fz = c.axis === 'x' ? 0 : c.dir;
          const look = (x, z, gap) => { const dx = x - p[0], dz = z - p[1], ahead = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx); if (ahead > 0 && ahead < 14 && lat < 1.8) stopAt = Math.min(stopAt, Math.max(0, ahead - gap)); };
          look(player.x, player.z, 4.5);
          for (const e of extra) look(e.x, e.z, 6.5);
          let vt = Math.min(c.vmax, Math.sqrt(2 * 4.5 * Math.max(0, stopAt - 0.3)));
          if (C !== null && !suite(c.axis, C, c.dir)) {
            const V = c.vi && c.vi.C === C ? c.vi : (c.vi = virage(c, C));
            if (V) { const R = 4, d = (V.coin - c.s) * c.dir - R; vt = Math.min(vt, Math.sqrt(20 + 6 * Math.max(0, d)));
              if (d <= 0) {
                if (cars.some(k => k !== c && k.on && k.axis === V.ax && k.L === C && k.dir === V.dir && Math.abs(k.s - V.s - V.dir * R) < 7)) vt = 0;   // la rue où elle tourne est prise : elle attend
                else { const a = carPos(c), kx = c.axis === 'x' ? [V.coin, a[1]] : [a[0], V.coin];
                  c.axis = V.ax; c.L = C; c.dir = V.dir; c.s = V.s + V.dir * R; const st = streets.find(q => q.axis === V.ax && q.L === C); c.lo = st.lo; c.hi = st.hi; c.vi = null;
                  const b = carPos(c); c.tn = { a, k: kx, b, u: 0, R, p: a, f: [fx, fz] }; tourner(c, dt, extra); continue; } } }
          }
          c.v += Math.max(-9 * dt, Math.min(3 * dt, vt - c.v)); if (c.v < 0) c.v = 0;
          c.s += c.dir * c.v * dt;
          const q = carPos(c);
          if (c.s < c.lo || c.s > c.hi || Math.hypot(q[0] - player.x, q[1] - player.z) > RC) spawnCar(c, true);
        }
      }
      /* ----- Foule ----- */
      let gid = 0;
      const wPos = (w) => { const l = w.lat + (w.dg || 0); return w.axis === 'x' ? [w.s, w.L + w.side * l] : [w.L + w.side * l, w.s]; };
      function spawnGroup(free, far) {
        for (let t = 0; t < 30; t++) {
          const st = streets[(rng() * streets.length) | 0], other = st.axis === 'x' ? player.z : player.x, along = st.axis === 'x' ? player.x : player.z;
          if (Math.abs(st.L - other) > RW_ * 0.9) continue;
          const cr = cross(st.axis), s = Math.max(cr[0] + 1, Math.min(cr[cr.length - 1] - 1, along + (rng() * 2 - 1) * RW_));
          if (cr.some(C => Math.abs(s - C) < lanes[lanes.length - 1] + 0.6)) continue;
          const side = rng() < 0.5 ? 1 : -1, dir = rng() < 0.5 ? 1 : -1, n = Math.min(free.length, rng() < 0.45 ? 1 : rng() < 0.7 ? 2 : 3), abreast = rng() < 0.55;
          const p0 = st.axis === 'x' ? [s, st.L + side * lanes[0]] : [st.L + side * lanes[0], s], d = Math.hypot(p0[0] - player.x, p0[1] - player.z);
          if (d > RW_ * 0.95 || d < (far ? Math.max(22, RW_ * 0.5) : 3)) continue;
          if (far && t < 25 && d < RW_ * 0.75 && visibleSpot(p0[0], p0[1])) continue;
          if (inFp(p0[0], p0[1], 0.3) || near(p0[0], p0[1], 0.6) || (o.blocked && o.blocked(p0[0], p0[1]))) continue;
          const v = 1.1 + rng() * 0.4, g = ++gid;
          for (let k = 0; k < n; k++) {
            const w = free[k], li = abreast ? k % lanes.length : (g % lanes.length);
            Object.assign(w, { on: true, axis: st.axis, L: st.L, side, lat: lanes[li] + (rng() - 0.5) * 0.15, s: s - dir * (abreast ? (k >= lanes.length ? 0.9 : 0) : k * 1.05), dir, v, vc: v, g,
              ph: rng() * TAU, sc: 0.92 + rng() * 0.16, dg: 0, shirt: SHIRT[(rng() * SHIRT.length) | 0], pants: PANTS[(rng() * PANTS.length) | 0], wait: 0, turnedAt: null, id: (g * 3 + k) & 1 });
          }
          return n;
        }
        return 0;
      }
      function updateWalkers(dt, T) {
        const free = walkers.filter(w => !w.on);
        if (free.length && rng() < 0.3) spawnGroup(free, true);
        for (const w of walkers) {
          if (!w.on) continue;
          const cr = cross(w.axis); let C = null;
          for (const k of cr) { const d = (k - w.s) * w.dir; if (d > -0.5 && (C === null || d < (C - w.s) * w.dir)) C = k; }
          let vt = w.vc;
          if (C !== null) {
            const dTurn = (C - w.dir * w.lat - w.s) * w.dir, curb = C - w.dir * (rw + 0.35), dCurb = (curb - w.s) * w.dir;
            const turn = hash(w.g, C + w.L) < 0.35 && w.turnedAt !== C;
            if (turn && dTurn <= 0.02) {   // virage à l'angle : passe sur le trottoir perpendiculaire
              const ns = w.L + w.side * w.lat, nd = w.side, nL = C, nside = -w.dir;
              Object.assign(w, { axis: w.axis === 'x' ? 'z' : 'x', L: nL, side: nside, s: ns, dir: nd, turnedAt: w.L, dg: 0 }); continue;
            }
            if (!turn && dCurb > -0.1 && dCurb < 0.6) {   // au bord du trottoir : traverser au vert piéton seulement
              const X = w.axis === 'x' ? C : w.L, Z = w.axis === 'x' ? w.L : C;
              const ok = phase(X, Z, w.axis, T) === 'g' && phase(X, Z, w.axis, T + 3) === 'g';
              if (!ok) vt = 0;
            }
            if (dCurb < -0.1 && (C - w.s) * w.dir > -0.5) w.turnedAt = null;
          }
          const p = wPos(w), dxp = p[0] - player.x, dzp = p[1] - player.z, dp = Math.hypot(dxp, dzp);
          if (dp < 1.6) { const fx = w.axis === 'x' ? w.dir : 0, fz = w.axis === 'x' ? 0 : w.dir; if (-(dxp * fx + dzp * fz) > 0) vt = 0; }
          // évitement : personne ne traverse un lampadaire, un autre passant, le joueur ou une façade — on s'écarte à temps, sinon on ralentit
          { const fx = w.axis === 'x' ? w.dir : 0, fz = w.axis === 'x' ? 0 : w.dir, lw = w.lat + (w.dg || 0); let tg = 0, best = 0, slow = 9;
            const obs = (ox, oz, r, same) => {
              const ah = (ox - p[0]) * fx + (oz - p[1]) * fz; if (ah < -0.2 || ah > 2.6) return;
              const ol = (w.axis === 'x' ? oz - w.L : ox - w.L) * w.side, need = r + 0.28, gap = lw - ol;
              if (Math.abs(gap) >= need) return;
              if (same && ah > 0) { slow = Math.min(slow, ah); return; }      // même sens devant : on suit sans le traverser
              const inS = ol - need - w.lat, outS = ol + need - w.lat, cIn = w.lat + inS >= rw + 0.45, cOut = !inFp(...(w.axis === 'x' ? [p[0], w.L + w.side * (w.lat + outS)] : [w.L + w.side * (w.lat + outS), p[1]]), 0.3);
              const sh = cIn && (!cOut || Math.abs(inS - (w.dg || 0)) <= Math.abs(outS - (w.dg || 0))) ? inS : cOut ? outS : null;
              if (sh === null) { slow = Math.min(slow, Math.max(0, ah)); return; }
              if (Math.abs(sh) > Math.abs(best) || best === 0) { best = sh; tg = sh; } };
            for (const a of avoid) if (Math.abs(a[0] - p[0]) < 3 && Math.abs(a[1] - p[1]) < 3) obs(a[0], a[1], 0.18, false);
            for (const u of walkers) if (u !== w && u.on) { const q = wPos(u); if (Math.abs(q[0] - p[0]) < 3 && Math.abs(q[1] - p[1]) < 3) obs(q[0], q[1], 0.26, u.axis === w.axis && u.dir === w.dir && u.g !== w.g); }
            obs(player.x, player.z, 0.32, false);
            w.dg = (w.dg || 0) + (tg - (w.dg || 0)) * Math.min(1, dt * 2.5);
            if (slow < 1.2) vt = Math.min(vt, w.vc * Math.max(0, (slow - 0.45) / 0.75)); }
          w.v += (vt - w.v) * Math.min(1, dt * 4);
          w.s += w.dir * w.v * dt; w.ph += w.v * dt * 4.3;
          const lo = cr[0] - ext + 1, hi = cr[cr.length - 1] + ext - 1;
          if (w.s < lo || w.s > hi || dp > RW_) w.on = false;
        }
      }
      let pools = null, nightK = 0; const qP = new THREE.Quaternion(), mP = new THREE.Matrix4(), vP = new THREE.Vector3(), sP = new THREE.Vector3(1, 1, 1), upP = new THREE.Vector3(0, 1, 0);
      function draw() {
        if (!dyn || !dyn.foule) return;
        dyn.foule.begin();
        for (const w of walkers) {
          if (!w.on) continue;
          const p = wPos(w), fx = w.axis === 'x' ? w.dir : 0, fz = w.axis === 'x' ? 0 : w.dir, rot = Math.atan2(-fz, fx), k = w.sc;
          const sw = Math.sin(w.ph) * Math.min(1, w.v / 0.9) * 0.5;
          const y = (o.groundY ? o.groundY(p[0], p[1]) : Y) ;
          if (w.vr === undefined) w.vr = (Math.random() * 1e6) | 0;  // morphologie fixe par passant
          dyn.foule.add(w.vr, p[0], y, p[1], rot, k, w.shirt, w.pants, w.v > 0.15 ? 0.5 : 0, 0, 0, w.v > 0.15 ? w.ph : null);
        }
        dyn.foule.end();
        let np = 0; const CD = [], cl0 = LY.gfx && LY.gfx.carLod || [16, 45], kk = LY.gfx && LY.gfx.touch ? Math.sqrt(LY.gfx.budgetK) : 1, cl = [cl0[0] * kk, cl0[1] * kk], cfar = LY.gfx && LY.gfx.touch ? cl[1] * 5 : Infinity; // tél. : voitures lointaines omises (budget triangles)
        for (const k in dyn) if (k[0] === 'c' && dyn[k]) { dyn[k].n = 0; CD.push(dyn[k]); }
        for (const c of cars) {
          if (!c.on) continue; const p = carPos(c), f = cap(c), rot = Math.atan2(-f[1], f[0]);
          const dd = Math.hypot(p[0] - player.x, p[1] - player.z); if (dd > cfar) continue; const d = dyn['c' + LY.Glb.car(c.m | 0, dd < cl[0] ? 0 : dd < cl[1] ? 1 : 2)]; if (!d) continue;
          d.set(d.n++, p[0], o.carY ? o.carY(p[0], p[1]) : RY, p[1], rot, 1, c.col, 0);
          if (pools && nightK > 0.05 && dd < 90) { qP.setFromAxisAngle(upP, rot); mP.compose(vP.set(p[0], o.carY ? o.carY(p[0], p[1]) : RY, p[1]), qP, sP); for (const im of pools) im.setMatrixAt(np, mP); np++; }
        }
        if (pools) for (const im of pools) { im.count = np; im.instanceMatrix.needsUpdate = true; }
        for (const d of CD) { d.count(d.n); d.flush(); }
      }
      let inited = false;
      function initPop() {
        walkers.length = 0; cars.length = 0;
        for (let i = 0; i < NW; i++) walkers.push({ on: false });
        for (let i = 0; i < NC; i++) cars.push({ on: false });
        for (let t = 0; t < NW; t++) { const free = walkers.filter(w => !w.on); if (!free.length) break; spawnGroup(free, false); }
        for (const c of cars) spawnCar(c, false);
        inited = true;
      }
      D.update = function (dt, T, px, pz) {
        if (o.active && !o.active()) { root.visible = false; return; }
        root.visible = true; dt = Math.min(dt, 0.1);
        player.x = px; player.z = pz;
        const env = o.env ? o.env() : { night: 0, wet: 0, wind: 0 };
        // éclairage des vitrines/enseignes selon la nuit ; reflets selon la pluie
        const n = env.night || 0; nightK = n; const kw = 0.62 + 0.28 * n, ks = 0.8 + 0.05 * n;
        const tw = n > 0.5 ? A.texNuit : tex; if (mWin.map !== tw) mWin.map = tw;
        mWin.color.setScalar(kw); mSign.color.setScalar(ks); mBlade.color.setScalar(0.45 + 0.5 * n);
        mRef.opacity = Math.min(1, (env.wet || 0) * (0.16 + 0.3 * n));
        bMat.opacity = 0.25 + 0.75 * n; bMat.size = 0.4 + 0.25 * n; hMat.opacity = n * 0.85;
        if (LY.Glb && LY.Glb.wind) { LY.Glb.wind.uTime.value = T; LY.Glb.wind.uWind.value = 0.35 + (env.wind || 0) * 1.2; }
        updateLens(T);
        if (!dyn) return;
        if (!inited || (lastP && Math.hypot(px - lastP[0], pz - lastP[1]) > 60)) initPop();
        lastP = [px, pz];
        updateCars(dt, T); updateWalkers(dt, T); draw();
      };
      // le joueur à pied ne traverse pas les voitures du trafic (boîte orientée : longueur réelle du modèle × 2 m)
      const hlOf = c => ((LY.Glb.CAR_HL && LY.Glb.CAR_HL[c.m | 0]) || 2.25) + 0.1;
      D.pushOut = function (pos, r) {
        if (!inited || (o.active && !o.active()) || pos.y > 2.2) return false;
        let hit = false;
        for (const c of cars) {
          if (!c.on) continue;
          const p = carPos(c), dx = pos.x - p[0], dz = pos.z - p[1];
          const a = c.axis === 'x' ? dx : dz, l = c.axis === 'x' ? dz : dx;
          const ha = hlOf(c) + r, hl = 1.0 + r, oa = ha - Math.abs(a), ol = hl - Math.abs(l);
          if (oa <= 0 || ol <= 0) continue;
          hit = true;
          if (oa < ol) { const s = (a < 0 ? -1 : 1) * oa; if (c.axis === 'x') pos.x += s; else pos.z += s; }
          else { const s = (l < 0 ? -1 : 1) * ol; if (c.axis === 'x') pos.z += s; else pos.x += s; }
        }
        return hit;
      };
      // voitures montables autour du joueur (rue.js) : même modèle, même teinte ; prise, la place se libère et une autre arrive plus loin
      D.live = (x, z, r) => {
        const out = []; if (!inited || (o.active && !o.active())) return out;
        for (const c of cars) { if (!c.on) continue; const p = carPos(c); if (Math.abs(p[0] - x) > r || Math.abs(p[1] - z) > r) continue;
          out.push({ x: p[0], z: p[1], y: o.carY ? o.carY(p[0], p[1]) : RY, rot: Math.atan2(...cap(c)), id: LY.Glb.CARS[c.m | 0], col: c.col, v: c.v, take() { c.on = false; } }); }
        return out;
      };
      D.carModels = () => cars.filter(c => c.on).map(c => LY.Glb.CARS[c.m | 0]);   // débogage : silhouettes en circulation
      D.carBoxes = () => cars.filter(c => c.on).map(c => { const p = carPos(c), h = hlOf(c), hx = c.axis === 'x' ? h : 1.0, hz = c.axis === 'x' ? 1.0 : h; return { x0: p[0] - hx, x1: p[0] + hx, z0: p[1] - hz, z1: p[1] + hz, axis: c.axis, L: c.L }; });
      D.ready = ready;
      D.counts = () => ({ walkers: walkers.filter(w => w.on).length, cars: cars.filter(c => c.on).length, shops: shops.length, blades: nBlade, awnings: nAwn, stalls: nStall, globes: globes.length, lens: lens.length, bulbs: bulbs.length / 3 });
      return D;
    }
  };
})();
