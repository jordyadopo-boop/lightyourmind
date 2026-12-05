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
    const mLit = new THREE.MeshLambertMaterial({ vertexColors: true });
    const mGlow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const hull = new LY.Builder(), glow = new LY.Builder();
    const C = (c, k) => new THREE.Color(c).multiplyScalar(k || 1);
    let seed = 20261;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const col = (x0, y1, z0, x1, z1, yb) => W.addCollider({ x0, x1, y0: yb || 0, y1, z0, z1, on: true });

    /* ---------- Sol, rues, couloirs ---------- */
    const lines = []; for (let k = -3; k <= 3; k++) lines.push(k * PITCH);
    hull.box(OX - 260, -0.2, OZ - 260, OX + 260, 0, OZ + 260, C(0x2a1810));
    for (const k of lines) {
      hull.box(OX + k - ROAD / 2, 0, OZ - HALF - 20, OX + k + ROAD / 2, 0.03, OZ + HALF + 20, C(0x1a0f0b));
      hull.box(OX - HALF - 20, 0, OZ + k - ROAD / 2, OX + HALF + 20, 0.04, OZ + k + ROAD / 2, C(0x1a0f0b));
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
    const wallCols = [0x6a3a20, 0x4a2a1c, 0x2a1a16, 0x7a4a2c, 0x3a2420];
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
          if (face === 0) glow.box(cx + a, y, z1 + 0.02, cx + b, y + 2.4, z1 + 0.12, cc);
          else if (face === 1) glow.box(cx + a, y, z0 - 0.12, cx + b, y + 2.4, z0 - 0.02, cc);
          else if (face === 2) glow.box(x1 + 0.02, y, cz + a, x1 + 0.12, y + 2.4, cz + b, cc);
          else glow.box(x0 - 0.12, y, cz + a, x0 - 0.02, y + 2.4, cz + b, cc);
        }
      }
    }
    for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) {
      const cx = OX + (i + 0.5) * PITCH, cz = OZ + (j + 0.5) * PITCH;
      if (Math.abs(i + 0.5) < 1 && Math.abs(j + 0.5) < 1) continue; // place centrale
      const hw = 16 + rnd() * 3, hd = 16 + rnd() * 3, h = 45 + rnd() * rnd() * 120 + (Math.abs(i + 0.5) > 2 ? 0 : 15);
      const c = C(wallCols[(rnd() * wallCols.length) | 0]);
      blocks.push({ cx, cz, hw, hd, h });
      hull.box(cx - 19, 0, cz - 19, cx + 19, 0.5, cz + 19, C(0x3a2418)); // socle de bloc
      const h1 = h * 0.62, h2 = h;
      hull.box(cx - hw, 0.5, cz - hd, cx + hw, h1, cz + hd, c); col(cx - hw, h1, cz - hd, cx + hw, cz + hd);
      const w2 = hw * 0.66, d2 = hd * 0.66;
      hull.box(cx - w2, h1, cz - d2, cx + w2, h2, cz + d2, C(0x241512)); col(cx - w2, h2, cz - d2, cx + w2, cz + d2, h1);
      for (let f = 0; f < 4; f++) windows(cx - hw, cz - hd, cx + hw, cz + hd, h1, f);
      for (let f = 0; f < 4; f++) windows(cx - w2, cz - d2, cx + w2, cz + d2, h2, f, h1);
      glow.box(cx - w2, h2, cz - d2, cx + w2, h2 + 0.6, cz + d2, C(rnd() < 0.5 ? 0xffb347 : 0xff4fd8, 1.5)); // couronne
      // acrotère sur la terrasse intermédiaire + édicule technique au sommet (sans tirage)
      const t = 0.4, pc = C(0x3a2418);
      hull.box(cx - hw, h1, cz - hd, cx + hw, h1 + 1, cz - hd + t, pc); hull.box(cx - hw, h1, cz + hd - t, cx + hw, h1 + 1, cz + hd, pc);
      hull.box(cx - hw, h1, cz - hd + t, cx - hw + t, h1 + 1, cz + hd - t, pc); hull.box(cx + hw - t, h1, cz - hd + t, cx + hw, h1 + 1, cz + hd - t, pc);
      const pw = w2 * 0.4, pd = d2 * 0.4;
      hull.box(cx - pw, h2 + 0.6, cz - pd, cx + pw, h2 + 3.6, cz + pd, C(0x2e1c16));
      if (((LY.gfx && LY.gfx.lod) || 0) >= 1) hull.box(cx - pw - 0.15, h2 + 3.6, cz - pd - 0.15, cx + pw + 0.15, h2 + 3.75, cz + pd + 0.15, pc, { bottom: true });
      if (LY.Bat) LY.Bat.stats.ly10++;
      glow.box(cx - 0.25, h2 + 3.75, cz - 0.25, cx + 0.25, h2 + 9, cz + 0.25, C(0xff3a1e, 1.6)); // balise
      towerRects.push([cx - hw, cz - hd, cx + hw, cz + hd]);
    }
    const gMesh = hull.mesh(mLit), glMesh = glow.mesh(mGlow);
    g.add(gMesh, glMesh);

    /* ---------- Place centrale : piste, hologrammes, navette de retour ---------- */
    const padTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
      x.fillStyle = '#241410'; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill();
      x.strokeStyle = '#ffb347'; x.lineWidth = 9; x.beginPath(); x.arc(128, 128, 110, 0, 7); x.stroke();
      x.strokeStyle = '#ff4fd8'; x.lineWidth = 4; x.beginPath(); x.arc(128, 128, 90, 0, 7); x.stroke();
      x.fillStyle = '#ffc86b'; x.font = '700 76px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('LY10', 128, 132);
      return new THREE.CanvasTexture(c);
    })();
    const pad = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshBasicMaterial({ map: padTex })); pad.rotation.x = -Math.PI / 2; pad.position.set(OX, 0.12, OZ); g.add(pad);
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

    /* ---------- Ciel : deux soleils et une planète annelée ---------- */
    const sky = new THREE.Group(); sky.visible = false; scene.add(sky);
    {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(430, 24, 14), new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 vD; float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
          void main(){ vec3 d = normalize(vD);
            vec3 c = mix(vec3(0.34,0.12,0.06), vec3(0.06,0.02,0.04), smoothstep(-0.05,0.75,d.y));
            c = mix(vec3(0.3,0.1,0.05), c, smoothstep(-0.3,0.02,d.y));
            vec3 s1 = normalize(vec3(0.5,0.16,-0.84)); float a = max(dot(d,s1),0.);
            c += vec3(1.,0.5,0.18)*(pow(a,900.)*3. + pow(a,40.)*0.5 + pow(a,6.)*0.18);
            vec3 s2 = normalize(vec3(-0.62,0.3,-0.72)); float b = max(dot(d,s2),0.);
            c += vec3(1.,0.9,0.7)*(pow(b,4000.)*3. + pow(b,120.)*0.35);
            vec3 pc = normalize(vec3(-0.12,0.5,-0.86)); vec3 rt = normalize(cross(pc, vec3(0.,1.,0.))); vec3 up = cross(rt, pc);
            vec2 q = vec2(dot(d,rt), dot(d,up)) * 3.2; float inFront = step(0., dot(d,pc));
            float disc = step(length(q), 0.5) * inFront;
            vec2 r2 = mat2(0.94,-0.34,0.34,0.94) * q; float rr = length(vec2(r2.x, r2.y*3.4));
            float ringM = step(0.66, rr) * step(rr, 1.05) * inFront * (0.55 + 0.45*sin(rr*70.));
            float lit = clamp(0.35 + dot(normalize(vec3(q, sqrt(max(0.25-dot(q,q),0.)))), normalize(vec3(0.6,0.3,0.7))), 0., 1.);
            c = mix(c, vec3(0.95,0.5,0.35)*lit + 0.05, disc);
            c = mix(c, vec3(0.9,0.6,0.35)*0.7, ringM*(1.-disc*step(r2.y,0.)));
            c += vec3(1.,0.8,0.6) * step(0.9972, h(floor(d*260.))) * smoothstep(0.1,0.6,d.y) * 0.8;
            gl_FragColor = vec4(c,1.); }`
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
      x.fillStyle = '#1a0f0a'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#6a4a32';
      for (const k of lines) { x.fillRect(X(OX + k - ROAD / 2), 0, ROAD * S, c.height); x.fillRect(0, Zc(OZ + k - ROAD / 2), c.width, ROAD * S); }
      x.fillStyle = '#4a2c1c'; for (const r of towerRects) x.fillRect(X(r[0]), Zc(r[1]), (r[2] - r[0]) * S, (r[3] - r[1]) * S);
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
    L.update = function (dt, T) {
      if (!L.active && !L.prev) return;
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
      const fd = Math.max(0.0016, G.fog * 0.42);
      scene.fog.density = fd; scene.fog.color.setHex(0x4a1c0e); scene.background.setHex(0x4a1c0e);
      sun.color.setHex(0xffa860);
      hemi.color.setHex(0xffc890); hemi.groundColor.setHex(0x4a2418); hemi.intensity = 0.8; amb.color.setHex(0x7a4030); amb.intensity = 0.5;
    };
    L.towerRects = towerRects; L.PORT = PORT; L.OX = OX; L.OZ = OZ; L.HALF = HALF;
    LY.ly10 = L;
    return L;
  };
})();
