/* LY10 — Foule : des milliers de passants dans chaque ville, sur téléphone comme sur PC.
   Le principe : chaque passant fait le tour d'une piste allongée (un trottoir, un bout de rue piétonne, une traversée de place). Sa position ne dépend que du
   temps : la carte graphique la calcule seule, rien n'est renvoyé à chaque image. Toute piste est vérifiée mètre par mètre à sa création : jamais dans un mur,
   dans l'eau, sur la chaussée, sur une voie ferrée ni dans le mobilier.
   Deux rendus : près de la caméra, les vrais personnages animés de glb.js ; au-delà, une image des MÊMES personnages (2 triangles), cuite au démarrage depuis
   leurs modèles, sous 7 angles et 7 pas de marche + 1 pose d'attente, à la même phase de pas → le passage de l'un à l'autre ne se voit pas.
   LY.Foule.creer({ scene, W, P }) → { maj(source, dt, T), off(), stats(), … } ; une source donne les pistes d'une ville (sourceOsm : villes au plan réel). */
(function () {
  const T3 = window.THREE, LY = (window.LY = window.LY || {}), F = (LY.Foule = {});
  const PI = Math.PI, hs = (a, b, c) => { let h = Math.imul(Math.round(a * 8) | 0, 374761393) ^ Math.imul(Math.round(b * 8) | 0, 668265263) ^ Math.imul(c | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const ANG = 7, POSE = 8, CW = 1.04, CH = 2.08, PIED = 0.05;   // 7 angles (0 à 180°, l'autre côté en miroir), 7 pas + 1 attente ; case de 1,04 × 2,08 m
  const PLEIN = 60;  // rayon (m) où la foule est au complet
  const VIT = 1.1;   // allure de cuisson des démarches (m/s)
  const HAUTS = [0xb4532a, 0x2f4a68, 0xd29a3c, 0x7a8a4a, 0xe8e4da, 0x8a5a3a, 0x26262c, 0xa04030, 0x5b7f95, 0xc9b79a, 0x6a7a5a, 0xf0e2c8, 0x7a3a22, 0x3d5a4c, 0x8f8f94, 0xc26a78];
  const BAS = [0x2a2e3a, 0x3a2a20, 0x4a4a4e, 0x6a5a48, 0x1c1c20, 0x37506e, 0x8a7a62, 0x5a3424];
  const tel = () => !LY.gfx || LY.gfx.touch || LY.gfx.lod < 2, bas = () => tel() && LY.gfx && LY.gfx.lod < 1;
  F.cible = () => (bas() ? 1600 : tel() ? 2500 : 6000);   // passants présents autour du joueur
  F.portee = () => (tel() ? 260 : 380);
  F.pres = () => (bas() ? 16 : tel() ? 25 : 60);
  const personne = (p) => [p + 12 * (p % 5), 1, HAUTS[(p * 7 + 3) % HAUTS.length], BAS[(p * 5 + (p >> 2)) % BAS.length]];

  /* ---------- 0. Démarches recentrées ----------
     Dans les données de marche, le bassin est posé de 0,35 à 2 m DEVANT le point suivi (et avance / recule de 40 cm dans le pas pressé) : tout passant était
     dessiné devant sa vraie place, donc parfois dans un mur, et sautait en s'arrêtant. Corrigé une fois au chargement, pour toutes les foules du jeu ;
     sans effet si les données sont un jour livrées déjà centrées. */
  F.recentrer = function (A) {
    const t = A.tex, im = t && t.image, d = im && im.data; if (A.centre || !(d instanceof Float32Array)) return 0; A.centre = true; const W = im.width, H = im.height; let n = 0;
    const base = (r) => ((r % H) * W + Math.floor(r / H) * 66) * 4, bassin = (r) => d[base(r) + 1] + d[base(r) + 3];   // avancée du bassin (os 0, à 1 m du sol)
    A.meta.variants.forEach((v) => { for (const k in v.clips || {}) { const q = v.clips[k]; if (!q.stride) continue; const x = Array.from({ length: q.n }, (_, i) => bassin(q.row + i)), m = x.reduce((a, b) => a + b, 0) / q.n, glisse = Math.max(...x) - Math.min(...x) > 0.15; if (Math.abs(m) < 0.12 && !glisse) continue; n++;
      for (let i = 0; i < q.n; i++) { const o = base(q.row + i), e = glisse ? x[i] : m; for (let b = 0; b < 22; b++) d[o + b * 12 + 3] -= e; } } });
    if (n) t.needsUpdate = true; return n;
  };
  const guet = setInterval(() => { const G = LY.Glb; if (G && G.anim && G.anim.tex) { clearInterval(guet); F.recentres = F.recentrer(G.anim); } }, 250);

  /* ---------- 1. Les images : cuites depuis les personnages du jeu ---------- */
  let ATL = null;   // { tex, P, bw, bh, cyc:[{c, t}], prêt }
  /* une foule de glb.js dont les maillages partagent les données d'origine (sinon chaque foule recopie 20 Mo de sommets) */
  function foulePartagee(max, op) {
    const G = LY.Glb, f = G.foule(max, Object.assign({ shadow: false }, op)), or = []; if (G.humains && f.group.name === 'glb:humains') G.humains.forEach((g1, i) => (G.humainsLod[i] || [null, g1, null]).forEach((g) => { if (g) or.push(g); }));
    if (or.length === f.group.children.length) f.group.children.forEach((im, i) => { for (const k in or[i].attributes) im.geometry.setAttribute(k, or[i].attributes[k]); if (or[i].index) im.geometry.setIndex(or[i].index); });
    return f;
  }
  F.partagee = foulePartagee;
  function cuisson(rd) {
    const G = LY.Glb, t = tel(), b = bas(), cw = b ? 16 : t ? 32 : 56, ch = b ? 32 : t ? 64 : 128, bw = t ? 9 : 10, bh = 4, P = bw * bh, W = b ? 1024 : t ? 2048 : 4096, H = b ? 1024 : t ? 2048 : 4096;
    const rt = new T3.WebGLRenderTarget(W, H, { minFilter: T3.LinearMipmapLinearFilter, magFilter: T3.LinearFilter, format: T3.RGBAFormat, depthBuffer: true, stencilBuffer: false }); rt.texture.generateMipmaps = false; rt.texture.encoding = T3.sRGBEncoding;
    const f = foulePartagee(P), sc = new T3.Scene(), cam = new T3.OrthographicCamera(-bw * CW / 2, bw * CW / 2, bh * CH, 0, 0.1, 200), lum = new T3.DirectionalLight(0xffffff, 0.5);
    sc.add(f.group, new T3.HemisphereLight(0xffffff, 0xa89a8c, 0.72), lum, lum.target);
    const qui = Array.from({ length: P }, (_, p) => personne(p)), cyc = [], ph = new Float64Array(P), h = new Float64Array(P).fill(1000), lodV = t ? 2 : 1;
    const horloge = (v, fn) => { performance.now = () => v * 1000; try { return fn(); } finally { delete performance.now; } };   // temps propre à la cuisson : pas de course ni de fondu parasite
    const niveau = (fn) => { const a = globalThis.__lod; globalThis.__lod = lodV; try { return fn(); } finally { globalThis.__lod = a; } };
    const poser = (p, x, y, z, m) => horloge(h[p], () => f.add(qui[p][0], x, y, z, 0, qui[p][1], qui[p][2], qui[p][3], 0, 0, 0, m ? ph[p] : null));
    /* démarche réelle de chacun (clip, longueur du cycle, décalage) : lue dans la pose rendue par glb.js après 1,5 s de marche */
    niveau(() => { const cl = (c, r) => { const q = G.anim.meta.variants[c].clips; for (const k in q) if (r >= q[k].row && r < q[k].row + q[k].n) return q[k]; return null; };
      for (let p = 0; p < P; p++) { for (let i = 0; i < 40; i++) { h[p] += 0.04; ph[p] += 4.3 * VIT * 0.04; f.begin(); poser(p, 0, 0, 0, true); f.end(); }
        const im = f.group.children.find((o) => o.count > 0); let c = 1.19, t0 = 0; if (im && im.geometry.attributes.aAnim) { const a = im.geometry.attributes.aAnim, q = cl(qui[p][0] % G.humains.length, a.getX(0)), ech = Math.hypot(im.instanceMatrix.array[4], im.instanceMatrix.array[5], im.instanceMatrix.array[6]);
          if (q && q.stride) { c = q.stride * ech; t0 = (a.getX(0) - q.row + a.getZ(0)) / q.n - ph[p] / 4.3 / c; } }
        cyc.push({ c, t: ((t0 % 1) + 1) % 1 }); } });
    ATL = { tex: rt.texture, P, bw, bh, cyc, pret: false, cw, ch, W, H, rt };
    let pose = 0, ang = 0;
    /* un angle par image de jeu : 56 petits rendus, sans à-coup */
    ATL.pas = () => {
      const base = { c: Math.cos(ang * PI / (ANG - 1)), s: Math.sin(ang * PI / (ANG - 1)) }, rx = base.s, rz = -base.c;   // droite de l'image
      niveau(() => {
        if (!ang) for (let p = 0; p < P; p++) { if (pose < POSE - 1) { const but = (pose / (POSE - 1) - cyc[p].t) * 4.3 * cyc[p].c, tour = 4.3 * cyc[p].c, d = ((but - ph[p]) % tour + tour) % tour, n = Math.ceil(d / (4.3 * VIT * 0.04)) || 1; for (let i = 0; i < n; i++) { ph[p] += d / n; h[p] += d / n / 4.3 / VIT; f.begin(); poser(p, 0, 0, 0, true); } } else for (let i = 0; i < 12; i++) { h[p] += 0.05; f.begin(); poser(p, 0, 0, 0, false); } }
        f.begin(); for (let p = 0; p < P; p++) { h[p] += 1e-4; const u = (p % bw + 0.5 - bw / 2) * CW; poser(p, rx * u, Math.floor(p / bw) * CH + PIED, rz * u, pose < POSE - 1); } f.end();
      });
      cam.position.set(base.c * 60, 0, base.s * 60); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); lum.position.set(base.c * 6 - rx * 4, 9, base.s * 6 - rz * 4);
      const o = { rt: rd.getRenderTarget(), a: rd.getClearAlpha(), c: rd.getClearColor(new T3.Color()).clone(), tm: rd.toneMapping, n: G.hLum.uNuit.value, d: G.hLum.uDore.value, ac: rd.autoClear, sh: rd.shadowMap.autoUpdate };
      const der = pose === POSE - 1 && ang === ANG - 1; if (der) rt.texture.generateMipmaps = true;
      rt.scissorTest = true; rt.scissor.set(ang * bw * cw, pose * bh * ch, bw * cw, bh * ch); rt.viewport.copy(rt.scissor);
      try { G.hLum.uNuit.value = 0; G.hLum.uDore.value = 0; rd.toneMapping = T3.NoToneMapping; rd.autoClear = true; rd.shadowMap.autoUpdate = false; rd.setClearColor(0x000000, 0); rd.setRenderTarget(rt); rd.render(sc, cam); }
      finally { G.hLum.uNuit.value = o.n; G.hLum.uDore.value = o.d; rd.toneMapping = o.tm; rd.autoClear = o.ac; rd.shadowMap.autoUpdate = o.sh; rd.setRenderTarget(o.rt); rd.setClearColor(o.c, o.a); }
      if (++ang >= ANG) { ang = 0; pose++; } if (pose >= POSE) { ATL.pret = true; ATL.pas = null; f.group.children.forEach((im) => im.dispose()); }
    };
  }

  /* ---------- 2. Les pistes d'une ville au plan réel ---------- */
  const TU = 64, kt = (x, z) => Math.floor(x / TU) + ',' + Math.floor(z / TU);
  F.sourceOsm = function (c) {
    const S = c.osm, vie = S && S.vie; if (!vie) return null; if (S.foule) return S.foule;
    const tuiles = new Map(), faits = new Set(), mailles = new Map(), gene = new Map(), flaneFaite = new Set();
    /* mobilier, terrasses et voitures garées, rangés par case de 8 m */
    const gener = (k) => { if (gene.has(k)) return; gene.set(k, 1); const L = (vie.cols.get(k) || []).slice(); for (const b of L) for (let i = Math.floor((b.x0 - 0.6) / 8); i <= Math.floor((b.x1 + 0.6) / 8); i++) for (let j = Math.floor((b.z0 - 0.6) / 8); j <= Math.floor((b.z1 + 0.6) / 8); j++) { const q = i + ':' + j; let M = gene.get(q); if (!M) gene.set(q, (M = [])); M.push(b); } };
    if (vie.sieges) for (const s of vie.sieges) { const q = Math.floor(s.x / 8) + ':' + Math.floor(s.z / 8); let M = gene.get(q); if (!M) gene.set(q, (M = [])); M.push({ x0: s.x - 0.35, x1: s.x + 0.35, z0: s.z - 0.35, z1: s.z + 0.35 }); }
    const encombre = (x, z, r) => { gener(Math.floor(x / 400) + ',' + Math.floor(z / 400)); const M = gene.get(Math.floor(x / 8) + ':' + Math.floor(z / 8)); if (M) for (const b of M) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return true; return false; };
    const mur = (x, z, e) => vie.bat(x, z) || vie.bat(x + e, z) || vie.bat(x - e, z) || vie.bat(x, z + e) || vie.bat(x, z - e);
    const libre = (x, z, fin) => !mur(x, z, fin ? 0.2 : 0.35) && vie.rue(x, z) !== 1 && !S.isW(x, z) && !(S.brAt(x, z) > 0.1) && !S.inRail(x, z, 1.5) && !encombre(x, z, fin ? 0.18 : 0.3);
    const src = { cle: c, nom: c.parody || c.name, tuiles, libre, sol: (x, z) => LY.villes.pose(S, x, z), n: 0, metres: 0, eau: (x, z) => S.isW(x, z), mur: (x, z) => !!vie.bat(x, z) };
    const ajoute = (x, z, a) => { const k = kt(x, z); let t = tuiles.get(k); if (!t) tuiles.set(k, (t = [])); t.push(a); src.n++; };
    /* lieux du soir : bars, restaurants, places, quais. Poids 0 (rue d'habitation) à 1 (devant un bar), donné à chaque piste et à chaque groupe */
    const soir = new Map(); let nSoir = 0; const CS = 50;
    const lieu = (x, z) => { let m = S.cls8(x, z) === 4 ? 0.5 : 0; const i = Math.floor(x / CS), j = Math.floor(z / CS); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = soir.get((i + a) * 100003 + j + b); if (L) for (const o of L) m = Math.max(m, o[2] * (1 - Math.min(1, Math.max(0, (Math.hypot(o[0] - x, o[1] - z) - 10) / 38)))); }
      if (m < 0.35) for (const [a, b] of [[13, 0], [-13, 0], [0, 13], [0, -13]]) if (S.isW(x + a, z + b)) { m = 0.35; break; } return m; };
    src.poids = (q) => { const O = vie.ouverts || [], n = O.length; for (; nSoir < n; nSoir++) { const o = O[nSoir], k = Math.floor(o[0] / CS) * 100003 + Math.floor(o[1] / CS), L = soir.get(k); if (L) L.push(o); else soir.set(k, [o]); }
      if (q.v !== n) { q.v = n; let t = 0; for (const p of q.P) t += lieu(p[0], p[1]); q.o = t / q.P.length; } return q.o; };
    /* une piste : droite a → b, deux files à ± w (on tient sa droite), demi-tour en arrondi aux bouts ; les morceaux encombrés sont retirés.
       Chaque morceau prend la largeur la plus grande qui tient sur au moins 12 m : le trottoir se remplit sur toute sa largeur. */
    const SERRE = [[0.2, 0, 1], [0.2, 0.3, 1], [0.2, -0.3, 1], [0.2, 0.6, 1], [0.2, -0.6, 1], [0.2, 0.9, 1], [0.2, -0.9, 1]];   // trottoir étroit ou encombré : deux files serrées, décalées à droite ou à gauche de l'obstacle
    function piste(ax, az, bx, bz, w, dens, g) {
      const L = Math.hypot(bx - ax, bz - az); if (L < 3.5) return; const fx = (bx - ax) / L, fz = (bz - az) / L; let d0 = -1, h0 = 0, cur = null;
      const OPT = (g ? [[1.05, g * 0.5, 0], [0.78, g * 0.3, 0], [0.55, g * 0.15, 0]] : []).concat([[w, 0, 0]], SERRE);
      const bon = (d, o) => { const v = o[0], x = ax + fx * d - fz * o[1], z = az + fz * d + fx * o[1]; let h = 0; for (const e of v > 0.6 ? [-v, 0, v, -v / 2, v / 2] : v > 0.5 ? [-v, 0, v] : [-v, v]) { const X = x - fz * e, Z = z + fx * e; if (!libre(X, Z, o[2]) || (o[2] && (mur(X + fx * 0.5, Z + fz * 0.5, 0.15) || mur(X - fx * 0.5, Z - fz * 0.5, 0.15)))) return -1; const y = LY.villes.leve(S, X, Z); if (e === -v) h = y; else if (Math.abs(y - h) > 0.045) return -1; }
        for (const e of [-v - 0.12, v + 0.12]) if (Math.abs(LY.villes.leve(S, x - fz * e, z + fx * e) - h) > 0.045) return -1; return h; };   // largeur du pied : personne ne marche sur l'arête du trottoir
      const clore = (d1) => { if (d0 < 0) return; let a = d0; d0 = -1; const v = cur[0], e = cur[1], X = ax - fz * e, Z = az + fx * e, n = Math.max(1, Math.round((d1 - a) / 60)), pas = (d1 - a) / n; for (let i = 0; i < n; i++, a += pas) { let l0 = a + v + 0.15, l1 = a + pas - v - 0.15; for (const g of [0, 1]) for (let q = 0; q < 6; q++) { const e = g ? l1 : l0, k = g ? 1 : -1; if ([-1, -0.5, 0, 0.5, 1].every((t) => { const c = Math.sqrt(1 - t * t) * v, xx = X + fx * (e + k * c) - fz * v * t, zz = Z + fz * (e + k * c) + fx * v * t; return !mur(xx, zz, 0.12); })) break; if (g) l1 -= 0.4; else l0 += 0.4; } if (l1 - l0 > 2.4) marcheurs(X + fx * l0, Z + fz * l0, X + fx * l1, Z + fz * l1, v, dens * (v > 0.7 ? 1.3 : v < 0.5 ? 0.55 : 0.8)); } };
      for (let d = 0; d <= L; d += 1) {   // une marche de trottoir ou un obstacle sépare deux pistes : les pieds restent au sol
        if (d0 >= 0) { const h = bon(d, cur); if (h >= 0 && Math.abs(h - h0) <= 0.03) continue; clore(d - 1); }
        let mx = 0; for (const o of OPT) { const h = bon(d, o); if (h < 0) continue; let q = d + 1; const but = Math.min(L, d + 12); while (q <= but) { const y = bon(q, o); if (y < 0 || Math.abs(y - h) > 0.03) break; q++; } const l = q - d; if (l <= mx) continue; mx = l; d0 = d; h0 = h; cur = o; if (q > but) break; }
      } clore(L);
    }
    /* sur une piste : personnes seules, à deux de front, à trois, avec des écarts inégaux ; même allure sur la piste, donc personne ne se traverse */
    function marcheurs(ax, az, bx, bz, w, dens) {
      const L = Math.hypot(bx - ax, bz - az), per = 2 * L + 2 * PI * w, y = [0, 1, 2, 3].map((i) => src.sol(ax + (bx - ax) * i / 3, az + (bz - az) * i / 3)), sp = 0.95 + 0.4 * hs(ax, bz, 1), I = { P: [], v: -1, o: 0 }, m = Math.max(1, Math.round(L / 10)); for (let i = 0; i < m; i++) I.P.push([ax + (bx - ax) * (i + 0.5) / m, az + (bz - az) * (i + 0.5) / m]);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, met = (s, dw, R) => { const v = w - dw, pi = 2 * L + 2 * PI * v; ajoute(mx, mz, { ax, az, bx, bz, y, w: v, s: s * pi / per, sp: sp * pi / per, r: R, p: (src.np = (src.np || 0) + 1) * 17, L, per: pi, i: I }); };
      src.metres += per; const large = w >= 0.7; let s = 1.2 * hs(ax, az, 3), i = 0;
      while (s < per - 0.9) { const h = hs(ax + i * 3, bz - i, 4), t = hs(az + i, bx - i, 8), n = t < 0.55 ? 1 : t < 0.85 ? 2 : 3, lat = n === 1 && large ? 0.55 * hs(bx + i, az + i, 11) : 0;
        met(s, lat, h); if (n > 1) { if (large) met(s + 0.12, 0.56, h); else met(s + 0.85, 0, h); } if (n > 2) met(s + (large ? 0.95 : 1.7), large ? 0.28 : 0, h);
        const long = n === 1 ? 0 : large ? n === 2 ? 0.12 : 0.95 : 0.85 * (n - 1); s += Math.max(long + 0.85, n / dens * (0.3 + 1.4 * hs(bz + i * 5, ax - i, 12))); i++; }
    }
    /* petits groupes arrêtés qui se parlent ; les pistes tracées ensuite les contournent */
    const occupe = (x, z, r) => { const b = { x0: x - r, x1: x + r, z0: z - r, z1: z + r }; for (let i = Math.floor((b.x0 - 0.6) / 8); i <= Math.floor((b.x1 + 0.6) / 8); i++) for (let j = Math.floor((b.z0 - 0.6) / 8); j <= Math.floor((b.z1 + 0.6) / 8); j++) { const q = i + ':' + j, M = gene.get(q); if (M) M.push(b); else gene.set(q, [b]); } };
    const debout = (q, x, z, R) => { const I = { P: [[x, z]], v: -1, o: 0 }; for (const o of q) { const y = src.sol(o[0], o[1]); ajoute(x, z, { ax: o[0], az: o[1], bx: o[0] + o[2], bz: o[1] + o[3], y: [y, y, y, y], w: 0, s: 0, sp: 0, r: R, p: (src.np = (src.np || 0) + 1) * 17, L: 1, per: 1, i: I }); } for (const o of q) occupe(o[0], o[1], 0.22); return true; };
    function groupe(x, z, n, g) {
      const r = n < 3 ? 0.42 : 0.62, a0 = hs(x, z, 5) * 6.28, q = []; for (let i = 0; i < n; i++) { const a = a0 + i * 2 * PI / n + 0.25 * (hs(x + i, z, 7) - 0.5), u = x + Math.cos(a) * r, v = z + Math.sin(a) * r; if (!libre(u, v)) return false; q.push([u, v, -Math.cos(a), -Math.sin(a)]); }
      return debout(q, x, z, hs(z, x, 6) * (g || 1));
    }
    /* une ou deux personnes arrêtées devant une façade, tournées vers la vitrine */
    function vitrine(x, z, nx, nz) {
      let e = 0; for (; e < 5; e += 0.2) if (vie.bat(x + nx * e, z + nz * e)) break; if (e >= 5 || e < 1) return; e -= 0.8 + 0.3 * hs(x, z, 17); const q = [], n = hs(z, x, 18) < 0.5 ? 1 : 2;
      for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : (i - 0.5) * 0.62, X = x + nx * e - nz * t, Z = z + nz * e + nx * t; if (!libre(X, Z, 1)) return; q.push([X, Z, nx - nz * t * -0.4, nz + nx * t * -0.4]); } debout(q, x + nx * e, z + nz * e, hs(x, z, 19));
    }
    const coin = (x, z, n) => groupe(x, z, n < 0.55 ? 2 : n < 0.85 ? 3 : 4);
    function rue(r) {
      if (!(r.cls >= 1 && r.cls <= 6)) return; const p = r.p, m = p.length;
      const voies = []; if (r.cls <= 4) for (const g of [-1, 1]) voies.push({ e: (k) => g * (r.w / 2 + (r.pg ? r.pg[Math.min(k, m - 2) * 2 + (g > 0 ? 1 : 0)] : 1.2)), w: 0.33, d: r.cls <= 2 ? 0.62 : r.cls === 3 ? 0.55 : 0.3, g }, { e: (k) => g * (r.w / 2 + 2.75 + (r.pg ? r.pg[Math.min(k, m - 2) * 2 + (g > 0 ? 1 : 0)] : 1.2)), w: 0.36, d: r.cls <= 3 ? 0.35 : 0.2, g, bis: 1 });
      else { const n = Math.max(1, Math.min(4, Math.floor((r.w - 0.6) / 1.9))), d = r.cls === 5 ? 0.7 : 0.3; for (let i = 0; i < n; i++) voies.push({ e: () => (i - (n - 1) / 2) * 1.9, w: r.w < 2.6 ? 0.28 : 0.42, d, g: 0 }); }
      const pt = (k, e) => { const a = p[Math.max(0, k - 1)], b = p[Math.min(m - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[k][0] - (b[1] - a[1]) / l * e, p[k][1] + (b[0] - a[0]) / l * e]; };
      for (const v of voies) { const Q = p.map((_, k) => pt(k, v.e(k))); let i = 0;
        while (i < m - 1) { let j = i + 1; while (j + 1 < m) { const a = Q[i], b = Q[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let bon = l < 160; for (let q = i + 1; q <= j && bon; q++) bon = Math.abs((Q[q][0] - a[0]) * (b[1] - a[1]) - (Q[q][1] - a[1]) * (b[0] - a[0])) / l < 0.3; if (!bon) break; j++; }
          const a = Q[i], b = Q[j];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l;
          if (!v.bis) for (let d = 6; d < l - 4; d += 14) { const h = hs(a[0] + d, a[1], 9), g = v.g || (h < 0.2 ? 1 : -1), X = a[0] + fx * d, Z = a[1] + fz * d; if (h < (r.cls === 5 ? 0.6 : 0.42)) for (const e of v.g ? [2.2, 1.35] : [v.w + 0.95]) if (coin(X - fz * g * e, Z + fx * g * e, hs(d, a[1], 10))) break; if (hs(a[1] + d, a[0], 20) < 0.6) vitrine(X + fx * 7, Z + fz * 7, -fz * g, fx * g); }
          piste(a[0], a[1], b[0], b[1], v.w, v.d, v.bis ? 0 : v.g);
          i = j; } }
    }
    /* places : traversées droites en tous sens, à l'écart du mobilier, et groupes */
    function place(k) {
      const L = S.flane && S.flane.get(k); if (!L || !S.flane.libre) return; const lib = (x, z) => S.flane.libre(x, z) && !encombre(x, z, 0.35), n = Math.min(14, Math.ceil(L.length / 4));
      for (let i = 0; i < L.length; i += 2) { const s = L[i], q = s.p[0]; if (hs(q[0], q[1], 13) < 0.4) coin(q[0] + 2 * hs(q[0], q[1], 14), q[1] + 2 * hs(q[1], q[0], 15), hs(q[0], q[1], 16)); }
      const D = []; for (let i = 0; i < L.length; i++) { const s = L[(i * 7 + 3) % L.length]; D.push([(s.p[0][0] + s.p[1][0]) / 2, (s.p[0][1] + s.p[1][1]) / 2]); } D.length = Math.min(D.length, n * 2);
      const [ti, tj] = k.split(',').map(Number); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = (ti + (i + 0.2 + 0.6 * hs(i, j, ti)) / 8) * TU, z = (tj + (j + 0.2 + 0.6 * hs(j, i, tj)) / 8) * TU; if (lib(x, z)) D.push([x, z]); }   // et une grille de 8 m : aucun coin de la place ne reste vide
      const deja = []; for (let i = 0; i < D.length; i++) {   // départs espacés d'au moins 5 m, directions variées : la place se remplit partout, sans paquet au centre
        const [x, z] = D[i]; if (deja.some((q) => Math.hypot(q[0] - x, q[1] - z) < 5)) continue; deja.push([x, z]);
        const a = hs(x, z, 12 + i) * PI, fx = Math.cos(a), fz = Math.sin(a), b = [0, 0]; for (const g of [0, 1]) for (let d = 0; d < 34 && lib(x + fx * d * (g ? 1 : -1), z + fz * d * (g ? 1 : -1)); d++) b[g] = d; if (b[0] + b[1] > 6) piste(x - fx * b[0], z - fz * b[0], x + fx * b[1], z + fz * b[1], 0.45, 0.2); }
    }
    /* préparation étalée : au plus ms millisecondes par appel ; rend true quand tout ce qui est à portée est prêt */
    const places = (x, z, R, ms, t0) => { if (S.flane) for (let i = Math.floor((x - R) / TU); i <= Math.floor((x + R) / TU); i++) for (let j = Math.floor((z - R) / TU); j <= Math.floor((z + R) / TU); j++) { const k = i + ',' + j; if (flaneFaite.has(k)) continue; flaneFaite.add(k); place(k); if (performance.now() - t0 > ms) return false; } return true; };
    /* devant les bars et les restaurants : une à trois petites bandes debout, à côté de la terrasse et devant elle. Rang faible : ce sont les dernières à partir le soir. */
    let nBar = 0;
    const terrasses = () => { const O = vie.ouverts || []; for (; nBar < O.length; nBar++) { const [x, z, , nx, nz, w] = O[nBar], bx = x - nx * 2, bz = z - nz * 2; let n = 0; for (const [t, o] of [[w / 2 + 0.7, 1.3], [-w / 2 - 0.7, 1.3], [0.6, 3.9], [-1.6, 3.3], [w / 2 + 0.4, 4.4], [-w / 2, 5.4]]) { if (n > 2) break; const X = bx - nz * t + nx * o, Z = bz + nx * t + nz * o; if (hs(X, Z, 21) < 0.72 && groupe(X, Z, hs(X, Z, 22) < 0.45 ? 2 : hs(X, Z, 22) < 0.8 ? 3 : 4, 0.4)) n++; } } };
    src.preparer = (x, z, R, ms) => {
      const t0 = performance.now(); terrasses(); if (!places(x, z, Math.min(R, 90), ms, t0)) return false;   // la place où l'on se trouve d'abord, puis les rues, puis les places au loin
      const C = 400, L = []; for (let i = Math.floor((x - R) / C); i <= Math.floor((x + R) / C); i++) for (let j = Math.floor((z - R) / C); j <= Math.floor((z + R) / C); j++) { const k = i + ',' + j; if (mailles.get(k) !== true) L.push([Math.hypot((i + 0.5) * C - x, (j + 0.5) * C - z), k]); } L.sort((a, b) => a[0] - b[0]);
      for (const [, k] of L) { const B = S.bucket.get(k); let i = mailles.get(k) || 0; if (B) for (; i < B.rd.length; i++) { const r = B.rd[i].r; if (faits.has(r)) continue; faits.add(r); rue(r); if (performance.now() - t0 > ms) { mailles.set(k, i + 1); return false; } } mailles.set(k, true); }
      return places(x, z, R, ms, t0);
    };
    return (S.foule = src);
  };

  /* ---------- 3. L'affichage ---------- */
  const GLSL = `
    attribute vec4 aA, aB, aC, aD; uniform float uT, uK, uRn, uRm; uniform vec2 uH; uniform vec3 uCam;
    vec3 fPos; vec2 fDir; float fS;
    /* présence : tous près du joueur, de plus en plus clairsemés au loin ; chacun grandit ou disparaît en douceur, très loin */
    float fLa(float d) { float m = uK * min(1.0, uH.x + uH.y * aD.w) * pow(${PLEIN.toFixed(1)} / max(d, ${PLEIN.toFixed(1)}), 1.3); return clamp((m - aC.w) / (m * 0.05 + 1e-4), 0.0, 1.0) * clamp((uRm - d) * 0.1, 0.0, 1.0); }
    void fPiste() {
      if (aC.z <= 0.0) { fPos = vec3(aA.x, aB.x, aA.y); fDir = aA.zw - aA.xy; fS = 0.0; return; }
      if (aC.x < 0.0) { float s = aC.y + aC.z * uT, t = clamp((s - aB.z) / aB.w, 0.0, 1.0); vec2 q = mix(aA.xy, aA.zw, t); fS = s; fPos = vec3(q.x, mix(aB.x, aB.y, t), q.y); fDir = normalize(aA.zw - aA.xy); return; }   // un habitant sur son trajet : une ligne droite, une seule fois
      vec2 a = aA.xy, b = aA.zw; float L = length(b - a), w = aC.x, q = 3.14159265 * w; vec2 f = (b - a) / L, n = vec2(-f.y, f.x), p; fS = aC.y + aC.z * uT;
      float s = mod(fS, 2.0 * (L + q)), t;
      if (s < L) { p = a + f * s + n * w; fDir = f; t = s / L; }
      else if (s < L + q) { float g = (s - L) / w; p = b + n * w * cos(g) + f * w * sin(g); fDir = f * cos(g) - n * sin(g); t = 1.0; }
      else if (s < 2.0 * L + q) { s -= L + q; p = b - f * s - n * w; fDir = -f; t = 1.0 - s / L; }
      else { float g = (s - 2.0 * L - q) / w; p = a - n * w * cos(g) - f * w * sin(g); fDir = -f * cos(g) + n * sin(g); t = 0.0; }
      t *= 3.0; fPos = vec3(p.x, t < 1.0 ? mix(aB.x, aB.y, t) : t < 2.0 ? mix(aB.y, aB.z, t - 1.0) : mix(aB.z, aB.w, t - 2.0), p.y);
    }`;
  const VS = GLSL + `
    varying vec2 vUvF; varying float vPr; uniform vec4 uCase; uniform vec2 uBloc;
    `;
  function dessin(max) {
    const g = new T3.InstancedBufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setAttribute('normal', new T3.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
    for (const k of ['aA', 'aB', 'aC', 'aD']) { const a = new T3.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(T3.DynamicDrawUsage); g.setAttribute(k, a); }
    const U = { uT: { value: 0 }, uK: { value: 1 }, uH: { value: new T3.Vector2(1, 0) }, uRn: { value: 0 }, uRm: { value: 300 }, uCam: { value: new T3.Vector3() }, uAt: { value: ATL.tex }, uCase: { value: new T3.Vector4(ATL.cw / ATL.W, ATL.ch / ATL.H, ATL.bw, ATL.bh) }, uBloc: { value: new T3.Vector2(ANG - 1, POSE - 1) }, uZero: { value: 0 }, uNu: { value: 0 }, uFo: { value: 0.4 } };
    const m = new T3.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
      sh.vertexShader = VS + sh.vertexShader.replace('#include <beginnormal_vertex>', `fPiste(); vec2 fC = uCam.xz - fPos.xz; float fDi = length(fC); fC /= max(fDi, 0.01); vec3 objectNormal = normalize(vec3(fC.x * 0.55, 0.8, fC.y * 0.55));`)
        .replace('#include <begin_vertex>', `
          float fCo = dot(fDir, fC), fCr = dot(vec2(-fDir.y, fDir.x), fC), fA = floor(acos(clamp(fCo, -1.0, 1.0)) / 3.14159265 * uBloc.x + 0.5), fP = aC.z > 0.0 ? floor(fract(fS / aD.x + aD.y) * uBloc.y + 0.5) : uBloc.y;
          if (aC.z > 0.0 && fP > uBloc.y - 0.5) fP = 0.0;
          vec2 fu = vec2(position.x + 0.5, position.y); fu.x = clamp(fCr < 0.0 ? 1.0 - fu.x : fu.x, 0.015, 0.985); fu.y = clamp(fu.y, 0.008, 0.992);
          vUvF = (vec2(fA * uCase.z + mod(aD.z, uCase.z), fP * uCase.w + floor(aD.z / uCase.z)) + fu) * uCase.xy;
          float fV = fLa(fDi) * step(uRn, distance(uCam, fPos + vec3(0.0, 1.0, 0.0)));
          vec3 transformed = fPos + (vec3(fC.y, 0.0, -fC.x) * position.x * ${CW.toFixed(2)} + vec3(0.0, position.y * ${CH.toFixed(2)} - ${PIED.toFixed(2)}, 0.0)); vPr = fV; if (fV < 0.02) transformed = vec3(0.0, -9000.0, 0.0);`);
      sh.fragmentShader = 'varying vec2 vUvF; varying float vPr; uniform sampler2D uAt; uniform float uNu;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'vec4 fq = texture2D(uAt, vUvF); if (fq.a < 0.38 || vPr < 0.98 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) > vPr) discard; fq.rgb /= fq.a; diffuseColor.rgb *= sRGBToLinear(vec4(min(fq.rgb, 1.0), 1.0)).rgb;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(0.20, 0.165, 0.13) * uNu;'); };   // la nuit, la lueur de la ville éclaire aussi ceux qui sont loin des lampadaires
    m.customProgramCacheKey = () => 'lyfoule4';
    const mesh = new T3.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'foule:images';
    /* ombre de contact : une tache douce sous chacun, proches compris, dessinée en une fois */
    const o = new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    o.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U, { uRn: U.uZero });
      sh.vertexShader = GLSL + '\nvarying vec2 vO; varying float vK;\n' + sh.vertexShader.replace('#include <begin_vertex>', `fPiste(); vO = vec2(position.x * 2.0, position.y * 2.0 - 1.0); float fDi = distance(uCam, fPos); vK = 1.0 - smoothstep(45.0, 70.0, fDi);
          vec2 fL = vec2(-fDir.y, fDir.x), fg = fDir * vO.y * (aC.z > 0.0 ? 0.42 : 0.3) - fL * vO.x * 0.34; vec3 transformed = fPos + vec3(fg.x, 0.035, fg.y); if (fLa(fDi) < 0.02 || vK <= 0.0) transformed = vec3(0.0, -9000.0, 0.0);`);
      sh.fragmentShader = 'varying vec2 vO; varying float vK; uniform float uFo;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'float fr2 = dot(vO, vO); if (fr2 > 1.0) discard; diffuseColor.a = uFo * vK * (1.0 - fr2) * (1.0 - fr2 * 0.4);'); };
    o.customProgramCacheKey = () => 'lyfouleO3'; o.side = T3.DoubleSide;
    const om = new T3.Mesh(g, o); om.frustumCulled = false; om.renderOrder = 2; om.name = 'foule:ombres';
    return { g, U, mesh, om, max };
  }

  F.creer = function (o) {
    const P = o.P, grp = new T3.Group(); grp.name = 'foule'; o.scene.add(grp);
    let D = null, src = null, Lc = [], cand = [], pools = [], ox = 0, oz = 0, bx = 1e9, bz = 1e9, tR = 0, tC = 0, tM = 0, moins = 0, nVu = -1, K = 0, kV = 0, attente = false, actif = false; const nf = { pres: 0, manque: 0 };
    const pos = { x: 0, y: 0, z: 0, fx: 1, fz: 0, s: 0 };
    function ou(a, T) {   // même calcul que la carte graphique
      if (!a.sp) { pos.x = a.ax; pos.z = a.az; pos.y = a.y[0]; pos.fx = a.bx - a.ax; pos.fz = a.bz - a.az; pos.s = 0; return pos; }
      const L = a.L, w = a.w, q = PI * w, fx = (a.bx - a.ax) / L, fz = (a.bz - a.az) / L, nx = -fz, nz = fx, S = a.s + a.sp * T; let s = S % a.per, t;
      if (s < L) { pos.x = a.ax + fx * s + nx * w; pos.z = a.az + fz * s + nz * w; pos.fx = fx; pos.fz = fz; t = s / L; }
      else if (s < L + q) { const g = (s - L) / w, c = Math.cos(g), e = Math.sin(g); pos.x = a.bx + (nx * c + fx * e) * w; pos.z = a.bz + (nz * c + fz * e) * w; pos.fx = fx * c - nx * e; pos.fz = fz * c - nz * e; t = 1; }
      else if (s < 2 * L + q) { s -= L + q; pos.x = a.bx - fx * s - nx * w; pos.z = a.bz - fz * s - nz * w; pos.fx = -fx; pos.fz = -fz; t = 1 - s / L; }
      else { const g = (s - 2 * L - q) / w, c = Math.cos(g), e = Math.sin(g); pos.x = a.ax - (nx * c + fx * e) * w; pos.z = a.az - (nz * c + fz * e) * w; pos.fx = -fx * c + nx * e; pos.fz = -fz * c + nz * e; t = 0; }
      t *= 3; const i = Math.min(2, Math.floor(t)); pos.y = a.y[i] + (a.y[i + 1] - a.y[i]) * (t - i); pos.s = S; return pos;
    }
    /* liste des passants à portée → données de la carte graphique (quand le joueur a bougé de 24 m). Étalée sur plusieurs images, publiée d'un coup. */
    function* refaire() {
      const R = F.portee(), x = P.pos.x, z = P.pos.z, n = Math.ceil(R / TU), i0 = Math.floor(x / TU), j0 = Math.floor(z / TU), L = [], H = new Uint32Array(512); bx = x; bz = z; let q = 0;
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { if (Math.hypot((i0 + i + 0.5) * TU - x, (j0 + j + 0.5) * TU - z) > R) continue; const t = src.tuiles.get((i0 + i) + ',' + (j0 + j)); if (t) for (const a of t) { a.d = Math.hypot((a.ax + a.bx) / 2 - x, (a.az + a.bz) / 2 - z); a.f = Math.pow(PLEIN / Math.max(PLEIN, a.d), 1.3); if (a.d < R) H[Math.min(511, (a.r / a.f * 128) | 0)]++; L.push(a); if (!(++q & 511)) yield; } }
      const cible = F.cible(); let c = 0, i = 0; while (i < 511 && c + H[i] < cible) c += H[i++]; K = Math.max(0.01, (i + (H[i] ? Math.min(1, (cible - c) / H[i]) : 1)) / 128); if (!kV) kV = K;
      const kk = Math.max(K, kV) + 0.04, Hd = new Uint32Array(1024); let N = []; for (const a of L) { if (a.r < kk * Math.pow(PLEIN / Math.max(PLEIN, a.d - 60), 1.3)) { N.push(a); Hd[Math.min(1023, a.d | 0)]++; } if (!(++q & 1023)) yield; }
      if (N.length > D.max) { let t = 0, d = 0; while (t + Hd[d] <= D.max) t += Hd[d++]; N = N.filter((a) => (a.d | 0) < d); yield; }
      const X = Math.round(x), Z = Math.round(z), A = D.g.attributes.aA.array, B = D.g.attributes.aB.array, C = D.g.attributes.aC.array, E = D.g.attributes.aD.array, PP = ATL.P;
      for (let i = 0; i < N.length; i++) { const a = N[i], k = i * 4, p = a.p % PP, y = ATL.cyc[p]; A[k] = a.ax - X; A[k + 1] = a.az - Z; A[k + 2] = a.bx - X; A[k + 3] = a.bz - Z; for (let q = 0; q < 4; q++) B[k + q] = a.y[q]; C[k] = a.w; C[k + 1] = a.s; C[k + 2] = a.sp; C[k + 3] = a.r; E[k] = y.c; E[k + 1] = y.t; E[k + 2] = p; E[k + 3] = a.o = src.poids(a.i); if (!(i & 255)) yield; }
      Lc = N; ox = X; oz = Z; for (const k of ['aA', 'aB', 'aC', 'aD']) { const a = D.g.attributes[k]; a.updateRange.count = Lc.length * 4; a.needsUpdate = true; } D.g.instanceCount = Lc.length; grp.position.set(ox, 0, oz); tC = 0; tH = 0; tE = 0; for (let i = 0; i < Lc.length; i++) if (Lc[i].tenu) C[i * 4 + 3] = Lc[i].etat ? -1 : 9;
    }
    /* Heure : la part voulue vient de LY.rythme ; la nuit, elle se concentre près des lieux ouverts (poids o). s est réglé pour que le total tombe juste. */
    let ha = 1, hb = 0, va = 1, vb = 0, hV = -1, tH = 0, tE = 0, gen = null, force = false;
    const nuitee = (h) => { const u = h < 12 ? 1 - Math.min(1, Math.max(0, (h - 5) / 2)) : Math.min(1, Math.max(0, (h - 18.5) / 4)); return u * u * (3 - 2 * u); };
    function regler(h) {
      const n = nuitee(h) * 0.86, part = LY.rythme('foule', h), H = new Uint32Array(1024); let tot = 0; for (const a of Lc) { if (a.d > F.portee()) continue; const t = a.r / (a.f * (kV || 1)); if (t >= 1) continue; tot++; H[Math.min(1023, (t / (1 - n + n * a.o) * 256) | 0)]++; }
      const but = tot * part; let c = 0, i = 0; while (i < 1023 && c + H[i] < but) c += H[i++]; const s = part > 0.999 ? 9 : (i + (H[i] ? (but - c) / H[i] : 0)) / 256; va = s * (1 - n); vb = s * n;
    }
    const seuil = (a, d) => a.r < kV * Math.min(1, ha + hb * a.o) * Math.pow(PLEIN / Math.max(PLEIN, d), 1.3);
    const la = (a, d) => a.tenu ? a.etat : seuil(a, d);
    /* on ne disparaît pas sous les yeux du joueur : à moins de 60 m et dans le champ, chacun garde son état ; il change dès qu'on ne le regarde plus */
    function tenir(T, force) {
      const C = D.g.attributes.aC, A = C.array; let ch = false;
      for (let i = 0; i < Lc.length; i++) { const a = Lc[i]; if (!a.tenu && a.d > 60 + a.L / 2 + 24) continue; const q = ou(a, T), dx = q.x - cw.x, dz = q.z - cw.z, d = Math.hypot(dx, dz), v = seuil(a, 0), neuf = !(T - a.vT < 1.6) || force; a.vT = T; let t = false;
        if (neuf || d > 60 || d > 3 && dx * cf.x + dz * cf.z < 0.35 * d) a.etat = v; else t = a.etat !== v; if (t !== !!a.tenu) { a.tenu = t; A[i * 4 + 3] = t ? a.etat ? -1 : 9 : a.r; ch = true; } }
      if (ch) C.needsUpdate = true;
    }
    const cf = new T3.Vector3(), cw = new T3.Vector3();
    const api = {
      group: grp, liste: () => Lc, ou,
      actif: () => actif,
      /* rend true si la foule s'occupe des passants de cette ville */
      maj(source, dt, T) {
        const G = LY.Glb; if (!source || !LY.renderer || !G || !G.ready || !G.anim || !G.humains || !G.humains.length || F.non) { api.off(); return false; }
        F.recentrer(G.anim); if (!ATL) { cuisson(LY.renderer); return false; } if (ATL.pas) { source.preparer(P.pos.x, P.pos.z, F.portee(), 2); ATL.pas(); return false; }
        if (!D) { D = dessin(9000); grp.add(D.mesh, D.om); }
        if (src !== source) { src = source; bx = 1e9; tR = 0; attente = true; gen = null; Lc = []; }
        tR -= dt; const loin = Math.hypot(P.pos.x - bx, P.pos.z - bz) > 24;
        if (attente || loin) { const fini = src.preparer(P.pos.x, P.pos.z, F.portee(), actif ? 3 : 8); if (loin || !gen && src.n !== nVu && tR <= 0) { nVu = src.n; tR = 0.4; gen = refaire(); } attente = !fini || src.n !== nVu; }
        if (gen) { const t0 = performance.now(), tout = !Lc.length; while (tout || performance.now() - t0 < 2.5) if (gen.next().done) { gen = null; break; } }
        actif = Lc.length > 0; grp.visible = actif; if (!actif) return true;
        const U = D.U, cam = LY.camera; cam.getWorldPosition(cw); cam.getWorldDirection(cf); kV += (K - kV) * Math.min(1, dt);
        const hr = LY.heure == null ? 12 : LY.heure, dh = Math.abs(hr - hV), saut = hV < 0 || Math.min(dh, 24 - dh) > 0.1; hV = hr; if (saut || (tH -= dt) <= 0) { tH = 1; regler(hr); } if (saut) { ha = va; hb = vb; } else { const e = Math.min(1, dt * 0.8); ha += (va - ha) * e; hb += (vb - hb) * e; }
        if (saut) force = true; if (!gen && (force || (tE -= dt) <= 0)) { tE = 0.5; tenir(T, force); force = false; } const nuit = LY.uNuit ? LY.uNuit.value : 0; U.uNu.value = nuit;
        U.uT.value = T; U.uK.value = kV; U.uH.value.set(ha, hb); U.uRm.value = F.portee() + 40; U.uCam.value.set(cw.x - ox, cw.y, cw.z - oz); U.uFo.value = 0.5 - 0.2 * nuit;
        /* les plus proches devant la caméra : vrais personnages */
        /* téléphone : le nombre de vrais personnages suit la place qui reste sous le budget de triangles (10 au moins) ; au-delà, silhouettes */
        if (LY.gfx.touch && LY.frameTris && (tM -= dt) <= 0) { tM = 0.7; const lim = 294000, t = LY.frameTris; if (t > lim) moins = Math.min(F.pres() - 10, moins + Math.max(1, Math.ceil((t - lim) / 5000))); else if (t < lim - 14000 && moins > 0) moins--; }
        const max0 = F.pres(), max = max0 - (LY.gfx.touch ? Math.max(0, moins) : 0), R = 25; if ((tC -= dt) <= 0) { tC = 0.5; cand = Lc.filter((a) => { const ex = a.bx - a.ax, ez = a.bz - a.az, t = Math.max(0, Math.min(1, ((cw.x - a.ax) * ex + (cw.z - a.az) * ez) / (a.L * a.L || 1))); return Math.hypot(a.ax + ex * t - cw.x, a.az + ez * t - cw.z) < R + 9; }); }
        const V = []; for (const a of cand) { if (!la(a, 0)) continue; const q = ou(a, T), dx = q.x - cw.x, dy = q.y + 1 - cw.y, dz = q.z - cw.z, d = Math.hypot(dx, dy, dz); if (d < R && !(d > 6 && dx * cf.x + (dy + 0.5) * cf.y + dz * cf.z < 0.2 * d)) V.push([d, a]); }
        V.sort((a, b) => a[0] - b[0]); U.uRn.value = V.length > max ? V[max][0] : R; if (V.length > max) V.length = max;
        if (!pools.length) pools = (max0 > 40 ? [40, 40, 24, 12] : [max0, 24, 12]).map((n) => { const f = foulePartagee(n); o.scene.add(f.group); return { f, n, i: 0, q: new Set() }; });
        for (const p of pools) { p.f.begin(); p.i = 0; p.q.clear(); } nf.pres = 0; nf.manque = 0;
        for (const [, a] of V) { let p = a.p % ATL.P, u = pools.find((k) => !k.q.has(p) && k.i < k.n), c = p; if (!u) { nf.manque++; u = pools[0]; c = 1000 + (a.p % 900) ; if (u.i >= u.n || u.q.has(c)) continue; } u.q.add(c); u.i++; nf.pres++; const q = ou(a, T), w = personne(p); u.f.add(c === p ? w[0] : w[0] + 12 * c, q.x, q.y, q.z, Math.atan2(-q.fz, q.fx), 1, w[2], w[3], 0, 0, 0, a.sp ? q.s * 4.3 : null); }
        for (const p of pools) p.f.end();
        return true;
      },
      off() { actif = false; grp.visible = false; for (const p of pools) if (p.i) { p.f.begin(); p.f.end(); p.i = 0; } },
      /* vrais chiffres : présents, dans le champ de la caméra, personnages 3D proches, et contrôle des positions (mur, eau) */
      stats(T) { const cam = LY.camera, fr = new T3.Frustum().setFromProjectionMatrix(new T3.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), v = new T3.Vector3(), vus = { m30: 0, m60: 0, m120: 0 }, C = cam.getWorldPosition(new T3.Vector3()); const fautifs = []; let n = 0, champ = 0, mur = 0, eau = 0, arret = 0; T = T || (D ? D.U.uT.value : 0);
        for (const a of Lc) { const q = ou(a, T), d = Math.hypot(q.x - C.x, q.z - C.z); if (d > F.portee() + 40 || !la(a, d)) continue; n++; if (!a.sp) arret++; if (fr.containsPoint(v.set(q.x, q.y + 1, q.z))) { champ++; if (d < 30) vus.m30++; else if (d < 60) vus.m60++; else if (d < 120) vus.m120++; } if (src.mur(q.x, q.z)) { mur++; if (fautifs.length < 5) fautifs.push([+q.x.toFixed(2), +q.z.toFixed(2), a.sp ? 'marche' : 'arrêt', +a.w.toFixed(2)]); } if (src.eau(q.x, q.z)) eau++; }
        return { presents: n, champ, vus, pres3d: nf.pres, manque: nf.manque, arret, mur, eau, fautifs, part: +(LY.rythme('foule', LY.heure)).toFixed(3), connus: src ? src.n : 0, K: +kV.toFixed(2), cuit: !!(ATL && ATL.pret), triangles: actif ? D.g.instanceCount * 4 : 0 }; }
    };
    F.atlas = () => ATL; return (F.api = api);
  };
  /* ---------- 5. Les habitants de Solène (js/habitants-vie.js) : même atlas, une place par personne dehors, écrite seulement quand elle change de tronçon ---------- */
  F.habitants = function (o) {
    const MAX = o.max || 4000, api = { pret: false, n: 0, proches: 0, max: MAX, cellules: 0 }; let D = null, grp = null, pools = null, poolsG = null, sale0 = 1e9, sale1 = -1, tM = 0, moins = 0, att = 0, vx = 1e6, vz = 0, vfx = 1, vfz = 0; const tenus = new Map(), pris = new Set(), cw = new T3.Vector3(), cf = new T3.Vector3();
    const marque = (s) => { if (s < sale0) sale0 = s; if (s > sale1) sale1 = s; };
    api.preparer = () => { const G = LY.Glb; if (!LY.renderer || !G || !G.ready || !G.anim || !G.humains || !G.humains.length || F.non) return false;
      if (D) return true; F.recentrer(G.anim); if (!ATL) { cuisson(LY.renderer); return false; } if (ATL.pas) { ATL.pas(); return false; }
      grp = new T3.Group(); grp.name = 'habitants'; D = dessin(MAX); grp.add(D.mesh, D.om); o.scene.add(grp); api.cellules = ATL.P; return (api.pret = true); };
    const tab = (k) => D.g.attributes[k].array;
    /* debout : regarde vers (dx,dz) */
    api.debout = (s, x, y, z, dx, dz, p) => { const A = tab('aA'), B = tab('aB'), C = tab('aC'), E = tab('aD'), k = s * 4, c = ATL.cyc[p]; A[k] = x; A[k + 1] = z; A[k + 2] = x + dx; A[k + 3] = z + dz; B[k] = y; B[k + 1] = B[k + 2] = B[k + 3] = y; C[k] = 0; C[k + 1] = 0; C[k + 2] = 0; C[k + 3] = -1; E[k] = c.c; E[k + 1] = c.t; E[k + 2] = p; E[k + 3] = 0; marque(s); };
    /* marche de (x0,z0) à (x1,z1) : distance parcourue = d0 + v·uT ; le tronçon commence à la distance s0 et mesure L */
    api.marche = (s, x0, y0, z0, x1, y1, z1, d0, v, s0, L, p) => { const A = tab('aA'), B = tab('aB'), C = tab('aC'), E = tab('aD'), k = s * 4, c = ATL.cyc[p]; A[k] = x0; A[k + 1] = z0; A[k + 2] = x1; A[k + 3] = z1; B[k] = y0; B[k + 1] = y1; B[k + 2] = s0; B[k + 3] = L; C[k] = -1; C[k + 1] = d0; C[k + 2] = v; C[k + 3] = -1; E[k] = c.c; E[k + 1] = c.t; E[k + 2] = p; E[k + 3] = 0; marque(s); };
    api.copier = (de, vers) => { for (const n of ['aA', 'aB', 'aC', 'aD']) { const a = tab(n); for (let q = 0; q < 4; q++) a[vers * 4 + q] = a[de * 4 + q]; } marque(vers); };
    api.rayon = () => 25; api.apparence = (p) => personne(p);
    api.cacher = () => { if (!D) return; grp.visible = false; if (pools) for (const p of poolsG ? pools.concat(poolsG) : pools) { p.f.begin(); p.f.end(); } tenus.clear(); pris.clear(); api.proches = 0; };
    /* une image : t = temps depuis la base, n = places occupées, L = les proches [{id,p,x,y,z,yaw,s,d,ex}] déjà triés */
    api.image = (dt, t, n, L, A) => {   // A : assis plus loin que les proches, au corps le plus léger
      const cam = LY.camera; if (!D || !cam) return; grp.visible = true; const U = D.U; api.n = n; D.g.instanceCount = n;
      if (sale1 >= 0 && ++att >= (LY.gfx.touch ? 3 : 1)) { att = 0; const b = Math.min(sale1 + 1, MAX); for (const k of ['aA', 'aB', 'aC', 'aD']) { const a = D.g.attributes[k]; a.updateRange.offset = sale0 * 4; a.updateRange.count = Math.max(4, (b - sale0) * 4); a.needsUpdate = true; } sale0 = 1e9; sale1 = -1; }
      cam.getWorldPosition(cw); cam.getWorldDirection(cf); const nuit = LY.uNuit ? LY.uNuit.value : 0; U.uT.value = t; U.uNu.value = nuit; U.uCam.value.copy(cw); U.uFo.value = 0.5 - 0.2 * nuit; U.uRm.value = F.portee() + 40;
      const max0 = F.pres(), cx = cw.x - vx, cz = cw.z - vz; vx = cw.x; vz = cw.z; const demi = cf.x * vfx + cf.z * vfz < 0.35; vfx = cf.x; vfz = cf.z; if (LY.gfx.touch && (demi || cx * cx + cz * cz > 400)) { if (!demi || cx * cx + cz * cz > 400) moins = max0 - 5; LY.gfx.budgetK = Math.min(LY.gfx.budgetK, 0.26); }   // arrivée ailleurs ou demi-tour d'un coup : on commence léger (corps et décor), tout revient ensuite sans jamais dépasser le budget
      if (LY.gfx.touch && LY.frameTris && (tM -= dt) <= 0) { const lim = 288000, f = LY.frameTris; tM = f > lim ? 0.12 : 0.7; if (f > lim) moins = Math.min(max0 - 5, moins + Math.max(1, Math.ceil((f - lim) / 4000))); else if (f < lim - 16000 && moins > 0) moins--; }
      const max = max0 - (LY.gfx.touch ? Math.max(0, moins) : 0), R = 25; let m = 0;
      if (!pools) pools = (max0 > 40 ? [40, 40, 24, 12] : [max0, 24, 12]).map((k) => { const f = foulePartagee(k); o.scene.add(f.group); return { f, n: k, i: 0 }; });
      if (!poolsG && LY.Gestes && LY.Gestes.clips()) poolsG = (max0 > 40 ? [40, 40, 16] : [max0 + 8, 8]).map((k) => { const f = foulePartagee(k, { clips: LY.Gestes.clips() }); o.scene.add(f.group); return { f, n: k, i: 0 }; });
      const tous = poolsG ? pools.concat(poolsG) : pools; for (const p of tous) { p.f.begin(); p.i = 0; }
      const lod0 = globalThis.__lod, V = []; for (const e of L) { if (e.d >= R) break; const dx = e.x - cw.x, dy = e.y + 1 - cw.y, dz = e.z - cw.z; if (e.d > 6 && dx * cf.x + dy * cf.y + dz * cf.z < 0.2 * e.d) continue; V.push(e); }
      U.uRn.value = V.length > max ? V[max].d : R; if (V.length > max) { if (A) for (let k = V.length - 1; k >= max; k--) if (V[k].assis) A.unshift(V[k]); V.length = max; }
      for (const [id, h] of tenus) h.vu = false; for (const e of V) { const h = tenus.get(e.id); if (h) h.vu = true; } for (const [id, h] of tenus) if (!h.vu) { pris.delete(h.c); tenus.delete(id); }
      for (const e of V) { let h = tenus.get(e.id); if (!h) { let c = e.p; if (pris.has(c)) { c = 1000 + e.id % 900; while (pris.has(c)) c++; } pris.add(c); tenus.set(e.id, h = { c, u: null, vu: true }); }
        const Q = e.ex && poolsG ? poolsG : pools; let u = h.u && h.u.i < h.u.n && Q.includes(h.u) ? h.u : Q.find((k) => k.i < k.n); if (!u) continue; h.u = u; u.i++; const w = personne(e.p); m++;
        globalThis.__lod = !LY.gfx.touch || m <= (max0 > 20 ? 3 : 2) ? lod0 : m <= (max0 > 20 ? 10 : 7) ? 2 : 3;   // téléphone : seuls les tout premiers gardent le corps détaillé
        u.f.add(h.c === e.p ? w[0] : w[0] + 12 * h.c, e.x, e.y, e.z, e.yaw - Math.PI / 2, 1, w[2], w[3], 0, 0, 0, e.s == null ? null : e.s * 4.3, Q === poolsG ? e.ex : undefined); }
      if (A && poolsG) { let r = LY.gfx.touch ? 14 : 40; for (const e of A) { if (r <= 0) break; const dx = e.x - cw.x, dz = e.z - cw.z; if (dx * cf.x + dz * cf.z < 0.2 * e.d) continue; const u = poolsG.find((k) => k.i < k.n); if (!u) break; u.i++; r--; const w = personne(e.p); globalThis.__lod = !LY.gfx.touch && e.d < 45 ? 2 : 3; u.f.add(w[0], e.x, e.y, e.z, e.yaw - Math.PI / 2, 1, w[2], w[3], 0, 0, 0, null, e.ex); } }
      globalThis.__lod = lod0; for (const p of tous) p.f.end(); api.proches = m;
    };
    return api;
  };
})();
