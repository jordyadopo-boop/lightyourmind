/* LY10 : les gestes des habitants de Solène (js/habitants-vie.js) — plage, bain, banc, pelouse, pêche, danse, conversation.
   1. Poses : écrites ici dans le langage de js/fete.js (F.poses), cuites une par une, une par image, puis rangées dans une seule texture.
   2. Baigneurs : les corps en maillot de glb.js dans une foule partagée ; même peau et mêmes cheveux que la personne habillée.
   3. Objets : serviettes posées sur le sable (elles attendent leur propriétaire parti nager), cannes à pêche en main.
   Repère du corps : x avant, y haut, z vers l'extérieur du bras. */
(function () {
  const LY = window.LY = window.LY || {}, T3 = THREE, TAU = Math.PI * 2, sn = Math.sin, G0 = LY.Gestes = {};
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const cloche = (u, a, b, c, d) => { const s = (x) => x * x * (3 - 2 * x); return u < a || u > d ? 0 : u < b ? s((u - a) / (b - a)) : u > c ? s((d - u) / (d - c)) : 1; };
  /* bascule tout le corps d'avant en arrière autour du bassin (a > 0 : sur le dos) */
  const bascule = (S, a) => { const r = S.redresse; S.redresse = () => {}; S.racine(0, 0, 0, Math.PI / 2, 0); S.racine(0, 0, 0, 0, a); S.racine(0, 0, 0, -Math.PI / 2, 0); S.redresse = r; };
  const POSES = {
    etale: { f(S, u, p) { const b = 0.5 + 0.5 * sn(p); S.racine(-0.10, -0.17, 0, 0, 0); S.buste(-1.02 - 0.08 * b, 0.10 * sn(p), 0); S.tete(0.25, 0, 0); for (const c of 'RL') S.bras(c, [0.42 + 0.16 * b, -0.90, 0.16], [0.50 + 0.22 * b, -0.84, -0.06]); } },
    creme: { f(S, u, p) { const w = 4 * p, m = 0.5 + 0.5 * sn(w); S.assis(0.03, 0.62, 0.42); S.buste(-0.10, -0.12, 0); S.tete(-0.22, -0.30, 0); S.bras('L', [0.72, -0.50, 0.22], [0.93, 0.02, -0.10]); S.bras('R', mix([0.66, -0.62, -0.12], [0.50, -0.72, 0.05], m), mix([0.86, 0.10, -0.62], [0.42, 0.22, -0.88], m)); } },
    dos: { f(S, u, p) { S.assis(0.045, 0.80, 0.42); bascule(S, 1.40); S.pas('R', 0, -0.06, 0); S.pas('L', 0, -0.06, 0); S.tete(-0.10 + 0.02 * sn(p), 0.10, 0); S.bras('R', [0.90, -0.16, 0.36], [0.96, -0.06, 0.10]); S.bras('L', [0.90, -0.16, 0.36], [0.96, -0.06, 0.10]); } },
    dos2: { f(S, u, p) { S.assis(0.045, 0.56, 0.40); bascule(S, 1.40); S.pas('R', 0, -0.04, 0); S.pas('L', 0.06, -0.04, 0); S.tete(-0.16 + 0.02 * sn(p), -0.12, 0); S.bras('R', [-0.52, 0.02, 0.80], [-0.60, 0.16, -0.76]); S.bras('L', [0.90, -0.16, 0.36], [0.70, 0.30, -0.62]); } },
    sol: { f(S, u, p) { S.assis(0.03, 0.66, 0.40); S.buste(0.34 + 0.02 * sn(p), 0, 0); S.tete(-0.24, 0.28 * sn(p), 0); for (const c of 'RL') S.bras(c, [-0.40, -0.88, 0.30], [-0.24, -0.96, 0.10]); } },
    sol2: { f(S, u, p) { S.assis(0.03, 0.44, 0.46); S.buste(-0.16 + 0.02 * sn(p), 0.06 * sn(p), 0); S.tete(-0.02, 0.34 * sn(p + 0.6), 0); for (const c of 'RL') S.bras(c, [0.62, -0.74, 0.22], [0.88, -0.22, -0.34]); } },
    brasse: { f(S, u, p) { const q = u * 2 % 1, o = cloche(q, 0.10, 0.45, 0.50, 0.92), k = cloche(q, 0.35, 0.60, 0.62, 0.95); S.racine(0.03 * sn(2 * p), 0.03 * sn(2 * p), 0, 0, 0); bascule(S, -0.95); S.tete(0.62, 0, 0);
      for (const c of 'RL') { S.bras(c, mix([0.95, 0.12, 0.16], [0.42, -0.10, 0.88], o), mix([0.98, 0.10, -0.05], [0.72, -0.30, 0.34], o)); S.pas(c, -0.62 + 0.20 * k, 0.42 + 0.12 * k, 0.05 + 0.20 * k); } } },
    seche: { f(S, u, p) { const m = 0.09 * sn(6 * p); S.racine(0, 0, 0.012 * sn(p), 0, 0.02 * sn(p)); S.tete(-0.34, 0.12 * sn(6 * p), 0.10 * sn(p)); S.bras('R', [0.42, 0.30 + m, 0.62], [-0.02, 0.62, -0.72]); S.bras('L', [0.42, 0.30 - m, 0.62], [-0.02, 0.62, -0.72]); } },
    peche: { m: 'R', f(S, u, p) { const b = cloche(u, 0.55, 0.62, 0.66, 0.78); S.racine(0, 0, 0.012 * sn(p), 0, 0.012 * sn(p)); S.buste(0.05 * b, 0, 0); S.tete(-0.14, 0.10 * sn(p), 0); S.bras('R', [0.16, -0.96, 0.18], [0.90, 0.12 + 0.24 * b, -0.30]); S.bras('L', [0.42, -0.84, 0.02], [0.84, 0.16 + 0.24 * b, -0.46]); } },
    valide: { f(S, u, p) { S.racine(-0.02, 0, 0.008 * sn(p), 0, 0); S.buste(-0.10, -0.10, 0); S.tete(-0.26, -0.22, 0); S.bras('R', [0.52, -0.74, 0.42], [0.86, -0.28, 0.40]); } },   // carte posée sur le lecteur, à droite
    rambarde: { f(S, u, p) { S.racine(-0.10, 0, 0.012 * sn(p), 0, 0.02 * sn(p)); S.buste(-0.30, 0, 0); S.tete(0.18, 0.30 * sn(p), 0); for (const c of 'RL') S.bras(c, [0.60, -0.78, 0.14], [0.86, -0.30, -0.36]); } },
    /* parapluie dans la main droite : à l'arrêt, et en marchant (jambes et bras gauche du pas ordinaire) */
    abri: { m: 'R', f(S, u, p) { S.racine(0, 0, 0.012 * sn(p), 0, 0.012 * sn(p)); S.tete(0, 0.16 * sn(p), 0); S.bras('R', [0.34, -0.92, 0.16], [0.80, 0.52, -0.14]); } },
    abrite: { m: 'R', base: 'neutre', f(S, u, p) { S.bras('R', [0.32, -0.93, 0.16], [0.82, 0.50 + 0.03 * sn(2 * p), -0.14]); } },
    salut: { f(S, u, p) { const b = cloche(u, 0.05, 0.18, 0.50, 0.66); S.racine(0, 0, 0.012 * sn(p), 0, 0); S.tete(0.04 * b, 0.05 * b, 0); S.bras('R', mix([0.05, -0.98, 0.16], [0.30, 0.10, 0.90], b), mix([0.18, -0.97, 0.05], [0.20, 0.95, 0.15 + 0.28 * sn(6 * p)], b)); } }
  };
  const REPRIS = ['parle', 'ecoute', 'rit', 'assis', 'assis2', 'danse1', 'danse2', 'danse3', 'danse4'];

  /* ---------- 1. cuisson, un geste d'une morphologie à la fois ---------- */
  let tache = null, C = null;
  function* cuire() {
    const F = LY.Fete, M = LY.Glb.anim.meta, noms = Object.keys(POSES).concat(REPRIS), vars = M.variants.map((_, i) => i), W = M.width, Hm = 2040, N = 40, bl = Math.ceil(vars.length * noms.length * N / Hm), lg = W * bl * 4, out = new Uint16Array(lg * Hm), de = [], main = []; let R = 0;
    for (const v of vars) { de[v] = {}; main[v] = {}; for (const nom of noms) {
      const P = F.POSES, garde = Object.assign({}, P), po = POSES[nom] || garde[nom]; if (!po) continue; for (const k in P) delete P[k]; P[nom] = po;
      const liste = [v]; liste.join = () => 'gestes' + v + nom; let r; const cl = M.variants[v].clips, att = cl.attente; try { if (po.base && cl[po.base]) cl.attente = cl[po.base]; r = F.poses(liste); } finally { cl.attente = att; delete P[nom]; Object.assign(P, garde); }
      const d = r.tex.image.data; for (let i = 0; i < N; i++, R++) out.set(d.subarray(i * W * 4, (i + 1) * W * 4), (R % Hm) * lg + Math.floor(R / Hm) * W * 4);
      r.tex.image = { data: null, width: 1, height: 1 }; de[v][nom] = { row: R - N, n: N, fps: 10 }; main[v][nom] = r.main[v][nom]; yield; } }
    const tex = new T3.DataTexture(out, W * bl, Hm, T3.RGBAFormat, T3.HalfFloatType); tex.magFilter = tex.minFilter = T3.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true; C = { tex, de, main };
  }
  /** À appeler une fois par image : vrai quand les poses sont prêtes. */
  G0.preparer = () => { if (C) return true; const G = LY.Glb; if (!G || !G.anim || !LY.Fete || !LY.Fete.POSES || G.humains.length < 12 || G.ancienneFoule) return false; if (!tache) tache = cuire(); const n = LY.gfx.touch ? 1 : 3; for (let k = 0; k < n; k++) if (tache.next().done) break; return !!C; };
  G0.clips = () => C;

  /* ---------- 2. quel geste ? ---------- */
  const choix = (i, T, d, L) => L[(i * 7 + Math.floor(T / d + (i * 0.37) % 1)) % L.length], CONV = ['parle', 'ecoute', 'rit', 'ecoute', 'parle'], DANSE = ['danse1', 'danse2', 'danse3', 'danse4'], PRE = ['sol', 'sol2', 'sol2', 'dos2'], BRONZE = ['dos', 'dos2', 'dos', 'sol', 'dos2'];
  /** Le geste (nom de pose) de la personne i, au genre g, à l'heure T ; null : simple attente. */
  G0.nom = (g, i, T) => g === 21 ? choix(i, T, 7, CONV) : g === 22 ? (i % 3 ? 'assis' : 'assis2') : g === 23 ? (i % 4 ? 'rambarde' : null) : g === 24 ? choix(i, T, 5, DANSE) : g === 33 ? 'valide' : g === 25 ? 'peche' : g === 26 ? 'etale' : g === 27 ? 'creme' : g === 28 ? choix(i, T, 14, BRONZE) : g === 29 ? 'brasse' : g === 30 ? 'seche' : g === 31 ? choix(i, T, 25, PRE) : null;
  G0.bain = (g) => g >= 27 && g <= 30;          // en maillot
  G0.bas = (g) => g === 22 || g === 31;         // assis habillé : la silhouette debout du lointain ne convient pas
  const FICHES = new Map();
  G0.fiche = (i, nom) => { let e = FICHES.get(i); if (!e) { if (FICHES.size > 900) FICHES.clear(); FICHES.set(i, e = { id: -1, clip: nom, t: (i * 61 % 97) / 97, vit: 0.92 + (i * 53 % 17) / 100, hum: 0 }); } e.clip = nom; e.hum = nom === 'rit' ? 3.2 : nom.startsWith('danse') ? 1.35 : 0; return e; };

  /* ---------- 3. les baigneurs ---------- */
  const MAILLOT = { f: [0xb3202c, 0x123c6e, 0x0d0f16, 0x1f9a4c, 0x1d7a6a, 0xc84a78, 0x1b5fd0, 0x5a2f78, 0x2e8fbf, 0x7a1f3a], h: [0x14203c, 0x0f1115, 0x1c5a7a, 0x8a2320, 0x25523a, 0x0e8f8a, 0x3a3f4a] };
  const FEMME = [4, 5, 6, 7, 10, 11], INV = (() => { let x = 73856093; for (let k = 0; k < 5; k++) x = Math.imul(x, 2 - Math.imul(73856093, x)); return x; })();
  let demande = 0, nage = null, marche = null, occupe = new Set(), tic = 0, plaf = 8; const dirV = new T3.Vector3();
  const charge = () => { demande = 1; const G = LY.Glb, D = []; const suite = (v) => { while (v < 12 && G.baigneursLod[v]) v++; if (v >= 12) return; try { const h = G.vivant({ variant: v, shirt: 0x223344, pants: 0x223344 }), col = 0x223344; h.couleurs(col, col, { type: 3, col, acc: col, bs: 0, bt: 0, ts: 0, bst: 0, sock: 0, bain: 6 }); h.dispose(); } catch (e) { console.warn('LY10 : maillot', v, e.message); } setTimeout(() => suite(v + 1), 120); }; suite(0); };
  const pretes = () => { const B = LY.Glb.baigneursLod; for (let v = 0; v < 12; v++) if (!B[v]) return false; return true; };
  G0.bainPret = () => !!nage; G0.foules = () => [nage, marche];
  /** proche : des baigneurs peuvent être vus bientôt. */
  G0.preparerBain = (scene, proche) => { if (nage || !C || !proche) return !!nage; if (!demande) charge(); if (!pretes()) return false;
    const G = LY.Glb, garde = G.humainsLod, max = LY.gfx.touch ? 16 : 56; G.humainsLod = G.baigneursLod; try { nage = LY.Foule.partagee(max, { clips: C }); marche = LY.Foule.partagee(LY.gfx.touch ? 6 : 14, {}); } finally { G.humainsLod = garde; }
    scene.add(nage.group, marche.group); nage.max = max; marche.max = LY.gfx.touch ? 6 : 14; return true; };
  const mail = { type: 3, col: 0, acc: 0, bs: 0, bt: 0, ts: 0, bst: 0, sock: 0, bain: 6 };
  /** Dessine les baigneurs B = [{id, p, x, y, z, yaw, g, d, s, nom}] déjà triés du plus proche au plus lointain. */
  G0.baigneurs = (B, app) => {
    if (!nage) return 0; const lod0 = globalThis.__lod, tel = LY.gfx.touch, Mo = LY.Mode, tir = Mo && Mo.tirage; let n = 0, m = 0; nage.begin(); marche.begin(); occupe.clear();
    const cam = LY.camera, cw = cam.position; cam.getWorldDirection(dirV); if (tel && (tic = (tic + 1) % 8) === 0) { const ft = LY.frameTris || 0; plaf = ft > 284000 ? Math.max(3, plaf - Math.ceil((ft - 284000) / 6000)) : ft < 262000 ? Math.min(nage.max, plaf + 1) : plaf; }
    if (tir) Mo.tirage = () => mail;
    const lim = tel ? plaf : nage.max;
    try { for (const e of B) { if ((e.x - cw.x) * dirV.x + (e.z - cw.z) * dirV.z < (e.d < 5 ? -1 : 0.2 * e.d)) continue; const w = app(e.p), v0 = w[0], f = FEMME.includes(v0 % 12), pal = f ? MAILLOT.f : MAILLOT.h, c = pal[(e.id * 13 + (e.id >> 4)) % pal.length], va = occupe.has(e.p) ? v0 + 12 * (1000 + e.id) : v0; occupe.add(e.p);
      mail.bain = f && e.id % 5 < 2 ? 5 : 6; mail.col = mail.acc = c; const id = Math.imul((w[2] * 31 ^ w[3] * 7) ^ (c * 31 ^ c * 7), INV) - 1;
      globalThis.__lod = tel ? (n + m < 1 && e.d < 5 ? 1 : 2) : e.d < 6 ? 0 : e.d < 14 ? 1 : 2;
      if (e.nom) { if (n >= lim) continue; n++; const x = G0.fiche(e.id, e.nom); x.id = id; nage.add(va, e.x, e.y, e.z, e.yaw - Math.PI / 2, 1, c, c, 0, 0, 0, null, x); x.id = -1; }
      else { if (m >= marche.max) continue; m++; marche.add(va, e.x, e.y, e.z, e.yaw - Math.PI / 2, 1, c, c, 0, 0, 0, e.s == null ? null : e.s * 4.3, { id, hum: 0 }); } } }
    finally { if (tir) Mo.tirage = tir; globalThis.__lod = lod0; nage.end(); marche.end(); }
    return n + m; };

  /* ---------- 4. serviettes et cannes ---------- */
  let serv = null, canne = null; const m4 = new T3.Matrix4(), q4 = new T3.Quaternion(), ey = new T3.Euler(0, 0, 0, 'YXZ'), p3 = new T3.Vector3(), un = new T3.Vector3(1, 1, 1), cc = new T3.Color(), AXE = new T3.Vector3(0, 0, -1);
  const TON = [0xe8ddc8, 0x2f6f9f, 0xc9503a, 0xe0b04a, 0x3d8f7c, 0xf2f0ea, 0x9a5a86, 0x406080];
  function tissu() { // éponge à rayures, bords roulés, franges : la couleur de chaque serviette multiplie ce dessin clair
    const c = document.createElement('canvas'), W = c.width = 128, H = c.height = 256, x = c.getContext('2d'); x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, W, H); for (let k = 0; k < 9; k++) { x.fillStyle = k % 2 ? 'rgba(255,255,255,.75)' : 'rgba(120,120,125,.32)'; x.fillRect(0, 22 + k * 24, W, k % 3 ? 7 : 13); }
    const d = x.getImageData(0, 0, W, H); let s = 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; const b = (s / 0x7fffffff - 0.5) * 26; d.data[i] += b; d.data[i + 1] += b; d.data[i + 2] += b; } x.putImageData(d, 0, 0); const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 4; return t; }
  function objets(scene) {
    const g = new T3.PlaneGeometry(0.82, 1.92, LY.gfx.touch ? 3 : 6, LY.gfx.touch ? 7 : 12); g.rotateX(-Math.PI / 2); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), bord = Math.max(Math.abs(x) / 0.41, Math.abs(z) / 0.96); a.setY(i, 0.022 + 0.008 * sn(x * 17 + z * 6) + 0.007 * sn(z * 13 - x * 5) - (bord > 0.97 ? 0.016 : 0)); a.setX(i, x + 0.012 * sn(z * 9)); } g.computeVertexNormals();
    serv = new T3.InstancedMesh(g, new T3.MeshStandardMaterial({ map: tissu(), roughness: 1, side: T3.DoubleSide }), 60); serv.name = 'habitants-serviettes'; serv.setColorAt(0, cc.set(0xffffff)); serv.count = 0; serv.frustumCulled = false; serv.receiveShadow = true; scene.add(serv);
    const k = new T3.CylinderGeometry(0.0022, 0.011, 2.7, 6, 5); k.translate(0, 1.05, 0); const b = k.attributes.position; for (let i = 0; i < b.count; i++) { const y = b.getY(i); if (y > 0.4) b.setX(i, b.getX(i) + 0.05 * (y - 0.4) * (y - 0.4)); } k.computeVertexNormals();
    canne = new T3.InstancedMesh(k, new T3.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.45, metalness: 0.2 }), 12); canne.name = 'habitants-cannes'; canne.count = 0; canne.frustumCulled = false; scene.add(canne);
  }
  /** S = [[x, y, z, lacet, n° de personne]…] : les serviettes étalées en ce moment. */
  G0.serviettes = (scene, S) => { if (!serv) { if (!S.length) return; objets(scene); } const n = Math.min(60, S.length); for (let i = 0; i < n; i++) { const s = S[i]; ey.set(0.11 * Math.cos(s[3]), s[3] + ((s[4] * 37 % 20) - 10) / 90, 0); p3.set(s[0], s[1], s[2]); serv.setMatrixAt(i, m4.compose(p3, q4.setFromEuler(ey), un)); serv.setColorAt(i, cc.set(TON[(s[4] * 5 + (s[4] >> 3)) % TON.length])); } serv.count = n; serv.instanceMatrix.needsUpdate = true; if (serv.instanceColor) serv.instanceColor.needsUpdate = true; };
  /** Les cannes suivent la main droite des pêcheurs proches (L : fiches dessinées cette image). */
  G0.cannes = (scene, L, app) => { let n = 0; if (C) for (const e of L) { if (e.g !== 25 || !e.ex || n >= 12) continue; if (!canne) objets(scene); const v = app(e.p)[0] % 12, M = C.main[v].peche; if (!M) continue; const x = e.ex, f = ((performance.now() / 1000 * 10 * x.vit + x.t * 40) % 40 + 40) % 40, i = Math.floor(f) * 3, c = Math.cos(e.yaw - Math.PI / 2), s = Math.sin(e.yaw - Math.PI / 2);
      p3.set(e.x + M[i] * c + M[i + 2] * s, e.y + M[i + 1], e.z - M[i] * s + M[i + 2] * c); q4.setFromEuler(ey.set(0, e.yaw - Math.PI / 2, 0)); m4.compose(p3, q4.multiply(new T3.Quaternion().setFromAxisAngle(AXE, 0.95)), un); canne.setMatrixAt(n++, m4); }
    if (canne) { canne.count = n; canne.instanceMatrix.needsUpdate = true; } };
})();
