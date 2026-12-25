/* LY10 — habillage réaliste des bâtiments (étape 16 ter) : soubassements, pilastres, bandeaux,
   corniches, appuis et volets, balcons, vitrines et enseignes, toits variés (deux pans, croupe,
   mansarde), cheminées, édicules et terrasses. Tout est fusionné dans les builders de la ville.
   Aléa local par coordonnées : n'altère jamais la suite LY.rand (le debug `step` reste déterministe). */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  // Enseignes : marques inventées (lot 7), chacune avec son emblème dessiné ici (forme + initiales), aucun logo existant
  const SIGNS = ['FOURNIL DES QUAIS', 'CAFÉ CORAIL', 'PHARMACIE DU PHARE', 'TABAC LA VIGIE', 'PRESSING ÉCUME', 'ÉPICERIE SALINE', "LIBRAIRIE L'ENCRE", "FLEURS D'AMBRE",
    'BISTROT DU MOUSSAILLON', 'OPTIQUE LUMEN', 'SALON BRISE', 'PIZZERIA FORNELLA', 'BOUCHERIE ROUSSEL', "FROMAGERIE CAILLE D'OR", 'PÂTISSERIE MIEL & SEL', 'BRASSERIE DU MÔLE'];
  const EMB = ['sun', 'circle', 'cross', 'tower', 'wave', 'diamond', 'drop', 'flower', 'anchor', 'eye', 'wave', 'arch', 'shield', 'hex', 'star', 'anchor'];
  const EMC = ['#e8a25a', '#ff9a3c', '#6ad06a', '#ffc86b', '#fff3dd', '#e8a25a', '#ffc86b', '#ff9a3c', '#fff3dd', '#ffc86b', '#e8a25a', '#ff9a3c', '#fff3dd', '#ffc86b', '#ff9a3c', '#e8a25a'];
  function emblem(g, k, x, y, R) { // emblème original d'une enseigne : forme simple en filet + initiales
    const t = EMB[k], c = EMC[k]; g.save(); g.translate(x, y); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 3; g.beginPath();
    if (t === 'circle') g.arc(0, 0, R, 0, 7);
    else if (t === 'diamond') { g.moveTo(0, -R); g.lineTo(R, 0); g.lineTo(0, R); g.lineTo(-R, 0); g.closePath(); }
    else if (t === 'hex') for (let i = 0; i <= 6; i++) g.lineTo(R * Math.cos(i * Math.PI / 3), R * Math.sin(i * Math.PI / 3));
    else if (t === 'shield') { g.moveTo(-R, -R); g.lineTo(R, -R); g.lineTo(R, 0); g.quadraticCurveTo(R, R * 0.8, 0, R); g.quadraticCurveTo(-R, R * 0.8, -R, 0); g.closePath(); }
    else if (t === 'arch') { g.moveTo(-R, R); g.lineTo(-R, 0); g.arc(0, 0, R, Math.PI, 0); g.lineTo(R, R); g.closePath(); }
    else if (t === 'drop') { g.moveTo(0, -R); g.quadraticCurveTo(R, 0, R * 0.7, R * 0.45); g.arc(0, R * 0.3, R * 0.72, 0.2, Math.PI - 0.2); g.quadraticCurveTo(-R, 0, 0, -R); }
    else if (t === 'star') for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? R * 0.5 : R; g.lineTo(q * Math.cos(a), q * Math.sin(a)); }
    else if (t === 'sun') { g.arc(0, 0, R * 0.55, 0, 7); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.moveTo(R * 0.7 * Math.cos(a), R * 0.7 * Math.sin(a)); g.lineTo(R * Math.cos(a), R * Math.sin(a)); } }
    else if (t === 'wave') { g.arc(0, 0, R, 0, 7); g.moveTo(-R * 0.8, R * 0.35); for (let i = 0; i <= 8; i++) g.lineTo(-R * 0.8 + i * R * 0.2, R * 0.35 + Math.sin(i * 1.6) * R * 0.15); }
    else if (t === 'cross') { const a = R * 0.35; g.moveTo(-a, -R); g.lineTo(a, -R); g.lineTo(a, -a); g.lineTo(R, -a); g.lineTo(R, a); g.lineTo(a, a); g.lineTo(a, R); g.lineTo(-a, R); g.lineTo(-a, a); g.lineTo(-R, a); g.lineTo(-R, -a); g.lineTo(-a, -a); g.closePath(); }
    else if (t === 'tower') { g.moveTo(-R * 0.4, R); g.lineTo(-R * 0.25, -R * 0.5); g.lineTo(R * 0.25, -R * 0.5); g.lineTo(R * 0.4, R); g.closePath(); g.moveTo(-R * 0.45, -R * 0.5); g.lineTo(0, -R); g.lineTo(R * 0.45, -R * 0.5); }
    else if (t === 'flower') for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; g.moveTo(R * 0.55 * Math.cos(a) + R * 0.4, R * 0.55 * Math.sin(a)); g.arc(R * 0.55 * Math.cos(a), R * 0.55 * Math.sin(a), R * 0.4, 0, 7); }
    else if (t === 'anchor') { g.moveTo(0, -R); g.lineTo(0, R); g.moveTo(-R * 0.5, -R * 0.45); g.lineTo(R * 0.5, -R * 0.45); g.moveTo(-R * 0.8, R * 0.2); g.quadraticCurveTo(0, R * 1.3, R * 0.8, R * 0.2); }
    else if (t === 'eye') { g.moveTo(-R, 0); g.quadraticCurveTo(0, -R, R, 0); g.quadraticCurveTo(0, R, -R, 0); g.moveTo(R * 0.35, 0); g.arc(0, 0, R * 0.35, 0, 7); }
    g.stroke();
    if (t === 'circle' || t === 'diamond' || t === 'hex' || t === 'shield' || t === 'arch') { // monogramme dans les formes pleines
      const ini = SIGNS[k].replace(/^(CAFÉ|PRESSING|ÉPICERIE|PIZZERIA|BOUCHERIE|FROMAGERIE) /, '').replace(/[^A-ZÉÈÂÔ ]/g, ' ').split(' ').filter((w) => w.length > 2).map((w) => w[0]).join('').slice(0, 2);
      g.font = '700 ' + Math.round(R * 0.95) + 'px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ini, 0, R * 0.08);
    }
    g.restore();
  }
  const ICON_OF = [1, 1, 0, 7, 6, 6, 7, 6, 1, 4, 3, 5, 6, 6, 2, 1]; // icône de potence par enseigne
  const ROOFC = [0xc94f2c, 0xa8442a, 0x7a3a2a, 0x5a4a44];
  const TH = 0.12; // épaisseur des toitures

  function hashRng(x, z, k) {
    let s = (Math.floor(x * 73.13) * 92821 + Math.floor(z * 41.7) * 68917 + (k || 0) * 1013 + 12345) >>> 0;
    s = ((s ^ 0x5bd1e995) >>> 0) % 2147483647 || 7;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  }
  const C3 = (c) => (c instanceof THREE.Color ? c : new THREE.Color(c));

  /* ---------- Atlas des enseignes (texte mesuré + icônes de potence) ---------- */
  let atlas = null;
  function makeAtlas() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
    const g = cv.getContext('2d'); const rows = [];
    g.fillStyle = '#2a1a14'; g.fillRect(0, 0, 1024, 1024);
    g.font = '700 36px Jost, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    SIGNS.forEach((t, i) => {
      const y = i * 48, w = Math.min(944, Math.ceil(g.measureText(t).width)) + 56;
      g.fillStyle = '#3a2418'; g.fillRect(2, y + 2, w + 20, 44);
      g.strokeStyle = '#7a4a2a'; g.lineWidth = 2; g.strokeRect(4, y + 4, w + 16, 40);
      emblem(g, i, 30, y + 24, 16);
      g.fillStyle = '#ffd9a0'; g.fillText(t, 56, y + 25);
      rows.push({ t, u0: 0, u1: (w + 24) / 1024, v0: 1 - (y + 48) / 1024, v1: 1 - y / 1024, w: (w + 24) * 0.0075 });
    });
    const icons = [];
    const ic = (k, f) => { const x = (k % 8) * 128, y = 768 + Math.floor(k / 8) * 128; g.save(); g.translate(x, y); g.fillStyle = '#2a1a14'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#ffd9a0'; g.lineWidth = 5; g.strokeRect(6, 6, 116, 116); f(g); g.restore(); icons.push({ u0: x / 1024, u1: (x + 128) / 1024, v0: 1 - (y + 128) / 1024, v1: 1 - y / 1024 }); };
    ic(0, (c) => { c.fillStyle = '#6ad06a'; c.fillRect(48, 22, 32, 84); c.fillRect(22, 48, 84, 32); });                 // croix de pharmacie
    ic(1, (c) => { c.fillStyle = '#ffd9a0'; c.fillRect(32, 50, 52, 46); c.beginPath(); c.arc(90, 70, 14, 0, 7); c.lineWidth = 7; c.strokeStyle = '#ffd9a0'; c.stroke(); c.fillRect(24, 100, 72, 8); }); // tasse
    ic(2, (c) => { c.fillStyle = '#e8a25a'; c.beginPath(); c.ellipse(64, 70, 44, 24, 0, Math.PI, 0); c.fill(); c.fillStyle = '#c8782a'; for (let i = 0; i < 4; i++) c.fillRect(32 + i * 18, 52, 6, 20); }); // croissant
    ic(3, (c) => { c.strokeStyle = '#ffd9a0'; c.lineWidth = 7; c.beginPath(); c.moveTo(36, 30); c.lineTo(92, 96); c.moveTo(92, 30); c.lineTo(36, 96); c.stroke(); c.beginPath(); c.arc(32, 100, 12, 0, 7); c.arc(96, 100, 12, 0, 7); c.stroke(); }); // ciseaux
    ic(4, (c) => { c.strokeStyle = '#ffd9a0'; c.lineWidth = 7; c.beginPath(); c.arc(40, 68, 20, 0, 7); c.stroke(); c.beginPath(); c.arc(88, 68, 20, 0, 7); c.stroke(); c.beginPath(); c.moveTo(60, 66); c.lineTo(68, 66); c.stroke(); }); // lunettes
    ic(5, (c) => { c.fillStyle = '#e8a25a'; c.beginPath(); c.moveTo(64, 108); c.lineTo(24, 30); c.lineTo(104, 30); c.fill(); c.fillStyle = '#b8473a'; [[52, 48], [74, 52], [62, 76]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); }); }); // pizza
    ic(6, (c) => { c.fillStyle = '#ffd9a0'; c.fillRect(30, 40, 68, 60); c.fillStyle = '#2a1a14'; c.fillRect(42, 52, 44, 8); c.fillRect(42, 70, 44, 8); }); // boutique
    ic(7, (c) => { c.fillStyle = '#ffd9a0'; c.fillRect(34, 26, 60, 78); c.fillStyle = '#2a1a14'; for (let i = 0; i < 4; i++) c.fillRect(44, 40 + i * 14, 40, 5); }); // journal / livre
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    atlas = { tex, rows, icons };
    return atlas;
  }

  const Bat = LY.Bat = {
    recs: [], list: [], avoid: [], fpCount: 0,
    stats: { pilaster: 0, plinth: 0, band: 0, cornice: 0, sill: 0, shutter: 0, balcony: 0, shop: 0, sign: 0, blade: 0, door: 0,
      roofs: {}, chimney: 0, dormer: 0, ac: 0, tank: 0, terrace: 0, parapet: 0, texts: [], cols: [], boxes: [], ly10: 0, towers: 0, lod: 0 },
    init(o) {
      this.plain = o.plain; this.glow = o.glow; this.sign = new LY.Builder(); this.fb = {}; this.inst = {};
      this.lod = (LY.gfx && LY.gfx.lod) || 0; this.stats.lod = this.lod;
      makeAtlas();
    },
    // Enregistre un bâtiment ; l'habillage est construit dans finish()
    add(d) { d.n = 0; this.recs.push(d); return d; },
    signMaterial() {
      return new THREE.MeshPhongMaterial({ shininess: 0, specular: 0, map: atlas.tex, emissiveMap: atlas.tex, emissive: 0x999999, vertexColors: true,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    },
    col(c) { const k = C3(c).getHex(); if (this.stats.cols.indexOf(k) < 0) this.stats.cols.push(k); return k; }
  };

  /* Modules de façade Sculta (assets/props, lot 7) : instances posées par world.js quand les GLB sont chargés ;
     sinon les formes simples équivalentes de Bat.fb restent visibles. rot : +z du modèle (saillie) = normale extérieure de la façade. */
  const ROT = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
  const fbB = (nm) => Bat.fb[nm] || (Bat.fb[nm] = new LY.Builder());   // formes simples de repli d'un module (cachées une fois le GLB posé)
  function inst(nm, F, t, y, d, o) { const p = F.P(t, y, d); (Bat.inst[nm] || (Bat.inst[nm] = [])).push(Object.assign({ x: p[0], y: p[1], z: p[2], rot: ROT[F.f] }, o)); }
  /* ---------- Repère de façade ---------- */
  function frame(r, f) {
    const { x0, z0, x1, z1 } = r;
    const len = f < 2 ? x1 - x0 : z1 - z0;
    const P = f === 0 ? (t, y, d) => [x0 + t, y, z1 + d] : f === 1 ? (t, y, d) => [x1 - t, y, z0 - d]
      : f === 2 ? (t, y, d) => [x1 + d, y, z1 - t] : (t, y, d) => [x0 - d, y, z0 + t];
    return { f, len, P };
  }
  function fbox(B, F, t0, t1, y0, y1, d0, d1, col, o) {
    const a = F.P(t0, y0, d0), b = F.P(t1, y1, d1);
    B.box(Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2]), col, o || {});
  }
  // quad plat sur la façade (vers l'extérieur), uv = [u0,v0,u1,v1]
  function fquad(B, F, t0, t1, y0, y1, d, col, uv) {
    const u = uv ? [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]] : null;
    B.quad(F.P(t0, y0, d), F.P(t1, y0, d), F.P(t1, y1, d), F.P(t0, y1, d), col, u);
  }
  // quad latéral (plan t = const) tourné vers +t (dir>0) ou -t
  function squad(B, F, t, y0, y1, d0, d1, dir, col, uv) {
    const u = uv ? [uv[2], uv[1], uv[2], uv[3], uv[0], uv[3], uv[0], uv[1]] : null;
    if (dir > 0) B.quad(F.P(t, y0, d0), F.P(t, y1, d0), F.P(t, y1, d1), F.P(t, y0, d1), col, u);
    else B.quad(F.P(t, y0, d1), F.P(t, y1, d1), F.P(t, y1, d0), F.P(t, y0, d0), col, u);
  }
  // segments [a,b] privés des plages interdites
  function split(a, b, av) {
    let segs = [[a, b]];
    for (const [p, q] of av) {
      const n = [];
      for (const [s, e] of segs) { if (q <= s || p >= e) n.push([s, e]); else { if (p > s) n.push([s, p]); if (q < e) n.push([q, e]); } }
      segs = n;
    }
    return segs.filter(([s, e]) => e - s > 0.05);
  }
  function faceAvoid(r, F) {
    const out = [];
    for (const a of Bat.avoid) {
      let t = null;
      if (F.f === 0 && a.ax === 'z' && Math.abs(a.z - r.z1) < 0.02) t = a.x - r.x0;
      else if (F.f === 1 && a.ax === 'z' && Math.abs(a.z - r.z0) < 0.02) t = r.x1 - a.x;
      else if (F.f === 2 && a.ax === 'x' && Math.abs(a.x - r.x1) < 0.02) t = r.z1 - a.z;
      else if (F.f === 3 && a.ax === 'x' && Math.abs(a.x - r.x0) < 0.02) t = a.z - r.z0;
      if (t !== null && t > -a.w && t < F.len + a.w) out.push([t - a.w, t + a.w, a.kind]);
    }
    return out;
  }

  /* ---------- Toits en pente ---------- */
  // Repère local (u le long du faîtage, w en travers) ; flip = repère miroir
  function roofFrame(r) {
    const alongX = r.x1 - r.x0 >= r.z1 - r.z0;
    return alongX ? { u0: r.x0, u1: r.x1, w0: r.z0, w1: r.z1, M: (u, y, w) => [u, y, w], flip: false }
      : { u0: r.z0, u1: r.z1, w0: r.x0, w1: r.x1, M: (u, y, w) => [w, y, u], flip: true };
  }
  function Q(B, L, a, b, c, d, col) { a = L.M(...a); b = L.M(...b); c = L.M(...c); d = L.M(...d); if (L.flip) B.quad(a, d, c, b, col); else B.quad(a, b, c, d, col); }
  function Tri(B, L, a, b, c, col) {
    a = L.M(...a); b = L.M(...b); c = L.M(...c); if (L.flip) { const t = b; b = c; c = t; }
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    B._tri(a, b, c, nx / l, ny / l, nz / l, col);
  }
  // surface supérieure + sous-face + rive : liste de polygones (quads) sur le plan du toit
  function slab(B, L, quads, col, under) {
    for (const q of quads) {
      Q(B, L, q[0], q[1], q[2], q[3], col);
      const dn = q.map((p) => [p[0], p[1] - TH, p[2]]);
      Q(B, L, dn[0], dn[3], dn[2], dn[1], under);
    }
  }
  function pitched(r, rng) {
    const B = Bat.plain, L = roofFrame(r), lod = Bat.lod;
    const { u0, u1, w0, w1 } = L, H = r.H, hd = (w1 - w0) / 2, wm = (w0 + w1) / 2;
    const pickR = rng();
    let type = pickR < 0.5 ? 'gable' : pickR < 0.8 ? 'hip' : 'mansard';
    if (type === 'mansard' && Math.min(u1 - u0, w1 - w0) < 8) type = 'hip';
    if (r.forceGable) type = 'gable';
    const h = Math.min(r.rh || 3.2, hd * 0.75, 3.4);
    const col = C3(type === 'mansard' ? 0x4e3e3a : ROOFC[Math.floor(rng() * ROOFC.length)]);
    const dark = col.clone().multiplyScalar(0.82), under = col.clone().multiplyScalar(0.55), fac = C3(r.col);
    Bat.col(col);
    const yT = H + h;
    let s, ov, roofY;
    if (type === 'gable') {
      s = h / hd; ov = 0.4; const ro = 0.25, ye = H - s * ov, ua = u0 - ro, ub = u1 + ro, E0 = w0 - ov, E1 = w1 + ov;
      Q(B, L, [ua, ye, E1], [ub, ye, E1], [ub, yT, wm], [ua, yT, wm], col);
      Q(B, L, [ub, ye, E0], [ua, ye, E0], [ua, yT, wm], [ub, yT, wm], dark);
      const dy = -TH;
      Q(B, L, [ua, ye + dy, E1], [ua, yT + dy, wm], [ub, yT + dy, wm], [ub, ye + dy, E1], under);
      Q(B, L, [ub, ye + dy, E0], [ub, yT + dy, wm], [ua, yT + dy, wm], [ua, ye + dy, E0], under);
      // bandeaux d'égout
      Q(B, L, [ua, ye - TH, E1], [ub, ye - TH, E1], [ub, ye, E1], [ua, ye, E1], dark);
      Q(B, L, [ub, ye - TH, E0], [ua, ye - TH, E0], [ua, ye, E0], [ub, ye, E0], dark);
      // rives (côtés pignon)
      Q(B, L, [ua, ye - TH, E1], [ua, ye, E1], [ua, yT, wm], [ua, yT - TH, wm], dark);
      Q(B, L, [ua, yT - TH, wm], [ua, yT, wm], [ua, ye, E0], [ua, ye - TH, E0], dark);
      Q(B, L, [ub, ye - TH, E1], [ub, yT - TH, wm], [ub, yT, wm], [ub, ye, E1], dark);
      Q(B, L, [ub, yT - TH, wm], [ub, ye - TH, E0], [ub, ye, E0], [ub, yT, wm], dark);
      // pignons maçonnés, dans le plan des murs
      Tri(B, L, [u0, H, w0], [u0, H, w1], [u0, yT - 0.06, wm], fac);
      Tri(B, L, [u1, H, w1], [u1, H, w0], [u1, yT - 0.06, wm], fac);
      if (lod >= 1) { const p0 = L.M(ua, yT - 0.05, wm - 0.15), p1 = L.M(ub, yT + 0.08, wm + 0.15); B.box(Math.min(p0[0], p1[0]), yT - 0.05, Math.min(p0[2], p1[2]), Math.max(p0[0], p1[0]), yT + 0.08, Math.max(p0[2], p1[2]), dark, {}); }
      roofY = (u, w) => H + Math.min(s * Math.min(w - w0, w1 - w), h);
    } else if (type === 'hip') {
      s = h / hd; ov = 0.4; const ye = H - s * ov, U0 = u0 - ov, U1 = u1 + ov, E0 = w0 - ov, E1 = w1 + ov;
      const ra = u0 + hd, rb = Math.max(ra, u1 - hd);
      const top = [[[U0, ye, E1], [U1, ye, E1], [rb, yT, wm], [ra, yT, wm]], [[U1, ye, E0], [U0, ye, E0], [ra, yT, wm], [rb, yT, wm]],
        [[U1, ye, E1], [U1, ye, E0], [rb, yT, wm], [rb, yT, wm]], [[U0, ye, E0], [U0, ye, E1], [ra, yT, wm], [ra, yT, wm]]];
      top.forEach((q, i) => { Q(B, L, q[0], q[1], q[2], q[3], i % 2 ? dark : col); const dn = q.map((p) => [p[0], p[1] - TH, p[2]]); Q(B, L, dn[0], dn[3], dn[2], dn[1], under); });
      Q(B, L, [U0, ye - TH, E1], [U1, ye - TH, E1], [U1, ye, E1], [U0, ye, E1], dark);
      Q(B, L, [U1, ye - TH, E0], [U0, ye - TH, E0], [U0, ye, E0], [U1, ye, E0], dark);
      Q(B, L, [U1, ye - TH, E1], [U1, ye - TH, E0], [U1, ye, E0], [U1, ye, E1], dark);
      Q(B, L, [U0, ye - TH, E0], [U0, ye - TH, E1], [U0, ye, E1], [U0, ye, E0], dark);
      if (lod >= 1 && rb - ra > 0.5) { const p0 = L.M(ra, yT - 0.05, wm - 0.15), p1 = L.M(rb, yT + 0.08, wm + 0.15); B.box(Math.min(p0[0], p1[0]), yT - 0.05, Math.min(p0[2], p1[2]), Math.max(p0[0], p1[0]), yT + 0.08, Math.max(p0[2], p1[2]), dark, {}); }
      roofY = (u, w) => H + Math.min(s * Math.min(w - w0, w1 - w, u - u0, u1 - u), h);
    } else {
      s = 2.4; ov = 0.2; const hm = 2.4, ye = H - s * ov, U0 = u0 - ov, U1 = u1 + ov, E0 = w0 - ov, E1 = w1 + ov;
      const a0 = u0 + 1, a1 = u1 - 1, b0 = w0 + 1, b1 = w1 - 1, yt = H + hm;
      const q = [[[U0, ye, E1], [U1, ye, E1], [a1, yt, b1], [a0, yt, b1]], [[U1, ye, E0], [U0, ye, E0], [a0, yt, b0], [a1, yt, b0]],
        [[U1, ye, E1], [U1, ye, E0], [a1, yt, b0], [a1, yt, b1]], [[U0, ye, E0], [U0, ye, E1], [a0, yt, b1], [a0, yt, b0]]];
      slab(B, L, q, col, under);
      Q(B, L, [a0, yt, b1], [a1, yt, b1], [a1, yt, b0], [a0, yt, b0], C3(0x6a5a50));
      Q(B, L, [U0, ye - TH, E1], [U1, ye - TH, E1], [U1, ye, E1], [U0, ye, E1], dark);
      Q(B, L, [U1, ye - TH, E0], [U0, ye - TH, E0], [U0, ye, E0], [U1, ye, E0], dark);
      Q(B, L, [U1, ye - TH, E1], [U1, ye - TH, E0], [U1, ye, E0], [U1, ye, E1], dark);
      Q(B, L, [U0, ye - TH, E0], [U0, ye - TH, E1], [U0, ye, E1], [U0, ye, E0], dark);
      // lucarnes (haut / ultra)
      if (lod >= 2) {
        const wc = C3(0xffc27a).multiplyScalar(0.75);
        for (let u = u0 + 2.2; u <= u1 - 2.2; u += 3) for (const side of [1, -1]) {
          const wf = side > 0 ? w1 - 0.5 : w0 + 0.5, wb = side > 0 ? w1 - 1.5 : w0 + 1.5;
          const p0 = L.M(u - 0.6, H + 0.2, Math.min(wf, wb)), p1 = L.M(u + 0.6, H + 1.9, Math.max(wf, wb));
          B.box(Math.min(p0[0], p1[0]), H + 0.2, Math.min(p0[2], p1[2]), Math.max(p0[0], p1[0]), H + 1.9, Math.max(p0[2], p1[2]), fac, {});
          const c0 = L.M(u - 0.7, H + 1.9, Math.min(wf + 0.1 * side, wb)), c1 = L.M(u + 0.7, H + 2.02, Math.max(wf + 0.1 * side, wb));
          B.box(Math.min(c0[0], c1[0]), H + 1.9, Math.min(c0[2], c1[2]), Math.max(c0[0], c1[0]), H + 2.02, Math.max(c0[2], c1[2]), dark, {});
          const g0 = L.M(u - 0.4, H + 1.3, wf), g1 = L.M(u + 0.4, H + 1.78, wf + 0.03 * side);
          Bat.glow.box(Math.min(g0[0], g1[0]), H + 1.3, Math.min(g0[2], g1[2]), Math.max(g0[0], g1[0]), H + 1.78, Math.max(g0[2], g1[2]), wc, {});
          Bat.stats.dormer++; r.n++;
        }
      }
      roofY = (u, w) => H + Math.min(s * Math.min(w - w0, w1 - w, u - u0, u1 - u), hm);
    }
    // cheminée
    const inset = type === 'mansard' ? 1.6 : 0.8;
    if (hd > 2 && u1 - u0 > 2 * inset + 1) {
      const cu = u0 + inset + rng() * (u1 - u0 - 2 * inset - 0.6);
      let cw;
      if (type === 'mansard') cw = w0 + inset + rng() * (w1 - w0 - 2 * inset - 0.6);
      else { const span = Math.max(0, hd - inset - 0.75); cw = rng() < 0.5 ? w0 + inset + rng() * span : wm + 0.15 + rng() * span; }
      if (type === 'mansard' && Bat.lod >= 2) { // pas dans une lucarne
        const near = (cu - (u0 + 2.2)) % 3; if (near > -0.8 && near < 1.4 && (cw < w0 + 1.6 || cw > w1 - 2.2)) cw = wm - 0.3;
      }
      const ytop = Math.max(roofY(cu, cw), roofY(cu + 0.6, cw), roofY(cu, cw + 0.6), roofY(cu + 0.6, cw + 0.6)) + 0.9;
      const cc = C3(0x8a5a44), FB = fbB('cheminee');
      // souche Sculta (1,8 m sous le haut du conduit : bandeau, couronnement, mitrons) ; fût simple en dessous, en léger retrait (caché dans la souche)
      const yb = ytop - 1.7;
      if (yb > H) { const q0 = L.M(cu + 0.01, H, cw + 0.01), q1 = L.M(cu + 0.59, yb, cw + 0.59); B.box(Math.min(q0[0], q1[0]), H, Math.min(q0[2], q1[2]), Math.max(q0[0], q1[0]), yb, Math.max(q0[2], q1[2]), cc, {}); }
      const pc = L.M(cu + 0.3, 0, cw + 0.3); (Bat.inst.cheminee || (Bat.inst.cheminee = [])).push({ x: pc[0], y: ytop - 1.8, z: pc[2], rot: 0 });
      const p0 = L.M(cu, H, cw), p1 = L.M(cu + 0.6, ytop, cw + 0.6);
      FB.box(Math.min(p0[0], p1[0]), Math.max(H, yb - 0.1), Math.min(p0[2], p1[2]), Math.max(p0[0], p1[0]), ytop, Math.max(p0[2], p1[2]), cc, {});
      const k0 = L.M(cu - 0.08, ytop, cw - 0.08), k1 = L.M(cu + 0.68, ytop + 0.1, cw + 0.68);
      FB.box(Math.min(k0[0], k1[0]), ytop, Math.min(k0[2], k1[2]), Math.max(k0[0], k1[0]), ytop + 0.1, Math.max(k0[2], k1[2]), C3(0x5a3a2a), {});
      Bat.stats.chimney++; r.n++;
    }
    r.roof = type; r.cornS = s; r.n++;
    Bat.stats.roofs[type] = (Bat.stats.roofs[type] || 0) + 1;
  }

  /* ---------- Toit plat ---------- */
  function flat(r, rng, isBest) {
    const B = Bat.plain, { x0, z0, x1, z1, H } = r, lod = Bat.lod;
    if (r.hotel) { // toit nu : la terrasse est posée par js/piscine.js ou js/rooftop.js
      B.box(x0 + 0.1, H, z0 + 0.1, x1 - 0.1, H + 0.02, z1 - 0.1, C3(0x8a7a6a), { top: true });
      r.roof = 'flat'; r.n++; Bat.stats.roofs.flat = (Bat.stats.roofs.flat || 0) + 1; return;
    }
    const pc = C3(r.col).clone().multiplyScalar(0.85);
    B.box(x0, H, z0, x1, H + 0.6, z0 + 0.25, pc, {}); B.box(x0, H, z1 - 0.25, x1, H + 0.6, z1, pc, {});
    B.box(x0, H, z0 + 0.25, x0 + 0.25, H + 0.6, z1 - 0.25, pc, {}); B.box(x1 - 0.25, H, z0 + 0.25, x1, H + 0.6, z1 - 0.25, pc, {});
    B.box(x0 + 0.25, H, z0 + 0.25, x1 - 0.25, H + 0.02, z1 - 0.25, C3(0x5a4034), { top: true });
    // couvertine du parapet
    if (lod >= 1) {
      const cc = pc.clone().multiplyScalar(0.8);
      B.box(x0 - 0.04, H + 0.6, z0 - 0.04, x1 + 0.04, H + 0.66, z0 + 0.29, cc, { bottom: true });
      B.box(x0 - 0.04, H + 0.6, z1 - 0.29, x1 + 0.04, H + 0.66, z1 + 0.04, cc, { bottom: true });
      B.box(x0 - 0.04, H + 0.6, z0 + 0.29, x0 + 0.29, H + 0.66, z1 - 0.29, cc, { bottom: true });
      B.box(x1 - 0.29, H + 0.6, z0 + 0.29, x1 + 0.04, H + 0.66, z1 - 0.29, cc, { bottom: true });
    }
    Bat.stats.parapet++; r.n++;
    r.roof = 'flat'; Bat.stats.roofs.flat = (Bat.stats.roofs.flat || 0) + 1;
    const taken = [];
    const stair = isBest ? [ (x0 + x1) / 2 - 1.6, z1 - 6.0, (x0 + x1) / 2 + 1.6, z1 - 3.2 ] : null;
    const hit = (a, m) => a[0] - m < x1 && 0;
    void hit;
    const ov = (a, b, m) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
    for (const h of (r.housings || [])) {
      if (stair && ov(h, stair, 0.05)) continue;
      if (taken.some((t) => ov(h, t, 0.02))) continue;
      B.box(h[0], H, h[1], h[2], H + h[4], h[3], C3(0x7a6658), {});
      // porte d'édicule + rive
      if (lod >= 1) B.box(h[0] - 0.05, H + h[4], h[1] - 0.05, h[2] + 0.05, H + h[4] + 0.08, h[3] + 0.05, C3(0x5a4a40), { bottom: true });
      taken.push(h);
    }
    if (r.ant) taken.push([(x0 + x1) / 2 - 0.5, (z0 + z1) / 2 - 0.5, (x0 + x1) / 2 + 0.5, (z0 + z1) / 2 + 0.5]);
    if (isBest) { if (stair) taken.push(stair); return; }
    const place = (w, d) => {
      for (let k = 0; k < 8; k++) {
        const ax = x0 + 0.6 + rng() * Math.max(0, x1 - x0 - 1.2 - w), az = z0 + 0.6 + rng() * Math.max(0, z1 - z0 - 1.2 - d);
        const b = [ax, az, ax + w, az + d];
        if (b[2] > x1 - 0.6 || b[3] > z1 - 0.6) continue;
        if (!taken.some((t) => ov(b, t, 0.25))) { taken.push(b); return b; }
      }
      return null;
    };
    const y = H + 0.02;
    const nac = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < nac; i++) {
      const b = place(0.9, 0.7); if (!b) break;
      B.box(b[0], y, b[1], b[2], y + 0.62, b[3], C3(0xb8a898), {});
      if (lod >= 1) B.box(b[0] + 0.15, y + 0.62, b[1] + 0.1, b[2] - 0.15, y + 0.66, b[3] - 0.1, C3(0x4a3a32), {});
      Bat.stats.ac++; r.n++;
    }
    if (lod >= 1 && rng() < 0.45) {
      const b = place(1.4, 1.4);
      if (b) {
        const cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, lc = C3(0x3a2a22);
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box(cx + sx * 0.45 - 0.05, y, cz + sz * 0.45 - 0.05, cx + sx * 0.45 + 0.05, y + 0.6, cz + sz * 0.45 + 0.05, lc, {});
        B.box(cx - 0.55, y + 0.6, cz - 0.55, cx + 0.55, y + 0.66, cz + 0.55, lc, { bottom: true });
        const m = new THREE.Matrix4().makeTranslation(cx, y + 1.26, cz);
        B.geom(new THREE.CylinderGeometry(0.6, 0.6, 1.2, lod >= 2 ? 14 : 8), m, C3(0x8a6a52));
        B.geom(new THREE.ConeGeometry(0.64, 0.3, lod >= 2 ? 14 : 8), new THREE.Matrix4().makeTranslation(cx, y + 2.01, cz), C3(0x6a4a3a));
        Bat.stats.tank++; r.n++;
      }
    }
    if (lod >= 1 && r.floors <= 7 && rng() < 0.3) {
      const b = place(4, 3);
      if (b) {
        B.box(b[0], y, b[1], b[2], y + 0.1, b[3], C3(0x8a5a3a), {});
        const pl = C3(0x6a4a36), leaf = C3(0x6a7a2a);
        B.box(b[0] + 0.1, y + 0.1, b[1] + 0.1, b[0] + 1.1, y + 0.5, b[1] + 0.5, pl, {});
        B.box(b[0] + 0.2, y + 0.5, b[1] + 0.15, b[0] + 1.0, y + 0.8, b[1] + 0.45, leaf, {});
        B.box(b[2] - 1.1, y + 0.1, b[1] + 0.1, b[2] - 0.1, y + 0.5, b[1] + 0.5, pl, {});
        B.box(b[2] - 1.0, y + 0.5, b[1] + 0.15, b[2] - 0.2, y + 0.8, b[1] + 0.45, leaf, {});
        const wc = C3(0x5a3a26);
        for (const [px, pz] of [[b[0] + 0.15, b[3] - 0.25], [b[2] - 0.25, b[3] - 0.25], [b[0] + 0.15, b[1] + 0.95], [b[2] - 0.25, b[1] + 0.95]]) B.box(px, y + 0.1, pz, px + 0.1, y + 2.3, pz + 0.1, wc, {});
        for (let x = b[0] + 0.15; x <= b[2] - 0.2; x += 0.6) B.box(x, y + 2.3, b[1] + 0.85, x + 0.08, y + 2.4, b[3] - 0.1, wc, { bottom: true });
        Bat.stats.terrace++; r.n++;
      }
    }
  }

  /* ---------- Façades ---------- */
  function facadeDecor(r, f, budget) {
    const B = Bat.plain, G = Bat.glow, lod = Bat.lod, F = frame(r, f), len = F.len, st = Bat.stats;
    const street = r.street[f], shop = r.shop === f && street && len >= 6;
    const col = C3(r.col), dk = col.clone().multiplyScalar(0.78), lt = col.clone().lerp(C3(0xfff0dc), 0.35);
    const av = faceAvoid(r, F), avR = av.map((a) => [a[0], a[1]]);
    const pitchedRoof = r.roof !== 'flat';
    const ctop = pitchedRoof ? r.H - 0.18 * (r.cornS || 1) - 0.15 : r.H + 0.05;
    const cbot = pitchedRoof ? Math.max(ctop - 0.3, r.H - 0.74, r.yf + 0.4) : r.H - 0.3;
    const yf = r.yf, gnd = r.kind === 'bld';
    const plinthFace = r.kind === 'garage' ? f !== 0 : true;
    const END = len + 0.06;
    // soubassement
    if (plinthFace) {
      const te = shop ? [[0, 0.6], [len - 0.6, END]] : [[0, len + 0.05]];
      for (const [a, b] of te) for (const [s, e] of split(a, b, avR)) { fbox(B, F, s, e, 0.16, 0.6, 0, 0.05, dk); st.plinth++; r.n++; }
    }
    // pilastres d'angle
    if (lod >= 1 || !gnd) {
      const py0 = gnd ? 0.6 : (r.kind === 'garage' && f === 0 ? yf : 0.6);
      fbox(B, F, 0, 0.45, py0, cbot - 0.01, 0, 0.06, lt); fbox(B, F, len - 0.45, END, py0, cbot - 0.01, 0, 0.06, lt);
      st.pilaster += 2; r.n++;
      if (lod >= 2) for (let yq = py0 + 0.04, k = 0; yq + 0.46 < cbot - 0.02; yq += 0.5, k++) { // chaînage d'angle : harpes alternées en légère saillie
        const w = k % 2 ? 0.45 : 0.68;
        fbox(B, F, 0.02, w, yq, yq + 0.44, 0, 0.075, lt); fbox(B, F, len - w, END - 0.02, yq, yq + 0.44, 0, 0.075, lt);
      }
    }
    // bandeaux d'étage (bâtiments) / bandeau de dalle (salles, garage)
    if (lod >= 1 && gnd) {
      for (let k = 1; 3 * k + 0.12 < cbot - 0.1; k++) {
        if (k === 1 && (shop || r.awn === f)) continue;
        fbox(B, F, 0.45, len - 0.45, 3 * k - 0.06, 3 * k + 0.12, 0, 0.05, lt); st.band++; r.n++;
      }
    } else if (!gnd) {
      // la dalle couvre aussi une rangée de fenêtres coupée par le bas de la façade texturée
      const kk = Math.floor(yf / 3), cut = 3 * kk + 0.72 < yf && 3 * kk + 2.4 > yf + 0.05;
      fbox(B, F, 0.45, len - 0.45, yf - 0.3, cut ? 3 * kk + 2.48 : yf + 0.05, 0, 0.07, lt); st.band++; r.n++;
    }
    // corniche
    // haut/ultra : corniche moulurée Sculta à modillons, tronçons de 3 m mis à l'échelle (le dernier recouvre l'angle) ; sinon formes simples
    const ks = (ctop - cbot) / 0.3, Lc = len + 0.25 * ks, useC = lod >= 2 && Lc >= 3 * ks, CB = useC ? fbB('corniche') : B;
    if (useC) for (let j = 0, n = Math.ceil(Lc / (3 * ks) - 0.02); j < n; j++) inst('corniche', F, Math.min(j * 3 * ks, Lc - 3 * ks), cbot, 0, { s: ks });
    fbox(CB, F, 0, len + (pitchedRoof ? 0.18 : 0.25), cbot, ctop, 0, pitchedRoof ? 0.18 : 0.25, lt, { bottom: true });
    st.cornice++; r.n++;
    if (lod >= 1) fbox(CB, F, 0.1, len - 0.04, cbot - 0.12, cbot, 0, pitchedRoof ? 0.1 : 0.14, lt, { bottom: true });   // doucine sous la corniche : profil en gradins
    // descente d'eau pluviale (zinc laqué sombre) en bout de façade sur rue, avec dauphin au pied
    if (street && lod >= 1 && gnd && !avR.some(([p, q]) => q > len - 0.7 && p < len - 0.35)) {
      const h = cbot - 0.3, sg = lod >= 2 ? 12 : 8, pc = C3(0x3a3430), m = new THREE.Matrix4(), p0 = F.P(len - 0.53, 0.3 + h / 2, 0.1);
      B.geom(new THREE.CylinderGeometry(0.045, 0.045, h, sg, 1, true), m.makeTranslation(p0[0], p0[1], p0[2]), pc);
      const p1 = F.P(len - 0.53, cbot - 0.05, 0.12);
      B.geom(new THREE.CylinderGeometry(0.09, 0.05, 0.22, sg), m.makeTranslation(p1[0], p1[1], p1[2]), pc);
      for (let y = 1.6; y < h; y += 2.4) { const pb = F.P(len - 0.53, y, 0.05); B.geom(new THREE.CylinderGeometry(0.06, 0.06, 0.05, sg), m.makeTranslation(pb[0], pb[1], pb[2]), pc); }
      st.gutter = (st.gutter || 0) + 1; r.n++;
    }
    if (street && lod >= 1 && budget.frise > 0 && gnd) frise(r, f, F, cbot, budget);
    // vitrine + enseigne
    let doorT = null;
    if (shop) {
      const ta = 0.6, tb = len - 0.6, glass = C3(0x5a3a26), fr = C3(0x3a2418);
      for (const [s, e] of split(ta, tb, avR)) {
        G.box(...box2(F, s, e, 0.16, 2.6, 0, 0.03), glass, {});
        for (let t = s; t <= e + 0.001; t += Math.max(1.6, (e - s) / Math.max(1, Math.round((e - s) / 2.2)))) { const m0 = Math.min(Math.max(s, t - 0.04), e - 0.08); fbox(B, F, m0, m0 + 0.08, 0.16, 2.6, 0, 0.05, fr); }
        fbox(B, F, s, e, 2.6, 2.75, 0, 0.06, fr);
      }
      fbox(B, F, 0.45, len - 0.45, 3.22, 3.68, 0, 0.05, C3(0x3a2418));
      const rng = hashRng(r.x0 + f, r.z0, 3), si = Math.floor(rng() * SIGNS.length), row = atlas.rows[si];
      const sw = Math.min(row.w, len - 1.4), tc = len / 2, white = C3(0xffffff);
      fquad(Bat.sign, F, tc - sw / 2, tc + sw / 2, 3.27, 3.63, 0.055, white, [row.u0, row.v0, row.u0 + (row.u1 - row.u0) * (sw / row.w), row.v1]);
      st.shop++; st.sign++; r.n++; if (st.texts.indexOf(row.t) < 0) st.texts.push(row.t);
      const pot = F.P(0.36, 3.8, 0.5), nue = Math.hypot(pot[0] + 17.65, pot[2] - 32.5) < 1; // Cobalt (js/rue_nuit.js) a sa propre façade : pas de potence devant
      if (lod >= 1 && !nue) { // enseigne en potence
        const ic = atlas.icons[ICON_OF[si]], uv = [ic.u0, ic.v0, ic.u1, ic.v1];
        fbox(B, F, 0.33, 0.39, 3.4, 4.2, 0.15, 0.85, C3(0x2a1a14));
        fbox(B, F, 0.3, 0.42, 4.2, 4.26, 0.06, 0.9, C3(0x3a2a22), { bottom: true });
        squad(Bat.sign, F, 0.325, 3.5, 4.1, 0.2, 0.8, -1, white, uv);
        squad(Bat.sign, F, 0.395, 3.5, 4.1, 0.2, 0.8, 1, white, uv);
        const a = F.P(0.3, 3.4, 0.06), b = F.P(0.42, 4.26, 0.9);
        st.boxes.push(['blade', Math.min(a[0], b[0]), 3.4, Math.min(a[2], b[2]), Math.max(a[0], b[0]), 4.26, Math.max(a[2], b[2])]);
        st.blade++;
      }
    } else if (street && gnd && len >= 5 && !av.some((a) => a[2] === 'door')) {
      // porte d'entrée d'immeuble à la fenêtre la plus proche du milieu
      const i = Math.max(0, Math.min(Math.floor(len / 3) - 1, Math.round((len / 2 - 1.5) / 3)));
      const c = 3 * i + 1.5;
      if (c - 0.85 > 0.45 && c + 0.85 < len - 0.45 && !avR.some(([p, q]) => q > c - 1 && p < c + 1) && !(r.awn === f && c > 0.6 && c < len - 0.6)) {
        doorT = c;
        fbox(B, F, c - 0.85, c + 0.85, 0.16, 2.6, 0, 0.07, C3(0x3a2418));
        fbox(B, F, c - 0.72, c + 0.72, 0.16, 2.5, 0, 0.08, C3(0x5a2a1e));
        G.box(...box2(F, c - 0.6, c + 0.6, 2.0, 2.4, 0.08, 0.085), C3(0xffc27a).multiplyScalar(0.6), {});
        st.door++; r.n++;
      }
    }
    // fenêtres : appuis, volets, balcons (balcons : faces sur rue seulement)
    // faces latérales (pignons visibles depuis les rues transversales) : fenêtres aussi dès LOD 2, sans balcon —
    // plus de grand mur nu
    if (!street && (lod < 2 || len < 5)) return;
    const ncol = Math.floor(len / 3);
    const rng = hashRng(r.x0 * 3 + f, r.z0 * 7, 11), pat = rng();
    const balc = street && r.kind === 'bld' && budget.balc > 0 && pat < 0.6 ? (pat < 0.3 ? 'all' : 'alt') : null;
    const sc = C3(0xe8d8c0), shc = C3([0x5a6a2a, 0x7a3a2a, 0x8a5a2a, 0x6a4a36][Math.floor(rng() * 4)]);
    for (let k = 0; 3 * k + 2.4 <= Math.min(r.H - 0.2, cbot - 0.05); k++) {
      const wy0 = 3 * k + 0.72;
      if (wy0 < yf + 0.1) continue;
      for (let i = 0; i < ncol; i++) {
        const c = 3 * i + 1.5;
        if (c - 0.95 < 0.45 || c + 0.95 > len - 0.45) continue;
        if (k === 0 && (shop || doorT !== null || r.awn === f)) continue;
        if (k === 0 && avR.some(([p, q]) => q > c - 1 && p < c + 1)) continue;
        const wantB = balc && k >= (shop || r.awn === f ? 2 : 1) && (balc === 'all' || i % 2 === 0) && c - 1.0 >= 0.45 && c + 1.0 <= len - 0.5 && 3 * k + 2.4 <= cbot - 0.1;
        if (wantB && budget.balc > 0) {
          budget.balc--;
          const ys = 3 * k + 0.5, rc = C3(0x2a1a14), B = fbB('balcon');
          // balcon Sculta (dalle moulurée, consoles à volutes, garde-corps en fer forgé) ; repli : dalle fine + garde-corps simple
          inst('balcon', F, c, ys, 0, {});
          fbox(B, F, c - 1.0, c + 1.0, ys + 0.07, ys + 0.16, 0, 0.85, C3(0xcbbfb2), { bottom: true });
          fbox(B, F, c - 0.96, c + 0.96, ys, ys + 0.07, 0, 0.78, C3(0xb5a998), { bottom: true });
          if (lod >= 2) {
            fbox(B, F, c - 1.0, c + 1.0, ys + 0.9, ys + 0.95, 0.8, 0.85, rc);
            fbox(B, F, c - 1.0, c - 0.95, ys + 0.9, ys + 0.95, 0, 0.8, rc); fbox(B, F, c + 0.95, c + 1.0, ys + 0.9, ys + 0.95, 0, 0.8, rc);
            const pas = lod >= 3 ? 0.25 : 0.4;
            for (let t = c - 1.0; t <= c + 0.96; t += pas) fbox(B, F, t, t + 0.04, ys + 0.16, ys + 0.9, 0.81, 0.84, rc);
            for (const t of [c - 1.0, c + 0.96]) for (let d = 0.2; d < 0.8; d += pas) fbox(B, F, t, t + 0.04, ys + 0.16, ys + 0.9, d, d + 0.04, rc);
          } else {
            // LOD bas : garde-corps = main courante + panneau bas ajouré (vide entre les deux)
            fbox(B, F, c - 1.0, c + 1.0, ys + 0.88, ys + 0.95, 0.8, 0.85, rc);
            fbox(B, F, c - 1.0, c + 1.0, ys + 0.16, ys + 0.42, 0.81, 0.84, rc);
            fbox(B, F, c - 1.0, c - 0.95, ys + 0.16, ys + 0.95, 0.8, 0.85, rc); fbox(B, F, c + 0.95, c + 1.0, ys + 0.16, ys + 0.95, 0.8, 0.85, rc);
          }
          const a = F.P(c - 1.0, ys, 0), b = F.P(c + 1.0, ys + 0.96, 0.85);
          st.boxes.push(['balcony', Math.min(a[0], b[0]), ys - 0.4, Math.min(a[2], b[2]), Math.max(a[0], b[0]), ys + 0.96, Math.max(a[2], b[2])]);
          st.balcony++; r.n++;
          continue;
        }
        // haut/ultra : fenêtre Sculta (chambranle, appui à consoles, linteau à clé, persiennes teintées) ; sans volets près d'un angle,
        // d'une descente ou d'une parabole (variante à garde-corps). Repli : appui, linteau et volets simples.
        const win = lod >= 2 && budget.win > 0;
        let vol = win && c - 1.5 >= 0.45 && c + 1.5 <= len - 0.65;
        if (lod >= 1 && budget.deco > 0 && decorWin(r, f, k, i, F, c, wy0, budget, win, vol) === 'dish') vol = false;
        if (win) {
          budget.win--;
          const WB = fbB(vol ? 'fenetre' : 'fenetre_nu');
          inst(vol ? 'fenetre' : 'fenetre_nu', F, c, wy0, 0, vol ? { col: shc.getHex() } : {});
          fbox(WB, F, c - 0.8, c + 0.8, wy0 - 0.1, wy0, 0, 0.12, sc, { bottom: true }); st.sill++;
          fbox(WB, F, c - 0.86, c + 0.86, wy0 + 1.7, wy0 + 1.84, 0, 0.06, sc, { bottom: true }); st.lintel = (st.lintel || 0) + 1;   // linteau saillant : fenêtre en relief
          if (vol) { fbox(WB, F, c - 0.94, c - 0.71, wy0, wy0 + 1.68, 0, 0.05, shc); fbox(WB, F, c + 0.71, c + 0.94, wy0, wy0 + 1.68, 0, 0.05, shc); st.shutter += 2; }
          r.n++;
        }
      }
    }
  }
  /* Variété de façade (flot de hachage propre : ne touche pas au flot du bâtiment) :
     jardinières fleuries, stores bannes rayés, paraboles, linge aux fenêtres, frise de carreaux */
  const FLOWERS = [0xe0503a, 0xf2c14e, 0xff8a5a, 0xf4ece0, 0xd8588a], AWN = [0xc94f2c, 0x8a3a1a, 0xd8a040, 0x7a8a3a, 0xa83a3a], CLOTH = [0xf4ece0, 0xf2c14e, 0xe0503a, 0xd8a878, 0x9a6a3a];
  function decorWin(r, f, k, i, F, c, wy0, budget, win, vol) {
    const B = Bat.plain, st = Bat.stats, lod = Bat.lod, h = hashRng(r.x0 * 5 + f + k * 131, r.z0 * 3 + i * 17, 29), u = h();
    if (u < 0.2 && !(win && !vol)) { // jardinière (posée sur l'appui mouluré quand la fenêtre Sculta est là ; pas devant un garde-corps)
      budget.deco--;
      const y = win ? 0.32 : 0, d = win ? -0.06 : 0;
      fbox(B, F, c - 0.7, c + 0.7, wy0 - 0.3 + y, wy0 - 0.08 + y, 0.04 - d, 0.24 + d, C3(0x6a3a22));
      fbox(B, F, c - 0.66, c + 0.66, wy0 - 0.08 + y, wy0 + 0.1 + y, 0.07 - d, 0.21 + d, C3(0x3f6a2a));
      for (let t = c - 0.58; t < c + 0.6; t += 0.2) fbox(B, F, t, t + 0.12, wy0 + 0.1 + y, wy0 + 0.22 + y, 0.09 - d + h() * 0.04, 0.19 + d, C3(FLOWERS[Math.floor(h() * FLOWERS.length)]));
      st.deco = (st.deco || 0) + 1; r.n++;
    } else if (u < 0.32 && k >= 1 && lod >= 2) { // store banne rayé (au-dessus du linteau et de sa clé)
      budget.deco--;
      const a = C3(AWN[Math.floor(h() * AWN.length)]), b = C3(0xf0e2c8), y = win ? 0.33 : 0;
      for (let s = 0; s < 6; s++) { const t0 = c - 0.9 + s * 0.3; fbox(B, F, t0, t0 + 0.3, wy0 + 1.7 + y, wy0 + 1.78 + y, 0.02, 0.28, s % 2 ? b : a); fbox(B, F, t0, t0 + 0.3, wy0 + 1.62 + y, wy0 + 1.7 + y, 0.28, 0.6, s % 2 ? b : a); }
      st.deco = (st.deco || 0) + 1; r.n++;
    } else if (u < 0.38 && k >= 1) { // parabole (disque + bras)
      budget.deco--;
      const x = c + (h() < 0.5 ? -1.15 : 1.15), w = C3(0xe8e0d0);
      fbox(B, F, x - 0.03, x + 0.03, wy0 + 0.6, wy0 + 0.66, 0, 0.3, C3(0x3a2a22));
      fbox(B, F, x - 0.24, x + 0.24, wy0 + 0.4, wy0 + 0.88, 0.3, 0.38, w); fbox(B, F, x - 0.12, x + 0.12, wy0 + 0.52, wy0 + 0.76, 0.38, 0.46, C3(0xb8a890));
      st.deco = (st.deco || 0) + 1; r.n++; return 'dish';
    } else if (u < 0.45 && k >= 1 && lod >= 2) { // linge qui sèche
      budget.deco--;
      fbox(B, F, c - 0.9, c + 0.9, wy0 + 1.0, wy0 + 1.03, 0.35, 0.38, C3(0x3a2a22));
      for (let t = c - 0.8; t < c + 0.8; t += 0.4) fbox(B, F, t, t + 0.26, wy0 + 0.45, wy0 + 1.0, 0.35, 0.37, C3(CLOTH[Math.floor(h() * CLOTH.length)]));
      st.deco = (st.deco || 0) + 1; r.n++;
    }
  }
  function frise(r, f, F, cbot, budget) { // frise de carreaux sous la corniche (certaines façades)
    const B = Bat.plain, len = F.len, h = hashRng(r.x0 * 11 + f, r.z0 * 13, 31);
    if (h() > 0.22 || len < 6) return; const a = C3(0xb8472a), b = C3(0xd8a040), g = C3(0xf4ece0); let n = 0;
    for (let t = 0.6; t + 0.36 < len - 0.5; t += 0.4, n++) fbox(B, F, t, t + 0.36, cbot - 0.34, cbot - 0.04, 0, 0.04, n % 3 === 0 ? g : n % 2 ? a : b);
    budget.frise--; Bat.stats.frise = (Bat.stats.frise || 0) + 1; r.n++;
  }
  function box2(F, t0, t1, y0, y1, d0, d1) {
    const a = F.P(t0, y0, d0), b = F.P(t1, y1, d1);
    return [Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2])];
  }

  /* ---------- Assemblage ---------- */
  Bat.finish = function (best) {
    const lod = this.lod;
    const budget = { balc: [150, 300, 500, 800][lod], win: [0, 0, 2500, 5000][lod], deco: [0, 700, 1800, 3600][lod], frise: [0, 40, 120, 300][lod] };
    if (best) this.avoid.push({ x: (best[0] + best[2]) / 2, z: best[3], ax: 'z', w: 0.75, kind: 'door' });
    // les plus proches du départ d'abord (budgets)
    const order = this.recs.slice().sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - 18, (a.z0 + a.z1) / 2 - 34) - Math.hypot((b.x0 + b.x1) / 2 - 18, (b.z0 + b.z1) / 2 - 34));
    for (const r of order) {
      const isBest = !!best && best[0] === r.x0 && best[1] === r.z0 && best[2] === r.x1 && best[3] === r.z1;
      const rng = hashRng(r.x0, r.z0, 1);
      this.col(r.col);
      for (const ho of [LY.HOTEL, LY.ROOFTOP]) if (ho && [r.x0, r.z0, r.x1, r.z1].every((v, i) => Math.abs(v - ho[i]) < 0.01)) { r.hotel = true; r.ant = false; ho.H = r.H; }
      // une partie des immeubles moyens (5-8 niveaux) reçoit un toit de tuiles en croupe ou à la Mansart au lieu d'une terrasse ;
      // tirage séparé (graine 7) pour ne pas décaler les autres tirages du bâtiment
      if (r.roof === 'flat' && !isBest && !r.hotel && !r.ant && r.kind === 'bld' && r.floors >= 5 && r.floors <= 8 && hashRng(r.x0, r.z0, 7)() < 0.4) {
        r.roof = 'pitched'; r.rh = Math.min(3.4, Math.min(r.x1 - r.x0, r.z1 - r.z0) * 0.3);
      }
      if (r.roof === 'pitched' && !isBest) pitched(r, rng); else flat(r, rng, isBest);
      for (let f = 0; f < 4; f++) facadeDecor(r, f, budget);
      this.list.push({ x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, H: r.H, roof: r.roof, n: r.n, kind: r.kind });
    }
  };
  Bat.SIGNS = SIGNS;
})();
