/* LY10 — ville vivante : cycle jour/nuit, pluie, circulation IA, piétons, clubs de nuit. */
(function () {
  'use strict';
  const LY = window.LY;
  const V3 = THREE.Vector3, C3 = THREE.Color;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const v3 = (r, g, b) => new V3(r, g, b);
  const rnd = Math.random, rr = (a, b) => a + rnd() * (b - a), pick = (a) => a[Math.floor(rnd() * a.length)];

  /* ---------- Ambiances réalistes : ciel bleu (seul élément bleu), brume neutre, chaleur réservée au soleil bas ---------- */
  const P_DAY = {
    zen: v3(0.12, 0.33, 0.78), mid: v3(0.27, 0.51, 0.90), hor: v3(0.62, 0.75, 0.92), low: v3(0.60, 0.62, 0.64),
    glow: v3(1, 0.93, 0.8), disc: v3(1, 0.98, 0.93), cloud: v3(1, 0.99, 0.97),
    deep: v3(0.04, 0.2, 0.36), skyA: v3(0.74, 0.82, 0.92), skyB: v3(0.36, 0.55, 0.85),
    fog: new C3(0xbac8d8), sun: new C3(0xfff6ea), hs: new C3(0xe4e4e2), hg: new C3(0x564c42), am: new C3(0x4a4642),
    sunI: 1.6, hI: 0.56, aI: 0.18, den: 0.0017
  };
  const P_GOLD = {
    zen: v3(0.17, 0.25, 0.46), mid: v3(0.52, 0.52, 0.62), hor: v3(1.0, 0.76, 0.52), low: v3(0.72, 0.58, 0.47),
    glow: v3(1, 0.7, 0.42), disc: v3(1, 0.94, 0.8), cloud: v3(1, 0.74, 0.6),
    deep: v3(0.17, 0.12, 0.1), skyA: v3(0.95, 0.72, 0.52), skyB: v3(0.32, 0.38, 0.56),
    fog: new C3(0xc4a68e), sun: new C3(0xffb878), hs: new C3(0xd8c4b4), hg: new C3(0x3a2a20), am: new C3(0x4a3a32),
    sunI: 1.25, hI: 0.62, aI: 0.25, den: 0.0030
  };
  const P_NIGHT = {
    zen: v3(0.006, 0.013, 0.042), mid: v3(0.014, 0.028, 0.078), hor: v3(0.042, 0.066, 0.135), low: v3(0.026, 0.036, 0.062),  // bleu nuit, à peine plus clair à l'horizon
    glow: v3(0.36, 0.42, 0.55), disc: v3(1, 0.98, 0.92), cloud: v3(0.052, 0.068, 0.112),
    deep: v3(0.008, 0.018, 0.036), skyA: v3(0.06, 0.085, 0.15), skyB: v3(0.022, 0.038, 0.085),
    fog: new C3(0x121a2a), sun: new C3(0xd4def4), hs: new C3(0x38405a), hg: new C3(0x18161a), am: new C3(0x262834),
    sunI: 0.32, hI: 0.42, aI: 0.32, den: 0.0052
  };
  const P_RAIN_D = {
    zen: v3(0.40, 0.42, 0.45), mid: v3(0.48, 0.50, 0.52), hor: v3(0.60, 0.60, 0.60), low: v3(0.46, 0.45, 0.44),
    glow: v3(0.6, 0.58, 0.55), disc: v3(0.9, 0.88, 0.84), cloud: v3(0.44, 0.44, 0.45),
    deep: v3(0.14, 0.135, 0.13), skyA: v3(0.6, 0.6, 0.6), skyB: v3(0.46, 0.47, 0.49),
    fog: new C3(0x767472), sun: new C3(0xe6e4de), hs: new C3(0xb2b2b0), hg: new C3(0x2e2a26), am: new C3(0x3a3836),
    sunI: 0.5, hI: 0.62, aI: 0.24, den: 0.0088
  };
  const P_RAIN_N = {
    zen: v3(0.020, 0.026, 0.044), mid: v3(0.034, 0.043, 0.068), hor: v3(0.062, 0.076, 0.110), low: v3(0.038, 0.046, 0.064),
    glow: v3(0.22, 0.25, 0.31), disc: v3(0.44, 0.46, 0.5), cloud: v3(0.050, 0.060, 0.086),
    deep: v3(0.010, 0.016, 0.028), skyA: v3(0.066, 0.082, 0.118), skyB: v3(0.032, 0.042, 0.066),
    fog: new C3(0x141a24), sun: new C3(0xccd4e2), hs: new C3(0x3e4350), hg: new C3(0x161518), am: new C3(0x282a32),
    sunI: 0.12, hI: 0.4, aI: 0.32, den: 0.0115
  };
  // orage : gris ardoise très sombre (jour), presque noir éclairé par la ville (nuit)
  const P_STORM_D = {
    zen: v3(0.15, 0.155, 0.165), mid: v3(0.21, 0.21, 0.215), hor: v3(0.32, 0.30, 0.28), low: v3(0.25, 0.235, 0.22),
    glow: v3(0.3, 0.27, 0.22), disc: v3(0.5, 0.46, 0.4), cloud: v3(0.19, 0.185, 0.185),
    deep: v3(0.06, 0.058, 0.055), skyA: v3(0.29, 0.27, 0.25), skyB: v3(0.19, 0.19, 0.2),
    fog: new C3(0x34312e), sun: new C3(0xb8ad9e), hs: new C3(0x6c6660), hg: new C3(0x201c18), am: new C3(0x2c2824),
    sunI: 0.16, hI: 0.4, aI: 0.2, den: 0.0095
  };
  const P_STORM_N = {
    zen: v3(0.016, 0.020, 0.032), mid: v3(0.027, 0.033, 0.050), hor: v3(0.050, 0.060, 0.086), low: v3(0.030, 0.036, 0.050),
    glow: v3(0.16, 0.18, 0.23), disc: v3(0.34, 0.36, 0.4), cloud: v3(0.042, 0.050, 0.070),
    deep: v3(0.008, 0.012, 0.022), skyA: v3(0.052, 0.064, 0.092), skyB: v3(0.026, 0.033, 0.050),
    fog: new C3(0x11161f), sun: new C3(0xacb4c0), hs: new C3(0x383c48), hg: new C3(0x131215), am: new C3(0x24262c),
    sunI: 0.08, hI: 0.34, aI: 0.3, den: 0.016
  };
  const FL = new C3(0xffe8c8);
  const FLv = v3(FL.r, FL.g, FL.b); // même teinte en Vector3 (les couleurs du ciel sont des V3)
  function cloneP(p) { const o = {}; for (const k in p) o[k] = typeof p[k] === 'number' ? p[k] : p[k].clone(); return o; }
  function mixP(a, b, t, out) {
    for (const k in a) {
      if (typeof a[k] === 'number') out[k] = lerp(a[k], b[k], t);
      else if (a[k].isColor) out[k].copy(a[k]).lerp(b[k], t);
      else out[k].lerpVectors(a[k], b[k], t);
    }
    return out;
  }

  LY.makeLife = function (scene, W, VS, ctx) {
    const isTouch = ctx.isTouch;
    const XS = W.XS, ZS = W.ZS, RW = W.RW;
    const L = {
      sunI: 1.25, rain: 0, wet: 0, night: 0, club: 0, hour: 19.2, cars: [], peds: [],
      clubDist: (p) => Math.hypot(p.x - 79, p.z - 20)
    };
    const A = cloneP(P_GOLD), B = cloneP(P_GOLD), RN = cloneP(P_RAIN_D), OUT = cloneP(P_GOLD), ST = cloneP(P_STORM_D);
    L.mt = { storm: 0, fog: 0, wind: 0, sea: 0, flash: 0, cloud: 0 };
    const sunDir = new V3(), moonDir = new V3(0.42, 0.62, 0.66).normalize();
    const glowTex = LY.glowTexture('rgba(255,225,170,1)', 'rgba(255,170,90,0.5)');

    /* ---------- Flaques de lumière sous les lampadaires (géométrie fusionnée) ---------- */
    const H = W.lampHeads, nL = H.length / 3;
    const lp = new Float32Array(nL * 12), luv = new Float32Array(nL * 8), lidx = [];
    for (let i = 0; i < nL; i++) {
      const x = H[i * 3], z = H[i * 3 + 2], y = onWalk(x, z) ? 0.19 : 0.04, r = 4.6;
      lp.set([x - r, y, z - r, x + r, y, z - r, x + r, y, z + r, x - r, y, z + r], i * 12);
      luv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
      const b = i * 4; lidx.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('uv', new THREE.BufferAttribute(luv, 2)); lg.setIndex(lidx);
    const poolMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffb070, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 });
    const pools = new THREE.Mesh(lg, poolMat); pools.frustumCulled = false; pools.renderOrder = 2; scene.add(pools);
    W.lampPts.material.opacity = 0;

    function onWalk(x, z) {
      let okx = false, okz = false;
      for (let i = 0; i < XS.length - 1; i++) if (x > XS[i] + RW - 0.05 && x < XS[i + 1] - RW + 0.05) okx = true;
      for (let j = 0; j < ZS.length - 1; j++) if (z > ZS[j] + RW - 0.05 && z < ZS[j + 1] - RW + 0.05) okz = true;
      return okx && okz;
    }

    /* ---------- Pluie : traits autour de la caméra ---------- */
    const NR = 2800, RR = 28; // tampon max ; le nombre actif suit LY.gfx.rain en direct
    const rp = new Float32Array(NR * 6);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: 0xe8c8a6, transparent: true, opacity: 0.4, depthWrite: false });
    const rainL = new THREE.LineSegments(rg, rainMat); rainL.frustumCulled = false; rainL.visible = false; scene.add(rainL);
    const cam = ctx.camera;
    for (let i = 0; i < NR; i++) respawnDrop(i, true);
    function respawnDrop(i, any) {
      const x = cam.position.x + rr(-RR, RR), z = cam.position.z + rr(-RR, RR), y = cam.position.y + (any ? rr(-12, 16) : rr(10, 16));
      rp[i * 6] = x; rp[i * 6 + 1] = y; rp[i * 6 + 2] = z; rp[i * 6 + 3] = x - 0.08; rp[i * 6 + 4] = y + 0.9; rp[i * 6 + 5] = z;
    }
    function stepRain(dt) {
      const cx = cam.position.x, cz = cam.position.z, cy = cam.position.y, fall = 26 * dt, wind = (2.0 + 16 * Math.pow(L.mt ? L.mt.wind : 0, 2)) * dt;
      const n = Math.min(NR, Math.floor((LY.gfx.rain || 700) * (1 + 0.6 * (L.mt ? L.mt.storm : 0)) * clamp(L.rain, 0, 1)));
      for (let i = 0; i < n; i++) {
        const o = i * 6;
        rp[o + 1] -= fall; rp[o + 4] -= fall; rp[o] += wind; rp[o + 3] += wind;
        if (rp[o + 1] < Math.max(0, cy - 14)) { respawnDrop(i, false); continue; }
        const dx = rp[o] - cx, dz = rp[o + 2] - cz;
        if (dx > RR || dx < -RR) { const s = dx > 0 ? -2 * RR : 2 * RR; rp[o] += s; rp[o + 3] += s; }
        if (dz > RR || dz < -RR) { const s = dz > 0 ? -2 * RR : 2 * RR; rp[o + 2] += s; rp[o + 5] += s; }
      }
      rg.setDrawRange(0, n * 2); rg.attributes.position.needsUpdate = true;
    }
    // gouttes sur l'écran (canvas basse résolution)
    const dc = document.createElement('canvas'); dc.width = 320; dc.height = 180;
    Object.assign(dc.style, { position: 'fixed', left: 0, top: 0, width: '100%', height: '100%', pointerEvents: 'none', opacity: 0, zIndex: 1 });
    (document.getElementById('game') || document.body).appendChild(dc);
    const dg = dc.getContext('2d'), drops = [];
    let dropT = 0;
    function stepDrops(dt, k) {
      dc.style.opacity = k.toFixed(2);
      if (k < 0.02) return;
      dropT -= dt; if (dropT > 0) return; dropT = 1 / 15;
      if (drops.length < 26 && rnd() < 0.6) drops.push({ x: rr(0, 320), y: rr(0, 180), r: rr(2, 6), life: rr(1.2, 3), vy: 0 });
      dg.clearRect(0, 0, 320, 180);
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]; d.life -= 1 / 15; if (d.r > 4.5) { d.vy += 0.3; d.y += d.vy; }
        if (d.life <= 0 || d.y > 190) { drops.splice(i, 1); continue; }
        const a = Math.min(1, d.life) * 0.5;
        const g = dg.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.3, 0, d.x, d.y, d.r);
        g.addColorStop(0, `rgba(255,240,220,${a * 0.6})`); g.addColorStop(0.7, `rgba(255,220,190,${a * 0.15})`); g.addColorStop(1, `rgba(60,30,20,${a * 0.5})`);
        dg.fillStyle = g; dg.beginPath(); dg.arc(d.x, d.y, d.r, 0, Math.PI * 2); dg.fill();
      }
    }
    let rainTarget = 0, weatherT = rr(150, 260);

    /* ---------- Circulation IA ---------- */
    const LANE = 1.75, CR = 8.5;
    const nodes = XS.map((x) => ZS.map((z) => ({ x, z, owner: null })));
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const valid = (i, j) => i >= 0 && i < XS.length && j >= 0 && j < ZS.length;
    const CAR_COLS = [0xe8a25a, 0xc94f2c, 0xf4e2c8, 0x7a2a4a, 0x3a2a24, 0xffc86b, 0x8a3a1a, 0x5a3a26, 0xb8473a, 0xd9b48a, 0x6a4a2a];
    const headMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffd8a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const headGeo = new THREE.PlaneGeometry(3.4, 7.5); headGeo.rotateX(-Math.PI / 2);

    function bez(p0, p1, p2) {
      let len = 0, px = p0.x, pz = p0.z;
      for (let k = 1; k <= 10; k++) {
        const t = k / 10, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
        const x = a * p0.x + b * p1.x + c * p2.x, z = a * p0.z + b * p1.z + c * p2.z;
        len += Math.hypot(x - px, z - pz); px = x; pz = z;
      }
      return { p0, p1, p2, len };
    }
    const right = (d) => [-d[1], d[0]]; // droite de (dx,dz) = (-dz, dx)
    function segPiece(i, j, d) {
      const A = nodes[i][j], Bn = nodes[i + d[0]][j + d[1]], r = right(d);
      const p0 = { x: A.x + d[0] * CR + r[0] * LANE, z: A.z + d[1] * CR + r[1] * LANE }, p2 = { x: Bn.x - d[0] * CR + r[0] * LANE, z: Bn.z - d[1] * CR + r[1] * LANE };
      return bez(p0, { x: (p0.x + p2.x) / 2, z: (p0.z + p2.z) / 2 }, p2);
    }
    function turnPiece(Bn, d, d2) {
      const r = right(d), r2 = right(d2), straight = d[0] === d2[0] && d[1] === d2[1];
      const p0 = { x: Bn.x - d[0] * CR + r[0] * LANE, z: Bn.z - d[1] * CR + r[1] * LANE };
      const p2 = { x: Bn.x + d2[0] * CR + r2[0] * LANE, z: Bn.z + d2[1] * CR + r2[1] * LANE };
      const p1 = straight ? { x: (p0.x + p2.x) / 2, z: (p0.z + p2.z) / 2 } : { x: Bn.x + (r[0] + r2[0]) * LANE, z: Bn.z + (r[1] + r2[1]) * LANE };
      return bez(p0, p1, p2);
    }
    function chooseDir(i, j, d) {
      const opts = [];
      for (const e of DIRS) {
        if (e[0] === -d[0] && e[1] === -d[1]) continue;
        if (!valid(i + e[0], j + e[1])) continue;
        const w = e[0] === d[0] && e[1] === d[1] ? 2 : 1;
        for (let k = 0; k < w; k++) opts.push(e);
      }
      return opts.length ? pick(opts) : [-d[0], -d[1]];
    }
    function startSeg(car, i, j, d) {
      car.i = i; car.j = j; car.d = d; car.kind = 'seg';
      car.piece = segPiece(i, j, d); car.s = 0;
      car.nd = chooseDir(i + d[0], j + d[1], d);
    }
    const NC = LY.gfx.cars;
    const allSegs = [];
    for (let i = 0; i < XS.length; i++) for (let j = 0; j < ZS.length; j++) for (const d of DIRS) if (valid(i + d[0], j + d[1])) allSegs.push([i, j, d]);
    const tmpP = { x: 0, z: 0, fx: 0, fz: 1 };
    function evalPiece(p, s, out) {
      const t = clamp(s / p.len, 0, 1), a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
      out.x = a * p.p0.x + b * p.p1.x + c * p.p2.x; out.z = a * p.p0.z + b * p.p1.z + c * p.p2.z;
      let fx = 2 * (1 - t) * (p.p1.x - p.p0.x) + 2 * t * (p.p2.x - p.p1.x), fz = 2 * (1 - t) * (p.p1.z - p.p0.z) + 2 * t * (p.p2.z - p.p1.z);
      const l = Math.hypot(fx, fz) || 1; out.fx = fx / l; out.fz = fz / l; return out;
    }
    for (let n = 0, tries = 0; n < NC && tries < 400; tries++) {
      const [i, j, d] = pick(allSegs);
      const car = { speed: 0, vmax: 0, blockT: 0, ghostT: 0 };
      startSeg(car, i, j, d); car.s = rr(0, car.piece.len * 0.7);
      evalPiece(car.piece, car.s, tmpP);
      if (Math.hypot(tmpP.x - 18, tmpP.z - 40) < 25) continue; // pas devant le garage au départ
      if (L.cars.some((o) => Math.hypot(o.v.pos.x - tmpP.x, o.v.pos.z - tmpP.z) < 14)) continue;
      const id = rnd() < 0.3 ? 'sportive' : 'citadine', spec = LY.VEHICLES[id], keep = spec.color;
      spec.color = pick(CAR_COLS);
      const v = new LY.Vehicle(id, tmpP.x, 0, tmpP.z, Math.atan2(tmpP.fx, tmpP.fz), scene);
      spec.color = keep;
      v.ai = true; car.v = v; car.vmax = id === 'sportive' ? rr(11, 13.5) : rr(8.5, 11.5);
      const hl = new THREE.Mesh(headGeo, headMat); hl.position.set(0, 0.06, v.spec.len / 2 + 3.9); v.m.root.add(hl);
      VS.list.push(v); L.cars.push(car); n++;
    }
    function stepTraffic(dt) {
      const P = ctx.P, drv = ctx.getDrive();
      const obs = [];
      for (const v of VS.list) if (!v.ai) obs.push(v.pos);
      if (!drv) obs.push(P.pos);
      for (const p of L.peds) if (p.onRoad) obs.push(p.pos);
      for (const car of L.cars) {
        const v = car.v;
        evalPiece(car.piece, car.s, tmpP);
        const fx = tmpP.fx, fz = tmpP.fz;
        let target = car.vmax * (car.kind === 'turn' && !car.straight ? 0.55 : 1);
        // intersection : réservation à un seul occupant
        if (car.kind === 'seg') {
          const rem = car.piece.len - car.s, Bn = nodes[car.i + car.d[0]][car.j + car.d[1]];
          if (Bn.owner !== car) {
            if (rem < 6 && !Bn.owner) Bn.owner = car;
            else if (Bn.owner !== car) target = Math.min(target, Math.max(0, rem - 0.3) * 1.3);
          }
        }
        // regard vers l'avant : voitures, joueur, piétons
        let gap = 99;
        const px = v.pos.x, pz = v.pos.z;
        const look = (o, w) => {
          const dx = o.x - px, dz = o.z - pz, f = dx * fx + dz * fz;
          if (f < 0.5 || f > 18) return;
          const lat = Math.abs(dx * -fz + dz * fx);
          if (lat < w) gap = Math.min(gap, f);
        };
        if (car.ghostT <= 0) for (const o of L.cars) if (o !== car) look(o.v.pos, 2.1);
        for (const o of obs) look(o, 2.0);
        target = Math.min(target, Math.max(0, (gap - 5.5) * 1.4));
        if (car.speed < 0.2 && target < 0.2) { car.blockT += dt; if (car.blockT > 7) { car.ghostT = 2; car.blockT = 0; } } else car.blockT = 0;
        if (car.ghostT > 0) car.ghostT -= dt;
        car.speed += clamp(target - car.speed, -9 * dt, 3.2 * dt);
        car.s += car.speed * dt;
        if (car.s >= car.piece.len) {
          if (car.kind === 'seg') {
            const bi = car.i + car.d[0], bj = car.j + car.d[1], Bn = nodes[bi][bj];
            if (Bn.owner === car) {
              car.kind = 'turn'; car.straight = car.nd[0] === car.d[0] && car.nd[1] === car.d[1];
              car.piece = turnPiece(Bn, car.d, car.nd); car.s = 0; car.bi = bi; car.bj = bj;
            } else { car.s = car.piece.len; car.speed = 0; }
          } else {
            nodes[car.bi][car.bj].owner = null;
            startSeg(car, car.bi, car.bj, car.nd);
          }
        }
        evalPiece(car.piece, car.s, tmpP);
        v.pos.set(tmpP.x, 0, tmpP.z); v.yaw = Math.atan2(tmpP.fx, tmpP.fz);
        v.vel.set(tmpP.fx * car.speed, 0, tmpP.fz * car.speed);
        v.updateCol();
        const dc2 = (tmpP.x - cam.position.x) ** 2 + (tmpP.z - cam.position.z) ** 2;
        v.m.root.visible = dc2 < 170 * 170;
        if (v.m.root.visible) v.sync(dt, null, null);
      }
    }

    /* ---------- Piétons ---------- */
    const BL = [], IN = 1.5;
    for (let ix = 0; ix < XS.length - 1; ix++) for (let iz = 0; iz < ZS.length - 1; iz++) {
      const x0 = XS[ix] + RW, x1 = XS[ix + 1] - RW, z0 = ZS[iz] + RW, z1 = ZS[iz + 1] - RW;
      BL.push({ ix, iz, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, c: [[x0 + IN, z0 + IN], [x1 - IN, z0 + IN], [x1 - IN, z1 - IN], [x0 + IN, z1 - IN]], cross: [] });
    }
    const bIdx = (ix, iz) => (ix >= 0 && ix < XS.length - 1 && iz >= 0 && iz < ZS.length - 1 ? ix * (ZS.length - 1) + iz : -1);
    for (const b of BL) {
      // coin 3 ↔ coin 2 de l'îlot à l'ouest (passage au nord du carrefour)
      const w = bIdx(b.ix - 1, b.iz);
      if (w >= 0) {
        const X = XS[b.ix], Z = ZS[b.iz + 1];
        const pts = [[X + RW + IN, Z - 5.9], [X - RW - IN, Z - 5.9]];
        b.cross.push({ k: 3, to: w, tk: 2, pts, mid: { x: X, z: Z - 5.9 } });
        BL[w].cross.push({ k: 2, to: bIdx(b.ix, b.iz), tk: 3, pts: pts.slice().reverse(), mid: { x: X, z: Z - 5.9 } });
      }
      // coin 2 ↔ coin 1 de l'îlot au sud (passage à l'ouest du carrefour)
      const s = bIdx(b.ix, b.iz + 1);
      if (s >= 0) {
        const X = XS[b.ix + 1], Z = ZS[b.iz + 1];
        const pts = [[X - 5.9, Z - RW - IN], [X - 5.9, Z + RW + IN]];
        b.cross.push({ k: 2, to: s, tk: 1, pts, mid: { x: X - 5.9, z: Z } });
        BL[s].cross.push({ k: 1, to: bIdx(b.ix, b.iz), tk: 2, pts: pts.slice().reverse(), mid: { x: X - 5.9, z: Z } });
      }
    }
    // 12 teintes de peau (très foncée → très claire) et 7 morphologies adultes (échelle largeur, hauteur, profondeur)
    const SKINS = (LY.SKINS12 = [0x3b2219, 0x4a2c1e, 0x5c3a26, 0x6a4028, 0x8a5a3a, 0xa06a44, 0xb07a50, 0xc08a5a, 0xd9a07a, 0xe0b08a, 0xf0c8a0, 0xf6dcc0]);
    const BODIES = (LY.BODIES = { ronde: [1.12, 0.98, 1.12], mince: [0.9, 1.02, 0.9], grand: [1, 1.1, 1], petit: [1, 0.9, 1], gros: [1.22, 1, 1.25], maigre: [0.85, 1.03, 0.85], moyen: [1, 1, 1] });
    const BODY_K = Object.keys(BODIES);
    const TOPS = [0xc94f2c, 0xe8a25a, 0xf4e2c8, 0x7a2a4a, 0xc8782a, 0x5a3a26, 0xb8473a, 0xffc86b, 0x8a3a1a, 0x4a5a22, 0xd9b48a];
    const PANTS = [0x3a2a24, 0x2a201c, 0x5a2a3a, 0x4a3a2a, 0x1e1612, 0x6a4a3a];
    const HAIRS = [0x1a0e0a, 0x2a1a12, 0x5a2a12, 0x8a3a1a, 0xe8c9a0, 0x3a1a0a];
    const look = () => ({ skin: pick(SKINS), top: pick(TOPS), pants: pick(PANTS), hair: pick(HAIRS), female: rnd() < 0.5, shadow: false, ped: true });
    function placePed(p, bi) {
      const b = BL[bi], k = Math.floor(rnd() * 4), k2 = (k + 1) % 4, t = rnd();
      p.b = bi; p.dir = rnd() < 0.5 ? 1 : -1; p.k = p.dir > 0 ? k2 : k; p.q = [];
      p.pos.set(lerp(b.c[k][0], b.c[k2][0], t), 0.16, lerp(b.c[k][1], b.c[k2][1], t));
    }
    const NP = LY.gfx.peds;
    for (let n = 0; n < NP; n++) {
      const c = LY.makeCharacter(look());
      c.body = BODY_K[(n * 5 + 2) % BODY_K.length]; c.root.scale.fromArray(BODIES[c.body]);
      const p = { c, pos: c.root.position, speed: rr(1.1, 1.6), wait: 0, dodge: 0, dx: 0, dz: 0, onRoad: false, cr: null };
      placePed(p, Math.floor(rnd() * BL.length));
      scene.add(c.root); L.peds.push(p);
    }
    function carNear(x, z, r, minV) {
      for (const v of VS.list) if (Math.abs(v.speed) > minV && Math.hypot(v.pos.x - x, v.pos.z - z) < r) return true;
      return false;
    }
    function stepPeds(t, dt) {
      const P = ctx.P, drv = ctx.getDrive(), ref = drv ? drv.pos : P.pos;
      for (const p of L.peds) {
        const dxp = p.pos.x - ref.x, dzp = p.pos.z - ref.z, dist = Math.hypot(dxp, dzp);
        if (dist > Math.max(100, LY.gfx.pedDist + 15)) { // recyclé près du joueur, hors de vue proche
          const cand = BL.filter((b) => { const d = Math.hypot(b.cx - ref.x, b.cz - ref.z); return d > 40 && d < 85; });
          if (cand.length && !p.onRoad) placePed(p, BL.indexOf(pick(cand)));
          continue;
        }
        let state = 'move', sp = p.speed * (p.mul || 1);
        if (p.flee > 0) { // fuite (véhicule lancé sur le trottoir, recherché)
          p.flee -= dt; state = 'move'; sp = 4.6;
          const nx = p.pos.x + p.fx * sp * dt, nz = p.pos.z + p.fz * sp * dt;
          if (onWalk(nx, nz) || p.onRoad) { p.pos.x = nx; p.pos.z = nz; } else { p.fx = -p.fx; p.fz = -p.fz; }
          p.yaw = Math.atan2(p.fx, p.fz);
          p.pos.y += (0.16 - p.pos.y) * Math.min(1, dt * 12);
          const vis = dist < LY.gfx.pedDist; p.c.root.visible = vis;
          p.c.root.rotation.y = p.yaw; if (vis) LY.animate(p.c, dt, 'move', sp, t);
          continue;
        }
        // esquive d'une voiture du joueur lancée
        if (drv && p.dodge <= 0 && Math.abs(drv.speed) > 3 && dist < 4.5) {
          const l = dist || 1; p.dodge = 0.55; p.dx = dxp / l; p.dz = dzp / l;
        }
        let tx, tz;
        if (p.q.length) { tx = p.q[0][0]; tz = p.q[0][1]; } else { const cc = BL[p.b].c[p.k]; tx = cc[0]; tz = cc[1]; }
        let mx = tx - p.pos.x, mz = tz - p.pos.z; const md = Math.hypot(mx, mz) || 1; mx /= md; mz /= md;
        if (p.dodge > 0) {
          p.dodge -= dt; state = 'air';
          p.pos.x += p.dx * 5 * dt; p.pos.z += p.dz * 5 * dt; p.yaw = Math.atan2(p.dx, p.dz); // bond face à l'esquive
        } else if (p.wait > 0) {
          p.wait -= dt; state = 'idle';
          if (p.cr && p.wait <= 0 && carNear(p.cr.mid.x, p.cr.mid.z, 15, 0.8)) p.wait = 0.5; // on attend que ça passe
          else if (p.cr && p.wait <= 0) { p.q = p.cr.pts.map((q) => q.slice()); p.q.push(BL[p.cr.to].c[p.cr.tk].slice()); p.nb = p.cr.to; p.nk = p.cr.tk; p.cr = null; }
        } else {
          // le joueur à pied devant : on s'arrête
          if (!drv && dist < 1.5 && (-dxp * mx - dzp * mz) > 0.2) { state = 'idle'; sp = 0; }
          // virage : on pivote sur place avant de repartir (le visage suit toujours la marche)
          if (sp > 0) { let dy = Math.atan2(mx, mz) - p.c.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (Math.abs(dy) > 0.6) { p.yaw = Math.atan2(mx, mz); state = 'idle'; sp = 0; } }
          const step = Math.min(md, sp * dt);
          if (sp > 0) { p.pos.x += mx * step; p.pos.z += mz * step; p.yaw = Math.atan2(mx, mz); }
          if (md < 0.15) {
            if (p.q.length) {
              p.q.shift();
              if (!p.q.length) { p.b = p.nb; p.k = (p.nk + p.dir + 4) % 4; }
            } else {
              const opts = BL[p.b].cross.filter((c) => c.k === p.k);
              if (opts.length && rnd() < 0.4) { p.cr = pick(opts); p.wait = rr(0.4, 1.5); }
              else p.k = (p.k + p.dir + 4) % 4;
            }
          }
        }
        p.onRoad = !onWalk(p.pos.x, p.pos.z);
        p.pos.y += ((p.onRoad ? 0.01 : 0.16) - p.pos.y) * Math.min(1, dt * 12);
        const vis = dist < LY.gfx.pedDist;
        p.c.root.visible = vis;
        if (p.yaw != null) { let dy = p.yaw - p.c.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.c.root.rotation.y += Math.abs(dy) < 0.6 ? dy : dy * Math.min(1, dt * 10); }
        if (vis) {
          LY.animate(p.c, dt, state, state === 'move' ? sp : 0, t);
        }
      }
    }

    /* ---------- Club Braise (place, îlot [4,3]) + file d'attente du Lumen ---------- */
    const club = new THREE.Group(); scene.add(club);
    const st = new LY.Builder(), ng = new LY.Builder();
    const SX0 = 78.4, SX1 = 81.8, SZ0 = 13.5, SZ1 = 26.5, SY = 1.1;
    st.box(SX0, 0.2, SZ0, SX1, SY, SZ1, 0x3a2018, { topColor: 0x2a1610 });
    st.box(SX0 + 1.4, SY, 18.6, SX0 + 2.6, SY + 1.0, 21.4, 0x2a1420, { topColor: 0x1a0e14 }); // platines
    for (const [x, z] of [[SX0, SZ0], [SX0, SZ1 - 0.25], [SX1 - 0.25, SZ0], [SX1 - 0.25, SZ1 - 0.25]]) st.box(x, SY, z, x + 0.25, 5.2, z + 0.25, 0x2a1e18, {});
    st.box(SX0, 5.0, SZ0, SX0 + 0.3, 5.3, SZ1, 0x2a1e18, {}); st.box(SX1 - 0.3, 5.0, SZ0, SX1, 5.3, SZ1, 0x2a1e18, {});
    for (const z of [SZ0 - 1.5, SZ1 + 0.1]) st.box(SX0 + 0.6, 0.2, z, SX1 - 0.4, 2.8, z + 1.4, 0x1e1410, {}); // enceintes
    ng.box(SX0 - 0.03, SY + 0.25, 18.7, SX0 + 1.4, SY + 0.35, 21.3, new C3(0xc8ff6a), {});
    ng.box(SX0 - 0.05, 4.85, SZ0 + 0.3, SX0 + 0.02, 4.95, SZ1 - 0.3, new C3(0xff4fd8), {});
    ng.box(SX0 - 0.05, SY + 0.1, SZ0 + 0.3, SX0 + 0.02, SY + 3.6, SZ0 + 0.4, new C3(0xffb347), {});
    ng.box(SX0 - 0.05, SY + 0.1, SZ1 - 0.4, SX0 + 0.02, SY + 3.6, SZ1 - 0.3, new C3(0xffb347), {});
    ng.box(SX0 - 0.06, 0.6, SZ0 + 0.2, SX0, 0.7, SZ1 - 0.2, new C3(0xff7a3c), {});
    for (const z of [SZ0 - 1.5, SZ1 + 0.1]) ng.box(SX0 + 0.55, 1.2, z + 0.3, SX0 + 0.6, 2.2, z + 1.1, new C3(0xffb347), {});
    const stMesh = st.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 0, specular: 0 }));
    stMesh.castShadow = stMesh.receiveShadow = true; scene.add(stMesh);
    const neonMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x553333 });
    club.add(ng.mesh(neonMat));
    W.addCollider({ x0: SX0, x1: SX1, y0: 0, y1: SY, z0: SZ0, z1: SZ1, on: true });
    for (const z of [SZ0 - 1.5, SZ1 + 0.1]) W.addCollider({ x0: SX0 + 0.6, x1: SX1 - 0.4, y0: 0, y1: 2.8, z0: z, z1: z + 1.4, on: true });
    const signTex = LY.textTexture('BRAISE', { color: '#ff7a3c', glow: '#ffb347', size: 96, font: '"Unbounded", Jost, sans-serif' });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshBasicMaterial({ map: signTex, transparent: true, depthWrite: false, color: 0x664444 }));
    sign.position.set(SX0 - 0.2, 6.2, 20); sign.rotation.y = -Math.PI / 2; scene.add(sign);
    // faisceaux lumineux (cônes additifs orientés vers la foule)
    const beamGeo = new THREE.CylinderGeometry(0.06, 1.7, 15, 14, 1, true); beamGeo.translate(0, -7.5, 0); beamGeo.rotateX(-Math.PI / 2);
    const beams = [0xffb347, 0xff4fd8, 0xff7a3c, 0xffc86b].map((col, i) => {
      const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      const g = new THREE.Group(); g.position.set(SX0 + 0.1, 5.0, SZ0 + 1.5 + i * 3.3); g.add(m); club.add(g); return g;
    });
    const floorMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xff7a3c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const floorG = new THREE.Mesh(new THREE.PlaneGeometry(16, 18), floorMat); floorG.rotation.x = -Math.PI / 2; floorG.position.set(73.5, 0.23, 20); club.add(floorG);
    // foule
    const crowd = [], NCROWD = LY.gfx.crowd;
    const avoid = [[72, 27.8, 1.3], [72, 12.2, 1.3], [76.5, 20, 1.3], [73.5, 20, 1.3]];
    for (let tries = 0; crowd.length < NCROWD && tries < 300; tries++) {
      const x = rr(69.5, 77.5), z = rr(13, 27);
      if (Math.abs(x - 67.5) < 3.8 && Math.abs(z - 20) < 3.8) continue;
      if (avoid.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r)) continue;
      if (crowd.some((c) => Math.hypot(c.root.position.x - x, c.root.position.z - z) < 1.0)) continue;
      const c = LY.makeCharacter(look()); c.root.position.set(x, 0.2, z);
      c.root.rotation.y = Math.atan2(SX0 - x, 20 - z) + rr(-0.5, 0.5); c.style = Math.floor(rnd() * 4);
      club.add(c.root); crowd.push(c);
    }
    const dj = LY.makeCharacter({ top: 0x2a1a16, pants: 0x1e1612, hair: 0xe8c9a0, skin: 0x8a5a3a, shadow: false });
    dj.root.position.set(SX0 + 3.1, SY, 20); dj.root.rotation.y = -Math.PI / 2; dj.style = 1; club.add(dj.root); crowd.push(dj);
    // file d'attente + videur devant le Lumen
    const bar = W.bar, qz = bar.z1 + 1.9;
    for (let i = 0; i < 4; i++) {
      const c = LY.makeCharacter(look()); c.root.position.set(bar.doorX - 2.2 - i * 0.85, 0.16, qz + rr(-0.15, 0.15));
      c.root.rotation.y = Math.PI / 2 + rr(-0.3, 0.3); c.idle = true; club.add(c.root); crowd.push(c);
    }
    const bouncer = LY.makeCharacter({ top: 0x1e1612, pants: 0x1e1612, hair: 0x1a0e0a, skin: 0x6a4028, lunettes: true, shadow: false });
    bouncer.root.position.set(bar.doorX + 1.5, 0.16, qz - 0.4); bouncer.root.rotation.y = -0.4; bouncer.idle = true; club.add(bouncer.root); crowd.push(bouncer);

    function stepClub(t, dt, h) {
      const on = h >= 20.5 || h < 5 ? 1 : 0;
      L.club += (on - L.club) * Math.min(1, dt * 0.6);
      const k = L.club, show = k > 0.05;
      club.visible = show;
      neonMat.color.setScalar(0.35 + 0.65 * k); sign.material.color.setScalar(0.4 + 0.6 * k);
      if (!show) return;
      const beat = t * 124 / 60, pulse = Math.pow(1 - (beat % 1), 3);
      beams.forEach((g, i) => {
        tmpV.set(72 + Math.sin(t * 0.6 + i * 1.7) * 6, 0, 20 + Math.cos(t * 0.8 + i * 2.3) * 8);
        g.lookAt(tmpV); g.children[0].material.opacity = k * (0.1 + 0.08 * pulse);
      });
      floorMat.opacity = k * (0.25 + 0.3 * pulse);
      floorMat.color.setHex([0xff7a3c, 0xff4fd8, 0xffb347, 0xffc86b][Math.floor(beat / 4) % 4]);
      const cx = cam.position.x, cz = cam.position.z;
      for (const c of crowd) {
        const d = Math.hypot(c.root.position.x - cx, c.root.position.z - cz);
        c.root.visible = d < 90;
        if (d < 90) LY.animate(c, dt, c.idle ? 'idle' : 'dance', 0, t, c.style);
      }
    }
    const tmpV = new V3();

    /* ---------- Mise à jour globale ---------- */
    L.autoWeather = function () { weatherT = rr(140, 320); };
    L.setRain = function (x) { rainTarget = L.rain = x; L.wet = x > 0.15 ? 1 : 0; weatherT = 1e9; };
    L.setWet = function (x) { L.wet = x; };
    L.driveRain = function (x) { rainTarget = L.rain = x; L.mtDrive = true; };
    L.update = function (t, dt, hRaw) {
      const h = ((hRaw % 24) + 24) % 24; L.hour = h;
      // météo
      if (!L.mtDrive && (weatherT -= dt) <= 0) { weatherT = rr(140, 320); rainTarget = rnd() < 0.35 ? rr(0.55, 1) : 0; }
      L.rain += clamp(rainTarget - L.rain, -dt * 0.06, dt * 0.06);
      const wetT = L.rain > 0.15 ? 1 : 0;
      L.wet += (wetT - L.wet) * (1 - Math.exp(-dt / (wetT ? 12 : 90)));
      // soleil
      let el;
      if (h >= 6.5 && h <= 20.5) el = Math.sin(Math.PI * (h - 6.5) / 14);
      else el = -Math.sin(Math.PI * (((h - 20.5) + 24) % 24) / 10) * 0.6;
      const n = 1 - sstep(-0.12, 0.05, el); L.night = n;
      const g = 1 - sstep(0.04, 0.26, el); L.gold = g * (1 - n);
      const elA = Math.asin(clamp(el, -1, 1) * 0.9) * 0.7, az = lerp(1.3, -0.52, clamp((h - 6.5) / 14, 0, 1));
      sunDir.set(Math.sin(az) * Math.cos(elA), Math.max(0.03, Math.sin(elA)), Math.cos(az) * Math.cos(elA)).normalize();
      LY.SUN_DIR.copy(sunDir).lerp(moonDir, n).normalize();
      mixP(P_DAY, P_GOLD, g, A); mixP(A, P_NIGHT, n, B);
      mixP(P_RAIN_D, P_RAIN_N, n, RN); mixP(B, RN, clamp(L.rain * 1.1, 0, 1), OUT);
      // météo cinématographique : orage, brume épaisse, éclair (lumière chaude qui balaie le paysage)
      const mt = L.mt;
      if (mt.storm > 0.005) { mixP(P_STORM_D, P_STORM_N, n, ST); mixP(OUT, ST, mt.storm, OUT); }
      OUT.den *= 1 + 0.35 * g * (1 - n) * (1 - clamp(L.rain, 0, 1)); // brume dorée à l'approche du couchant
      OUT.den = Math.min(0.1, OUT.den * (1 + mt.fog * 3.2 + mt.wind * mt.wind * 2.2));
      if (mt.flash > 0.005) {
        const f = mt.flash; OUT.zen.lerp(FLv, f * 0.14); OUT.mid.lerp(FLv, f * 0.18); OUT.hor.lerp(FLv, f * 0.2); OUT.cloud.lerp(FLv, f * 0.3);
        OUT.fog.lerp(FL, f * 0.12); OUT.hI += f * 0.75; OUT.aI += f * 0.3; OUT.sunI += f * 0.35; OUT.den *= 1 - f * 0.1;
      }
      const u = W.sky.material.uniforms;
      u.uZen.value.copy(OUT.zen); u.uMid.value.copy(OUT.mid); u.uHor.value.copy(OUT.hor); u.uLow.value.copy(OUT.low);
      u.uGlow.value.copy(OUT.glow); u.uDisc.value.copy(OUT.disc); u.uCloud.value.copy(OUT.cloud);
      u.uCov.value = clamp(0.06 + 0.18 * n + L.rain * 0.9 + mt.storm * 1.1 + (mt.cloud || 0) * 0.35, 0, 1); u.uDark.value = clamp(mt.storm * 1.05 + L.rain * 0.55, 0, 1); u.uFlash.value = mt.flash; u.uNight.value = n; u.uOct.value = [3, 4, 5, 6][LY.gfx.lod] || 4; u.uStars.value = n * (1 - clamp(L.rain + mt.storm, 0, 1)); u.uSunK.value = 1 - n * 0.8;
      const wu = W.water.material.uniforms;
      wu.uDeep.value.copy(OUT.deep); wu.uSkyA.value.copy(OUT.skyA); wu.uSkyB.value.copy(OUT.skyB);
      wu.uSunK.value = (1 - n * 0.75) * (1 - L.rain * 0.8); wu.uDen.value = OUT.den * LY.gfx.fog / 0.0068; wu.uNight.value = n;
      LY.FOG.copy(OUT.fog); scene.fog.color.copy(OUT.fog); scene.fog.density = OUT.den * LY.gfx.fog / 0.0068; scene.background.copy(OUT.fog);
      ctx.sun.color.copy(OUT.sun); L.sunI = OUT.sunI;
      const inside = !!ctx.P.room;
      ctx.hemi.color.copy(inside ? P_GOLD.hs : OUT.hs); ctx.hemi.groundColor.copy(inside ? P_GOLD.hg : OUT.hg);
      ctx.hemi.intensity = inside ? Math.max(0.58, OUT.hI) : OUT.hI;
      ctx.amb.color.copy(OUT.am); ctx.amb.intensity = OUT.aI;
      // fenêtres, lampadaires, sol mouillé
      const lamps = Math.max(1 - sstep(-0.02, 0.22, el), L.rain * 0.5);
      LY.fenetresVie(W.facadeMat); LY.uHeure.value = LY.heure == null ? 12 : LY.heure; LY.uFen.value = Math.min(1, LY.rythme('fenetres', LY.uHeure.value) / 0.8);   // les gens se couchent : fenêtres éteintes une à une
      W.facadeMat.emissive.setScalar(0.03 + 0.97 * n + 0.2 * L.rain * (1 - n));  // de jour, presque aucune fenêtre ne paraît allumée
      if (W.signMat) W.signMat.emissive.setScalar(0.25 + 0.75 * n);
      W.lampPts.material.opacity = lamps;
      poolMat.opacity = lamps * (0.42 + 0.3 * L.wet + 0.25 * mt.storm);
      headMat.opacity = lamps * (0.5 + 0.4 * mt.storm * L.rain);
      const w = L.wet;
      W.plainMat.shininess = 2 + 70 * w; W.plainMat.specular.setRGB(0.32 * w, 0.24 * w, 0.18 * w);
      W.plainMat.color.setScalar(1 - 0.4 * w);
      if (W.wetU) {
        { const dv = ctx.getDrive && ctx.getDrive(), hp = dv && dv.pos ? dv.pos : ctx.P && ctx.P.pos; if (hp && W.wetU.uHero) W.wetU.uHero.value.set(hp.x, (hp.y || 0) + 1.0, hp.z); }
        W.wetU.uWet.value = w; W.wetU.uNeon.value = Math.max(n, w * (0.1 + 0.3 * mt.storm)); W.wetU.uSky.value.setRGB(OUT.hor.x, OUT.hor.y, OUT.hor.z).lerp(OUT.fog, 0.35).multiplyScalar(1 + 0.25 * mt.flash);
        W.wetU.uGlow.value.setRGB(0.3, 0.16, 0.06).multiplyScalar(lamps);
      }
      // pluie
      rainL.visible = L.rain > 0.02 && !inside;
      rainMat.opacity = 0.26 + 0.08 * (1 - n) + 0.2 * mt.flash;
      if (rainL.visible) stepRain(dt);
      stepDrops(dt, inside ? 0 : clamp((L.rain - 0.3) * 1.2, 0, 0.85));
      // vie
      stepTraffic(dt);
      stepPeds(t, dt);
      stepClub(t, dt, h);
    };
    L.setGfx = function () {};
    return L;
  };
})();
