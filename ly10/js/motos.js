/* LY10 — Motos et courses de motos (étape 12 decies)
   Concession « Moto Solène » (roadster, sportive, trail, scooter, cross), moto à coussin d'air sur LY10,
   circuit asphalte, motocross à tremplins, course de rue nocturne, championnat à trois manches,
   course de motos à coussin d'air sur LY10, score de roue arrière. Déterministe (LCG), formes sculptées, palette chaude. */
(function () {
  'use strict';
  LY.makeMotos = function (ctx) {
    const { scene, W, P, VS, ly10, getMis, getDrive, toast, enter } = ctx;
    const V3 = THREE.Vector3, PI = Math.PI;
    const sfx = (n) => LY.sfx && LY.sfx(n);
    const C = (h) => new THREE.Color(h);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const LOD = clamp((LY.gfx && LY.gfx.lod) | 0, 0, 3);
    const SEG = [6, 8, 12, 16][LOD];
    let seed = 52147; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const OX = (LY.ly10 && LY.ly10.OX) || 0, OZ = (LY.ly10 && LY.ly10.OZ) || -2700;
    const XS = W.XS || [-135, -90, -45, 0, 45, 90, 135], ZS = W.ZS || [-135, -90, -45, 0, 40];
    const TG = new THREE.Group(), LG = new THREE.Group(), RG = new THREE.Group(); scene.add(TG, LG, RG); (LY.decorLoin = LY.decorLoin || []).push(TG, LG); LG.visible = false;

    /* ---------- Outils de modelage (normales lissées, comme loisirs.js) ---------- */
    function M(x, y, z, rx, ry, rz, sx, sy, sz) {
      const s = sx == null ? 1 : sx;
      return new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)),
        new V3(s, sy == null ? s : sy, sz == null ? s : sz));
    }
    function put(B, g, col, m) {
      const ng = g.index ? g.toNonIndexed() : g.clone();
      if (m) ng.applyMatrix4(m);
      if (!ng.attributes.normal) ng.computeVertexNormals();
      const c = col instanceof THREE.Color ? col : new THREE.Color(col);
      const Pa = ng.attributes.position.array, N = ng.attributes.normal.array;
      for (let i = 0; i < Pa.length; i += 3) {
        B.p.push(Pa[i], Pa[i + 1], Pa[i + 2]); B.n.push(N[i], N[i + 1], N[i + 2]);
        B.c.push(c.r, c.g, c.b); B.uv.push(0.01, 0.01);
      }
    }
    function rod(B, a, b, r, col, seg) {
      const A = new V3(...a), D = new V3(...b).sub(A), h = D.length();
      const g = new THREE.CylinderGeometry(r, r, h, seg || 6, 1);
      const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize());
      put(B, g, col, new THREE.Matrix4().compose(A.add(D.multiplyScalar(0.5)), q, new V3(1, 1, 1)));
    }
    const ell = (B, x, y, z, sx, sy, sz, col, ry) => put(B, new THREE.SphereGeometry(1, SEG + 2, SEG), col, M(x, y, z, 0, ry || 0, 0, sx, sy, sz));
    const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n || SEG + 2);
    const MAT = new THREE.MeshPhongMaterial({ shininess: 18, specular: 0x221510, vertexColors: true });
    const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
    const mk = (B, grp, glow) => { const m = B.mesh(glow ? GLOW : MAT); if (!glow) { m.castShadow = LOD > 1; m.receiveShadow = true; } (grp || TG).add(m); return m; };
    const signTex = (txt, w, h, px) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      g.fillStyle = '#2a1a10'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffc86b'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#ffc86b'; g.font = '700 ' + px + 'px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3);
      return new THREE.CanvasTexture(c);
    };
    const sign = (grp, txt, sw, sh, x, y, z, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: signTex(txt, 512, Math.round(512 * sh / sw), Math.min(60, 300 * sh / sw)), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.rotation.y = ry || 0; grp.add(m); return m;
    };
    // guichet sculpté : comptoir arrondi + auvent rayé bombé + enseigne
    function booth(grp, x, z, ry, col, txt) {
      const B = new LY.Builder(), G = new LY.Builder(), m = M(x, 0, z, 0, ry, 0);
      const sub = (g, c) => put(B, g, c, m);
      sub(lathe([[0, 0], [1.25, 0], [1.3, 0.1], [1.2, 1.0], [1.35, 1.05], [1.35, 1.12], [0, 1.12]], SEG + 2).scale(1, 1, 0.45), C(0x6a3a26));
      for (const sx of [-1.35, 1.35]) sub(new THREE.CylinderGeometry(0.07, 0.09, 2.7, 6).translate(sx, 1.35, -0.6), C(0x3a2418));
      sub(new THREE.CylinderGeometry(0.9, 0.9, 3.1, 12, 1, true, -PI / 2, PI).rotateZ(PI / 2).scale(1, 0.45, 1.2).translate(0, 2.7, -0.15), C(col));
      for (let i = -1; i <= 1; i += 2) sub(new THREE.CylinderGeometry(0.905, 0.905, 0.4, 12, 1, true, -PI / 2, PI).rotateZ(PI / 2).scale(1, 0.452, 1.205).translate(i * 0.75, 2.7, -0.15), C(0xf2dcb0));
      put(G, new THREE.TorusGeometry(0.12, 0.04, 6, 10).translate(0, 3.25, 0.5), C(0xffc86b), m);
      mk(B, grp); mk(G, grp, true);
      const s = sign(grp, txt, 2.6, 0.5, 0, 3.55, 0.45, 0); s.position.applyMatrix4(m); s.rotation.y = ry;
    }
    const flags = () => { const mi = getMis(); if (!mi) return {}; return (mi.flags.motos = mi.flags.motos || {}); };
    const owned = () => (flags().owned = flags().owned || {});
    const pay = (d) => { const mi = getMis(); return mi ? mi.pay(d) : d >= 0; };
    const save = () => { const mi = getMis(); if (mi && mi.save) mi.save(); };
    const fmt = (t) => Math.floor(t / 60) + ':' + ('0' + (t % 60).toFixed(1)).slice(-4);
    const night = () => { const h = ctx.getHour ? ctx.getHour() : 20; return h >= 20 || h < 5; };

    /* ---------- HUD ---------- */
    const st = document.createElement('style');
    st.textContent = '#moto{position:absolute;left:50%;top:calc(var(--st,0px) + 92px);transform:translateX(-50%);padding:5px 16px;border-radius:14px;background:rgba(40,20,12,.72);border:1px solid rgba(255,190,110,.45);color:#ffd27a;font:600 18px Jost,sans-serif;display:none;pointer-events:none;white-space:nowrap;text-align:center;z-index:6}' +
      '#moto.on{display:block}#moto small{display:block;font-size:13px;color:#f0c89a;font-weight:500}' +
      '#moto big{display:block;font-size:46px;line-height:1.1;color:#ffb347}';
    document.head.appendChild(st);
    const hud = document.createElement('div'); hud.id = 'moto'; document.body.appendChild(hud);
    let hudTxt = '';
    const setHud = (h) => { if (h !== hudTxt) { hudTxt = h; hud.innerHTML = h; hud.classList.toggle('on', !!h); } };

    /* ---------- Pistes ---------- */
    const ovalPts = (cx, cz, rx, rz, n) => { const a = []; for (let i = 0; i < n; i++) { const t = PI / 2 - i / n * 2 * PI; a.push([cx + Math.cos(t) * rx, cz + Math.sin(t) * rz]); } return a; };
    const TRACKS = {
      circuit: { name: 'Circuit de la Corniche', laps: 3, w: 9, r: 8.5, bike: 'm_sport', rivals: [0xd8a24a, 0xb8502e, 0xf2c48a], spd: 24, prize: 160, pts: ovalPts(-398, -132, 58, 13, 16) },
      cross: { name: 'Motocross des Dunes', laps: 2, w: 8, r: 8, bike: 'm_cross', rivals: [0xe8742a, 0xc8462a, 0xd8a24a], spd: 17, prize: 180, pts: ovalPts(-268, -132, 56, 13, 16) },
      rue: { name: 'Course de rue nocturne', laps: 2, w: 10, r: 9.5, bike: 'm_roadster', rivals: [0xc8462a, 0xf2b880, 0xd23a1e], spd: 20, prize: 220, night: true,
        pts: [[XS[1], ZS[1]], [XS[2], ZS[1]], [XS[3], ZS[1]], [XS[4], ZS[1]], [XS[4], ZS[2]], [XS[4], ZS[3]], [XS[3], ZS[3]], [XS[2], ZS[3]], [XS[1], ZS[3]], [XS[1], ZS[2]]] },
      hover: { name: 'Grand prix à coussin d’air', laps: 2, w: 12, r: 11, bike: 'm_hover', rivals: [0xe86a2a, 0xffb347, 0xc94f2c], spd: 30, prize: 260, ly10: true,
        pts: [[OX - 120, OZ + 120], [OX, OZ + 120], [OX + 120, OZ + 120], [OX + 120, OZ], [OX + 120, OZ - 120], [OX, OZ - 120], [OX - 120, OZ - 120], [OX - 120, OZ]] },
    };
    for (const k in TRACKS) { // longueurs cumulées pour les rivaux (avancée paramétrique, toujours dans le sens de la marche)
      const T = TRACKS[k], p = T.pts; T.cum = [0]; T.cps = [];
      for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; T.cum.push(T.cum[i] + Math.hypot(q[0] - p[i][0], q[1] - p[i][1])); }
      T.len = T.cum[p.length];
      for (let i = 0; i < p.length; i += (p.length > 10 ? 2 : 1)) T.cps.push(i);
    }
    function along(T, s) { // position + cap à l'abscisse s
      s = ((s % T.len) + T.len) % T.len; let i = 0; while (T.cum[i + 1] < s) i++;
      const a = T.pts[i], b = T.pts[(i + 1) % T.pts.length], f = (s - T.cum[i]) / (T.cum[i + 1] - T.cum[i]);
      return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    // ruban de piste (asphalte ou terre) + vibreurs alternés
    function ribbon(T, grp, col, kerb, y) {
      const B = new LY.Builder(), n = T.pts.length * 4, hw = T.w / 2;
      for (let i = 0; i < n; i++) {
        const a = along(T, i / n * T.len), b = along(T, (i + 1) / n * T.len);
        const q = (p, s) => [p.x + Math.cos(p.yaw) * s, p.z - Math.sin(p.yaw) * s];
        const A0 = q(a, -hw), A1 = q(a, hw), B0 = q(b, -hw), B1 = q(b, hw);
        const tri = (P1, P2, P3, c) => { for (const p of [P1, P2, P3]) { B.p.push(p[0], y, p[1]); B.n.push(0, 1, 0); B.c.push(c.r, c.g, c.b); B.uv.push(0.01, 0.01); } };
        const c = C(col).offsetHSL(0, 0, ((i * 7) % 3) * 0.012);
        tri(A0, B0, A1, c); tri(A1, B0, B1, c);
        if (kerb) for (const sd of [-1, 1]) {
          const kc = C(i % 2 ? 0xc8462a : 0xf2dcb0), o = sd * hw, o2 = sd * (hw + 0.9);
          const K0 = q(a, o), K1 = q(a, o2), K2 = q(b, o), K3 = q(b, o2);
          if (sd > 0) { tri(K0, K2, K1, kc); tri(K1, K2, K3, kc); } else { tri(K0, K1, K2, kc); tri(K1, K3, K2, kc); }
        }
      }
      const m = mk(B, grp); m.castShadow = false; return m;
    }
    // portique de départ sculpté : piliers galbés, arche, damier
    function gantry(grp, T, glowCol) {
      const p = along(T, 0), B = new LY.Builder(), G = new LY.Builder(), m = M(p.x, 0, p.z, 0, p.yaw + PI / 2, 0), hw = T.w / 2 + 1.2;
      for (const sx of [-hw, hw]) {
        put(B, lathe([[0.42, 0], [0.36, 0.3], [0.28, 3.6], [0.34, 4.6], [0, 4.7]], SEG), C(0x5a3020), M(sx, 0, 0).premultiply(m));
      }
      put(B, new THREE.CylinderGeometry(0.32, 0.32, hw * 2, SEG).rotateZ(PI / 2).translate(0, 4.6, 0), C(0x3a2418), m);
      for (let i = 0; i < 12; i++) put(B, new THREE.BoxGeometry(hw * 2 / 12, 0.5, 0.08), C(i % 2 ? 0x2a1a10 : 0xf2dcb0), M(-hw + (i + 0.5) * hw * 2 / 12, 5.15, 0).premultiply(m));
      for (let i = 0; i < 5; i++) put(G, new THREE.SphereGeometry(0.18, 8, 6), C(glowCol), M(-1.6 + i * 0.8, 4.2, 0.3).premultiply(m));
      mk(B, grp); mk(G, grp, true);
      // ligne de départ en damier au sol
      const D = new LY.Builder();
      for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) put(D, new THREE.PlaneGeometry(T.w / 10, 0.6).rotateX(-PI / 2), C((i + j) % 2 ? 0x2a1a10 : 0xf2dcb0), M(-T.w / 2 + (i + 0.5) * T.w / 10, 0.035, (j - 0.5) * 0.6).premultiply(m));
      const dm = mk(D, grp); dm.castShadow = false;
    }
    // tribune : gradins en escalier + toit galbé
    function stand(grp, x, z, ry, len) {
      const B = new LY.Builder(), m = M(x, 0, z, 0, ry, 0);
      for (let i = 0; i < 4; i++) put(B, new THREE.BoxGeometry(len, 0.5, 1.1), C(i % 2 ? 0x8a5236 : 0x7a462e), M(0, 0.25 + i * 0.5, -i * 1.0).premultiply(m));
      for (let i = 0; i < 4; i++) put(B, new THREE.BoxGeometry(len, 0.5 * (i + 1), 1.0), C(0x5a3424), M(0, 0.25 * (i + 1), -i * 1.0 - 0.05).premultiply(m));
      for (const sx of [-len / 2 + 0.3, 0, len / 2 - 0.3]) put(B, new THREE.CylinderGeometry(0.1, 0.12, 4.2, 6), C(0x3a2418), M(sx, 2.1, -3.9).premultiply(m));
      put(B, new THREE.CylinderGeometry(2.6, 2.6, len + 0.6, 14, 1, true, 0, PI / 2).rotateZ(PI / 2).scale(1, 0.4, 1).translate(0, 3.9, -1.6), C(0xd9773a), m);
      // spectateurs assis (têtes et bustes), regardant la piste
      for (let i = 0; i < 4; i++) for (let k = 0; k < Math.floor(len / 1.4); k++) {
        if (rnd() < 0.35) continue;
        const sx = -len / 2 + 0.7 + k * 1.4 + (rnd() - 0.5) * 0.3, y = 0.5 + i * 0.5, zz = -i * 1.0 - 0.1;
        put(B, new THREE.SphereGeometry(1, 7, 5), C([0xc8462a, 0xf2b880, 0xd8a24a, 0x8a3a20, 0xf2dcb0][(k + i) % 5]), M(sx, y + 0.35, zz, 0, 0, 0, 0.22, 0.32, 0.16).premultiply(m));
        put(B, new THREE.SphereGeometry(0.12, 7, 5), C([0xb07a50, 0x6a4028, 0xd9a878][(k * 3 + i) % 3]), M(sx, y + 0.8, zz).premultiply(m));
      }
      mk(B, grp);
    }
    // botte de paille / pneus empilés
    function bales(B, x, z, ry) { put(B, new THREE.CylinderGeometry(0.55, 0.55, 1.1, SEG).rotateZ(PI / 2), C(0xd8b060), M(x, 0.55, z, 0, ry, 0)); put(B, new THREE.CylinderGeometry(0.5, 0.5, 1.12, SEG).rotateZ(PI / 2), C(0xc89a48), M(x, 0.55, z, 0, ry, 0, 1, 0.4, 1.1)); }
    function tyres(B, x, z) { for (let i = 0; i < 3; i++) put(B, new THREE.TorusGeometry(0.42, 0.18, 6, SEG + 2).rotateX(PI / 2), C(i % 2 ? 0xc8462a : 0x2a1c16), M(x, 0.18 + i * 0.34, z)); }
    // tremplin de terre damée : profil courbe extrudé, planches de bord
    const RAMPS = [];
    function ramp(grp, T, s) {
      const p = along(T, s), B = new LY.Builder(), len = 6, w = 4.2, h = 1.5;
      const sh = new THREE.Shape(); sh.moveTo(0, 0);
      for (let i = 1; i <= 8; i++) { const u = i / 8; sh.lineTo(u * len, h * (u * u * 0.6 + u * 0.4)); }
      sh.lineTo(len + 1.6, 0); sh.lineTo(0, 0);
      const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -w / 2).rotateY(-PI / 2);
      const m = M(p.x - Math.sin(p.yaw) * len / 2, 0.02, p.z - Math.cos(p.yaw) * len / 2, 0, p.yaw, 0);
      put(B, g, C(0x9a6234), m);
      for (const sx of [-w / 2 - 0.05, w / 2 + 0.05]) put(B, new THREE.BoxGeometry(0.1, 0.25, len), C(0xf2dcb0), M(sx, h * 0.5, len / 2, -Math.atan(h / len), 0, 0).premultiply(m));
      mk(B, grp);
      RAMPS.push({ x: p.x, z: p.z, yaw: p.yaw, len, w, s });
    }
    // arche de point de passage : demi-tore lumineux sur pylônes
    const archGeo = new THREE.TorusGeometry(1, 0.06, 6, 20, PI);
    function arches(T, grp) {
      T.arch = [];
      for (const i of T.cps) {
        const p = along(T, T.cum[i]), B = new LY.Builder(), hw = T.w / 2 + 0.6;
        put(B, archGeo, C(0xffb347), M(p.x, T.ly10 ? 1 : 0, p.z, 0, p.yaw + PI / 2, 0, hw, hw * 0.55, hw));
        const am = mk(B, grp, true); am.visible = false; T.arch.push(am);
      }
    }

    /* ---------- Construction : circuit + motocross (Terre) ---------- */
    {
      const T = TRACKS.circuit; ribbon(T, TG, 0x4a3a32, true, 0.03); gantry(TG, T, 0xffb347); arches(T, RG);
      stand(TG, -398, -153.5 + 4.5, 0, 26); booth(TG, -398, -134, 0, 0xc8462a, 'CIRCUIT');
      const B = new LY.Builder(); for (let i = 0; i < 14; i++) { const p = along(T, i / 14 * T.len); tyres(B, p.x + Math.cos(p.yaw) * (T.w / 2 + 2.2), p.z - Math.sin(p.yaw) * (T.w / 2 + 2.2)); } mk(B, TG);
    }
    {
      const T = TRACKS.cross; ribbon(T, TG, 0x8a5a34, false, 0.03); gantry(TG, T, 0xe8742a); arches(T, RG);
      for (const f of [0.12, 0.38, 0.62, 0.88]) ramp(TG, T, f * T.len);
      booth(TG, -268, -134, 0, 0xe8742a, 'MOTOCROSS');
      const B = new LY.Builder(); for (let i = 0; i < 18; i++) { const p = along(T, (i + 0.5) / 18 * T.len); const o = (i % 2 ? 1 : -1) * (T.w / 2 + 1.4); bales(B, p.x + Math.cos(p.yaw) * o, p.z - Math.sin(p.yaw) * o, p.yaw); } mk(B, TG);
      // fanions colorés sur mâts
      const F = new LY.Builder(), FG = new LY.Builder();
      for (let i = 0; i < 8; i++) { const p = along(TRACKS.cross, i / 8 * TRACKS.cross.len), x = p.x + Math.cos(p.yaw) * 7, z = p.z - Math.sin(p.yaw) * 7; rod(F, [x, 0, z], [x, 3.4, z], 0.05, C(0x3a2418)); put(FG, new THREE.ConeGeometry(0.4, 1.1, 3).rotateZ(-PI / 2), C([0xffb347, 0xe8742a, 0xf2dcb0][i % 3]), M(x + 0.5, 3.1, z, 0, 0, 0, 1, 1, 0.12)); }
      mk(F, TG); mk(FG, TG, true);
    }
    for (const T of [TRACKS.rue]) arches(T, RG);
    { const T = TRACKS.hover; arches(T, RG); }
    // balise de la prochaine porte
    const beacon = (() => { const B = new LY.Builder(); put(B, new THREE.ConeGeometry(0.7, 1.6, 8).rotateX(PI), C(0xffd27a), M(0, 0, 0)); put(B, new THREE.TorusGeometry(0.9, 0.08, 6, 16).rotateX(PI / 2), C(0xffb347), M(0, 1.2, 0)); const m = mk(B, scene, true); m.visible = false; return m; })();

    /* ---------- Concession « Moto Solène » ---------- */
    const DEAL = { x: -184, z: -130 }, MODELS = ['m_roadster', 'm_sport', 'm_trail', 'm_scooter', 'm_cross'];
    {
      const B = new LY.Builder(), G = new LY.Builder();
      // plancher de vitrine en lattes chaudes + auvent bombé sur colonnes
      for (let i = 0; i < 8; i++) put(B, new THREE.BoxGeometry(34, 0.12, 1), C(i % 2 ? 0x8a5236 : 0x9a6240), M(DEAL.x, 0.06, DEAL.z - 3.5 + i));
      for (const sx of [-16.5, -5.5, 5.5, 16.5]) put(B, lathe([[0.32, 0], [0.26, 0.4], [0.2, 3.6], [0.3, 4.0], [0, 4.05]], SEG), C(0x5a3020), M(DEAL.x + sx, 0, DEAL.z - 3.4));
      put(B, new THREE.CylinderGeometry(3.4, 3.4, 34, 16, 1, true, -PI / 2, PI).rotateZ(PI / 2).scale(1, 0.32, 1.1).translate(DEAL.x, 4.0, DEAL.z - 0.4), C(0xd9773a));
      for (let i = -3; i <= 3; i++) put(B, new THREE.CylinderGeometry(3.42, 3.42, 1.4, 16, 1, true, -PI / 2, PI).rotateZ(PI / 2).scale(1, 0.322, 1.105).translate(DEAL.x + i * 4.6, 4.0, DEAL.z - 0.4), C(0xf2dcb0));
      for (let i = 0; i < 9; i++) put(G, new THREE.SphereGeometry(0.16, 8, 6), C(0xffc86b), M(DEAL.x - 16 + i * 4, 3.85, DEAL.z + 3.1));
      mk(B); mk(G, TG, true);
      sign(TG, 'MOTO SOLÈNE', 7, 1.1, DEAL.x, 5.6, DEAL.z + 2.2, 0);
      booth(TG, DEAL.x + 21, DEAL.z + 6, 0, 0xc8462a, 'COURSES · CHAMPIONNAT');
    }
    const steal = (v) => { LY.wanted.report(v.spec.stars || 1, v.pos.x, v.pos.z); toast('Tu pars avec ' + v.spec.name + ' sans payer ! Le vendeur appelle la police.', 2.6); };
    const DEALER = {};
    function buy(v) {
      const s = v.spec;
      if (owned()[v.id]) return;
      if (!pay(-s.price)) { toast('Pas assez de crédits (' + s.price + ' ₡).'); sfx('fail'); return; }
      owned()[v.id] = true; save(); sfx('win'); toast(s.name + ' est à toi ! Monte dessus quand tu veux.', 3);
    }
    MODELS.forEach((id, i) => {
      const x = DEAL.x - 12 + i * 6, z = DEAL.z;
      const v = VS.add(id, x, 0.16, z, 0); DEALER[id] = v;
      // socle pivotant de présentation + plaque de prix
      const B = new LY.Builder(); put(B, lathe([[0, 0], [1.9, 0], [2.0, 0.08], [1.9, 0.14], [0, 0.14]], SEG + 6), C(0x6a3a26), M(x, 0, z)); mk(B);
      const pl = new LY.Builder(); put(pl, lathe([[0.16, 0], [0.1, 0.1], [0.07, 0.9], [0.12, 0.95], [0, 0.95]], SEG), C(0x3a2418), M(x, 0, z + 2.8)); mk(pl);
      sign(TG, v.spec.price + ' ₡', 0.9, 0.38, x, 1.15, z + 2.8, 0);
      W.interactions.push({
        get x() { return v.pos.x; }, get z() { return v.pos.z; }, get y() { return v.pos.y; }, r: 1.8,
        get label() { return (owned()[id] ? 'Monter — ' : 'Partir sans payer — ') + v.spec.name; },
        act: () => { if (!owned()[id]) steal(v); enter(v); }
      });
      W.interactions.push({
        x, z: z + 3.2, y: 0, r: 1.3, when: () => !owned()[id],
        get label() { return 'Acheter — ' + v.spec.name + ' · ' + v.spec.price + ' ₡'; }, act: () => buy(v)
      });
    });
    // moto à coussin d'air sur LY10 (à côté des véhicules volants)
    const HOV = { x: OX + 60, z: OZ - 22 };
    const hoverBike = VS.add('m_hover', HOV.x, 0.16, HOV.z, PI);
    if (ly10 && ly10.cars) ly10.cars.push(hoverBike);
    booth(LG, HOV.x + 6, HOV.z - 6, 0, 0xe86a2a, 'SIROCCO · COURSES');
    {
      const B = new LY.Builder(), G = new LY.Builder();
      put(B, lathe([[0, 0], [2.2, 0], [2.3, 0.1], [2.1, 0.18], [0, 0.18]], SEG + 6), C(0x5a2a1c), M(HOV.x, 0, HOV.z));
      put(G, new THREE.TorusGeometry(2.05, 0.06, 6, 28).rotateX(PI / 2), C(0xffb347), M(HOV.x, 0.2, HOV.z));
      mk(B, LG); mk(G, LG, true);
    }
    W.interactions.push({
      get x() { return hoverBike.pos.x; }, get z() { return hoverBike.pos.z; }, get y() { return hoverBike.pos.y; }, r: 2.2, when: () => !!P.ly10,
      get label() { return owned().m_hover ? 'Monter — ' + hoverBike.spec.name : 'Louer — ' + hoverBike.spec.name + ' · 40 ₡'; },
      act: () => { if (!owned().m_hover && !pay(-40)) { toast('Pas assez de crédits (40 ₡).'); sfx('fail'); return; } enter(hoverBike); }
    });
    W.interactions.push({
      x: HOV.x + 6, z: HOV.z - 4.4, y: 0, r: 1.6, when: () => !!P.ly10 && !owned().m_hover,
      get label() { return 'Acheter — ' + hoverBike.spec.name + ' · ' + hoverBike.spec.price + ' ₡'; }, act: () => buy(hoverBike)
    });

    /* ---------- Pilote rival sculpté (casque, combinaison, bras vers le guidon) ---------- */
    function rider(col) {
      const B = new LY.Builder(), skin = C(0x2a1c16);
      ell(B, 0, 0.62, 0.05, 0.2, 0.3, 0.17, C(col));                 // buste penché vers l'avant (+z)
      ell(B, 0, 0.35, -0.02, 0.19, 0.14, 0.2, C(0x2a1c16));           // bassin
      ell(B, 0, 0.98, 0.2, 0.15, 0.15, 0.17, C(col).offsetHSL(0, 0, 0.12)); // casque
      put(B, new THREE.SphereGeometry(0.152, 10, 6, -0.9, 1.8, 1.0, 0.8), C(0x1a120e), M(0, 0.98, 0.22));      // visière vers l'avant
      for (const sx of [-1, 1]) {
        rod(B, [sx * 0.18, 0.78, 0.1], [sx * 0.24, 0.6, 0.42], 0.05, C(col));
        rod(B, [sx * 0.24, 0.6, 0.42], [sx * 0.3, 0.55, 0.62], 0.045, skin);
        rod(B, [sx * 0.14, 0.32, 0.02], [sx * 0.22, 0.38, 0.4], 0.07, C(0x2a1c16));
        rod(B, [sx * 0.22, 0.38, 0.4], [sx * 0.2, 0.0, 0.3], 0.06, C(0x2a1c16));
      }
      const g = new THREE.Group(); g.add(B.mesh(MAT)); return g;
    }

    /* ---------- Courses ---------- */
    let S = null, lastResult = null, wheelBest = 0; const pending = [];
    function spawnBike(id, x, z, yaw, col) {
      const spec = LY.VEHICLES[id], keep = spec.color; if (col != null) spec.color = col;
      const v = new LY.Vehicle(id, x, 0.16, z, yaw, scene); spec.color = keep; VS.list.push(v);
      if (ly10 && ly10.active && ly10.cars) ly10.cars.push(v);
      return v;
    }
    function dropBike(v) {
      scene.remove(v.m.root); if (v.blob) scene.remove(v.blob);
      const k = VS.list.indexOf(v); if (k >= 0) VS.list.splice(k, 1);
      if (ly10 && ly10.cars) { const j = ly10.cars.indexOf(v); if (j >= 0) ly10.cars.splice(j, 1); }
    }
    function champ() { const f = flags(); return (f.champ = f.champ || { round: 0, pts: 0, hist: [] }); }
    const ROUNDS = ['circuit', 'cross', 'rue'], RNAME = { circuit: 'Circuit', cross: 'Motocross', rue: 'Rue de nuit', hover: 'Coussin d’air' };
    const POINTS = [10, 6, 4, 2];
    function start(kind, isChamp) {
      const T = TRACKS[kind];
      if (!T || S) return false;
      if (getDrive && getDrive()) { toast('Descends d’abord de ton véhicule.'); return false; }
      if (T.night && !night()) { toast('Les courses de rue n’ont lieu que la nuit (20 h – 5 h). Reviens plus tard !', 3); sfx('fail'); return false; }
      if (!!T.ly10 !== !!P.ly10) return false;
      const p0 = along(T, 0), back = { x: P.pos.x, z: P.pos.z };
      const v = spawnBike(T.bike, p0.x, p0.z, p0.yaw);
      const rivals = T.rivals.map((col, i) => {
        const s0 = -4 - i * 3.2, lane = (i % 2 ? 1 : -1) * T.w * 0.25, p = along(T, s0);
        const rv = spawnBike(T.bike, p.x, p.z, p.yaw, col); rv.ai = true;
        const rd = rider(col), ft = LY.bikeFit(rv.spec) || { seat: [0.92, -0.42] };
        // bassin du pilote (y 0.35, z -0.02 dans son repère) posé sur la selle ; seat est à (0, -0.12, -0.34) du repère incliné
        rd.position.set(0, ft.seat[0] + 0.12 + 0.06 - 0.35, ft.seat[1] + 0.34 + 0.04); rv.m.seat.add(rd);
        return { v: rv, s: s0, lane, spd: T.spd * [1.04, 0.97, 0.9][i], sp: 0, yaw: p.yaw, done: false };
      });
      S = { kind, T, v, rivals, cp: 0, lap: 0, t: 0, count: 3.2, back, champ: !!isChamp, jumps: 0, air: 0, gone: 0, prog: 0 };
      T.arch.forEach((a) => (a.visible = true)); beacon.visible = true;
      enter(v); sfx('ui');
      toast(T.name + (isChamp ? ' — championnat, manche ' + (champ().round + 1) + '/3' : '') + ' : ' + T.laps + ' tours.', 2.5);
      return true;
    }
    function rank() {
      const me = S.lap * S.T.len + S.prog;
      return 1 + S.rivals.filter((r) => r.s > me).length;
    }
    function finish(ok) {
      const s = S, T = s.T; let msg;
      const pos = ok ? 1 + s.rivals.filter((r) => r.s >= T.laps * T.len).length : 0;
      if (ok) {
        const gain = Math.round(T.prize * [1, 0.6, 0.35, 0.2][pos - 1] + s.jumps * 15);
        pay(gain); sfx(pos === 1 ? 'win' : 'ui');
        const f = flags(), k = 'best_' + s.kind; if (f[k] == null || s.t < f[k]) f[k] = +s.t.toFixed(1);
        f.wins = (f.wins || 0) + (pos === 1 ? 1 : 0);
        msg = T.name + ' : ' + pos + (pos === 1 ? 're' : 'e') + ' place en ' + fmt(s.t) + ' · +' + gain + ' ₡' + (s.jumps ? ' (' + s.jumps + ' sauts)' : '');
        if (s.champ) {
          const c = champ(), pts = POINTS[pos - 1] || 0; c.pts += pts; c.hist.push({ kind: s.kind, pos, pts }); c.round++;
          msg += ' · championnat +' + pts + ' pts (' + c.pts + ')';
          if (c.round >= 3) {
            const bonus = c.pts * 25; pay(bonus); f.titles = (f.titles || 0) + (c.pts >= 24 ? 1 : 0);
            msg = 'Championnat terminé : ' + c.pts + ' points' + (c.pts >= 24 ? ' — champion de Solène !' : '') + ' · +' + bonus + ' ₡';
            f.lastChamp = c.pts; f.champ = { round: 0, pts: 0, hist: [] };
          }
        }
        save();
      } else { msg = T.name + ' : course abandonnée.'; sfx('fail'); }
      lastResult = { kind: s.kind, ok, pos, t: +s.t.toFixed(1), jumps: s.jumps };
      end(msg);
    }
    function end(msg) {
      if (!S) return; const s = S; S = null;
      s.T.arch.forEach((a) => (a.visible = false)); beacon.visible = false;
      for (const r of s.rivals) dropBike(r.v);
      const d = getDrive && getDrive();
      if (d === s.v && ctx.exitVehicle) { s.v.vel.set(0, 0, 0); ctx.exitVehicle(); }
      if (getDrive && getDrive() === s.v) pending.push(s.v); else dropBike(s.v); // pas la place : on rend la moto plus tard
      setHud('');
      if (msg) toast(msg, 4);
    }
    function stepRace(dt) {
      const s = S, T = s.T, v = s.v, d = getDrive && getDrive();
      if (d !== s.v) { finish(false); return; }
      if (s.count > 0) { // compte à rebours : la moto reste sur la grille, nez vers la piste
        s.count -= dt; const p0 = along(T, 0); v.teleport(p0.x, v.pos.y, p0.z, p0.yaw);
        setHud('<small>' + T.name + '</small><big>' + Math.max(1, Math.ceil(s.count)) + '</big>');
        if (s.count <= 0) { sfx('ui'); toast('Partez !', 1); }
        stepRivals(0); return;
      }
      s.t += dt;
      // points de passage
      const ci = T.cps[s.cp % T.cps.length], c = T.pts[ci];
      if (Math.hypot(v.pos.x - c[0], v.pos.z - c[1]) < T.r) {
        sfx('coin'); s.cp++;
        if (s.cp % T.cps.length === 0) s.lap++;
        if (s.lap >= T.laps && s.cp % T.cps.length === 0) { s.prog = 0; finish(true); return; }
      }
      const done = s.cp % T.cps.length, prevI = T.cps[(done + T.cps.length - 1) % T.cps.length];
      s.prog = done === 0 ? 0 : T.cum[T.cps[done - 1]] + 0 * prevI;
      const n = T.cps[s.cp % T.cps.length], np = T.pts[n];
      beacon.position.set(np[0], (T.ly10 ? 1 : 0) + T.w / 2 * 0.55 + 2 + Math.sin(s.t * 3) * 0.2, np[1]); beacon.rotation.y = s.t * 2;
      // tremplins du motocross
      if (s.kind === 'cross') {
        for (const r of RAMPS) {
          const dx = v.pos.x - r.x, dz = v.pos.z - r.z, u = dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw), w = dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw);
          if (Math.abs(w) < r.w / 2 + 0.3 && u > -r.len / 2 && u < r.len / 2 + 0.5 && v.ground && v.speed > 5 && Math.cos(wrap(v.yaw - r.yaw)) > 0.6) {
            v.pos.y = Math.max(v.pos.y, 0.6); v.vel.y = Math.max(v.vel.y, 6 + v.speed * 0.22); v.ground = false; s.jumps++; sfx('whoosh');
          }
        }
      }
      if (s.t > 300) { finish(false); return; }
      stepRivals(dt);
      const pos = rank();
      setHud('<small>' + T.name + (s.champ ? ' · championnat' : '') + '</small>Tour ' + Math.min(T.laps, s.lap + 1) + '/' + T.laps + ' · porte ' + (done + 1) + '/' + T.cps.length + ' · ' + fmt(s.t) + ' · ' + pos + (pos === 1 ? 're' : 'e'));
    }
    function stepRivals(dt) {
      const s = S, T = s.T;
      for (const r of s.rivals) {
        const v = r.v;
        if (s.count <= 0) { r.sp = Math.min(r.spd, r.sp + r.spd * 0.35 * dt); r.s += r.sp * dt; }
        // la tangente un peu en avant donne le cap : le pilote regarde toujours dans le sens de la marche
        const p = along(T, r.s), q = along(T, r.s + 3), yaw = Math.atan2(q.x - p.x, q.z - p.z);
        const yr = dt > 0 ? wrap(yaw - r.yaw) / dt : 0; r.yaw = yaw;
        let y = T.ly10 ? 0 : 0.01;
        if (s.kind === 'cross') for (const rp of RAMPS) { const u = ((r.s - rp.s + T.len / 2) % T.len + T.len) % T.len - T.len / 2; if (u > -rp.len / 2 && u < rp.len / 2 + 12) { const t = (u + rp.len / 2) / (rp.len + 12); y = Math.max(y, Math.sin(t * PI) * 2.4); } }
        const fx = Math.sin(yaw), fz = Math.cos(yaw);
        v.pos.set(p.x + Math.cos(yaw) * r.lane, y, p.z - Math.sin(yaw) * r.lane); v.yaw = yaw; v.yawRate = yr;
        v.vel.set(fx * r.sp, 0, fz * r.sp); v.ground = y < 0.05; v.updateCol(); v.sync(Math.max(dt, 1e-3), null, null);
      }
    }

    /* ---------- Interactions des courses ---------- */
    const champLabel = () => { const c = champ(), k = ROUNDS[c.round]; return 'Championnat — manche ' + (c.round + 1) + '/3 : ' + RNAME[k] + ' (' + c.pts + ' pts)'; };
    W.interactions.push({ x: -398, z: -132.4, y: 0, r: 2.2, when: () => !S && !P.ly10, label: 'Course sur circuit — 3 tours', act: () => start('circuit') });
    W.interactions.push({ x: -268, z: -132.4, y: 0, r: 2.2, when: () => !S && !P.ly10, label: 'Motocross — 2 tours avec tremplins', act: () => start('cross') });
    W.interactions.push({ x: DEAL.x + 19.4, z: DEAL.z + 7.6, y: 0, r: 1.5, when: () => !S && !P.ly10, get label() { return night() ? 'Course de rue nocturne — 2 tours' : 'Course de rue nocturne (dès 20 h)'; }, act: () => start('rue') });
    W.interactions.push({ x: DEAL.x + 22.6, z: DEAL.z + 7.6, y: 0, r: 1.5, when: () => !S && !P.ly10, get label() { return champLabel(); }, act: () => start(ROUNDS[champ().round], true) });
    W.interactions.push({ x: HOV.x + 6, z: HOV.z - 7.6, y: 0, r: 1.6, when: () => !S && !!P.ly10, label: 'Grand prix à coussin d’air — 2 tours', act: () => start('hover') });

    /* ---------- Mise à jour ---------- */
    let wheelShown = 0;
    function update(dt, T) {
      TG.visible = !P.ly10 && !P.ship; LG.visible = !!P.ly10; RG.visible = true; beacon.visible = !!S; // LY10 masque la ville à l'entrée : on rétablit nos groupes
      if (S) stepRace(dt);
      for (let i = pending.length - 1; i >= 0; i--) if (!getDrive || getDrive() !== pending[i]) { dropBike(pending[i]); pending.splice(i, 1); }
      // score de roue arrière (toute moto, hors course comprise)
      const d = getDrive && getDrive();
      if (d && d.spec && d.spec.kind === 'bike' && !d.spec.hover) {
        const wt = d.wheelT || 0;
        if (wt > 0) wheelShown = Math.max(wheelShown, wt);
        else if (wheelShown > 0) {
          if (wheelShown > 1.2) {
            const f = flags(), b = f.wheelie || 0, t = +wheelShown.toFixed(1);
            if (t > b) { f.wheelie = t; save(); }
            const gain = Math.floor(wheelShown * 4); if (gain > 0) pay(gain);
            toast('Roue arrière : ' + t.toFixed(1).replace('.', ',') + ' s' + (t > b ? ' — record !' : '') + ' · +' + gain + ' ₡', 2);
          }
          wheelBest = Math.max(wheelBest, wheelShown); wheelShown = 0;
        }
        if (!S && wt > 0.6) setHud('<small>Roue arrière</small>' + wt.toFixed(1).replace('.', ',') + ' s');
        else if (!S) setHud('');
      } else if (!S) { wheelShown = 0; setHud(''); }
      // les motos de la concession non achetées reviennent sur leur socle quand on s'en éloigne
      if (!d) MODELS.forEach((id, i) => { const v = DEALER[id]; if (!owned()[id] && v.driver == null && Math.hypot(v.pos.x - (DEAL.x - 12 + i * 6), v.pos.z - DEAL.z) > 3 && Math.hypot(P.pos.x - v.pos.x, P.pos.z - v.pos.z) > 60) v.teleport(DEAL.x - 12 + i * 6, 0.16, DEAL.z, 0); });
    }
    function marks() {
      const out = [];
      if (S) { const n = S.T.pts[S.T.cps[S.cp % S.T.cps.length]]; out.push({ x: n[0], z: n[1], col: '#ffb347', lbl: '◆', edge: true }); }
      if (P.ly10) out.push({ x: HOV.x, z: HOV.z, col: '#ffd27a', lbl: 'S' });
      else out.push({ x: DEAL.x, z: DEAL.z, col: '#ffd27a', lbl: 'S' }, { x: -398, z: -132, col: '#ffd27a', lbl: 'C' }, { x: -268, z: -132, col: '#ffd27a', lbl: 'X' });
      return out;
    }
    return {
      update, marks,
      get busy() { return !!S; },
      get session() { return S; },
      get last() { return lastResult; },
      get wheelBest() { return wheelBest; },
      start, end: () => end(''), flags, champ,
      bikes: DEALER, hover: hoverBike, ramps: RAMPS, tracks: TRACKS, spots: { deal: DEAL, hover: HOV },
    };
  };
})();
