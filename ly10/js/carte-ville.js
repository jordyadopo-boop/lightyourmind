/* LY10 — cartes des villes au plan réel : rues, parcs, eau, voies ferrées et bâtiments tracés depuis les données converties.
   Données © contributeurs OpenStreetMap (ODbL). Sert à la minicarte (region.js localMap) et à la grande carte (drawMap). */
(function () {
  'use strict'; const LY = globalThis.LY = globalThis.LY || {}, CASE = 320;
  const VERT = { parc: 1, herbe: 1, bois: 1 };
  /* tracés préparés une fois par ville, relatifs à son centre, rangés par carreaux : la grande carte redessine à chaque image */
  function preparer(V) {
    const [ox, oz] = V.centre, T = new Map();
    const bas = { eau: new Path2D(), parc: new Path2D(), bois: new Path2D(), place: new Path2D(), rail: new Path2D(), sol: new Path2D() };
    const ligne = (c, p, fin) => { p.forEach((q, i) => i ? c.lineTo(q[0] - ox, q[1] - oz) : c.moveTo(q[0] - ox, q[1] - oz)); if (fin) c.closePath(); };
    const carreau = (x, z) => { const k = Math.floor(x / CASE) + ',' + Math.floor(z / CASE); let t = T.get(k); if (!t) T.set(k, (t = { x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, bati: new Path2D(), haut: new Path2D(), r: new Map() })); return t; };
    const borne = (t, p) => { for (const q of p) { t.x0 = Math.min(t.x0, q[0]); t.x1 = Math.max(t.x1, q[0]); t.z0 = Math.min(t.z0, q[1]); t.z1 = Math.max(t.z1, q[1]); } };
    let R = 0; for (const r of V.routes) for (const q of r.p) R = Math.max(R, Math.hypot(q[0] - ox, q[1] - oz)); R = Math.min(R, V.rayon * 1.05);
    for (let i = 0; i <= 64; i++) { const a = i / 64 * 6.2832, k = R * (0.985 + 0.015 * Math.sin(a * 5 + 1)); bas.sol.lineTo(Math.cos(a) * k, Math.sin(a) * k); } bas.sol.closePath();
    for (const p of V.eau) ligne(bas.eau, p, true);
    for (const q of V.parcs) ligne(q.type === 'bois' ? bas.bois : VERT[q.type] ? bas.parc : bas.place, q.p, true);
    for (const l of V.rails) ligne(bas.rail, l);
    for (const b of V.bati) { const t = carreau(b.p[0][0], b.p[0][1]); borne(t, b.p); ligne(b.h > 24 ? t.haut : t.bati, b.p, true); }
    for (const r of V.routes) for (let k = 0; k + 1 < r.p.length; k++) { const a = r.p[k], b = r.p[k + 1], t = carreau(a[0], a[1]), rang = r.cls >= 6 || !r.cls ? 0 : r.cls >= 4 ? 1 : r.cls === 3 ? 2 : r.cls === 2 ? 3 : 4, w = Math.max(2, Math.round(r.w)), n = rang * 100 + w; borne(t, [a, b]); let c = t.r.get(n); if (!c) t.r.set(n, (c = { rang, w, c: new Path2D() })); ligne(c.c, [a, b]); }
    return (V.trace = { bas, T: [...T.values()], R });
  }
  /* noms inventés : les tronçons qui se prolongent portent le même nom */
  function nommer(V) {
    const L = V.routes.filter((r) => r.cls >= 1 && r.cls <= 5 && r.p.length > 1), bouts = new Map(), gr = L.map((_, i) => i), tete = (i) => { while (gr[i] !== i) i = gr[i] = gr[gr[i]]; return i; };
    const cap = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    L.forEach((r, i) => { const n = r.p.length; for (const [q, d] of [[r.p[0], cap(r.p[0], r.p[1])], [r.p[n - 1], cap(r.p[n - 1], r.p[n - 2])]]) { const k = Math.round(q[0]) + ',' + Math.round(q[1]); let o = bouts.get(k); if (!o) bouts.set(k, (o = [])); o.push([i, d]); } });
    for (const o of bouts.values()) for (let a = 0; a < o.length; a++) { let m = -0.9, w = -1; for (let b = 0; b < o.length; b++) if (b !== a) { const c = o[a][1][0] * o[b][1][0] + o[a][1][1] * o[b][1][1]; if (c < m) { m = c; w = b; } } if (w >= 0) gr[tete(o[a][0])] = tete(o[w][0]); }
    const G = new Map(); L.forEach((r, i) => { const t = tete(i); let g = G.get(t); if (!g) G.set(t, (g = { l: [], cls: 9, L: 0 })); g.l.push(r); g.cls = Math.min(g.cls, r.cls); for (let k = 1; k < r.p.length; k++) g.L += Math.hypot(r.p[k][0] - r.p[k - 1][0], r.p[k][1] - r.p[k - 1][1]); });
    V.rues = [...G.values()].sort((a, b) => b.L - a.L);
    V.rues.forEach((g, n) => { g.nom = LY.nomRue ? LY.nomRue(n * 7 + Math.floor(n / 63) * 5, g.cls === 1 ? (n % 3 ? 'Avenue' : 'Boulevard') : g.L < 60 ? 'Impasse' : g.cls === 5 ? 'Passage' : g.cls === 4 ? 'Allée' : 'Rue') : ''; for (const r of g.l) r.nom = g.nom; });
    return V.rues;
  }
  LY.rueOSM = function (V, x, z) {
    if (!V.rues) nommer(V); let m = 1e9, o = null;
    for (const g of V.rues) for (const r of g.l) for (let k = 1; k < r.p.length; k++) { const a = r.p[k - 1], b = r.p[k], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1))), d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) - r.w / 2; if (d < m) { m = d; o = r; } }
    return m < 5 ? o.nom : null;
  };
  /* noms couchés le long des rues, sans se chevaucher */
  LY.nomsOSM = function (g, V, toS, s, W, H) {
    const pris = []; g.save(); g.font = '600 11px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.lineJoin = 'round';
    for (const u of V.rues || nommer(V)) {
      const w = g.measureText(u.nom).width; if (u.L * s < w + 12) continue; let n = 0;
      for (const r of u.l) for (let k = 1; k < r.p.length && n < 4; k++) {
        const a = toS(r.p[k - 1][0], r.p[k - 1][1]), b = toS(r.p[k][0], r.p[k][1]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
        if (l < w * 0.8 || x < 0 || y < 60 || x > W || y > H || pris.some((q) => Math.hypot(q[0] - x, q[1] - y) < (q[3] === u ? 380 : (q[2] + w) * 0.42))) continue;
        let t = Math.atan2(b[1] - a[1], b[0] - a[0]); if (t > Math.PI / 2) t -= Math.PI; else if (t < -Math.PI / 2) t += Math.PI;
        g.save(); g.translate(x, y); g.rotate(t); g.strokeStyle = 'rgba(255,253,248,.95)'; g.strokeText(u.nom, 0, 0); g.fillStyle = '#4a4038'; g.fillText(u.nom, 0, 0); g.restore(); pris.push([x, y, w, u]); n++;
      }
    }
    g.restore();
  };
  LY.surPlanReel = (x, z) => { if (LY.osm) for (const V of Object.values(LY.osm)) if (Math.hypot(x - V.centre[0], z - V.centre[1]) < (V.trace ? V.trace.R : V.rayon)) return true; return false; };
  LY.paintOSM = function (g, X, Z, s, x0, z0, x1, z1) {
    if (!LY.osm) return; const MC = LY.mapCol;
    for (const V of Object.values(LY.osm)) {
      const [ox, oz] = V.centre, P = V.trace || preparer(V); if (ox + P.R < x0 || ox - P.R > x1 || oz + P.R < z0 || oz - P.R > z1) continue;
      g.save(); g.translate(X(ox), Z(oz)); g.scale(s, s); g.lineCap = g.lineJoin = 'round';
      if (s < 0.6) { g.save(); g.strokeStyle = MC.urban; g.globalAlpha = 0.16; for (const e of [240, 190, 140, 90, 40]) { g.lineWidth = e; g.stroke(P.bas.sol); } g.restore(); }   // bord fondu dans la région
      g.fillStyle = MC.urban; g.fill(P.bas.sol); g.clip(P.bas.sol);
      g.fillStyle = '#ece5d6'; g.fill(P.bas.place); g.fillStyle = MC.park; g.fill(P.bas.parc); g.fillStyle = '#93c178'; g.fill(P.bas.bois); g.fillStyle = MC.water; g.fill(P.bas.eau);
      const L = P.T.filter((t) => t.x1 > x0 - 12 && t.x0 < x1 + 12 && t.z1 > z0 - 12 && t.z0 < z1 + 12), min = s < 0.12 ? 3 : s < 0.25 ? 2 : s < 0.6 ? 1 : 0;   // de loin, seulement les grands axes
      if (s > 0.22) for (const t of L) { g.fillStyle = MC.bld; g.fill(t.bati); g.fillStyle = MC.bldTall; g.fill(t.haut); if (s > 0.9) { g.strokeStyle = MC.bldEdge; g.lineWidth = 0.7 / s; g.stroke(t.bati); g.stroke(t.haut); } }
      g.strokeStyle = '#8d8a86'; g.lineWidth = Math.max(1.6, 1 / s); g.stroke(P.bas.rail);
      const R = []; for (const t of L) for (const c of t.r.values()) if (c.rang >= min) R.push(c); R.sort((a, b) => a.rang - b.rang);
      if (s > 0.25) for (const c of R) if (c.rang) { g.strokeStyle = MC.roadEdge; g.lineWidth = c.w + 1.6 / s; g.stroke(c.c); }   // liseré d'abord : les croisements restent nets
      for (const c of R) { g.strokeStyle = c.rang === 4 ? '#fbe3a8' : c.rang ? MC.road : '#f3eee4'; g.lineWidth = Math.max(c.w * (c.rang ? 1 : 0.7), (c.rang >= 3 ? 1.6 : 0.8) / s); g.stroke(c.c); }
      g.restore();
    }
  };
})();
