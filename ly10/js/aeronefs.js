/* LY10 — Aéronefs lointains : avions de ligne (traînées, feux clignotants la nuit) et montgolfières
   qui dérivent avec le vent. Générique : suit la caméra, sert à toutes les villes et pays d'Ylmara.
   Instancié (1 appel par type), déterministe (LCG propre), quantités selon LY.gfx.lod.
   Masqué en intérieur, dans l'arche et sur LY10. Palette chaude, jamais de bleu. */
(function () {
  'use strict';
  LY.makeAeronefs = function (ctx) {
    const { scene, W, P, camera, life } = ctx;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let seed = 40961; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const NP = 4, NB = 5; // maxima (ultra) ; le nombre affiché suit LY.gfx.lod en direct
    const G = new THREE.Group(); G.name = 'aeronefs'; scene.add(G);

    // fusion manuelle de boîtes/sphères (non indexées) avec couleurs de sommets
    function merge(parts) {
      let n = 0; const gs = parts.map(([g, col]) => { const h = g.index ? g.toNonIndexed() : g; n += h.attributes.position.count; return [h, col]; });
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cl = new Float32Array(n * 3); let o = 0;
      for (const [h, col] of gs) {
        const c = new THREE.Color(col), cnt = h.attributes.position.count;
        pos.set(h.attributes.position.array, o * 3); nor.set(h.attributes.normal.array, o * 3);
        const cc = h.attributes.color;
        for (let i = 0; i < cnt; i++) { cl[(o + i) * 3] = cc ? cc.getX(i) : c.r; cl[(o + i) * 3 + 1] = cc ? cc.getY(i) : c.g; cl[(o + i) * 3 + 2] = cc ? cc.getZ(i) : c.b; }
        o += cnt;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
      return g;
    }
    const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x || 0, y || 0, z || 0);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
    const tmp = new THREE.Object3D(), V = new THREE.Vector3();

    /* ---------- avions ---------- */
    const planeGeo = merge([
      [box(1.6, 1.6, 14), 0xf3e7d8], [box(17, 0.3, 2.6, 0, -0.2, 0.8), 0xe8d8c4], [box(0.3, 3, 2, 0, 1.6, -6), 0xb8553a],
      [box(6, 0.25, 1.4, 0, 0.2, -6.2), 0xe8d8c4], [box(1.1, 1.1, 2.2, 3.4, -0.9, 1.4), 0x9a8a7a], [box(1.1, 1.1, 2.2, -3.4, -0.9, 1.4), 0x9a8a7a]
    ]);
    const planes = new THREE.InstancedMesh(planeGeo, mat, NP); planes.frustumCulled = false; G.add(planes);
    // avion de ligne Sculta (models/city/avion_ligne.glb, nez +X) : remplace la forme de repli dès que les GLB sont prêts
    // bas/moyen (téléphone) : avion_ligne_l1 ≈ 1,7k tri au lieu de 3,9k ; rechargé si le niveau change
    let skinned = '';
    const planeVariant = () => (LY.gfx && (LY.gfx.level === 'bas' || LY.gfx.level === 'moyen') ? 'avion_ligne_l1' : 'avion_ligne');
    function skinPlane() {
      const Gb = LY.Glb, v = planeVariant(), M = Gb && Gb.ready && (Gb.models[v] || Gb.models.avion_ligne); skinned = v; if (!M) return;
      const P = [], N = [], C = [];
      for (const q of M.parts) {
        const g = (q.geo.index ? q.geo.toNonIndexed() : q.geo.clone()).rotateY(-Math.PI / 2), pa = g.attributes.position, na = g.attributes.normal, ca = g.attributes.color;
        for (let i = 0; i < pa.count; i++) { P.push(pa.getX(i), pa.getY(i), pa.getZ(i)); N.push(na.getX(i), na.getY(i), na.getZ(i)); if (ca) C.push(ca.getX(i), ca.getY(i), ca.getZ(i)); else C.push(1, 1, 1); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeBoundingSphere();
      if (planes.userData.sculta) planes.geometry.dispose();
      planes.geometry = g; planes.userData.sculta = true;
    }
    // altitude plancher : toujours au-dessus du plus haut bâtiment (+ 60 m), recalculée si la ville change
    let roof = 0, nCol = -1;
    function minAlt() {
      if (W.colliders.length !== nCol) { nCol = W.colliders.length; roof = 0; for (const b of W.colliders) if (!b.veh && b.y1 < 2000) roof = Math.max(roof, b.y1); }
      return Math.max(170, roof + 60);
    }
    // traînées de condensation : ruban qui s'estompe vers l'arrière (shader minimal instancié)
    const trailGeo = new THREE.BoxGeometry(1.4, 0.6, 1, 1, 1, 1).translate(0, 0, -0.5);
    const trailMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, uniforms: { uO: { value: 0.4 }, uC: { value: new THREE.Color(0xfff2e2) } },
      vertexShader: 'varying float vF; void main(){ vF = -position.z; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform float uO; uniform vec3 uC; varying float vF; void main(){ gl_FragColor = vec4(uC, uO*(1.-vF)*smoothstep(0.,0.04,vF)); }'
    });
    const trails = new THREE.InstancedMesh(trailGeo, trailMat, NP); trails.frustumCulled = false; G.add(trails);
    const PL = [];
    function spawnPlane(p, mid) {
      const a = rnd() * 6.283, off = (rnd() - 0.5) * 900, R = 1100;
      const cx = camera.position.x, cz = camera.position.z;
      p.dir = a; p.dx = Math.cos(a); p.dz = Math.sin(a);
      // trajectoire rectiligne passant à |off| m de la caméra
      const t0 = mid ? (rnd() - 0.5) * R : -R;
      p.x = cx - p.dz * off + p.dx * t0; p.z = cz + p.dx * off + p.dz * t0;
      p.y = minAlt() + rnd() * 140; p.v = 55 + rnd() * 35; p.ph = rnd() * 10; p.trail = 90 + rnd() * 110;
    }
    for (let i = 0; i < NP; i++) { const p = {}; spawnPlane(p, true); PL.push(p); }

    /* ---------- montgolfières ---------- */
    const env = new THREE.SphereGeometry(7, 12, 9); env.scale(1, 1.2, 1);
    { // fuseaux de couleurs chaudes alternées
      const ec = env.attributes.position.count, col = new Float32Array(ec * 3), A = new THREE.Color(0xd8572e), B = new THREE.Color(0xf2c46a), C = new THREE.Color(0xf6eadb);
      for (let i = 0; i < ec; i++) { const x = env.attributes.position.getX(i), z = env.attributes.position.getZ(i), y = env.attributes.position.getY(i);
        const k = Math.floor(((Math.atan2(z, x) + Math.PI) / 6.2832) * 12 + 0.5) % 3; const c = y < -6 ? B : k === 0 ? A : k === 1 ? B : C; col.set([c.r, c.g, c.b], i * 3); }
      env.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    const balloonGeo = merge([[env, 0xffffff], [box(1.8, 1.4, 1.8, 0, -11.5, 0), 0x6a4028], [box(0.12, 3.2, 0.12, 0.8, -9.6, 0.8), 0x3a2a20], [box(0.12, 3.2, 0.12, -0.8, -9.6, -0.8), 0x3a2a20]]);
    const balloons = new THREE.InstancedMesh(balloonGeo, mat, NB); balloons.frustumCulled = false; G.add(balloons);
    const BL = [];
    function spawnBalloon(b) {
      const a = rnd() * 6.283, d = 260 + rnd() * 300;
      b.x = camera.position.x + Math.cos(a) * d; b.z = camera.position.z + Math.sin(a) * d;
      b.y = Math.max(70, minAlt() - 35) + rnd() * 90; b.ph = rnd() * 6.283; b.s = 0.8 + rnd() * 0.5; b.k = 0;
    }
    for (let i = 0; i < NB; i++) { const b = {}; spawnBalloon(b); b.k = 1; BL.push(b); }

    /* ---------- feux : clignotants des avions, brûleurs des ballons ---------- */
    const NL = NP * 3 + NB;
    const lp = new Float32Array(NL * 3), lc = new Float32Array(NL * 3);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lc, 3));
    const lm = new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const lights = new THREE.Points(lg, lm); lights.frustumCulled = false; G.add(lights);

    const A = { planes: PL, balloons: BL, group: G, mesh: planes, minAlt };
    let night = 0;
    A.update = function (dt, T) {
      const away = !!(P && (P.room || P.ship || P.ly10));
      G.visible = !away; if (away) return;
      const mt = life.mt || {}, storm = clamp((mt.storm || 0) + (life.rain || 0) * 0.6, 0, 1);
      const u = W.sky && W.sky.material.uniforms; night = u ? u.uNight.value : 0;
      const cx = camera.position.x, cz = camera.position.z;
      trailMat.uniforms.uO.value = 0.42 * (1 - night) * (1 - storm);
      if (u) trailMat.uniforms.uC.value.copy(u.uCloud.value).lerp(u.uHor.value, 0.25);
      const lod = clamp((LY.gfx && LY.gfx.lod) | 0, 0, 3), np = [1, 2, 3, 4][lod], nb = [0, 2, 3, 5][lod];
      let li = 0;
      const setL = (x, y, z, r, g, b) => { lp[li * 3] = x; lp[li * 3 + 1] = y; lp[li * 3 + 2] = z; lc[li * 3] = r; lc[li * 3 + 1] = g; lc[li * 3 + 2] = b; li++; };
      const lk = 0.25 + night * 0.75;
      if (skinned !== planeVariant() && LY.Glb && LY.Glb.ready) skinPlane();
      const floor = minAlt();
      for (let i = 0; i < np; i++) {
        const p = PL[i]; if (p.y < floor) p.y = floor + 10;
        p.x += p.dx * p.v * dt; p.z += p.dz * p.v * dt;
        const rx = p.x - cx, rz = p.z - cz;
        if (rx * rx + rz * rz > 1200 * 1200 && rx * p.dx + rz * p.dz > 0) spawnPlane(p, false);
        tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(0, Math.atan2(p.dx, p.dz), 0); tmp.scale.set(1, 1, 1); tmp.updateMatrix();
        planes.setMatrixAt(i, tmp.matrix);
        tmp.position.set(p.x - p.dx * 7, p.y, p.z - p.dz * 7); tmp.scale.set(1, 1, p.trail); tmp.updateMatrix(); trails.setMatrixAt(i, tmp.matrix);
        const bl = ((T + p.ph) % 1.2) < 0.12 ? 1 : 0, st = ((T + p.ph + 0.5) % 1.6) < 0.08 ? 1 : 0;
        V.set(-p.dz, 0, p.dx).multiplyScalar(8.5);
        setL(p.x + V.x, p.y - 0.2, p.z + V.z, 1 * lk * (0.5 + bl), 0.25 * lk * (0.5 + bl), 0.12 * lk * (0.5 + bl));
        setL(p.x - V.x, p.y - 0.2, p.z - V.z, 0.95 * lk * (0.5 + bl), 0.9 * lk * (0.5 + bl), 0.75 * lk * (0.5 + bl));
        setL(p.x, p.y - 1, p.z, st * lk * 1.4, st * lk * 1.3, st * lk * 1.1);
      }
      // ballons : au sol par mauvais temps (s'estompent en montant/descendant), dérive avec le vent
      const want = storm < 0.25 ? 1 : 0, wv = 1.2 + (mt.wind || 0) * 5;
      for (let i = 0; i < nb; i++) {
        const b = BL[i];
        b.k += (want - b.k) * Math.min(1, dt * 0.25);
        b.x += wv * dt; b.z += wv * 0.35 * dt;
        const rx = b.x - cx, rz = b.z - cz;
        if (rx * rx + rz * rz > 700 * 700) spawnBalloon(b);
        const y = (b.y + Math.sin(T * 0.15 + b.ph) * 4) * (0.3 + 0.7 * b.k) - (1 - b.k) * 40, s = b.s * clamp(b.k * 1.5, 0.001, 1);
        tmp.position.set(b.x, y, b.z); tmp.rotation.set(0, b.ph + T * 0.02, 0); tmp.scale.set(s, s, s); tmp.updateMatrix(); balloons.setMatrixAt(i, tmp.matrix);
        const fl = (0.6 + 0.4 * Math.sin(T * 13 + b.ph * 7)) * (0.2 + night * 0.8) * b.k * ((T * 0.3 + b.ph) % 3 < 1.1 ? 1 : 0.15);
        setL(b.x, y - 8.6 * s, b.z, fl, fl * 0.55, fl * 0.18);
      }
      planes.count = np; trails.count = np; balloons.count = nb; balloons.visible = nb > 0;
      planes.instanceMatrix.needsUpdate = true; trails.instanceMatrix.needsUpdate = true; balloons.instanceMatrix.needsUpdate = true;
      lg.attributes.position.needsUpdate = true; lg.attributes.color.needsUpdate = true; lg.setDrawRange(0, li);
    };
    return A;
  };
})();
