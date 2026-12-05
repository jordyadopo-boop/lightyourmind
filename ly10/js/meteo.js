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
  const KEYS = ['cloud', 'fog', 'rain', 'sea', 'wind', 'storm'];
  const CYCLE = ['clear', 'storm', 'fog', 'rain', 'rough', 'clear', 'storm', 'hurricane', 'rain', 'clear'];

  LY.makeMeteo = function (ctx) {
    const { scene, camera, W, life } = ctx;
    const lod = () => (LY.gfx && LY.gfx.lod) || 0;
    let seed = 20241;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const M = {
      state: 'clear', cur: { cloud: 0, fog: 0, rain: 0, sea: 0, wind: 0.08, storm: 0 }, flash: 0, bolts: 0,
      auto: !navigator.webdriver, speed: 1 / 22, cycleI: 0, hold: 90 + rnd() * 60, active: false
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
    const cTint = new THREE.Color();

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
      if (lod() !== lastLod) { lastLod = lod(); buildClouds(); buildSpray(); buildCables(); }
      if (M.auto && (M.hold -= dt) <= 0) M.next();
      apply(dt, false);
      const c = M.cur, mt = life.mt;
      if (W.wetU) W.wetU.uWT.value = t;
      // nuages : suivent la caméra, dérivent, s'assombrissent (ambre sombre, violet la nuit)
      cloudG.visible = c.cloud > 0.02; cloudG.position.set(camera.position.x, 0, camera.position.z);
      if (cloudG.visible) {
        cTint.setRGB(0.34, 0.27, 0.23).lerp(new THREE.Color(0.16, 0.1, 0.13), life.night);
        cTint.lerp(new THREE.Color(1, 0.88, 0.7), mt.flash * 0.8);
        for (const q of clouds) {
          const a = q.a + t * 0.004 * (0.3 + c.wind), d = q.d * (1 - c.cloud * 0.18);
          q.s.position.set(Math.cos(a) * d, q.y - c.cloud * 20, Math.sin(a) * d);
          q.s.material.color.copy(cTint); q.s.material.opacity = clamp(c.cloud * 0.85 * q.k * (1 - c.fog * 0.5), 0, 0.9);
        }
      }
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
            if (s.t <= 0 || s.y < (W.waterY !== undefined ? W.waterY : -1.3)) { s.t = 0.8 + rnd() * 1.4; s.x = cx + (rnd() - 0.5) * 90; s.y = W.waterY !== undefined ? W.waterY : -1.3; s.z = 62.4 + rnd() * 0.5; s.vy = 4 + rnd() * 6 * c.sea; s.vx = (rnd() - 0.2) * 3 * c.wind; }
            s.y += s.vy * dt; s.vy -= 9 * dt; s.x += s.vx * dt; s.z += c.wind * dt * 0.6;
            const wy = W.waterY !== undefined ? W.waterY : -1.3; if (s.y < wy) { s.y = wy; s.t = 0; } if (s.z < 62.2) s.z = 62.2;
            pa[i * 3] = s.x; pa[i * 3 + 1] = s.y; pa[i * 3 + 2] = s.z;
          }
          spray.geometry.attributes.position.needsUpdate = true;
        }
      }
      stepCables(t);
    };
    // tremblement de caméra / véhicule : appliqué par main.js juste avant le rendu
    M.shake = function (t, cam) {
      const k = clamp((M.cur.wind - 0.55) * 2.2, 0, 1); if (k <= 0.01) return;
      cam.position.x += Math.sin(t * 41) * 0.03 * k; cam.position.y += Math.sin(t * 53 + 1) * 0.025 * k;
    };
    return M;
  };
})();
