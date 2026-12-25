/* LY10 — lot mer et plage : une plage habitée, la même partout où la terre rejoint la mer (Solène, région, villes côtières,
   autres pays, rivages et lac de Néo-Ardent). Baigneurs adultes en maillot, transats, parasols, serviettes, vagues et surfeurs,
   jet-skis pilotés. Une seule troupe, déplacée vers le rivage le plus proche de la caméra ; effectif selon LY.gfx. */
(function () {
  const V3 = THREE.Vector3, PI = Math.PI;
  const SKINS = [0xd2a27c, 0xbd8762, 0xa06c46, 0x8a5a3a, 0x6b4226, 0xc89670, 0xad7a50, 0x57351f];  // peaux hâlées : les teintes très claires brûlaient au soleil
  const SUITS = [0xc8242a, 0x1f5f8f, 0xf2c21e, 0x18806a, 0xd8357a, 0x222428, 0x1fa392, 0x2b3f9c, 0x7a3f8c, 0x2aa0b8];  // jamais de teinte proche d'une peau
  const SHORTS = [0x1c3f66, 0xc23b2e, 0x22282c, 0x1f7a62, 0xf0c020, 0x5a6a2c, 0x2a7fa8];
  const HAIRS = [0x1e120c, 0x2a1a12, 0x5a3a22, 0xc8a050, 0xe8c9a0, 0x7a2a1a, 0xa8a49e, 0x3a2a20];

  /** Maillot du corps vivant : 1 slip de bain, 2 une-pièce, 3 bikini, 4 short de bain (corps de baigneur modelé, pieds nus ; peau à la teinte du visage). */
  LY.maillot = function (c, col, type) {
    const G = c.gltf; if (!G) return false;
    const sk = new THREE.Color(c.opts.skin).getHex(), f = c.opts.female, t = type || (f ? 2 : 1);
    if (G.viv) { G.viv.H.couleurs(col, col, { type: 3, col: sk, acc: sk, sock: 0, ts: 0, bain: t }); return true; }
    const u = G.mat && G.mat.userData.u; if (!u) return false;
    u.uShoes.value.set(sk); u.uSleeve.value = 0; u.uTop.value.set(col); u.uPants.value.set(col);
    u.uLeg.value = u.uWaist.value - (f ? 0.17 : 0.3); u.uNeck.value = f ? 1.4 : u.uWaist.value - 0.1; return false; // corps vivant pas encore greffé : à refaire
  };

  LY.makePlage = function (o) {
    const { scene, camera, P, ly10, W, mat, splash, emit, lyOut, oldW, beachH, swimRig, reposRig, build, SPECS, LAKE } = o, WY = W.waterY;
    let sd = 4241; const rr = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; }, pk = (a) => a[Math.floor(rr() * a.length)];
    const lod = () => Math.max(0, Math.min(3, LY.gfx.lod | 0)), tel = () => lod() < 2;
    const root = new THREE.Group(); root.name = 'plage'; root.visible = false; scene.add(root);
    let S = null, tried = new V3(1e9, 0, 1e9), tSite = 0, people = [], cree = 0, built = false;

    /* ---------- Rivage le plus proche : origine au bord de l'eau, n = vers le large, u le long du bord, s vers la terre ---------- */
    function repere3(ox, oz, nx, nz, sea, g, tab, extra) {
      const off = (u) => { if (!tab) return 0; const f = Math.max(0, Math.min(tab.length - 1.001, (u + 40) / 4)), i = f | 0; return tab[i] + (tab[i + 1] - tab[i]) * (f - i); };
      const pt = (u, s) => { const k = s + off(u); return [ox + nz * u - nx * k, oz - nx * u - nz * k]; };
      return Object.assign({ x: ox, z: oz, nx, nz, sea, yaw: Math.atan2(nx, nz), pt, g, h: (u, s) => { const p = pt(u, s); return g(p[0], p[1]); },
        fond(u, d) { for (let s = 0; s > -60; s -= 0.5) if (sea - this.h(u, s) > d) return s; return -60; } }, extra || {});
    }
    function chercher() {
      const c = camera.position;
      if (P.ship) return null;
      if (ly10.active) {
        const dl = Math.hypot(c.x - LAKE.x, c.z - LAKE.z);
        if (dl < 170) { // lac : u suit la courbe de la rive, tourné vers la caméra
          const a0 = Math.atan2(c.z - LAKE.z, c.x - LAKE.x), g = (x, z) => { const d = Math.hypot(x - LAKE.x, z - LAKE.z); return d < LAKE.r ? 0.01 - Math.min(3, (LAKE.r - d) * 0.6) : 0.02; };
          const q = repere3(LAKE.x + Math.cos(a0) * LAKE.r, LAKE.z + Math.sin(a0) * LAKE.r, -Math.cos(a0), -Math.sin(a0), LAKE.y, g, null, { lac: true });
          q.pt = (u, s) => { const a = a0 + u / LAKE.r, r = Math.max(3, LAKE.r + 2.6 + s); return [LAKE.x + Math.cos(a) * r, LAKE.z + Math.sin(a) * r]; };
          q.dir = (u) => { const a = a0 + u / LAKE.r; return Math.atan2(-Math.cos(a), -Math.sin(a)); }; return q;
        }
        const b = ly10.bounds, D = [[c.x - b.x0, -1, 0], [b.x1 - c.x, 1, 0], [c.z - b.z0, 0, -1], [b.z1 - c.z, 0, 1]].sort((p, q) => Math.abs(p[0]) - Math.abs(q[0]))[0];
        if (Math.abs(D[0]) > 200) return null;
        const cl = (v, m, M) => Math.max(m + 60, Math.min(M - 60, v)), e = (LYs() + 0.01) / -0.12 + 0.2;
        const x = D[1] ? (D[1] < 0 ? b.x0 - e : b.x1 + e) : cl(c.x, b.x0, b.x1), z = D[2] ? (D[2] < 0 ? b.z0 - e : b.z1 + e) : cl(c.z, b.z0, b.z1);
        return repere3(x, z, D[1], D[2], LYs(), (px, pz) => { const d = lyOut(px, pz); return d > 0 ? 0.01 - Math.min(40, d * 0.12) : 0.02; }, null);
      }
      if (oldW(c.x, c.z)) { // Solène
        const x = -123, z = W.quayZ + 0.6 + (0.01 - WY) / 0.11; if (Math.hypot(c.x - x, c.z - z) > 260) return null;
        return repere3(x, z, 0, 1, WY, (px, pz) => beachH(pz), null, { solene: true });
      }
      const R = LY.region; if (!R || !R.h) return null;
      const Y = R.SEA_Y, h = (x, z) => R.h(x, z), terre = h(c.x, c.z) > Y, mer = (x, z) => h(x, z) < Y - 0.15;
      for (let r = 12; r <= 250; r += r < 60 ? 8 : 16) for (let k = 0; k < 24; k++) {
        const a = k / 24 * PI * 2, dx = Math.cos(a), dz = Math.sin(a); if ((h(c.x + dx * r, c.z + dz * r) > Y) === terre) continue;
        let r0 = r - (r <= 60 ? 8 : 16), r1 = r; for (let i = 0; i < 8; i++) { const m = (r0 + r1) / 2; if ((h(c.x + dx * m, c.z + dz * m) > Y) === terre) r0 = m; else r1 = m; }
        const x = c.x + dx * r1, z = c.z + dz * r1; let gx = h(x - 14, z) - h(x + 14, z), gz = h(x, z - 14) - h(x, z + 14); const gl = Math.hypot(gx, gz); if (gl < 0.2) continue; gx /= gl; gz /= gl;
        if (!mer(x + gx * 40, z + gz * 40) || h(x - gx * 9, z - gz * 9) > Y + 4.5) continue;
        const tab = []; let ok = true, libres = 0;
        for (let u = -40; u <= 40 && ok; u += 4) { // bord de l'eau réel sous chaque abscisse
          const px = x + gz * u, pz = z - gx * u; let best = null;
          for (let s = 0; s <= 36 && best === null; s += 1.5) for (const q of [s, -s]) if ((h(px - gx * q, pz - gz * q) > Y) !== (h(px - gx * (q - 1.5), pz - gz * (q - 1.5)) > Y)) { best = q - 0.75; break; }
          if (best === null) ok = false; else { tab.push(best); if (!R.free || R.free(px - gx * (best + 7), pz - gz * (best + 7)) || h(px - gx * (best + 7), pz - gz * (best + 7)) > Y + 0.1) libres++; }
        }
        if (!ok || libres < 14) continue;
        for (let p = 0; p < 2; p++) for (let i = 1; i < tab.length - 1; i++) tab[i] = (tab[i - 1] + 2 * tab[i] + tab[i + 1]) / 4;
        return repere3(x, z, gx, gz, Y, h, tab, { region: true });
      }
      return null;
    }
    const LYs = () => o.LYSEA.y;

    /* ---------- Mobilier : formes galbées (tubes, toiles tendues, coupoles), instancié ---------- */
    const I = {}, D4 = new THREE.Object3D(), tcol = new THREE.Color();
    const inst = (nom, geo, m, n) => { const q = new THREE.InstancedMesh(geo, m, n); q.name = 'plage-' + nom; if (/toile|serviette|planche|coupole0/.test(nom)) q.setColorAt(0, tcol.set(0xffffff)); q.count = 0; q.castShadow = true; q.receiveShadow = true; q.frustumCulled = false; root.add(q); I[nom] = q; return q; };
    const PROFIL = [[1.0, 0.33], [0.55, 0.315], [0.1, 0.30], [-0.08, 0.30], [-0.24, 0.35], [-0.55, 0.55], [-0.9, 0.78]].map((p) => new V3(0, p[1], p[0]));
    const fusion = (L) => { // assemble des géométries indexées en une seule
      const P0 = [], N0 = [], X = []; let b = 0; for (const g of L) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P0.push(p.getX(i), p.getY(i), p.getZ(i)); N0.push(n.getX(i), n.getY(i), n.getZ(i)); } for (let i = 0; i < g.index.count; i++) X.push(g.index.getX(i) + b); b += p.count; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N0, 3)); g.setIndex(X); return g; };
    const planche = () => { // planche de surf : ellipsoïde aplati, nez relevé, arête douce, trois dérives
      const g = new THREE.SphereGeometry(1, 20, 14), p = g.attributes.position; g.rotateX(PI / 2);
      for (let i = 0; i < p.count; i++) { const z = p.getZ(i), x = p.getX(i), y = p.getY(i); p.setXYZ(i, x * 0.27 * (1 - 0.18 * z), y * 0.034 + 0.13 * Math.pow(Math.max(0, z), 3) + 0.03 * z * z, z * 1.08); }
      g.computeVertexNormals(); const L = [g];
      for (const [x, z, k] of [[0, -0.9, 1.1], [-0.13, -0.76, 0.8], [0.13, -0.76, 0.8]]) { const f = new THREE.SphereGeometry(0.1 * k, 8, 6); f.scale(0.08, 1, 0.6); f.translate(x, -0.07, z); L.push(f); }
      return fusion(L); };
    function mobilier() {
      built = true; const seg = tel() ? 6 : 10;
      const cur = new THREE.CatmullRomCurve3(PROFIL), tubes = [];
      const tube = (pts, r, n) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n || 10, r, seg, false); tubes.push(g); };
      for (const sx of [-0.33, 0.33]) {
        tube(PROFIL.map((p) => new V3(sx, p.y, p.z)), 0.017, 26);
        tube([new V3(sx, 0.31, 0.62), new V3(sx * 1.04, 0.16, 0.68), new V3(sx * 1.06, 0.0, 0.72)], 0.016); tube([new V3(sx, 0.31, -0.3), new V3(sx * 1.04, 0.16, -0.36), new V3(sx * 1.06, 0.0, -0.4)], 0.016);
        tube([new V3(sx, 0.6, -0.62), new V3(sx * 1.02, 0.45, -0.5), new V3(sx, 0.31, -0.32)], 0.012);
      }
      tube([new V3(-0.33, 0.33, 1.0), new V3(0, 0.325, 1.03), new V3(0.33, 0.33, 1.0)], 0.017); tube([new V3(-0.33, 0.78, -0.9), new V3(0, 0.79, -0.93), new V3(0.33, 0.78, -0.9)], 0.017);
      inst('cadre', fusion(tubes), mat(0xb4b8ba, { roughness: 0.35, metalness: 0.6 }), 12);
      { const nu = 8, nv = 26, g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position; // toile tendue, creusée au milieu
        for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i) + 0.5, c = cur.getPointAt(1 - v); p.setXYZ(i, u * 0.64, c.y - 0.035 * (1 - 4 * u * u) + 0.008, c.z); }
        g.computeVertexNormals(); inst('toile', g, mat(0xc4c0b8, { roughness: 0.92, side: THREE.DoubleSide }), 12); }
      { const g = new THREE.SphereGeometry(1, 14, 8); g.scale(0.22, 0.05, 0.1); inst('coussin', g, mat(0xb9b2a2, { roughness: 0.95 }), 12); }
      { const L = [new THREE.CylinderGeometry(0.021, 0.024, 2.35, 12).translate(0, 1.17, 0), new THREE.SphereGeometry(0.035, 10, 8).translate(0, 2.42, 0), new THREE.SphereGeometry(0.3, 14, 8).scale(1, 0.2, 1)];
        inst('mat', fusion(L), mat(0xb6b2a8, { roughness: 0.45 }), 9); }
      for (const w of [0, 1]) { // coupole à huit pans bombés, festonnée : pans colorés et pans blancs
        const L = []; for (let q = w; q < 8; q += 2) { const nu = 6, nv = 10, g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position;
          for (let i = 0; i < p.count; i++) { const f = p.getX(i) + 0.5, v = p.getY(i) + 0.5, a = (q + f) * PI / 4, r = v * 1.42 * (1 - 0.045 * Math.sin(f * PI) * v), y = 2.4 - 0.46 * Math.pow(v, 1.9) + 0.05 * Math.sin(f * PI) * v; p.setXYZ(i, Math.cos(a) * r, y - (v > 0.95 ? 0.07 : 0), Math.sin(a) * r); }
          g.computeVertexNormals(); L.push(g); }
        inst('coupole' + w, fusion(L), mat(w ? 0xb9b3a6 : 0xc4c0b8, { roughness: 0.85, side: THREE.DoubleSide }), 9);
      }
      { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 128); x.fillStyle = 'rgba(40,40,40,0.28)'; for (const y of [8, 14, 108, 114]) x.fillRect(0, y, 64, 3); x.fillStyle = 'rgba(255,255,255,1)'; for (let i = 0; i < 1400; i++) { x.fillStyle = 'rgba(0,0,0,' + (0.03 + rr() * 0.05) + ')'; x.fillRect(rr() * 64, rr() * 128, 1.5, 1.5); }
        const g = new THREE.PlaneGeometry(0.95, 1.9, 8, 14), p = g.attributes.position; g.rotateX(-PI / 2); for (let i = 0; i < p.count; i++) p.setY(i, 0.018 + 0.008 * Math.sin(p.getX(i) * 9 + p.getZ(i) * 4) * Math.cos(p.getZ(i) * 6)); g.computeVertexNormals();
        inst('serviette', g, mat(0xc0bcb2, { roughness: 1, map: new THREE.CanvasTexture(c), side: THREE.DoubleSide }), 14); I.serviette.castShadow = false; }
      inst('planche', planche(), mat(0xc8c4ba, { roughness: 0.25 }), 8);
      { const g = new THREE.SphereGeometry(0.17, 20, 14), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const k = Math.floor((Math.atan2(p.getZ(i), p.getX(i)) + PI) / (PI / 3) + 0.01) % 6; tcol.set([0xe8432f, 0xffffff, 0xf2b632, 0xffffff, 0x1f6fb0, 0xffffff][k]); c.push(tcol.r, tcol.g, tcol.b); }
        g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); S0.ballon = new THREE.Mesh(g, mat(0xc8c4ba, { vertexColors: true, roughness: 0.35 })); S0.ballon.castShadow = true; root.add(S0.ballon); }
    }
    const S0 = {};
    const poser = (nom, x, y, z, yaw, col, e) => { const q = I[nom], i = q.count; if (i >= q.instanceMatrix.count) return -1; D4.position.set(x, y, z); D4.rotation.set((e && e[0]) || 0, yaw, (e && e[1]) || 0, 'YXZ'); D4.scale.setScalar(1); if (fermes && /^coupole/.test(nom)) { D4.scale.set(0.13, 2.2, 0.13); D4.position.y -= 1.2 * 2.4; } D4.updateMatrix(); q.setMatrixAt(i, D4.matrix); if (col != null) q.setColorAt(i, tcol.set(col)); q.count++; return i; };
    const TOILES = [0x1f6f9a, 0xe8604c, 0xf2b632, 0x18806a, 0xf4ead5], SERV = [0x2aa0b8, 0xe8604c, 0xf2b632, 0xf06a8a, 0x3f8f5a, 0xf4ead5, 0x7a3f8c, 0xff9a52];
    const TR = [-17, -15.4, -5.2, -3.6, 6.6, 8.2, 17.6, 19.2], SE = [[-12, 5.2], [-10.4, 5.6], [0.8, 4.6], [2.4, 4.9], [12, 5.4], [13.6, 4.8], [-20.5, 5], [22.5, 5.6], [-8, 9.4], [10.4, 9.2]];
    const yawAt = (u) => (S.dir ? S.dir(u) : S.yaw);
    /* ---------- Frange du rivage : bande posée sur le sol et sur l'eau, qui suit le bord réel de chaque côte.
       Sable humide sombre, nappe mince qui monte et se retire, dentelle d'écume irrégulière, eau peu profonde qui se fond dans le sable. ---------- */
    let frange = null;
    function poserFrange() {
      const nu = tel() ? 44 : 84, ns = 16, SH = 5, SB = -9, U1 = S.solene ? 27 : 40;
      if (!frange) {
        const g = new THREE.PlaneGeometry(1, 1, nu, ns); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
        const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { uT: { value: 0 }, uN: o.WU.uNight, uFo: o.WU.uFog, uDen: o.WU.uDen },
          vertexShader: 'attribute vec3 aS; varying vec3 vS, vW; void main(){ vS = aS; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
          fragmentShader: `uniform float uT, uN, uDen; uniform vec3 uFo; varying vec3 vS, vW;
            float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
            float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
            void main() {
              float u = vS.x + 60.0, d = vS.y, jour = 1.0 - uN * 0.84;                       // d : distance au bord, positive vers le large
              float lobe = (n2(vec2(u * 0.21, uT * 0.05)) - 0.5) * 2.6 + (n2(vec2(u * 0.8, 7.0 + uT * 0.09)) - 0.5) * 0.9 + (n2(vec2(u * 3.0, 3.0)) - 0.5) * 0.25;
              float flux = 0.75 * sin(uT * 0.62 + 2.4 * n2(vec2(u * 0.07, 1.0))), e = d + 0.95 + lobe * 0.75 + flux;   // e > 0 : derrière le front de la nappe
              vec2 q = vec2(u, d + flux * 0.6);
              q += (vec2(n2(q * 1.3 + 9.0), n2(q * 1.3 + 31.0)) - 0.5) * 0.9;
              float l = n2(q * vec2(2.2, 2.9) + vec2(uT * 0.10, -uT * 0.16)) * 0.5 + n2(q * vec2(5.6, 6.4) - uT * 0.2) * 0.32 + n2(q * 15.0) * 0.18;
              float trous = abs(l - 0.5) * 2.0;                                              // bulles : filets clairs autour de trous
              float front = smoothstep(-0.02, 0.07, e) * smoothstep(0.62, 0.06, e - (l - 0.5) * 0.9);
              float dent = smoothstep(0.0, 0.2, e) * smoothstep(3.6, 0.4, e + (l - 0.5) * 2.0) * smoothstep(0.24, 0.05, trous) * 0.8;
              float e2 = d - 3.6 + lobe * 0.9 - flux * 0.8, rang2 = smoothstep(0.0, 0.25, e2) * smoothstep(1.7, 0.2, e2 + (l - 0.5) * 2.2) * smoothstep(0.42, 0.62, l) * 0.6;
              float ec = clamp(max(front * smoothstep(0.24, 0.5, l + 0.1), max(dent, rang2)), 0.0, 1.0) * mix(1.0, 0.72, uN);
              // sable humide : bord haut en festons, plus sombre près de l'eau
              float hum = smoothstep(-2.9, -1.5, d + lobe * 0.8) * smoothstep(0.7, 0.0, d);
              vec3 c = vec3(0.17, 0.125, 0.085) * jour; float a = hum * 0.46;
              // nappe mince et eau peu profonde : le bleu commence en dégradé
              float nap = smoothstep(0.0, 0.5, e) * (1.0 - smoothstep(0.2, 4.2, d + (l - 0.5) * 1.4)); vec3 V = normalize(cameraPosition - vW); float fr = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
              vec3 pe = mix(mix(vec3(0.40, 0.36, 0.28), vec3(0.30, 0.52, 0.55), smoothstep(-0.6, 2.6, d)), vec3(0.42, 0.56, 0.68), fr * 0.4) * jour;
              float an = nap * mix(0.42, 0.82, smoothstep(-0.7, 0.2, d)); c = mix(c, pe, an / max(an + a * (1.0 - an), 0.001)); a = an + a * (1.0 - an);
              vec3 mo = mix(vec3(0.56, 0.62, 0.64), vec3(0.80, 0.82, 0.81), smoothstep(0.35, 0.65, l)) * jour; float ae = ec * 0.9;
              c = mix(c, mo, ae / max(ae + a * (1.0 - ae), 0.001)); a = ae + a * (1.0 - ae);
              float D = length(cameraPosition - vW); a *= vS.z * exp(-D * 0.006); c = mix(c, uFo, (1.0 - exp(-uDen * uDen * D * D)) * 0.6);
              if (cameraPosition.y < vW.y) a = 0.0;
              if (a < 0.004) discard; gl_FragColor = vec4(c, a); }` });
        frange = new THREE.Mesh(g, m); frange.name = 'plage-frange'; frange.renderOrder = 3; root.add(frange);
      }
      const g = frange.geometry, p = g.attributes.position, a = g.attributes.aS;
      for (let i = 0; i <= nu; i++) {
        const u = -U1 + 2 * U1 * i / nu; let s0 = 0; for (let s = 6, y0 = 1; s > -8; s -= 0.25) { const y = S.h(u, s) - S.sea; if (y <= 0) { s0 = y0 > 0 && s < 6 ? s + 0.25 * -y / Math.max(1e-4, y0 - y) : s; break; } y0 = y; }
        const bo = Math.min(1, (U1 - Math.abs(u)) / (S.solene ? 0.8 : 9)) * (S.region ? 0 : 1);
        for (let j = 0; j <= ns; j++) { const f = j / ns, s = s0 + SH + (SB - SH) * f, q = S.pt(u, s), k = j * (nu + 1) + i; p.setXYZ(k, q[0], Math.max(S.g(q[0], q[1]), S.sea) + 0.035, q[1]); a.setXYZ(k, u, s0 - s, bo * Math.min(1, j / 2, (ns - j) / 3)); }
      }
      p.needsUpdate = a.needsUpdate = true; g.computeBoundingSphere();
    }
    function installer() {
      if (!built) mobilier();
      poserFrange();
      for (const k in I) I[k].count = 0;
      const n = [4, 6, 8, 8][lod()], ns = [5, 6, 10, 10][lod()];
      for (let i = 0; i < n; i++) { const u = TR[i], s = 7.6, p = S.pt(u, s), y = S.g(p[0], p[1]), w = yawAt(u), t = Math.atan2(S.h(u, s + 0.8) - S.h(u, s - 0.8), 1.6);
        poser('cadre', p[0], y, p[1], w, null, [t]); poser('toile', p[0], y, p[1], w, TOILES[i % 5], [t]); poser('coussin', p[0] - Math.sin(w) * 0.8, y + 0.76 + 0.8 * Math.sin(t), p[1] - Math.cos(w) * 0.8, w, null, [0.58 + t]);
        if (i % 2 === 0) parasol(u + 0.8, s + 0.75, [0xe8432f, 0x1f6fb0, 0xf2b632, 0x18806a][(i / 2) % 4]); }
      for (let i = 0; i < ns; i++) { const [u, s] = SE[i], p = S.pt(u, s), t = Math.atan2(S.h(u, s + 0.8) - S.h(u, s - 0.8), 1.6); poser('serviette', p[0], S.g(p[0], p[1]) + 0.005, p[1], yawAt(u), SERV[i % 8], [t]); if (i % 2 === 0 && i < 6) parasol(u + 0.75, s + 1.5, [0xff7a45, 0x2aa0b8, 0xf06a8a][i / 2]); }
      const pl = [[-9, 8.6, 0xf7f4ec], [-8.4, 8.9, 0x2aa0b8], [15.6, 8.2, 0xf2b632]]; for (const [u, s, c] of pl) { const p = S.pt(u, s); poser('planche', p[0], S.g(p[0], p[1]) + 0.86, p[1], yawAt(u) + 0.3, c, [-PI / 2 + 0.12]); } // plantées dans le sable
      for (const k in I) { I[k].instanceMatrix.needsUpdate = true; if (I[k].instanceColor) { I[k].instanceColor.needsUpdate = true; I[k].material.needsUpdate = true; } }
      for (const q of people) { q.st = null; q.lie = false; }
      vagues.forEach((v) => { v.t0 = null; });
    }
    /** La nuit : parasols repliés autour du mât, plus d’ombre portée de plein soleil. */
    let fermes = false, grosTemps = false; // mer forte : on replie les parasols, on rentre serviettes et planches
    function nuitMaj(nuit) { if (nuit === fermes) return; fermes = nuit; installer(); for (const k in I) { I[k].castShadow = !nuit; I[k].userData.sansOmbre = nuit; if (k === 'serviette' || k === 'planche') I[k].visible = !nuit; } }
    function parasol(u, s, col) { const p = S.pt(u, s), y = S.g(p[0], p[1]), a = [0.07 * Math.sin(u), 0.06 * Math.cos(u * 2)], w = yawAt(u); poser('mat', p[0], y, p[1], w, null, a); poser('coupole0', p[0], y, p[1], w, col, a); poser('coupole1', p[0], y, p[1], w, null, a); }

    /* ---------- Troupe : rôles par ordre de priorité (les premiers existent aussi sur téléphone) ---------- */
    const ROLES = [['transat', 1, 0], ['dos', 0, 0], ['course', 1, 0], ['jeu', 1, 0], ['jeu', 0, 1], ['saut', 0, 0], ['surf', 0, 0], ['jet', 0, 0], ['sol', 1, 3], ['ventre', 1, 2],
      ['course', 0, 1], ['balle', 1, 0], ['balle', 0, 1], ['surf', 1, 1], ['transat', 0, 3], ['jeu', 1, 2], ['saut', 1, 1], ['sol', 0, 4], ['jet', 1, 1], ['cause', 1, 0], ['cause', 0, 1], ['jeu', 0, 3], ['transat', 1, 5], ['ventre', 0, 6], ['nage', 0, 0], ['dos', 1, 5]];
    let FV = 0, FL = 0, HV = 0;  // une personne différente à chaque fois (12 corps, 6 par genre)
    const effectif = () => [8, 10, 18, 26][lod()];
    function creer() {
      const i = people.length, [role, f, k] = ROLES[i], age = rr(), skin = SKINS[(i * 5 + (i >> 1)) % SKINS.length], hair = age > 0.78 ? 0xb4b0aa : SKINS.indexOf(skin) > 1 && SKINS.indexOf(skin) !== 5 ? pk([0x1e120c, 0x2a1a12, 0x3a2a20]) : pk(HAIRS);
      const c = LY.makeCharacter({ variant: f ? (role === 'transat' || role === 'ventre' || role === 'dos' || role === 'sol' ? [6, 5, 7, 4][FL++ % 4] : [10, 11, 5, 4][FV++ % 4]) : [1, 9, 2, 8, 0, 3][HV++ % 6], female: !!f, skin, top: skin, pants: skin, hair, shadow: lod() > 1, shoes: skin, lunettes: role === 'transat' && !f });
      const e = 0.94 + rr() * 0.1, l = 0.95 + rr() * 0.17; c.root.scale.set(e * l, e, e * l); c.root.rotation.order = 'YXZ'; c.root.visible = false; scene.add(c.root);
      people.push({ c, i, role, f, k, e, col: f ? SUITS[(i * 3 + 1) % SUITS.length] : SHORTS[(i * 2 + 1) % SHORTS.length], bain: f ? (i % 3 === 2 ? 2 : 3) : i % 2 ? 1 : 4, ph: rr() * 9, t: rr() * 3, x: 0, y: 0, z: 0, yaw: 0, st: null, spl: 0, seen: 0 });
    }
    const vers = (q, x, z, sp, dt) => { const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (d < 0.05) return 0; const s = Math.min(d, sp * dt); q.x += dx / d * s; q.z += dz / d * s; tourne(q, Math.atan2(dx, dz), 7, dt); return d; };
    const tourne = (q, a, k, dt) => { a -= q.yaw; q.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-k * dt)); };
    const debout = (q, dt, T, anim, sp) => { const r = q.c.root; r.rotation.set(0, q.yaw, 0, 'YXZ'); r.position.set(q.x, q.y, q.z); LY.animate(q.c, dt, anim, sp, T + q.ph, 0); if (anim === 'idle' && reposRig) reposRig(q.c, q.i, T, dt); };
    const fige = (q, kind, a) => { // allongé ou assis : posé une fois, repris quand le modèle arrive et de temps en temps (niveau de détail)
      const viv = !!(q.c.gltf && q.c.gltf.viv);
      if (!q.lie || q.viv !== viv) { q.lie = true; q.viv = viv; LY.Postures.freeze(q.c, kind, a); q.tr = q.ph % 1; }
      else if ((q.tr -= 0.016) < 0) { q.tr = 0.6; if (LY.retarget) LY.retarget(q.c); } };
    const H2 = [new V3(), new V3()];
    const mains = (q, y, z, w, kind, floor) => { // debout, mains vers une cible locale (y au-dessus du sol, z devant, w écart)
      const sy = Math.sin(q.yaw), cy = Math.cos(q.yaw); for (let i = 0; i < 2; i++) { const x = i ? w : -w; H2[i].set(q.x + x * cy + z * sy, floor + y * q.e, q.z - x * sy + z * cy); }
      LY.Postures.apply(q.c, 'etreinte', { x: q.x, z: q.z, y: 0, floor, yaw: q.yaw, H: H2, iters: 5 }); };
    const pn = (u, s) => Math.atan2(S.h(u, s + 0.8) - S.h(u, s - 0.8), 1.6);
    const PAS = {
      transat(q) { const u = TR[q.k], p = S.pt(u, 7.6), y = S.g(p[0], p[1]), w = yawAt(u); fige(q, 'transat', { x: p[0] - Math.sin(w) * 0.06, y: y + 0.41, z: p[1] - Math.cos(w) * 0.06, yaw: w, pente: pn(u, 7.6) }); },
      dos(q) { const [u, s] = SE[q.k], p = S.pt(u, s), w = yawAt(u); fige(q, 'allonge', { x: p[0], y: S.g(p[0], p[1]) + 0.13, z: p[1], yaw: w, pente: pn(u, s) }); },
      ventre(q) { const [u, s] = SE[q.k], p = S.pt(u, s), w = yawAt(u) + PI, y = S.g(p[0], p[1]), sy = Math.sin(w), cy = Math.cos(w); const h = (x, z) => new V3(p[0] + x * cy + z * sy, y + 0.06, p[1] - x * sy + z * cy); fige(q, 'allonge', { x: p[0], y: y + 0.13, z: p[1], yaw: w, spin: PI, pente: -pn(u, s), H: [h(-0.3, -0.62), h(0.3, -0.62)] }); },
      sol(q) { const [u, s] = SE[q.k], p = S.pt(u, s), y = S.g(p[0], p[1]); fige(q, 'sable', { x: p[0], y: y + 0.13, z: p[1], yaw: yawAt(u) + (q.k % 2 ? 0.25 : -0.25), floor: y, pente: pn(u, s) }); },
      course(q, dt, T) { // footing sur le sable mouillé, demi-tour au bout
        if (!q.st) { q.st = 1; q.dir = q.k ? -1 : 1; q.u = q.k ? 14 : -8; const p = S.pt(q.u, 1.4); q.x = p[0]; q.z = p[1]; }
        const sp = q.k ? 3.4 : 3.9; q.u += q.dir * sp * dt; if (q.u > 27) q.dir = -1; if (q.u < -27) q.dir = 1; const p = S.pt(q.u + q.dir * 1.2, 1.4 + (q.dir > 0 ? 0.6 : -0.4)); vers(q, p[0], p[1], sp, dt); q.y = S.g(q.x, q.z);
        if (q.y < S.sea + 0.04 && (q.spl -= dt) < 0) { q.spl = 0.36; splash(q.x, S.sea, q.z, 0.18); } debout(q, dt, T, 'move', sp); },
      jeu(q, dt, T) { // ronde qui s'éclabousse, de l'eau à mi-cuisse
        const u0 = 6, s0 = S.fond(u0, 0.62), a = q.k * PI / 2 + 0.6, p0 = S.pt(u0, s0), r = 1.15; q.x = p0[0] + Math.cos(a) * r; q.z = p0[1] + Math.sin(a) * r; q.yaw = Math.atan2(p0[0] - q.x, p0[1] - q.z) + 0.35 * Math.sin(T * 0.7 + q.ph); q.y = S.g(q.x, q.z);
        const c = (T * 0.55 + q.k * 0.27) % 1, up = c < 0.35 ? Math.sin(c / 0.35 * PI) : 0, hop = Math.max(0, Math.sin(T * 2.1 + q.ph * 3)) * 0.05; q.y += hop; debout(q, dt, T, 'idle', 0);
        if (c < 0.35) { mains(q, 0.72 + up * 0.75, 0.42 + 0.2 * up, 0.2 + 0.12 * up, 0, q.y); if (!q.jet && c > 0.08) { q.jet = 1; const fx = Math.sin(q.yaw), fz = Math.cos(q.yaw); for (let k = 0; k < (tel() ? 4 : 9); k++) emit(q.x + fx * 0.5, S.sea + 0.12, q.z + fz * 0.5, fx * (1.4 + rr() * 1.6) + (rr() - 0.5) * 1.2, 1.8 + rr() * 2, fz * (1.4 + rr() * 1.6) + (rr() - 0.5) * 1.2, 0.014 + rr() * 0.022, 0.75, false); } }
        else { q.jet = 0; mains(q, 0.86 + 0.05 * Math.sin(T * 3 + q.ph), 0.3, 0.34, 0, q.y); } },
      balle(q, dt, T) { const u = q.k ? -7.2 : -12.2, p = S.pt(u, 2.9), o2 = S.pt(q.k ? -12.2 : -7.2, 2.9), c = (T / 1.3 + 2) % 2, e = c - (q.k ? 1 : 0); q.x = p[0]; q.z = p[1]; q.y = S.g(q.x, q.z); q.yaw = Math.atan2(o2[0] - q.x, o2[1] - q.z); debout(q, dt, T, 'idle', 0);
        const d = Math.min(Math.abs(((e % 2) + 2) % 2), Math.abs((((e - 2) % 2) + 2) % 2 - 2)), k = Math.exp(-d * d * 18); mains(q, 1.12 + 0.62 * k, 0.4 + 0.06 * k, 0.24, 0, q.y);
        if (!q.k) { const A = p, B = o2, f = c < 1 ? c : 2 - c, w = c < 1 ? c : c - 1, ya = q.y + 1.95; S0.ballon.position.set(A[0] + (B[0] - A[0]) * (0.1 + 0.8 * f), ya + 6.6 * 0.5 * w * (1 - w), A[1] + (B[1] - A[1]) * (0.1 + 0.8 * f)); S0.ballon.rotation.set(T * 4, T, 0); } },
      saut(q, dt, T) { // course, bond dans l'eau, retour à pied
        const u = q.k ? 14 : -1.5; q.t -= dt;
        if (!q.st) { q.st = 'attend'; const p = S.pt(u, 5.6); q.x = p[0]; q.z = p[1]; q.yaw = yawAt(u); q.t = q.k * 4; }
        if (q.st === 'attend') { q.y = S.g(q.x, q.z); tourne(q, yawAt(u), 5, dt); debout(q, dt, T, 'idle', 0); if (q.t < 0) q.st = 'court'; }
        else if (q.st === 'court') { const p = S.pt(u, S.fond(u, 0.45)), d = vers(q, p[0], p[1], q.y < S.sea ? 2.9 : 4.4, dt); q.y = S.g(q.x, q.z); if (q.y < S.sea && (q.spl -= dt) < 0) { q.spl = 0.22; splash(q.x, S.sea, q.z, 0.4); } debout(q, dt, T, 'move', 4.4); if (d < 0.3) { q.st = 'air'; q.vy = 3.9; } }
        else if (q.st === 'air') { q.vy -= 9.8 * dt; q.y += q.vy * dt; q.x += Math.sin(q.yaw) * 3 * dt; q.z += Math.cos(q.yaw) * 3 * dt; debout(q, dt, T, 'air', 3); const k = q.k ? 0.5 : 1; mains3(q, k); if (q.vy < 0 && q.y < S.sea - 0.55) { splash(q.x, S.sea, q.z, 1.7); q.st = 'dessous'; q.t = 0.7; } }
        else if (q.st === 'dessous') { q.y = S.sea - 1.15; debout(q, dt, T, 'idle', 0); if (q.t < 0) { splash(q.x, S.sea, q.z, 0.5); q.st = 'rentre'; } }
        else { const p = S.pt(u, 5.6), d = vers(q, p[0], p[1], q.y < S.sea ? 1.1 : 1.6, dt); q.y = Math.max(S.g(q.x, q.z), S.sea - 1.15); if (q.y < S.sea && (q.spl -= dt) < 0) { q.spl = 0.6; splash(q.x, S.sea, q.z, 0.14); } debout(q, dt, T, 'move', 1.3); if (d < 0.1) { q.st = 'attend'; q.t = 1.5 + rr() * 3; } } },
      cause(q, dt, T) { const p = S.pt(17 + q.k * 1.0, 3.4 + q.k * 0.25), o2 = S.pt(17 + (1 - q.k), 3.4); q.x = p[0]; q.z = p[1]; q.y = S.g(q.x, q.z); q.yaw = Math.atan2(o2[0] - q.x, o2[1] - q.z) - 0.2; debout(q, dt, T, (T * 0.16 + q.k * 0.5) % 1 < 0.5 ? 'wipe' : 'idle', 0); },
      nage(q, dt, T) { if (!q.st) { q.st = 1; q.dir = 1; const p = S.pt(2, S.fond(2, 1.7)); q.x = p[0]; q.z = p[1]; } const u = q.dir > 0 ? 24 : 0, p = S.pt(u, S.fond(u, 1.7) - 1); if (vers(q, p[0], p[1], 1.6, dt) < 0.4) q.dir *= -1; const r = q.c.root; r.rotation.set(1.42, q.yaw, 0, 'YXZ'); r.position.set(q.x - Math.sin(q.yaw) * 0.85, S.sea - 0.2, q.z - Math.cos(q.yaw) * 0.85);
        LY.animate(q.c, dt, 'idle', 0, T); swimRig(q.c, T, 1, true); if ((q.spl -= dt) < 0) { q.spl = 0.5; splash(q.x + Math.sin(q.yaw) * 0.6, S.sea, q.z + Math.cos(q.yaw) * 0.6, 0.2); } },
      surf(q, dt, T) { surfer(q, dt, T); }, jet(q, dt, T) { jetski(q, dt, T); }
    };
    const mains3 = (q, k) => { const sy = Math.sin(q.yaw), cy = Math.cos(q.yaw); for (let i = 0; i < 2; i++) { const x = i ? 0.55 : -0.55; H2[i].set(q.x + x * cy + 0.15 * sy, q.y + 1.5 + 0.35 * k, q.z - x * sy + 0.15 * cy); } LY.Postures.apply(q.c, 'etreinte', { keepHip: true, H: H2, iters: 5 }); };

    /* ---------- Vagues : longue houle qui se cabre, déferle de proche en proche et meurt au bord ---------- */
    const vagues = [], DUR = 12.5, VL = 27, AMP = 1.55;
    const prof = (d) => (d > 0 ? Math.exp(-d * d / 1.35) : Math.exp(-d * d / 9.5)) , bout = (u) => { const k = Math.max(0, 1 - Math.pow(Math.abs(u) / (VL / 2), 3)); return k * k * (3 - 2 * k); };
    function vague() {
      const nu = tel() ? 36 : 72, nd = tel() ? 20 : 36, g = new THREE.PlaneGeometry(1, 1, nu, nd), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = p.getX(i) * VL, f = p.getY(i) * 2, d = (f > 0 ? 3.4 * f * f : -8.5 * f * f), h = prof(d) * bout(u); p.setXYZ(i, u, h, d + 0.5 * h * h * h); }
      g.computeVertexNormals();
      const U = { uB: { value: 0 }, uK: { value: 0 }, uT: { value: 0 }, uN: o.WU.uNight }, m = new THREE.MeshPhongMaterial({ color: 0x1b6f8c, specular: 0x9fc4d0, shininess: 70, transparent: true, depthWrite: false, side: THREE.DoubleSide });
      m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
        const BR = `float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
          float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
          float casse(float x) { return smoothstep(uB + 0.7, uB - 3.2, x); }\n`;
        sh.vertexShader = 'uniform float uB, uT; varying vec3 vL; varying float vH;\n' + BR + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          vL = position; vH = position.y; float cb = casse(position.x);   // partie déferlée : rouleau d'écume plus bas, bosselé
          transformed.y *= 1.0 - 0.46 * cb * smoothstep(uB, uB - 9.0, position.x);
          transformed.y += cb * position.y * 0.34 * (n2(position.xz * 1.7 + vec2(0.0, -uT * 1.9)) - 0.35);
          transformed.z += cb * position.y * 0.9 * (n2(vec2(position.x * 0.9, uT * 0.8)) - 0.2);
          transformed.y *= 0.93 + 0.12 * n2(vec2(position.x * 0.35, uB * 0.1));`);
        sh.fragmentShader = 'uniform float uB, uK, uT, uN; varying vec3 vL; varying float vH;\n' + BR + sh.fragmentShader.replace('#include <dithering_fragment>', `
          { vec2 q = vL.xz; float n = n2(q * vec2(1.3, 1.9) + vec2(0.0, -uT * 1.6)) * 0.5 + n2(q * 4.1 + vec2(uT * 0.5, -uT * 2.4)) * 0.3 + n2(q * 11.0 + vec2(-uT, -uT * 3.0)) * 0.2;
            float dent = casse(vL.x + (n - 0.5) * 2.6), av = smoothstep(0.03, 0.42, vH + (n - 0.5) * 0.5);
            float dos = smoothstep(-7.5, -0.6, vL.z + (n - 0.5) * 3.0), rou = dent * (vL.z > -0.6 ? av : dos * smoothstep(0.40, 0.58, n + dos * 0.16));  // rouleau devant, dentelle derrière
            float cr = smoothstep(0.80, 1.0, vH) * smoothstep(0.46, 0.62, n), fil = smoothstep(0.60, 0.66, n) * 0.35 * smoothstep(0.2, 0.7, vH);
            float ec = clamp(max(rou, max(cr, fil)), 0.0, 1.0), jour = 1.0 - uN * 0.82;
            gl_FragColor.rgb += vec3(0.04, 0.17, 0.15) * smoothstep(0.35, 0.95, vH) * (1.0 - dent) * jour;   // lumière à travers la lèvre
            vec3 mou = mix(vec3(0.52, 0.68, 0.76), vec3(0.95, 0.975, 0.98), smoothstep(0.28, 0.66, n + vH * 0.22)) * jour;
            gl_FragColor.rgb = mix(gl_FragColor.rgb, mou, ec * 0.94);
            gl_FragColor.a = uK * max(ec, smoothstep(0.02, 0.34, vH) * 0.92 * (1.0 - dent * 0.55)); }
          #include <dithering_fragment>`); };
      const me = new THREE.Mesh(g, m); me.name = 'vague'; me.renderOrder = 2; me.frustumCulled = false; root.add(me);
      const v = { me, U, t0: null, n: vagues.length }; vagues.push(v); return v;
    }
    // la météo commande la mer : beau temps 1,5 m, mer formée 3 m, ouragan 5 m ; plus larges, plus rapprochées, elles naissent plus au large
    let houle = 0, phase = 0; const PH = [0, 0.5, 0.25, 0.75, 0.62], DU = [0, 0, 24, -20, 6];
    const lis = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    function vaguesMaj(dt, T) {
      const mer = LY.mer || 0; houle += (mer - houle) * Math.min(1, dt * 0.4); phase += dt / DUR * (1 + 0.35 * houle);
      const base = tel() ? 1 : 2, n = base + (houle > 0.3 ? (tel() ? 2 : 3) : 0); while (vagues.length < n) vague();
      for (const v of vagues) {
        const gros = Math.pow(Math.max(0, Math.min(1, (houle - 0.3) / 0.7)), 2.5), sup = v.n < base ? 1 : lis(0.3, 0.6, houle), large = 34 + 46 * gros;
        const k = ((phase + PH[tel() ? [0, 2, 4][v.n] : v.n]) % 1), u0 = (S.solene ? -15 : -14) + (v.n < base ? 0 : DU[v.n]), s1 = S.fond(u0, 0.5) - 3 + 2.5 * gros, s0 = s1 - large, s = s0 + (s1 - s0) * k, p = S.pt(u0, 0), ok = !S.lac && sup > 0.01;
        v.me.visible = ok; if (!ok) continue; v.k = k; v.a = AMP * (1 + 2.3 * gros) * sup * Math.min(1, k / 0.22) * Math.min(1, (1 - k) / 0.16); const c = k > 0.94 ? (1 - k) / 0.06 : 1;
        v.b = -VL / 2 + 2 + (VL - 9) * Math.max(0, (k - 0.16) / 0.8); v.x = p[0] - S.nx * s; v.z = p[1] - S.nz * s; v.yaw = S.yaw + PI; // +z local = vers la terre
        v.me.position.set(v.x, S.sea - 0.02, v.z); v.me.rotation.y = v.yaw; v.me.scale.set(1 + 1.1 * gros, Math.max(0.02, v.a), 1 + 1.3 * gros); v.U.uB.value = v.b; v.U.uK.value = Math.min(1, k / 0.1) * c * Math.min(1, sup * 2); v.U.uT.value = T;
        if (k > 0.2 && k < 0.95 && Math.random() < dt * (tel() ? 8 : 22) * (1 + 2 * gros)) { const w = v.b - 0.6 - Math.random() * 3, q = v.me.localToWorld(D4.position.set(w, 0.8, 0.8)); emit(q.x, q.y, q.z, -S.nx * 2, 1.2 + Math.random(), -S.nz * 2, 0.04 + Math.random() * 0.07, 0.6, false); }
      }
    }
    const eul = new THREE.Euler(0, 0, 0, 'YXZ'), q4 = new THREE.Quaternion(), vq = new V3();
    function surfer(q, dt, T) {
      const v = vagues[q.k]; if (!v || S.lac) { q.c.root.visible = false; if (q.pl) q.pl.visible = false; return; }
      if (!q.pl) { q.pl = new THREE.Mesh(planche(), mat([0xc6c2b8, 0xf2b632][q.k], { roughness: 0.22 })); q.pl.castShadow = true; q.pl.rotation.order = 'YXZ'; root.add(q.pl); }
      q.pl.visible = true; const k = v.k, monte = k > 0.17 && k < 0.93, pl = q.pl;
      if (monte) { // debout sur la face, juste devant le déferlement
        const w = v.b + 2.1 + 0.6 * Math.sin(T * 1.3), d = 0.72 + 0.22 * Math.sin(T * 1.7 + 1), h = prof(d) * bout(w), p = v.me.localToWorld(vq.set(w, h, d + 0.5 * h * h * h));
        const yb = v.yaw + PI / 2 - 0.45 + 0.22 * Math.sin(T * 1.7 + 2.4); // file le long de la vague
        pl.position.set(p.x, p.y + 0.05, p.z); pl.rotation.set(0.05, yb, -0.32 - 0.1 * Math.sin(T * 1.7)); pl.updateMatrixWorld(true);
        q.yaw = yb - PI / 2 + 0.25; const W3 = (x, y, z) => pl.localToWorld(new V3(x, y, z));
        const F = [W3(-0.02, 0.13, 0.42), W3(0.02, 0.13, -0.4)], b = 0.08 * Math.sin(T * 2.3), hp = W3(0, 0.74 + b * 0.5, 0.02), sy = Math.sin(q.yaw), cy = Math.cos(q.yaw), H = [-1, 1].map((sx) => new V3(hp.x + sx * 0.62 * cy + 0.22 * sy, hp.y + 0.42 + sx * b, hp.z - sx * 0.62 * sy + 0.22 * cy));
        if (F[0].distanceTo(H[0]) > F[1].distanceTo(H[0])) F.reverse();
        LY.animate(q.c, 0.3, 'sit', 0, 0, 0); LY.Postures.apply(q.c, 'surf', { x: hp.x, y: hp.y, z: hp.z, yaw: q.yaw, H, F, iters: 8 });
        if ((q.spl -= dt) < 0) { q.spl = 0.12; const a = pl.localToWorld(vq.set(0, 0, -1)); emit(a.x, a.y, a.z, -Math.sin(yb) * 1.5, 1.4, -Math.cos(yb) * 1.5, 0.09, 0.5, false); }
        q.k0 = 1;
      } else { // à plat ventre, rame vers le large
        const kk = k < 0.17 ? k + 1 : k, f = (kk - 0.93) / 0.24, u0 = -15 + v.b, s1 = S.fond(-14, 0.5) - 3, s = s1 - 34 * f, p = S.pt(Math.max(-28, -14 - 15 * (0.4 - f * 0.4)), s), yb = f > 0.75 ? S.yaw + PI * Math.min(1, (f - 0.75) / 0.2) : S.yaw; void u0;
        const y = S.sea + 0.03 + 0.05 * Math.sin(T * 1.5); pl.position.set(p[0], y, p[1]); pl.rotation.set(-0.03, yb, 0); pl.updateMatrixWorld(true);
        const a = T * 3.4, H = [-1, 1].map((sx, i) => pl.localToWorld(new V3(sx * 0.42, 0.05 + 0.22 * Math.sin(a + i * PI), 0.62 + 0.34 * Math.cos(a + i * PI))));
        LY.animate(q.c, 0.3, 'idle', 0, 0, 0); LY.Postures.apply(q.c, 'allonge', { x: p[0] - Math.sin(yb) * 0.2, y: y + 0.17, z: p[1] - Math.cos(yb) * 0.2, yaw: yb + PI, spin: PI, H, iters: 6 });
      }
    }
    function jetski(q, dt, T) {
      if (S.lac) { q.c.root.visible = false; if (q.js) q.js.root.visible = false; return; }
      if (!q.js) { q.js = build(Object.assign({}, SPECS.jetski, { id: 'jetski', col: [0xd8432f, 0x1f6fb0][q.k] })); root.add(q.js.root); }
      const a = -T * 0.36 + q.k * PI, u = (S.solene ? -66 : 4) + 30 * Math.cos(a) * (1 + 0.12 * Math.sin(T * 0.21)), s = S.fond(4, 2) - (S.solene ? 24 : 46) + 13 * Math.sin(a * 2) * 0.8, b = a - 0.02, u2 = (S.solene ? -66 : 4) + 30 * Math.cos(b) * (1 + 0.12 * Math.sin(T * 0.21)), s2 = S.fond(4, 2) - (S.solene ? 24 : 46) + 13 * Math.sin(b * 2) * 0.8;
      const P1 = [S.x + S.nz * u - S.nx * s, S.z - S.nx * u - S.nz * s], P2 = [S.x + S.nz * u2 - S.nx * s2, S.z - S.nx * u2 - S.nz * s2], yaw = Math.atan2(P2[0] - P1[0], P2[1] - P1[1]), r = q.js.root;
      let vr = yaw - (q.y0 == null ? yaw : q.y0); vr = Math.atan2(Math.sin(vr), Math.cos(vr)) / Math.max(dt, 0.005); q.y0 = yaw; q.rl = (q.rl || 0) + (Math.max(-0.35, Math.min(0.35, -vr * 0.35)) - (q.rl || 0)) * Math.min(1, dt * 4);
      r.visible = true; r.rotation.order = 'YXZ'; r.position.set(P1[0], S.sea + 0.06 + 0.09 * Math.sin(T * 3.1 + q.k), P1[1]); r.rotation.set(-0.1 + 0.05 * Math.sin(T * 3.1 + 1), yaw, q.rl); r.updateMatrixWorld(true);
      const L = (x, y, z) => r.localToWorld(new V3(x, y, z)), hp = L(0, 0.92, -0.32), H = [L(-0.27, 1.0, 0.42), L(0.27, 1.0, 0.42)], F = [L(-0.33, 0.36, 0.05), L(0.33, 0.36, 0.05)];
      LY.animate(q.c, 0.3, 'drive', 0, 0, 0); LY.Postures.apply(q.c, 'moto', { x: hp.x, y: hp.y, z: hp.z, yaw, H, F, iters: 8 });
      if ((q.spl -= dt) < 0) { q.spl = tel() ? 0.09 : 0.035; const p = L((Math.random() - 0.5) * 0.4, 0.1, -1.4); emit(p.x, p.y, p.z, -Math.sin(yaw) * 2.5 + (Math.random() - 0.5) * 2, 2 + Math.random() * 1.8, -Math.cos(yaw) * 2.5 + (Math.random() - 0.5) * 2, 0.035 + Math.random() * 0.07, 0.7, false); const w = L((Math.random() - 0.5) * 0.7, 0, -1.6); emit(w.x, S.sea + 0.03, w.z, 0, 0, 0, 0.5, 1.8, true); }
    }

    /* ---------- Mise à jour ---------- */
    const NUIT = { sol: 1, cause: 1, course: 1 }, dv = new V3();
    // mer formée : chacun plie bagage, hors du regard du joueur ; tout le monde revient quand elle se calme
    const rentre = (q) => {
      const veut = houle > 0.35 ? true : houle < 0.25 ? false : !!q.parti; if (veut === !!q.parti) return q.parti;
      const r = q.c.root.position; dv.set(r.x, r.y, r.z).sub(camera.position); const l = dv.length(), dehors = l > 90 || dv.dot(camera.getWorldDirection(D4.position)) < l * 0.35;
      if (dehors || q.parti === undefined) q.parti = veut; return q.parti;
    };
    function update(dt, T) {
      if (!LY.Postures || !LY.animate) return;
      const c = camera.position; tSite -= dt;
      const cle = (ly10.active ? 'L' : 'T') + (P.ship ? 'V' : ''), far = S && Math.hypot(c.x - S.x, c.z - S.z) > (S.lac ? 175 : 165);
      if (S && (S.cle !== cle || far)) S = null;
      if (!S && tSite < 0 && Math.hypot(c.x - tried.x, c.z - tried.z) > 15) { tSite = 0.8; tried.copy(c); S = chercher(); if (S) { S.cle = cle; installer(); } }
      if (!S && tSite < -3) tried.x = 1e9;
      root.visible = !!S; api.actif = !!S;
      if (!S) { for (const q of people) q.c.root.visible = false; return; }
      if (people.length < Math.min(effectif(), ROLES.length) && (cree -= dt) < 0) { cree = 0.03; creer(); }
      const nuit = o.WU.uNight.value > 0.55, d = Math.min(dt, 0.1); if (frange) frange.material.uniforms.uT.value = T; vaguesMaj(d, T); grosTemps = houle > (grosTemps ? 0.25 : 0.35); nuitMaj(nuit || grosTemps); let veille = 0;
      for (const q of people) {
        const vu = q.i < effectif() && !rentre(q) && !(nuit && (!NUIT[q.role] || veille++ > 2)); if (!!q.nuit !== nuit) { q.nuit = nuit; q.c.root.traverse((m) => { if (m.isMesh) { if (m.userData.ombJ === undefined) m.userData.ombJ = m.castShadow; m.castShadow = !nuit && m.userData.ombJ; } }); } q.c.root.visible = vu; if (q.pl) q.pl.visible = vu; if (q.js) q.js.root.visible = vu; if (!vu) continue;
        const viv = q.c.gltf && q.c.gltf.viv; if (viv && q.suit !== viv) { q.suit = viv; LY.maillot(q.c, q.col, q.bain); } else if (!viv && q.c.gltf && !q.suit0) { q.suit0 = 1; LY.maillot(q.c, q.col, q.bain); }
        PAS[q.role](q, d, T);
      }
      S0.ballon.visible = !nuit && houle < 0.35 && people.length > 12;
    }
    const api = { update, people, vagues, actif: false, get S() { return S; }, reset() { S = null; tried.x = 1e9; tSite = 0; } };
    return api;
  };
})();
