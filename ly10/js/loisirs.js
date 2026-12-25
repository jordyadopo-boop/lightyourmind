/* LY10 — Loisirs et sensations (étape 12 nonies)
   Parachute, saut de base, combinaison ailée, deltaplane / parapente, cascades à score,
   fête foraine (grande roue, montagnes russes, stands), bowling, arcade, golf, tennis,
   billard, fléchettes, pêche, karting, arène anti-gravité et course de drones sur LY10,
   événements de rue aléatoires. Tout est déterministe (LCG), formes sculptées, palette chaude. */
(function () {
  'use strict';
  LY.makeLoisirs = function (ctx) {
    const { scene, W, P, avia, eau, ly10, zones, hero, getMis, toast, isTouch, camera } = ctx;
    const V3 = THREE.Vector3, PI = Math.PI;
    const $ = (id) => document.getElementById(id);
    const sfx = (n) => LY.sfx && LY.sfx(n);
    const C = (h) => new THREE.Color(h);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const LOD = clamp((LY.gfx && LY.gfx.lod) | 0, 0, 3);
    const SEG = [6, 8, 12, 16][LOD];
    let seed = 40961; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const QZ = W.quayZ, OX = (LY.ly10 && LY.ly10.OX) || 0, OZ = (LY.ly10 && LY.ly10.OZ) || -2700;
    const TG = new THREE.Group(), LG = new THREE.Group(); scene.add(TG, LG); (LY.decorLoin = LY.decorLoin || []).push(TG, LG); LG.visible = false;

    /* ---------- Outils de modelage (normales lissées, comme vehicles.js) ---------- */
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
    const ext = (pts, depth, bev) => {
      const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
      return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: !!bev && LOD > 0, bevelSize: bev || 0, bevelThickness: bev || 0, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -depth / 2);
    };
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
    // guichet sculpté : comptoir arrondi + auvent rayé bombé + enseigne (face à +z tourné de ry)
    function booth(grp, x, z, ry, col, txt) {
      const B = new LY.Builder(), G = new LY.Builder(), m = M(x, 0, z, 0, ry, 0);
      const sub = (g, c) => put(B, g, c, m);
      sub(lathe([[0, 0], [1.25, 0], [1.3, 0.1], [1.2, 1.0], [1.35, 1.05], [1.35, 1.12], [0, 1.12]], SEG + 2).scale(1, 1, 0.45), C(0x6a3a26));
      for (const sx of [-1.35, 1.35]) sub(new THREE.CylinderGeometry(0.07, 0.09, 2.7, 6).translate(sx, 1.35, -0.6), C(0x3a2418));
      const aw = new THREE.CylinderGeometry(0.9, 0.9, 3.1, 12, 1, true, -PI / 2, PI).rotateZ(PI / 2).scale(1, 0.45, 1.2).translate(0, 2.7, -0.15);
      sub(aw, C(col));
      for (let i = -1; i <= 1; i += 2) sub(new THREE.CylinderGeometry(0.905, 0.905, 0.4, 12, 1, true, -PI / 2, PI).rotateZ(PI / 2).scale(1, 0.452, 1.205).translate(i * 0.75, 2.7, -0.15), C(0xf2dcb0));
      put(G, new THREE.TorusGeometry(0.12, 0.04, 6, 10).translate(0, 3.25, 0.5), C(0xffc86b), m);
      mk(B, grp); mk(G, grp, true);
      const s = sign(grp, txt, 2.6, 0.5, 0, 3.55, 0.45, 0); s.position.applyMatrix4(m); s.rotation.y = ry;
    }
    const flags = () => { const mi = getMis(); if (!mi) return {}; return (mi.flags.loisirs = mi.flags.loisirs || {}); };
    const pay = (d) => { const mi = getMis(); return mi ? mi.pay(d) : d >= 0; };
    const save = () => { const mi = getMis(); if (mi && mi.save) mi.save(); };
    const best = (k, v, lower) => { const f = flags(); const o = f[k]; if (o == null || (lower ? v < o : v > o)) { f[k] = v; save(); return true; } return false; };
    const fmt = (t) => Math.floor(t / 60) + ':' + ('0' + (t % 60).toFixed(1)).slice(-4);

    /* ---------- HUD ---------- */
    const st = document.createElement('style');
    st.textContent = '#lois{position:absolute;left:50%;top:calc(var(--st,0px) + 92px);transform:translateX(-50%);padding:5px 16px;border-radius:14px;background:rgba(40,20,12,.72);border:1px solid rgba(255,190,110,.45);color:#ffd27a;font:600 18px Jost,sans-serif;display:none;pointer-events:none;white-space:nowrap;text-align:center;z-index:6}' +
      'body.touch.lois-fly #hud.on ~ #bDown,body.touch.lois-fly #hud.on ~ #bJump{display:grid!important}' +
      '#lois.on{display:block}#lois small{display:block;font-size:13px;color:#f0c89a;font-weight:500}' +
      '#lgame{position:absolute;left:50%;bottom:calc(var(--sb,0px) + 120px);transform:translateX(-50%);width:min(70vw,460px);padding:10px 14px 14px;border-radius:16px;background:rgba(40,20,12,.82);border:1px solid rgba(255,190,110,.5);color:#ffd27a;font:600 17px Jost,sans-serif;display:none;z-index:7;text-align:center;touch-action:none}' +
      '#lgame.on{display:block}#lgame .bar{position:relative;height:30px;margin-top:8px;border-radius:15px;background:#3a2016;overflow:hidden}' +
      '#lgame .zone{position:absolute;top:0;bottom:0;background:linear-gradient(90deg,#ff9a3c,#ffd27a,#ff9a3c);opacity:.85}' +
      '#lgame .cur{position:absolute;top:-2px;bottom:-2px;width:6px;margin-left:-3px;background:#fff1d6;border-radius:3px;box-shadow:0 0 8px #ffb347}';
    document.head.appendChild(st);
    const hud = document.createElement('div'); hud.id = 'lois'; document.body.appendChild(hud);
    const gm = document.createElement('div'); gm.id = 'lgame';
    gm.innerHTML = '<div class="t"></div><div class="bar"><div class="zone"></div><div class="cur"></div></div>';
    document.body.appendChild(gm);
    const gmT = gm.querySelector('.t'), gmZ = gm.querySelector('.zone'), gmC = gm.querySelector('.cur');
    const hitTap = (e) => { e.preventDefault(); hitReq = true; };
    gm.addEventListener('touchstart', hitTap, { passive: false }); gm.addEventListener('mousedown', hitTap);
    let hitReq = false;
    const setHud = (a, b) => { hud.innerHTML = a + (b ? '<small>' + b + '</small>' : ''); hud.classList.add('on'); };

    /* ---------- Session ---------- */
    let S = null; // session en cours
    const interactions = [];
    const addIt = (o) => { W.interactions.push(o); interactions.push(o); return o; };
    const onTerre = () => !P.ly10 && !P.ship;
    const free = () => !S && !(ctx.getDrive && ctx.getDrive());

    function groundAt(x, z, y) {
      let g = z < QZ + 0.6 ? 0.01 : -50;
      for (const b of W.near(x, z, 3)) {
        if (!b.on || b.y1 > y + 0.45) continue;
        if (x > b.x0 - 0.12 && x < b.x1 + 0.12 && z > b.z0 - 0.12 && z < b.z1 + 0.12) g = Math.max(g, b.y1);
      }
      return eau.ground(x, z, y + 0.45, g);
    }
    function blocked(x, z, y) {
      for (const b of W.near(x, z, 2)) if (b.on && b.y0 < y + 1.6 && b.y1 > y + 0.5 && x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3) return true;
      return false;
    }
    function bounds() { return P.ly10 ? ly10.bounds : avia.bounds(); }
    function clampPos() {
      const B = bounds();
      P.pos.x = clamp(P.pos.x, B.x0 + 1, B.x1 - 1);
      P.pos.z = clamp(P.pos.z, B.z0 + 1, P.ly10 ? B.z1 - 1 : 140);
    }
    function begin(kind, o) {
      S = Object.assign({ kind, t: 0, score: 0, h: hero.root.rotation.y }, o || {});
      P.dancing = false; P.vel.set(0, 0); P.speed = 0;
      sfx('ui');
      return S;
    }
    function resetPose() {
      hero.root.rotation.order = 'XYZ'; hero.root.rotation.x = 0; hero.root.rotation.z = 0;
      hero.root.position.copy(P.pos);
    }
    function end(msg, reward, wait) {
      const s = S; if (!s) return;
      if (s.cleanup) s.cleanup();
      for (const o of [canopy, delta, para, kart.m, suit, harness, brakes]) o.visible = false;
      gm.classList.remove('on'); hud.classList.remove('on');
      document.body.classList.remove('lois-fly');
      S = null; resetPose(); P.vy = 0;
      if (reward > 0) { pay(reward); sfx('win'); } else if (reward < 0) sfx('fail');
      if (msg) toast(msg + (reward > 0 ? ' +' + reward + ' ₡' : ''), wait || 3.5);
    }

    /* ---------- Voilures (sculptées) ---------- */
    function wingMesh(c1, c2, span, chord, drop) { // aile de parachute : caissons bombés, suspentes jusqu'aux élévateurs du harnais
      const g = new THREE.Group(), B = new LY.Builder(), n = 7;
      for (let i = 0; i < n; i++) {
        const a0 = -0.9 + i * 1.8 / n, a1 = a0 + 1.8 / n;
        const cell = new THREE.CylinderGeometry(span * 0.6, span * 0.6, chord, 3 + LOD, 1, true, a0, a1 - a0).rotateX(PI / 2).rotateY(PI / 2);
        cell.rotateY(PI / 2).rotateZ(PI);
        put(B, cell, i % 2 ? c1 : c2, M(0, 0, 0, PI / 2, 0, 0, 1, 1, 0.25));
      }
      const wm = new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 6 });
      const cm = B.mesh(wm); cm.updateMatrixWorld(true);
      const rc = new THREE.Raycaster(), under = (x, z) => { rc.set(new V3(x, -span * 2, z), new V3(0, 1, 0)); const h = rc.intersectObject(cm, false)[0]; return h ? h.point.y : -span * 0.1; };
      const L = new LY.Builder(), ry = -(drop - 1.64), line = C(0xf2dcb0);
      for (const sx of [-1, -0.7, -0.4, -0.12, 0.12, 0.4, 0.7, 1]) {
        const x = sx * span * 0.5, sg = sx < 0 ? -1 : 1;
        for (const zz of [-1, 0, 1]) { const z = zz * chord * 0.4; rod(L, [x, under(x, z) - 0.02, z], [sg * 0.2, ry, zz * 0.06], 0.006, line, 3); }
      }
      for (const sg of [-1, 1]) { rod(L, [sg * 0.2, ry, -0.06], [sg * 0.2, ry - 0.18, 0], 0.014, C(0x5a3a2a), 4); rod(L, [sg * 0.2, ry, 0.06], [sg * 0.2, ry - 0.18, 0], 0.014, C(0x5a3a2a), 4); }
      g.add(cm, L.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 4 })));
      g.userData.under = under; g.userData.ry = ry;
      g.visible = false; scene.add(g); return g;
    }
    // lignes de frein (bord de fuite → mains) : mises à jour à chaque image
    const brakes = (() => {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
      const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xf2dcb0 })); l.frustumCulled = false; l.visible = false; scene.add(l); return l;
    })();
    const canopy = wingMesh(C(0xe8742a), C(0xffc86b), 4.2, 1.8, 4.4);
    const para = wingMesh(C(0xc94f2c), C(0xf2dcb0), 5.4, 2.0, 5.4);
    const delta = (() => {
      const g = new THREE.Group(), B = new LY.Builder();
      const sh = ext([[0, 2.2], [5, -1.0], [3.5, -1.2], [0, -0.4], [-3.5, -1.2], [-5, -1.0]], 0.05, 0.02);
      put(B, sh, C(0xffb347), M(0, 1.3, 0, -PI / 2, 0, 0, 1, 1, 1));
      put(B, ext([[0, 2.0], [1.2, -0.8], [0, -0.3], [-1.2, -0.8]], 0.06), C(0xc94f2c), M(0, 1.33, 0, -PI / 2, 0, 0));
      rod(B, [0, 1.3, 2.2], [0, 1.3, -0.4], 0.04, C(0x3a2a20)); rod(B, [-4.8, 1.28, -1], [4.8, 1.28, -1], 0.035, C(0x3a2a20));
      rod(B, [0, 1.3, 0.4], [-0.7, 0.2, 0.3], 0.025, C(0x3a2a20)); rod(B, [0, 1.3, 0.4], [0.7, 0.2, 0.3], 0.025, C(0x3a2a20)); rod(B, [-0.7, 0.2, 0.3], [0.7, 0.2, 0.3], 0.03, C(0x3a2a20));
      g.add(B.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 8 })));
      g.visible = false; scene.add(g); return g;
    })();

    // combinaison ailée : membranes bras–corps et entre les jambes, cellules gonflées, bords renforcés ; repère du héros debout (le héros la porte couché)
    const SUIT = { H: [[-1.05, 1.58, 0], [1.05, 1.58, 0]], F: [[-0.5, 0.18, 0], [0.5, 0.18, 0]] };
    const suit = (() => {
      const B = new LY.Builder(), cA = C(0xe8742a), cB = C(0xc94f2c), trim = C(0xf2dcb0), dark = C(0x3a2218);
      const grid = (fn, nu, nv) => {
        const pos = [], idx = [];
        for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...fn(i / nu, j / nv));
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
      };
      const lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      for (const sx of [-1, 1]) {
        const S = [0.2 * sx, 1.46, 0], W = [1.05 * sx, 1.58, 0], Hs = [0.19 * sx, 0.92, 0], A = [0.5 * sx, 0.18, 0], cells = 6;
        for (let k = 0; k < cells; k++) { // cellules : bombées vers le dos (−z), colonnes alternées
          const u0 = k / cells, u1 = (k + 1) / cells;
          put(B, grid((u, v) => { const uu = u0 + (u1 - u0) * u, Lp = lp(S, W, uu), Bp = lp(Hs, A, uu); const p = lp(Lp, Bp, v); p[2] = -0.07 * Math.sin(PI * v) * Math.sin(PI * u) * (1 - 0.3 * uu); return p; }, 3, 5), k % 2 ? cA : cB);
        }
        rod(B, S, W, 0.028, trim, 5); rod(B, W, A, 0.02, trim, 4); rod(B, A, Hs, 0.016, trim, 4);
        for (let k = 1; k < cells; k++) { const u = k / cells; rod(B, lp(S, W, u), lp(Hs, A, u), 0.008, trim, 3); }
        ell(B, W[0], W[1], W[2], 0.06, 0.05, 0.05, dark); // poignet / main gantée
      }
      // membrane entre les jambes (deux colonnes)
      for (const k of [0, 1]) put(B, grid((u, v) => { const x = (k ? 0 : -0.5) + u * 0.5, p = [x * (1 - 0.0), 0.92 + (0.18 - 0.92) * v * (Math.abs(x) / 0.5), 0]; p[2] = -0.05 * Math.sin(PI * v) * Math.sin(PI * u); return p; }, 4, 4), k ? cB : cA);
      rod(B, [-0.5, 0.18, 0], [0, 0.92, 0], 0.016, trim, 4); rod(B, [0.5, 0.18, 0], [0, 0.92, 0], 0.016, trim, 4); rod(B, [-0.5, 0.18, 0], [0.5, 0.18, 0], 0.016, trim, 4);
      // capuche / casque et sac
      ell(B, 0, 1.74, 0.02, 0.15, 0.16, 0.17, cA); ell(B, 0, 1.6, -0.18, 0.2, 0.3, 0.1, cB);
      const m = B.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 6 }));
      m.visible = false; m.frustumCulled = false; return m;
    })();
    // harnais de parachute : assise, sangles, sac et élévateurs (porté par le héros, repère debout)
    const harness = (() => {
      const B = new LY.Builder(), br = C(0x5a3a2a), cr = C(0xc94f2c), st = C(0x2a1a14), mt = C(0xcfd0c8);
      put(B, new THREE.BoxGeometry(0.46, 0.06, 0.4), st, M(0, 0.84, 0.04));
      put(B, new THREE.BoxGeometry(0.4, 0.5, 0.15), cr, M(0, 1.22, -0.2)); put(B, new THREE.BoxGeometry(0.34, 0.06, 0.16), br, M(0, 1.5, -0.2));
      for (const sx of [-1, 1]) {
        rod(B, [sx * 0.2, 0.86, 0.2], [sx * 0.2, 0.98, -0.1], 0.022, br, 4); // sangle de cuisse
        rod(B, [sx * 0.19, 0.88, 0.1], [sx * 0.16, 1.5, 0.12], 0.02, br, 4); // bretelle
        rod(B, [sx * 0.16, 1.5, 0.12], [sx * 0.2, 1.52, -0.02], 0.02, br, 4);
        rod(B, [sx * 0.2, 1.52, -0.02], [sx * 0.2, 1.62, 0], 0.016, br, 4);
        put(B, new THREE.TorusGeometry(0.035, 0.008, 4, 8), mt, M(sx * 0.2, 1.64, 0, PI / 2, 0, 0));
      }
      rod(B, [-0.2, 1.1, 0.12], [0.2, 1.1, 0.12], 0.018, br, 4); // sangle de poitrine
      const m = B.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 8 })); m.visible = false; return m;
    })();
    /* ---------- Kart sculpté ---------- */
    function kartGeo(col) {
      const B = new LY.Builder();
      put(B, ext([[-0.95, 0.12], [0.85, 0.12], [1.05, 0.22], [0.9, 0.3], [0.2, 0.34], [-0.7, 0.36], [-0.98, 0.28]], 1.05, 0.04), C(col), M(0, 0.06, 0, 0, -PI / 2, 0));
      put(B, lathe([[0, 0], [0.32, 0.02], [0.36, 0.25], [0.3, 0.55], [0, 0.6]], SEG), C(0x2a1a14), M(0, 0.3, -0.35, -0.35, 0, 0, 1, 1, 0.8));
      put(B, new THREE.TorusGeometry(0.17, 0.025, 6, 12), C(0x2a1a14), M(0, 0.62, 0.38, -1.0, 0, 0));
      rod(B, [0, 0.36, 0.55], [0, 0.6, 0.4], 0.025, C(0x3a2a20), 5);
      put(B, new THREE.CylinderGeometry(0.06, 0.06, 1.25, 8).rotateZ(PI / 2), C(0xffc86b), M(0, 0.2, 1.08, 0, 0, 0));
      for (const [sx, sz, r] of [[-0.58, 0.68, 0.17], [0.58, 0.68, 0.17], [-0.6, -0.68, 0.2], [0.6, -0.68, 0.2]]) {
        put(B, new THREE.CylinderGeometry(r, r, 0.22, SEG + 2).rotateZ(PI / 2), C(0x1e1612), M(sx, r, sz));
        put(B, new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.235, SEG).rotateZ(PI / 2), C(0xe8cfa8), M(sx, r, sz));
      }
      put(B, ext([[-0.7, 0], [0.7, 0], [0.6, 0.12], [-0.6, 0.12]], 0.18), C(col), M(0, 0.55, -1.0));
      return B;
    }
    const kart = { m: new THREE.Mesh(), rival: null };
    kart.m = kartGeo(0xe8742a).mesh(MAT); kart.m.castShadow = LOD > 0; kart.m.visible = false; scene.add(kart.m);

    /* ---------- Drone sculpté ---------- */
    const drone = (() => {
      const g = new THREE.Group(), B = new LY.Builder();
      ell(B, 0, 0, 0, 0.32, 0.12, 0.42, C(0xc94f2c));
      ell(B, 0, 0.08, 0.1, 0.16, 0.08, 0.2, C(0xffc86b));
      const props = [];
      for (const [sx, sz] of [[-0.55, 0.5], [0.55, 0.5], [-0.55, -0.5], [0.55, -0.5]]) {
        rod(B, [0, 0, 0], [sx, 0.02, sz], 0.035, C(0x3a2a20), 5);
        put(B, lathe([[0, -0.06], [0.08, -0.05], [0.09, 0.05], [0, 0.07]], SEG), C(0x2a1a14), M(sx, 0.02, sz));
        put(B, new THREE.TorusGeometry(0.26, 0.02, 4, 16).rotateX(PI / 2), C(0xffb347), M(sx, 0.06, sz));
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.06), new THREE.MeshBasicMaterial({ color: 0xf2dcb0, side: THREE.DoubleSide }));
        p.rotation.x = -PI / 2; p.position.set(sx, 0.09, sz); g.add(p); props.push(p);
      }
      const gl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd27a })); gl.position.set(0, 0, 0.43); g.add(gl);
      g.add(B.mesh(MAT)); g.visible = false; g.userData.props = props; scene.add(g); return g;
    })();

    /* ---------- Anneaux de parcours (torus lumineux) ---------- */
    const ringG = new THREE.TorusGeometry(3, 0.22, 6, 24), ringM = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85 });
    const ringDone = new THREE.MeshBasicMaterial({ color: 0x7a5a3a, transparent: true, opacity: 0.35 });
    function rings(grp, pts, r) {
      return pts.map(([x, y, z, yaw]) => {
        const m = new THREE.Mesh(ringG, ringM); m.position.set(x, y, z); m.rotation.y = yaw || 0; m.scale.setScalar((r || 3) / 3); grp.add(m);
        return { m, x, y, z, r: r || 3, done: false };
      });
    }
    function ringPass(list, x, y, z) {
      for (const g of list) {
        if (g.done) continue;
        if (Math.hypot(x - g.x, y - g.y, z - g.z) < g.r) { g.done = true; g.m.material = ringDone; sfx('ui'); return true; }
      }
      return false;
    }
    const ringReset = (list) => list.forEach((g) => { g.done = false; g.m.material = ringM; });

    /* ===================== TERRE : constructions ===================== */
    // -- Fête foraine (x -300..-200, z 2..30)
    const fair = { wheel: null, gond: [], coaster: null, car: null, ang: 0 };
    {
      const WX = -270, WZ = 24, WY = 10.5, WR = 9;
      const B = new LY.Builder();
      for (const sz of [-1.1, 1.1]) { rod(B, [WX - 5, 0, WZ + sz * 1.6], [WX, WY, WZ + sz], 0.22, C(0x8a4a2a)); rod(B, [WX + 5, 0, WZ + sz * 1.6], [WX, WY, WZ + sz], 0.22, C(0x8a4a2a)); }
      put(B, new THREE.CylinderGeometry(0.5, 0.5, 2.6, SEG).rotateX(PI / 2), C(0xffc86b), M(WX, WY, WZ));
      put(B, lathe([[0, 0], [2.8, 0], [2.6, 0.5], [0, 0.6]], SEG + 4), C(0x6a3a26), M(WX, 0, WZ));
      mk(B);
      const wb = new LY.Builder();
      for (const sz of [-0.8, 0.8]) put(wb, new THREE.TorusGeometry(WR, 0.16, 6, 20 + LOD * 10), C(0xe8742a), M(0, 0, sz));
      for (let i = 0; i < 8; i++) { const a = i * PI / 4; for (const sz of [-0.8, 0.8]) rod(wb, [0, 0, sz], [Math.cos(a) * WR, Math.sin(a) * WR, sz], 0.07, C(0xf2dcb0), 5); }
      const wg = new LY.Builder();
      for (let i = 0; i < 24; i++) { const a = i * PI / 12; put(wg, new THREE.SphereGeometry(0.12, 5, 4), C(i % 2 ? 0xffd27a : 0xff9a3c), M(Math.cos(a) * WR, Math.sin(a) * WR, 0.95)); }
      const wheel = new THREE.Group(); wheel.position.set(WX, WY, WZ); wheel.add(wb.mesh(MAT), wg.mesh(GLOW)); TG.add(wheel); fair.wheel = wheel;
      const gB = new LY.Builder(); // nacelle : coque tournée + toit en dôme
      put(gB, lathe([[0, -1.2], [0.7, -1.15], [0.85, -0.7], [0.8, -0.35], [0, -0.35]], SEG + 2), C(0xc94f2c));
      put(gB, lathe([[0, 0.55], [0.85, 0.15], [0.9, 0.05], [0, 0.05]], SEG + 2), C(0xffc86b));
      rod(gB, [0, 0.05, 0], [0, 0.3, 0], 0.05, C(0x3a2a20)); rod(gB, [-0.6, -0.4, 0], [-0.6, 0.1, 0], 0.03, C(0x3a2a20)); rod(gB, [0.6, -0.4, 0], [0.6, 0.1, 0], 0.03, C(0x3a2a20));
      const gGeo = gB.mesh(MAT).geometry;
      for (let i = 0; i < 8; i++) { const g = new THREE.Mesh(gGeo, MAT); g.castShadow = LOD > 1; TG.add(g); fair.gond.push(g); }
      for (const sx of [-5, 5]) W.addCollider({ x0: WX + sx - 0.9, x1: WX + sx + 0.9, z0: WZ - 2.6, z1: WZ + 2.6, y0: 0, y1: 6, on: true });
      W.addCollider({ x0: WX - 2.8, x1: WX + 2.8, z0: WZ - 2.8, z1: WZ + 2.8, y0: 0, y1: 0.6, on: true });
      fair.W = { x: WX, y: WY, z: WZ, r: WR };
      booth(TG, WX + 6, WZ - 4.5, 0, 0xe8742a, 'GRANDE ROUE');
      addIt({ x: WX + 6, z: WZ - 3.2, r: 1.8, y: 0, when: () => onTerre() && free(), label: 'Grande roue (5 ₡)', act: () => startRide('roue') });
    }
    {
      const cx = -218, cz = 18;
      const pts = [[-14, 1.5, 6], [-4, 1.5, 9], [6, 9, 9], [13, 13, 4], [15, 6, -4], [8, 2, -8], [-2, 7, -9], [-10, 11, -6], [-16, 4, 0]]
        .map(([x, y, z]) => new V3(cx + x, y, cz + z));
      const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal'); fair.coaster = curve;
      const B = new LY.Builder(), n = 60 + LOD * 40;
      const tg = new THREE.TubeGeometry(curve, n, 0.16, 5, true);
      for (const off of [-0.45, 0.45]) {
        const g = tg.clone(); const pa = g.attributes.position;
        for (let i = 0; i < pa.count; i++) pa.setX(i, pa.getX(i) + off * 0); // rails jumeaux décalés en z ci-dessous
        put(B, g, C(0xe8742a), M(0, 0.0, off));
      }
      for (let i = 0; i < 18; i++) { const p = curve.getPointAt(i / 18); if (p.y > 2) { rod(B, [p.x, 0, p.z], [p.x, p.y - 0.15, p.z], 0.14, C(0x8a5a3a), 5); W.addCollider({ x0: p.x - 0.4, x1: p.x + 0.4, z0: p.z - 0.4, z1: p.z + 0.4, y0: 0, y1: p.y, on: true }); } }
      mk(B);
      const cb = new LY.Builder(); // wagonnet profilé
      put(cb, ext([[-1.1, 0], [1.1, 0], [1.25, 0.35], [0.9, 0.55], [0.2, 0.5], [-0.6, 0.75], [-1.15, 0.6]], 1.1, 0.05), C(0xc94f2c), M(0, 0.1, 0, 0, -PI / 2, 0));
      for (const sz of [-0.7, 0.7]) for (const sx of [-0.5, 0.5]) put(cb, new THREE.CylinderGeometry(0.14, 0.14, 0.12, 8).rotateZ(PI / 2), C(0x2a1a14), M(sx, 0.12, sz));
      ell(cb, 0, 0.62, 1.15, 0.4, 0.12, 0.08, C(0xffd27a));
      fair.car = cb.mesh(MAT); fair.car.castShadow = LOD > 0; TG.add(fair.car);
      const st0 = curve.getPointAt(0);
      booth(TG, st0.x, st0.z + 3.6, 0, 0xc94f2c, 'MONTAGNES RUSSES');
      addIt({ x: st0.x, z: st0.z + 4.8, r: 1.8, y: 0, when: () => onTerre() && free(), label: 'Montagnes russes (8 ₡)', act: () => startRide('coaster') });
    }
    // -- Stands de jeux (rangée au sud de la fête foraine)
    const GAMES = {
      tir: { name: 'Tir forain', cost: 3, unit: 'canards', max: 10 },
      bowling: { name: 'Bowling', cost: 4, unit: 'quilles', max: 10 },
      arcade: { name: 'Arcade', cost: 2, unit: 'points', max: 1000 },
      golf: { name: 'Mini-golf', cost: 4, unit: 'm du trou', max: 10, low: true },
      tennis: { name: 'Tennis', cost: 4, unit: 'aces', max: 1 },
      billard: { name: 'Billard', cost: 3, unit: 'billes', max: 3 },
      flechettes: { name: 'Fléchettes', cost: 2, unit: 'points', max: 60 },
      peche: { name: 'Pêche', cost: 2, unit: 'kg', max: 9 },
    };
    {
      const row = [['tir', -292, 0xe8742a], ['bowling', -280, 0xc94f2c], ['arcade', -268, 0xffb347], ['golf', -256, 0x8a5a2a], ['tennis', -244, 0xd9773a]];
      const z = 6;
      for (const [k, x, col] of row) {
        booth(TG, x, z, 0, col, GAMES[k].name.toUpperCase());
        const B = new LY.Builder(), G = new LY.Builder();
        if (k === 'tir') for (let i = 0; i < 5; i++) { ell(B, x - 1 + i * 0.5, 1.32, z - 0.25, 0.14, 0.12, 0.2, C(0xffc86b)); ell(B, x - 1 + i * 0.5, 1.47, z - 0.15, 0.08, 0.08, 0.08, C(0xffc86b)); put(B, new THREE.ConeGeometry(0.03, 0.1, 5).rotateX(PI / 2), C(0xe8742a), M(x - 1 + i * 0.5, 1.46, z - 0.05)); }
        if (k === 'bowling') for (let i = 0; i < 4; i++) put(B, lathe([[0, 0], [0.07, 0], [0.11, 0.12], [0.06, 0.3], [0.05, 0.36], [0.07, 0.44], [0, 0.5]], SEG), C(0xf2dcb0), M(x - 0.6 + i * 0.4, 1.12, z - 0.2));
        if (k === 'bowling') ell(B, x + 1.0, 1.25, z, 0.14, 0.14, 0.14, C(0xc94f2c));
        if (k === 'arcade') {
          put(B, ext([[-0.4, 0], [0.4, 0], [0.4, 1.0], [0.55, 1.5], [0.45, 1.9], [-0.35, 1.9], [-0.4, 1.0]], 0.8, 0.03), C(0x6a2a1e), M(x + 1.9, 0, z - 0.6, 0, -PI / 2, 0));
          G.box(x + 1.55, 1.35, z - 0.3, x + 2.25, 1.75, z - 0.28, C(0xffb347));
        }
        if (k === 'golf') {
          const fl = new THREE.Shape(); fl.moveTo(0, 0); fl.quadraticCurveTo(0.3, 0.1, 0.55, -0.05); fl.lineTo(0.55, -0.32); fl.quadraticCurveTo(0.3, -0.2, 0, -0.3);
          rod(B, [x + 2, 0, z + 1], [x + 2, 1.8, z + 1], 0.025, C(0xf2dcb0)); put(B, new THREE.ShapeGeometry(fl), C(0xe8742a), M(x + 2, 1.8, z + 1));
          put(B, new THREE.CylinderGeometry(1.4, 1.4, 0.04, 16), C(0x8a7a3a), M(x + 2, 0.02, z + 1));
        }
        if (k === 'tennis') {
          for (const sx of [-1.4, 1.4]) rod(B, [x + sx, 0, z + 2.2], [x + sx, 0.95, z + 2.2], 0.04, C(0x3a2a20));
          for (let i = 0; i < 5; i++) rod(B, [x - 1.4, 0.2 + i * 0.18, z + 2.2], [x + 1.4, 0.2 + i * 0.18, z + 2.2], 0.008, C(0xf2dcb0), 3);
          put(B, new THREE.TorusGeometry(0.14, 0.02, 5, 12), C(0xc94f2c), M(x + 0.7, 1.2, z - 0.1, -1.3));
          ell(B, x + 0.3, 1.18, z - 0.1, 0.05, 0.05, 0.05, C(0xffd27a));
        }
        mk(B); if (G.p.length) mk(G, TG, true);
        addIt({ x, z: z + 1.3, r: 1.6, y: 0, when: () => onTerre() && free(), label: GAMES[k].name + ' (' + GAMES[k].cost + ' ₡)', act: () => startGame(k, x, z + 1.3, PI) });
      }
    }
    // -- Pêche sur le quai
    {
      const x = 60, z = QZ - 0.8, B = new LY.Builder();
      put(B, lathe([[0, 0], [0.32, 0], [0.34, 0.4], [0.28, 0.45], [0, 0.45]], SEG), C(0x8a5a3a), M(x - 1.2, 0, z - 0.6));
      for (let i = 0; i < 3; i++) rod(B, [x - 1.4 + i * 0.2, 0.4, z - 0.6], [x - 1.0 + i * 0.25, 2.4, z + 0.3], 0.018, C(0x3a2418), 4);
      put(B, lathe([[0, 0], [0.22, 0.02], [0.26, 0.3], [0, 0.3]], SEG), C(0xc94f2c), M(x + 1.0, 0, z - 0.5));
      mk(B);
      addIt({ x, z, r: 1.6, y: 0.01, when: () => onTerre() && free(), label: 'Pêcher (2 ₡)', act: () => startGame('peche', x, z, 0) });
    }
    // -- Bar : billard et fléchettes
    if (W.bar) {
      const R = W.bar, y = R.y0 + 0.03, bx = R.x1 - 3.4, bz = R.z0 + 5.4, B = new LY.Builder(), G = new LY.Builder();
      put(B, lathe([[0, 0], [0.18, 0], [0.12, 0.3], [0.16, 0.7], [0, 0.72]], SEG), C(0x3a1a14), M(bx - 0.9, y, bz - 0.4));
      for (const [sx, sz] of [[-0.9, -0.4], [0.9, -0.4], [-0.9, 0.4], [0.9, 0.4]]) put(B, lathe([[0, 0], [0.09, 0], [0.06, 0.4], [0.1, 0.72], [0, 0.74]], SEG), C(0x3a1a14), M(bx + sx, y, bz + sz));
      put(B, ext([[-1.15, -0.65], [1.15, -0.65], [1.15, 0.65], [-1.15, 0.65]], 0.12, 0.04), C(0x5a2a1e), M(bx, y + 0.8, bz, PI / 2, 0, 0));
      put(B, new THREE.BoxGeometry(2.0, 0.02, 1.1), C(0x8a3a1a), M(bx, y + 0.87, bz));
      for (let i = 0; i < 6; i++) ell(B, bx - 0.5 + (i % 3) * 0.12, y + 0.92, bz - 0.1 + Math.floor(i / 3) * 0.12, 0.045, 0.045, 0.045, C([0xffd27a, 0xc94f2c, 0xe8742a, 0xf2dcb0, 0x6a2a1e, 0xffb347][i]));
      const dx = R.x1 - 0.06, dz = R.z0 + 8.5;
      for (let i = 0; i < 4; i++) put(G, new THREE.CylinderGeometry(0.42 - i * 0.1, 0.42 - i * 0.1, 0.03 + i * 0.005, 20).rotateZ(PI / 2), C([0x6a2a1e, 0xffc86b, 0xc94f2c, 0xffd27a][i]), M(dx, y + 1.7, dz));
      mk(B); mk(G, TG, true);
      addIt({ x: bx, z: bz + 1.2, r: 1.5, y, inside: true, when: free, label: 'Billard (3 ₡)', act: () => startGame('billard', bx, bz + 1.2, PI) });
      addIt({ x: dx - 2.2, z: dz, r: 1.5, y, inside: true, when: free, label: 'Fléchettes (2 ₡)', act: () => startGame('flechettes', dx - 2.2, dz, PI / 2) });
    }
    // -- Karting (ellipse autour de (-425,-10))
    const KT = { x: -425, z: -10, rx: 28, rz: 30 };
    {
      const B = new LY.Builder(), G = new LY.Builder(), n = 48 + LOD * 16;
      for (let i = 0; i < n; i++) {
        const a0 = i / n * 2 * PI, a1 = (i + 1) / n * 2 * PI;
        const p = (a, k) => [KT.x + Math.sin(a) * KT.rx * k, 0.03, KT.z + Math.cos(a) * KT.rz * k];
        B.quad(p(a0, 0.82), p(a0, 1.18), p(a1, 1.18), p(a1, 0.82), C(i % 2 ? 0x4a3a32 : 0x4f3e35));
        B.quad(p(a0, 1.18), p(a0, 1.22), p(a1, 1.22), p(a1, 1.18), C(i % 2 ? 0xe8742a : 0xf2dcb0));
        B.quad(p(a0, 0.78), p(a0, 0.82), p(a1, 0.82), p(a1, 0.78), C(i % 2 ? 0xf2dcb0 : 0xe8742a));
        if (i % (4 - Math.min(2, LOD)) === 0) {
          const [tx, , tz] = p(a0, 1.26);
          put(B, new THREE.TorusGeometry(0.32, 0.14, 5, 10).rotateX(PI / 2), C(0x1e1612), M(tx, 0.14, tz));
          put(B, new THREE.TorusGeometry(0.32, 0.14, 5, 10).rotateX(PI / 2), C(0x2a1a14), M(tx, 0.4, tz));
        }
      }
      // portique de départ (a = PI/2 → x = cx + rx)
      const sx = KT.x + KT.rx;
      rod(B, [sx, 0, KT.z - 5.6], [sx, 4.2, KT.z - 5.6], 0.16, C(0x6a3a26)); rod(B, [sx, 0, KT.z + 5.6], [sx, 4.2, KT.z + 5.6], 0.16, C(0x6a3a26));
      put(B, new THREE.CylinderGeometry(0.3, 0.3, 11.6, 10, 1), C(0xc94f2c), M(sx, 4.2, KT.z, PI / 2, 0, 0));
      for (let i = 0; i < 6; i++) G.box(sx - 0.05, 0.035, KT.z - 5 + i * 2, sx + 0.6, 0.04, KT.z - 4 + i * 2, C(i % 2 ? 0xf2dcb0 : 0x2a1a14));
      mk(B); mk(G, TG, true);
      sign(TG, 'KARTING SOLÈNE', 5, 0.8, sx + 0.35, 4.2, KT.z, PI / 2);
      booth(TG, sx + 6, KT.z + 8, PI / 2, 0xe8742a, 'KARTING');
      addIt({ x: sx + 4.6, z: KT.z + 8, r: 1.8, y: 0, when: () => onTerre() && free(), label: 'Karting — 2 tours (10 ₡)', act: startKart });
      const rv = kartGeo(0xc94f2c).mesh(MAT); rv.castShadow = LOD > 0; TG.add(rv);
      const drv = LY.makeCharacter({ top: 0xc94f2c, pants: 0x2a1a14, shadow: false, ped: true, pose: 'drive' }); rv.add(drv.root); drv.root.position.set(0, 0.12, -0.25);
      kart.rival = { m: rv, c: drv, a: PI / 2 + 0.25, prog: 0 };
    }
    // -- Tremplins de cascade
    const RAMPS = [{ x: -370, z: 0, yaw: PI / 2, len: 7, w: 4.4 }, { x: -345, z: 14, yaw: -PI / 2, len: 7, w: 4.4 }, { x: -170, z: -17, yaw: PI / 2, len: 6, w: 4 }];
    {
      const B = new LY.Builder();
      for (const r of RAMPS) {
        const g = ext([[0, 0], [r.len, 0], [r.len, 1.7], [r.len - 0.4, 1.75]], r.w, 0.05);
        put(B, g, C(0xc96a2a), M(r.x, 0, r.z, 0, r.yaw - PI / 2, 0));
        for (let i = 0; i < 3; i++) put(B, new THREE.BoxGeometry(r.w + 0.05, 0.03, 0.3), C(0xf2dcb0), M(r.x + Math.sin(r.yaw) * (1.5 + i * 2), 0.42 + i * 0.5, r.z + Math.cos(r.yaw) * (1.5 + i * 2), -Math.atan2(1.7, r.len), r.yaw, 0));
      }
      mk(B);
    }
    // -- Aiguille de Solène (falaise) + guichets de vol
    const SP = { x: -168, z: 18, top: 58 };
    {
      const B = new LY.Builder(), T0 = [C(0x7f7462), C(0x665d50), C(0x8d816c)];
      { // un seul rocher continu : pied évasé, cannelures d'érosion, strates et rebords, sommet plat
        const NA = LOD > 1 ? 44 : 24, NY = LOD > 1 ? 84 : 44, P = [], K = [], I = [];
        const T3 = [C(0x8a7d68), C(0x665d50), C(0x9b8e76), C(0x554e44)], VE = C(0x37471d), c = new THREE.Color();   // calcaire clair, mousse sur les rebords
        const hs = (x, y) => { const q = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return q - Math.floor(q); };
        const bl = (a, y, na, h) => { // blocs fracturés : chaque dalle a son avancée propre, bords francs
          const w = Math.floor(y / h), d = a / (Math.PI * 2) * na + hs(w, 3) * na, k = Math.floor(d) % na; return hs(k, w) - 0.5; };
        for (let j = 0; j <= NY; j++) {
          const v = j / NY, y = v * (SP.top + 0.05), st = Math.sin(y * 0.95) * 0.5 + Math.sin(y * 2.3 + 1.1) * 0.28;
          const r0 = 3.35 + 1.75 * Math.pow(1 - v, 1.6) + 1.5 * Math.exp(-y * 0.55), k = 1 - Math.pow(v, 9);   // au ras du sommet : la plate-forme reste ronde
          for (let i = 0; i <= NA; i++) {
            const a = (i % NA) / NA * Math.PI * 2;
            const fl = Math.sin(a * 3 + y * 0.05 + 0.7) * 0.34 + Math.sin(a * 7 - y * 0.09) * 0.2 + Math.sin(a * 11 + y * 0.21 + 2) * 0.12;
            const bo = Math.sin(y * 0.33 + Math.sin(a + 1.3) * 2.2) * 0.3;
            const b1 = bl(a, y + Math.sin(a * 2) * 2, 5, 9.5), b2 = bl(a, y + 40, 11, 3.7), b3 = hs(i % NA, j + 90) - 0.5;
            const r = r0 + (fl + bo * 1.3 + st * 0.3 + b1 * 1.5 + b2 * 0.8 + b3 * 0.3) * k;
            P.push(SP.x + Math.cos(a) * r + Math.sin(y * 0.09) * 0.45 * k, y, SP.z + Math.sin(a) * r + (Math.cos(y * 0.07) - 1) * 0.35 * k);
            const q = (y * 0.42 + Math.sin(a * 2 + 0.6) * 0.35 + 40) % 4, n = Math.floor(q);
            c.copy(T3[n]).lerp(T3[(n + 1) % 4], Math.pow(q - n, 3)).multiplyScalar(0.8 + fl * 0.3 + b1 * 0.2 + b2 * 0.32 + b3 * 0.26); 
            const mo = hs(Math.floor(i / 2), Math.floor(j / 3) + 7) * 0.5 + (Math.sin(y * 0.33 + Math.sin(a + 1.3) * 2.2) - 0.35) * 0.9 + Math.exp(-y * 0.5) * 0.7;
            if (mo > 0.35) c.lerp(VE, Math.min(0.75, (mo - 0.35) * 1.4));
            K.push(c.r, c.g, c.b);
          }
        }
        for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
        const N = g.attributes.normal.array, v0 = new V3(), v1 = new V3(), v2 = new V3();
        for (let t = 0; t < I.length; t += 3) { // cassures : normale de facette mêlée à la normale lissée
          v0.fromArray(P, I[t] * 3); v1.fromArray(P, I[t + 1] * 3).sub(v0); v2.fromArray(P, I[t + 2] * 3).sub(v0); v1.cross(v2).normalize();
          for (let e = 0; e < 3; e++) { const q = I[t + e] * 3; v2.fromArray(N, q).multiplyScalar(0.35).addScaledVector(v1, 0.65).normalize();
            B.p.push(P[q], P[q + 1], P[q + 2]); B.n.push(v2.x, v2.y, v2.z); B.c.push(K[q], K[q + 1], K[q + 2]); B.uv.push(0.01, 0.01); }
        }
      }
      { // touffes sur les rebords et éboulis au pied
        const h2 = (n) => { const q = Math.sin(n * 91.7) * 43758.5453; return q - Math.floor(q); }, nT = LOD > 1 ? 46 : 22, gT = new THREE.IcosahedronGeometry(1, LOD > 1 ? 1 : 0), GV = [C(0x3f5a22), C(0x50692a), C(0x324b1f)];
        for (let i = 0; i < nT; i++) { const a = h2(i) * 6.283, haut = i % 3 === 0, y = haut ? SP.top - 0.5 - h2(i + 9) * 2 : 4 + h2(i + 20) * (SP.top - 10), rr = haut ? 3.0 : 3.35 + 1.4 * Math.pow(1 - y / SP.top, 1.6), e = 0.35 + h2(i + 40) * 0.55;
          for (let q = 0; q < 2; q++) put(B, gT, GV[(i + q) % 3], M(SP.x + Math.cos(a + q * 0.12) * rr, y + q * 0.25, SP.z + Math.sin(a + q * 0.12) * rr, h2(i + q) * 3, a, 0, e, e * 0.65, e)); }
        for (let i = 0; i < 9; i++) { const a = h2(i + 60) * 6.283, e = 0.5 + h2(i + 70) * 0.8, rr = 5.6 + h2(i + 80) * 1.1; put(B, new THREE.DodecahedronGeometry(1, 0), T0[i % 3], M(SP.x + Math.cos(a) * rr, e * 0.25, SP.z + Math.sin(a) * rr, i, a, i * 2, e, e * 0.7, e * 0.9)); }
      }
      put(B, lathe([[0, 0], [3.2, 0], [3.4, 0.3], [0, 0.4]], SEG + 4), C(0x8a7d68), M(SP.x, SP.top, SP.z));
      for (let i = 0; i < 4; i++) rod(B, [SP.x + 1.5, SP.top + 0.3, SP.z + 1.5 - i], [SP.x + 1.5, SP.top + 1.3, SP.z + 1.5 - i], 0.04, C(0x3a2a20));
      mk(B);
      W.addCollider({ x0: SP.x - 4.5, x1: SP.x + 4.5, z0: SP.z - 4.5, z1: SP.z + 4.5, y0: 0, y1: SP.top, on: true });
      W.footprints.push([SP.x - 4.5, SP.z - 4.5, SP.x + 4.5, SP.z + 4.5, SP.top]);
      const ks = [['delta', 'Deltaplane (12 ₡)', 0xffb347, 'DELTAPLANE'], ['para', 'Parapente (10 ₡)', 0xc94f2c, 'PARAPENTE'], ['base', 'Saut de base (6 ₡)', 0xe8742a, 'SAUT DE BASE'], ['wing', 'Combinaison ailée (15 ₡)', 0xd9773a, 'WINGSUIT']];
      ks.forEach(([k, lbl, col, txt], i) => {
        const x = SP.x - 9 + i * 6, z = SP.z - 10;
        booth(TG, x, z, 0, col, txt);
        addIt({ x, z: z + 1.3, r: 1.6, y: 0, when: () => onTerre() && free(), label: lbl, act: () => startFlight(k) });
      });
      sign(TG, 'AIGUILLE DE SOLÈNE', 5, 0.8, SP.x, 7, SP.z + 7.6, 0);
    }
    // thermiques (colonnes d'air chaud entre l'aiguille et la plage)
    const THERM = [[-150, 42], [-132, 30], [-158, 58], [-120, 52]].map(([x, z]) => ({ x, z, r: 6 }));
    const thermM = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.018, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (const t of THERM) { const m = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r * 0.6, 50, 14, 1, true), thermM); m.position.set(t.x, 25, t.z); TG.add(m); t.m = m; }
    const WINGR = rings(TG, [[-150, 44, 36, 0.6], [-136, 34, 52, 0.4], [-128, 24, 68, 0.2], [-124, 14, 84, 0]], 3.4);

    /* ===================== LY10 : constructions ===================== */
    const L = { tower: { x: Z0().entry.x + 14, z: Z0().entry.z }, sel: { x: OX + 330, z: OZ + 20 }, drone: { x: OX + 280, z: OZ + 60 }, arena: { x: OX + 300, z: OZ + 150, r: 22 } };
    function Z0() { return zones || { entry: { x: OX, z: OZ - 346 } }; }
    {
      const B = new LY.Builder(), G = new LY.Builder();
      // tour de saut (lathe élancée) au bord du cratère
      const T0 = L.tower;
      put(B, lathe([[0, 0], [2.2, 0], [1.4, 4], [0.8, 20], [0.7, 48], [1.6, 52], [1.8, 53], [0, 53.2]], SEG + 2), C(0x5a2a3a), M(T0.x, 0, T0.z));
      for (let y = 6; y < 50; y += 8) put(G, new THREE.TorusGeometry(0.95 - y * 0.004, 0.06, 4, 16).rotateX(PI / 2), C(0xffb347), M(T0.x, y, T0.z));
      // arène : piliers tournés + anneau lumineux
      const A = L.arena;
      for (let i = 0; i < 8; i++) { const a = i * PI / 4; put(B, lathe([[0, 0], [1.1, 0], [0.7, 0.6], [0.55, 5], [0.9, 5.6], [0, 5.8]], SEG), C(0x6a2a4a), M(A.x + Math.sin(a) * A.r, 0, A.z + Math.cos(a) * A.r)); }
      put(G, new THREE.TorusGeometry(A.r, 0.18, 6, 48 + LOD * 16).rotateX(PI / 2), C(0xff9a3c), M(A.x, 5.9, A.z));
      put(B, new THREE.CylinderGeometry(A.r, A.r, 0.06, 40), C(0x4a1a34), M(A.x, 0.03, A.z));
      // départ des drones : socle + mât
      const D = L.drone; put(B, lathe([[0, 0], [1.6, 0], [1.4, 0.5], [0, 0.6]], SEG + 2), C(0x6a3a2a), M(D.x, 0, D.z)); rod(B, [D.x + 1.8, 0, D.z], [D.x + 1.8, 3.5, D.z], 0.08, C(0x3a2a20));
      put(G, new THREE.ConeGeometry(0.3, 0.5, 6), C(0xffb347), M(D.x + 1.8, 3.8, D.z));
      mk(B, LG); mk(G, LG, true);
      booth(LG, T0.x + 4, T0.z + 3, 0, 0xe8742a, 'TOUR DE SAUT');
      booth(LG, L.sel.x, L.sel.z, 0, 0xffb347, 'DELTA DES SELS');
      booth(LG, D.x, D.z - 4, 0, 0xc94f2c, 'COURSE DE DRONES');
      booth(LG, A.x, A.z + A.r + 3, 0, 0xd9773a, 'ARÈNE ANTI-G');
      const ly = () => P.ly10 && free();
      addIt({ x: T0.x + 4, z: T0.z + 4.3, r: 1.7, y: 0, when: ly, label: 'Saut de base depuis la tour (6 ₡)', act: () => startFlight('base') });
      addIt({ x: T0.x + 1.5, z: T0.z + 4.3, r: 1.2, y: 0, when: ly, label: 'Combinaison ailée depuis la tour (15 ₡)', act: () => startFlight('wing') });
      addIt({ x: L.sel.x, z: L.sel.z + 1.3, r: 1.7, y: 0, when: ly, label: 'Deltaplane des Sels (12 ₡)', act: () => startFlight('delta') });
      addIt({ x: D.x, z: D.z - 2.7, r: 1.7, y: 0, when: ly, label: 'Course de drones (8 ₡)', act: startDrone });
      addIt({ x: A.x, z: A.z + A.r + 4.3, r: 1.7, y: 0, when: ly, label: 'Arène anti-gravité (6 ₡)', act: startArena });
    }
    const DRONER = rings(LG, [[30, 6, 20, 0], [55, 10, 45, 0.8], [70, 14, 85, 0.2], [45, 8, 120, -0.9], [5, 12, 110, -1.6], [-10, 6, 70, 2.6]].map(([x, y, z, r]) => [L.drone.x + x, y, L.drone.z + z, r]), 3.2);
    const orbG = new THREE.IcosahedronGeometry(0.45, LOD > 1 ? 1 : 0), orbM = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    const ORBS = [];
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4, r = 5 + (i * 7) % 14, m = new THREE.Mesh(orbG, orbM);
      const o = { x: L.arena.x + Math.sin(a) * r, y: 1.2 + (i * 3) % 5, z: L.arena.z + Math.cos(a) * r, m };
      m.position.set(o.x, o.y, o.z); m.visible = false; LG.add(m); ORBS.push(o);
    }

    /* ===================== Démarrages ===================== */
    const fee = (c) => { if (pay(-c)) return true; toast('Pas assez de crédits (' + c + ' ₡).'); sfx('fail'); return false; };
    function startFlight(k) {
      const cost = { delta: 12, para: 10, base: 6, wing: 15 }[k];
      if (!fee(cost)) return;
      let x, y, z, h;
      if (P.ly10) {
        if (k === 'delta') { x = L.sel.x; z = L.sel.z + 4; y = 40; h = PI / 2; }
        else { x = L.tower.x; z = L.tower.z + 2; y = 55; h = 0; }
      } else { x = SP.x + 3; z = SP.z + 5; y = SP.top + 0.5; h = Math.atan2(-123 - x, 80 - z); }
      P.pos.set(x, y, z); P.vy = 0; P.ground = false;
      ringReset(WINGR);
      if (k === 'delta' || k === 'para') begin('glide', { glider: k, h, start: y });
      else if (k === 'wing') begin('wing', { h, start: y, rings: 0 });
      else begin('fall', { h, fwd: 3, start: y });
      toast(k === 'delta' ? (isTouch ? 'Deltaplane — joystick pour virer · les colonnes dorées te font monter.' : 'Deltaplane — Q/D virer · Z piquer · S cabrer · les colonnes dorées te font monter.')
        : k === 'para' ? (isTouch ? 'Parapente — joystick pour virer · pose-toi sur la plage pour un bonus.' : 'Parapente — Q/D virer · S freiner · pose-toi sur la plage pour un bonus.')
          : k === 'wing' ? (isTouch ? 'Combinaison ailée — joystick pour virer · traverse les anneaux · ⤒ ouvre le parachute.' : 'Combinaison ailée — Q/D virer · Z piquer · traverse les anneaux · Espace ouvre le parachute.')
            : (isTouch ? 'Chute libre — ⤒ pour ouvrir le parachute (ouverture auto à 12 m).' : 'Chute libre — Espace pour ouvrir le parachute (ouverture auto à 12 m).'), 5);
    }
    function startFall(fwd, h) { // saut depuis un avion / hélico
      P.ground = false; P.vy = Math.min(0, P.vy);
      begin('fall', { h: h == null ? hero.root.rotation.y : h, fwd: fwd || 6, start: P.pos.y, plane: true });
      toast(isTouch ? 'Tu as sauté ! ⤒ ouvre le parachute · ✋ déploie la combinaison ailée.' : 'Tu as sauté ! Espace ouvre le parachute · E déploie la combinaison ailée.', 5);
    }
    function startRide(k) {
      if (!fee(k === 'roue' ? 5 : 8)) return;
      begin('ride', { ride: k, dur: k === 'roue' ? 30 : 20, u: 0, back: P.pos.clone() });
      toast((k === 'roue' ? 'Grande roue' : 'Montagnes russes') + (isTouch ? ' — ✋ pour descendre.' : ' — E pour descendre.'), 3);
    }
    function startGame(k, x, z, ry) {
      const G = GAMES[k]; if (!fee(G.cost)) return;
      P.pos.x = x; P.pos.z = z; hero.root.rotation.y = ry;
      begin('game', { game: k, tries: 3, phase: k === 'peche' ? 'wait' : 'aim', wait: 1.5 + rnd() * 3, total: 0, res: [], tz: 0.2 + rnd() * 0.6, h: ry });
      gm.classList.add('on'); refreshGame();
    }
    function startKart() {
      if (!fee(10)) return;
      const a = PI / 2;
      P.pos.set(KT.x + Math.sin(a) * KT.rx, 0.01, KT.z + Math.cos(a) * KT.rz + 2.2);
      begin('kart', { h: PI, spd: 0, prog: 0, lastA: a, laps: 2, back: { x: KT.x + KT.rx + 4.6, z: KT.z + 8 } });
      kart.m.visible = true; kart.rival.a = PI / 2; kart.rival.prog = 0;
      document.body.classList.add('lois-fly');
      toast(isTouch ? 'Karting — joystick haut pour accélérer, côtés pour tourner · 2 tours !' : 'Karting — Z accélérer · S freiner · Q/D tourner · 2 tours !', 4);
    }
    function startDrone() {
      if (!fee(8)) return;
      ringReset(DRONER);
      const D = L.drone;
      begin('drone', { h: 0, pos: new V3(D.x, 1.2, D.z), vel: new V3(), vy: 0, n: 0 });
      P.pos.set(D.x - 2.5, 0.01, D.z - 2.5); hero.root.rotation.y = 0;
      drone.visible = true; drone.position.copy(S.pos);
      document.body.classList.add('lois-fly');
      toast(isTouch ? 'Drone — joystick pour piloter · ⤒ monter · ⤓ descendre · 6 anneaux !' : 'Drone — Z/Q/S/D piloter · Espace monter · C descendre · 6 anneaux !', 5);
    }
    function startArena() {
      if (!fee(6)) return;
      begin('arena', { left: 45, got: 0 });
      P.pos.set(L.arena.x, 0.01, L.arena.z + L.arena.r - 3); hero.root.rotation.y = PI;
      for (const o of ORBS) { o.m.visible = true; o.got = false; }
      toast('Arène anti-gravité — gravité réduite, attrape les 10 orbes en 45 s !', 4);
    }

    /* ===================== Jeux à jauge ===================== */
    function gaugePos() { return 0.5 + 0.5 * Math.sin(S.t * (2.4 + (3 - S.tries) * 0.5)); }
    function refreshGame() {
      const G = GAMES[S.game];
      gmT.textContent = G.name + ' — ' + (S.phase === 'wait' ? 'patience… ça mord bientôt' : (isTouch ? 'touche' : 'E / clic') + ' quand le curseur est dans la zone') + ' · essais ' + S.tries;
      gmZ.style.left = ((S.tz - 0.09) * 100) + '%'; gmZ.style.width = '18%';
    }
    function hit(q) {
      const G = GAMES[S.game]; if (S.phase !== 'aim') return;
      if (q == null) q = clamp(1 - Math.abs(gaugePos() - S.tz) / 0.35, 0, 1);
      let v, txt;
      if (G.low) { v = Math.round((1 - q) * 10 * 10) / 10; txt = v <= 0.2 ? 'Trou en un !' : v + ' m du trou'; }
      else if (S.game === 'tennis') { v = q > 0.75 ? 1 : 0; txt = v ? 'Ace !' : 'Faute…'; }
      else if (S.game === 'peche') { v = Math.round(q * G.max * 10) / 10; txt = v < 1 ? 'Il s’est décroché…' : 'Une prise de ' + v + ' kg !'; }
      else { v = Math.round(q * G.max); txt = v + ' ' + G.unit + (S.game === 'bowling' && v === 10 ? ' — STRIKE !' : ''); }
      S.res.push(v); S.total += q; S.tries--; sfx(q > 0.6 ? 'win' : 'ui');
      setHud(txt, 'essais restants : ' + S.tries);
      S.tz = 0.2 + rnd() * 0.6;
      if (S.game === 'peche') { S.phase = 'wait'; S.wait = 1.5 + rnd() * 3; }
      if (S.tries <= 0) {
        const score = G.low ? Math.min(...S.res) : S.game === 'peche' ? Math.max(...S.res) : S.res.reduce((a, b) => a + b, 0);
        const rec = best('g_' + S.game, score, G.low);
        const reward = Math.round(S.total * 4);
        S.last = score;
        const name = G.name;
        end(name + ' — ' + (G.low ? 'meilleur coup ' : S.game === 'peche' ? 'plus belle prise ' : 'total ') + score + ' ' + G.unit + (rec ? ' · record !' : '') + '.', reward);
        lastResult = { game: name, score };
      } else refreshGame();
    }
    let lastResult = null;

    /* ===================== Physique des sessions ===================== */
    function land(s) {
      const g = groundAt(P.pos.x, P.pos.z, P.pos.y + 1);
      const wet = !P.ly10 && g < W.waterY && P.pos.z > QZ + 0.6;
      const vy = P.vy;
      P.pos.y = wet ? Math.max(g, W.waterY - 0.6) : g; P.ground = !wet;
      const beach = !P.ly10 && P.pos.x > -150 && P.pos.x < -96 && P.pos.z > QZ + 0.6 && !wet;
      if (s.kind === 'fall' && vy < -14) { end('Atterrissage brutal ! Ouvre le parachute plus tôt.', -1); return; }
      let reward = 0, msg;
      if (s.kind === 'glide') {
        const dist = Math.round(Math.hypot(P.pos.x - s.x0, P.pos.z - s.z0));
        reward = Math.round(dist / 12) + (beach ? 30 : 0); s.score = dist;
        const rec = best(s.glider === 'delta' ? 'delta' : 'para', dist);
        msg = (s.glider === 'delta' ? 'Deltaplane' : 'Parapente') + ' — ' + dist + ' m parcourus' + (beach ? ' · posé sur la plage !' : '') + (rec ? ' · record !' : '');
      } else {
        reward = Math.round(s.score / 10) + (beach ? 15 : 0) + (s.plane ? 20 : 0);
        best('saut', s.score);
        msg = 'Atterrissage réussi — ' + s.score + ' pts' + (s.rings ? ' · ' + s.rings + ' anneaux' : '') + (beach ? ' · sur la plage !' : '');
      }
      if (wet) msg += ' (un peu mouillé…)';
      lastResult = { game: s.kind, score: s.score };
      end(msg, reward, 4);
    }
    function moveH(s, sp, dt) {
      const ox = P.pos.x, oz = P.pos.z;
      P.pos.x += Math.sin(s.h) * sp * dt; P.pos.z += Math.cos(s.h) * sp * dt;
      if (blocked(P.pos.x, P.pos.z, P.pos.y)) { P.pos.x = ox; P.pos.z = oz; s.h += PI * 0.6; }
      clampPos();
    }
    function step(dt, inp) {
      const s = S; if (!s) return;
      s.t += dt;
      const ix = inp.ix, iz = inp.iz; if (S) S.ix = ix;
      if (s.kind === 'fall') {
        P.vy = Math.max(-42, P.vy - 9.8 * dt);
        s.fwd += (3 + Math.max(0, iz) * 4 - s.fwd) * (1 - Math.exp(-0.6 * dt));
        s.h -= ix * 1.6 * dt; moveH(s, s.fwd, dt);
        P.pos.y += P.vy * dt;
        const agl = P.pos.y - groundAt(P.pos.x, P.pos.z, P.pos.y);
        s.score = Math.round((s.start - P.pos.y) * 2);
        if (inp.jump || agl < 12) {
          if (agl < 25 && inp.jump) s.score += 50; // ouverture tardive maîtrisée
          s.kind = 'canopy'; canopy.visible = true; P.vy = Math.max(P.vy, -8); sfx('door');
          toast(agl < 12 && !inp.jump ? 'Ouverture automatique !' : 'Parachute ouvert !', 2);
        }
        setHud('Chute libre · ' + Math.round(agl) + ' m', (isTouch ? '⤒' : 'Espace') + ' : parachute');
      } else if (s.kind === 'wing') {
        const sp = 26 + iz * 8, sink = 6 + Math.max(0, iz) * 3 - Math.max(0, -iz) * 1.5;
        s.h -= ix * 1.4 * dt; moveH(s, sp, dt);
        P.vy += (-sink - P.vy) * (1 - Math.exp(-2 * dt)); P.pos.y += P.vy * dt;
        if (ringPass(P.ly10 ? [] : WINGR, P.pos.x, P.pos.y, P.pos.z)) { s.rings = (s.rings || 0) + 1; s.score += 100; }
        s.score = Math.max(s.score, 0) + Math.round(sp * dt);
        const agl = P.pos.y - groundAt(P.pos.x, P.pos.z, P.pos.y);
        if (inp.jump || agl < 12) { s.kind = 'canopy'; canopy.visible = true; P.vy = -4; sfx('door'); toast('Parachute ouvert !', 2); }
        setHud('Combinaison ailée · ' + Math.round(agl) + ' m', s.score + ' pts' + (s.rings ? ' · anneaux ' + s.rings + '/4' : ''));
      } else if (s.kind === 'canopy' || s.kind === 'glide') {
        const gl = s.kind === 'glide';
        if (gl && s.x0 == null) { s.x0 = P.pos.x; s.z0 = P.pos.z; }
        const fwd = gl ? (s.glider === 'delta' ? 15 : 9.5) : 8, sink0 = gl ? (s.glider === 'delta' ? 1.9 : 1.3) : 3.2;
        const sp = fwd + iz * (gl ? 4 : 2);
        let sink = sink0 + Math.max(0, iz) * 1.2 - Math.max(0, -iz) * 0.6;
        if (gl) {
          if (!P.ly10) { for (const t of THERM) if (Math.hypot(P.pos.x - t.x, P.pos.z - t.z) < t.r) sink -= 4.5; }
          else if (zones && zones.geysers) { for (const g of zones.geysers) if (Math.hypot(P.pos.x - g.x, P.pos.z - g.z) < 9) sink -= 5; }
        }
        s.h -= ix * (gl ? 0.9 : 1.2) * dt; moveH(s, sp, dt);
        P.vy += (-sink - P.vy) * (1 - Math.exp(-1.5 * dt)); P.pos.y = Math.min(P.pos.y + P.vy * dt, (s.start || 60) + 40);
        const agl = P.pos.y - groundAt(P.pos.x, P.pos.z, P.pos.y);
        if (gl) setHud((s.glider === 'delta' ? 'Deltaplane' : 'Parapente') + ' · ' + Math.round(agl) + ' m', Math.round(Math.hypot(P.pos.x - s.x0, P.pos.z - s.z0)) + ' m parcourus');
        else setHud('Sous voile · ' + Math.round(agl) + ' m', 'vise la plage ou une zone dégagée');
      }
      if (s.kind === 'fall' || s.kind === 'wing' || s.kind === 'canopy' || s.kind === 'glide') {
        P.ground = false;
        const g = groundAt(P.pos.x, P.pos.z, P.pos.y + 0.5);
        if (P.pos.y <= g || (!P.ly10 && P.pos.y <= W.waterY - 0.3 && P.pos.z > QZ + 0.6)) land(s);
        return;
      }
      if (s.kind === 'ride') {
        if (s.ride === 'roue') {
          const W0 = fair.W, a = fair.ang + 0, gp = new V3(W0.x + Math.cos(a) * W0.r, W0.y + Math.sin(a) * W0.r - 1.15, W0.z);
          P.pos.copy(gp); P.ground = true;
        } else {
          const c = fair.coaster, p = c.getPointAt(s.u % 1);
          const sp = Math.sqrt(Math.max(30, 2 * 9.8 * (14 - p.y))) * 0.9;
          s.u += sp * dt / c.getLength();
          const q = c.getPointAt(s.u % 1), tg = c.getTangentAt(s.u % 1);
          P.pos.set(q.x, q.y + 0.25, q.z); s.h = Math.atan2(tg.x, tg.z); s.pitch = -Math.asin(clamp(tg.y, -1, 1));
          fair.car.position.set(q.x, q.y + 0.1, q.z); fair.car.rotation.set(0, 0, 0); fair.car.rotation.order = 'YXZ'; fair.car.rotation.y = s.h; fair.car.rotation.x = s.pitch;
          P.ground = true;
        }
        setHud(s.ride === 'roue' ? 'Grande roue' : 'Montagnes russes', Math.max(0, Math.ceil(s.dur - s.t)) + ' s');
        if (s.t >= s.dur) endRide(s);
        return;
      }
      if (s.kind === 'kart') {
        const target = iz > 0.1 ? 17 * iz : 0;
        s.spd += ((iz < -0.1 ? 0 : target) - s.spd) * (1 - Math.exp(-(iz < -0.1 ? 3 : 1.2) * dt));
        const dx = (P.pos.x - KT.x) / KT.rx, dz = (P.pos.z - KT.z) / KT.rz, r = Math.hypot(dx, dz);
        if (r < 0.82 || r > 1.18) s.spd = Math.min(s.spd, 8);
        s.h -= ix * (1.8 + s.spd * 0.03) * dt * Math.min(1, s.spd / 3);
        P.pos.x += Math.sin(s.h) * s.spd * dt; P.pos.z += Math.cos(s.h) * s.spd * dt;
        const ndx = (P.pos.x - KT.x) / KT.rx, ndz = (P.pos.z - KT.z) / KT.rz, nr = Math.hypot(ndx, ndz);
        if (nr < 0.74 || nr > 1.26) { const k = clamp(nr, 0.74, 1.26) / nr; P.pos.x = KT.x + ndx * k * KT.rx; P.pos.z = KT.z + ndz * k * KT.rz; s.spd *= 0.5; sfx('ui'); }
        P.pos.y = 0.01; P.ground = true; P.speed = s.spd;
        const a = Math.atan2(ndx, ndz); s.prog -= wrap(a - s.lastA); s.lastA = a; // sens horaire vu du ciel : a décroît
        const lap = Math.min(s.laps, Math.floor(Math.max(0, s.prog) / (2 * PI)));
        setHud('Karting · tour ' + Math.min(s.laps, lap + 1) + '/' + s.laps, fmt(s.t) + (flags().kart ? ' · record ' + fmt(flags().kart) : ''));
        if (s.prog >= s.laps * 2 * PI) {
          const rec = best('kart', Math.round(s.t * 10) / 10, true), win = s.prog / (2 * PI) >= kart.rival.prog / (2 * PI);
          lastResult = { game: 'kart', score: s.t, win };
          P.pos.set(s.back.x, 0.01, s.back.z);
          end('Karting — ' + fmt(s.t) + (win ? ' · 1ʳᵉ place !' : ' · 2ᵉ place') + (rec ? ' · record !' : ''), win ? 30 : 12, 4);
        }
        return;
      }
      if (s.kind === 'drone') {
        const sp = 16;
        s.h -= ix * 2.2 * dt;
        const tf = Math.max(-0.3, iz) * sp;
        s.vel.x += (Math.sin(s.h) * tf - s.vel.x) * (1 - Math.exp(-3 * dt));
        s.vel.z += (Math.cos(s.h) * tf - s.vel.z) * (1 - Math.exp(-3 * dt));
        s.vy += ((inp.up ? 7 : 0) - (inp.down ? 7 : 0) - s.vy) * (1 - Math.exp(-4 * dt));
        const ox = s.pos.x, oz = s.pos.z;
        s.pos.x += s.vel.x * dt; s.pos.z += s.vel.z * dt; s.pos.y = clamp(s.pos.y + s.vy * dt, 0.6, 40);
        if (blocked(s.pos.x, s.pos.z, s.pos.y - 0.8)) { s.pos.x = ox; s.pos.z = oz; s.vel.set(0, 0, 0); }
        if (Math.hypot(s.pos.x - L.drone.x, s.pos.z - L.drone.z) > 170) { s.pos.x = ox; s.pos.z = oz; }
        if (ringPass(DRONER, s.pos.x, s.pos.y, s.pos.z)) s.n++;
        drone.position.copy(s.pos); drone.rotation.set(-s.vel.length() * 0.012 * Math.sign(tf || 1), s.h, 0, 'YXZ');
        for (const p of drone.userData.props) p.rotation.z += dt * 40;
        hero.root.rotation.y = Math.atan2(s.pos.x - P.pos.x, s.pos.z - P.pos.z);
        P.speed = 0; P.ground = true;
        setHud('Course de drones · anneaux ' + s.n + '/' + DRONER.length, fmt(s.t));
        if (s.n >= DRONER.length) {
          const rec = best('drone', Math.round(s.t * 10) / 10, true);
          lastResult = { game: 'drone', score: s.t };
          end('Course de drones — ' + fmt(s.t) + (rec ? ' · record !' : ''), Math.max(10, 50 - Math.round(s.t)), 4);
        } else if (s.t > 120) end('Course de drones — temps écoulé.', 0);
        return;
      }
      if (s.kind === 'game') {
        P.vel.set(0, 0); P.speed = 0;
        if (s.phase === 'wait') { s.wait -= dt; if (s.wait <= 0) { s.phase = 'aim'; s.t = 0; sfx('door'); refreshGame(); } gmC.style.left = '50%'; }
        else gmC.style.left = (gaugePos() * 100) + '%';
        if (hitReq || inp.act) { hitReq = false; if (s.phase === 'aim') hit(); }
      }
    }
    function endRide(s) {
      if (s.ride === 'coaster') { const p = fair.coaster.getPointAt(0); fair.car.position.set(p.x, p.y + 0.1, p.z); }
      P.pos.set(s.back.x, 0.01, s.back.z);
      end(s.ride === 'roue' ? 'Belle vue sur Solène !' : 'Quelles sensations !', 0);
    }

    /* ===================== Événements de rue ===================== */
    let evT = 70 + rnd() * 40, ev = null;
    const npc = LY.makeCharacter({ top: 0xd9773a, pants: 0x3a2a24, shadow: false, ped: true }); npc.root.visible = false; scene.add(npc.root);
    const evMark = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xffb347 })); evMark.visible = false; scene.add(evMark);
    const stall = (() => {
      const B = new LY.Builder();
      put(B, lathe([[0, 0], [0.9, 0], [0.95, 0.9], [0, 0.95]], SEG + 2).scale(1.3, 1, 0.7), C(0x8a4a2a));
      put(B, new THREE.CylinderGeometry(0.8, 0.8, 2.4, 12, 1, true, -PI / 2, PI).rotateZ(PI / 2).scale(1, 0.5, 1).translate(0, 2.1, 0), C(0xe8742a));
      for (const sx of [-1.1, 1.1]) rod(B, [sx, 0.9, 0], [sx, 2.1, 0], 0.05, C(0x3a2a20));
      for (const sx of [-0.8, 0.8]) put(B, new THREE.CylinderGeometry(0.35, 0.35, 0.1, 10).rotateX(PI / 2), C(0x2a1a14), M(sx, 0.35, 0.65));
      const g = new THREE.Group(); g.add(B.mesh(MAT));
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd27a })); lamp.position.set(0, 1.85, 0.3); g.add(lamp);
      g.visible = false; scene.add(g); return g;
    })();
    const evRingG = new THREE.Group(); scene.add(evRingG);
    const inCity = (x, z) => { const B = W.bounds; return B && x > B.x0 + 2 && x < B.x1 - 2 && z > B.z0 + 2 && z < Math.min(B.z1, QZ) - 2; };
    function clearSpot(x, z) { for (const b of W.near(x, z, 2)) if (b.on && b.y1 > 0.5 && b.y0 < 2 && x > b.x0 - 0.6 && x < b.x1 + 0.6 && z > b.z0 - 0.6 && z < b.z1 + 0.6) return false; return inCity(x, z); }
    function findSpot(d) {
      const a0 = rnd() * 2 * PI;
      for (let i = 0; i < 12; i++) { const a = a0 + i * PI / 6, x = P.pos.x + Math.sin(a) * d, z = P.pos.z + Math.cos(a) * d; if (clearSpot(x, z)) return { x, z, a }; }
      return null;
    }
    const EVTYPES = ['aide', 'vol', 'course', 'concert', 'marche'];
    function night() { const h = ctx.getHour ? ctx.getHour() : 20; return h >= 20 || h < 5; }
    function forceEvent(type) {
      if (ev) stopEvent();
      const sp = findSpot(type === 'vol' ? 6 : 9); if (!sp) return false;
      ev = { type, t: 0, life: 60, x: sp.x, z: sp.z, h: sp.a, interact: false };
      npc.root.visible = type !== 'course'; npc.root.position.set(sp.x, 0.01, sp.z); npc.root.rotation.y = Math.atan2(P.pos.x - sp.x, P.pos.z - sp.z);
      if (type === 'aide') { ev.interact = true; ev.label = 'Aider le passant perdu'; toast('Un passant semble perdu… va l’aider.', 3); }
      else if (type === 'vol') { ev.life = 25; ev.h = Math.atan2(sp.x - P.pos.x, sp.z - P.pos.z); toast('Au voleur ! Rattrape-le !', 3); }
      else if (type === 'course') {
        ev.life = 20; ev.n = 0;
        const a = Math.atan2(sp.x - P.pos.x, sp.z - P.pos.z), pts = [];
        for (let i = 1; i <= 3; i++) { const x = P.pos.x + Math.sin(a) * i * 9, z = P.pos.z + Math.cos(a) * i * 9; pts.push([x, 1.6, z, a]); }
        ev.rings = rings(evRingG, pts, 2.2); toast('Défi de rue : passe les 3 anneaux en 20 s !', 3);
      } else if (type === 'concert') { ev.interact = true; ev.label = 'Donner un pourboire (5 ₡)'; toast('Un musicien joue au coin de la rue.', 3); }
      else if (type === 'marche') { ev.interact = true; ev.label = 'Grignoter au marché de nuit (8 ₡)'; npc.root.visible = true; stall.visible = true; stall.position.set(sp.x, 0, sp.z); stall.rotation.y = npc.root.rotation.y; npc.root.position.set(sp.x - Math.sin(stall.rotation.y) * 0.9, 0.01, sp.z - Math.cos(stall.rotation.y) * 0.9); toast('Le marché de nuit s’installe à deux pas.', 3); }
      evMark.visible = ev.interact || type === 'vol';
      return true;
    }
    function stopEvent() {
      npc.root.visible = false; evMark.visible = false; stall.visible = false;
      while (evRingG.children.length) evRingG.remove(evRingG.children[0]);
      ev = null;
    }
    addIt({ get x() { return ev ? npc.root.position.x : 0; }, get z() { return ev ? npc.root.position.z : 0; }, r: 2, y: 0.01,
      when: () => !!ev && ev.interact && !S, get label() { return ev ? ev.label : ''; },
      act: () => {
        if (!ev) return;
        if (ev.type === 'aide') { pay(25); sfx('win'); toast('« Merci, sans toi je tournais encore en rond ! » +25 ₡', 3); ev.done = true; }
        else if (ev.type === 'concert') { if (pay(-5)) { sfx('win'); toast('Le musicien te salue d’un riff endiablé.', 3); ev.interact = false; ev.done = true; } else toast('Pas assez de crédits.'); }
        else if (ev.type === 'marche') { if (pay(-8)) { sfx('win'); toast('Brochettes épicées et jus de mangue… un délice.', 3); ev.interact = false; ev.done = true; } else toast('Pas assez de crédits.'); }
        stopEvent();
      } });
    function events(dt, T) {
      if (ev) {
        ev.t += dt;
        if (ev.type === 'vol') {
          const sp = 5.2, nx = npc.root.position.x + Math.sin(ev.h) * sp * dt, nz = npc.root.position.z + Math.cos(ev.h) * sp * dt;
          if (clearSpot(nx, nz)) { npc.root.position.x = nx; npc.root.position.z = nz; } else ev.h += PI / 2;
          npc.root.rotation.y = ev.h; LY.animate(npc, dt, 'move', sp, T, 0);
          if (Math.hypot(P.pos.x - npc.root.position.x, P.pos.z - npc.root.position.z) < 1.6) { pay(40); sfx('win'); toast('Voleur rattrapé ! Le sac est rendu. +40 ₡', 3); lastResult = { game: 'vol', score: 1 }; stopEvent(); return; }
        } else if (ev.type === 'course') {
          if (ringPass(ev.rings, P.pos.x, P.pos.y + 1, P.pos.z)) ev.n++;
          setHud('Défi de rue · ' + ev.n + '/3', Math.max(0, Math.ceil(ev.life - ev.t)) + ' s');
          if (ev.n >= 3) { pay(30); sfx('win'); hud.classList.remove('on'); toast('Défi réussi ! +30 ₡', 3); lastResult = { game: 'course', score: 1 }; stopEvent(); return; }
        } else if (npc.root.visible) LY.animate(npc, dt, ev.type === 'concert' ? 'dance' : 'idle', 0, T, 0);
        if (evMark.visible) evMark.position.set(npc.root.position.x, 2.4 + Math.sin(T * 3) * 0.1, npc.root.position.z), evMark.rotation.y = T * 2;
        if (ev && (ev.t > ev.life || P.ly10 || ctx.getDrive())) { if (ev.type === 'vol' || ev.type === 'course') { toast(ev.type === 'vol' ? 'Le voleur s’est échappé…' : 'Défi raté !', 2.5); hud.classList.remove('on'); } stopEvent(); }
        return;
      }
      if (P.ly10 || P.ship || P.room || S || ctx.getDrive() || !inCity(P.pos.x, P.pos.z)) return;
      evT -= dt;
      if (evT <= 0) {
        evT = 70 + rnd() * 40;
        let type = EVTYPES[Math.floor(rnd() * EVTYPES.length)];
        if (type === 'marche' && !night()) type = 'aide';
        forceEvent(type);
      }
    }

    /* ===================== Cascades à score (véhicules) ===================== */
    const stunt = { air: 0, spin: 0, lastYaw: 0, v: null };
    function stunts(dt) {
      const v = ctx.getDrive();
      if (!v || v.boat || v.mode === 'air' || (v.spec && (v.spec.kind === 'plane' || v.spec.kind === 'heli'))) { stunt.air = 0; stunt.v = null; return; }
      if (stunt.v !== v) { stunt.v = v; stunt.air = 0; stunt.lastYaw = v.yaw; }
      if (v.ground && Math.abs(v.speed) > 10 && !P.ly10) for (const r of RAMPS) {
        const dx = v.pos.x - r.x, dz = v.pos.z - r.z, lon = dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw), lat = dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw);
        if (lon > 0 && lon < r.len && Math.abs(lat) < r.w / 2 && Math.cos(v.yaw - r.yaw) > 0.6 && v.speed > 0) { v.vel.y = Math.max(v.vel.y, 7 + v.speed * 0.25); v.ground = false; stunt.air = 0.01; stunt.spin = 0; sfx('door'); }
      }
      if (!v.ground) {
        stunt.air += dt; stunt.spin += Math.abs(wrap(v.yaw - stunt.lastYaw));
        if (stunt.air > 0.5) setHud('Cascade ! ' + stunt.air.toFixed(1) + ' s', Math.round(stunt.spin * 57) + '°');
      } else if (stunt.air > 0.6) {
        const score = Math.round(stunt.air * 50 + stunt.spin * 20);
        const rec = best('cascade', score);
        pay(Math.round(score / 10)); sfx('win'); hud.classList.remove('on');
        toast('Cascade : ' + score + ' pts' + (rec ? ' · record !' : '') + ' +' + Math.round(score / 10) + ' ₡', 3);
        lastResult = { game: 'cascade', score };
        stunt.air = 0;
      } else if (stunt.air > 0) { stunt.air = 0; hud.classList.remove('on'); }
      stunt.lastYaw = v.yaw;
    }

    /* ===================== Mise à jour visuelle ===================== */
    function update(dt, T) {
      TG.visible = !P.ly10 && !P.ship; LG.visible = !!P.ly10;
      { const vol = !!S && S.kind !== 'game' && S.kind !== 'ride' && S.kind !== 'kart'; for (const r of WINGR) r.m.visible = vol; for (const t of THERM) t.m.visible = vol; } // anneaux et colonnes de vol : seulement pendant un saut
      fair.ang += dt * 0.12;
      if (TG.visible) {
        fair.wheel.rotation.z = fair.ang;
        fair.gond.forEach((g, i) => { const a = fair.ang + i * PI / 4; g.position.set(fair.W.x + Math.cos(a) * fair.W.r, fair.W.y + Math.sin(a) * fair.W.r, fair.W.z); });
        for (const t of THERM) t.m.rotation.y = T * 0.3;
        const rv = kart.rival; // kart rival qui tourne en continu (plus vite pendant une course)
        const rsp = S && S.kind === 'kart' ? 14 : 9;
        const da = rsp * dt / ((KT.rx + KT.rz) / 2); rv.a -= da; if (S && S.kind === 'kart') rv.prog += da;
        rv.m.position.set(KT.x + Math.sin(rv.a) * KT.rx, 0.02, KT.z + Math.cos(rv.a) * KT.rz);
        rv.m.rotation.y = Math.atan2(-KT.rx * Math.cos(rv.a), KT.rz * Math.sin(rv.a));
        LY.animate(rv.c, dt, rv.c.gltf ? 'drive' : 'idle', 0, T, 0);
        if (!rv.c.gltf) seat(rv.c);
        if (!(S && S.kind === 'ride' && S.ride === 'coaster')) { const u = (((T * 0.02) % 1) + 1) % 1 || 0, p = fair.coaster.getPointAt(u), tg = fair.coaster.getTangentAt(u); if (!S || S.ride !== 'coaster') { fair.car.position.set(p.x, p.y + 0.1, p.z); fair.car.rotation.order = 'YXZ'; fair.car.rotation.y = Math.atan2(tg.x, tg.z); fair.car.rotation.x = -Math.asin(clamp(tg.y, -1, 1)); } }
      }
      if (LG.visible && S && S.kind === 'arena') for (const o of ORBS) if (!o.got) o.m.rotation.y = T * 2;
      if (S && S.kind === 'arena') {
        S.left -= dt;
        if (!P.ground) P.vy += 11 * dt; // gravité réduite
        for (const o of ORBS) if (!o.got && Math.hypot(P.pos.x - o.x, P.pos.y + 1 - o.y, P.pos.z - o.z) < 1.6) { o.got = true; o.m.visible = false; S.got++; sfx('ui'); }
        const A = L.arena, d = Math.hypot(P.pos.x - A.x, P.pos.z - A.z);
        if (d > A.r - 0.8) { P.pos.x = A.x + (P.pos.x - A.x) * (A.r - 0.8) / d; P.pos.z = A.z + (P.pos.z - A.z) * (A.r - 0.8) / d; }
        setHud('Arène anti-gravité · ' + S.got + '/' + ORBS.length, Math.max(0, Math.ceil(S.left)) + ' s');
        if (S.got >= ORBS.length || S.left <= 0 || !P.ly10) {
          const got = S.got; for (const o of ORBS) o.m.visible = false;
          if (got >= ORBS.length) best('arene', Math.round((45 - S.left) * 10) / 10, true);
          lastResult = { game: 'arena', score: got };
          end('Arène — ' + got + ' orbes' + (got >= ORBS.length ? ' · parfait !' : ''), got * 3);
        }
      }
      // pose du héros pendant les sessions
      const s = S;
      if (s) {
        const r = hero.root;
        if (s.kind === 'wing' || (s.kind === 'glide' && s.glider === 'delta') || s.kind === 'fall') {
          r.rotation.order = 'YXZ'; r.rotation.y = s.h; r.rotation.x = s.kind === 'fall' ? 1.2 : 1.35; r.rotation.z = 0;
          r.position.set(P.pos.x, P.pos.y + 0.9, P.pos.z);
        } else if (s.kind === 'canopy' || s.kind === 'glide') {
          r.rotation.order = 'YXZ'; r.rotation.x = -0.28; r.rotation.y = s.h; r.rotation.z = 0;
          if (s.glider === 'para' && !hero.gltf) seat(hero);
        } else if (s.kind === 'kart' || s.kind === 'ride') {
          r.rotation.order = 'YXZ'; r.rotation.y = s.kind === 'kart' || s.ride === 'coaster' ? s.h : PI / 2; r.rotation.x = s.ride === 'coaster' ? (s.pitch || 0) : 0;
          if (!hero.gltf) seat(hero);
          r.position.set(P.pos.x, P.pos.y + (s.kind === 'kart' ? 0.12 : 0), P.pos.z);
          if (s.kind === 'kart') { kart.m.position.set(P.pos.x, 0.01, P.pos.z); kart.m.rotation.y = s.h; r.position.x -= Math.sin(s.h) * 0.25; r.position.z -= Math.cos(s.h) * 0.25; }
        } else if (s.kind === 'game' || s.kind === 'drone') r.rotation.y = s.kind === 'game' ? s.h : r.rotation.y;
        // voilures
        if (suit.parent !== r) r.add(suit);
        suit.visible = s.kind === 'wing';
        if (harness.parent !== r) r.add(harness);
        harness.visible = s.kind === 'canopy' || (s.kind === 'glide' && s.glider === 'para');
        const wing = s.kind === 'canopy' ? canopy : s.kind === 'glide' ? (s.glider === 'delta' ? delta : para) : null;
        for (const o of [canopy, delta, para]) o.visible = o === wing;
        if (wing) {
          wing.position.set(P.pos.x, P.pos.y + (wing === delta ? 0.6 : 0.2), P.pos.z);
          wing.rotation.set(0, s.h, 0);
          if (wing !== delta) { wing.position.y += wing === para ? 5.4 : 4.4; wing.children[0].position.y = 0; }
        }
      }
      if (!s || s.kind !== 'drone') drone.visible = false;
      events(dt, T); stunts(dt);
    }
    /* ===== Pose du héros en vol (après LY.animate) : combinaison ailée bras/jambes écartés, parachute assis bras levés sur les commandes ===== */
    const _t = new V3(), _w = [new V3(), new V3()];
    let pull = [0, 0];
    function pose(c, dt) {
      const s = S; brakes.visible = false;
      if (!s || !LY.Postures) return;
      const r = c.root, h = s.h || 0, f = (x, z) => { r.position.x += Math.sin(h) * x; r.position.z += Math.cos(h) * x; r.position.y += z; };
      const chute = s.kind === 'canopy' || (s.kind === 'glide' && s.glider === 'para');
      if (s.kind === 'wing' || s.kind === 'fall') {
        r.position.set(P.pos.x - Math.sin(h) * 0.9, P.pos.y + 0.3, P.pos.z - Math.cos(h) * 0.9);
        r.rotation.x = s.kind === 'wing' ? 1.3 : 1.2; r.updateMatrixWorld(true);
        const Q = s.kind === 'wing' ? SUIT : { H: [[-0.85, 1.52, 0.1], [0.85, 1.52, 0.1]], F: [[-0.34, 0.26, 0.1], [0.34, 0.26, 0.1]] };
        LY.Postures.apply(c, 'assis', { keepHip: true, iters: 12, H: Q.H.map((q) => r.localToWorld(new V3(q[0], q[1], q[2]))), F: Q.F.map((q) => r.localToWorld(new V3(q[0], q[1], q[2]))) });
      } else if (chute) {
        f(0.3, 0); r.updateMatrixWorld(true);
        const dtt = dt || 0.016, ix = s.ix || 0, k = 1 - Math.exp(-6 * dtt);
        pull[0] += (Math.max(0, ix) - pull[0]) * k; pull[1] += (Math.max(0, -ix) - pull[1]) * k; // ix>0 : virage à droite = commande droite (x−) tirée
        const H = [-1, 1].map((sx, i) => r.localToWorld(new V3(sx * 0.27, 1.98 - 0.45 * pull[i] + (s.kind === 'canopy' ? 0 : 0), 0.2 + 0.08 * pull[i])));
        const F = [-1, 1].map((sx) => r.localToWorld(new V3(sx * 0.15, 0.3, 0.44)));
        LY.Postures.apply(c, 'assis', { keepHip: true, iters: 12, H, F });
        const wing = s.kind === 'canopy' ? canopy : para, sp = wing === para ? 5.4 : 4.2, ch = wing === para ? 2.0 : 1.8;
        wing.updateMatrixWorld(true);
        const pa = brakes.geometry.attributes.position, lp = [-1, 1];
        for (let i = 0; i < 2; i++) {
          wing.localToWorld(_t.set(lp[i] * sp * 0.42, wing.userData.under(lp[i] * sp * 0.42, -ch * 0.42) - 0.02, -ch * 0.42));
          pa.setXYZ(i * 2, _t.x, _t.y, _t.z); pa.setXYZ(i * 2 + 1, H[i].x, H[i].y, H[i].z);
        }
        pa.needsUpdate = true; brakes.visible = true;
      }
    }
    function seat(c) {
      if (!c.legL) return;
      for (const Lg of [c.legL, c.legR]) { Lg.t.rotation.x = -1.35; Lg.k.rotation.x = 1.55; }
      c.legL.t.rotation.z = -0.12; c.legR.t.rotation.z = 0.12;
    }

    /* ===================== Caméra (drone, montagnes russes) ===================== */
    const camT = new V3(), camL = new V3();
    function cameraHook(dt) {
      if (!S || !camera) return false;
      if (S.kind === 'drone') {
        camT.set(S.pos.x - Math.sin(S.h) * 6, S.pos.y + 2.4, S.pos.z - Math.cos(S.h) * 6);
        camera.position.lerp(camT, 1 - Math.exp(-6 * dt)); camL.copy(S.pos); camera.lookAt(camL); return true;
      }
      if (S.kind === 'wing' || S.kind === 'glide' || S.kind === 'kart' || (S.kind === 'ride' && S.ride === 'coaster')) {
        const gl = S.kind === 'glide', d = S.kind === 'kart' ? 5 : S.kind === 'ride' ? 6 : gl ? 9 : 6, up = S.kind === 'kart' ? 2.2 : gl ? 4.2 : 1.8;
        camT.set(P.pos.x - Math.sin(S.h) * d, P.pos.y + up, P.pos.z - Math.cos(S.h) * d);
        camera.position.lerp(camT, 1 - Math.exp(-5 * dt)); camL.set(P.pos.x + Math.sin(S.h) * 4, P.pos.y + (gl ? 2.6 : 0.5), P.pos.z + Math.cos(S.h) * 3); camera.lookAt(camL);
        const cam = ctx.getCam && ctx.getCam(); if (cam) cam.yaw = S.h + PI;
        return true;
      }
      return false;
    }

    /* ===================== API ===================== */
    function prompt() {
      if (!S) return null;
      if (S.kind === 'fall' && S.plane) return { label: 'Déployer la combinaison ailée', act: () => { if (S && S.kind === 'fall') { S.kind = 'wing'; S.rings = 0; sfx('ui'); } } };
      if (S.kind === 'ride') return { label: 'Descendre', act: () => endRide(S) };
      if (S.kind === 'game') return S.phase === 'aim' ? { label: 'Frapper', act: () => { hitReq = true; } } : null;
      if (S.kind === 'drone') return { label: 'Abandonner la course', act: () => end('Course abandonnée.', 0) };
      if (S.kind === 'kart' && S.spd < 1) return { label: 'Abandonner', act: () => { P.pos.set(S.back.x, 0.01, S.back.z); end('Course abandonnée.', 0); } };
      return null;
    }
    function bailPrompt(v) {
      if (!v || v.mode !== 'air' || P.ly10) return null;
      const agl = v.pos.y - groundAt(v.pos.x, v.pos.z, v.pos.y);
      if (agl < 35) return null;
      return { label: 'Sauter en parachute', act: () => ctx.bail(v) };
    }
    function anim() {
      if (!S) return null;
      if (S.kind === 'kart' || S.kind === 'ride') return hero.gltf ? 'drive' : 'idle';
      if (S.kind === 'game' || S.kind === 'drone') return 'idle';
      if (S.kind === 'arena') return null;
      return 'air';
    }
    function marks() {
      if (P.ly10) return [{ x: L.arena.x, z: L.arena.z, col: '#ffd27a', lbl: 'A' }, { x: L.drone.x, z: L.drone.z, col: '#ffd27a', lbl: 'D' }];
      return [{ x: -270, z: 18, col: '#ffd27a', lbl: 'F' }, { x: KT.x, z: KT.z, col: '#ffd27a', lbl: 'K' }, { x: SP.x, z: SP.z, col: '#ffd27a', lbl: '▲' }];
    }
    return {
      step, update, prompt, bailPrompt, anim, pose, marks, startFall, camera: cameraHook,
      get busy() { return !!S && S.kind !== 'arena'; },
      get session() { return S; },
      get event() { return ev; },
      get last() { return lastResult; },
      forceEvent, stopEvent,
      start: (k, a) => ({ ride: () => startRide(a || 'roue'), game: () => startGame(a || 'bowling', P.pos.x, P.pos.z, 0), kart: startKart, drone: startDrone, arena: startArena, flight: () => startFlight(a || 'para') })[k](),
      hit: (q) => { if (S && S.kind === 'game') { if (S.phase === 'wait') { S.phase = 'aim'; } hit(q); } },
      end: () => end('', 0),
      ramps: RAMPS, spots: { spire: SP, kart: KT, L, fair: fair.W },
    };
  };
})();
