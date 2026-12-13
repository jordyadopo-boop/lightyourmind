/* LY10 — Météo cinématographique (étape 16 quinquies bis).
   Machine à états à transitions douces : dégagé → orage qui arrive (gros nuages sombres sur mer calme) → brouillard épais
   → forte pluie → mer agitée (houle, écume, embruns) → éclairs lointains → orage de nuit → ouragan.
   Pilote LY.life via `life.mt` (palette d'orage, brume, vent, éclair) et la pluie. Palette chaude, jamais de bleu.
   LCG propre : n'entame pas LY.rand (le debug `step` reste déterministe). Détail réglé par LY.gfx.lod. */
(function () {
  const LY = window.LY;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // cibles : nuages sombres, brume, pluie, houle, vent, orage (assombrissement), cadence d'éclairs (/s)
  const STATES = {
    clear:      { cloud: 0.0, fog: 0.0, rain: 0.0, sea: 0.0,  wind: 0.08, storm: 0.0,  bolt: 0 },
    storm:      { cloud: 1.0, fog: 0.0, rain: 0.0, sea: 0.12, wind: 0.35, storm: 0.55, bolt: 0.03 },
    fog:        { cloud: 0.5, fog: 1.0, rain: 0.0, sea: 0.08, wind: 0.08, storm: 0.3,  bolt: 0 },
    rain:       { cloud: 0.9, fog: 0.3, rain: 0.8, sea: 0.4,  wind: 0.4,  storm: 0.6,  bolt: 0.02 },
    rough:      { cloud: 1.0, fog: 0.3, rain: 0.9, sea: 0.85, wind: 0.65, storm: 0.8,  bolt: 0.1 },
    nightstorm: { cloud: 1.0, fog: 0.35, rain: 1.0, sea: 0.9, wind: 0.7,  storm: 0.85, bolt: 0.16 },
    hurricane:  { cloud: 1.0, fog: 0.75, rain: 1.0, sea: 1.0, wind: 1.0,  storm: 1.0,  bolt: 0.2 }
  };
  // états propres à LY10 / l'Arche (rendu dans M.planet) : pluie de rouille, tempête magnétique
  STATES.rust = { cloud: 0.8, fog: 0.35, rain: 0.0, sea: 0.1, wind: 0.5, storm: 0.45, bolt: 0 };
  STATES.magnetic = { cloud: 0.5, fog: 0.15, rain: 0.0, sea: 0.1, wind: 0.3, storm: 0.3, bolt: 0 };
  const KEYS = ['cloud', 'fog', 'rain', 'sea', 'wind', 'storm'];
  const CYCLE = ['clear', 'storm', 'fog', 'rain', 'rough', 'clear', 'storm', 'hurricane', 'rain', 'clear'];

  LY.makeMeteo = function (ctx) {
    const { scene, camera, W, life, P } = ctx;
    const lod = () => (LY.gfx && LY.gfx.lod) || 0;
    let seed = 20241;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const M = {
      state: 'clear', cur: { cloud: 0, fog: 0, rain: 0, sea: 0, wind: 0.08, storm: 0 }, flash: 0, bolts: 0,
      auto: !navigator.webdriver, speed: 1 / 40, rust: 0, mag: 0, thunders: 0, cycleI: 0, hold: 90 + rnd() * 60, active: false
    };
    life.mt = life.mt || { storm: 0, fog: 0, wind: 0, sea: 0, flash: 0 };

    /* ---------- Gros nuages sombres (sprites volumétriques, anneau autour de la caméra) ---------- */
    function puffTex() {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      for (let i = 0; i < 9; i++) {
        const x = 64 + (rnd() - 0.5) * 56, y = 64 + (rnd() - 0.5) * 34, r = 26 + rnd() * 24;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      }
      const t = new THREE.CanvasTexture(c); return t;
    }
    const cloudG = new THREE.Group(); cloudG.visible = false; scene.add(cloudG);
    const cloudTex = [puffTex(), puffTex(), puffTex()];
    const clouds = [];
    const NC = [10, 18, 30, 44];
    function buildClouds() {
      for (const c of clouds) { cloudG.remove(c.s); c.s.material.dispose(); }
      clouds.length = 0;
      const n = NC[lod()];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd() * 0.5, d = 260 + rnd() * 380;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex[i % 3], transparent: true, depthWrite: false, fog: false, opacity: 0 }));
        const w = 170 + rnd() * 190; s.scale.set(w, w * (0.4 + rnd() * 0.2), 1);
        s.position.set(Math.cos(a) * d, 70 + rnd() * 80, Math.sin(a) * d); cloudG.add(s);
        clouds.push({ s, a, d, y: s.position.y, k: 0.5 + rnd() * 0.5 });
      }
    }
    buildClouds();
    const cTint = new THREE.Color(), cDark = new THREE.Color(0.34, 0.27, 0.23), cNight = new THREE.Color(0.16, 0.1, 0.13), cFl = new THREE.Color(1, 0.88, 0.7), cBright = new THREE.Color(1, 0.9, 0.76), cRim = new THREE.Color(1, 0.72, 0.38), cT2 = new THREE.Color();
    let boltA = 0; const thunderQ = []; M.thunderPending = () => thunderQ.length;

    /* ---------- Éclairs : zigzag chaud, lointain ---------- */
    const boltMat = new THREE.LineBasicMaterial({ color: 0xffe2b8, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending });
    const boltGeo = new THREE.BufferGeometry(); boltGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 2 * 16), 3));
    const bolt = new THREE.LineSegments(boltGeo, boltMat); bolt.frustumCulled = false; bolt.visible = false; scene.add(bolt);
    let boltT = 0, nextBolt = 6;
    function strike() {
      const a = rnd() * Math.PI * 2, d = 140 + rnd() * 320, cx = camera.position.x + Math.cos(a) * d, cz = camera.position.z + Math.sin(a) * d;
      const p = boltGeo.attributes.position.array; let x = cx, y = 150 + rnd() * 40, z = cz;
      for (let i = 0; i < 16; i++) {
        const nx = x + (rnd() - 0.5) * 22, ny = y - 11 - rnd() * 3, nz = z + (rnd() - 0.5) * 22;
        p.set([x, y, z, nx, ny, nz], i * 6); x = nx; y = ny; z = nz;
      }
      boltGeo.attributes.position.needsUpdate = true; boltT = 0.32; M.bolts++;
      boltA = Math.atan2(cz - camera.position.z, cx - camera.position.x); thunderQ.push({ t: 0.5 + d / 150, v: clamp(1.2 - d / 480, 0.3, 1) });
    }

    /* ---------- Embruns sur le quai (houle) ---------- */
    const NS = [0, 24, 48, 90];
    let spray = null, sprayN = 0; const sv = [];
    function buildSpray() {
      if (spray) { scene.remove(spray); spray.geometry.dispose(); spray = null; }
      sprayN = NS[lod()]; sv.length = 0; if (!sprayN) return;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(sprayN * 3), 3));
      spray = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xf2e2cc, size: 0.9, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true }));
      spray.frustumCulled = false; scene.add(spray);
      for (let i = 0; i < sprayN; i++) sv.push({ x: 0, y: -50, z: 0, vy: 0, vx: 0, t: 0 });
    }
    buildSpray();
    let lastLod = lod();

    /* ---------- Câbles entre lampadaires (oscillent avec le vent) ---------- */
    let cables = null; const cb = [];
    function buildCables() {
      if (cables) { scene.remove(cables); cables.geometry.dispose(); cables = null; } cb.length = 0;
      const n = [0, 10, 24, 40][lod()]; const H = W.lampHeads; if (!n || !H) return;
      const pts = []; for (let i = 0; i < H.length; i += 3) pts.push([H[i], H[i + 1] + 0.1, H[i + 2]]);
      for (let i = 0; i < pts.length && cb.length < n; i++) for (let j = i + 1; j < pts.length && cb.length < n; j++) {
        const a = pts[i], b = pts[j], d = Math.hypot(a[0] - b[0], a[2] - b[2]);
        if (d > 10 && d < 26 && (Math.abs(a[2] - b[2]) < 0.2 || Math.abs(a[0] - b[0]) < 0.2) && (i * 7 + j) % 3 === 0) cb.push([a, b, d]);
      }
      const SEG = 8, pos = new Float32Array(cb.length * SEG * 6);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      cables = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x14100c })); cables.frustumCulled = false; scene.add(cables);
    }
    buildCables();
    function stepCables(t) {
      if (!cables) return; const p = cables.geometry.attributes.position.array, SEG = 8, w = M.cur.wind;
      for (let k = 0; k < cb.length; k++) {
        const [a, b, d] = cb[k], ph = a[0] * 0.3 + a[2] * 0.2;
        const sag = 0.35 + d * 0.025, sway = w * (0.5 + 0.5 * Math.sin(t * (1.6 + w * 3) + ph)) * (0.3 + w);
        for (let s = 0; s < SEG; s++) {
          for (let e = 0; e < 2; e++) {
            const u = (s + e) / SEG, par = 4 * u * (1 - u), o = (k * SEG + s) * 6 + e * 3;
            p[o] = a[0] + (b[0] - a[0]) * u + par * sway * 0.9;
            p[o + 1] = a[1] + (b[1] - a[1]) * u - par * (sag + sway * 0.5);
            p[o + 2] = a[2] + (b[2] - a[2]) * u + par * sway * 0.6;
          }
        }
      }
      cables.geometry.attributes.position.needsUpdate = true;
    }


    /* ---------- Débris légers (ouragan) : feuilles et papiers emportés par le vent, 1 seul Points ---------- */
    const ND = [0, 30, 70, 140];
    let deb = null, debN = 0; const dv = [];
    function buildDebris() {
      if (deb) { scene.remove(deb); deb.geometry.dispose(); deb.material.dispose(); deb = null; }
      debN = ND[lod()]; dv.length = 0; if (!debN) return;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(debN * 3), 3));
      deb = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9a6a3a, size: 0.32, transparent: true, opacity: 0, depthWrite: false }));
      deb.frustumCulled = false; deb.visible = false; scene.add(deb);
      for (let i = 0; i < debN; i++) dv.push({ x: 0, y: -50, z: 0, ph: rnd() * 6, k: 0.6 + rnd() * 0.8, t: 0 });
    }
    buildDebris();
    function stepDebris(t, dt) {
      const w = M.cur.wind, on = w > 0.6 && !M.inside;
      if (!deb) return; deb.visible = on; if (!on) return;
      deb.material.opacity = clamp((w - 0.6) * 2.2, 0, 0.85);
      const pa = deb.geometry.attributes.position.array, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, sp = (5 + w * 16) * dt;
      for (let i = 0; i < debN; i++) {
        const q = dv[i];
        if ((q.t -= dt) <= 0 || q.x - cx > 40) { q.t = 3 + rnd() * 4; q.x = cx - 40 + rnd() * 10; q.z = cz + (rnd() - 0.5) * 60; q.y = Math.max(0.3, cy - 3 + rnd() * 9); }
        q.x += sp * q.k; q.z += Math.sin(t * 2 + q.ph) * 3 * dt; q.y += Math.sin(t * 3.1 + q.ph) * 2.2 * dt; if (q.y < 0.2) q.y = 0.2;
        pa[i * 3] = q.x; pa[i * 3 + 1] = q.y; pa[i * 3 + 2] = q.z;
      }
      deb.geometry.attributes.position.needsUpdate = true;
    }

    /* ---------- Éclaboussures de pluie au sol (pool de Points qui clignotent près du joueur) ---------- */
    const NSP = [0, 50, 110, 200];
    let spl = null, splN = 0;
    function buildSplash() {
      if (spl) { scene.remove(spl); spl.geometry.dispose(); spl.material.dispose(); spl = null; }
      splN = NSP[lod()]; if (!splN) return;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(splN * 3), 3));
      spl = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xf0dcc4, size: 0.22, transparent: true, opacity: 0, depthWrite: false }));
      spl.frustumCulled = false; spl.visible = false; scene.add(spl);
    }
    buildSplash();
    let splT = 0;
    function stepSplash(dt) {
      const r = life.rain; if (!spl) return; spl.visible = r > 0.25 && !M.inside; if (!spl.visible) return;
      spl.material.opacity = clamp(r * 0.7, 0, 0.7);
      splT -= dt; if (splT > 0) return; splT = 0.06; // ~16 renouvellements / s : picots qui « rebondissent »
      const pa = spl.geometry.attributes.position.array, n = Math.floor(splN * clamp(r, 0, 1)), px = P ? P.pos.x : camera.position.x, pz = P ? P.pos.z : camera.position.z, gy = P ? P.pos.y + 0.04 : 0.04;
      for (let i = 0; i < splN; i++) {
        if (i >= n) { pa[i * 3 + 1] = -50; continue; }
        const a = rnd() * 6.283, d = 1.5 + rnd() * 16; pa[i * 3] = px + Math.cos(a) * d; pa[i * 3 + 1] = gy + rnd() * 0.12; pa[i * 3 + 2] = pz + Math.sin(a) * d;
      }
      spl.geometry.attributes.position.needsUpdate = true;
    }

    /* ---------- Digue de rochers (une seule InstancedMesh) : les vagues s'y brisent en gerbes d'écume ---------- */
    const NRK = [0, 14, 26, 40];
    let rocks = null; const rockPts = [];
    function buildRocks() {
      if (rocks) { scene.remove(rocks); rocks.geometry.dispose(); rocks.material.dispose(); rocks = null; } rockPts.length = 0;
      const n = NRK[lod()]; if (!n || W.waterY === undefined) return;
      rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x4a3226 }), n); rocks.name = 'lyRocks';
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1, x = side * (118 + (i >> 1) * 2.2 + rnd() * 2), z = 66 + rnd() * 5, r = 1.1 + rnd() * 1.4;
        e.set(rnd() * 3, rnd() * 3, rnd() * 3); q.setFromEuler(e); sc.set(r * (1 + rnd() * 0.4), r * 0.8, r);
        m4.compose(new THREE.Vector3(x, W.waterY + r * 0.35, z), q, sc); rocks.setMatrixAt(i, m4); rockPts.push([x, z - r]);
      }
      rocks.instanceMatrix.needsUpdate = true; rocks.frustumCulled = false; scene.add(rocks);
    }
    buildRocks();


    /* ---------- LY10 / Arche : pluie de rouille et tempêtes magnétiques (palette ambre-magenta, jamais de bleu) ---------- */
    const NRU = [0, 120, 260, 480];
    let rust = null, rustN = 0;
    function buildRust() {
      if (rust) { scene.remove(rust); rust.geometry.dispose(); rust.material.dispose(); rust = null; }
      rustN = NRU[lod()]; if (!rustN) return;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(rustN * 3), 3));
      rust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xc2561f, size: 0.16, transparent: true, opacity: 0, depthWrite: false }));
      rust.frustumCulled = false; rust.visible = false; scene.add(rust);
      const a = g.attributes.position.array; for (let i = 0; i < rustN; i++) { a[i * 3] = (rnd() - 0.5) * 50; a[i * 3 + 1] = rnd() * 20; a[i * 3 + 2] = (rnd() - 0.5) * 50; }
    }
    buildRust();
    const arcMat = new THREE.LineBasicMaterial({ color: 0xff7ac8, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending });
    const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 2 * 24), 3));
    const arcs = new THREE.LineSegments(arcGeo, arcMat); arcs.frustumCulled = false; arcs.visible = false; scene.add(arcs);
    let arcT = 0, nextArc = 1, pT = 80 + rnd() * 60; M.pTarget = 'none';
    function arc() { // arc électrique horizontal haut dans le ciel, entre deux points éloignés
      const a = rnd() * 6.283, d = 160 + rnd() * 200, p = arcGeo.attributes.position.array;
      let x = camera.position.x + Math.cos(a) * d, y = 70 + rnd() * 70, z = camera.position.z + Math.sin(a) * d;
      const dx = -Math.sin(a) * 9, dz = Math.cos(a) * 9;
      for (let i = 0; i < 24; i++) { const nx = x + dx + (rnd() - 0.5) * 5, ny = y + (rnd() - 0.5) * 10, nz = z + dz + (rnd() - 0.5) * 5; p.set([x, y, z, nx, ny, nz], i * 6); x = nx; y = ny; z = nz; }
      arcGeo.attributes.position.needsUpdate = true; arcT = 0.4;
    }
    M.setPlanet = function (name, instant) { // 'rust' | 'magnetic' | 'none'
      M.pTarget = name; if (instant) { M.rust = name === 'rust' ? 1 : 0; M.mag = name === 'magnetic' ? 1 : 0; }
    };
    const fogT = new THREE.Color(0x4a1c2a), tmpC = new THREE.Color(0x6a3a2a);
    // appelé par main.js APRÈS ly10.update / arche.update : ces modules réécrivent brume et lumières à chaque image
    M.planet = function (t, dt) {
      const onP = !!(P && P.ly10), inArche = !!(P && P.ship);
      if (M.auto && (onP || inArche) && (pT -= dt) <= 0) { // alternance lente : calme → rouille → calme → tempête magnétique
        pT = 70 + rnd() * 70; M.pTarget = M.pTarget === 'none' ? (rnd() < 0.5 ? 'rust' : 'magnetic') : 'none';
      }
      const kk = 1 - Math.exp(-dt / 12);
      M.rust += ((M.pTarget === 'rust' ? 1 : 0) - M.rust) * kk; M.mag += ((M.pTarget === 'magnetic' ? 1 : 0) - M.mag) * kk;
      if (M.rust < 0.003) M.rust = 0; if (M.mag < 0.003) M.mag = 0;
      const mg = M.mag, ru = M.rust;
      if (rust) {
        rust.visible = onP && ru > 0.02; rust.material.opacity = clamp(ru * 0.8, 0, 0.8);
        if (rust.visible) {
          const pa = rust.geometry.attributes.position.array, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, n = Math.floor(rustN * ru);
          rust.geometry.setDrawRange(0, n);
          for (let i = 0; i < n; i++) {
            let y = pa[i * 3 + 1] - (7 + (i % 5)) * dt, x = pa[i * 3] + (3.5 + ru * 4) * dt, z = pa[i * 3 + 2] + Math.sin(t + i) * dt;
            if (y < cy - 6 || x - cx > 26) { y = cy + 4 + rnd() * 14; x = cx - 26 + rnd() * 10; z = cz + (rnd() - 0.5) * 50; }
            pa[i * 3] = x; pa[i * 3 + 1] = y; pa[i * 3 + 2] = z;
          }
          rust.geometry.attributes.position.needsUpdate = true;
        }
      }
      // arcs magnétiques dans le ciel (LY10) ; sur l'Arche seul le scintillement des lumières est perceptible
      arcs.visible = onP && mg > 0.05 && arcT > 0;
      if (onP && mg > 0.3 && (nextArc -= dt) <= 0) { nextArc = (0.3 + rnd() * 1.4) / mg; arc(); }
      if (arcT > 0) { arcT -= dt; arcMat.opacity = clamp(arcT / 0.4, 0, 1) * (0.5 + 0.5 * Math.sin(t * 90)) * mg; arcs.visible = onP; }
      if (onP || inArche) {
        const { hemi, amb, sun } = ctx;
        if (onP) {
          const fl = 1 - mg * 0.4 * (0.5 + 0.5 * Math.sin(t * 7.3) * Math.sin(t * 2.9 + 1)); // lumière qui pulse avec les arcs
          if (ru > 0) { scene.fog.color.lerp(tmpC.setHex(0x6a2c14), ru * 0.5); scene.background.copy(scene.fog.color); scene.fog.density *= 1 + ru * 1.4; hemi.intensity *= 1 - ru * 0.25; sun.intensity *= 1 - ru * 0.35; }
          if (mg > 0) { scene.fog.color.lerp(fogT, mg * 0.45); scene.background.copy(scene.fog.color); hemi.intensity *= fl; amb.intensity *= fl; hemi.color.lerp(tmpC.setHex(0xff9ac8), mg * 0.25 * (1 - fl + 0.2)); }
        } else if (mg > 0.02) { // Arche : lumières intérieures qui vacillent pendant la tempête
          const j = Math.sin(t * 17.1) * Math.sin(t * 5.3 + 2) > 0.55 ? 0.55 : 1; hemi.intensity *= 1 - mg * (1 - j); amb.intensity *= 1 - mg * (1 - j);
        }
      }
    };

    /* ---------- API ---------- */
    M.set = function (name, instant) {
      if (!STATES[name]) return; M.state = name; if (STATES[name].bolt > 0.05) nextBolt = Math.min(nextBolt, 1 + rnd() * 2); M.hold = 90 + rnd() * 90;
      if (instant) { for (const k of KEYS) M.cur[k] = STATES[name][k]; apply(0, true); }
    };
    M.next = function () { M.cycleI = (M.cycleI + 1) % CYCLE.length; let s = CYCLE[M.cycleI]; if ((s === 'rough') && life.night > 0.5) s = 'nightstorm'; M.set(s); };
    M.visibility = () => 1 / Math.max(0.0001, life.mt.fog * 0 + (scene.fog ? scene.fog.density : 0.005));

    function apply(dt, force) {
      const tg = STATES[M.state], c = M.cur, k = force ? 1 : 1 - Math.exp(-dt * M.speed * 1.6);
      for (const key of KEYS) c[key] += (tg[key] - c[key]) * k;
      const mt = life.mt; mt.storm = c.storm; mt.fog = c.fog; mt.wind = c.wind; mt.sea = c.sea;
      M.active = c.storm > 0.01 || c.rain > 0.01 || c.fog > 0.01 || M.state !== 'clear';
      life.mtDrive = M.active; if (M.active) life.driveRain(c.rain);
      if (W.wetU) W.wetU.uWind.value = c.wind;
      if (W.water) W.water.material.uniforms.uSwell.value = c.sea;
    }

    M.update = function (t, dt) {
      if (lod() !== lastLod) { lastLod = lod(); buildClouds(); buildSpray(); buildCables(); buildDebris(); buildSplash(); buildRocks(); buildRust(); }
      if (M.auto && (M.hold -= dt) <= 0) M.next();
      apply(dt, false);
      const c = M.cur, mt = life.mt;
      if (W.wetU) W.wetU.uWT.value = t;
      // nuages : suivent la caméra, dérivent, s'assombrissent (ambre sombre, violet la nuit)
      const base = (1 - c.cloud) * (1 - life.night * 0.6) * 0.38; // cumulus de beau temps, éclairés à contre-jour
      cloudG.visible = c.cloud > 0.02 || base > 0.02; cloudG.position.set(camera.position.x, 0, camera.position.z);
      if (cloudG.visible) {
        const sd = LY.SUN_DIR, gold = clamp(life.gold || 0, 0, 1), dayK = 1 - life.night;
        cTint.copy(cBright).lerp(cDark, clamp(c.cloud * 1.15, 0, 1)).lerp(cNight, life.night);
        for (const q of clouds) {
          const a = q.a + t * 0.004 * (0.3 + c.wind), d = q.d * (1 - c.cloud * 0.18);
          const cx = Math.cos(a), cz = Math.sin(a);
          q.s.position.set(cx * d, q.y - c.cloud * 20, cz * d);
          // liseré chaud côté soleil (contre-jour), plus fort quand le soleil est bas
          const rim = Math.max(0, cx * sd.x + cz * sd.z) ** 3 * dayK * (0.35 + 0.65 * gold) * (1 - c.cloud * 0.55);
          cT2.copy(cTint).lerp(cRim, clamp(rim * 0.8, 0, 0.8));
          // éclair : les nuages proches de l'impact s'embrasent
          if (mt.flash > 0.01) { const prox = 0.35 + 0.65 * Math.max(0, Math.cos(a - boltA)); cT2.lerp(cFl, clamp(mt.flash * prox, 0, 1)); }
          q.s.material.color.copy(cT2);
          q.s.material.opacity = clamp((c.cloud * 0.85 * (1 - c.fog * 0.5) + base) * q.k, 0, 0.9);
        }
      }
      // tonnerre décalé : le son arrive après la lumière (≈ distance / 150)
      for (let i = thunderQ.length - 1; i >= 0; i--) { const th = thunderQ[i]; if ((th.t -= dt) <= 0) { thunderQ.splice(i, 1); M.thunders++; if (LY.sfx) LY.sfx('thunder', th.v); } }
      // éclairs : surtout quand l'orage est installé ; double impulsion de lumière
      const rate = STATES[M.state].bolt * clamp((c.cloud - 0.6) * 2.5, 0, 1);
      if (rate > 0 && (nextBolt -= dt) <= 0) { nextBolt = (0.4 + rnd() * 1.6) / rate; strike(); }
      if (boltT > 0) {
        boltT -= dt; const e = boltT / 0.32;
        mt.flash = clamp((e > 0.55 ? 1 : e > 0.4 ? 0.2 : e > 0.2 ? 0.8 : e * 2) * 0.9, 0, 1);
        bolt.visible = e > 0.15; boltMat.opacity = e > 0.55 ? 1 : e > 0.4 ? 0.15 : 0.7;
      } else { mt.flash = 0; bolt.visible = false; }
      // embruns
      if (spray) {
        const act = c.sea > 0.35; spray.visible = act; spray.material.opacity = clamp((c.sea - 0.35) * 1.4, 0, 0.7) * (1 - life.night * 0.4);
        if (act) {
          const pa = spray.geometry.attributes.position.array, cx = camera.position.x;
          for (let i = 0; i < sprayN; i++) {
            const s = sv[i]; s.t -= dt;
            if (s.t <= 0 || s.y < (W.waterY !== undefined ? W.waterY : -1.3)) { s.t = 0.8 + rnd() * 1.4; s.x = cx + (rnd() - 0.5) * 90; s.y = W.waterY !== undefined ? W.waterY : -1.3; s.z = 62.4 + rnd() * 0.5; if (rockPts.length && rnd() < 0.6) { const rk = rockPts[(rnd() * rockPts.length) | 0]; s.x = rk[0] + (rnd() - 0.5) * 2; s.z = rk[1]; s.vy *= 1.5; } s.vy = 4 + rnd() * 6 * c.sea; s.vx = (rnd() - 0.2) * 3 * c.wind; }
            s.y += s.vy * dt; s.vy -= 9 * dt; s.x += s.vx * dt; s.z += c.wind * dt * 0.6;
            const wy = W.waterY !== undefined ? W.waterY : -1.3; if (s.y < wy) { s.y = wy; s.t = 0; } if (s.z < 62.2) s.z = 62.2;
            pa[i * 3] = s.x; pa[i * 3 + 1] = s.y; pa[i * 3 + 2] = s.z;
          }
          spray.geometry.attributes.position.needsUpdate = true;
        }
      }
      M.inside = !!(P && P.room);
      if (rocks) rocks.visible = !(P && (P.ly10 || P.ship));
      stepDebris(t, dt); stepSplash(dt);
      stepCables(t);
    };
    // tremblement de caméra / véhicule : appliqué par main.js juste avant le rendu
    M.shake = function (t, cam) {
      const k = Math.max(clamp((M.cur.wind - 0.55) * 2.2, 0, 1), M.mag * 0.5 * (P && P.ship ? 1 : 0.3)); if (k <= 0.01) return;
      cam.position.x += Math.sin(t * 41) * 0.03 * k; cam.position.y += Math.sin(t * 53 + 1) * 0.025 * k;
    };
    return M;
  };
})();
