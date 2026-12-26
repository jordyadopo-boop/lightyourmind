/* LY10 — Vie du monde (étape 12 terdecies)
   Habitants vivants sur Terre et LY10 (routines horaires, activités, réactions), peuples
   extraterrestres (Ksaar, Moûn, Veilleurs) avec village, colonie, cercle et quartiers en ville,
   faune de LY10 (troupeaux, volants, nocturnes, monture), bestiaire photo dans le Carnet.
   Tous les êtres regardent là où ils marchent : le cap ne change qu'en tournant sur place,
   le déplacement suit toujours le cap. Déterministe (LCG), palette chaude, LOD selon LY.gfx. */
(function () {
  'use strict';
  LY.makeVie = function (ctx) {
    const { scene, W, P, ly10, zones, life, eau, hero, getHour, getDrive, toast } = ctx;
    const V3 = THREE.Vector3, PI = Math.PI, TAU = PI * 2;
    const C = (h) => new THREE.Color(h);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const LOD = clamp((LY.gfx && LY.gfx.lod) | 0, 0, 3);
    const SEG = [6, 8, 12, 16][LOD];
    const Q = [0.5, 0.7, 1, 1.2][LOD];
    let seed = 52391; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const rr = (a, b) => a + rnd() * (b - a);
    const OX = ly10.OX || 0, OZ = ly10.OZ == null ? -2700 : ly10.OZ;
    const VG = new THREE.Group(); ly10.group.add(VG);
    const EG = new THREE.Group(); scene.add(EG); // objets terrestres (parapluies, bulles)
    LY.walkers = LY.walkers || [];

    /* ---------- Outils de modelage ---------- */
    function M(x, y, z, rx, ry, rz, sx, sy, sz) {
      const s = sx == null ? 1 : sx;
      return new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)),
        new V3(s, sy == null ? s : sy, sz == null ? s : sz));
    }
    function put(B, g, col, m) {
      const ng = g.index ? g.toNonIndexed() : g.clone();
      if (m) ng.applyMatrix4(m);
      if (!ng.attributes.normal) ng.computeVertexNormals();
      const c = col instanceof THREE.Color ? col : C(col);
      const Pa = ng.attributes.position.array, N = ng.attributes.normal.array;
      for (let i = 0; i < Pa.length; i += 3) { B.p.push(Pa[i], Pa[i + 1], Pa[i + 2]); B.n.push(N[i], N[i + 1], N[i + 2]); B.c.push(c.r, c.g, c.b); B.uv.push(0.01, 0.01); }
    }
    function rod(B, a, b, r, col, seg, r2) {
      const A = new V3(...a), D = new V3(...b).sub(A), h = D.length();
      const g = new THREE.CylinderGeometry(r2 == null ? r : r2, r, h, seg || 6, 1);
      const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize());
      put(B, g, col, new THREE.Matrix4().compose(A.add(D.multiplyScalar(0.5)), q, new V3(1, 1, 1)));
    }
    const ell = (B, x, y, z, sx, sy, sz, col, ry, rx) => put(B, new THREE.SphereGeometry(1, SEG + 2, SEG), col, M(x, y, z, rx || 0, ry || 0, 0, sx, sy, sz));
    const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n || SEG + 2);
    const MAT = new THREE.MeshPhongMaterial({ shininess: 18, specular: 0x221510, vertexColors: true });
    const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
    const CRYST = new THREE.MeshPhongMaterial({ color: 0xffb060, emissive: 0x4a2208, shininess: 80, specular: 0xffe0b0, transparent: true, opacity: 0.55, depthWrite: false });
    const geo = (fn) => { const B = new LY.Builder(); fn(B); return B.mesh(MAT).geometry; };
    const mkStatic = (fn, grp, glow) => { const B = new LY.Builder(); fn(B); const m = B.mesh(glow ? GLOW : MAT); m.receiveShadow = !glow; (grp || VG).add(m); return m; };

    /* ---------- Gabarits d'espèces : pièces articulées autour de pivots (face +z) ---------- */
    // part : { n: nom, p: [x,y,z] pivot, g: géométrie locale, m: matériau, parent }
    function template(parts) { return parts.map((p) => Object.assign({ m: MAT, p: [0, 0, 0] }, p)); }
    function instance(tpl) {
      const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
      const parts = { body };
      for (const t of tpl) {
        const piv = new THREE.Group(); piv.position.set(...t.p);
        (t.parent ? parts[t.parent] : body).add(piv);
        if (t.g) piv.add(new THREE.Mesh(t.g, t.m));
        parts[t.n] = piv;
      }
      return { root, parts };
    }

    // — Ksaar : grands nomades cuivrés (~2,5 m), quatre yeux luisants, crête, tabard et épaulières
    const KS = (() => {
      const skin = 0xb8643a, dark = 0x6a2e18, robe = [0x8a3a1e, 0x9a5a22, 0x7a2a1a], gold = 0xd8a040;
      const torso = robe.map((rc) => geo((B) => {
        put(B, lathe([[0.001, 1.02], [0.36, 1.05], [0.4, 1.35], [0.36, 1.7], [0.42, 1.92], [0.2, 2.08], [0.001, 2.1]]), rc);
        put(B, lathe([[0.001, 1.0], [0.42, 1.02], [0.46, 1.12], [0.001, 1.14]]), gold); // ceinture
        ell(B, 0.36, 1.98, 0, 0.2, 0.12, 0.22, gold); ell(B, -0.36, 1.98, 0, 0.2, 0.12, 0.22, gold); // épaulières
        rod(B, [0, 2.05, 0], [0, 2.22, 0.02], 0.1, skin, SEG);
        ell(B, 0, 2.36, 0.04, 0.2, 0.24, 0.22, skin); // tête
        ell(B, 0, 2.3, 0.2, 0.09, 0.08, 0.08, skin); // museau
        put(B, new THREE.ConeGeometry(0.06, 0.5, 5), dark, M(0, 2.62, -0.08, -0.7, 0, 0, 1, 1, 0.4)); // crête
        put(B, new THREE.ConeGeometry(0.05, 0.38, 5), dark, M(0, 2.5, -0.24, -1.1, 0, 0, 1, 1, 0.4));
        put(B, new THREE.ConeGeometry(0.04, 0.25, 4), dark, M(0.17, 2.45, -0.02, 0, 0, -0.9)); put(B, new THREE.ConeGeometry(0.04, 0.25, 4), dark, M(-0.17, 2.45, -0.02, 0, 0, 0.9));
        B.box(-0.18, 1.2, 0.36, 0.18, 1.85, 0.4, C(gold).multiplyScalar(0.8)); // plastron brodé
      }));
      const eyes = (() => { const B = new LY.Builder(); for (const sx of [-1, 1]) for (const [y, x] of [[2.4, 0.08], [2.32, 0.11]]) ell(B, sx * x, y, 0.22, 0.035, 0.025, 0.02, 0xffd27a); return B.mesh(GLOW).geometry; })();
      const leg = geo((B) => { rod(B, [0, 0, 0], [0, -0.6, 0.03], 0.1, dark, SEG, 0.12); rod(B, [0, -0.6, 0.03], [0, -1.15, -0.02], 0.08, skin, SEG); ell(B, 0, -1.18, 0.08, 0.09, 0.06, 0.18, dark); });
      const arm = geo((B) => { rod(B, [0, 0, 0], [0, -0.45, 0.02], 0.08, skin, SEG); rod(B, [0, -0.45, 0.02], [0, -0.85, 0.08], 0.065, skin, SEG); ell(B, 0, -0.9, 0.1, 0.07, 0.09, 0.06, skin); });
      const hammer = geo((B) => { rod(B, [0, -0.9, 0.1], [0, -0.9, 0.6], 0.03, 0x4a2a14, 6); B.box(-0.07, -0.98, 0.56, 0.07, -0.82, 0.72, C(0x5a4a40)); });
      return robe.map((r, i) => template([
        { n: 'torso', g: torso[i] }, { n: 'eyes', g: eyes, m: GLOW },
        { n: 'legL', p: [0.18, 1.2, 0], g: leg }, { n: 'legR', p: [-0.18, 1.2, 0], g: leg },
        { n: 'armL', p: [0.42, 1.95, 0], g: arm }, { n: 'armR', p: [-0.42, 1.95, 0], g: arm },
        { n: 'tool', parent: 'armR', g: hammer },
      ]));
    })();

    // — Moûn : petits galets vivants (~0,9 m), grands yeux crème, antenne luisante
    const MO = (() => {
      const cols = [0xa08a6a, 0xb89a72, 0x8a7258, 0xc4a07a];
      const bodies = cols.map((cc) => geo((B) => {
        ell(B, 0, 0.5, 0, 0.4, 0.36, 0.36, cc);
        ell(B, 0, 0.42, 0.12, 0.3, 0.24, 0.26, C(cc).lerp(C(0xf0d8b0), 0.45)); // ventre clair
        for (const s of [-1, 1]) {
          ell(B, s * 0.15, 0.62, 0.27, 0.12, 0.13, 0.08, 0xf4e6c8); ell(B, s * 0.15, 0.62, 0.34, 0.05, 0.06, 0.03, 0x2a1a10); // yeux
          ell(B, s * 0.39, 0.45, 0.04, 0.07, 0.13, 0.07, cc, 0, s * 0.3); // bras
        }
        rod(B, [0, 0.84, 0], [0, 1.08, 0.08], 0.018, C(cc).multiplyScalar(0.7), 5);
        for (let i = 0; i < 5; i++) ell(B, rr(-0.25, 0.25), 0.5 + rr(0.1, 0.3), -0.2 - rr(0, 0.1), 0.05, 0.03, 0.05, C(cc).multiplyScalar(0.8)); // taches
      }));
      const tip = (() => { const B = new LY.Builder(); ell(B, 0, 1.1, 0.09, 0.05, 0.05, 0.05, 0xffb347); return B.mesh(GLOW).geometry; })();
      const foot = geo((B) => ell(B, 0, -0.14, 0.05, 0.1, 0.07, 0.14, 0x5a4632));
      return cols.map((c, i) => template([{ n: 'b', g: bodies[i] }, { n: 'tip', g: tip, m: GLOW }, { n: 'legL', p: [0.14, 0.2, 0], g: foot }, { n: 'legR', p: [-0.14, 0.2, 0], g: foot }]));
    })();

    // — Veilleurs : coques de cristal ambré (~2,1 m), noyau pulsant, éclats en orbite
    const VE = (() => {
      const shell = lathe([[0.001, 0.1], [0.28, 0.3], [0.5, 0.9], [0.46, 1.5], [0.3, 1.95], [0.001, 2.15]], 7);
      const core = (() => { const B = new LY.Builder(); put(B, new THREE.IcosahedronGeometry(0.28, 0), 0xffc060); return B.mesh(GLOW).geometry; })();
      const eyes = (() => { const B = new LY.Builder(); B.box(-0.22, 1.62, 0.36, -0.06, 1.66, 0.4, C(0xfff0c0)); B.box(0.06, 1.62, 0.36, 0.22, 1.66, 0.4, C(0xfff0c0)); return B.mesh(GLOW).geometry; })();
      const shard = (() => { const B = new LY.Builder(); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; put(B, new THREE.OctahedronGeometry(0.12, 0), 0xffa050, M(Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75, 0, 0, 0, 0.6, 1.6, 0.6)); } return B.mesh(GLOW).geometry; })();
      return template([{ n: 'shell', g: shell, m: CRYST }, { n: 'core', p: [0, 1.25, 0], g: core, m: GLOW }, { n: 'eyes', g: eyes, m: GLOW }, { n: 'shards', p: [0, 1.25, 0], g: shard, m: GLOW }]);
    })();

    // — Grazelle : herbivore à six pattes (allure en tripode), robe rayée, long cou
    const GZ = (() => {
      const hide = 0xc8823a, stripe = 0x6a3a1e, belly = 0xe8b878;
      const bodyG = (saddle) => geo((B) => {
        ell(B, 0, 0.98, 0, 0.36, 0.38, 0.95, hide);
        ell(B, 0, 0.85, 0.05, 0.3, 0.26, 0.85, belly);
        for (let i = -3; i <= 3; i++) ell(B, 0, 1.06, i * 0.24, 0.37, 0.33, 0.05, stripe);
        rod(B, [0, 1.05, -0.9], [0, 0.7, -1.35], 0.06, hide, 6, 0.02); ell(B, 0, 0.66, -1.38, 0.07, 0.12, 0.07, stripe); // queue
        if (saddle) {
          put(B, lathe([[0.001, 1.34], [0.38, 1.33], [0.4, 1.38], [0.001, 1.42]], 10), 0x6a2a14, M(0, 0, 0.05, 0, 0, 0, 1, 1, 1.4));
          B.box(-0.12, 1.36, -0.45, 0.12, 1.5, -0.3, C(0x8a4a20)); B.box(-0.1, 1.36, 0.4, 0.1, 1.55, 0.5, C(0x8a4a20));
          rod(B, [0.39, 1.3, 0.05], [0.42, 0.7, 0.05], 0.015, 0x3a1a0a, 4); rod(B, [-0.39, 1.3, 0.05], [-0.42, 0.7, 0.05], 0.015, 0x3a1a0a, 4);
          B.box(0.38, 0.62, 0, 0.47, 0.7, 0.12, C(0xd8a040)); B.box(-0.47, 0.62, 0, -0.38, 0.7, 0.12, C(0xd8a040));
          for (let i = 0; i < 4; i++) ell(B, 0.3 - i * 0.2, 1.3, -0.5, 0.06, 0.06, 0.06, [0xd84a2a, 0xffb347, 0xd8a040, 0xc94f2c][i]); // pompons
        }
      });
      const neck = geo((B) => { rod(B, [0, 0, 0], [0, 0.66, 0.66], 0.15, hide, SEG, 0.1); for (let i = 1; i < 4; i++) ell(B, 0, i * 0.17, i * 0.17 - 0.02, 0.15, 0.04, 0.12, stripe, 0, 0.8); });
      const headG = (bridle) => geo((B) => {
        ell(B, 0, 0.02, 0.15, 0.12, 0.13, 0.24, hide); ell(B, 0, -0.03, 0.36, 0.08, 0.08, 0.1, belly);
        for (const s of [-1, 1]) { ell(B, s * 0.1, 0.08, 0.22, 0.03, 0.035, 0.03, 0x2a1a10); rod(B, [s * 0.07, 0.12, 0.08], [s * 0.2, 0.42, -0.12], 0.025, 0x4a2a14, 5, 0.008); ell(B, s * 0.13, 0.12, 0.02, 0.03, 0.07, 0.03, hide, 0, -0.5); }
        if (bridle) { put(B, new THREE.TorusGeometry(0.11, 0.012, 4, 12), 0x3a1a0a, M(0, -0.01, 0.3, 0, 0, 0, 1, 1, 1)); put(B, new THREE.TorusGeometry(0.13, 0.012, 4, 12), 0x3a1a0a, M(0, 0.04, 0.12, 0, PI / 2, 0)); }
      });
      const leg = geo((B) => { rod(B, [0, 0, 0], [0, -0.42, 0.06], 0.06, hide, 6, 0.08); rod(B, [0, -0.42, 0.06], [0, -0.8, -0.02], 0.04, stripe, 6); ell(B, 0, -0.82, 0.02, 0.05, 0.03, 0.07, 0x2a1a10); });
      const mk = (saddle) => {
        const t = [{ n: 'b', g: bodyG(saddle) }, { n: 'neck', p: [0, 1.08, 0.8], g: neck }, { n: 'head', parent: 'neck', p: [0, 0.68, 0.68], g: headG(saddle) }];
        [[0.26, 0.6], [-0.26, 0.6], [0.28, 0], [-0.28, 0], [0.26, -0.6], [-0.26, -0.6]].forEach(([x, z], i) => t.push({ n: 'l' + i, p: [x, 0.82, z], g: leg }));
        return template(t);
      };
      return { wild: mk(false), saddle: mk(true) };
    })();

    // — Voilier : raie volante aux ailes ondulantes, queue luisante
    const VO = (() => {
      const body = geo((B) => { ell(B, 0, 0, 0, 0.5, 0.18, 0.9, 0xb85a2a); ell(B, 0, 0.06, 0.1, 0.35, 0.12, 0.6, 0xe0a060); ell(B, 0, 0, 0.85, 0.22, 0.1, 0.2, 0xb85a2a); for (const s of [-1, 1]) ell(B, s * 0.13, 0.06, 0.95, 0.04, 0.04, 0.04, 0x2a1a10); });
      const wing = (s) => geo((B) => { const sh = new THREE.Shape(); sh.moveTo(0, 0.6); sh.quadraticCurveTo(s * 1.6, 0.2, s * 2.2, -0.5); sh.quadraticCurveTo(s * 1.0, -0.6, 0, -0.7); sh.lineTo(0, 0.6); const g = new THREE.ShapeGeometry(sh, 6); put(B, g, 0xc86a32, M(0, 0, 0, PI / 2, 0, 0)); put(B, g, 0x8a3a1a, M(0, -0.01, 0, -PI / 2, PI, 0, -1, 1, 1)); });
      const tail = (() => { const B = new LY.Builder(); rod(B, [0, 0, -0.8], [0, 0, -3.0], 0.05, 0xffb347, 5, 0.01); ell(B, 0, 0, -3.0, 0.1, 0.06, 0.18, 0xff7a3c); return B.mesh(GLOW).geometry; })();
      return template([{ n: 'b', g: body }, { n: 'wL', p: [0.4, 0, 0], g: wing(1) }, { n: 'wR', p: [-0.4, 0, 0], g: wing(-1) }, { n: 'tail', g: tail, m: GLOW }]);
    })();

    // — Tamboureur : dos-tambour cuirassé qui émerge du sel
    const TB = (() => {
      const body = geo((B) => {
        put(B, lathe([[0.001, 0.25], [0.7, 0.3], [0.78, 0.55], [0.6, 0.9], [0.001, 1.0]], SEG + 4), 0x8a4a2a, M(0, 0, 0, 0, 0, 0, 1, 1, 1.25));
        for (let i = 0; i < 5; i++) put(B, new THREE.TorusGeometry(0.58 - i * 0.1, 0.035, 4, SEG + 4), 0xd8a060, M(0, 0.6 + i * 0.08, 0, PI / 2, 0, 0, 1, 1.25, 1));
        ell(B, 0, 0.45, 0.95, 0.28, 0.2, 0.24, 0x6a2e18);
        for (const s of [-1, 1]) { ell(B, s * 0.12, 0.55, 1.12, 0.05, 0.05, 0.04, 0xffd27a); rod(B, [s * 0.1, 0.35, 1.1], [s * 0.03, 0.32, 1.35], 0.04, 0x4a2010, 5, 0.01); }
      });
      const leg = geo((B) => { rod(B, [0, 0, 0], [0.25, -0.15, 0], 0.07, 0x6a2e18, 6); rod(B, [0.25, -0.15, 0], [0.32, -0.42, 0.05], 0.05, 0x4a2010, 6); });
      const legR = geo((B) => { rod(B, [0, 0, 0], [-0.25, -0.15, 0], 0.07, 0x6a2e18, 6); rod(B, [-0.25, -0.15, 0], [-0.32, -0.42, 0.05], 0.05, 0x4a2010, 6); });
      const t = [{ n: 'b', g: body }];
      [[0.6, 0.5, 1], [-0.6, 0.5, 0], [0.62, -0.5, 1], [-0.62, -0.5, 0]].forEach(([x, z, s], i) => t.push({ n: 'l' + i, p: [x, 0.42, z], g: s ? leg : legR }));
      return template(t);
    })();

    // — Crabe-lanterne : petit crabe au fanal sur tige
    const CR = (() => {
      const body = geo((B) => {
        ell(B, 0, 0.18, 0, 0.26, 0.1, 0.2, 0xb84a24); ell(B, 0, 0.22, 0, 0.2, 0.06, 0.15, 0xd87a3a);
        for (const s of [-1, 1]) {
          for (let i = 0; i < 3; i++) rod(B, [s * 0.2, 0.16, -0.08 + i * 0.08], [s * 0.4, 0.0, -0.12 + i * 0.1], 0.018, 0x8a3218, 4);
          rod(B, [s * 0.18, 0.18, 0.15], [s * 0.26, 0.2, 0.32], 0.03, 0xb84a24, 5); ell(B, s * 0.27, 0.2, 0.38, 0.07, 0.05, 0.08, 0xc85a2a);
          rod(B, [s * 0.06, 0.24, 0.16], [s * 0.07, 0.32, 0.18], 0.012, 0x8a3218, 4); ell(B, s * 0.07, 0.33, 0.18, 0.025, 0.025, 0.025, 0x1a0e08);
        }
        rod(B, [0, 0.26, -0.1], [0, 0.6, -0.05], 0.015, 0x6a2a14, 4); rod(B, [0, 0.6, -0.05], [0, 0.66, 0.12], 0.013, 0x6a2a14, 4);
      });
      const lamp = (() => { const B = new LY.Builder(); ell(B, 0, 0.6, 0.14, 0.06, 0.07, 0.06, 0xffc060); return B.mesh(GLOW).geometry; })();
      return template([{ n: 'b', g: body }, { n: 'lamp', g: lamp, m: GLOW }]);
    })();

    // — Aile-braise : oiseau nocturne aux ailes incandescentes
    const AB = (() => {
      const body = geo((B) => { ell(B, 0, 0, 0, 0.12, 0.12, 0.3, 0x4a2010); ell(B, 0, 0.04, 0.3, 0.08, 0.08, 0.09, 0x4a2010); put(B, new THREE.ConeGeometry(0.03, 0.12, 4), 0xd8a040, M(0, 0.03, 0.42, PI / 2, 0, 0)); rod(B, [0, 0, -0.25], [0, 0.02, -0.5], 0.06, 0x6a2a14, 4, 0.01); });
      const wing = (s) => { const B = new LY.Builder(); const sh = new THREE.Shape(); sh.moveTo(0, 0.12); sh.lineTo(s * 0.7, -0.05); sh.lineTo(s * 0.55, -0.16); sh.lineTo(0, -0.12); sh.lineTo(0, 0.12); put(B, new THREE.ShapeGeometry(sh), 0xff7a3c, M(0, 0, 0, PI / 2, 0, 0)); put(B, new THREE.ShapeGeometry(sh), 0xffb347, M(0, -0.005, 0, -PI / 2, PI, 0, -1, 1, 1)); return B.mesh(GLOW).geometry; };
      return template([{ n: 'b', g: body }, { n: 'wL', p: [0.1, 0, 0], g: wing(1), m: GLOW }, { n: 'wR', p: [-0.1, 0, 0], g: wing(-1), m: GLOW }]);
    })();

    // — Colosse des Dunes : géant sur échasses (~26 m), dos à voiles
    const CO = (() => {
      const hide = 0x9a5a32, pale = 0xd8a878, dark = 0x5a2e18;
      const body = geo((B) => {
        ell(B, 0, 17, 0, 3.4, 3.0, 7.5, hide); ell(B, 0, 15.6, 0.5, 2.8, 2.0, 6.4, pale);
        for (let i = -3; i <= 3; i++) { const z = i * 1.8; rod(B, [0, 19.4, z], [0, 24.5 - Math.abs(i) * 0.9, z - 0.8], 0.22, dark, 6, 0.05); }
        put(B, new THREE.PlaneGeometry(1, 1), 0xc86a32, M(0, 21.5, 0, 0, PI / 2, 0, 11, 4, 1)); // voile dorsale
        rod(B, [0, 18.5, 6.5], [0, 23, 11], 1.3, hide, SEG, 0.8); ell(B, 0, 23.4, 12.2, 1.1, 1.0, 1.9, hide); ell(B, 0, 23.0, 13.6, 0.7, 0.6, 0.8, pale);
        for (const s of [-1, 1]) { ell(B, s * 0.7, 23.8, 13.0, 0.18, 0.18, 0.12, 0xffd27a); rod(B, [s * 0.6, 24.2, 11.8], [s * 1.6, 26.4, 10.2], 0.12, dark, 5, 0.03); }
        rod(B, [0, 16, -7], [0, 12, -12], 0.6, hide, 6, 0.1);
      });
      const leg = geo((B) => { rod(B, [0, 0, 0], [0, -8, 0.6], 0.75, hide, SEG, 0.95); ell(B, 0, -8, 0.6, 0.9, 0.9, 0.9, dark); rod(B, [0, -8, 0.6], [0, -15.2, -0.3], 0.5, hide, SEG); ell(B, 0, -15.4, 0, 1.3, 0.5, 1.6, dark); });
      const t = [{ n: 'b', g: body }];
      [[2.4, 4.8], [-2.4, 4.8], [2.4, -4.8], [-2.4, -4.8]].forEach(([x, z], i) => t.push({ n: 'l' + i, p: [x, 15.4, z], g: leg }));
      return template(t);
    })();

    /* ---------- Placement sûr ---------- */
    const placed = [];
    const ints = W.interactions;
    const segD = (x, z, a, b) => { const vx = b.x - a.x, vz = b.z - a.z, t = clamp(((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1), 0, 1); return Math.hypot(x - a.x - vx * t, z - a.z - vz * t); };
    const wrecks = [[330, 60], [560, -20], [610, -200], [430, 160]].map(([x, z]) => ({ x: OX + x, z: OZ + z }));
    const avoid = [[300, 150, 22], [330, 20, 15], [280, 60, 10]].map(([x, z, r]) => ({ x: OX + x, z: OZ + z, r }));
    const LAKE = (eau && eau.LAKE) || { x: -270, z: -2600, r: 34 };
    function colHit(x, z, r) {
      for (const b of W.near(x, z, r + 1)) { if (b.on === false || b.y1 < 0.2 || b.y0 > 2.2) continue; if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return b; }
      return null;
    }
    function free(x, z, r) {
      if (Math.abs(x - OX) > 680 - r || z < OZ - 520 + r || z > OZ + 240 - r) return false;
      if (Math.abs(x - OX) < 190 + r && Math.abs(z - OZ) < 190 + r) return false;
      if (colHit(x, z, r)) return false;
      for (const it of ints) { const ix = it.x, iz = it.z; if (typeof ix === 'number' && Math.hypot(ix - x, iz - z) < (it.r || 2) + r + 6) return false; }
      if (zones) {
        for (const t of zones.trees || []) if (Math.hypot(t.x - x, t.z - z) < r + 3) return false;
        const pth = zones.path || []; for (let i = 0; i < pth.length - 1; i++) if (segD(x, z, pth[i], pth[i + 1]) < r + 6) return false;
        for (const g of zones.geysers || []) if (Math.hypot(g.x - x, g.z - z) < r + 14) return false;
        const rc = zones.race || []; for (let i = 0; i < rc.length; i++) { if (Math.hypot(rc[i].x - x, rc[i].z - z) < r + 14) return false; if (segD(x, z, rc[i], rc[(i + 1) % rc.length]) < r + 10) return false; }
        if (zones.heart && Math.hypot(zones.heart.x - x, zones.heart.z - z) < 80 + r) return false;
        if (zones.entry && Math.hypot(zones.entry.x - x, zones.entry.z - z) < 12 + r) return false;
        const sp = zones.spots || {}; for (const k in sp) if (sp[k] && Math.hypot(sp[k].x - x, sp[k].z - z) < 22 + r) return false;
      }
      if (Math.hypot(OX - 560 - x, OZ - 200 - z) < 25 + r) return false; // écho
      for (const w of wrecks) if (Math.hypot(w.x - x, w.z - z) < r + 12) return false;
      for (const a of avoid) if (Math.hypot(a.x - x, a.z - z) < a.r + r) return false;
      if (Math.hypot(LAKE.x - x, LAKE.z - z) < LAKE.r + r + 40) return false;
      if (x > OX + 462 - r - 6 && x < OX + 658 + r + 6 && z > OZ - 548 - r - 6 && z < OZ - 312 + r + 6) return false; // karting
      for (const s of placed) if (Math.hypot(s.x - x, s.z - z) < s.r + r + 2) return false;
      return true;
    }
    function findSpot(x, z, r) {
      if (free(x, z, r)) return { x, z };
      for (let i = 1; i < 2400; i++) { const a = i * 2.39996, d = 3 * Math.sqrt(i); const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (free(px, pz, r)) return { x: px, z: pz }; }
      return null;
    }
    const reserve = (p, r) => { placed.push({ x: p.x, z: p.z, r }); return p; };
    const colliders = []; // colliders posés par la vie (test e2e)
    const addCol = (x, z, hx, hz, h) => { const b = { x0: x - hx, x1: x + hx, y0: 0, y1: h, z0: z - hz, z1: z + hz, on: true, tag: 'vie' }; W.addCollider(b); colliders.push(b); };

    /* ---------- Bulles de dialogue ---------- */
    const bubTex = {};
    function bubbleTex(txt) {
      if (bubTex[txt]) return bubTex[txt];
      const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
      g.font = '600 46px Jost, sans-serif'; const w = Math.min(500, g.measureText(txt).width + 60);
      g.fillStyle = 'rgba(42,26,16,0.88)'; g.strokeStyle = '#ffc86b'; g.lineWidth = 4;
      const x0 = (512 - w) / 2; g.beginPath(); if (g.roundRect) g.roundRect(x0, 14, w, 84, 30); else g.rect(x0, 14, w, 84); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(240, 97); g.lineTo(256, 122); g.lineTo(272, 97); g.fill();
      g.fillStyle = '#ffe2b0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 256, 57);
      return (bubTex[txt] = new THREE.CanvasTexture(c));
    }
    const bubbles = [];
    for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false })); s.scale.set(2.6, 0.65, 1); s.visible = false; s.renderOrder = 5; scene.add(s); bubbles.push({ s, t: 0, obj: null, h: 2 }); }
    function say(obj, h, txt) {
      let b = bubbles.find((q) => q.obj === obj) || bubbles.find((q) => q.t <= 0) || bubbles.reduce((a, q) => (q.t < a.t ? q : a));
      b.obj = obj; b.h = h; b.t = 2.2; b.s.material.map = bubbleTex(txt); b.s.material.needsUpdate = true; b.s.visible = true;
    }
    function updBubbles(dt) {
      for (const b of bubbles) {
        if (b.t <= 0) continue; b.t -= dt;
        if (!b.obj || b.t <= 0 || !b.obj.visible) { b.t = 0; b.s.visible = false; b.obj = null; continue; }
        b.obj.getWorldPosition(b.s.position); b.s.position.y += b.h; b.s.material.opacity = Math.min(1, b.t * 3);
      }
    }

    /* ---------- Êtres vivants ---------- */
    const cre = [];
    const seen = {}; // espèce -> créatures (photo)
    function spawn(kind, tpl, x, z, h, o) {
      const ins = instance(tpl);
      const c = Object.assign({ kind, root: ins.root, P: ins.parts, x, z, y: 0, h: h || 0, st: 'idle', ph: rnd() * TAU, t: rnd() * 10, sp: 0, hid: false, talk: 0, react: 0 }, o || {});
      c.root.position.set(x, c.y, z); c.root.rotation.y = c.h; VG.add(c.root);
      cre.push(c); LY.walkers.push(c); (seen[kind] = seen[kind] || []).push(c);
      return c;
    }
    // avance vers (tx,tz) : pivote sur place si l'écart de cap est grand, avance toujours selon le cap
    function steer(c, tx, tz, speed, dt, turn) {
      const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
      if (d < 0.25) { c.st = 'idle'; c.sp = 0; return true; }
      const want = Math.atan2(dx, dz), diff = wrap(want - c.h), tr = (turn || 3) * dt;
      c.h = wrap(c.h + clamp(diff, -tr, tr));
      if (Math.abs(diff) < 0.35) {
        const s = Math.min(speed * dt, d), nx = c.x + Math.sin(c.h) * s, nz = c.z + Math.cos(c.h) * s;
        if (!c.solid || !colHit(nx, nz, c.solid)) { c.x = nx; c.z = nz; c.st = 'move'; c.sp = speed; } else { c.st = 'idle'; c.sp = 0; c.h = wrap(c.h + 1.2 * dt); }
      } else { c.st = 'idle'; c.sp = 0; }
      return false;
    }
    function face(c, ang, dt) { c.h = wrap(c.h + clamp(wrap(ang - c.h), -3 * dt, 3 * dt)); c.st = 'idle'; c.sp = 0; }
    function gait2(c, dt, amp) { // bipèdes
      const P2 = c.P; c.ph += dt * (c.st === 'move' ? c.sp * 3.2 : 0);
      const s = c.st === 'move' ? Math.sin(c.ph) * amp : 0;
      if (P2.legL) { P2.legL.rotation.x += (s - P2.legL.rotation.x) * Math.min(1, dt * 12); P2.legR.rotation.x += (-s - P2.legR.rotation.x) * Math.min(1, dt * 12); }
      return s;
    }

    /* ---------- Établissements ---------- */
    const sites = {};
    const hourNow = () => (getHour ? getHour() : 12);
    function routine(h) { if (h >= 23 || h < 6) return 'home'; if (h >= 19) return 'fire'; if (h >= 11 && h < 13) return 'meet'; return 'work'; }

    // Village Ksaar (est) : tentes coniques, forge, séchoir, feu central
    {
      const p = findSpot(OX + 430, OZ + 40, 21);
      if (p) {
        reserve(p, 21); const S = sites.ksaar = { x: p.x, z: p.z, slots: [] };
        const tent = (a, col) => mkStatic((B) => {
          const x = p.x + Math.cos(a) * 15, z = p.z + Math.sin(a) * 15;
          put(B, lathe([[2.4, 0], [2.1, 0.6], [1.0, 2.6], [0.2, 3.6], [0.001, 3.7]], SEG + 2), col, M(x, 0, z));
          for (let i = 0; i < 5; i++) { const b = i * TAU / 5; rod(B, [x + Math.cos(b) * 2.2, 0, z + Math.sin(b) * 2.2], [x + Math.cos(b) * 0.1, 4.3, z + Math.sin(b) * 0.1], 0.04, 0x4a2a14, 4); }
          const fa = a + PI; B.box(-0.55, 0, -0.06, 0.55, 1.7, 0.06, C(0x2a140a)); // porte (repositionnée ci-dessous)
          const g = new THREE.PlaneGeometry(1.1, 1.7); put(B, g, 0x2a140a, M(x + Math.cos(fa) * 2.13, 0.86, z + Math.sin(fa) * 2.13, 0, Math.atan2(Math.cos(fa), Math.sin(fa)), 0));
          put(B, new THREE.TorusGeometry(1.75, 0.05, 4, SEG + 6), 0xd8a040, M(x, 1.1, z, PI / 2, 0, 0));
          addCol(x, z, 1.7, 1.7, 3);
        });
        const cols = [0xa0522d, 0xb8743a, 0x8a3a1e, 0xc4844a, 0x9a4a22, 0xb06030];
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8 + 0.2, x = p.x + Math.cos(a) * 15, z = p.z + Math.sin(a) * 15;
          const door = { x: p.x + Math.cos(a) * 11.5, z: p.z + Math.sin(a) * 11.5, a: a + PI };
          if (i < 6) { tent(a, cols[i]); S.slots.push({ type: 'tent', door }); }
          else if (i === 6) { // forge
            mkStatic((B) => { B.box(x - 1.6, 0, z - 1.2, x + 1.6, 0.9, z + 1.2, C(0x5a3a2a)); B.box(x - 1.3, 0.9, z - 0.9, x + 1.3, 1.0, z + 0.9, C(0x3a2418)); rod(B, [x - 1.2, 1, z - 0.8], [x - 1.2, 3, z - 0.8], 0.25, 0x6a4030, 6); B.box(x - 0.4, 0.9, z - 0.3, x + 0.4, 1.15, z + 0.3, C(0x4a4038)); });
            S.coals = mkStatic((B) => ell(B, x + 0.6, 1.02, z + 0.2, 0.5, 0.08, 0.4, 0xff7a3c), VG, true);
            addCol(x, z, 1.6, 1.6, 1.2); S.slots.push({ type: 'forge', door });
          } else { // séchoir
            mkStatic((B) => { for (const s of [-1, 1]) rod(B, [x + s * 1.6, 0, z], [x + s * 1.6, 2.2, z], 0.06, 0x4a2a14, 5); rod(B, [x - 1.7, 2.1, z], [x + 1.7, 2.1, z], 0.04, 0x4a2a14, 5); for (let k = 0; k < 5; k++) B.box(x - 1.3 + k * 0.6, 1.2, z - 0.02, x - 1.0 + k * 0.6, 2.05, z + 0.02, C([0xc87a3a, 0xa04a22, 0xd8a060][k % 3])); });
            addCol(x, z, 1.7, 0.4, 2.2); S.slots.push({ type: 'rack', door });
          }
        }
        mkStatic((B) => { for (let i = 0; i < 9; i++) { const a = i * TAU / 9; ell(B, p.x + Math.cos(a) * 1.1, 0.12, p.z + Math.sin(a) * 1.1, 0.22, 0.15, 0.2, 0x5a4a40); } rod(B, [p.x - 0.5, 0.1, p.z], [p.x + 0.5, 0.3, p.z], 0.07, 0x3a2010, 5); rod(B, [p.x, 0.1, p.z - 0.5], [p.x, 0.3, p.z + 0.5], 0.07, 0x3a2010, 5); });
        S.fire = mkStatic((B) => { put(B, new THREE.ConeGeometry(0.55, 1.3, 6), 0xff9a3c, M(p.x, 0.75, p.z)); put(B, new THREE.ConeGeometry(0.3, 0.9, 5), 0xffd27a, M(p.x, 0.6, p.z)); }, VG, true);
        S.light = new THREE.PointLight(0xff9a4a, 0, 22, 2); S.light.position.set(p.x, 2, p.z); VG.add(S.light);
        const n = Math.max(3, Math.round(6 * Q));
        S.people = [];
        for (let i = 0; i < n; i++) {
          const home = S.slots[i % 6].door, work = S.slots[[6, 7, 6, 7, 6, 7][i % 6]];
          const c = spawn('Ksaar', KS[i % 3], home.x, home.z, home.a, { home, work: work.door, wtype: work.type, solid: 0, line: 'Krrah, voyageuse.', bh: 2.9, sp0: 1.3 + rnd() * 0.3 });
          S.people.push(c);
        }
      }
    }
    // chemin dans l'anneau : détour par un point intérieur si le segment frôle le feu
    function ringPath(S, from, to) {
      const out = [];
      if (segD(S.x, S.z, from, to) < 3) { const a = Math.atan2(from.z + to.z - 2 * S.z, from.x + to.x - 2 * S.x) || 0.5; out.push({ x: S.x + Math.cos(a + 0.01) * 4.5, z: S.z + Math.sin(a + 0.01) * 4.5 }); if (segD(S.x, S.z, from, out[0]) < 3) out[0] = { x: S.x + Math.cos(Math.atan2(from.z - S.z, from.x - S.x) + 1.2) * 4.5, z: S.z + Math.sin(Math.atan2(from.z - S.z, from.x - S.x) + 1.2) * 4.5 }; }
      out.push({ x: to.x, z: to.z, a: to.a });
      return out;
    }

    // Colonie Moûn (nord) : dômes de terre, champignons-lampes
    function moonDomes(cx, cz, n, R, grp) {
      const doors = [];
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n + 0.3, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R, fa = a + PI;
        mkStatic((B) => {
          put(B, new THREE.SphereGeometry(2.2, SEG + 4, SEG, 0, TAU, 0, PI / 2), [0x8a6a4a, 0x9a7a52, 0x7a5a3e][i % 3], M(x, 0, z, 0, 0, 0, 1, 0.8, 1));
          for (let k = 0; k < 6; k++) ell(B, x + Math.cos(k * 1.1) * 1.4, 0.9 + (k % 3) * 0.35, z + Math.sin(k * 1.1) * 1.4, 0.3, 0.12, 0.3, 0x6a4a30);
          put(B, new THREE.CircleGeometry(0.55, 10), 0x1e120a, M(x + Math.cos(fa) * 2.0, 0.55, z + Math.sin(fa) * 2.0, 0, Math.atan2(Math.cos(fa), Math.sin(fa)), 0));
        }, grp);
        mkStatic((B) => ell(B, x + Math.cos(fa) * 1.6, 1.55, z + Math.sin(fa) * 1.6, 0.12, 0.08, 0.12, 0xffd27a), grp, true);
        addCol(x, z, 1.6, 1.6, 1.7);
        doors.push({ x: cx + Math.cos(a) * (R - 2.7), z: cz + Math.sin(a) * (R - 2.7), a: fa });
        const la = a + PI / n;
        mkStatic((B) => { rod(B, [cx + Math.cos(la) * R, 0, cz + Math.sin(la) * R], [cx + Math.cos(la) * R, 0.9, cz + Math.sin(la) * R], 0.06, 0xe8d0b0, 5); }, grp);
        mkStatic((B) => put(B, new THREE.SphereGeometry(0.35, SEG, 6, 0, TAU, 0, PI / 2), 0xffb347, M(cx + Math.cos(la) * R, 0.88, cz + Math.sin(la) * R, 0, 0, 0, 1, 0.6, 1)), grp, true);
      }
      return doors;
    }
    {
      const p = findSpot(OX - 150, OZ - 380, 19);
      if (p) {
        reserve(p, 19); const S = sites.moun = { x: p.x, z: p.z };
        S.doors = moonDomes(p.x, p.z, 7, 14);
        S.people = [];
        for (let i = 0, n = Math.max(4, Math.round(8 * Q)); i < n; i++) { const d = S.doors[i % 7]; S.people.push(spawn('Moûn', MO[i % 4], d.x, d.z, d.a, { home: d, R: 9, cx: p.x, cz: p.z, line: 'Moû ? Moû !', bh: 1.5, sp0: 1.1, small: true })); }
      }
    }
    // Cercle des Veilleurs (ouest) : cristaux dressés autour d'un monolithe
    function crystal(B, x, z, h, s) { put(B, new THREE.CylinderGeometry(0, 0.5 * s, h, 6, 1), 0xffa050, M(x, h / 2, z, 0.08, rnd(), 0.06)); }
    {
      const p = findSpot(OX - 520, OZ - 250, 17);
      if (p) {
        reserve(p, 17); const S = sites.veil = { x: p.x, z: p.z };
        const cm = new THREE.Group(); VG.add(cm);
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8, x = p.x + Math.cos(a) * 13, z = p.z + Math.sin(a) * 13; const B = new LY.Builder(); crystal(B, x, z, 3 + (i % 3), 1.4); cm.add(B.mesh(CRYST)); addCol(x, z, 0.6, 0.6, 3); }
        mkStatic((B) => { B.box(p.x - 0.9, 0, p.z - 0.5, p.x + 0.9, 4.5, p.z + 0.5, C(0x3a2418)); B.box(p.x - 1.2, 0, p.z - 0.8, p.x + 1.2, 0.4, p.z + 0.8, C(0x5a3a2a)); });
        S.rune = mkStatic((B) => { for (let k = 0; k < 4; k++) { B.box(p.x - 0.3, 1.2 + k * 0.8, p.z + 0.51, p.x + 0.3, 1.3 + k * 0.8, p.z + 0.53, C(0xffb347)); B.box(p.x - 0.3, 1.2 + k * 0.8, p.z - 0.53, p.x + 0.3, 1.3 + k * 0.8, p.z - 0.51, C(0xffb347)); } }, VG, true);
        addCol(p.x, p.z, 1.2, 0.8, 4.5);
        S.people = [];
        for (let i = 0, n = Math.max(2, Math.round(4 * Q)); i < n; i++) { const a = i * TAU / 4; S.people.push(spawn('Veilleur', VE, p.x + Math.cos(a) * 7, p.z + Math.sin(a) * 7, a + PI / 2, { ang: a, R: 7, cx: p.x, cz: p.z, dir: 1, line: '… nous veillons …', bh: 2.7, float: true })); }
      }
    }
    // Quartiers en ville (bandes entre la ville et les zones) : marché Ksaar, quartier Moûn, jardin des Veilleurs
    const city = [];
    {
      const p = findSpot(OX + 225, OZ + 90, 12);
      if (p) {
        reserve(p, 12); const S = sites.market = { x: p.x, z: p.z, fronts: [] };
        for (let i = 0; i < 3; i++) {
          const x = p.x, z = p.z - 6 + i * 6;
          mkStatic((B) => {
            B.box(x - 1.3, 0, z - 1.0, x + 1.3, 0.95, z + 1.0, C(0x6a4028));
            for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(B, [x + sx * 1.25, 0, z + sz * 0.95], [x + sx * 1.25, 2.4, z + sz * 0.95], 0.05, 0x4a2a14, 5);
            put(B, new THREE.PlaneGeometry(3, 2.4), [0xc94f2c, 0xd8a040, 0xb8643a][i], M(x - 0.1, 2.5, z, -PI / 2, 0, 0.18));
            for (let k = 0; k < 6; k++) ell(B, x - 0.9 + (k % 3) * 0.6, 1.05, z - 0.4 + Math.floor(k / 3) * 0.8, 0.18, 0.12, 0.18, [0xff9a3c, 0xd84a2a, 0xffd27a, 0xb8743a][k % 4]);
          });
          addCol(x, z, 1.3, 1.0, 1.2);
          const m = spawn('Ksaar', KS[i], x - 2.3, z, PI / 2, { stall: true, post: { x: x - 2.3, z, a: -PI / 2 }, line: 'Krrah ! Sel frais, épices !', bh: 2.9, sp0: 1.2 });
          city.push(m); S.fronts.push({ x: x + 2.6, z });
        }
        for (let i = 0; i < 2; i++) { const f = S.fronts[i]; city.push(spawn('Moûn', MO[i + 1], f.x, f.z, -PI / 2, { shop: S.fronts, si: i, line: 'Moû ? Moû !', bh: 1.5, sp0: 1, small: true })); }
      }
    }
    {
      const p = findSpot(OX, OZ - 235, 10);
      if (p) {
        reserve(p, 10); const S = sites.quarter = { x: p.x, z: p.z };
        S.doors = moonDomes(p.x, p.z, 3, 6.5);
        mkStatic((B) => rod(B, [p.x, 0, p.z], [p.x, 2.6, p.z], 0.06, 0x4a2a14, 5)); mkStatic((B) => ell(B, p.x, 2.7, p.z, 0.22, 0.28, 0.22, 0xffb347), VG, true); addCol(p.x, p.z, 0.15, 0.15, 2.6);
        for (let i = 0; i < Math.max(2, Math.round(4 * Q)); i++) { const d = S.doors[i % 3]; city.push(spawn('Moûn', MO[(i + 2) % 4], d.x, d.z, d.a, { home: d, R: 3.2, cx: p.x, cz: p.z, minR: 1.2, line: 'Moû ? Moû !', bh: 1.5, sp0: 1.0, small: true })); }
      }
    }
    {
      const p = findSpot(OX - 235, OZ + 60, 8);
      if (p) {
        reserve(p, 8); const S = sites.garden = { x: p.x, z: p.z };
        const gm = new THREE.Group(); VG.add(gm);
        for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + PI / 4, x = p.x + Math.cos(a) * 7, z = p.z + Math.sin(a) * 7; mkStatic((B) => B.box(x - 0.6, 0, z - 0.6, x + 0.6, 0.5, z + 0.6, C(0x5a3a2a))); const B = new LY.Builder(); crystal(B, x, z, 1.8, 0.8); const m = B.mesh(CRYST); m.position.y = 0.5; gm.add(m); addCol(x, z, 0.6, 0.6, 2.2); }
        for (let i = 0; i < 2; i++) city.push(spawn('Veilleur', VE, p.x + Math.cos(i * PI) * 4, p.z + Math.sin(i * PI) * 4, i * PI + PI / 2, { ang: i * PI, R: 4, cx: p.x, cz: p.z, dir: 1, line: '… nous veillons …', bh: 2.7, float: true }));
      }
    }
    // Colons humains sur LY10 : boucles en ville validées contre les bâtiments
    const colonists = [];
    {
      const loopOK = (h) => { const pts = [[-h, -h], [h, -h], [h, h], [-h, h]]; for (let i = 0; i < 4; i++) { const a = pts[i], b = pts[(i + 1) % 4]; for (let t = 0; t <= 1; t += 0.5 / (2 * h)) { const x = OX + a[0] + (b[0] - a[0]) * t, z = OZ + a[1] + (b[1] - a[1]) * t; if (colHit(x, z, 0.8)) return false; } } return true; };
      const pickLoop = (list) => list.find(loopOK);
      const loops = [pickLoop([52, 56, 48, 60, 44, 64, 40]), pickLoop([205, 200, 210, 196, 214])].filter(Boolean);
      const tops = [0xc94f2c, 0xd8a040, 0x8a3a1e, 0xb8743a, 0xe0a060, 0x6a2a14], skins = [0xd9a07a, 0x8a5a3a, 0xc08060, 0x6a4028];
      loops.forEach((h, li) => {
        const pts = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, z]) => ({ x: OX + x, z: OZ + z }));
        for (let i = 0, n = Math.max(2, Math.round(5 * Q)); i < n; i++) {
          const k = i % 4, dir = i % 2 ? 1 : -1, f = (i * 0.37) % 1, a = pts[k], b = pts[(k + 1) % 4];
          const c = LY.makeCharacter({ ped: true, shadow: false, top: tops[(i + li) % 6], skin: skins[(i * 3 + li) % 4], pants: 0x3a2a24, female: i % 2 === 0 });
          const o = { kind: 'colon', ch: c, root: c.root, x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, h: 0, pts, k: dir > 0 ? (k + 1) % 4 : k, dir, sp0: 1.3 + rnd() * 0.3, line: 'Bienvenue sur LY10 !', bh: 2.2, wait: 0 };
          VG.add(c.root); colonists.push(o);
        }
      });
    }

    /* ---------- Faune ---------- */
    // Grazelles : un troupeau migre de pâturage en pâturage selon l'heure
    const pastures = [[480, -330], [380, 180], [-420, 120], [-380, -420]].map(([x, z]) => findSpot(OX + x, OZ + z, 16)).filter(Boolean).map((p) => reserve(p, 16));
    const herd = [];
    if (pastures.length) {
      const p0 = pastures[0];
      for (let i = 0, n = Math.max(5, Math.round(10 * Q)); i < n; i++) { const a = i * 2.4, d = 2 + (i % 4) * 2.4; herd.push(spawn('Grazelle', GZ.wild, p0.x + Math.cos(a) * d, p0.z + Math.sin(a) * d, rnd() * TAU, { ox: Math.cos(a) * d, oz: Math.sin(a) * d, graze: rnd() * 4, solid: 0.6 })); }
    }
    // Monture : grazelle de selle attachée près du village
    let mount = null;
    {
      const ref = sites.ksaar || { x: OX + 400, z: OZ };
      const p = findSpot(ref.x - 27, ref.z + 4, 4);
      if (p) {
        reserve(p, 4);
        mkStatic((B) => { rod(B, [p.x - 2.2, 0, p.z], [p.x - 2.2, 1.4, p.z], 0.08, 0x4a2a14, 6); ell(B, p.x - 2.2, 1.45, p.z, 0.12, 0.06, 0.12, 0xd8a040); });
        addCol(p.x - 2.2, p.z, 0.12, 0.12, 1.4);
        mount = spawn('Grazelle de selle', GZ.saddle, p.x, p.z, PI / 2, { post: { x: p.x, z: p.z, a: PI / 2 }, solid: 0.6, line: 'Brrrouh…', bh: 2.3 });
      }
    }
    // Voiliers : planent en cercle au-dessus des geysers
    const flyers = [];
    {
      const gs = (zones && zones.geysers) || []; const n = Math.max(3, Math.round(6 * Q));
      for (let i = 0; i < n && gs.length; i++) { const g = gs[i % gs.length]; const a = rnd() * TAU, R = 18 + (i % 3) * 4; flyers.push(spawn('Voilier', VO, g.x + Math.cos(a) * R, g.z + Math.sin(a) * R, 0, { cx: g.x, cz: g.z, R, a, w: (0.25 + rnd() * 0.1) * (i % 2 ? 1 : -1), y: 14 + rnd() * 8, flyer: true })); }
    }
    // Tamboureurs : émergent, marchent, tambourinent, s'enfouissent (plaines de sel)
    const drummers = [];
    for (let i = 0, n = Math.max(2, Math.round(4 * Q)); i < n; i++) {
      const p = findSpot(OX + 360 + i * 70, OZ - 420 + (i % 2) * 520, 7); if (!p) continue; reserve(p, 7);
      drummers.push(spawn('Tamboureur', TB, p.x, p.z, rnd() * TAU, { cx: p.x, cz: p.z, ph2: 'walk', tt: 2 + i * 3, wx: p.x, wz: p.z, solid: 0.8 }));
    }
    // Crabes-lanternes : rivage du lac
    const crabs = [];
    for (let i = 0, n = Math.max(3, Math.round(6 * Q)); i < n; i++) { const a = i * TAU / 6 + 0.3, R = LAKE.r + 2 + (i % 3); crabs.push(spawn('Crabe-lanterne', CR, LAKE.x + Math.cos(a) * R, LAKE.z + Math.sin(a) * R, a + PI / 2, { a, R0: LAKE.r + 2, w: 0.04 + rnd() * 0.03, dir: i % 2 ? 1 : -1, tt: 0 })); }
    // Ailes-braises : volée nocturne au-dessus de la lisière de la forêt
    const embers = [];
    for (let i = 0, n = Math.max(4, Math.round(7 * Q)); i < n; i++) embers.push(spawn('Aile-braise', AB, OX - 300, OZ - 100, 0, { cx: OX - 320, cz: OZ - 80 - (i % 2) * 120, R: 24 + i * 3, a: i * 0.9, w: 0.35 + (i % 3) * 0.05, y: 30 + (i % 4) * 3, flyer: true, night: true }));
    // Colosse des Dunes : arpente la frontière est
    const colosse = spawn('Colosse', CO, OX + 675, OZ - 100, 0, { z0: OZ - 280, z1: OZ + 200, dirZ: 1, solid: 0 });
    // Lucioles de verre : nuées nocturnes dans la forêt ouest
    let flies = null;
    {
      const n = [60, 120, 220, 320][LOD], pos = new Float32Array(n * 3), base = [];
      const centers = [[-360, -60], [-430, 40], [-480, -330], [-600, -100], [-360, -300], [-620, 120]].map(([x, z]) => ({ x: OX + x, z: OZ + z }));
      for (let i = 0; i < n; i++) { const c = centers[i % 6]; base.push({ x: c.x + rr(-14, 14), y: rr(0.6, 4), z: c.z + rr(-14, 14), p: rr(0, TAU) }); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      flies = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffd27a, size: 0.35, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      flies.frustumCulled = false; flies.base = base; flies.centers = centers; VG.add(flies);
    }

    /* ---------- Bestiaire photo ---------- */
    const BEST = [
      ['Ksaar', 'Grands nomades cuivrés aux quatre yeux ; forgerons et marchands.', 'Un village de tentes, à l’est du sel rouge.', 12],
      ['Moûn', 'Petits galets vivants qui fouillent la terre et dorment sous des dômes.', 'Des dômes de terre, au nord.', 12],
      ['Veilleur', 'Esprits de cristal ambré qui chantent autour du monolithe.', 'Un cercle de cristaux dans la forêt ouest.', 12],
      ['Grazelle', 'Herbivore à six pattes ; le troupeau change de pâturage avec les heures.', 'Un troupeau dans les plaines.', 16],
      ['Grazelle de selle', 'Grazelle dressée par les Ksaar — on peut la monter.', 'Attachée près du village Ksaar.', 12],
      ['Voilier', 'Raie volante portée par la chaleur des geysers.', 'Levez les yeux au-dessus des geysers.', 34],
      ['Tamboureur', 'Dos-tambour cuirassé qui surgit du sel pour battre le rappel.', 'Écoutez le sol des plaines de sel.', 14],
      ['Luciole de verre', 'Nuées luisantes de la forêt, visibles la nuit.', 'Forêt ouest, à la nuit tombée.', 16],
      ['Crabe-lanterne', 'Petit crabe du lac qui porte un fanal sur le dos.', 'Le rivage du lac.', 12],
      ['Aile-braise', 'Oiseau nocturne aux ailes incandescentes.', 'Le ciel de la lisière, la nuit.', 48],
      ['Colosse', 'Géant sur échasses qui arpente la frontière est.', 'À l’horizon, à l’extrême est.', 75],
    ];
    let got = {};
    try { got = JSON.parse(localStorage.getItem('ly10.bestiaire') || '{}') || {}; } catch (e) { got = {}; }
    const bestiary = () => BEST.map(([name, desc, hint]) => ({ name, desc, hint, got: !!got[name] }));
    let photoT = null; // { name, obj }
    function nearestUnseen() {
      if (!ly10.active || V.riding && false) return null;
      let best = null, bd = 1e9;
      for (const [name, , , range] of BEST) {
        if (got[name]) continue;
        if (name === 'Luciole de verre') { if (!night || !flies) continue; for (const c of flies.centers) { const d = Math.hypot(c.x - P.pos.x, c.z - P.pos.z); if (d < range + 10 && d < bd) { bd = d; best = { name, obj: null }; } } continue; }
        for (const c of seen[name] || []) { if (!c.root.visible || c.hid) continue; const d = Math.hypot(c.x - P.pos.x, c.z - P.pos.z); if (d < range && d < bd) { bd = d; best = { name, obj: c }; } }
      }
      return best;
    }
    const flash = document.createElement('div');
    flash.style.cssText = 'position:fixed;inset:0;background:#fff3d8;opacity:0;pointer-events:none;transition:opacity .5s;z-index:60';
    document.body.appendChild(flash);
    function snap(name) {
      name = name || (photoT && photoT.name); if (!name || got[name]) return false;
      got[name] = Date.now();
      try { localStorage.setItem('ly10.bestiaire', JSON.stringify(got)); } catch (e) { /* stockage indisponible */ }
      flash.style.transition = 'none'; flash.style.opacity = '0.85'; void flash.offsetWidth; flash.style.transition = 'opacity .6s'; flash.style.opacity = '0';
      if (LY.sfx) LY.sfx('check');
      const n = Object.keys(got).filter((k) => BEST.some((b) => b[0] === k)).length;
      if (toast) toast('📷 Bestiaire : ' + name + ' (' + n + ' / ' + BEST.length + ')', 2600);
      photoT = null; return true;
    }
    ints.push({
      get x() { return P.pos.x + 2.4; }, get z() { return P.pos.z; }, get y() { return P.pos.y; }, r: 2.5,
      get label() { return '📷 Photographier : ' + (photoT ? photoT.name : ''); },
      when: () => !!photoT && ly10.active && !(getDrive && getDrive()), act: () => snap(),
    });

    /* ---------- Monture ---------- */
    const V = { riding: false };
    function mountUp() { if (!mount || V.riding) return; V.riding = true; mount.st = 'idle'; P.pos.set(mount.x, 0, mount.z); P.vel.set(0, 0); if (toast) toast('En selle ! Joystick pour diriger, sprint pour galoper.', 2600); if (LY.sfx) LY.sfx('ui'); }
    function dismount() {
      if (!V.riding) return; V.riding = false;
      const s = Math.sin(mount.h + PI / 2), c = Math.cos(mount.h + PI / 2);
      let px = mount.x + s * 1.4, pz = mount.z + c * 1.4; if (colHit(px, pz, 0.4)) { px = mount.x - s * 1.4; pz = mount.z - c * 1.4; }
      P.pos.set(px, 0, pz); P.vel.set(0, 0); P.speed = 0; if (hero) hero.root.rotation.y = mount.h;
      mount.post = { x: mount.x, z: mount.z, a: mount.h };
    }
    if (mount) {
      ints.push({ get x() { return mount.x; }, get z() { return mount.z; }, y: 0, r: 3, label: 'Monter la grazelle de selle', when: () => ly10.active && !V.riding && !(getDrive && getDrive()), act: mountUp });
      ints.push({ get x() { return P.pos.x; }, get z() { return P.pos.z; }, get y() { return P.pos.y; }, r: 2, label: 'Descendre de la grazelle', when: () => V.riding, act: dismount });
    }
    V.ride = function (dt, inp) {
      if (!mount || !ly10.active) { V.riding = false; return; }
      const cy = (ctx.getCam && ctx.getCam().yaw) || 0;
      let ix = inp.ix || 0, iz = inp.iz || 0; const l = Math.min(1, Math.hypot(ix, iz));
      const fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy);
      const dx = fx * iz + rx * ix, dz = fz * iz + rz * ix;
      if (l > 0.05) {
        const want = Math.atan2(dx, dz), diff = wrap(want - mount.h);
        mount.h = wrap(mount.h + clamp(diff, -2.6 * dt, 2.6 * dt));
        const tgt = (inp.run ? 9 : 4) * l * Math.max(0, Math.cos(diff));
        mount.sp += (tgt - mount.sp) * Math.min(1, dt * 3);
      } else mount.sp += (0 - mount.sp) * Math.min(1, dt * 4);
      if (mount.sp > 0.05) {
        const nx = mount.x + Math.sin(mount.h) * mount.sp * dt, nz = mount.z + Math.cos(mount.h) * mount.sp * dt, B = ly10.bounds || {};
        const inB = (x, z) => !(B.x0 != null) || (x > B.x0 + 2 && x < B.x1 - 2 && z > B.z0 + 2 && z < B.z1 - 2);
        const okL = (x, z) => inB(x, z) && !colHit(x, z, 0.7) && Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 1;
        if (okL(nx, nz)) { mount.x = nx; mount.z = nz; } else mount.sp *= 0.3;
      }
      mount.st = mount.sp > 0.3 ? 'move' : 'idle';
      P.pos.set(mount.x, 0, mount.z); P.vel.set(0, 0); P.speed = mount.sp; P.ground = true; P.vy = 0;
    };
    V.anim = () => (V.riding ? 'drive' : null); // assis en selle, mains aux rênes
    V.pose = function (h) {
      if (!V.riding || !mount) return;
      h.root.position.set(mount.x, mount.root.position.y + 0.9 + Math.abs(Math.sin(mount.ph)) * 0.06, mount.z);
      h.root.rotation.y = mount.h;
    };

    /* ---------- Mises à jour ---------- */
    let night = false;
    const heroFoot = () => !(getDrive && getDrive()) && !V.riding;
    function react(c, dt) {
      if (!heroFoot() || c.hid) return false;
      const d = Math.hypot(P.pos.x - c.x, P.pos.z - c.z);
      if (d < 3.5) {
        face(c, Math.atan2(P.pos.x - c.x, P.pos.z - c.z), dt);
        if (c.react <= 0) { say(c.root, c.bh || 2.4, c.line); c.react = 8; }
        return true;
      }
      return false;
    }
    function fleeMoun(c, dt) {
      if (!heroFoot() || P.speed < 5) return false;
      const dx = c.x - P.pos.x, dz = c.z - P.pos.z, d = Math.hypot(dx, dz);
      if (d > 6) return false;
      let tx = c.x + dx / d * 6, tz = c.z + dz / d * 6;
      if (c.cx != null) { const r = Math.hypot(tx - c.cx, tz - c.cz), m = (c.R || 8); if (r > m) { tx = c.cx + (tx - c.cx) / r * m; tz = c.cz + (tz - c.cz) / r * m; } }
      steer(c, tx, tz, 3.2, dt, 6); c.flee = 1; return true;
    }
    function goal(c, g, speed, dt) { // file de points (c.route) puis orientation finale
      if (!c.route || c.goal !== g) { c.goal = g; c.route = c.ring ? ringPath(c.ring, c, g) : [g]; }
      const r = c.route[0];
      if (steer(c, r.x, r.z, speed, dt, 3.5)) { if (c.route.length > 1) c.route.shift(); else { if (r.a != null) face(c, r.a, dt); return true; } }
      return false;
    }
    function animKsaar(c, dt, act) {
      const s = gait2(c, dt, 0.55), A = c.P;
      let al = -s * 0.6, ar = s * 0.6;
      if (act === 'hammer') ar = -1.6 + Math.max(0, Math.sin(c.t * 7)) * 1.3;
      if (act === 'hang') { al = -2.4 + Math.sin(c.t * 2) * 0.3; ar = -2.4 + Math.cos(c.t * 2) * 0.3; }
      if (act === 'talk') { ar = -0.6 + Math.sin(c.t * 3) * 0.4; }
      A.armL.rotation.x += (al - A.armL.rotation.x) * Math.min(1, dt * 10); A.armR.rotation.x += (ar - A.armR.rotation.x) * Math.min(1, dt * 10);
      A.tool.visible = act === 'hammer';
      A.body.position.y = c.st === 'move' ? Math.abs(Math.sin(c.ph)) * 0.05 : Math.sin(c.t * 1.5) * 0.01;
    }
    function animMoun(c, dt, act) {
      const s = gait2(c, dt, 0.7); c.P.body.position.y = c.st === 'move' ? Math.abs(s) * 0.06 : 0;
      c.P.body.rotation.x = act === 'dig' ? 0.35 + Math.sin(c.t * 9) * 0.08 : 0;
      c.P.body.rotation.z = c.st === 'move' ? s * 0.12 : 0;
    }
    function animVeil(c, dt, chant) {
      c.root.position.y = 0.35 + Math.sin(c.t * 1.6 + c.ph) * 0.12;
      const k = chant ? 1.25 + Math.sin(c.t * 6) * 0.25 : 1 + Math.sin(c.t * 2) * 0.06;
      c.P.core.scale.setScalar(k); c.P.core.rotation.y += dt * (chant ? 3 : 0.8); c.P.shards.rotation.y += dt * (chant ? 2.4 : 0.9);
    }
    function sixGait(c, dt, rate) {
      c.ph += dt * (c.st === 'move' ? c.sp * (rate || 3) : 0);
      for (let i = 0; i < 6; i++) { const L = c.P['l' + i]; if (!L) break; const grp = (i === 0 || i === 3 || i === 4) ? 0 : PI; const tgt = c.st === 'move' ? Math.sin(c.ph + grp) * 0.5 : 0; L.rotation.x += (tgt - L.rotation.x) * Math.min(1, dt * 12); }
      c.P.body.position.y = c.st === 'move' ? Math.abs(Math.sin(c.ph * 2)) * 0.03 : 0;
    }
    const visD = () => (LY.gfx.pedDist || 65) * 1.3;
    function cull(c, extra) { const d = Math.hypot(c.x - P.pos.x, c.z - P.pos.z); const v = !c.hid && d < visD() * (extra || 1); c.root.visible = v; return v; }
    function commit(c) { c.root.position.x = c.x; c.root.position.z = c.z; if (!c.float && !c.flyer) c.root.position.y = c.y || 0; c.root.rotation.y = c.h; }

    function updLY10(dt, h) {
      const rt = routine(h);
      night = h >= 20 || h < 6;
      // village Ksaar
      const KSs = sites.ksaar;
      if (KSs) {
        KSs.light.intensity = rt === 'fire' || night ? 1.6 + Math.sin(T * 9) * 0.25 : 0.4;
        KSs.fire.scale.y = 1 + Math.sin(T * 11) * 0.12; KSs.coals.visible = rt === 'work';
        KSs.people.forEach((c, i) => {
          c.t += dt; c.react -= dt; c.ring = KSs;
          if (react(c, dt)) { animKsaar(c, dt, 'talk'); commit(c); cull(c); return; }
          let act = null;
          if (rt === 'home') { if (!c.hid && goal(c, c.home, c.sp0, dt)) c.hid = true; }
          else {
            if (c.hid) { c.hid = false; c.x = c.home.x; c.z = c.home.z; c.h = c.home.a; c.goal = null; }
            if (rt === 'work') { if (goal(c, c.work, c.sp0, dt)) act = c.wtype === 'forge' ? 'hammer' : 'hang'; }
            else { const a = i * TAU / KSs.people.length, R = rt === 'fire' ? 3.4 : 5.5; c.seat = c.seat && c.seat.rt === rt ? c.seat : { rt, x: KSs.x + Math.cos(a) * R, z: KSs.z + Math.sin(a) * R, a: Math.atan2(-Math.cos(a), -Math.sin(a)) }; if (goal(c, c.seat, c.sp0, dt)) act = rt === 'meet' ? 'talk' : null; }
          }
          animKsaar(c, dt, act); commit(c); cull(c);
        });
      }
      // colonie Moûn + quartier
      const mounUpd = (c, S) => {
        c.t += dt; c.react -= dt;
        if (fleeMoun(c, dt)) { animMoun(c, dt); commit(c); cull(c); return; }
        if (react(c, dt)) { animMoun(c, dt); commit(c); cull(c); return; }
        let act = null;
        if (rt === 'home') { if (!c.hid && steer(c, c.home.x, c.home.z, c.sp0, dt)) c.hid = true; }
        else {
          if (c.hid) { c.hid = false; c.x = c.home.x; c.z = c.home.z; c.h = c.home.a; }
          if (!c.tgt || c.tw <= 0 && steer(c, c.tgt.x, c.tgt.z, 0, 0)) {
            c.tw = 0;
            const a = rnd() * TAU, r = (c.minR || 0) + rnd() * (c.R - (c.minR || 0)); c.tgt = { x: c.cx + Math.cos(a) * r, z: c.cz + Math.sin(a) * r };
          }
          if (c.tw > 0) { c.tw -= dt; act = 'dig'; c.st = 'idle'; c.sp = 0; }
          else if (steer(c, c.tgt.x, c.tgt.z, c.sp0, dt, 4)) { c.tw = 2 + rnd() * 3; c.tgt = null; }
        }
        animMoun(c, dt, act); commit(c); cull(c);
      };
      if (sites.moun) sites.moun.people.forEach((c) => mounUpd(c, sites.moun));
      // Veilleurs (cercle + jardin)
      const veilUpd = (c) => {
        c.t += dt; c.react -= dt;
        if (react(c, dt)) { animVeil(c, dt, false); commit(c); cull(c); return; }
        c.cw = (c.cw || 0) - dt;
        const chant = c.cw > 0;
        if (chant) face(c, Math.atan2(c.cx - c.x, c.cz - c.z), dt);
        else {
          if (c.cw < -(night ? 6 : 12)) c.cw = 4;
          const na = c.ang + c.dir * 0.35; const tx = c.cx + Math.cos(na) * c.R, tz = c.cz + Math.sin(na) * c.R;
          steer(c, tx, tz, 0.9, dt, 2.5); c.ang = Math.atan2(c.z - c.cz, c.x - c.cx);
        }
        animVeil(c, dt, chant); commit(c); cull(c);
      };
      if (sites.veil) { sites.veil.people.forEach(veilUpd); sites.veil.rune.visible = night || sites.veil.people.some((c) => c.cw > 0); }
      // quartiers en ville
      for (const c of city) {
        if (c.kind === 'Veilleur') { veilUpd(c); continue; }
        if (c.kind === 'Moûn') {
          if (c.shop) { // clients du marché : vont d'étal en étal
            c.t += dt; c.react -= dt;
            if (!(fleeMoun(c, dt) || react(c, dt))) {
              if (c.tw > 0) { c.tw -= dt; c.st = 'idle'; c.sp = 0; face(c, -PI / 2, dt); }
              else if (steer(c, c.shop[c.si].x, c.shop[c.si].z, c.sp0, dt, 4)) { c.tw = 3 + rnd() * 3; c.si = (c.si + 1) % c.shop.length; }
            }
            animMoun(c, dt, null); commit(c); cull(c);
          } else mounUpd(c);
          continue;
        }
        // marchand Ksaar : derrière son étal, parle aux passants
        c.t += dt; c.react -= dt;
        if (!react(c, dt)) { if (goal(c, c.post, c.sp0, dt)) face(c, c.post.a, dt); }
        animKsaar(c, dt, rt === 'home' ? null : 'talk'); commit(c); cull(c);
      }
      // colons humains
      for (const o of colonists) {
        const c = o.ch; let st = 'idle';
        const d = Math.hypot(P.pos.x - o.x, P.pos.z - o.z);
        if (heroFoot() && d < 3.5) { face(o, Math.atan2(P.pos.x - o.x, P.pos.z - o.z), dt); if (!(o.react > 0)) { say(c.root, o.bh, o.line); o.react = 8; } }
        else if (o.wait > 0) o.wait -= dt;
        else { const p = o.pts[o.k]; if (steer(o, p.x, p.z, o.sp0, dt, 4)) { o.k = (o.k + o.dir + 4) % 4; if (rnd() < 0.3) o.wait = 2 + rnd() * 2; } st = o.st; }
        o.react = (o.react || 0) - dt;
        o.st = st; c.root.position.set(o.x, 0, o.z); c.root.rotation.y = o.h;
        const v = d < visD(); c.root.visible = v; if (v) LY.animate(c, dt, st, o.sp0, T);
      }
      // troupeau
      if (herd.length) {
        const pi = Math.floor(((h + 24 - 5) % 24) / 6) % pastures.length, pa = pastures[pi];
        const hd = Math.hypot(P.pos.x - herd[0].x, P.pos.z - herd[0].z);
        for (const c of herd) {
          c.t += dt;
          const dx = c.x - P.pos.x, dz = c.z - P.pos.z, d = Math.hypot(dx, dz);
          if (heroFoot() && d < 14 || V.riding && d < 8) { c.scare = 3; c.sx = dx / (d || 1); c.sz = dz / (d || 1); }
          let grazing = false;
          if (c.scare > 0) { c.scare -= dt; steer(c, c.x + c.sx * 10, c.z + c.sz * 10, 7, dt, 5); }
          else {
            const tx = pa.x + c.ox, tz = pa.z + c.oz;
            if (Math.hypot(tx - c.x, tz - c.z) > 1.5) steer(c, tx, tz, 2.2, dt, 2.5);
            else { c.graze -= dt; grazing = true; c.st = 'idle'; c.sp = 0; if (c.graze < -6) { c.graze = 3 + rnd() * 4; c.ox += rr(-2, 2); c.oz += rr(-2, 2); const r = Math.hypot(c.ox, c.oz); if (r > 10) { c.ox *= 8 / r; c.oz *= 8 / r; } } }
          }
          // pas dans les obstacles : on retient la position précédente si collision
          sixGait(c, dt, 3);
          const gz = grazing && c.graze < 0 ? 1.35 : c.st === 'move' && c.sp > 4 ? -0.3 : 0.1;
          c.P.neck.rotation.x += (gz - c.P.neck.rotation.x) * Math.min(1, dt * 3); c.P.head.rotation.x = -c.P.neck.rotation.x * 0.55;
          commit(c); cull(c, 1.6);
        }
        void hd;
      }
      // monture
      if (mount) {
        mount.t += dt;
        if (!V.riding) { if (goal(mount, mount.post, 1.4, dt)) face(mount, mount.post.a, dt); }
        sixGait(mount, dt, 2.6);
        mount.P.neck.rotation.x += ((V.riding ? -0.1 : 0.2) - mount.P.neck.rotation.x) * Math.min(1, dt * 3); mount.P.head.rotation.x = -mount.P.neck.rotation.x * 0.55;
        commit(mount); mount.root.visible = V.riding || Math.hypot(mount.x - P.pos.x, mount.z - P.pos.z) < visD() * 1.4;
      }
      // voiliers
      for (const c of flyers) {
        c.t += dt; const pa = c.a; c.a += c.w * dt * (18 / c.R);
        c.x = c.cx + Math.cos(c.a) * c.R; c.z = c.cz + Math.sin(c.a) * c.R;
        c.h = Math.atan2(-Math.sin(c.a) * Math.sign(c.w), Math.cos(c.a) * Math.sign(c.w)); void pa;
        c.st = 'move'; c.sp = 4;
        c.root.position.y = c.y + Math.sin(c.t * 0.5) * 1.5;
        const f = Math.sin(c.t * 2.2) * 0.35; c.P.wL.rotation.z = f; c.P.wR.rotation.z = -f; c.P.body.rotation.z = -Math.sign(c.w) * 0.25;
        commit(c); cull(c, 2.2);
      }
      // tamboureurs
      for (const c of drummers) {
        c.t += dt; c.tt -= dt;
        if (c.ph2 === 'under') { c.hid = true; c.st = 'idle'; if (c.tt <= 0) { const a = rnd() * TAU; c.x = c.cx + Math.cos(a) * 3; c.z = c.cz + Math.sin(a) * 3; c.h = rnd() * TAU; c.ph2 = 'emerge'; c.tt = 1.5; c.hid = false; c.y = -1.1; } }
        else if (c.ph2 === 'emerge') { c.y = Math.min(0, c.y + dt * 0.8); c.st = 'idle'; if (c.tt <= 0) { c.ph2 = 'walk'; c.tt = 6; const a = rnd() * TAU; c.wx = c.cx + Math.cos(a) * 5; c.wz = c.cz + Math.sin(a) * 5; } }
        else if (c.ph2 === 'walk') { c.y = 0; if (steer(c, c.wx, c.wz, 0.9, dt, 1.6) || c.tt <= 0) { c.ph2 = 'drum'; c.tt = 4; c.st = 'idle'; c.sp = 0; } }
        else if (c.ph2 === 'drum') { c.st = 'idle'; c.sp = 0; c.P.body.scale.y = 1 + Math.max(0, Math.sin(c.t * 14)) * 0.08; if (c.tt <= 0) { c.ph2 = 'burrow'; c.tt = 1.5; c.P.body.scale.y = 1; } }
        else if (c.ph2 === 'burrow') { c.st = 'idle'; c.y -= dt * 0.8; if (c.tt <= 0) { c.ph2 = 'under'; c.tt = 5 + rnd() * 4; } }
        c.ph += dt * (c.st === 'move' ? 5 : 0);
        for (let i = 0; i < 4; i++) c.P['l' + i].rotation.x = c.st === 'move' ? Math.sin(c.ph + (i % 3 ? PI : 0)) * 0.4 : 0;
        commit(c); cull(c, 1.4);
      }
      // crabes : avancent le long du rivage puis font demi-tour sur place
      for (const c of crabs) {
        c.t += dt; c.tt -= dt;
        if (c.tt <= 0 && c.st !== 'turn') { c.tt = 4 + rnd() * 4; if (rnd() < 0.35) c.dir = -c.dir; }
        const na = c.a + c.dir * 0.12, R = c.R0 + 1.5 + Math.sin(c.t * 0.3 + c.ph) * 1.2;
        steer(c, LAKE.x + Math.cos(na) * R, LAKE.z + Math.sin(na) * R, 0.6, dt, 2.5);
        c.a = Math.atan2(c.z - LAKE.z, c.x - LAKE.x);
        c.P.lamp.scale.setScalar(night ? 1.25 + Math.sin(c.t * 4) * 0.1 : 0.9);
        c.P.body.position.y = c.st === 'move' ? Math.abs(Math.sin(c.t * 12)) * 0.02 : 0;
        commit(c); cull(c);
      }
      // ailes-braises (nuit)
      for (const c of embers) {
        c.t += dt; c.hid = !night;
        c.a += c.w * dt * (20 / c.R); c.x = c.cx + Math.cos(c.a) * c.R; c.z = c.cz + Math.sin(c.a) * c.R;
        c.h = Math.atan2(-Math.sin(c.a), Math.cos(c.a)); c.st = 'move'; c.sp = 6;
        c.root.position.y = c.y + Math.sin(c.t * 0.8 + c.ph) * 2;
        const f = Math.sin(c.t * 9 + c.ph) * 0.6; c.P.wL.rotation.z = f; c.P.wR.rotation.z = -f;
        commit(c); cull(c, 2.2);
      }
      // colosse
      {
        const c = colosse; c.t += dt;
        const tz = c.dirZ > 0 ? c.z1 : c.z0;
        if (steer(c, OX + 675, tz, 1.6, dt, 0.35)) c.dirZ = -c.dirZ;
        c.ph += dt * (c.st === 'move' ? 0.55 : 0);
        for (let i = 0; i < 4; i++) { const tg = c.st === 'move' ? Math.sin(c.ph + (i === 0 || i === 3 ? 0 : PI)) * 0.22 : 0; c.P['l' + i].rotation.x += (tg - c.P['l' + i].rotation.x) * Math.min(1, dt * 4); }
        c.P.body.position.y = c.st === 'move' ? Math.abs(Math.sin(c.ph)) * 0.4 : 0;
        commit(c); c.root.visible = Math.hypot(c.x - P.pos.x, c.z - P.pos.z) < 900;
      }
      // lucioles
      if (flies) {
        flies.visible = night;
        if (night) { const a = flies.geometry.attributes.position.array; flies.base.forEach((b, i) => { a[i * 3] = b.x + Math.sin(T * 0.7 + b.p) * 1.2; a[i * 3 + 1] = b.y + Math.sin(T * 1.3 + b.p * 2) * 0.5; a[i * 3 + 2] = b.z + Math.cos(T * 0.6 + b.p) * 1.2; }); flies.geometry.attributes.position.needsUpdate = true; flies.material.opacity = 0.6 + Math.sin(T * 3) * 0.3; }
      }
      photoT = nearestUnseen();
    }

    /* ---------- Couche terrestre : rythmes horaires, parapluies, réactions des passants ---------- */
    const umbG = geo((B) => { put(B, new THREE.ConeGeometry(0.62, 0.28, SEG + 2, 1, true), 0x8a3a1e, M(0, 2.25, 0.06)); rod(B, [0, 1.25, 0.06], [0, 2.38, 0.06], 0.012, 0x2a1a10, 4); });
    const umbMats = [0xc94f2c, 0xd8a040, 0x6a2a14, 0xb8643a].map((cc) => new THREE.MeshPhongMaterial({ color: cc, shininess: 30, side: THREE.DoubleSide }));
    function updEarth(dt, h) {
      const peds = (life && life.peds) || [], rain = (life && life.rain) || 0, drv = getDrive && getDrive();
      const rush = (h >= 7 && h < 9) || (h >= 17 && h < 19), lunch = h >= 12 && h < 14;
      const wanted = (LY.wanted && LY.wanted.level) || 0;
      peds.forEach((p, i) => {
        if (!p || !p.c) return;
        if (p.id === -1) return; const um = p.id === undefined && i % 5 < 3;   // les habitants tiennent le leur (js/habitants-vie.js)
        if (rain > 0.3 && um && !p.umb) { p.umb = new THREE.Mesh(umbG, umbMats[i % 4]); p.c.root.add(p.umb); }
        if (p.umb) p.umb.visible = rain > 0.3 && um;
        p.mul = rush ? 1.25 : lunch ? 0.85 : 1;
        if (rain > 0.3 && !um) p.mul = 1.4;
        if (life.mt && life.mt.wind > 0.6) p.mul *= 1 + life.mt.wind * 0.5;
        p.talk = (p.talk || 0) - dt;
        if (!p.c.root.visible) return;
        const dx = p.pos.x - P.pos.x, dz = p.pos.z - P.pos.z, d = Math.hypot(dx, dz);
        if (wanted >= 1 && d < 12 && !(p.flee > 0)) { p.flee = 3; p.fx = dx / (d || 1); p.fz = dz / (d || 1); if (p.talk <= 0) { say(p.c.root, 2.2, 'Au secours !'); p.talk = 6; } return; }
        if (drv && drv.pos && !(p.flee > 0)) {
          const vx = p.pos.x - drv.pos.x, vz = p.pos.z - drv.pos.z, vd = Math.hypot(vx, vz), vs = Math.abs(drv.speed || 0);
          if (vs > 8 && vd < 7) { p.flee = 1.6; p.fx = vx / (vd || 1); p.fz = vz / (vd || 1); if (p.talk <= 0) { say(p.c.root, 2.2, 'Attention !'); p.talk = 5; } return; }
        }
        if (!drv && d < 3.2 && p.talk <= 0 && !(performance.now() - life.salut < 3500)) { life.salut = performance.now(); say(p.c.root, 2.2, P.speed > 5 ? 'Hé, doucement !' : ['Bonjour !', 'Belle journée.', 'Salut !', 'Bonsoir !'][(i + (h >= 18 ? 3 : 0)) % 4 === 3 && h < 18 ? 0 : (h >= 18 ? 3 : i % 3)]); p.talk = 9; }
        // petites pauses (vitrine, téléphone)
        if (p.id === undefined && !p.cr && p.q && !p.q.length && !(p.wait > 0) && !(p.flee > 0) && ((i * 7919 + Math.floor(T * 0.25)) % 97) === 0 && p.lastPause !== Math.floor(T * 0.25)) { p.wait = 2 + (i % 3); p.lastPause = Math.floor(T * 0.25); }
      });
    }

    let T = 0;
    V.update = function (dt, t) {
      T = t == null ? T + dt : t;
      const h = hourNow();
      VG.visible = ly10.active;
      if (V.riding && !ly10.active) V.riding = false;
      if (ly10.active) updLY10(dt, h); else { updEarth(dt, h); photoT = null; }
      updBubbles(dt);
    };
    V.step = function (sec) { for (let s = 0; s < sec; s += 0.05) V.update(0.05, T + 0.05); };
    V.bestiary = bestiary;
    V.snap = snap;
    V.mount = () => mount;
    V.mountUp = mountUp; V.dismount = dismount;
    V.sites = sites; V.colliders = colliders; V.creatures = cre; V.colonists = colonists;
    V.find = (name) => (seen[name] || []).find((c) => !c.hid) || null;
    V.photoTarget = () => photoT && photoT.name;
    V.reset = () => { got = {}; try { localStorage.removeItem('ly10.bestiaire'); } catch (e) { /* rien */ } };
    V.snapshot = () => cre.map((c) => [c.x.toFixed(3), c.z.toFixed(3), c.h.toFixed(3)].join(',')).join(';');
    LY.vie = V;
    return V;
  };
})();
