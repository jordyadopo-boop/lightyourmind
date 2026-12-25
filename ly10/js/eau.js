/* LY10 — étape 12 septies : la plage de Solène, la nage (brasse, plongée, souffle), les engins nautiques
   (jet ski, vedette, voilier, yacht visitable avec ancre), achetables ou volés, et le lac thermal ambré de Néo-Ardent. */
(function () {
  const V3 = THREE.Vector3;
  const SPECS = {
    jetski: { name: 'Jet ski Ambre', len: 2.8, wid: 1.1, hgt: 1.0, maxSpeed: 26, accel: 1.6, steer: 2.3, grip: 2.6, boost: 1.3, camDist: 5.6, camH: 1.4, ride: true, price: 1200, stars: 1, bx: 80, col: 0xff8a3d },
    vedette: { name: 'Vedette Corail', len: 5.6, wid: 2.1, hgt: 1.6, maxSpeed: 20, accel: 1.0, steer: 1.5, grip: 2.2, boost: 1.25, camDist: 8.5, camH: 2.0, price: 3500, stars: 1, bx: 90, col: 0xe8604c },
    voilier: { name: 'Voilier Sirocco', len: 7.0, wid: 2.4, hgt: 2.0, maxSpeed: 12, accel: 0.6, steer: 1.1, grip: 3.4, boost: 1, camDist: 11, camH: 3.4, sail: true, price: 6000, stars: 1, bx: 101, col: 0xf4f4f2 },
    yacht: { name: 'Yacht Soleil d’Or', len: 14, wid: 4.4, hgt: 4.8, maxSpeed: 14, accel: 0.45, steer: 0.7, grip: 2.4, boost: 1.15, camDist: 18, camH: 5.5, yacht: true, price: 25000, stars: 2, bx: 117, col: 0xf8f8f6 }
  };
  const WIND = Math.PI * 0.85; // le vent vient du large (direction d'où il souffle)
  const LAKE = { x: -270, z: -2600, r: 34, y: 0.02 };
  const BEACH = { x0: -150, x1: -96 };

  LY.makeEau = function (ctx) {
    const { scene, W, P, hero, ly10, getMis, getDrive, enter, toast, fade, isTouch } = ctx;
    const G = LY.gfx, QZ = W.quayZ, WY = W.waterY;
    const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.05 }, o || {}));
    const box = (w, h, d, m, x, y, z, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; (p || scene).add(o); return o; };
    const owned = () => { const m = getMis(); return (m && m.flags.boats) || {}; };
    const sfx = (n) => LY.sfx && LY.sfx(n);
    const EN = () => { try { return localStorage.getItem('ly10.lang') === 'en'; } catch (e) { return false; } };
    const TX = (fr, en) => (EN() ? en : fr);
    const LYSEA = { y: -0.5 }; // mer de Néo-Ardent : tout autour des limites du monde, sans bord
    const lyOut = (x, z) => { const b = ly10.bounds, dx = Math.max(b.x0 - x, 0, x - b.x1), dz = Math.max(b.z0 - z, 0, z - b.z1); return Math.hypot(dx, dz); };
    const oldW = (x, z) => { const R = LY.region; return !R || !R.active || R.inOld(x, z); };
    function riverAt(x, z) { const VM = LY.villesMonde; return VM && VM.water ? VM.water(x, z) : null; }

    /* ---------- Sable : grains, vaguelettes de vent et pas dessinés sur une toile, relief doux ---------- */
    let sableT = null;
    function sableMat() {
      if (!sableT) {
        const N = 512, c = document.createElement('canvas'), h = document.createElement('canvas'); c.width = c.height = h.width = h.height = N;
        const x = c.getContext('2d'), y = h.getContext('2d'), I = x.createImageData(N, N), J = y.createImageData(N, N); let a = 77; const rr = () => (a = (a * 16807) % 2147483647) / 2147483647, W2 = Math.PI * 2 / N;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const k = (j * N + i) * 4, gr = rr(), rid = Math.sin((j * 14 + 26 * Math.sin(i * W2 * 3) + 12 * Math.sin(i * W2 * 7 + j * W2 * 2)) * W2), l = 0.5 + 0.5 * Math.sin(i * W2 * 2 + 1.7 * Math.sin(j * W2)) * Math.cos(j * W2 * 3), v = 214 + rid * 7 + (gr - 0.5) * 34 + l * 14;
          I.data[k] = v; I.data[k + 1] = v * 0.985; I.data[k + 2] = v * 0.95; I.data[k + 3] = 255; const b = 128 + rid * 42 + (gr - 0.5) * 60; J.data[k] = J.data[k + 1] = J.data[k + 2] = b; J.data[k + 3] = 255;
        }
        x.putImageData(I, 0, 0); y.putImageData(J, 0, 0);
        sableT = [c, h].map((q) => { const t = new THREE.CanvasTexture(q); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; });
      }
      return mat(0xb8945e, { roughness: 1, metalness: 0, map: sableT[0], bumpMap: sableT[1], bumpScale: 0.02 });
    }

    /* ---------- Plage de Solène ---------- */
    const beachH = (z) => Math.max(-6, 0.01 - (z - (QZ + 0.6)) * 0.11);
    {
      const g = new THREE.PlaneGeometry(BEACH.x1 - BEACH.x0, 60, 8, 24); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const z = p.getZ(i) + QZ + 0.6 + 30; p.setZ(i, z); p.setX(i, p.getX(i) + (BEACH.x0 + BEACH.x1) / 2); p.setY(i, beachH(z) - 0.02); }
      { const u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 4, p.getZ(i) / 4); }
      g.computeVertexNormals();
      const sand = new THREE.Mesh(g, fondEau(sableMat(), WY)); sand.receiveShadow = true; scene.add(sand);
      // parasols, transats et serviettes : js/plage.js (formes galbées, mêmes sur toutes les côtes)
      const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
      x.fillStyle = '#3b2418'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#ffc56b'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.fillText('Plage de Solène', 128, 43);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }));
      sign.position.set(BEACH.x1 - 3, 2.6, QZ - 1); sign.rotation.y = Math.PI; scene.add(sign);
      box(0.1, 2.2, 0.1, mat(0x5a3a26), BEACH.x1 - 4.4, 1.1, QZ - 1); box(0.1, 2.2, 0.1, mat(0x5a3a26), BEACH.x1 - 1.6, 1.1, QZ - 1);
    }

    /* ---------- Particules : écume, sillages, éclaboussures (nombre selon gfx) ---------- */
    const FOAM_G = new THREE.CircleGeometry(1, 32); FOAM_G.rotateX(-Math.PI / 2);
    // écume ronde et douce : dégradé radial (opaque au cœur, nul au bord) — aucune facette visible
    const FOAM_T = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(0.45, 'rgba(255,255,255,0.55)'); g.addColorStop(0.8, 'rgba(255,255,255,0.15)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    // écume posée sur l'eau : dentelle de bulles, jamais un disque blanc plein
    const FOAM_L = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 420; i++) { const a = r() * 6.283, d = Math.pow(r(), 0.6) * 58, k = 1 - d / 62, s = 0.8 + r() * 3.4 * (0.4 + k); x.strokeStyle = x.fillStyle = 'rgba(255,255,255,' + (0.12 + 0.5 * k * r()).toFixed(3) + ')'; x.lineWidth = 0.9; x.beginPath(); x.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, s, 0, 6.283); if (r() < 0.35) x.fill(); else x.stroke(); }
      return new THREE.CanvasTexture(c); })();
    const parts = [], FACE = new THREE.Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
    for (let i = 0; i < 110; i++) {
      const m = new THREE.Mesh(FOAM_G, new THREE.MeshBasicMaterial({ color: 0xdcebf0, map: FOAM_T, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false; m.renderOrder = 3; scene.add(m); parts.push({ m, life: 0, max: 1, vx: 0, vy: 0, vz: 0, s: 1, flat: true });
    }
    const cap = () => [16, 45, 80, 110][Math.max(0, Math.min(3, G.lod | 0))];
    let pi = 0;
    function emit(x, y, z, vx, vy, vz, s, life, flat) {
      const n = cap(); let p = null;
      for (let k = 0; k < n; k++) { const q = parts[(pi + k) % n]; if (q.life <= 0) { p = q; pi = (pi + k + 1) % n; break; } }
      if (!p) return;
      p.m.position.set(x, y, z); p.vx = vx; p.vy = vy; p.vz = vz; p.s = s; p.life = p.max = life; p.flat = flat; p.m.material.map = flat ? FOAM_L : FOAM_T; p.m.rotation.y = flat ? Math.random() * 6.28 : 0; p.m.visible = true;
    }
    function splash(x, y, z, k) {
      const n = Math.round((4 + 6 * (G.lod | 0)) * k);
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 1 + Math.random() * 2; emit(x, y + 0.05, z, Math.cos(a) * r, 2 + Math.random() * 3 * k, Math.sin(a) * r, (0.014 + Math.random() * 0.03) * (0.7 + 0.6 * k), 0.9, false); }
      emit(x, y + 0.02, z, 0, 0, 0, 0.6 * k, 1.4, true);
    }
    function stepParts(dt) {
      for (const p of parts) {
        if (p.life <= 0) continue;
        p.life -= dt; if (p.life <= 0) { p.m.visible = false; continue; }
        const t = 1 - p.life / p.max;
        if (p.flat) { p.m.position.x += p.vx * dt; p.m.position.z += p.vz * dt; p.vx *= Math.exp(-dt); p.vz *= Math.exp(-dt); p.m.scale.setScalar(p.s * (1 + t * 2.5)); p.m.material.opacity = 0.55 * (1 - t); }
        else { p.vy -= 9 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.scale.setScalar(p.s); p.m.quaternion.copy(ctx.camera.quaternion).multiply(FACE); p.m.material.opacity = 0.8 * (1 - t); }  // goutte ronde, face à la caméra
      }
    }

    /* ---------- Modèles des bateaux ---------- */
    const wood = mat(0x9a6238), chrome = mat(0xd9c7a8, { metalness: 0.6, roughness: 0.3 }), dark = mat(0x3a2a20);
    const lamp = new THREE.MeshBasicMaterial({ color: 0xffc56b });
    /* coque sculptée (étape 12 septies bis) : section en V, étrave effilée, relevé de quille à la proue.
     * z0 = poupe, z1 = étrave ; y0..y1 = bas..pont ; segmentation selon LY.gfx.lod */
    const hullW = (t) => t < 0.55 ? 1 - 0.12 * Math.pow(1 - t / 0.55, 3) : Math.max(0.03, Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.55) / 0.45, 1.6))));
    function hullGeo(W, y0, y1, z0, z1, rise) {
      const lod = Math.max(0, Math.min(3, G.lod | 0)), nz = [6, 10, 16, 20][lod], nx = [3, 4, 6, 8][lod];
      const g = new THREE.BoxGeometry(W, y1 - y0, z1 - z0, nx, 2, nz), p = g.attributes.position, hw = W / 2, H = y1 - y0;
      for (let i = 0; i < p.count; i++) {
        const t = Math.min(1, Math.max(0, (p.getZ(i) + (z1 - z0) / 2) / (z1 - z0))), v = Math.min(1, Math.max(0, (p.getY(i) + H / 2) / H)); let x = p.getX(i), y = y0 + v * H;
        const wt = hullW(t) * (0.72 + 0.28 * Math.pow(v, 0.6)); x *= wt;
        const ax = Math.abs(x) / hw, kr = Math.pow(Math.max(0, t - 0.45) / 0.55, 2) * H * (rise == null ? 0.55 : rise);
        if (v < 0.5) y += (1 - v * 2) * (H * 0.28 * ax + kr * (1 - v * 2)); // fond en V + relevé de quille
        y += v * H * 0.12 * Math.pow(Math.max(0, t - 0.6) / 0.4, 2); // tonture vers l'étrave
        p.setXYZ(i, x, y, z0 + t * (z1 - z0));
      }
      g.computeVertexNormals(); return g;
    }
    function hull(W, y0, y1, z0, z1, m, p, rise) {
      const o = new THREE.Mesh(hullGeo(W, y0, y1, z0, z1, rise), m); o.userData.sk = 1; o.castShadow = true; o.receiveShadow = true; p.add(o); return o;
    }
    // pont à la forme de la coque
    function deck(W, y, th, z0, z1, m, p) {
      const n = 14, sh = new THREE.Shape(); sh.moveTo(-W / 2 * hullW(0), z0);
      for (let i = 0; i <= n; i++) { const t = i / n; sh.lineTo(W / 2 * hullW(t), z0 + t * (z1 - z0)); }
      for (let i = n; i >= 0; i--) { const t = i / n; sh.lineTo(-W / 2 * hullW(t), z0 + t * (z1 - z0)); }
      const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, y + th / 2, 0);
      g.computeVertexNormals();
      const o = new THREE.Mesh(g, m); o.userData.sk = 1; o.receiveShadow = true; p.add(o); return o;
    }
    /* lot 6 : coques et superstructures Sculta (models/city/bateau_<id>{,_l1}.glb) posées dès que LY.Glb est prêt ;
     * les pièces de code marquées « sk » sont alors masquées (cabine du yacht conservée à l'intérieur de la coque Sculta). */
    const pend = [], sk = (o) => { o.userData.sk = 1; return o; };
    function skin(out) {
      const Gb = LY.Glb, name = 'bateau_' + out.id + ((LY.gfx && LY.gfx.lod >= 2) ? '' : '_l1');
      if (!Gb.models[name]) return;
      const g = Gb.place(name, [{ x: 0, z: 0, col: out.col }], { shiny: true }); g.rotation.y = -Math.PI / 2; g.name = 'coque_sculta';
      out.root.traverse((o) => { if (o.userData.sk) o.visible = false; }); out.root.add(g); out.glb = g;
    }
    function build(s) {
      const root = new THREE.Group(), hullM = mat(s.col, { roughness: 0.4, metalness: 0.1 });
      const seat = new THREE.Group(); root.add(seat);
      const L = s.len, Wd = s.wid, out = { root, seat, id: s.id, col: s.col }; pend.push(out);
      if (s.id === 'jetski') {
        hull(Wd, 0, 0.5, -L * 0.48, L * 0.52, hullM, root, 0.7);
        hull(Wd + 0.05, 0.02, 0.12, -L * 0.49, L * 0.4, dark, root, 0.2);
        deck(Wd * 0.9, 0.5, 0.04, -L * 0.46, L * 0.4, mat(0x2a1e18), root);
        sk(box(0.4, 0.25, 1.1, dark, 0, 0.62, -0.3, root)); sk(box(0.9, 0.06, 0.06, chrome, 0, 0.95, 0.45, root)); sk(box(0.08, 0.35, 0.08, chrome, 0, 0.78, 0.45, root));
        seat.position.set(0, 0.05, -0.45);
      } else if (s.id === 'vedette' || s.id === 'voilier') {
        hull(Wd, 0, 0.9, -L * 0.5, L * 0.32 + 1.05, hullM, root);
        hull(Wd + 0.05, 0.1, 0.22, -L * 0.505, L * 0.32 + 0.95, mat(0x3b2418), root, 0.3);
        deck(Wd * 0.92, 0.92, 0.05, -L * 0.47, L * 0.32 + 0.9, wood, root);
        if (s.id === 'vedette') {
          const ws = sk(box(Wd * 0.8, 0.5, 0.06, new THREE.MeshStandardMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.45 }), 0, 1.2, 0.6, root)); ws.rotation.x = -0.4;
          sk(box(0.9, 0.5, 0.7, dark, 0, 1.15, -0.4, root)); sk(box(1.4, 0.4, 0.8, mat(0xf1dcb7), 0, 1.1, -1.8, root));
        } else {
          { const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 7, 12), chrome); mast.position.set(0, 4.4, 0.6); mast.castShadow = true; root.add(mast); }
          const boom = new THREE.Group(); boom.position.set(0, 1.4, 0.6); root.add(boom);
          box(0.08, 0.08, 3.2, chrome, 0, 0, -1.6, boom);
          const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.1, 0, 0, 6.2, 0, 0, 0.1, -3.1], 3)); sg.computeVertexNormals();
          const sail = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0xfff1d6, side: THREE.DoubleSide, roughness: 0.9 })); sail.castShadow = true; boom.add(sail);
          sk(box(1.2, 0.5, 1.6, mat(0xf1dcb7), 0, 1.15, -1.6, root));
          out.boom = boom;
        }
      } else {
        // yacht : coque, pont, cabine visitable, pont-soleil, ancre
        hull(Wd, -0.05, 1.55, -7.0, 6.85, hullM, root, 0.5);
        hull(Wd + 0.07, 0.19, 0.41, -7.03, 6.6, mat(0xc9822f), root, 0.2);
        deck(Wd * 0.94, 1.47, 0.06, -6.9, 6.6, wood, root);
        const rail = mat(0xe8dcc4, { metalness: 0.4, roughness: 0.3 });
        for (const sx of [-1, 1]) box(0.06, 0.06, 12.6, rail, sx * 2.05, 2.35, -0.4, root);
        box(4.1, 0.06, 0.06, rail, 0, 2.35, 6.15, root);
        // cabine : murs (porte à l'arrière), toit = pont-soleil
        const cw = mat(0xfff4e0), glass = new THREE.MeshStandardMaterial({ color: 0xffcf8a, transparent: true, opacity: 0.35, roughness: 0.1 });
        box(3.4, 2.2, 0.1, cw, 0, 2.6, 3.5, root);
        for (const sx of [-1, 1]) { box(0.1, 0.9, 5, cw, sx * 1.7, 1.95, 1.0, root); box(0.1, 0.9, 5, glass, sx * 1.7, 2.85, 1.0, root); box(0.1, 0.4, 5, cw, sx * 1.7, 3.5, 1.0, root); }
        box(0.8, 2.2, 0.1, cw, -1.3, 2.6, -1.5, root); box(1.4, 2.2, 0.1, cw, 1.0, 2.6, -1.5, root); box(1.2, 0.5, 0.1, cw, -0.3, 3.45, -1.5, root);
        box(3.5, 0.1, 5.1, wood, 0, 3.75, 1.0, root);
        box(3.5, 0.5, 0.05, rail, 0, 4.05, 3.52, root);
        for (const sx of [-1, 1]) box(0.05, 0.5, 5.1, rail, sx * 1.74, 4.05, 1.0, root);
        // intérieur : canapé, table, lampes chaudes, barre
        box(0.7, 0.45, 2.6, mat(0xe8604c), -1.25, 1.72, 0.8, root); box(0.2, 0.5, 2.6, mat(0xe8604c), -1.55, 2.1, 0.8, root);
        box(0.9, 0.06, 1.2, wood, -0.3, 2.2, 0.8, root); box(0.1, 0.7, 0.1, wood, -0.3, 1.85, 0.8, root);
        for (const z of [-0.5, 1.5]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lamp); l.position.set(0, 3.5, z); root.add(l); }
        box(0.8, 0.9, 0.4, dark, 0.3, 1.95, 3.1, root);
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 14), wood); wheel.position.set(0.3, 2.55, 2.85); wheel.rotation.x = -0.4; root.add(wheel);
        // escalier vers le pont-soleil
        for (let i = 0; i < 6; i++) box(0.8, 0.1, 0.34, wood, 1.3, 1.55 + (i + 0.5) * 0.38, -3.4 + i * 0.34, root);
        // transats
        for (const sx of [-0.8, 0.8]) { box(0.6, 0.12, 1.7, mat(0xe8e4dc), sx, 3.95, 1.6, root); const b = box(0.6, 0.12, 0.7, mat(0xe8e4dc), sx, 4.15, 2.6, root); b.rotation.x = -0.6; }
        // ancre + chaîne à la proue
        const anchor = new THREE.Group(); anchor.position.set(0, 1.0, 6.4); root.add(anchor);
        box(0.08, 0.8, 0.08, dark, 0, -0.4, 0, anchor); box(0.6, 0.08, 0.08, dark, 0, -0.8, 0, anchor);
        const chain = box(0.04, 1, 0.04, dark, 0, 0, 6.4, root); chain.visible = false;
        out.anchor = anchor; out.chain = chain;
        seat.position.set(0.3, 1.5, 2.4);
      }
      return out;
    }

    /* ---------- Bateau : même interface qu'un véhicule (spec, pos, vel, yaw, speed, kmh, boostE, m.root…) ---------- */
    class Boat {
      constructor(id, x, z, yaw) {
        const s = (this.spec = Object.assign({ id, kind: 'boat', reverse: 4, flight: null }, SPECS[id]));
        this.id = id; this.boat = true; this.pos = new V3(x, WY, z); this.vel = new V3(); this.yaw = yaw; this.yawRate = 0;
        this.mode = 'ground'; this.ground = true; this.driver = null; this.boostE = 1; this.boosting = false; this.slip = 0; this.impact = 0; this.alt = 0;
        this.col = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0, on: false, tag: 'boat' };
        this.home = { x, z, yaw }; this.roll = 0; this.pitch = 0; this.ph = Math.random() * 6; this.foamT = 0; this.anchored = true;
        this.m = build(s); scene.add(this.m.root); this.sync(0);
      }
      get speed() { return this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw); }
      set speed(v) { /* lecture seule (compat. tests) */ }
      get kmh() { return Math.round(Math.abs(this.speed) * 3.6); }
      get world() { return ly10.active ? 'ly10' : 'terre'; }
      teleport(x, y, z, yaw) { this.pos.set(x, WY, z); this.vel.set(0, 0, 0); this.yaw = yaw; this.yawRate = 0; this.sync(0); }
      setMode() { return false; }
      sail() { // voilier : la vitesse dépend de l'angle au vent (bout au vent = presque arrêté)
        const c = Math.cos(this.yaw - WIND);
        return 0.25 + 0.75 * (1 - Math.max(0, c) * Math.max(0, c));
      }
      step(dt, inp) {
        const s = this.spec, h = Math.min(dt, 0.05), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
        let vf = this.vel.x * fx + this.vel.z * fz, vl = this.vel.x * fz - this.vel.z * fx;
        const thr = inp ? inp.throttle : 0;
        const boosting = !!(inp && inp.boost && this.boostE > 0.02 && thr > 0.1 && !s.sail);
        this.boosting = boosting;
        if (boosting) this.boostE = Math.max(0, this.boostE - 0.3 * h); else this.boostE = Math.min(1, this.boostE + 0.09 * h);
        const vmax = s.maxSpeed * (s.sail ? this.sail() : 1) * (boosting ? s.boost : 1);
        const tgt = thr > 0 ? thr * vmax : thr * s.reverse;
        vf += (tgt - vf) * (1 - Math.exp(-s.accel * (thr !== 0 ? 1 : 0.5) * h));
        if (inp && inp.hand) vf *= Math.exp(-1.6 * h);
        vl *= Math.exp(-s.grip * h);
        const k = Math.min(1, Math.abs(vf) / 3);
        const target = -(inp ? inp.steer : 0) * s.steer * k * (vf < -0.3 ? -1 : 1);
        this.yawRate += (target - this.yawRate) * (1 - Math.exp(-4 * h));
        this.yaw += this.yawRate * h;
        const nx = Math.sin(this.yaw), nz = Math.cos(this.yaw);
        this.vel.set(nx * vf + nz * vl, 0, nz * vf - nx * vl);
        this.pos.x += this.vel.x * h; this.pos.z += this.vel.z * h;
        this.impact = 0; this.collide();
        if (inp) this.anchored = false;
        this.sync(h);
      }
      collide() {
        const s = this.spec, r = s.wid / 2 + 0.2, p = this.pos;
        let hit = 0;
        if (ly10.active) { const dx = p.x - LAKE.x, dz = p.z - LAKE.z, d = Math.hypot(dx, dz), m = LAKE.r - 2 - r; if (d > m) { p.x = LAKE.x + dx / d * m; p.z = LAKE.z + dz / d * m; hit = 1; } }
        else {
          if (oldW(p.x, p.z)) { // port de Solène : quai et plage ; plus aucun mur au large (la mer de la région prend le relais)
            const zmin = (p.x < BEACH.x1 + r ? QZ + 0.6 + (0.01 + 1.6) / 0.11 : QZ + 0.6) + r;
            if (p.z < zmin) { p.z = zmin; hit = 1; }
          } else if (!this.navig(p.x, p.z) && this._lx != null) { p.x = this._lx; p.z = this._lz; hit = 1; } // la côte (ou la berge) arrête le bateau
          const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
          for (const off of [-s.len * 0.35, 0, s.len * 0.35]) {
            const cx = p.x + fx * off, cz = p.z + fz * off;
            for (const b of W.near(cx, cz, s.len)) {
              if (!b.on || b.y1 < WY + 0.2 || b.y0 > WY + s.hgt) continue;
              const qx = Math.max(b.x0, Math.min(cx, b.x1)), qz = Math.max(b.z0, Math.min(cz, b.z1));
              const ox = cx - qx, oz = cz - qz, d2 = ox * ox + oz * oz;
              if (d2 >= r * r || d2 < 1e-8) continue;
              const d = Math.sqrt(d2); p.x += ox / d * (r - d); p.z += oz / d * (r - d); hit = 1;
            }
          }
        }
        if (hit) { const sp = this.vel.length(); this.impact = sp; this.vel.multiplyScalar(0.4); }
        this._lx = p.x; this._lz = p.z;
        const sy = surface(p.x, p.z); p.y = sy === null ? (ly10.active ? LAKE.y : WY) : sy;
      }
      navig(x, z) { // assez d'eau sous la coque : mer de la région (sans limite) ou rivière
        const R = LY.region; if (!R || !R.active) return true;
        if (riverAt(x, z)) return true;
        return R.h(x, z) < R.SEA_Y - 0.8;
      }
      sync(dt) {
        const lod = G.lod | 0, sp = Math.abs(this.speed), T = tNow;
        const amp = (this.spec.yacht ? 0.03 : 0.07) * (0.5 + lod * 0.25);
        this.pitch += ((sp > 2 ? -0.04 - Math.min(0.08, sp * 0.004) : 0) + Math.sin(T * 1.1 + this.ph) * amp * 0.4 - this.pitch) * (1 - Math.exp(-3 * dt));
        this.roll += ((this.spec.ride ? 0.5 : 0.25) * this.yawRate * Math.min(1, sp / 8) + Math.sin(T * 0.9 + this.ph * 2) * amp * 0.5 - this.roll) * (1 - Math.exp(-3 * dt));
        const r = this.m.root; r.position.set(this.pos.x, this.pos.y + Math.sin(T * 1.3 + this.ph) * amp, this.pos.z);
        r.rotation.order = 'YXZ'; r.rotation.set(this.pitch, this.yaw, this.roll);
        if (this.m.boom) { let a = WIND + Math.PI - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); this.m.boom.rotation.y = Math.max(-1.1, Math.min(1.1, a * 0.5)); }
        if (this.m.anchor) { const d = this.anchorD = (this.anchorD || 0) + ((this.anchored && !atBerth(this) ? 3.2 : 0) - (this.anchorD || 0)) * (1 - Math.exp(-1.5 * dt)); this.m.anchor.position.y = 1.0 - d; this.m.chain.visible = d > 0.1; this.m.chain.scale.y = d; this.m.chain.position.y = 1.0 - d / 2; }
        // sillage en V + écume (densité selon gfx)
        if (sp > 1.5 && dt > 0) {
          this.foamT -= dt * sp * (0.4 + lod * 0.35);
          while (this.foamT < 0) {
            this.foamT += 1;
            const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), bx = this.pos.x - fx * this.spec.len * 0.5, bz = this.pos.z - fz * this.spec.len * 0.5;
            for (const sd of [-1, 1]) emit(bx + fz * sd * this.spec.wid * 0.4, this.pos.y + 0.04, bz - fx * sd * this.spec.wid * 0.4, fz * sd * sp * 0.12 - fx * 0.5, 0, -fx * sd * sp * 0.12 - fz * 0.5, 0.25 + this.spec.wid * 0.12, 1.6 + lod * 0.4, true);
            if (lod >= 1 && sp > 8) emit(bx, this.pos.y + 0.1, bz, (Math.random() - 0.5), 1.5 + Math.random() * 2, (Math.random() - 0.5), 0.1, 0.6, false);
          }
        }
      }
    }
    let tNow = 0;
    const atBerth = (b) => b.world === 'terre' && !ly10.active && Math.hypot(b.pos.x - b.home.x, b.pos.z - b.home.z) < 3;
    const boats = [];
    for (const id of Object.keys(SPECS)) {
      const s = SPECS[id]; s.id = id;
      boats.push(new Boat(id, s.bx, QZ + 0.6 + s.wid / 2 + 0.35, Math.PI / 2));
      // kiosque du loueur / vendeur
      const k = new THREE.Group(); k.position.set(s.bx, 0.01, QZ - 3); scene.add(k);
      box(1.2, 1.1, 0.6, mat(0x9a6238), 0, 0.55, 0, k); box(1.4, 0.08, 0.9, mat(s.col), 0, 2.2, 0, k);
      box(0.06, 2.2, 0.06, mat(0xf4ead5), -0.6, 1.1, 0.35, k); box(0.06, 2.2, 0.06, mat(0xf4ead5), 0.6, 1.1, 0.35, k);
    }
    const yacht = boats.find((b) => b.spec.yacht);

    /* ---------- Houle : reflets mouvants sur les grandes eaux (mer de la région, mer de Néo-Ardent) ---------- */
    // même eau que le port de Solène (corps bleu, reflet du ciel, écume des crêtes) ; vue d'en dessous : plafond bleu-vert (fenêtre de Snell)
    const swellT = { value: 0 }, WU = W.water.material.uniforms;
    const DESSOUS = `
          { float up = clamp(-wV.y, 0.0, 1.0), rid = sin(vWp.x * 0.7 + uT) * sin(vWp.z * 0.6 - uT * 0.8), fil = pow(1.0 - abs(sin(vWp.x * 0.9 + sin(vWp.z * 0.7 + uT) * 1.4 + uT * 0.6)), 6.0);
            vec3 uc = mix(vec3(0.05, 0.30, 0.38), vec3(0.50, 0.86, 0.90), smoothstep(0.35, 0.95, up)) + vec3(0.05, 0.09, 0.09) * rid + vec3(0.20, 0.26, 0.24) * fil * up; `;
    // tempête : l'eau du port perd son turquoise et devient gris-vert, plus sombre
    { const M = W.water.material, r = ' float qd = vW.z - 63.,'; if (M.fragmentShader && M.fragmentShader.includes(r)) { M.fragmentShader = M.fragmentShader.replace(r, ' { float tm = smoothstep(0.3, 0.9, uSwell); c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(0.72, 0.92, 0.96), tm * 0.62) * (1. - 0.3 * tm); }\n' + r); M.needsUpdate = true; } }
    function swell(m, rect) {
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uT = swellT; sh.uniforms.uNightW = WU.uNight; sh.uniforms.uMer = WU.uSwell; sh.uniforms.uSkA = WU.uSkyA; sh.uniforms.uSkB = WU.uSkyB; sh.uniforms.uSunW = WU.uSun; sh.uniforms.uSunK = WU.uSunK; sh.uniforms.uRect = { value: rect || new THREE.Vector4(1, 1, -1, -1) }; sh.uniforms.tFo = fonds.u; sh.uniforms.uFoO = fonds.o;
        sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = 'uniform float uT, uNightW, uSunK, uMer; uniform vec3 uSkA, uSkB, uSunW; uniform vec4 uRect; uniform sampler2D tFo; uniform vec3 uFoO; varying vec3 vWp;\n' + LY.RIDES + sh.fragmentShader.replace('#include <fog_fragment>', `{
          vec3 wV = normalize(cameraPosition - vWp); float nk = 1.0 - uNightW * 0.85, dW = length(cameraPosition - vWp), al = 0.97;
          vec3 cW;
          if (cameraPosition.y < vWp.y) {${DESSOUS} cW = uc * (1.0 - uNightW * 0.78); }
          } else {
            vec3 wN = normalize(vec3(-gr.x * fadeS * 0.35 - rd.x, 1.0, -gr.y * fadeS * 0.35 - rd.y)), wR = reflect(-wV, wN); float vert = clamp(wV.y, 0.0, 1.0), fr = pow(1.0 - max(dot(wV, wN), 0.0), 4.0), so = max(dot(wR, uSunW), 0.0);
            cW = mix(vec3(0.03, 0.21, 0.40), vec3(0.10, 0.52, 0.72), vert) * (0.3 + 0.7 * nk);
            cW = mix(cW, mix(uSkA, uSkB, clamp(wR.y * 3.0, 0.0, 1.0)), fr * 0.45) + (vec3(0.012, 0.022, 0.024) * (sin(p3) + sin(p4)) * exp(-dW * 0.02) + vec3(0.09, 0.18, 0.20) * rd.z) * nk;
            cW += vec3(1.0, 0.9, 0.7) * (pow(so, 420.0) * 2.4 + pow(so, 60.0) * 0.08) * uSunK;
            float cr = smoothstep(1.55, 2.1, sin(p1) * 0.5 + sin(p2) * 0.6 + sin(p3) * 0.45 + sin(p4) * 0.45 + rd.z * 0.9) * smoothstep(0.05, 0.35, rd.z); cW = mix(cW, vec3(0.95, 0.97, 0.95) * (0.3 + 0.7 * nk), cr * 0.45 * exp(-dW * 0.006));
            al = mix(0.80, 0.98, clamp(fr * 1.6 + dW * 0.012, 0.0, 1.0));
            // eau mince au bord : profondeur réelle (carte des fonds autour de la caméra, ou talus de Néo-Ardent), turquoise puis transparente
            float pr = 9.0; if (uRect.z > uRect.x) pr = 0.12 * length(max(max(uRect.xy - vWp.xz, vWp.xz - uRect.zw), 0.0)) - 0.47;
            else if (uFoO.z > 0.0) { vec2 fu = (vWp.xz - uFoO.xy) / uFoO.z; vec2 fb = min(fu, 1.0 - fu); if (min(fb.x, fb.y) > 0.0) pr = mix(9.0, texture2D(tFo, fu).r * 4.0 - 0.5, smoothstep(0.0, 0.08, min(fb.x, fb.y))); }
            pr += rd.z * 0.12; cW = mix(cW, vec3(0.20, 0.60, 0.70) * (0.25 + 0.75 * nk), (1.0 - smoothstep(0.1, 2.2, pr)) * 0.45 * (1.0 - fr)); al = mix(al, 1.0, smoothstep(1.6, 3.2, pr)) * smoothstep(0.0, 0.75, pr); } // au large, opaque : le bord du terrain ne se devine plus dessous
          cW = mix(cW, vec3(dot(cW, vec3(0.3, 0.5, 0.2))) * vec3(0.72, 0.92, 0.96), smoothstep(0.3, 0.9, uMer) * 0.62) * (1.0 - 0.3 * smoothstep(0.3, 0.9, uMer)); // mer grise de tempête
          gl_FragColor = vec4(cW, al); }
          #include <fog_fragment>`).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          if (vWp.x > uRect.x && vWp.x < uRect.z && vWp.z > uRect.y && vWp.z < uRect.w) discard;
          vec2 q = vWp.xz; vec2 gr = vec2(0.0);
          float p1 = dot(q, vec2(0.031, 0.017)) + uT * 0.8; gr += vec2(0.031, 0.017) * cos(p1) * 9.0;
          float p2 = dot(q, vec2(-0.012, 0.043)) + uT * 0.95; gr += vec2(-0.012, 0.043) * cos(p2) * 6.0;
          float p3 = dot(q, vec2(0.17, 0.11)) + uT * 2.1; gr += vec2(0.17, 0.11) * cos(p3) * 0.5;
          float p4 = dot(q, vec2(-0.13, 0.21)) + uT * 2.6; gr += vec2(-0.13, 0.21) * cos(p4) * 0.35;
          float fadeS = 1.0 / (1.0 + length(vViewPosition) * 0.004); vec3 rd = rides(q, uT, length(vViewPosition));
          vec3 swN = normalize((viewMatrix * vec4(-gr.x * fadeS * 0.35 - rd.x, 1.0, -gr.y * fadeS * 0.35 - rd.y, 0.0)).xyz);
          normal = normalize(mix(normal, swN, 0.85));`);
      };
      m.needsUpdate = true; return m;
    }
    /** Fond vu à travers l'eau : sous la surface, teinte bleu-vert, assombrissement avec la profondeur et caustiques ; sable mouillé juste au-dessus. */
    function fondEau(m, y0, ex) { // uY0, uExN en uniforms : les matériaux jumeaux partagent le même programme
      m.onBeforeCompile = (sh) => { sh.uniforms.uY0 = { value: y0 }; sh.uniforms.uExN = { value: ex || 1 };
        sh.uniforms.uT = swellT; sh.uniforms.uNightW = WU.uNight;
        sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = 'uniform float uT, uNightW, uY0, uExN; varying vec3 vWp;\n' + sh.fragmentShader.replace('#include <fog_fragment>', `{
          float pf = uY0 - vWp.y, bord = sin(vWp.x * 0.35 + uT * 0.25) * 0.05 + sin(vWp.x * 0.13 - uT * 0.5) * 0.05, wet = smoothstep(-0.42, -0.12, pf + bord);
          gl_FragColor.rgb *= mix(0.62, uExN, uNightW) * mix(vec3(1.0), vec3(0.66, 0.60, 0.55), wet);
          if (pf > 0.0) { vec2 cp = vWp.xz * 0.9; float ca = pow(max(0.0, sin(cp.x * 2.0 + uT * 1.2 + sin(cp.y * 1.7 + uT * 0.8) * 1.5) * sin(cp.y * 2.3 - uT + sin(cp.x * 1.9 - uT * 0.6) * 1.4)), 2.0);
            float k = smoothstep(0.0, 0.5, pf); vec3 te = mix(vec3(0.62, 0.95, 0.96), vec3(0.20, 0.56, 0.78), smoothstep(0.5, 9.0, pf));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, min(gl_FragColor.rgb, vec3(0.9)) * te + vec3(0.30, 0.36, 0.30) * ca * exp(-pf * 0.12) * (1.0 - uNightW * 0.9), k); } }
          #include <fog_fragment>`);
      };
      return m;
    }
    /* Carte des fonds : profondeur sous la mer de la région autour de la caméra (3 m par case, remplie par bandes), pour une eau transparente au rivage */
    const fonds = { N: 96, C: 3, u: { value: null }, o: { value: new V3(0, 0, 0) }, R: null, j: -1, x: 1e9, z: 1e9 };
    { const n = fonds.N; fonds.d = new Uint8Array(n * n * 4).fill(255); fonds.t = new THREE.DataTexture(new Uint8Array(n * n * 4).fill(255), n, n, THREE.RGBAFormat); fonds.t.magFilter = fonds.t.minFilter = THREE.LinearFilter; fonds.t.needsUpdate = true; fonds.u.value = fonds.t; }
    function fondsMaj() {
      const R = LY.region, n = fonds.N, C = fonds.C, c = ctx.camera.position; if (!R || !R.h || !R.sea || !R.active || P.ly10 || P.ship) return;
      if (fonds.R !== R) { fonds.R = R; fonds.x = 1e9; fonds.o.value.z = 0; fonds.j = -1; }
      if (fonds.j < 0 && Math.hypot(c.x - fonds.x, c.z - fonds.z) > 36) { fonds.x = Math.round(c.x / C) * C; fonds.z = Math.round(c.z / C) * C; fonds.j = 0; }
      if (fonds.j < 0) return;
      for (let k = 0; k < 8 && fonds.j < n; k++, fonds.j++) for (let i = 0; i < n; i++) fonds.d[(fonds.j * n + i) * 4] = Math.max(0, Math.min(255, (R.SEA_Y - R.h(fonds.x + (i + 0.5 - n / 2) * C, fonds.z + (fonds.j + 0.5 - n / 2) * C) + 0.5) / 4 * 255));
      if (fonds.j >= n) { fonds.t.image.data.set(fonds.d); fonds.t.needsUpdate = true; fonds.o.value.set(fonds.x - n * C / 2, fonds.z - n * C / 2, n * C); fonds.j = -1; }
    }
    /* Sable des côtes de la région (toutes les villes du monde, Ylmara) : grain et rides du sable de Solène, sable mouillé, frange d’écume qui avance et recule */
    function sableCote(R) {
      const m = R && R.terrMat; if (!m || m.userData.cote) return; m.userData.cote = true; sableMat().dispose(); const Y = R.SEA_Y;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uT = swellT; sh.uniforms.uCam = { value: ctx.camera.position }; /* three ne transmet pas cameraPosition aux matériaux Lambert */ sh.uniforms.uNightW = WU.uNight; sh.uniforms.tSa = { value: sableT[0] };
        sh.vertexShader = 'varying vec3 vWp, vNt;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vNt = mat3(modelMatrix) * normal;');
        sh.fragmentShader = 'uniform float uT, uNightW; uniform vec3 uCam; uniform sampler2D tSa; varying vec3 vWp, vNt;\n' + LY.RIDES + sh.fragmentShader.replace('#include <fog_fragment>', `
          float hy = vWp.y - (${Y.toFixed(3)});
          if (hy < 6.0) {
            float D = length(uCam - vWp), jour = 1.0 - uNightW * 0.84, sab = (1.0 - smoothstep(1.6, 5.0, hy)) * (1.0 - smoothstep(0.05, 0.16, distance(normalize(vColor), vec3(0.719, 0.584, 0.379))));
            vec3 g1 = texture2D(tSa, vWp.xz * 0.25).rgb, g2 = texture2D(tSa, vWp.zx * 0.037 + 0.3).rgb; // deux échelles : pas de motif répété visible
            float gr = mix(1.0, (g1.r / 0.84), exp(-D * 0.02)) * (g2.r / 0.84), ta = rn(vWp.xz * 0.045).x + rn(vWp.xz * 0.19).x * 0.5;
            gl_FragColor.rgb *= mix(vec3(1.0), mix(vec3(0.60, 0.575, 0.545), vec3(1.0), uNightW) * (gr * gr) * (1.0 + ta * 0.16), sab);
            // distance au bord de l’eau d’après la pente réelle
            float pen = clamp(length(vNt.xz) / max(abs(vNt.y), 1e-3), 0.05, 0.6), d = -hy / pen; vec2 w = vWp.xz;
            if ((d > -7.0 || hy < 0.8) && D < 260.0) {
              float lobe = rn(w * 0.21 + uT * 0.03).x * 2.6 + rn(w * 0.8 + 7.0).x * 0.9, flux = 0.75 * sin(uT * 0.62 + 2.4 * rn(w * 0.05).x), e = d + 0.95 + lobe * 0.75 + flux;
              vec2 q = w + vec2(flux * 0.4) + rn(w * 1.3 + 9.0).yz * 0.25;
              float l = 0.5 + rn(q * 2.4 + vec2(uT * 0.10, -uT * 0.16)).x * 0.5 + rn(q * 6.0 - uT * 0.2).x * 0.32 + rn(q * 15.0).x * 0.18, trous = abs(l - 0.5) * 2.0, loin = exp(-D * 0.01);
              float hum = max(smoothstep(-3.4, -1.7, d + lobe * 0.8), 1.0 - smoothstep(0.34, 0.62, hy + lobe * 0.05)); gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.57, 0.53), hum);
              float nap = smoothstep(0.0, 0.5, e); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(0.40, 0.37, 0.30), vec3(0.30, 0.54, 0.58), smoothstep(-0.8, 3.0, d)) * jour, nap * mix(0.35, 0.7, smoothstep(-0.7, 2.0, d)));
              float front = smoothstep(-0.02, 0.07, e) * smoothstep(0.62, 0.06, e - (l - 0.5) * 0.9) * smoothstep(0.24, 0.5, l + 0.1), dent = smoothstep(0.0, 0.2, e) * smoothstep(3.6, 0.4, e + (l - 0.5) * 2.0) * smoothstep(0.24, 0.05, trous) * 0.8;
              float e2 = d - 3.8 + lobe * 0.9 - flux * 0.8, rang2 = smoothstep(0.0, 0.25, e2) * smoothstep(1.7, 0.2, e2 + (l - 0.5) * 2.2) * smoothstep(0.42, 0.62, l) * 0.6;
              gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(0.56, 0.62, 0.64), vec3(0.80, 0.82, 0.81), smoothstep(0.35, 0.65, l)) * jour, clamp(max(front, max(dent, rang2)), 0.0, 1.0) * 0.9 * mix(0.6, 1.0, loin) * mix(1.0, 0.72, uNightW)); }
          }
          #include <fog_fragment>`);
      };
      m.needsUpdate = true;
    }
    const merBleue = (R) => { if (!R || !R.sea || R.sea.userData.bleue) return; R.sea.userData.bleue = true; const m0 = R.sea.material; R.sea.material = swell(new THREE.MeshPhongMaterial({ color: 0x1f6f9a, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m0.dispose(); sableCote(R); };
    merBleue(LY.region); // les régions des autres pays sont créées à l'arrivée : même eau posée à la mise à jour
    // mer de Néo-Ardent : fond qui plonge depuis les rivages, océan sans bord qui suit la caméra
    const lySea = new THREE.Group(); ly10.group.add(lySea);
    {
      const b = ly10.bounds, E = 400, nx = Math.round((b.x1 - b.x0 + 2 * E) / 50), nz = Math.round((b.z1 - b.z0 + 2 * E) / 50);
      const g = new THREE.PlaneGeometry(b.x1 - b.x0 + 2 * E, b.z1 - b.z0 + 2 * E, nx, nz); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz, d = lyOut(x, z); p.setX(i, x); p.setZ(i, z); p.setY(i, d > 0 ? -0.03 - Math.min(40, d * 0.12) : -0.3); }
      g.computeVertexNormals();
      { const u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 4, p.getZ(i) / 4); }
      const bed = new THREE.Mesh(g, fondEau(sableMat(), LYSEA.y, 0.3)); bed.receiveShadow = true; lySea.add(bed);
      const oc = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2), swell(new THREE.MeshPhongMaterial({ color: 0x1f6f9a, transparent: true, side: THREE.DoubleSide, depthWrite: false }), new THREE.Vector4(b.x0, b.z0, b.x1, b.z1)));
      oc.position.y = LYSEA.y; oc.frustumCulled = false; oc.renderOrder = 1; lySea.add(oc); lySea.userData.oc = oc;
    }
    /* ---------- Lac thermal ambré de Néo-Ardent ---------- */
    const lake = new THREE.Group(); ly10.group.add(lake);
    const lakeM = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 1 }, uNight: WU.uNight },
      vertexShader: 'varying vec2 vP; varying vec3 vWp; void main(){ vP = position.xy; vWp = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform float uT, uK, uNight; varying vec2 vP; varying vec3 vWp;', LY.RIDES,
        'void main(){ float r = length(vP) / ' + LAKE.r.toFixed(1) + ';',
        ' float w = sin(vP.x * 0.9 + uT * 1.3) * sin(vP.y * 0.8 - uT * 1.1) * uK + sin(length(vP) * 1.6 - uT * 2.0) * 0.5 * uK;',
        ' vec3 wV = normalize(cameraPosition - vWp); if (cameraPosition.y < vWp.y) {' + DESSOUS + ' gl_FragColor = vec4(uc * (1.0 - uNight * 0.7), 0.97); return; } }',
        // source chaude claire au centre, bleu profond autour, eau peu profonde turquoise au bord
        ' vec3 rd = rides(vP * 1.6, uT, length(cameraPosition - vWp)); float fr = pow(1.0 - clamp(dot(wV, normalize(vec3(-rd.x, 1.0, rd.y))), 0.0, 1.0), 4.0); vec3 deep = vec3(0.03, 0.27, 0.46), hot = vec3(0.20, 0.66, 0.76);',
        ' vec3 c = mix(mix(hot, deep, smoothstep(0.05, 0.6, r)), vec3(0.22, 0.68, 0.74), smoothstep(0.8, 1.0, r)) + vec3(0.6, 0.8, 0.85) * max(0.0, w) * 0.025 + vec3(0.10, 0.20, 0.22) * rd.z; c = mix(c, vec3(0.42, 0.62, 0.80), fr * 0.4) * (1.0 - uNight * 0.62);',
        ' gl_FragColor = vec4(c, 0.90 * (1.0 - smoothstep(0.955, 0.998, r + rd.z * 0.012))); }'
      ].join('\n')
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r, 48), lakeM); disc.rotation.x = -Math.PI / 2; disc.position.set(LAKE.x, LAKE.y, LAKE.z); disc.renderOrder = 2; lake.add(disc);
    const bed = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r, 32), new THREE.MeshLambertMaterial({ color: 0x7f8f7a })); bed.rotation.x = -Math.PI / 2; bed.position.set(LAKE.x, -2.9, LAKE.z); lake.add(bed);
    const sg = new THREE.RingGeometry(LAKE.r, LAKE.r + 6, 96, 3); { const p = sg.attributes.position, u = sg.attributes.uv; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); const r = Math.hypot(x, y), a = Math.atan2(y, x), k = Math.max(0, (r - LAKE.r) / 6), q = 1 + k * (0.9 * Math.sin(a * 5 + 1) + 0.7 * Math.sin(a * 11) + 0.4 * Math.sin(a * 23 + 2)) / r; x *= q; y *= q; p.setXY(i, x, y); u.setXY(i, x / 4, y / 4); } } // rive de sable à bord irrégulier
    const shore = new THREE.Mesh(sg, fondEau(sableMat(), LAKE.y - 2, 0.3)); shore.rotation.x = -Math.PI / 2; shore.position.set(LAKE.x, 0.03, LAKE.z); shore.receiveShadow = true; lake.add(shore);
    const lglow = new THREE.PointLight(0xa8e4f0, 0.8, 60, 2); lglow.position.set(LAKE.x, 3, LAKE.z); lake.add(lglow);
    const steamM = new THREE.MeshBasicMaterial({ color: 0xf2f6f8, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
    const steam = [];
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4, r = Math.sqrt((i + 0.5) / 24) * (LAKE.r - 4);
      const q = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), steamM); q.position.set(LAKE.x + Math.cos(a) * r, 1.5, LAKE.z + Math.sin(a) * r); q.userData.ph = i; lake.add(q); steam.push(q);
    }
    const barques = [];
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group(); lake.add(g);
      box(1.4, 0.35, 3.6, mat(0x7a3b22, { emissive: 0x2a0e04 }), 0, 0, 0, g); box(1.0, 0.1, 2.6, wood, 0, 0.2, 0, g);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 3.2), new THREE.MeshBasicMaterial({ color: 0xffb347 })); gl.position.y = -0.25; g.add(gl);
      const lp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lamp); lp.position.set(0, 0.7, 1.4); g.add(lp);
      barques.push({ g, r: 12 + i * 10, w: (i ? -1 : 1) * 0.12, a: i * 3 });
    }
    const crabs = [];
    const crabM = mat(0xb5532a, { roughness: 0.5 }), crabL = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group(); lake.add(g);
      box(0.5, 0.18, 0.36, crabM, 0, 0.18, 0, g);
      for (const sx of [-1, 1]) { for (let j = 0; j < 3; j++) { const l = box(0.28, 0.04, 0.04, crabM, sx * 0.34, 0.1, -0.12 + j * 0.12, g); l.rotation.z = sx * 0.5; } box(0.08, 0.08, 0.2, crabM, sx * 0.18, 0.2, 0.26, g); }
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), crabL); lan.position.set(0, 0.5, 0.15); g.add(lan);
      box(0.02, 0.25, 0.02, crabM, 0, 0.35, 0.12, g);
      crabs.push({ g, a: i * 0.7, w: (i % 2 ? 1 : -1) * (0.05 + (i % 3) * 0.02), r: LAKE.r + 0.6 + (i % 3) * 0.5, y: 0 });
    }
    // nom de lieu
    const zn = ly10.zoneName;
    ly10.zoneName = (x, z) => Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 4 ? 'Néo-Ardent · Lac thermal' : zn(x, z);

    /* ---------- Repères locaux du yacht ---------- */
    const toLocal = (b, x, z) => { const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), dx = x - b.pos.x, dz = z - b.pos.z; return [dx * fz - dz * fx, dx * fx + dz * fz]; };
    const toWorld = (b, lx, lz) => { const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw); return [b.pos.x + lx * fz + lz * fx, b.pos.z - lx * fx + lz * fz]; };
    const deckY = () => yacht.pos.y + 1.5, roofY = () => yacht.pos.y + 3.8;
    const CAB = { x0: -1.7, x1: 1.7, z0: -1.5, z1: 3.5 }, STAIR = { x0: 0.9, x1: 1.7, z0: -3.5, z1: -1.5 };
    const onHull = (lx, lz) => Math.abs(lx) < 2.15 && lz > -7 && lz < 6.6;
    const yachtHere = () => yacht.world === (P.ly10 ? 'ly10' : 'terre') && !P.ship && !getDrive();
    function yachtGround(x, z, ymax, g) {
      if (!yachtHere()) return g;
      const [lx, lz] = toLocal(yacht, x, z);
      if (!onHull(lx, lz)) return g;
      const d = deckY(), r = roofY();
      let y = d;
      if (lx > STAIR.x0 - 0.1 && lx < STAIR.x1 && lz > STAIR.z0 && lz < STAIR.z1 + 0.2) y = Math.max(y, d + Math.min(1, (lz - STAIR.z0) / 2) * (r - d));
      if (lx > CAB.x0 && lx < CAB.x1 && lz > CAB.z0 && lz < CAB.z1 && ymax >= r) y = Math.max(y, r);
      if (y > ymax && y > d) y = d;
      return d <= ymax ? Math.max(g, y) : g;
    }
    function pushSeg(pt, ax, az, bx, bz, R) {
      const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((pt[0] - ax) * ex + (pt[1] - az) * ez) / (ex * ex + ez * ez)));
      const qx = ax + ex * t, qz = az + ez * t, ox = pt[0] - qx, oz = pt[1] - qz, d = Math.hypot(ox, oz);
      if (d < R && d > 1e-6) { pt[0] = qx + ox / d * R; pt[1] = qz + oz / d * R; }
    }
    function collide(R) {
      P.yacht = false;
      if (!yachtHere() || P.swim) return;
      const pt = toLocal(yacht, P.pos.x, P.pos.z);
      if (!onHull(pt[0], pt[1]) || P.pos.y < deckY() - 0.4) return;
      P.yacht = true;
      const d = deckY(), up = P.pos.y > roofY() - 0.4;
      if (up) { // pont-soleil : garde-corps sauf au haut de l'escalier
        if (!(pt[0] > STAIR.x0 && pt[1] < CAB.z0 + 0.3)) { pt[0] = Math.max(-1.5, Math.min(1.5, pt[0])); pt[1] = Math.max(-1.3, Math.min(3.3, pt[1])); }
      } else {
        pt[0] = Math.max(-1.85, Math.min(1.85, pt[0])); pt[1] = Math.max(-6.7, Math.min(6.0 - Math.max(0, Math.abs(pt[0]) - 1) * 1.5, pt[1]));
        if (P.pos.y < d + 1.9) {
          const segs = [[-1.7, 3.5, 1.7, 3.5], [-1.7, -1.5, -1.7, 3.5], [1.7, -1.5, 1.7, 3.5], [-1.7, -1.5, -0.9, -1.5], [0.3, -1.5, 1.7, -1.5]];
          if (P.pos.y < d + 0.5) segs.push([0.9, -3.0, 0.9, -1.5]);
          for (const s of segs) pushSeg(pt, s[0], s[1], s[2], s[3], R);
        }
      }
      const w = toWorld(yacht, pt[0], pt[1]); P.pos.x = w[0]; P.pos.z = w[1];
      const inCab = pt[0] > CAB.x0 && pt[0] < CAB.x1 && pt[1] > CAB.z0 && pt[1] < CAB.z1 && P.pos.y < d + 1.9;
      P.cabin = inCab;
    }

    /* ---------- Sol, surface, nage ---------- */
    // une seule nage pour toutes les eaux : port et plage de Solène, mer de la région (sans limite), rivières de Namuse, lac et mer de Néo-Ardent
    function surface(x, z) {
      if (P.ship) return null;
      if (P.ly10) return Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r ? LAKE.y : lyOut(x, z) > 0.5 ? LYSEA.y : null;
      if (oldW(x, z)) return z > QZ + 0.6 ? WY : null;
      const rv = riverAt(x, z); if (rv) return rv.y + 0.3;
      const R = LY.region; return R.h(x, z) < R.SEA_Y + 0.05 ? R.SEA_Y : null;
    }
    function baseGround(x, z) { // sol nu (sans les colliders) — même règle que la boucle du héros
      if (P.ly10) { const d = lyOut(x, z); return d > 0 ? 0.01 - Math.min(40, d * 0.12) : 0.01; }
      if (oldW(x, z)) return z < QZ + 0.6 ? 0.01 : x < BEACH.x1 ? beachH(z) : -50;
      return LY.region.h(x, z);
    }
    function ground(x, z, ymax, g) {
      if (P.ship) return g;
      if (P.ly10) {
        const d = Math.hypot(x - LAKE.x, z - LAKE.z); if (d < LAKE.r && g <= 0.02) g = 0.01 - Math.min(3, (LAKE.r - d) * 0.6);
        const o = lyOut(x, z); if (o > 0 && g <= 0.02) g = 0.01 - Math.min(40, o * 0.12);
      } else if (oldW(x, z)) { if (x < BEACH.x1 && z > QZ + 0.6) g = Math.max(g, beachH(z)); }
      else { const rv = riverAt(x, z); if (rv && g <= rv.y + 0.25) g = rv.y + 0.3 - 2.4; }
      if (!P.ly10 && W.bancH) { const bf = W.bancH(x, z); if (bf !== null) g = Math.max(g, bf); }
      return yachtGround(x, z, ymax, g);
    }
    function climbSpot() { // sortir de l'eau n'importe où : berge, quai, parapet, échelle, ponton
      const s = P.waterS; if (s == null) return null;
      for (const r of [1.3, 1.9, 2.5]) for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4, x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r;
        let y = baseGround(x, z);
        for (const b of W.near(x, z, 2)) if (b.on && b.y1 <= s + 2.4 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) y = Math.max(y, b.y1);
        if (y < s - 0.35 || y > s + 2.4) continue;
        let free = true; for (const b of W.near(x, z, 2)) if (b.on && b.y1 > y + 0.4 && b.y0 < y + 1.8 && x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3) { free = false; break; }
        if (!free) continue;
        const sw = surface(x, z); if (sw !== null && sw - y > 1.0) continue;
        return { x, y: y + 0.02, z, yaw: a };
      }
      return null;
    }
    const souffle = document.createElement('div'); souffle.id = 'souffle';
    souffle.innerHTML = '<span>Souffle</span><i><b></b></i>';
    document.body.appendChild(souffle);
    const sb = souffle.querySelector('b');
    P.swim = false; P.breath = 1; P.diving = false; P.lounge = null; P.yacht = false; P.cabin = false;
    function water(dt, g, dive) {
      const s = surface(P.pos.x, P.pos.z); P.waterS = s;
      if (s === null || s - g < 1.1) {
        if (P.swim) { P.swim = false; P.diving = false; document.body.classList.remove('swim'); }
        if (s !== null && P.pos.y < s - 0.05 && P.speed > 1 && Math.random() < dt * 6) emit(P.pos.x, s + 0.02, P.pos.z, 0, 0, 0, 0.3, 0.8, true);
        P.breath = Math.min(1, P.breath + dt / 2.5);
        return;
      }
      if (!P.swim) {
        if (P.pos.y > s - 0.25) return; // encore en l'air au-dessus de l'eau
        P.swim = true; P.gasp = false; document.body.classList.add('swim');
        splash(P.pos.x, s, P.pos.z, Math.min(2, 0.6 + Math.abs(P.vy) * 0.12)); sfx('jump');
      }
      const top = s - 0.45;
      let want = top;
      if (dive && !P.gasp && P.breath > 0) want = Math.max(g + 0.6, s - 3.2);
      P.pos.y += (want - P.pos.y) * (1 - Math.exp(-(want < P.pos.y ? 2.2 : 3) * dt));
      P.vy = 0; P.ground = false;
      const under = P.pos.y < s - 1.0;
      if (under && !P.diving) splash(P.pos.x, s, P.pos.z, 0.5);
      P.diving = under;
      if (under) { P.breath = Math.max(0, P.breath - dt / 6); if (P.breath <= 0 && !P.gasp) { P.gasp = true; toast('Plus de souffle ! Tu remontes respirer.', 2); } }
      else { P.breath = Math.min(1, P.breath + dt / 2.5); if (P.gasp && P.breath > 0.5) P.gasp = false; }
      if (P.speed > 0.5 && !under && Math.random() < dt * (3 + (G.lod | 0) * 2)) { // sillage en V derrière le nageur (et non un disque autour de la taille)
        const hy = hero.root.rotation.y, fx = -Math.sin(hy), fz = -Math.cos(hy), sd = Math.random() < 0.5 ? -1 : 1;
        emit(P.pos.x - fx * 0.9 - fz * sd * 0.35, s + 0.02, P.pos.z - fz * 0.9 + fx * sd * 0.35, -fz * sd * 0.35, 0, fx * sd * 0.35, 0.18, 1.4, true);
      }
      if (P.speed > 1.6 && !under && Math.random() < dt * 4) { // éclaboussure de la main qui entre dans l'eau
        const hy = hero.root.rotation.y, fx = -Math.sin(hy), fz = -Math.cos(hy), sd = Math.random() < 0.5 ? -1 : 1;
        splash(P.pos.x + fx * 0.8 - fz * sd * 0.3, s, P.pos.z + fz * 0.8 + fx * sd * 0.3, 0.25);
      }
    }

    /* repos debout : appui sur une jambe, l'autre genou souple, bras le long du corps ou main sur la hanche ; différent d'une personne à l'autre.
       Les os visent des cibles données dans le repère du corps (x = gauche, y = haut, z = devant), donc aucune dépendance au clip. */
    const rp = { M: new THREE.Matrix4(), I: new THREE.Matrix4(), a: new THREE.Vector3(), b: new THREE.Vector3(), d: new THREE.Vector3(), t: new THREE.Vector3(), q: new THREE.Quaternion(), p: new THREE.Quaternion(), r: new THREE.Quaternion() };
    function reposRig(h, i, T, dt) {
      const G = h.gltf; if (!G || !G.body || !G.body.skeleton) return;
      if (h.root.position.distanceToSquared(ctx.camera.position) > 2500) return;
      const O = G.rp || (G.rp = { B: {}, o: new Map(), w: 0, T: 0 }), B = O.B, V = THREE.Vector3; if (T - O.T > 0.4) O.w = 0; O.T = T; O.w = Math.min(1, O.w + (dt || 0.016) * 2.5);
      if (!B.pelvis) { for (const x of G.body.skeleton.bones) B[x.name] = x; if (!B.pelvis || !B.thigh_l || !B.foot_r) return; }
      const root = h.root; root.updateMatrixWorld(true); rp.I.copy(root.matrixWorld).invert(); root.getWorldQuaternion(rp.r);
      const garde = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r'];
      for (const n of garde) if (B[n]) { let q = O.o.get(n); if (!q) O.o.set(n, q = new THREE.Quaternion()); q.copy(B[n].quaternion); }
      const p0 = B.pelvis.position.clone(), loc = (b) => new V().setFromMatrixPosition(b.matrixWorld).applyMatrix4(rp.I);
      const pose = (b, q) => { b.parent.getWorldQuaternion(rp.p); b.quaternion.premultiply(rp.p).premultiply(q).premultiply(rp.p.invert()); b.updateMatrixWorld(true); }; // q : rotation dans le monde
      const vise = (b, c, dir) => { if (!b || !c) return; rp.a.setFromMatrixPosition(b.matrixWorld); rp.b.setFromMatrixPosition(c.matrixWorld).sub(rp.a).normalize(); rp.t.copy(dir).normalize().applyQuaternion(rp.r); pose(b, rp.q.setFromUnitVectors(rp.b, rp.t)); };
      const tourne = (b, x, y, z, a) => { if (b) pose(b, rp.q.setFromAxisAngle(rp.t.set(x, y, z).applyQuaternion(rp.r), a)); };
      // membre à deux os : épaule/hanche A, coude/genou, main/cheville au point F, pli tourné vers « pôle »
      const membre = (bA, bB, bC, F, pole) => { const A = loc(bA), l1 = A.distanceTo(loc(bB)), l2 = loc(bB).distanceTo(loc(bC)), u = F.clone().sub(A), D = Math.min(u.length(), (l1 + l2) * 0.9985); u.normalize();
        const k = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), s = Math.sqrt(Math.max(0, 1 - k * k)), n = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), g = A.clone().addScaledVector(u, l1 * k).addScaledVector(n, l1 * s);
        vise(bA, bB, g.clone().sub(A)); vise(bB, bC, A.addScaledVector(u, D).sub(g)); };
      const st = (i * 7 + 3) % 5, S = i % 2 ? 1 : -1, sg = { l: 1, r: -1 }, ap = S > 0 ? 'l' : 'r', li = S > 0 ? 'r' : 'l', w = Math.sin(T * 0.6 + i * 2.1), br = Math.sin(T * 1.5 + i);
      // bassin : glisse vers la jambe d'appui et bascule ; le dos compense
      const pl = loc(B.pelvis), larg = 0.095 + 0.012 * (i % 3), cible = new V(S * (0.028 + 0.004 * w), pl.y, 0.0), rel = loc(B['thigh_' + ap]).sub(pl);
      const L = loc(B['thigh_' + ap]).distanceTo(loc(B['calf_' + ap])) + loc(B['calf_' + ap]).distanceTo(loc(B['foot_' + ap]));
      const hx = cible.x + rel.x - S * larg, CH = 0.105; cible.y = CH + Math.sqrt(Math.max(0.1, L * L * 0.992 - hx * hx)) - rel.y;
      rp.a.copy(cible).applyMatrix4(root.matrixWorld); B.pelvis.position.copy(B.pelvis.parent.worldToLocal(rp.a)); B.pelvis.updateMatrixWorld(true);
      tourne(B.pelvis, 0, 0, 1, S * 0.055); tourne(B.spine_01, 0, 0, 1, -S * 0.06); tourne(B.spine_03 || B.spine_02, 0, 0, 1, -S * 0.02 + 0.006 * w); tourne(B.spine_02, 1, 0, 0, 0.008 * br);
      for (const c of ['l', 'r']) { const s = sg[c], app = c === ap, F = new V(s * (larg + (app ? 0 : 0.035)), CH + (app ? 0 : 0.004), app ? -0.015 : 0.075 + 0.02 * (i % 3));
        membre(B['thigh_' + c], B['calf_' + c], B['foot_' + c], F, new V(s * 0.22, 0, 1));
        if (B['ball_' + c]) vise(B['foot_' + c], B['ball_' + c], new V(s * (app ? 0.16 : 0.34), -0.55, 1)); }
      for (const c of ['l', 'r']) { const s = sg[c], ua = B['upperarm_' + c], la = B['lowerarm_' + c], ha = B['hand_' + c], md = B['middle_01_' + c]; if (!ua || !la || !ha) continue;
        const hanche = (st === 1 && c === li) || (st === 3 && c === ap) || st === 4;
        if (hanche) { const hj = loc(B['thigh_' + c]); membre(ua, la, ha, new V(hj.x + s * 0.115, hj.y + 0.13, hj.z + 0.045), new V(s, 0.05, -0.55)); vise(ha, md, new V(-s * 0.55, -0.45, 0.62)); }
        else { const k = st === 2 && c === ap ? 0.16 : 0; vise(ua, la, new V(s * (0.17 + 0.012 * w), -1, -0.05 - k * 0.3)); vise(la, ha, new V(s * 0.05, -1, 0.2 + k + 0.015 * br)); vise(ha, md, new V(-s * 0.04, -1, 0.16)); } }
      if (O.w < 1) { const k = O.w * O.w * (3 - 2 * O.w); for (const n of garde) if (B[n]) B[n].quaternion.copy(rp.q.copy(O.o.get(n)).slerp(B[n].quaternion, k)); B.pelvis.position.copy(p0.lerp(B.pelvis.position, k)); }
      if (LY.retarget) LY.retarget(h);
    }

    /* nage des corps (héros et baigneurs) : bras, jambes, tête ; mv = 0 surplace … 1 en nage */
    function swimRig(h, T, mv, run) {
      if (h.gltf) { // modèle 3D : le clip « repos » sert de base, les os sont ajoutés par-dessus (axes mesurés : bras Y = avant/arrière, cuisse X = arrière)
        const G = h.gltf, B = G.sw || (G.sw = {}), bn = G.body.skeleton.bones, AX = G.swA || (G.swA = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }), Q = G.swQ || (G.swQ = new THREE.Quaternion());
        const rot = (n, ax, a) => { const b = B[n] || (B[n] = bn.find((x) => x.name === n)); if (b) b.quaternion.premultiply(Q.setFromAxisAngle(AX[ax], a)); };
        const HS = 1, HU = -1; // sens de la rotation de tête / du relevé de menton (mesurés : face = +Z local, X positif = menton vers le torse ; mollet X positif = talon vers l’arrière, OK)
        const f = T * (run ? 6 : 3.2);
        if (mv < 0.15) { // surplace
          const w = Math.sin(T * 3.2);
          rot('upperarm_l', 'y', -0.5 + w * 0.3); rot('upperarm_r', 'y', -0.5 - w * 0.3);
          rot('thigh_l', 'x', -0.2 + w * 0.25); rot('thigh_r', 'x', -0.2 - w * 0.25); rot('calf_l', 'x', 0.9 + w * 0.3); rot('calf_r', 'x', 0.9 - w * 0.3);
        } else if (run) { // crawl
          for (const [n, a] of [['l', f], ['r', f + Math.PI]]) rot('upperarm_' + n, 'y', -1.7 + Math.sin(a) * 1.4);
          const k = Math.sin(T * 14) * 0.3; rot('thigh_l', 'x', 0.15 + k); rot('thigh_r', 'x', 0.15 - k);
          // respiration : tous les 4 coups de bras, la tête pivote sur le côté (neck_01/Head : Y local = rotation, X local = relever le menton)
          const bp = (f / (Math.PI * 4)) % 1, bt = bp > 0.6 ? Math.sin((bp - 0.6) / 0.4 * Math.PI) : 0, bs = bt * bt * (3 - 2 * bt);
          rot('neck_01', 'y', HS * 0.55 * bs); rot('Head', 'y', HS * 0.6 * bs); rot('neck_01', 'x', HU * 0.2 * bs); rot('Head', 'x', HU * 0.25 * bs);
        } else { // brasse
          const ph = (T * 0.9) % 1, b = ph < 0.35 ? ph / 0.35 : ph < 0.6 ? 1 - (ph - 0.35) / 0.25 : 0, kk = ph > 0.2 && ph < 0.6 ? Math.sin((ph - 0.2) / 0.4 * Math.PI) : 0;
          for (const n of ['l', 'r']) { rot('upperarm_' + n, 'y', -3.0 + b * 1.3); rot('thigh_' + n, 'x', 0.1 - 0.7 * kk); rot('calf_' + n, 'x', 1.1 * kk); }
          const hh = ph > 0.3 && ph < 0.75 ? Math.sin((ph - 0.3) / 0.45 * Math.PI) : 0; // la tête sort de l'eau à la poussée
          rot('neck_01', 'x', HU * 0.45 * hh); rot('Head', 'x', HU * 0.5 * hh);
        }
        LY.retarget(h);
      }
      if (!h.gltf && h.armL) {
        const f = T * (run ? 6 : 3.2);
        if (mv < 0.15) { // surplace : battements de jambes et de bras sous l'eau
          const w = Math.sin(T * 3.2);
          h.armL.s.rotation.x = -0.5; h.armR.s.rotation.x = -0.5; h.armL.s.rotation.z = -0.9 + w * 0.35; h.armR.s.rotation.z = 0.9 - w * 0.35;
          h.armL.e.rotation.x = h.armR.e.rotation.x = -0.6;
          h.legL.t.rotation.x = -0.7 + w * 0.5; h.legR.t.rotation.x = -0.7 - w * 0.5; h.legL.k.rotation.x = h.legR.k.rotation.x = 1.0;
          h.head.rotation.x = 0;
        } else if (run) { // crawl : bras alternés (traction sous l'eau, retour aérien), battement de jambes, tête qui tourne pour respirer
          const aL = f, aR = f + Math.PI;
          for (const [A, a, sx] of [[h.armL, aL, -1], [h.armR, aR, 1]]) {
            A.s.rotation.x = -Math.PI + Math.sin(a) * 1.5 - 0.3; A.s.rotation.z = sx * (0.15 + 0.25 * Math.max(0, Math.cos(a)));
            A.e.rotation.x = -0.15 - 0.9 * Math.max(0, Math.cos(a)); // coude fléchi pendant le retour
          }
          const k = T * 14;
          h.legL.t.rotation.x = Math.sin(k) * 0.35; h.legR.t.rotation.x = -Math.sin(k) * 0.35; h.legL.k.rotation.x = h.legR.k.rotation.x = 0.25;
          h.head.rotation.x = -0.35; h.head.rotation.y = Math.sin(f * 0.5) * 0.9 * Math.max(0, Math.sin(f * 0.5 + 0.6)); // respiration latérale
        } else { // brasse : traction, ramené, glisse
          const ph = (T * 0.9) % 1, b = ph < 0.35 ? ph / 0.35 : ph < 0.6 ? 1 - (ph - 0.35) / 0.25 : 0; // 0 = glisse, 1 = bras écartés
          for (const [A, sx] of [[h.armL, -1], [h.armR, 1]]) { A.s.rotation.x = -2.9 + b * 0.6; A.s.rotation.z = sx * (0.1 + b * 1.1); A.e.rotation.x = -0.1 - b * 0.8; }
          const kk = ph > 0.2 && ph < 0.6 ? Math.sin((ph - 0.2) / 0.4 * Math.PI) : 0; // coup de jambes après la traction
          for (const [L, sx] of [[h.legL, -1], [h.legR, 1]]) { L.t.rotation.x = -0.1 - 0.6 * kk; L.t.rotation.z = sx * (0.1 + 0.35 * kk); L.k.rotation.x = 0.2 + 1.3 * kk; }
          h.head.rotation.x = -0.6 + 0.5 * b; // la tête sort de l'eau pendant la traction
        }
        if (mv >= 0.15 && !run) h.head.rotation.y = 0;
      }
    }

    /* ---------- Pose du héros : nage (face à la direction de nage), transat ---------- */
    function pose(h, dt, T) {
      const r = h.root;
      if (P.swim) {
        r.rotation.order = 'YXZ';
        const mv = Math.min(1, (P.speed || 0) / 2.5); // 0 = sur place, 1 = en nage
        const pitch = P.diving ? 1.5 : 0.25 + mv * 1.2; // debout (piétinement) à l'arrêt, couché en nage
        r.rotation.x += (pitch - r.rotation.x) * (1 - Math.exp(-5 * dt));
        const lay = Math.sin(Math.min(r.rotation.x, 1.5)); // corps couché → centré sur la position
        r.position.x -= Math.sin(r.rotation.y) * 0.85 * lay; r.position.z -= Math.cos(r.rotation.y) * 0.85 * lay;
        r.position.y += Math.sin(T * 1.6) * 0.03 * (1 - mv * 0.5) - 0.12 * mv; // houle légère, corps un peu immergé
        swimRig(h, T, mv, P.speed > 1.8);
      } else if (P.lounge) {
        r.rotation.order = 'YXZ'; r.rotation.y = P.lounge.yaw; r.rotation.x = -1.3;
        r.position.set(P.lounge.x, P.lounge.y, P.lounge.z);
        if (!h.gltf && h.armL) { h.armL.s.rotation.x = h.armR.s.rotation.x = -2.8; h.armL.e.rotation.x = h.armR.e.rotation.x = -1.6; h.head.rotation.x = 0.4; }
      } else if (r.rotation.x !== 0) r.rotation.x *= Math.exp(-12 * dt) < 0.5 ? 0 : Math.exp(-12 * dt);
    }

    /* ---------- Baigneurs : radeau-plongeoir au large de la plage, maillots, course, plongeon, nage, jeux, remontée ---------- */
    const RAFT = { x: -114, z: 100, h: 2.2, y: WY + 0.45 };
    const baign = [];
    {
      const R = RAFT, x0 = R.x - R.h, x1 = R.x + R.h, z0 = R.z - R.h, z1 = R.z + R.h, wood = mat(0xb07a46, { roughness: 0.85 }), dark = mat(0x5a3a26), steel = mat(0xd8d2c8, { roughness: 0.3, metalness: 0.7 });
      const raft = new THREE.Group(); scene.add(raft);
      for (let k = 0; k < 11; k++) box(R.h * 2, 0.08, 0.36, wood, R.x, R.y - 0.04, z0 + 0.2 + k * 0.4, raft); // lattes du pont
      for (const zz of [z0 + 0.5, z1 - 0.5]) box(R.h * 2, 0.16, 0.18, dark, R.x, R.y - 0.16, zz, raft); // longerons
      for (const [bx, bz] of [[x0 + 0.8, z0 + 0.9], [x1 - 0.8, z0 + 0.9], [x0 + 0.8, z1 - 0.9], [x1 - 0.8, z1 - 0.9]]) { // fûts de flottaison, à moitié immergés
        const f = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.5, 14), mat(0xc94f2c, { roughness: 0.5 })); f.rotation.z = Math.PI / 2; f.position.set(bx, WY + 0.05, bz); raft.add(f);
      }
      // échelle côté plage
      for (const sx of [-0.3, 0.3]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.0, 8), steel); t.position.set(R.x + sx, R.y - 0.4, z0 - 0.12); raft.add(t);
        const c = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 10, Math.PI), steel); c.rotation.y = Math.PI / 2; c.position.set(R.x + sx, R.y + 0.6, z0 + 0.18); raft.add(c); }
      for (let k = 0; k < 4; k++) box(0.6, 0.03, 0.06, steel, R.x, WY - 0.9 + k * 0.36, z0 - 0.12, raft);
      // plongeoir côté large
      box(0.55, 0.06, 2.0, mat(0xe8a25a, { roughness: 0.6 }), R.x, R.y + 0.38, z1 + 0.4, raft);
      box(0.5, 0.36, 0.4, dark, R.x, R.y + 0.17, z1 - 0.4, raft);
      raft.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      W.addCollider({ x0, x1, y0: WY - 0.4, y1: R.y, z0, z1, on: true, tag: 'radeau' });
      W.addCollider({ x0: R.x - 0.28, x1: R.x + 0.28, y0: R.y, y1: R.y + 0.41, z0: z1 - 0.6, z1: z1 + 1.4, on: true, tag: 'radeau' });
      RAFT.g = raft;
      // serviettes sur le sable, entre les parasols
      let sd = 917; const rr = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
      const SKINS = [0xd2a27c, 0xbd8762, 0xa06c46, 0x8a5a3a, 0x6b4226, 0xc89670, 0xad7a50];
      const SUITS = [0xc8242a, 0xf2c21e, 0x1f5f8f, 0x2f9c78, 0xd8357a, 0x2b3f9c, 0x222428, 0x2aa0b8, 0x7a3f8c];
      const SHORTS = [0x22282c, 0xb02a22, 0x1c3f66, 0x5a6a2c, 0x1f7a62, 0x2a7fa8];
      const HAIRS = [0x1e120c, 0x2a1a12, 0x5a3a22, 0xc8a050, 0xe8c9a0, 0x7a2a1a];
      const pk = (a) => a[Math.floor(rr() * a.length)];
      const n = [2, 4, 6, 8][Math.max(0, Math.min(3, G.lod | 0))];
      for (let i = 0; i < n; i++) {
        const female = i % 2 === 1, skin = pk(SKINS), suit = pk(SUITS);
        const c = LY.makeCharacter({ female, skin, top: skin, pants: skin, hair: pk(HAIRS), shadow: false, shoes: skin });
        const b_short = pk(SHORTS);
        const tx = BEACH.x0 + 10 + (i % 5) * 9 + (i > 4 ? 4 : 0), tz = QZ + 10.6; // pause debout au bord de l'eau, entre deux bains
        c.root.rotation.order = 'YXZ'; scene.add(c.root);
        baign.push({ c, i, st: 'rest', t: 2 + i * 3.1 + rr() * 4, x: tx, z: tz, y: beachH(tz), yaw: rr() * 6.28, tx, tz, home: { x: tx, z: tz }, crawl: rr() < 0.5, rr, col: female ? suit : b_short, pitch: 0, mv: 0, spl: 0, vy: 0, cannon: rr() < 0.4 });
      }
    }
    const EDGE = QZ + 0.6 + (0.01 - WY) / 0.11, DEEP = QZ + 0.6 + (0.01 - WY + 0.9) / 0.11; // bord de l'eau, début de la nage
    function bSwimTo(b, x, z) { // contourne le radeau
      const R = RAFT, m = R.h + 1.3;
      if (Math.abs(b.x - R.x) < m && Math.abs(x - R.x) < m && (b.z - R.z) * (z - R.z) < 0) { b.wx = R.x + (b.x < R.x ? -m - 0.3 : m + 0.3); b.wz = b.z; }
      b.tx = x; b.tz = z; b.st = 'swim';
    }
    function bStep(b, dt, T) {
      const R = RAFT, c = b.c, r = c.root; b.t -= dt;
      const goto = (x, z, sp) => { const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz); if (d < 0.05) return 0; const s = Math.min(d, sp * dt); b.x += dx / d * s; b.z += dz / d * s; let a = Math.atan2(dx, dz) - b.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); b.yaw += a * (1 - Math.exp(-6 * dt)); return d; };
      let anim = 'idle', sp = 0, swim = false;
      if (b.st === 'rest') { b.y = beachH(b.z); if (b.t < 0) { b.st = 'run'; b.tx = Math.max(BEACH.x0 + 4, Math.min(BEACH.x1 - 4, R.x + (b.rr() - 0.5) * 12)); b.tz = DEEP + 0.5; } }
      else if (b.st === 'run' || b.st === 'out') {
        const wet = b.z > EDGE; sp = b.st === 'run' ? (wet ? 1.5 : 3.6) : wet ? 1.0 : 1.3; anim = 'move';
        const d = goto(b.tx, b.tz, sp); b.y = beachH(b.z);
        if (wet) { b.spl -= dt; if (b.spl < 0) { b.spl = 0.35; splash(b.x, WY, b.z, b.st === 'run' ? 0.35 : 0.15); } }
        if (b.st === 'run' && b.z > DEEP) { splash(b.x, WY, b.z, 0.8); bSwimTo(b, R.x + (b.rr() - 0.5) * 0.3, R.z - R.h - 0.7); b.goal = 'ladder'; }
        else if (b.st === 'out' && d < 0.1) { b.st = 'rest'; b.t = 3 + b.rr() * 5; b.yaw = Math.PI + (b.rr() - 0.5); }
      } else if (b.st === 'swim') {
        swim = true; sp = b.crawl ? 2.1 : 1.15;
        const wx = b.wx != null ? b.wx : b.tx, wz = b.wx != null ? b.wz : b.tz;
        const d = goto(wx, wz, sp); b.y = WY - 0.55;
        if (d < 0.15) {
          if (b.wx != null) { b.wx = null; b.wz = null; }
          else if (b.goal === 'ladder') { b.st = 'climb'; b.t = 1.6; b.yaw = 0; }
          else if (b.goal === 'beach') { b.st = 'out'; b.tx = b.home.x; b.tz = b.home.z; }
          else { b.st = 'play'; b.t = 6 + b.rr() * 8; b.float = b.rr() < 0.35; }
        }
        b.spl -= dt; if (b.spl < 0) { b.spl = b.crawl ? 0.45 : 0.9; splash(b.x + Math.sin(b.yaw) * 0.6, WY, b.z + Math.cos(b.yaw) * 0.6, b.crawl ? 0.22 : 0.1); }
      } else if (b.st === 'climb') { // remontée par l'échelle
        const k = 1 - Math.max(0, b.t) / 1.6; b.x = R.x; b.z = R.z - R.h - 0.35 + k * 0.6; b.y = WY - 0.9 + k * (R.y - WY + 0.9); b.yaw = 0; anim = 'move'; sp = 0.8;
        if (b.t < 0) { b.st = 'deck'; b.y = R.y; }
      } else if (b.st === 'deck') { // traverse le radeau, monte sur le plongeoir
        anim = 'move'; sp = 1.3; const end = R.z + R.h + 1.25; const d = goto(R.x, end, sp); b.y = b.z > R.z + R.h - 0.6 ? R.y + 0.41 : R.y;
        if (d < 0.08) { b.st = 'dive'; b.t = 0; b.vy = b.cannon ? 4.2 : 3.4; b.yaw = 0; }
      } else if (b.st === 'dive') { // saut ou plongeon
        b.t += dt; b.vy -= 9.8 * dt; b.y += b.vy * dt; b.z += 2.2 * dt; anim = 'air';
        b.pitch = b.cannon ? 0 : Math.min(2.8, b.t * 3.2);
        if (b.y < WY) { splash(b.x, WY, b.z, b.cannon ? 1.6 : 0.9); b.st = 'under'; b.t = 1.1; }
      } else if (b.st === 'under') { // sous l'eau, puis remontée en soufflant
        swim = true; b.z += 1.2 * dt; b.y += ((WY - 1.7) - b.y) * (1 - Math.exp(-4 * dt)); b.pitch = 1.5;
        if (b.t < 0) { splash(b.x, WY, b.z, 0.3); b.y = WY - 0.55; const p = baign.find((o) => o !== b && (o.st === 'play' || o.st === 'swim') && o.z > EDGE);
          if (p && b.rr() < 0.6) { b.goal = 'play'; bSwimTo(b, p.x + 1.4, p.z + 0.6); } else { b.goal = 'play'; bSwimTo(b, R.x + (b.rr() - 0.5) * 14, R.z + R.h + 3 + b.rr() * 5); } }
      } else if (b.st === 'play') { // surplace, éclaboussures, planche sur le dos
        swim = true; b.y = WY - 0.5 + Math.sin(T * 1.6 + b.i) * 0.04;
        const p = baign.find((o) => o !== b && o.st === 'play' && Math.hypot(o.x - b.x, o.z - b.z) < 4);
        if (p) { let a = Math.atan2(p.x - b.x, p.z - b.z) - b.yaw; b.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-3 * dt)); }
        b.spl -= dt; if (b.spl < 0 && !b.float) { b.spl = 1 + b.rr() * 1.5; const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw); for (let k = 0; k < 5; k++) emit(b.x + fx * 0.5, WY + 0.1, b.z + fz * 0.5, fx * 3 + (b.rr() - 0.5), 1.5 + b.rr() * 1.5, fz * 3 + (b.rr() - 0.5), 0.03, 0.8, false); }
        if (b.t < 0) { b.float = false; if (b.rr() < 0.5) { b.goal = 'ladder'; bSwimTo(b, R.x, R.z - R.h - 0.7); } else { b.goal = 'beach'; bSwimTo(b, b.home.x, DEEP - 0.5); } b.crawl = b.rr() < 0.5; b.cannon = b.rr() < 0.4; }
      }
      // pose
      if (b.st !== 'dive' && b.st !== 'under') b.pitch += ((swim ? (b.float ? -1.35 : 0.25 + (b.st === 'swim' ? 1.2 : 0)) : 0) - b.pitch) * (1 - Math.exp(-5 * dt));
      r.rotation.y = b.yaw; r.rotation.x = b.pitch; r.position.set(b.x, b.y, b.z);
      if (swim) { const lay = Math.sin(Math.min(Math.abs(b.pitch), 1.5)) * Math.sign(b.pitch); r.position.x -= Math.sin(b.yaw) * 0.85 * lay; r.position.z -= Math.cos(b.yaw) * 0.85 * lay; }
      if (!b.suit && c.gltf) { // maillot : slip de bain (hommes) ou une-pièce (femmes), pieds nus
        b.suit = LY.maillot(c, b.col, c.opts.female ? (b.i % 4 === 1 ? 3 : 2) : 1);
      }

      LY.animate(c, dt, swim ? 'idle' : anim, sp, T);
      if (swim) swimRig(c, T, b.st === 'swim' ? 1 : 0, b.crawl && b.st === 'swim');
      else if (anim === 'idle' && !sp) reposRig(c, b.i, T, dt);
    }
    const plage = LY.plage = LY.makePlage({ scene, camera: ctx.camera, P, ly10, W, mat, splash, emit, lyOut, oldW, beachH, swimRig, reposRig, build, SPECS, LAKE, LYSEA, WU });
    function baignUpdate(dt, T) {
      const cp = ctx.camera.position, vis = !ly10.active && !P.ship && Math.hypot(cp.x - RAFT.x, cp.z - RAFT.z) < 260;
      RAFT.g.visible = !ly10.active; const nuitB = WU.uNight.value > 0.55;
      for (const b of baign) { const la = vis && !(nuitB && b.i % 5); b.c.root.visible = la; if (la) bStep(b, Math.min(dt, 0.1), T); }
    }

    /* ---------- Interactions (achat, vol, monter, débarquer, barre, transat, ancre) ---------- */
    function buy(b) {
      const m = getMis(), s = b.spec;
      if (!m.pay(-s.price)) { toast('Pas assez de crédits (' + s.price + ' ₡).'); sfx('fail'); return; }
      m.flags.boats = Object.assign({}, m.flags.boats, { [b.id]: true }); m.save(); sfx('win');
      if (!getDrive() && !atBerth(b)) b.teleport(b.home.x, 0, b.home.z, b.home.yaw);
      toast(s.name + ' acheté ! Il t’attend à quai.' + (s.yacht ? ' Monte à bord, la barre est dans la cabine.' : ''), 3);
    }
    function steal(b) {
      LY.wanted.report(b.spec.stars, b.pos.x, b.pos.z);
      toast('Tu voles ' + b.spec.name + ' ! La police portuaire est prévenue.', 2.5);
    }
    function board(b) { // monter sur un engin (vol si pas à toi)
      if (!owned()[b.id]) steal(b);
      b.anchored = false; if (P.lounge) P.lounge = null;
      P.swim = false; P.diving = false; document.body.classList.remove('swim');
      hero.root.rotation.x = 0; enter(b);
      if (b.spec.yacht) toast('Yacht — Z gaz · Q/D barre · E jeter l’ancre et descendre sur le pont.', 4);
    }
    function deckSpot(lx, lz) { const w = toWorld(yacht, lx, lz); return { x: w[0], y: deckY(), z: w[1] }; }
    function place(p, yaw) { P.pos.set(p.x, p.y, p.z); P.vy = 0; P.vel.set(0, 0); if (yaw !== undefined) hero.root.rotation.y = yaw; }
    function exitSpot(b) { // où descendre d'un bateau : quai proche, pont du yacht, ou à l'eau
      const s = b.spec;
      b.vel.set(0, 0, 0); b.yawRate = 0;
      if (s.yacht) { b.anchored = true; toast(atBerth(b) ? 'Yacht amarré au quai.' : 'Ancre jetée — le yacht reste au mouillage.', 2.5); sfx('door'); return deckSpot(0.2, 1.6); }
      const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
      for (const sd of [-1, 1]) {
        const x = b.pos.x + fz * sd * (s.wid / 2 + 0.9), z = b.pos.z - fx * sd * (s.wid / 2 + 0.9);
        if (!P.ly10 && z < QZ + 0.4) return { x, y: 0.02, z: Math.min(z, QZ - 0.4) };
        if (P.ly10 && Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r) return { x, y: 0.02, z };
      }
      if (!P.ly10 && b.pos.z < QZ + s.wid + 2.5) return { x: b.pos.x, y: 0.02, z: QZ - 0.6 };
      const x = b.pos.x + fz * (s.wid / 2 + 0.8), z = b.pos.z - fx * (s.wid / 2 + 0.8);
      const sy = surface(x, z); return { x, y: (sy === null ? WY : sy) - 0.45, z, swim: true };
    }
    function prompt() {
      if (getDrive()) return null;
      if (P.lounge) return { label: 'Se relever', act: () => { P.lounge = null; hero.root.rotation.x = 0; place({ x: P.pos.x, y: roofY(), z: P.pos.z }); } };
      const here = P.ly10 ? 'ly10' : 'terre';
      if (P.yacht) {
        const [lx, lz] = toLocal(yacht, P.pos.x, P.pos.z), d = deckY();
        if (P.pos.y > roofY() - 0.3 && lz > 0.4 && lz < 3.3) {
          const sx = lx < 0 ? -0.8 : 0.8;
          return { label: 'Se poser au soleil', act: () => { const w = toWorld(yacht, sx, 0.9); P.lounge = { x: w[0], y: roofY() + 0.25, z: w[1], yaw: yacht.yaw + Math.PI }; P.pos.set(w[0], roofY(), w[1]); P.vel.set(0, 0); toast('Le soleil d’or sur le pont… bouge pour te relever.', 2.5); } };
        }
        if (P.cabin && lz > 1.6) return { label: owned().yacht ? 'Prendre la barre' : 'Voler — ' + yacht.spec.name, act: () => board(yacht) };
        if (!P.cabin && P.pos.y < d + 0.5 && (Math.abs(lx) > 1.4 || lz < -5.8)) {
          return { label: 'Débarquer', act: () => {
            const side = lz < -5.8 ? [0, -8] : [Math.sign(lx) * 3.0, lz];
            const w = toWorld(yacht, side[0], side[1]);
            if (!P.ly10 && w[1] < QZ + 0.8) { place({ x: w[0], y: 0.02, z: QZ - 0.6 }); return; }
            place({ x: w[0], y: (surface(w[0], w[1]) || WY) - 0.45, z: w[1] }); P.yacht = false;
          } };
        }
        return null;
      }
      let best = null, bd = 1e9;
      for (const b of boats) {
        if (b.world !== here || P.ship) continue;
        const [lx, lz] = toLocal(b, P.pos.x, P.pos.z), s = b.spec;
        const dx = Math.max(0, Math.abs(lx) - s.wid / 2), dz = Math.max(0, Math.abs(lz) - s.len / 2), d = Math.hypot(dx, dz);
        const reach = (P.swim || P.pos.y < 0.4) && Math.abs(P.pos.y - b.pos.y) < 2.4;
        if (d < 1.6 && reach && d < bd) {
          bd = d;
          if (s.yacht) best = { label: 'Monter à bord', act: () => { const nx = Math.max(-1.7, Math.min(1.7, lx)), nz = Math.max(-6.3, Math.min(5.5, lz)); const p = deckSpot(Math.abs(nx) > 1.6 || Math.abs(lz) > 6 ? nx : Math.sign(lx || 1) * 1.7, nz); P.swim = false; document.body.classList.remove('swim'); hero.root.rotation.x = 0; place(p); sfx('door'); } };
          else best = { label: (owned()[b.id] ? 'Monter — ' : 'Voler — ') + s.name, act: () => board(b) };
        }
      }
      if (best) return best;
      if (!P.ly10 && !P.ship && !P.swim) for (const b of boats) {
        const s = b.spec;
        if (Math.hypot(P.pos.x - s.bx, P.pos.z - (QZ - 2.4)) > 1.7) continue;
        if (!owned()[b.id]) return { label: 'Acheter — ' + s.name + ' · ' + s.price + ' ₡', act: () => buy(b) };
        if (!atBerth(b) && b.world === 'terre') return { label: 'Faire ramener — ' + s.name, act: () => { b.teleport(b.home.x, 0, b.home.z, b.home.yaw); b.anchored = true; toast(s.name + ' est de retour à quai.'); sfx('ui'); } };
      }
      if (P.swim && !P.diving) { // sortie de l'eau : quai, berge, parapet, échelle, ponton — partout
        const c = (P.pos.z < QZ + 2.4 && P.pos.x > BEACH.x1 && oldW(P.pos.x, P.pos.z) && !P.ly10) ? { x: P.pos.x, y: 0.02, z: QZ - 0.8 } : climbSpot();
        if (c) return { label: c.z === QZ - 0.8 ? TX('Remonter sur le quai', 'Climb onto the quay') : TX('Sortir de l’eau', 'Climb out'), act: () => { P.swim = false; P.diving = false; document.body.classList.remove('swim'); hero.root.rotation.x = 0; place(c); sfx('jump'); } };
      }
      return null;
    }
    function driveLabel(v) { return v.spec.yacht ? 'Jeter l’ancre' : 'Descendre'; }

    /* ---------- Mise à jour ---------- */
    /* ---------- Fond marin : sable, rochers, algues, poissons (visibles à travers l'eau) ---------- */
    function galet(n) { // rocher arrondi : sphère bosselée par un bruit doux, aucune facette
      const g = new THREE.IcosahedronGeometry(1, n), p = g.attributes.position, v = new V3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.16 * Math.sin(v.x * 2.7 + 1) * Math.cos(v.y * 2.3) + 0.09 * Math.sin(v.z * 5.1 + v.x * 3.3); p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
      const nn = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); nn.setXYZ(i, v.x, v.y, v.z); } return g;
    }
    const fondG = new THREE.Group(); scene.add(fondG);
    const FISH = [];
    {
      const LODv = Math.max(0, Math.min(3, G.lod | 0)), rr = (() => { let a = 7; return () => (a = (a * 16807) % 2147483647) / 2147483647; })();
      const FZ0 = QZ + 3, FZ1 = QZ + 690, FX0 = -700, FX1 = 700;
      const sg = new THREE.PlaneGeometry(FX1 - FX0, FZ1 - FZ0, 28, 28); sg.rotateX(-Math.PI / 2); const sp = sg.attributes.position, sc = new Float32Array(sp.count * 3);
      for (let i = 0; i < sp.count; i++) {
        const x = sp.getX(i) + (FX0 + FX1) / 2, z = sp.getZ(i) + (FZ0 + FZ1) / 2;
        const bump = Math.sin(x * 0.09) * Math.cos(z * 0.07) * 0.9 + Math.sin(x * 0.31 + z * 0.23) * 0.25;
        sp.setX(i, x); sp.setZ(i, z); sp.setY(i, WY - 6.2 + bump);
        const k = 0.78 + 0.22 * Math.sin(x * 0.21) * Math.cos(z * 0.17);
        sc[i * 3] = 0.95 * k; sc[i * 3 + 1] = 0.82 * k; sc[i * 3 + 2] = 0.58 * k;
      }
      sg.setAttribute('color', new THREE.BufferAttribute(sc, 3)); sg.computeVertexNormals();
      const sand = new THREE.Mesh(sg, fondEau(new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xb0a898 }), WY)); sand.receiveShadow = false; fondG.add(sand);
      const seaY = (x, z) => WY - 6.2 + Math.sin(x * 0.09) * Math.cos(z * 0.07) * 0.9 + Math.sin(x * 0.31 + z * 0.23) * 0.25;
      // rochers (instanciés) et algues (instanciées)
      const NR = [60, 110, 170, 240][LODv], NA = [80, 160, 260, 380][LODv];
      const rock = new THREE.InstancedMesh(galet(LODv > 1 ? 3 : 2), fondEau(new THREE.MeshLambertMaterial({ color: 0x6d6a60 }), WY), NR), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      for (let i = 0; i < NR; i++) {
        const x = FX0 + 40 + rr() * (FX1 - FX0 - 80), z = FZ0 + 10 + rr() * (FZ1 - FZ0 - 20), r = 0.5 + rr() * rr() * 3.2;
        e.set(rr() * 3, rr() * 3, rr() * 3); q.setFromEuler(e); m4.compose(new THREE.Vector3(x, seaY(x, z) + r * 0.25, z), q, new THREE.Vector3(r * (1 + rr() * 0.6), r * 0.7, r * (1 + rr() * 0.6))); rock.setMatrixAt(i, m4);
      }
      fondG.add(rock);
      const alg = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12, 1, 4).translate(0, 0.5, 0), fondEau(new THREE.MeshLambertMaterial({ color: 0x5f8a4a }), WY), NA * 3);
      for (let i = 0; i < NA; i++) {
        const x = FX0 + 40 + rr() * (FX1 - FX0 - 80), z = FZ0 + 10 + rr() * (FZ1 - FZ0 - 20);
        for (let k = 0; k < 3; k++) { const h = 0.8 + rr() * 1.8; e.set((rr() - 0.5) * 0.4, rr() * 6, (rr() - 0.5) * 0.4); q.setFromEuler(e); m4.compose(new THREE.Vector3(x + (rr() - 0.5) * 0.6, seaY(x, z), z + (rr() - 0.5) * 0.6), q, new THREE.Vector3(1, h, 1)); alg.setMatrixAt(i * 3 + k, m4); }
      }
      fondG.add(alg); fondG.userData.pres = [rock, alg];
      // poissons : corps + queue fusionnés, bancs qui tournent autour d'un centre
      const fb = new THREE.SphereGeometry(0.5, 6, 4); fb.scale(1, 0.55, 0.3); const ft = new THREE.ConeGeometry(0.28, 0.5, 4); ft.rotateZ(Math.PI / 2); ft.translate(-0.62, 0, 0);
      const fg = new THREE.BufferGeometry(); { const a = fb.toNonIndexed(), b = ft.toNonIndexed(), pos = new Float32Array(a.attributes.position.array.length + b.attributes.position.array.length); pos.set(a.attributes.position.array, 0); pos.set(b.attributes.position.array, a.attributes.position.array.length); fg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); fg.computeVertexNormals(); }
      const NF = [24, 48, 80, 120][LODv], fish = new THREE.InstancedMesh(fg, new THREE.MeshLambertMaterial({ color: 0xffa24a }), NF);
      fish.frustumCulled = false; fondG.add(fish);
      const cols = [0xffa24a, 0xffd27a, 0xe8683a, 0xf2e0b0].map(c => new THREE.Color(c));
      for (let i = 0; i < NF; i++) {
        const sh = Math.floor(i / 8), cx = -240 + ((sh * 97) % 5) * 120 + rr() * 30, cz = QZ + 20 + ((sh * 53) % 7) * 55 + rr() * 20;
        FISH.push({ cx, cz, r: 3 + rr() * 6, w: (0.25 + rr() * 0.3) * (rr() < 0.5 ? -1 : 1), ph: rr() * 6.28, y: WY - 1.4 - rr() * 3.4, s: 0.35 + rr() * 0.3 });
        fish.setColorAt(i, cols[sh % 4]);
      }
      FISH.mesh = fish;
    }
    const wasUnder = { v: false }, fogKeep = new THREE.Color(), fogUw = new THREE.Color(), fogUp = new THREE.Color(0.03, 0.25, 0.36);
    function fondUpdate(dt, T) {
      const f = FISH.mesh, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), sc = new THREE.Vector3();
      const cam = ctx.camera, near = Math.abs(cam.position.y - WY) < 160, ici = Math.abs(cam.position.x) < 1600 && Math.abs(cam.position.z - QZ - 345) < 1300;   // loin de la baie de Solène (villes de la région), le fond n'est pas dessiné
      f.visible = near && ici && !P.ly10 && !P.ship; fondG.visible = ici && !P.ly10 && !P.ship; const presEau = LY.gfx.lod > 1 || Math.hypot(Math.max(Math.abs(cam.position.x) - 700, 0), Math.max(QZ + 3 - cam.position.z, 0, cam.position.z - QZ - 690)) < 14; for (const m of fondG.userData.pres || []) m.visible = presEau;  // téléphone : galets et algues seulement près du rivage
      if (f.visible) {
        for (let i = 0; i < FISH.length; i++) {
          const o = FISH[i], a = o.ph + T * o.w;
          pos.set(o.cx + Math.cos(a) * o.r, o.y + Math.sin(T * 0.8 + i) * 0.25, o.cz + Math.sin(a) * o.r);
          // les poissons s'écartent du nageur (ils ne traversent jamais son corps)
          let tx = 0, tz = 0;
          if (P.swim || P.pos.y < WY) { const dx = pos.x - P.pos.x, dz = pos.z - P.pos.z, dy = pos.y - (P.pos.y + 0.4), d = Math.hypot(dx, dz, dy * 0.6); if (d < 5) { const k = (5 - d) / Math.max(d, 0.3); tx = dx * k; tz = dz * k; } }
          o.fx = (o.fx || 0) + (tx - (o.fx || 0)) * Math.min(1, dt * 3); o.fz = (o.fz || 0) + (tz - (o.fz || 0)) * Math.min(1, dt * 3);
          pos.x += o.fx; pos.z += o.fz;
          q.setFromAxisAngle(up, -a + (o.w > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.PI + Math.sin(T * 5 + i) * 0.12); sc.setScalar(o.s); m4.compose(pos, q, sc); f.setMatrixAt(i, m4);
        }
        f.instanceMatrix.needsUpdate = true;
      }
      // vue sous-marine : eau bleu-vert transparente, plus sombre en descendant ; la couleur du ciel du monde n'y entre jamais (toutes les eaux)
      const cs = P.ship ? null : surface(cam.position.x, cam.position.z), under = cs !== null && cam.position.y < cs - 0.05;
      LY.under = under ? Math.min(1, (cs - cam.position.y) / 5 + 0.35) : 0;
      if (under && scene.fog) {
        if (!wasUnder.v) { fogKeep.copy(scene.fog.color); if (LY.FOG) wasUnder.F = LY.FOG.clone(); wasUnder.bg = scene.background && scene.background.isColor ? scene.background.clone() : null; }
        const pr = Math.min(1, (cs - cam.position.y) / 9), nk = 1 - WU.uNight.value * 0.8;
        fogUw.setRGB(0.14, 0.52, 0.60).lerp(fogUp, pr).multiplyScalar(nk);
        scene.fog.color.copy(fogUw); scene.fog.density = 0.016 + 0.014 * pr;
        if (LY.FOG) LY.FOG.copy(fogUw); if (scene.background && scene.background.isColor) scene.background.copy(fogUw);
        for (const k of [W.sky, ly10.sky]) if (k && k.visible) { k.visible = false; k.userData.sousEau = true; }
      } else if (wasUnder.v) {
        if (scene.fog) scene.fog.color.copy(fogKeep); if (LY.FOG && wasUnder.F) LY.FOG.copy(wasUnder.F); if (wasUnder.bg && scene.background && scene.background.isColor) scene.background.copy(wasUnder.bg);
        for (const [k, on] of [[W.sky, !ly10.active], [ly10.sky, ly10.active]]) if (k && k.userData.sousEau) { k.userData.sousEau = false; k.visible = on; }
      }
      wasUnder.v = under;
    }

    /* ---------- Navires du large (Sculta : models/city/navire_<id>) : cargos, ferries, chalutiers, voiliers sur des boucles lentes,
     * une par cellule de 1 km où l'eau reste profonde sur toute la boucle — partout (Solène, région, Néo-Ardent). Feux de navigation la nuit
     * (rouge bâbord, vert tribord, blanc en tête de mât et en poupe), coque solide pour le nageur et les bateaux. ---------- */
    const NAV = { // L longueur, W largeur, v vitesse (m/s), dk hauteur du pont, mt tête de mât, col coque
      cargo: { L: 90, W: 16, v: 5, dk: 7, mt: 36, col: 0x6a2a18 }, ferry: { L: 64, W: 14, v: 6.5, dk: 4.5, mt: 19, col: 0xf2ead8 },
      chalutier: { L: 22, W: 6.5, v: 3.2, dk: 1.8, mt: 11.8, col: 0xc94f2c }, voilier: { L: 18, W: 4.6, v: 2.6, dk: 1.1, mt: 23.4, col: 0xfff3dd } };
    const NAVK = Object.keys(NAV), NCELL = 1000, navG = new THREE.Group(); scene.add(navG);
    const navPool = [], navMemo = new Map(), lampG = new THREE.SphereGeometry(0.65, 8, 6);
    const lampM = [0xff3a1c, 0x5cff7a, 0xfff3dd].map((c) => new THREE.MeshBasicMaterial({ color: c, fog: false }));
    const haloM = [0xff3a1c, 0x5cff7a, 0xfff3dd].map((c) => new THREE.SpriteMaterial({ map: FOAM_T, color: c, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    function navMake(k) {
      const s = NAV[k], g = new THREE.Group(); g.userData = { k, s, lamps: [] }; g.visible = false;
      const lamp = (m, x, y, z) => { const o = new THREE.Mesh(lampG, lampM[m]), h = new THREE.Sprite(haloM[m]); h.scale.setScalar(4); o.add(h); o.position.set(x, y, z); o.visible = false; g.add(o); g.userData.lamps.push(o); };
      lamp(0, s.W * 0.47, s.dk + 1, s.L * 0.18); lamp(1, -s.W * 0.47, s.dk + 1, s.L * 0.18); lamp(2, 0, s.mt + 0.4, s.L * (k === 'cargo' ? 0.45 : 0.1)); lamp(2, 0, s.dk + 1.2, -s.L * 0.5);
      navHab(g); navG.add(g); navPool.push(g); return g;
    }
    /* Habillage : hublots éclairés, moustache d'écume à l'étrave, bouillon et sillage à la poupe (plans d'eau : hors du roulis). */
    const hubG = new THREE.CircleGeometry(1, 12), hubM = new THREE.MeshBasicMaterial({ color: 0xffb850, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -20 });
    const sillTex = (mo) => { const c = document.createElement('canvas'); c.width = 128; c.height = 512; const x = c.getContext('2d'), im = x.createImageData(128, 512);   // u travers, v 0 poupe → 1 loin ; mo : moustache d'étrave
      const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };
      const br = (a, b) => { const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, U = u * u * (3 - 2 * u), V = v * v * (3 - 2 * v); return (h(i, j) * (1 - U) + h(i + 1, j) * U) * (1 - V) + (h(i, j + 1) * (1 - U) + h(i + 1, j + 1) * U) * V; };
      for (let j = 0; j < 512; j++) for (let i = 0; i < 128; i++) { const v = j / 511, u = Math.abs(i / 63.5 - 1), n = br(i / 5, j / 9) * 0.6 + br(i / 2.2, j / 3.5) * 0.4;
        const bras = Math.exp(-Math.pow((u - (0.2 + 0.7 * v)) / (0.05 + 0.04 * v), 2)) * (1 - v), coeur = Math.exp(-Math.pow(u / (0.2 + 0.08 * v), 2)) * Math.pow(1 - v, 1.5);
        const a = Math.min(1, Math.max(0, (bras + coeur) * 1.5 * (0.25 + n * 1.1) - 0.12)) * Math.min(1, v * 14 + 0.35); const k = (j * 128 + i) * 4, w = i / 127, b = mo ? Math.min(1, Math.max(0, (1.25 - w * 1.1) * (0.35 + n * 1.15) * (1 - v * 0.8) - 0.18)) * Math.min(1, (1 - w) * 5) * Math.min(1, (1 - v) * 4) : a; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = b * 235; }
      x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = false; return t; };
    const [sillM, moustM] = [0, 1].map((m) => new THREE.MeshBasicMaterial({ map: sillTex(m), transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -30 }));
    const eauPlan = (rows) => { const p = [], uv = [], ix = []; rows.forEach(([z, w, v], i) => { p.push(-w, 0, z, w, 0, z); uv.push(0, v, 1, v); if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g; };
    function navHab(g) {
      const { k, s } = g.userData, n = { cargo: 7, ferry: 22, chalutier: 5, voilier: 4 }[k], z0 = { cargo: -0.44, ferry: -0.36, chalutier: -0.05, voilier: -0.22 }[k], z1 = { cargo: -0.3, ferry: 0.2, chalutier: 0.2, voilier: 0.12 }[k];
      const r = { cargo: 0.5, ferry: 0.55, chalutier: 0.24, voilier: 0.17 }[k], ys = [s.dk * 0.62].concat({ cargo: [10, 13.5], ferry: [6.6], chalutier: [3.6], voilier: [] }[k]), hub = new THREE.InstancedMesh(hubG, hubM, n * 2 * ys.length), m = new THREE.Matrix4();
      g.userData.hub = hub; g.userData.hubs = { n, z0, z1, r, ys }; for (let i = 0; i < n * 2 * ys.length; i++) hub.setMatrixAt(i, m.makeScale(0, 0, 0)); hub.visible = false; hub.frustumCulled = false; g.add(hub);
      const L = s.L, W = s.W, len = L * 1.5 + 20, ea = new THREE.Group(), rows = [];
      for (let i = 0; i <= 6; i++) rows.push([-L * 0.46 - len * i / 6, W * (0.62 + 1.5 * i / 6), i / 6]);
      ea.add(new THREE.Mesh(eauPlan(rows), sillM));                                         // sillage derrière la poupe
      for (const sx of [-1, 1]) { const p = [], uv = [], ix = [];                             // moustache : un ruban d'écume de chaque bord, collé à la coque
        for (let i = 0; i <= 10; i++) { const t = i / 10, h = W * 0.5 * Math.min(1, 1.3 * Math.sqrt(t)), z = L * 0.5 + 0.7 - L * 0.62 * t; p.push(sx * h * 0.72, 0, z, sx * (h + W * (0.1 + 0.3 * t)), 0, z - W * 0.12 * t); uv.push(0, t, 1, t); if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } }
        const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(ix); ea.add(new THREE.Mesh(q, moustM)); }
      for (const o of ea.children) o.renderOrder = 2; ea.visible = false; navG.add(ea); g.userData.ea = ea;
    }
    const hubR = new THREE.Raycaster();
    function hublots(g) { // pose chaque hublot sur la vraie tôle du modèle (rayon lancé du large vers la coque)
      const H = g.userData.hubs, sk = g.userData.hi || g.userData.lo; if (!sk || g.userData.hubOk) return; g.userData.hubOk = true;
      const v = sk.visible; sk.visible = true; g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), o = new THREE.Vector3(), d = new THREE.Vector3(), nn = new THREE.Vector3(), sc3 = new THREE.Vector3(); let c = 0;
      const im = []; sk.traverse((e) => { if (e.isMesh) im.push(e); });
      for (const y of H.ys) for (let i = 0; i < H.n; i++) for (const sx of [-1, 1]) {
        const z = g.userData.s.L * (H.z0 + (H.z1 - H.z0) * (i + 0.5) / H.n); o.set(sx * g.userData.s.W, y, z).applyMatrix4(g.matrixWorld); d.set(-sx, 0, 0).transformDirection(g.matrixWorld); hubR.set(o, d);
        // cinq rayons (centre, haut, bas, avant, arrière) : le hublot s'incline comme la tôle et reste devant elle, jamais à moitié avalé
        const W = g.userData.s.W, pt = (dy, dz) => { o.set(sx * W, y + dy, z + dz).applyMatrix4(g.matrixWorld); hubR.set(o, d); const t = hubR.intersectObjects(im, false)[0]; return t && t.distance < W * 0.95 ? t.point.clone().applyMatrix4(inv) : null; };
        const r = H.r * 0.9, p = pt(0, 0), hh = pt(r, 0), bb = pt(-r, 0), av = pt(0, r), ar = pt(0, -r); if (!p || !hh || !bb || !av || !ar) continue;
        nn.copy(av.clone().sub(ar)).cross(hh.clone().sub(bb)).normalize(); if (nn.x * sx < 0) nn.negate(); if (nn.x * sx < 0.8) continue;
        let e = 0; for (const u of [hh, bb, av, ar]) e = Math.max(e, u.sub(p).dot(nn));
        q.setFromUnitVectors(Z, nn); g.userData.hub.setMatrixAt(c++, m.compose(p.addScaledVector(nn, 0.12 + e), q, sc3.set(H.r, H.r, H.r)));
      }
      g.userData.hub.count = Math.max(1, c); g.userData.hub.instanceMatrix.needsUpdate = true; g.userData.hubN = c; sk.visible = v;
    }
    /* Deuxième pont du ferry : ses murs manquent dans le modèle (les étages du dessus semblaient flotter) ; volume arrondi, même forme que le générateur. */
    const pont2G = () => { const N = (G.lod | 0) >= 2 ? 32 : 18, K = 12, p = [], ix = [], x0 = -25, x1 = 20, z0 = 8.3, z1 = 11.85, zc = (z0 + z1) / 2, hz = (z1 - z0) / 2;
      for (let i = 0; i <= K; i++) { const u = i / K, e = Math.pow(Math.max(0.02, 1 - Math.pow(Math.max(0, (u - 0.7) / 0.3), 2.2)), 0.5) * Math.min(1, 0.85 + u * 4), w = 6.1 * e;
        for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), y = zc + hz * Math.sign(s) * Math.pow(Math.abs(s), 2 / (s >= 0 ? 3 : 6));
          p.push(w * Math.sign(c) * Math.pow(Math.abs(c), 2 / (s >= 0 ? 3 : 6)) * (1 - 0.05 * (y - z0) / (z1 - z0)), y, x0 + u * (x1 - x0)); if (i) { const b = (i - 1) * N + k, d = (i - 1) * N + (k + 1) % N; ix.push(b, b + N, d, d, b + N, d + N); } } }
      for (const i of [0, K]) { const c = p.length / 3; p.push(0, zc, x0 + i / K * (x1 - x0)); for (let k = 0; k < N; k++) { const a = i * N + k, b = i * N + (k + 1) % N; if (i) ix.push(c, b, a); else ix.push(c, a, b); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
    function navSkin(g) { // coque Sculta : détaillée de près sur PC, allégée sinon
      const Gb = LY.Glb; if (!Gb || !Gb.ready) return;
      for (const suf of (G.lod | 0) >= 2 ? ['', '_l1'] : ['_l1']) {
        const nm = 'navire_' + g.userData.k + suf; if (!Gb.models[nm]) continue;
        const m = Gb.place(nm, [{ x: 0, z: 0, col: g.userData.s.col }], { shiny: true }); m.rotation.y = -Math.PI / 2; g.add(m); g.userData[suf ? 'lo' : 'hi'] = m;
      }
      if (g.userData.k === 'ferry') { const m = new THREE.Mesh(pont2G(), new THREE.MeshPhongMaterial({ color: new THREE.Color(0.96, 0.92, 0.84), shininess: 40, specular: 0x332e26, side: THREE.DoubleSide })); m.castShadow = (G.lod | 0) >= 2; m.receiveShadow = true; g.add(m); }
      g.userData.skin = true; if (g.userData.hi && g.userData.lo) g.userData.lo.visible = false;
    }
    function navCell(i, j) { // boucle d'une cellule (mémorisée par monde) ou null si l'eau n'est pas assez profonde partout
      const key = (P.ly10 ? 'L' : 'T') + i + ',' + j; if (navMemo.has(key)) return navMemo.get(key);
      const h = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 0x5bd1e995, u = (h >>> 0), k = NAVK[u % 4], s = NAV[k];
      const r = 200 + (u >>> 4) % 140, cx = (i + 0.5) * NCELL + ((u >>> 9) % 160 - 80), cz = (j + 0.5) * NCELL + ((u >>> 17) % 160 - 80);
      let ok = true;
      for (let a = 0; a < 20 && ok; a++) for (const rr of [r - 50, r, r + 50]) {
        const x = cx + Math.cos(a * Math.PI / 10) * rr, z = cz + Math.sin(a * Math.PI / 10) * rr, w = surface(x, z);
        if (w === null || baseGround(x, z) > w - 7) { ok = false; break; }
      }
      const c = ok ? { k, cx, cz, r, w: ((u >>> 2) & 1 ? 1 : -1) * s.v / r, ph: ((u >>> 5) % 628) / 100 } : null;
      navMemo.set(key, c); return c;
    }
    const NAVS = [];
    function navPush(o, rad) { // repousse un point (nageur, bateau) hors des coques des navires
      for (const g of NAVS) {
        const s = g.userData.s, fx = Math.sin(g.rotation.y), fz = Math.cos(g.rotation.y), dx = o.x - g.position.x, dz = o.z - g.position.z;
        const lx = dx * fz - dz * fx, lz = dx * fx + dz * fz, hw = s.W / 2 * (lz > s.L * 0.2 ? Math.max(0.15, 1 - (lz - s.L * 0.2) / (s.L * 0.3)) : 1) + rad, hl = s.L / 2 + rad;
        if (Math.abs(lx) > hw || Math.abs(lz) > hl) continue;
        const px = hw - Math.abs(lx), pz = hl - Math.abs(lz);
        const nx = px < pz ? Math.sign(lx || 1) * px : 0, nz = px < pz ? 0 : Math.sign(lz || 1) * pz;
        o.x += nx * fz + nz * fx; o.z += -nx * fx + nz * fz; return true;
      }
      return false;
    }
    const ROUL = { cargo: 0.014, ferry: 0.018, chalutier: 0.05, voilier: 0.06 }, TANG = { cargo: 0.006, ferry: 0.009, chalutier: 0.032, voilier: 0.026 };
    let navT = 0;
    function navUpdate(dt, T) {
      NAVS.length = 0; for (const g of navPool) { g.visible = false; g.userData.ea.visible = false; }
      const cam = ctx.camera.position; if (P.ship || cam.y > 2500) return;
      const night = ctx.life ? (ctx.life.night || 0) : 0, used = {};
      const ci = Math.floor(cam.x / NCELL), cj = Math.floor(cam.z / NCELL);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const c = navCell(ci + di, cj + dj); if (!c) continue;
        const k = c.k, n = used[k] = (used[k] || 0) + 1; let g = navPool.filter((q) => q.userData.k === k)[n - 1] || navMake(k);
        if (!g.userData.skin) navSkin(g);
        const a = c.ph + c.w * T, x = c.cx + Math.cos(a) * c.r, z = c.cz + Math.sin(a) * c.r, sg = Math.sign(c.w), wy = surface(x, z);
        if (wy === null) continue;
        hublots(g); g.position.set(x, wy + Math.sin(T * 0.5 + c.ph) * 0.12, z); g.rotation.set(0, Math.atan2(-Math.sin(a) * sg, Math.cos(a) * sg), 0);
        g.rotation.z = Math.sin(T * 0.37 + c.ph) * ROUL[k];
        g.rotation.x = Math.sin(T * 0.52 + c.ph * 1.7) * TANG[k]; g.rotation.order = 'YXZ'; g.visible = true; NAVS.push(g);   // roulis et tangage doux
        const ea = g.userData.ea; ea.position.set(x, wy + 0.3, z); ea.rotation.y = g.rotation.y; ea.visible = true; g.userData.hub.visible = night > 0.25;
        const d = Math.hypot(x - cam.x, z - cam.z), ud = g.userData;
        if (ud.hi && ud.lo) { const near = d < 260; ud.hi.visible = near; ud.lo.visible = !near; }
        const kl = Math.max(1, d / 140); for (const l of ud.lamps) { l.visible = night > 0.3; l.scale.setScalar(kl); }
      }
      // coques solides : le nageur et les bateaux contournent les navires
      if (NAVS.length) {
        if (P.swim) navPush(P.pos, 0.5);
        for (const b of boats) if (b.m.root.visible && navPush(b.pos, b.spec.wid / 2)) b.vel.multiplyScalar(0.3);
      }
    }

    function update(dt, T) {
      tNow = T; merBleue(LY.region); fondUpdate(dt, T); navUpdate(dt, T); swellT.value = T; fondsMaj(); baignUpdate(dt, T); plage.update(dt, T);
      if (ly10.active) { const c = ctx.camera.position, oc = lySea.userData.oc; oc.position.x = Math.round(c.x / 400) * 400; oc.position.z = Math.round(c.z / 400) * 400; }
      if (pend.length && LY.Glb && LY.Glb.ready) pend.splice(0).forEach(skin);
      const drv = getDrive(), cam = LY.debug && LY.debug.camera, ph = !(LY.gfx && LY.gfx.lod >= 2);
      for (const b of boats) {
        b.m.root.visible = b.world === 'ly10' ? ly10.active : !ly10.active;
        if (b !== drv && b.m.root.visible) { b.step(dt, null); }
        // lot 7c : téléphone bas/moyen, au-delà de 70 m la coque Sculta laisse place aux pièces codées (budget ≤ 300 000 triangles)
        if (b.m.glb && cam) { const f = b !== drv && ph && cam.position.distanceToSquared(b.m.root.position) > 4900;
          if (f !== !!b.m.far) { b.m.far = f; b.m.glb.visible = !f; b.m.root.traverse((o) => { if (o.userData.sk) o.visible = f; }); } }
      }
      stepParts(dt);
      const lod = G.lod | 0;
      if (ly10.active) {
        lakeM.uniforms.uT.value = T; lakeM.uniforms.uK.value = [0.3, 0.6, 0.85, 1][lod];
        steam.forEach((q, i) => { q.visible = i < (lod + 1) * 6; if (q.visible) { const k = ((T * 0.15 + q.userData.ph * 0.37) % 1); q.position.y = 0.6 + k * 4; q.material.opacity = 0.12; q.scale.setScalar(0.6 + k); q.lookAt(ctx.camera.position.x, q.position.y, ctx.camera.position.z); } });
        for (const b of barques) { b.a += b.w * dt; const x = LAKE.x + Math.cos(b.a) * b.r, z = LAKE.z + Math.sin(b.a) * b.r; b.g.position.set(x, 0.55 + Math.sin(T * 1.4 + b.r) * 0.08, z); b.g.rotation.y = Math.atan2(-Math.sin(b.a) * b.w, Math.cos(b.a) * b.w); }
        crabs.forEach((c, i) => {
          c.g.visible = i < 3 + lod * 2; if (!c.g.visible) return;
          c.a += c.w * dt; const x = LAKE.x + Math.cos(c.a) * c.r, z = LAKE.z + Math.sin(c.a) * c.r;
          c.g.position.set(x, 0.02 + Math.abs(Math.sin(T * 10 + i)) * 0.03, z);
          c.g.rotation.y = Math.atan2(-Math.sin(c.a) * c.w, Math.cos(c.a) * c.w); // face au sens de marche
        });
      }
      souffle.classList.toggle('on', P.swim && (P.diving || P.breath < 0.99));
      sb.style.width = Math.round(P.breath * 100) + '%';
      souffle.classList.toggle('low', P.breath < 0.3);
    }
    function zMax() { return P.swim || P.yacht || (!P.ly10 && W.banc && Math.hypot(P.pos.x - W.banc.x, P.pos.z - W.banc.z) < W.banc.R + 4) ? 238 : 140; }

    return { boats, yacht, SPECS, build, LAKE, BEACH, surface, ground, water, collide, pose, prompt, exitSpot, driveLabel, update, zMax, atBerth, beachH, splash, fondEau, plage, parts, baign, RAFT, navs: NAVS, get lake() { return lake; } };
  };
})();
