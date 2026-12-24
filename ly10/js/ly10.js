/* LY10 — Acte III : Néo-Ardent, la ville futuriste aux couloirs aériens (étape 9). */
(function () {
  'use strict';
  const LY = window.LY;
  const OX = 0, OZ = -2700, PITCH = 60, ROAD = 20, HALF = 220; // le monde flotte très loin au nord de Solène
  const LANES = [24, 48, 72];
  const LANE_COL = [0xffb347, 0xff7a3c, 0xff4fd8];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const NAMES = ['Cuivre', 'Ambre', 'Braise', 'Lumen', 'Zénith', 'Aurore', 'Ardent'];
  const PORT = { x: 112, z: 50 }; // quai d'Exode (retour)

  LY.makeLY10 = function (ctx) {
    const { scene, W, P, hero, camera, hemi, amb, sun, getCam, getMis, enter, radioWorld } = ctx;
    const G = LY.gfx;
    const L = { active: false, bounds: { x0: OX - HALF, x1: OX + HALF, z0: OZ - HALF, z1: OZ + HALF }, cars: [] };
    const g = new THREE.Group(); g.visible = false; scene.add(g); L.group = g;
    const mLit = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 8, specular: 0x1a120c });
    if (LY.Mat) LY.Mat.apply(mLit, 'sol');
    const mGlow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), mVitre = new THREE.MeshBasicMaterial({ vertexColors: true });   // vitres : verre gris-bleu le jour, bureaux éclairés la nuit
    const hull = new LY.Builder(), glow = new LY.Builder(), vitres = new LY.Builder();
    const C = (c, k) => new THREE.Color(c).multiplyScalar(k || 1);
    let seed = 20261;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const col = (x0, y1, z0, x1, z1, yb) => W.addCollider({ x0, x1, y0: yb || 0, y1, z0, z1, on: true });

    /* ---------- Sol, rues, couloirs ---------- */
    const lines = []; for (let k = -3; k <= 3; k++) lines.push(k * PITCH);
    hull.box(OX - 260, -0.2, OZ - 260, OX + 260, 0, OZ + 260, C(0x5a5751));   // dallage minéral
    for (const k of lines) {
      hull.box(OX + k - ROAD / 2, 0, OZ - HALF - 20, OX + k + ROAD / 2, 0.03, OZ + HALF + 20, C(0x1d1d1e));
      hull.box(OX - HALF - 20, 0, OZ + k - ROAD / 2, OX + HALF + 20, 0.04, OZ + k + ROAD / 2, C(0x1d1d1e));
      for (const s of [-1, 1]) {
        glow.box(OX + k + s * (ROAD / 2 - 0.4) - 0.2, 0.05, OZ - HALF - 20, OX + k + s * (ROAD / 2 - 0.4) + 0.2, 0.09, OZ + HALF + 20, C(0xffb347, 1.4));
        glow.box(OX - HALF - 20, 0.06, OZ + k + s * (ROAD / 2 - 0.4) - 0.2, OX + HALF + 20, 0.1, OZ + k + s * (ROAD / 2 - 0.4) + 0.2, C(0xff7a3c, 1.4));
      }
    }
    // portiques lumineux : un cadre tous les 50 m sur chaque couloir (une couleur par altitude)
    for (let li = 0; li < 3; li++) {
      const y = LANES[li], c = C(LANE_COL[li], 1.5);
      for (const k of lines) for (let s = -HALF; s <= HALF; s += 50) {
        // rue nord-sud (x = k), cadre dans le plan x
        glow.box(OX + k - 7, y - 3, OZ + s - 0.2, OX + k - 6.6, y + 3, OZ + s + 0.2, c); glow.box(OX + k + 6.6, y - 3, OZ + s - 0.2, OX + k + 7, y + 3, OZ + s + 0.2, c);
        glow.box(OX + k - 7, y + 2.6, OZ + s - 0.2, OX + k + 7, y + 3, OZ + s + 0.2, c); glow.box(OX + k - 7, y - 3, OZ + s - 0.2, OX + k + 7, y - 2.6, OZ + s + 0.2, c);
        // rue est-ouest (z = k)
        glow.box(OX + s - 0.2, y - 3, OZ + k - 7, OX + s + 0.2, y + 3, OZ + k - 6.6, c); glow.box(OX + s - 0.2, y - 3, OZ + k + 6.6, OX + s + 0.2, y + 3, OZ + k + 7, c);
        glow.box(OX + s - 0.2, y + 2.6, OZ + k - 7, OX + s + 0.2, y + 3, OZ + k + 7, c); glow.box(OX + s - 0.2, y - 3, OZ + k - 7, OX + s + 0.2, y - 2.6, OZ + k + 7, c);
      }
    }

    /* ---------- Tours ---------- */
    const blocks = [], towerRects = [];
    const wallCols = [0x8d877c, 0x62666c, 0x474d55, 0xa39a8a, 0x6e6258];   // bétons, zinc, pierre : teintes de vraies tours
    function windows(x0, z0, x1, z1, h, face, y0) {
      // bandes de fenêtres ambrées sur une face (face : 0=+z 1=-z 2=+x 3=-x)
      const along = face < 2 ? x1 - x0 : z1 - z0;
      for (let y = (y0 || 0) + 5; y < h - 3; y += 6) {
        const n = 3, seg = along / n;
        for (let i = 0; i < n; i++) {
          if (rnd() < 0.28) continue;
          const a = -along / 2 + i * seg + 1.2, b = -along / 2 + (i + 1) * seg - 1.2;
          const cc = C(rnd() < 0.15 ? 0xff4fd8 : rnd() < 0.5 ? 0xffc86b : 0xff9a3c, 1.1);
          const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
          if (face === 0) vitres.box(cx + a, y, z1 + 0.02, cx + b, y + 2.4, z1 + 0.12, cc);
          else if (face === 1) vitres.box(cx + a, y, z0 - 0.12, cx + b, y + 2.4, z0 - 0.02, cc);
          else if (face === 2) vitres.box(x1 + 0.02, y, cz + a, x1 + 0.12, y + 2.4, cz + b, cc);
          else vitres.box(x0 - 0.12, y, cz + a, x0 - 0.02, y + 2.4, cz + b, cc);
        }
      }
    }
    for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) {
      const cx = OX + (i + 0.5) * PITCH, cz = OZ + (j + 0.5) * PITCH;
      if (Math.abs(i + 0.5) < 1 && Math.abs(j + 0.5) < 1) continue; // place centrale
      const hw = 15 + rnd() * 2.5, hd = 15 + rnd() * 2.5, h = 45 + rnd() * rnd() * 120 + (Math.abs(i + 0.5) > 2 ? 0 : 15);
      const c = C(wallCols[(rnd() * wallCols.length) | 0]);
      blocks.push({ cx, cz, hw, hd, h });
      hull.box(cx - 19, 0, cz - 19, cx + 19, 0.5, cz + 19, C(0x6b6862)); // socle de bloc
      const h1 = h * 0.62, h2 = h;
      hull.box(cx - hw, 0.5, cz - hd, cx + hw, h1, cz + hd, c); col(cx - hw, h1, cz - hd, cx + hw, cz + hd);
      const w2 = hw * 0.66, d2 = hd * 0.66;
      hull.box(cx - w2, h1, cz - d2, cx + w2, h2, cz + d2, C(0x3c4249)); col(cx - w2, h2, cz - d2, cx + w2, cz + d2, h1);
      for (let f = 0; f < 4; f++) windows(cx - hw, cz - hd, cx + hw, cz + hd, h1, f);
      for (let f = 0; f < 4; f++) windows(cx - w2, cz - d2, cx + w2, cz + d2, h2, f, h1);
      glow.box(cx - w2, h2, cz - d2, cx + w2, h2 + 0.6, cz + d2, C(rnd() < 0.5 ? 0xffb347 : 0xff4fd8, 1.5)); // couronne
      // acrotère sur la terrasse intermédiaire + édicule technique au sommet (sans tirage)
      const t = 0.4, pc = C(0x6b6862);
      hull.box(cx - hw, h1, cz - hd, cx + hw, h1 + 1, cz - hd + t, pc); hull.box(cx - hw, h1, cz + hd - t, cx + hw, h1 + 1, cz + hd, pc);
      hull.box(cx - hw, h1, cz - hd + t, cx - hw + t, h1 + 1, cz + hd - t, pc); hull.box(cx + hw - t, h1, cz - hd + t, cx + hw, h1 + 1, cz + hd - t, pc);
      const pw = w2 * 0.4, pd = d2 * 0.4;
      hull.box(cx - pw, h2 + 0.6, cz - pd, cx + pw, h2 + 3.6, cz + pd, C(0x4a4f56));
      if (((LY.gfx && LY.gfx.lod) || 0) >= 1) hull.box(cx - pw - 0.15, h2 + 3.6, cz - pd - 0.15, cx + pw + 0.15, h2 + 3.75, cz + pd + 0.15, pc, { bottom: true });
      if (LY.Bat) LY.Bat.stats.ly10++;
      glow.box(cx - 0.25, h2 + 3.75, cz - 0.25, cx + 0.25, h2 + 9, cz + 0.25, C(0xff3a1e, 1.6)); // balise
      towerRects.push([cx - hw, cz - hd, cx + hw, cz + hd]);
    }
    const gMesh = hull.mesh(mLit), glMesh = glow.mesh(mGlow), viMesh = vitres.mesh(mVitre); g.add(viMesh);
    g.add(gMesh, glMesh);

    /* ---------- Place centrale : piste, hologrammes, navette de retour ---------- */
    const padTex = (() => { // calepinage de la place (disque de 80 m) : pierre grise chaude, bandes concentriques claires, rayons, rosace centrale
      const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), m = S / 2, k = S / 80; // k px par mètre
      x.fillStyle = '#6a5a4e'; x.fillRect(0, 0, S, S);
      let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 2600; i++) { const r = rnd() * 40 * k, a = rnd() * 6.283; x.fillStyle = `rgba(${rnd() < 0.5 ? '40,28,20' : '150,130,110'},${0.05 + rnd() * 0.08})`; x.fillRect(m + Math.cos(a) * r, m + Math.sin(a) * r, 6 + rnd() * 14, 6 + rnd() * 14); } // pierres plus ou moins usées
      for (let i = 0; i < 36; i++) { const a = i * Math.PI / 18; x.strokeStyle = 'rgba(190,170,145,0.55)'; x.lineWidth = 0.35 * k; x.beginPath(); x.moveTo(m + Math.cos(a) * 9 * k, m + Math.sin(a) * 9 * k); x.lineTo(m + Math.cos(a) * 38 * k, m + Math.sin(a) * 38 * k); x.stroke(); } // rayons en pierre claire
      for (const [r, w, col] of [[9, 0.9, '#a8957c'], [16, 0.6, '#9a8670'], [23.5, 1.4, '#a8957c'], [31, 0.6, '#9a8670'], [38.6, 2.6, '#7e6c5c']]) { x.strokeStyle = col; x.lineWidth = w * k; x.beginPath(); x.arc(m, m, r * k, 0, 7); x.stroke(); }
      x.fillStyle = '#8c7864'; x.beginPath(); x.arc(m, m, 8.5 * k, 0, 7); x.fill();               // rosace centrale
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r1 = (i % 2 ? 5.5 : 8) * k; x.fillStyle = i % 2 ? '#5e4c40' : '#b49c80'; x.beginPath(); x.moveTo(m, m); x.lineTo(m + Math.cos(a - 0.2) * 2.4 * k, m + Math.sin(a - 0.2) * 2.4 * k); x.lineTo(m + Math.cos(a) * r1, m + Math.sin(a) * r1); x.lineTo(m + Math.cos(a + 0.2) * 2.4 * k, m + Math.sin(a + 0.2) * 2.4 * k); x.fill(); }
      x.strokeStyle = '#c98a4a'; x.lineWidth = 0.25 * k; x.beginPath(); x.arc(m, m, 8.5 * k, 0, 7); x.stroke();     // filet de laiton
      x.fillStyle = 'rgba(214,170,110,0.55)'; x.font = `700 ${Math.round(2.2 * k)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('LY10', m, m + 11.8 * k); // inscription discrète gravée
      const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
    })();
    const padMat = new THREE.MeshPhongMaterial({ map: padTex, color: 0xbcae9e, shininess: 30, specular: 0x3a2c22 }); if (LY.Mat) LY.Mat.apply(padMat, 'sol');
    const pad = new THREE.Mesh(new THREE.CircleGeometry(40, 48), padMat); pad.rotation.x = -Math.PI / 2; pad.position.set(OX, 0.12, OZ); pad.receiveShadow = true; g.add(pad);
    // étape 4 : la place vit au sol — bancs, arbres en bacs, lampadaires, étals et badauds (instances GLB, une passe de dessin par pièce)
    let crowd = null; // foule animée de la place (fonction de mise à jour)
    if (LY.Glb && !LY.Glb.failed) LY.Glb.promise.then(() => {
      const G = LY.Glb, prnd = (() => { let s = 777; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; })();
      const bancs = [], arbres = [], lamps = [], etals = [], gens = [], Y = 0.12;
      const SK = [0x8a5a3c, 0x6a4028, 0xc08a64, 0x4a2c1c, 0xa87050], TS = [0xc94f2c, 0xff9a3c, 0xfff3dd, 0x6a4a3a, 0x8a2a3a, 0xd8b070, 0x3e5a3a];
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.26;
        arbres.push({ x: OX + Math.cos(a) * 30, y: Y, z: OZ + Math.sin(a) * 30, rot: prnd() * 6, s: 0.9 + prnd() * 0.35 });
        bancs.push({ x: OX + Math.cos(a + 0.13) * 26, y: Y, z: OZ + Math.sin(a + 0.13) * 26, rot: -a + Math.PI / 2 + Math.PI });
        lamps.push({ x: OX + Math.cos(a + 0.26) * 34, y: Y, z: OZ + Math.sin(a + 0.26) * 34, rot: -a }); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.9; etals.push({ x: OX + Math.cos(a) * 18, y: Y, z: OZ + Math.sin(a) * 18, rot: -a - Math.PI / 2 }); }
      // foule vivante : marcheurs sur des cercles (deux sens), arrêts aux étals, groupes qui discutent et gesticulent ; s'écartent/s'arrêtent devant le joueur
      const lod = (LY.gfx && LY.gfx.lod) | 0, NWK = [10, 18, 28, 36][lod], PA = [0x2a1e18, 0x3a2a20, 0x4a3a2a, 0x6a5a48, 0x1e1612, 0x5a3424];
      const ppl = [], RAD = [[10, 14], [19.5, 21], [22, 24], [37, 39]];
      for (let i = 0; i < NWK; i++) { const ring = RAD[i % 4];
        ppl.push({ walk: true, r: ring[0] + prnd() * (ring[1] - ring[0]), a: prnd() * 6.283, dir: prnd() < 0.5 ? -1 : 1, v0: 0.95 + prnd() * 0.5, v: 1, ph: prnd() * 6, pause: 0, cool: 3 + prnd() * 8,
          sc: 0.9 + prnd() * 0.16, shirt: TS[Math.floor(prnd() * TS.length)], pants: PA[Math.floor(prnd() * PA.length)], b: i % 2, v8: (i * 5 + 3) % 12 }); }
      for (let k = 0; k < 9; k++) { // groupes immobiles qui discutent
        const a = prnd() * Math.PI * 2, r = 12 + prnd() * 22, cx = OX + Math.cos(a) * r, cz = OZ + Math.sin(a) * r, n = 2 + Math.floor(prnd() * 2);
        if (Math.abs(cx - OX) < 3 && cz > OZ) continue; // couloir d'arrivée du joueur
        for (let m = 0; m < n; m++) { const bb = m / n * Math.PI * 2 + prnd(), px = cx + Math.cos(bb) * 0.75, pz = cz + Math.sin(bb) * 0.75;
          ppl.push({ walk: false, x: px, z: pz, rot: Math.atan2(-(cz - pz), cx - px), ph: prnd() * 6, sc: 0.9 + prnd() * 0.16, shirt: TS[Math.floor(prnd() * TS.length)], pants: PA[Math.floor(prnd() * PA.length)], b: (k + m) % 2, v8: (k * 3 + m * 5 + 1) % 12 }); }
      }
      const NP = ppl.length, D = { f: G.foule(NP, { shadow: lod >= 2 }) };
      if (D.f) {
        g.add(D.f.group);
        crowd = function (dt, T) {
          D.f.begin(); const qx = P.pos.x, qz = P.pos.z;
          for (const w of ppl) {
            let x, z, rot, sw = 0, gest = 0;
            if (w.walk) {
              x = OX + Math.cos(w.a) * w.r; z = OZ + Math.sin(w.a) * w.r;
              const fx = -Math.sin(w.a) * w.dir, fz = Math.cos(w.a) * w.dir, nx = x + fx * 1.2, nz = z + fz * 1.2;
              const block = Math.hypot(nx - qx, nz - qz) < 1.2 || Math.hypot(x - qx, z - qz) < 1.0;
              w.cool -= dt;
              if (w.pause > 0) w.pause -= dt;
              else if (w.cool < 0 && w.r > 19 && w.r < 21.5) { // devant un étal (r 18) : on s'arrête regarder
                const e = ((w.a - 0.9) / (Math.PI / 3)); if (Math.abs(e - Math.round(e)) < 0.03) { w.pause = 3 + Math.random() * 6; w.cool = 12; } }
              const tv = w.pause > 0 || block ? 0 : w.v0; w.v += (tv - w.v) * Math.min(1, dt * 4);
              w.a += w.dir * w.v * dt / w.r; w.ph += w.v * dt * 4.3;
              rot = w.pause > 0 ? Math.atan2(-(OZ - z), OX - x) : Math.atan2(-fz, fx);
              sw = Math.sin(w.ph) * Math.min(1, w.v / 0.9) * 0.5; gest = w.pause > 0 ? Math.sin(T * 1.3 + w.ph) * 0.12 : 0;
            } else { x = w.x; z = w.z; rot = w.rot + Math.sin(T * 0.4 + w.ph) * 0.15; gest = Math.max(0, Math.sin(T * 1.9 + w.ph * 3)) * 0.55 * (Math.sin(T * 0.31 + w.ph) > 0.2 ? 1 : 0.15); }
            const k = w.sc, mv = w.walk && w.v > 0.15, y = Y; // le balancement vertical vient désormais de la capture de mouvement
            D.f.add(w.v8, x, y, z, rot, k, w.shirt, w.pants, sw, -sw * 0.8 - gest, sw * 0.8 + gest * 0.3, mv ? w.ph : null);
          }
          D.f.end();
        };
        crowd(0, 0);
      }
      L.crowd = { count: () => ppl.length, walkers: () => ppl.filter(w => w.walk).length };
      const sp = (n, l, k) => G.prop && G.prop(n) ? G.place(G.prop(n), k ? l.map((o) => Object.assign({}, o, { s: (o.s || 1) * k })) : l, { lo: G.prop(n + '_l') }) : G.place(n, l);  // mobilier Sculta si chargé
      g.add(sp('banc', bancs), G.placeTrees(arbres, { wind: true }, [0.45, 0.55, 0]), sp('lampadaire', lamps, 1.2), G.place(G.prop && G.prop('etal') || 'etal', etals, { lo: G.prop && G.prop('etal_l') }));
    }).catch(() => {});
    const ring = new THREE.Mesh(new THREE.TorusGeometry(10, 0.3, 8, 48), new THREE.MeshBasicMaterial({ color: 0xff4fd8, fog: false })); ring.position.set(OX, 30, OZ); ring.rotation.x = Math.PI / 2; g.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(6, 0.25, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffc86b, fog: false })); ring2.position.set(OX, 30, OZ); g.add(ring2);
    const holo = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 36, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); holo.position.set(OX, 18, OZ); g.add(holo);
    const signs = [];
    function sign(text, x, y, z, ry, w, col) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 5), new THREE.MeshBasicMaterial({ map: LY.textTexture(text, { color: col, size: 60, w: 640, h: 128, blur: 12 }), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.rotation.y = ry; g.add(m); signs.push(m);
    }
    sign('NÉO-ARDENT', OX, 58, OZ - 60 - 19.2, 0, 34, '#ffc86b');
    sign('COULOIRS AÉRIENS', OX + 60 + 19.2, 40, OZ + 5, -Math.PI / 2, 30, '#ff7ad8');
    sign('LUMEN · CITÉ', OX - 60 - 19.2, 44, OZ - 5, Math.PI / 2, 30, '#ff9a3c');
    sign('ALT. 24 · 48 · 72', OX, 36, OZ + 60 + 19.2, Math.PI, 30, '#ffd27a');
    // navette de retour
    const SH = { x: OX, z: OZ + 24 };
    {
      const b = new LY.Builder(), gb = new LY.Builder();
      b.box(-2.6, 0, -1, 2.6, 3.6, 1, C(0xb89a7c)); gb.box(-2, 0.3, 1.02, 2, 3.3, 1.1, C(0xff9a3c, 1.3)); gb.box(-2.8, 3.6, -1.2, 2.8, 3.9, 1.2, C(0xffc86b, 1.4));
      const grp = new THREE.Group(); grp.add(b.mesh(mLit), gb.mesh(mGlow)); grp.position.set(SH.x, 0.1, SH.z); g.add(grp);
      col(SH.x - 2.6, 3.6, SH.z - 1, SH.x + 2.6, SH.z + 1);
      const t = new THREE.Mesh(new THREE.PlaneGeometry(5, 1), new THREE.MeshBasicMaterial({ map: LY.textTexture('NAVETTE · SOLÈNE', { color: '#ffc86b', size: 60, w: 640, h: 120, blur: 8 }), transparent: true, depthWrite: false })); t.position.set(SH.x, 4.8, SH.z + 1.3); g.add(t);
    }
    W.interactions.push({
      x: SH.x, z: SH.z + 2.8, y: 0, r: 3.4, when: () => L.active, label: 'Navette — retour à Solène (quai d’Exode)',
      act: () => LY.game.fade(() => L.leave(), 'Solène, 2026. Le temps n’a pas encore passé…')
    });

    /* ---------- Véhicules volants à disposition ---------- */
    const spots = [['aiguille', -18, -12], ['bastion', 0, -14], ['libellule', 18, -12]];
    for (const [id, dx, dz] of spots) {
      const v = ctx.VS.add(id, OX + dx, 0.16, OZ + dz, Math.PI); L.cars.push(v);
      W.interactions.push({
        get x() { return v.pos.x; }, get z() { return v.pos.z; }, get y() { return v.pos.y; }, r: 3.2, when: () => L.active,
        get label() { return 'Monter — ' + v.spec.name; }, act: () => enter(v)
      });
    }
    for (const v of L.cars) { v.root = v.m.root; }

    /* ---------- Ciel : le même que partout (bleu le jour, orange au couchant, bleu nuit), avec un second soleil et une planète annelée ---------- */
    const sky = new THREE.Group(); sky.visible = false; scene.add(sky); L.sky = sky; // masqué sous l'eau par eau.js
    {
      const cs = W.sky.material;   // palette, nuages, étoiles et météo communs : life.js les met à jour chaque image
      const dome = new THREE.Mesh(new THREE.SphereGeometry(430, 24, 14), new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: cs.uniforms, vertexShader: cs.vertexShader,
        fragmentShader: cs.fragmentShader.replace('gl_FragColor = vec4(c,1.); }', `
            float clair = (1.0 - uNight) * (1.0 - cov * 0.9) * (1.0 - cd * 0.9);
            vec3 s2 = normalize(uSun + 0.42 * normalize(cross(uSun, vec3(0.,1.,0.))) + vec3(0.,0.08,0.)); float b2 = max(dot(d,s2),0.);
            c += uDisc * (smoothstep(0.99985,0.99993,b2) + pow(b2,900.)*0.35) * clair;
            vec3 pc = normalize(vec3(-0.12,0.5,-0.86)); vec3 rt = normalize(cross(pc, vec3(0.,1.,0.))); vec3 up = cross(rt, pc);
            vec2 q = vec2(dot(d,rt), dot(d,up)) * 3.2; float inFront = step(0., dot(d,pc)), lq = length(q);
            float disc = smoothstep(0.503, 0.494, lq) * inFront;
            vec2 r2 = mat2(0.94,-0.34,0.34,0.94) * q; float rr = length(vec2(r2.x, r2.y*3.4));
            float ringM = smoothstep(0.65, 0.67, rr) * smoothstep(1.06, 1.03, rr) * inFront * (0.55 + 0.45*sin(rr*70.));
            vec3 nP = vec3(q, sqrt(max(0.25-lq*lq,0.))) * 2.;
            float lp = clamp(dot(nP, normalize(vec3(0.6,0.3,0.7)))*1.1, 0., 1.);
            vec3 cp = mix(vec3(0.62,0.55,0.47), vec3(0.50,0.41,0.34), 0.5 + 0.5*sin(r2.y*34. + fbm(q*5.)*5.)) * lp;
            // comme une lune en plein jour : la planète se fond dans le ciel, sa part d'ombre disparaît, les nuages passent devant
            float vu = mix(0.42, 0.75, uNight) * (1. - cd*0.95) * (1. - cov*0.9);
            c = mix(c, max(c, cp*mix(1.25, 0.6, uNight) + c*0.35), disc*vu);
            c = mix(c, vec3(0.66,0.58,0.50)*mix(1.2, 0.5, uNight), ringM*(1.-disc*step(r2.y,0.))*vu*0.7);
            gl_FragColor = vec4(c,1.); }`)
      }));
      dome.renderOrder = -3; dome.frustumCulled = false; sky.add(dome);
    }

    /* ---------- Circulation aérienne (voitures IA cinématiques) ---------- */
    const mk = (c1, c2) => {
      const b = new LY.Builder(), gb = new LY.Builder();
      b.box(-0.9, 0.3, -2.1, 0.9, 0.85, 2.1, C(c1)); b.box(-0.7, 0.85, -1.2, 0.7, 1.3, 1.0, C(0x1a1210));
      gb.box(-0.8, 0.5, 2.1, 0.8, 0.6, 2.16, C(0xfff0c8, 1.6)); gb.box(-0.8, 0.5, -2.16, 0.8, 0.6, -2.1, C(0xff3a1e, 1.6)); gb.box(-0.95, 0.2, -1.4, 0.95, 0.28, 1.4, C(c2, 1.5));
      return [b.mesh(mLit), gb.mesh(mGlow)];
    };
    const variants = [mk(0xb8602a, 0xffb347), mk(0xe8d6bc, 0xff4fd8), mk(0x7a2a1a, 0xff7a3c), mk(0x3a2a24, 0xffc86b)];
    const traffic = [], tg = new THREE.Group(); g.add(tg);
    function setCount() {
      const n = Math.round(G.cars * 2.2);
      while (traffic.length < n) {
        const lane = (rnd() * 3) | 0, axisX = rnd() < 0.5, street = lines[(rnd() * lines.length) | 0];
        const dir = (lane + (axisX ? 1 : 0) + (street > 0 ? 1 : 0)) % 2 ? 1 : -1;
        const vr = variants[(rnd() * variants.length) | 0], grp = new THREE.Group();
        grp.add(vr[0].clone(), vr[1].clone()); tg.add(grp);
        traffic.push({ grp, lane, axisX, street, dir, s: -HALF + rnd() * HALF * 2, sp: 14 + rnd() * 18, ph: rnd() * 6 });
      }
      traffic.forEach((c, i) => { c.grp.visible = i < n; });
    }
    G.onChange(setCount); setCount();
    function trafficUpdate(dt, T) {
      const n = Math.round(G.cars * 2.2);
      for (let i = 0; i < traffic.length && i < n; i++) {
        const c = traffic[i];
        c.s += c.dir * c.sp * dt; if (c.s > HALF) c.s = -HALF; else if (c.s < -HALF) c.s = HALF;
        const lat = c.dir * -3.2 * (c.axisX ? -1 : 1), y = LANES[c.lane] + Math.sin(T * 1.3 + c.ph) * 0.3;
        if (c.axisX) { c.grp.position.set(OX + c.s, y, OZ + c.street + lat); c.grp.rotation.y = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
        else { c.grp.position.set(OX + c.street + lat, y, OZ + c.s); c.grp.rotation.y = c.dir > 0 ? 0 : Math.PI; }
      }
    }

    /* ---------- Mini-carte ---------- */
    {
      const S = 1.6, b = L.bounds, c = document.createElement('canvas');
      c.width = Math.ceil((b.x1 - b.x0) * S); c.height = Math.ceil((b.z1 - b.z0) * S);
      const x = c.getContext('2d'), X = (v) => (v - b.x0) * S, Zc = (v) => (v - b.z0) * S;
      x.fillStyle = '#d9d2c6'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#ffffff';
      for (const k of lines) { x.fillRect(X(OX + k - ROAD / 2), 0, ROAD * S, c.height); x.fillRect(0, Zc(OZ + k - ROAD / 2), c.width, ROAD * S); }
      x.fillStyle = '#b9ab9a'; x.strokeStyle = '#8f8270'; x.lineWidth = 1; for (const r of towerRects) { x.fillRect(X(r[0]), Zc(r[1]), (r[2] - r[0]) * S, (r[3] - r[1]) * S); x.strokeRect(X(r[0]), Zc(r[1]), (r[2] - r[0]) * S, (r[3] - r[1]) * S); }
      x.strokeStyle = '#ffc86b'; x.lineWidth = 2; x.beginPath(); x.arc(X(OX), Zc(OZ), 40 * S, 0, 7); x.stroke();
      L.map = { c, X, Z: Zc, S };
    }

    L.zoneName = (x, z) => {
      const dx = x - OX, dz = z - OZ;
      if (Math.hypot(dx, dz) < 42) return 'Place Zénith · Néo-Ardent';
      const nx = Math.round(dx / PITCH), nz = Math.round(dz / PITCH);
      const onX = Math.abs(dx - nx * PITCH) < ROAD / 2 && Math.abs(nx) <= 3, onZ = Math.abs(dz - nz * PITCH) < ROAD / 2 && Math.abs(nz) <= 3;
      if (onX && onZ) return 'Carrefour ' + NAMES[nx + 3];
      if (onX) return 'Avenue ' + NAMES[nx + 3];
      if (onZ) return 'Couloir ' + NAMES[nz + 3];
      return 'Néo-Ardent · Les Tours';
    };

    /* ---------- Entrée / sortie ---------- */
    const hidden = [];
    function keepSet() {
      const s = new Set([g, sky, hero.root]); const m = getMis(); if (m && m.keep) m.keep.forEach((o) => s.add(o));
      for (const v of L.cars) { s.add(v.m.root); if (v.blob) s.add(v.blob); }
      return s;
    }
    function hideCity() { const keep = keepSet(); for (const o of scene.children) if (!o.isLight && !keep.has(o) && o.visible) { o.visible = false; hidden.push(o); } }
    function showCity() { for (const o of hidden) o.visible = true; hidden.length = 0; }
    L.enter = function () {
      if (!L.active) hideCity();
      L.active = true; P.ly10 = true; g.visible = true; sky.visible = true; W.sky.visible = false;
      P.pos.set(OX, 0.16, OZ + 14); P.vy = 0; P.vel.set(0, 0); hero.root.visible = true;
      const cam = getCam(); cam.yaw = 0; cam.pitch = 0.25;
      document.body.classList.add('ly10'); if (radioWorld) radioWorld('ly10');
    };
    // aperçu de Néo-Ardent pour la bande-annonce du menu (le joueur reste où il est)
    L.preview = function (on) {
      on = !!on; if (on === !!L.prev || L.active) return;
      L.prev = on;
      if (on) { hideCity(); g.visible = true; sky.visible = true; W.sky.visible = false; }
      else { g.visible = false; sky.visible = false; W.sky.visible = true; showCity(); }
    };
    L.leave = function () {
      L.active = false; P.ly10 = false; g.visible = false; sky.visible = false; W.sky.visible = true; showCity();
      P.pos.set(PORT.x + 2.5, 0.16, PORT.z); P.vy = 0; P.vel.set(0, 0); getCam().yaw = Math.PI / 2;
      document.body.classList.remove('ly10'); if (radioWorld) radioWorld('terre');
    };
    // accès depuis la navette de l'Arche Lumen (après la fin de l'Acte II)
    const unlockedLY = () => { const m = getMis(); return !!(m && m.done.includes('secret')); };
    W.interactions.push({
      x: 12, z: -1300 + 38, y: 0, r: 3, inside: true, get label() { return unlockedLY() ? 'Navette — piloter jusqu’à LY10 (Néo-Ardent)' : 'Navette LY10 — destination verrouillée'; },
      act: () => {
        if (!unlockedLY()) { LY.game.toast('Cap sur LY10 : termine d’abord l’Acte II.'); return; }
        if (LY.wanted && LY.wanted.level > 0) { LY.game.toast('La police te surveille : impossible de décoller.'); return; }
        LY.voyage.start(); // voyage piloté : de l'orbite à la plateforme de Néo-Ardent
      }
    });

    /* ---------- Mise à jour ---------- */
    /* ---------- Rue dense : devantures, foule et trafic au sol (module générique) ---------- */
    const RD = LY.RueDense ? LY.RueDense.create({
      parent: g, camera, seed: 4242, xs: lines.map(k => OX + k), zs: lines.map(k => OZ + k), rw: ROAD / 2, y: 0.5, roadY: 0.045, ext: 18,
      lanes: [11.5, 12.0], gap: 5.6, footprints: blocks.map(b => [b.cx - b.hw, b.cz - b.hd, b.cx + b.hw, b.cz + b.hd, b.h]),
      makeFeux: true, skip: (x, z) => Math.abs(x - OX) < 1 && Math.abs(z - OZ) < 1, addCollider: W.addCollider,
      groundY: (x, z) => blocks.some(b => Math.abs(x - b.cx) < 19 && Math.abs(z - b.cz) < 19) ? 0.5 : Math.hypot(x - OX, z - OZ) < 40 ? 0.12 : 0.04,
      carY: (x, z) => Math.hypot(x - OX, z - OZ) < 40 ? 0.12 : 0.045,
      env: () => ({ night: 0.85, wet: 0.7, wind: 0.2 }), active: () => L.active, otherCars: () => L.cars.map(v => v.pos), carSpeed: 10
    }) : null;
    L.rue = RD;
    // la vapeur du lac chaud : des volutes aux bords fondus, plus jamais des panneaux rectangulaires
    let vapOk = false;
    function vapeur(lake) {
      if (vapOk) return; vapOk = true;
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 34, R = 16 + (i * 7) % 13, px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r, q = x.createRadialGradient(px, py, 0, px, py, R); q.addColorStop(0, 'rgba(255,255,255,0.22)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); }
      const tx = new THREE.CanvasTexture(c), vus = new Set();
      lake.traverse(o => { const m = o.material, p = o.geometry && o.geometry.parameters; if (m && m.isMeshBasicMaterial && m.transparent && p && p.width === 5 && p.height === 3 && !vus.has(m)) { vus.add(m); m.map = tx; m.fog = true; m.needsUpdate = true; } });
    }
    L.update = function (dt, T, nu = 0, lake = null) {
      if (!L.active && !L.prev) return;
      if (RD && L.active) { RD.update(dt, T, P.pos.x, P.pos.z); if (!document.body.classList.contains('driving')) RD.pushOut(P.pos, 0.35); }
      if (crowd && L.active) crowd(Math.min(dt, 0.1), T);
      ring.rotation.z = T * 0.6; ring2.rotation.x = T * 0.9; holo.rotation.y = T * 0.3; holo.material.opacity = 0.1 + Math.sin(T * 2) * 0.03;
      for (const s of signs) s.material.opacity = 0.85 + Math.sin(T * 3 + s.position.x) * 0.15;
      trafficUpdate(dt, T);
      // limites du monde pour les véhicules
      const b = L.bounds;
      for (const v of L.cars) {
        if (v.pos.x < b.x0 + 4) { v.pos.x = b.x0 + 4; v.vel.x = Math.max(0, v.vel.x); } else if (v.pos.x > b.x1 - 4) { v.pos.x = b.x1 - 4; v.vel.x = Math.min(0, v.vel.x); }
        if (v.pos.z < b.z0 + 4) { v.pos.z = b.z0 + 4; v.vel.z = Math.max(0, v.vel.z); } else if (v.pos.z > b.z1 - 4) { v.pos.z = b.z1 - 4; v.vel.z = Math.min(0, v.vel.z); }
      }
      sky.position.copy(camera.position); sky.scale.setScalar(Math.min(1, camera.far * 0.92 / 430));
      if (lake) vapeur(lake);
      const fd = Math.max(0.0016, G.fog * 0.42); scene.fog.density = fd; mGlow.color.setScalar(0.8 - 0.38 * nu); mVitre.color.setRGB(0.2 + 0.24 * nu, 0.3 + 0.12 * nu, 0.62 - 0.2 * nu); holo.material.opacity = 0.03 - 0.015 * nu; hemi.intensity *= 0.86;   // teintes du ciel, de la brume et des lumières : celles de life.js, selon l'heure
    };
    L.towerRects = towerRects; L.PORT = PORT; L.OX = OX; L.OZ = OZ; L.HALF = HALF;
    LY.ly10 = L;
    return L;
  };
})();
