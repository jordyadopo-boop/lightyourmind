/* LY10 — La ville vue du ciel (étape 16 quater bis / ter)
   Métropole lointaine (tours à fenêtres en shader, instanciées), autoroutes aux phares animés,
   plage et parasols, îles de la baie, grande roue, nuages chauds, nappes de lumière nocturnes,
   sillage de l'hydravion, caméra cinématique de poursuite et mode drone / photo.
   Déterministe (LCG), palette chaude, détails selon LY.gfx.lod. */
(function () {
  'use strict';
  LY.makeCiel = function (ctx) {
    const { scene, W, P, camera, life, avia, isTouch } = ctx;
    const V3 = THREE.Vector3, PI = Math.PI;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const LOD = clamp((LY.gfx && LY.gfx.lod) | 0, 0, 3);
    const QZ = W.quayZ;
    let seed = 77123; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const CG = new THREE.Group(); CG.name = 'ciel'; scene.add(CG);
    const st = { night: 0, t: 0, drone: false, cine: false, wheelA: 0, towers: 0, lanes: 0, clouds: 0, umbrellas: 0 };
    const shared = { uNight: { value: 0 }, uT: { value: 0 }, uFog: { value: LY.FOG }, uDen: { value: scene.fog ? scene.fog.density : 0.0036 } };

    /* ---------- Tours : un seul InstancedMesh, fenêtres calculées dans le shader ---------- */
    // matériaux de vraie ville : bétons, pierre claire, enduit blanc, brique, bronze, aluminium
    const COLS = [0xb9b7b2, 0x9a9b9c, 0xd8d3c8, 0xe6e4df, 0xc9b79c, 0x8f5a47, 0xa8705a, 0x6d6a68, 0x7d858c, 0xcfc6b4, 0x5a4a40, 0xaeb6bb];
    const NT = [350, 800, 1500, 2600][LOD];
    const towerMat = new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: 'attribute vec3 aCol; attribute vec2 aInfo; varying vec3 vC, vW; varying vec2 vI; varying vec3 vN;'
        + 'void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position,1.); vW = w.xyz; vC = aCol; vI = aInfo; vN = normalize(mat3(modelMatrix*instanceMatrix)*normal);'
        + ' gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'uniform float uNight, uDen; uniform vec3 uFog; varying vec3 vC, vW, vN; varying vec2 vI;'
        + 'float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }'
        // graine entière par tour, arrondie ici : interpolée, elle variait d'un pixel à l'autre et criblait les vitres de points
        + 'void main(){ float sd = floor(vI.x+0.5)*0.01; vec3 L = normalize(vec3(-0.5,0.5,0.86)); float nl = max(dot(normalize(vN),L),0.);'
        + ' vec3 col = vC*(vec3(1.25,1.14,0.96)*nl + vec3(0.42,0.5,0.62)); float roof = step(0.9, vN.y);'
        // style par tour : largeur des baies, teinte du verre, pas des corniches ; soubassement sombre, corniche haute
        + ' float sty = fract(sd*0.713), fam = fract(sd*3.37+0.21), rub = step(0.45,fam)*step(fam,0.68), mr = step(0.68,fam), ww = mix(mix(0.22, 0.4, sty), 0.045, max(rub,mr)), tf = vI.y - vW.y, bas = mix(0.3, 0.1, mr), hau = mix(0.82, 0.95, mr);'
        // trois familles : fenêtres percées, bandeaux filants, mur-rideau de verre
        + ' vec2 g = vec2((abs(vN.x)>0.5 ? vW.z : vW.x)*0.33, vW.y*0.29); vec2 id = floor(g), f = fract(g), fw = fwidth(g)*0.7;'
        + ' float wx = smoothstep(ww-fw.x, ww+fw.x, f.x)*(1.-smoothstep(1.-ww-fw.x, 1.-ww+fw.x, f.x));'
        + ' float wy = smoothstep(bas-fw.y, bas+fw.y, f.y)*(1.-smoothstep(hau-fw.y, hau+fw.y, f.y));'
        + ' float win = (1.-roof)*wx*wy*step(4.5, vW.y)*step(1.6, tf)*(1.-mix(0.6,0.15,mr)*clamp(max(fw.x,fw.y)*2.-0.6,0.,1.));'
        + ' float cor = (1.-roof)*(1.-step(1.2, tf)*(1.-step(0.82, fract(vW.y/(3.45*(4.+floor(sty*4.)))))));'
        + ' col *= mix(1., 0.82, cor) * mix(0.72, 1., smoothstep(0., 4.5, vW.y)) * (0.92 + 0.16*hh(vec2(sd, floor(vW.y/14.))));'
        // la nuit : quatre vitres sur dix allumées, chacune à sa force ; plafond plus clair que le bas, meneau et rideaux de près
        + ' float lit = step(0.6, hh(id+sd*37.)), warm = hh(id*1.7+3.+sd), fo = hh(id*2.3+11.+sd), pres = 1.-clamp(max(fw.x,fw.y)*5.,0.,1.);'
        + ' vec2 q = vec2((f.x-ww)/(1.-2.*ww), (f.y-bas)/(hau-bas));'
        + ' float men = 1.-pres*0.85*(1.-smoothstep(0.02, 0.05, abs(q.x-0.5))), rid = 1.-pres*0.55*step(0.45, fo)*step(q.x, 0.12+0.3*warm);'
        + ' float piece = (0.16+0.5*fo*fo)*mix(1., 0.55+0.75*smoothstep(0., 1., q.y), pres)*men*rid;'
        + ' vec3 lamp = mix(vec3(1.,0.58,0.26), vec3(1.,0.84,0.6), warm); lamp = mix(lamp, vec3(0.6,0.75,1.), step(0.93, warm));'
        + ' vec3 V = normalize(vW-cameraPosition), R = reflect(V, normalize(vN)); float fr = 0.12+0.88*pow(1.-abs(dot(V,normalize(vN))),4.);'
        // vitres de jour : verre sombre qui renvoie le ciel, stores clairs par endroits
        + ' vec3 sky = mix(vec3(0.55,0.66,0.76), vec3(0.16,0.34,0.62), clamp(R.y*1.6+0.1,0.,1.)), gl = mix(vec3(0.03,0.04,0.05), sky, clamp(fr+mr*0.32+0.1*hh(id+sd),0.,1.)); gl = mix(gl, vec3(0.42,0.41,0.38), (1.-mr)*step(0.8,hh(id*3.1+sd))*0.6);'
        + ' col = mix(col, gl, win*(1.-uNight)*0.92);'
        + ' vec3 mur = vC*mix(vec3(0.1,0.115,0.16), vec3(0.3,0.21,0.13), exp(-max(vW.y,0.)/9.)); col = mix(mix(col, mur, uNight), mix(vec3(0.012,0.016,0.028), lamp*piece, lit), win*uNight);'
        + ' col += roof*uNight*vec3(0.5,0.1,0.05)*step(0.985,hh(vec2(sd*91.,1.)));'
        + ' float dd = length(cameraPosition-vW); float fg = 1.-exp(-uDen*uDen*dd*dd);'
        + ' gl_FragColor = vec4(mix(col, uFog*mix(1.,0.18,uNight), fg), 1.); }'
    });
    towerMat.extensions = { derivatives: true };
    function buildTowers() {
      const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); { const I = Array.from(g.index.array); I.splice(18, 6); g.setIndex(I); g.clearGroups(); }  // sans la face du dessous (jamais vue)
      const im = new THREE.InstancedMesh(g, towerMat, NT); im.frustumCulled = false;
      const aCol = new Float32Array(NT * 3), aInfo = new Float32Array(NT * 2), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
      const DT = { x: 360, z: -430 }; // centre-ville
      let n = 0;
      for (let i = 0; i < NT * 3 && n < NT; i++) {
        const x = -480 + rnd() * 1900, z = -1500 + rnd() * 1520;
        if (x > -520 && x < 160 && z > -170) continue; // la ville jouable
        if (z > QZ - 14) continue;                      // pas dans l'eau
        const dc = Math.hypot(x - DT.x, z - DT.z), core = Math.exp(-dc / 330);
        if (rnd() > 0.28 + core * 0.8) continue;
        const gx = Math.round(x / 38) * 38, gz = Math.round(z / 38) * 38; // trame de rues
        const h = (10 + rnd() * 30 + core * (30 + rnd() * 190)) * (rnd() < 0.08 ? 1.5 : 1);
        const sx = 12 + rnd() * 18, sz = 12 + rnd() * 18;
        q.setFromEuler(new THREE.Euler(0, 0, 0));
        m.compose(new V3(gx, -0.2, gz), q, new V3(sx, h, sz)); im.setMatrixAt(n, m);
        c.setHex(COLS[(rnd() * COLS.length) | 0]).convertSRGBToLinear().multiplyScalar(0.8 + rnd() * 0.3);
        aCol.set([c.r, c.g, c.b], n * 3); aInfo.set([Math.floor(rnd() * 900), h], n * 2); n++;
      }
      im.count = n; st.towers = n;
      g.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 3)); g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(aInfo, 2));
      CG.add(im);
    }
    buildTowers();

    /* ---------- Sol des quartiers lointains + nappes de lumière ---------- */
    function ground() {
      const mat = new THREE.MeshBasicMaterial({ color: 0x3a2218, fog: true });
      const a = new THREE.Mesh(new THREE.PlaneGeometry(2400, 1500), mat); a.rotation.x = -PI / 2; a.position.set(740, -0.35, -(1500 / 2) + QZ - 14); CG.add(a);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(700, 1400), mat); b.rotation.x = -PI / 2; b.position.set(-830, -0.35, -(700) + 40); CG.add(b);
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
      const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,190,110,.9)'); gr.addColorStop(0.5, 'rgba(255,140,60,.28)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(cv);
      st.glow = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false });
      const pools = [[360, -430, 520], [120, -700, 360], [620, -250, 380], [900, -640, 420], [-250, -420, 380], [520, -900, 400]];
      for (const p of pools) { const m = new THREE.Mesh(new THREE.PlaneGeometry(p[2] * 1.8, p[2] * 1.8), st.glow); m.rotation.x = -PI / 2; m.position.set(p[0], 1.5, p[1]); m.renderOrder = 4; CG.add(m); }
    }
    ground();

    /* ---------- Autoroutes : rubans avec phares animés dans le shader ---------- */
    const roadMat = new THREE.ShaderMaterial({
      uniforms: shared, transparent: false,
      vertexShader: 'attribute vec2 aUv; varying vec2 vU; varying vec3 vW; void main(){ vU = aUv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'uniform float uNight, uT, uDen; uniform vec3 uFog; varying vec2 vU; varying vec3 vW;'
        + 'float hh(float p){ return fract(sin(p*127.1)*43758.5453); }'
        + 'void main(){ vec3 col = vec3(0.16,0.1,0.08); float lane = step(0.5, vU.x); float x = abs(vU.x-0.5)*2.;'
        + ' col += 0.35*smoothstep(0.04,0.0,abs(x-0.02)); col += 0.18*smoothstep(0.03,0.0,abs(x-0.97)); col = mix(col, col*0.35, uNight*0.6);'
        + ' float s = vU.y*0.9 + (lane>0.5 ? -uT*14. : uT*11.); float cell = floor(s/7.), fr = fract(s/7.);'
        + ' float on = step(0.45, hh(cell+lane*13.)); float car = on*smoothstep(0.0,0.1,fr)*smoothstep(0.34,0.2,fr);'
        + ' vec3 lamp = lane>0.5 ? vec3(1.,0.86,0.58) : vec3(1.,0.28,0.16);'
        + ' col += lamp*car*(0.18+uNight*1.5)*step(0.12,x)*step(x,0.9);'
        + ' float dd = length(cameraPosition-vW); float fg = 1.-exp(-uDen*uDen*dd*dd);'
        + ' gl_FragColor = vec4(mix(col, uFog*mix(1.,0.18,uNight), fg), 1.); }'
    });
    function ribbon(pts, w, y) {
      const P3 = [], U = [], I = []; let len = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
        if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        P3.push(pts[i][0] - nx, y, pts[i][1] - nz, pts[i][0] + nx, y, pts[i][1] + nz); U.push(0, len, 1, len);
        if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
      return g;
    }
    function highways() {
      const L = [
        { p: [[-520, -190], [-200, -260], [160, -330], [520, -430], [900, -470], [1380, -520]], y: 7 },
        { p: [[160, 40], [260, -120], [330, -300], [360, -480], [380, -800], [420, -1480]], y: 9 },
        { p: [[-520, -620], [-100, -640], [300, -700], [700, -690], [1380, -760]], y: 6 },
        { p: [[160, 46], [500, 46], [900, 40], [1380, 44]], y: 4 },
        { p: [[620, 40], [640, -200], [700, -520], [760, -900], [840, -1480]], y: 8 },
        { p: [[-520, -400], [-300, -700], [-120, -1000], [60, -1480]], y: 8 }
      ].slice(0, [3, 4, 6, 6][LOD]);
      const geos = [];
      for (const l of L) {
        const sm = []; // lissage Catmull-Rom
        for (let i = 0; i < l.p.length - 1; i++) {
          const p0 = l.p[Math.max(0, i - 1)], p1 = l.p[i], p2 = l.p[i + 1], p3 = l.p[Math.min(l.p.length - 1, i + 2)];
          for (let t = 0; t < 1; t += 0.1) {
            const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
            sm.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
          }
        }
        sm.push(l.p[l.p.length - 1]);
        geos.push(ribbon(sm, 14, l.y)); st.lanes++;
        if (LOD >= 1) { // piliers
          const n = Math.floor(sm.length / 3), im = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 1, 2.2), new THREE.MeshBasicMaterial({ color: 0x5a3a2a, fog: true }), n), m = new THREE.Matrix4();
          for (let i = 0; i < n; i++) { const p = sm[i * 3]; m.compose(new V3(p[0], l.y / 2 - 0.3, p[1]), new THREE.Quaternion(), new V3(2.2, l.y - 0.6, 2.2)); im.setMatrixAt(i, m); }
          CG.add(im);
        }
      }
      for (const g of geos) { const m = new THREE.Mesh(g, roadMat); m.frustumCulled = false; CG.add(m); }
    }
    highways();

    /* ---------- Plage, parasols, îles de la baie ---------- */
    const sandMat = new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: 'varying vec3 vW; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'uniform float uNight, uT, uDen; uniform vec3 uFog; varying vec3 vW; varying vec2 vU;'
        + 'void main(){ float k = vU.y; vec3 sand = mix(vec3(0.93,0.78,0.52), vec3(0.62,0.42,0.28), smoothstep(0.55,1.,k));'
        + ' float foam = smoothstep(0.1,0.0,abs(k-0.02-0.015*sin(vW.x*0.05+uT*1.6)));'
        + ' vec3 col = sand + foam*vec3(0.5,0.42,0.34); col *= mix(1., 0.3, uNight);'
        + ' float dd = length(cameraPosition-vW); float fg = 1.-exp(-uDen*uDen*dd*dd);'
        + ' gl_FragColor = vec4(mix(col, uFog*mix(1.,0.18,uNight), fg), 1.); }'
    });
    function beach() {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1300, 34), sandMat); s.rotation.x = -PI / 2; s.position.set(800, 0.02, QZ - 17.3); CG.add(s);
      const NU = [14, 40, 90, 160][LOD], im = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 1.1, LOD ? 10 : 6), new THREE.MeshBasicMaterial({ fog: true }), NU), m = new THREE.Matrix4(), c = new THREE.Color();
      const PAL = [0xe0502c, 0xf4e2c8, 0xe8a25a, 0xc94f2c, 0xffc86b];
      for (let i = 0; i < NU; i++) {
        m.compose(new V3(220 + (i / NU) * 1050 + rnd() * 12, 2.6, QZ - 8 - rnd() * 16), new THREE.Quaternion(), new V3(1, 1, 1)); im.setMatrixAt(i, m);
        im.setColorAt(i, c.setHex(PAL[i % PAL.length]));
      }
      st.umbrellas = NU; CG.add(im);
    }
    beach();
    function islands() { // îlots : côte irrégulière, plage claire, dôme herbeux, rochers et bosquets
      const NI = [3, 5, 7, 9][LOD], SEG = [20, 28, 40, 56][LOD], RG = [5, 6, 8, 10][LOD], pos = [], col = [], idx = [], tr = [];
      const sable = new THREE.Color(0xe6d3a4), mouille = new THREE.Color(0xa8906a), herbe = new THREE.Color(0x5d7a3a), bois = new THREE.Color(0x3f5a2c), c = new THREE.Color();
      for (let i = 0; i < NI; i++) {
        const r = 22 + rnd() * 40, x = -120 + rnd() * 900, z = QZ + 120 + rnd() * 220, p1 = rnd() * 6.3, p2 = rnd() * 6.3, p3 = rnd() * 6.3, H = 4 + r * 0.11, b = pos.length / 3;
        const bord = (a) => r * (0.84 + 0.16 * Math.sin(a * 2 + p1) + 0.09 * Math.sin(a * 3 + p2) + 0.05 * Math.sin(a * 7 + p3));
        const haut = (a, k) => { const t = clamp((0.86 - k) / 0.86, 0, 1); return WY() + (k > 0.86 ? (0.86 - k) * 16 : 0.35 + Math.pow(t, 1.25) * H * (0.82 + 0.18 * Math.sin(a * 3 + p2 + k * 5)) - 0.35 * (1 - Math.min(1, t * 12))); };
        for (let q = 0; q <= RG; q++) for (let n = 0; n < SEG; n++) {
          const k = Math.pow(q / RG, 0.8), a = n / SEG * PI * 2, y = haut(a, k), h = y - WY(), g = clamp((h - 0.9) / 1.2, 0, 1);
          pos.push(x + Math.cos(a) * bord(a) * k, y, z + Math.sin(a) * bord(a) * k);
          c.copy(mouille).lerp(sable, clamp((h + 0.2) / 0.6, 0, 1)).lerp(herbe, g).lerp(bois, g * 0.6 * rnd()); col.push(c.r, c.g, c.b);
          if (q < RG) { const A = b + q * SEG + n, B = b + q * SEG + (n + 1) % SEG; idx.push(A, B, A + SEG, B, B + SEG, A + SEG); }
        }
        const nt = Math.round(r * [0.35, 0.5, 0.9, 1.4][LOD]);
        for (let n = 0; n < nt; n++) { const a = rnd() * PI * 2, k = Math.sqrt(rnd()) * 0.62; tr.push([x + Math.cos(a) * bord(a) * k, haut(a, k), z + Math.sin(a) * bord(a) * k, 1.5 + rnd() * 1.7]); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      const isl = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); isl.name = 'ilots'; CG.add(isl);
      const fg = new THREE.IcosahedronGeometry(1, LOD > 1 ? 2 : 1), fp = fg.attributes.position; // houppier cabossé, normales lissées vers l'extérieur
      const nn = new Float32Array(fp.count * 3);
      for (let i = 0; i < fp.count; i++) { const X = fp.getX(i), Y = fp.getY(i), Z = fp.getZ(i), k = 1 + 0.16 * Math.sin(X * 5 + Y * 3) * Math.cos(Z * 5 - Y * 4); nn.set([X, Y, Z], i * 3); fp.setXYZ(i, X * k, Y * k * 0.86, Z * k); }
      fg.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
      const fe = new THREE.InstancedMesh(fg, new THREE.MeshLambertMaterial({ color: 0xffffff }), tr.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new V3(0, 1, 0);
      tr.forEach((t, i) => { q.setFromAxisAngle(UP, rnd() * 6.3); m.compose(new V3(t[0], t[1] + t[3] * 0.55, t[2]), q, new V3(t[3], t[3] * (0.8 + rnd() * 0.5), t[3])); fe.setMatrixAt(i, m); fe.setColorAt(i, c.setHSL(0.24 + rnd() * 0.05, 0.36, 0.2 + rnd() * 0.09)); });
      fe.name = 'ilots-arbres'; fe.frustumCulled = false; CG.add(fe);
    }
    function WY() { return W.waterY; }
    islands();

    /* ---------- Grande roue ---------- */
    const wheel = new THREE.Group(); const WHX = 330, WHZ = QZ - 40, WHR = 30; wheel.position.set(WHX, WHR + 4, WHZ); CG.add(wheel);
    const wheelLights = [];
    (function () {
      const ring = new THREE.TorusGeometry(WHR, 0.5, 6, 48), mt = new THREE.MeshBasicMaterial({ color: 0xe8c9a0, fog: true });
      wheel.add(new THREE.Mesh(ring, mt)); const r2 = new THREE.Mesh(new THREE.TorusGeometry(WHR * 0.55, 0.35, 6, 32), mt); wheel.add(r2);
      const NS = 16, sp = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.18, 1, 4), mt, NS), m = new THREE.Matrix4(), q = new THREE.Quaternion();
      for (let i = 0; i < NS; i++) { q.setFromEuler(new THREE.Euler(0, 0, i / NS * PI * 2 + PI / 2)); m.compose(new V3(Math.cos(i / NS * PI * 2) * WHR / 2, Math.sin(i / NS * PI * 2) * WHR / 2, 0), q, new V3(1, WHR, 1)); sp.setMatrixAt(i, m); }
      wheel.add(sp);
      const NC = 16, cab = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 2.2, 2.2), new THREE.MeshBasicMaterial({ color: 0xc94f2c, fog: true }), NC);
      cab.name = 'cabines'; wheel.add(cab); wheel.userData.cab = cab; wheel.userData.NC = NC;
      const lt = new THREE.MeshBasicMaterial({ color: 0xffc86b, transparent: true, opacity: 0, fog: false }); wheelLights.push(lt);
      const NL = 48, li = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 5, 4), lt, NL);
      for (let i = 0; i < NL; i++) { const a = i / NL * PI * 2; m.compose(new V3(Math.cos(a) * WHR, Math.sin(a) * WHR, 0.6), new THREE.Quaternion(), new V3(1, 1, 1)); li.setMatrixAt(i, m); }
      wheel.add(li);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.2, WHR + 4, 6), mt);
      for (const s of [-1, 1]) { const l = leg.clone(); l.position.set(s * 6, -(WHR + 4) / 2, 0); l.rotation.z = -s * 0.2; wheel.add(l); }
    })();

    /* ---------- Nuages chauds ---------- */
    const clouds = [];
    (function () {
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const x = cv.getContext('2d');
      for (let i = 0; i < 9; i++) { const gx = 20 + i * 11, gy = 34 + Math.sin(i * 1.9) * 9, r = 14 + (i % 3) * 5; const g = x.createRadialGradient(gx, gy, 0, gx, gy, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 64); }
      const tex = new THREE.CanvasTexture(cv), NCL = [8, 16, 28, 44][LOD];
      st.cloudMat = new THREE.SpriteMaterial({ map: tex, color: 0xf4eee6, transparent: true, opacity: 0.8, depthWrite: false, fog: false });
      for (let i = 0; i < NCL; i++) {
        const s = new THREE.Sprite(st.cloudMat); const w = 160 + rnd() * 260; s.scale.set(w, w * 0.4, 1);
        s.position.set(-600 + rnd() * 1800, 110 + rnd() * 90, -900 + rnd() * 1100); s.userData.v = 2 + rnd() * 4; CG.add(s); clouds.push(s);
      }
      st.clouds = NCL;
    })();

    /* ---------- Sillage de l'hydravion ---------- */
    const wake = []; let wakeI = 0, wakeT = 0;
    (function () {
      const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d');
      const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,240,215,.9)'); g.addColorStop(1, 'rgba(255,240,215,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32);
      const tex = new THREE.CanvasTexture(cv);
      for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, fog: true })); m.rotation.x = -PI / 2; m.visible = false; m.userData.a = 0; CG.add(m); wake.push(m); }
    })();

    /* ---------- Caméras : poursuite cinématique et drone ---------- */
    const dr = { pos: new V3(0, 60, 0), yaw: 0, pitch: -0.3, k: {}, jx: 0, jy: 0, up: 0 };
    const cin = { pos: new V3(), look: new V3(), a: 0, init: false };
    let drive = null;
    function setDrive(d) { drive = d; }
    function toggleDrone(on) {
      st.drone = on === undefined ? !st.drone : !!on;
      if (st.drone) { dr.pos.copy(camera.position); dr.pos.y = Math.max(dr.pos.y, 12); const f = new V3(); camera.getWorldDirection(f); dr.yaw = Math.atan2(-f.x, -f.z); dr.pitch = clamp(Math.asin(f.y), -1.2, 0.6); }
      document.body.classList.toggle('drone', st.drone);
      return st.drone;
    }
    function toggleCine(on) { const was = st.cine; st.cine = on === undefined ? !st.cine : !!on; cin.init = false; if (!was && st.cine) cin.fov0 = camera.fov; if (was && !st.cine && cin.fov0) { camera.fov = cin.fov0; camera.updateProjectionMatrix(); } document.body.classList.toggle('cine', st.cine); return st.cine; }
    function look(dx, dy) { dr.yaw -= dx; dr.pitch = clamp(dr.pitch + dy, -1.4, 1.2); }
    function feed(keys, joy) { // le drone consomme les touches de déplacement ; le héros reste immobile
      for (const c of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ControlLeft', 'KeyC']) { dr.k[c] = !!keys[c]; keys[c] = false; }
      dr.jx = joy.x; dr.jy = joy.y; joy.x = joy.y = 0;
    }
    function droneCam(dt) {
      const k = dr.k, sp = (k.ShiftLeft ? 90 : 34) * dt;
      let fx = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - dr.jy, rx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + dr.jx;
      const up = (k.Space ? 1 : 0) - (k.ControlLeft || k.KeyC ? 1 : 0);
      dr.pos.x += (-Math.sin(dr.yaw) * fx + Math.cos(dr.yaw) * rx) * sp; dr.pos.z += (-Math.cos(dr.yaw) * fx - Math.sin(dr.yaw) * rx) * sp; dr.pos.y = clamp(dr.pos.y + up * sp, 2, 900);
      camera.position.copy(dr.pos);
      camera.lookAt(dr.pos.x - Math.sin(dr.yaw) * Math.cos(dr.pitch), dr.pos.y + Math.sin(dr.pitch), dr.pos.z - Math.cos(dr.yaw) * Math.cos(dr.pitch));
      return true;
    }
    function chaseCam(dt) {
      const v = drive; if (!v || !v.spec || !v.spec.air || !v.spec.flight) return false;
      const sp = Math.hypot(v.vel ? v.vel.x : 0, v.vel ? v.vel.z : 0) || 0, yaw = v.yaw || 0;
      cin.a += dt * 0.12;
      const back = (v.spec.camDist || 12) * (1.1 + clamp(sp / 60, 0, 0.7)), orbit = Math.sin(cin.a) * 0.55;
      const want = new V3(v.pos.x + Math.sin(yaw + PI + orbit) * back, v.pos.y + (v.spec.camH || 3) + 2 + clamp(sp / 20, 0, 3), v.pos.z + Math.cos(yaw + PI + orbit) * back);
      if (!cin.init) { cin.pos.copy(want); cin.look.copy(v.pos); cin.init = true; }
      const k = 1 - Math.exp(-dt * 2.6); cin.pos.lerp(want, k); cin.look.lerp(v.pos, 1 - Math.exp(-dt * 6));
      camera.position.copy(cin.pos); camera.lookAt(cin.look.x, cin.look.y + 0.8, cin.look.z);
      const fov = 58 + clamp(sp / 70, 0, 1) * 16; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * clamp(dt * 3, 0, 1); camera.updateProjectionMatrix(); }
      return true;
    }
    function cameraStep(dt) {
      if (st.drone) return droneCam(dt);
      if (st.cine) return chaseCam(dt);
      return false;
    }

    /* ---------- Mise à jour ---------- */
    function update(dt, T) {
      const on = !P.ly10 && !P.ship; CG.visible = on; if (!on) return;
      st.night = life ? (life.night || 0) : 0; st.t = T;
      // vue d'en haut : le brouillard s'éclaircit et l'horizon s'éloigne avec l'altitude
      const Gf = LY.gfx, hi = clamp((camera.position.y - 14) / 70, 0, 1);
      if (scene.fog && !LY.under) { const cur = scene.fog.density; if (st.set === undefined || Math.abs(cur - st.set) > 1e-9) st.base = cur; st.set = scene.fog.density = st.base * (1 - 0.92 * hi); LY.altHi = hi; }
      const far = hi > 0.04 ? Math.max(Gf ? Gf.far : 900, 2800) : (Gf ? Gf.far : camera.far);
      if (Math.abs(camera.far - far) > 1) { camera.far = far; camera.updateProjectionMatrix(); }
      shared.uNight.value = st.night; shared.uT.value = T; if (scene.fog) shared.uDen.value = scene.fog.density;
      if (st.glow) st.glow.opacity = st.night * 0.85;
      for (const l of wheelLights) l.opacity = 0.15 + st.night * 0.85;
      if (st.cloudMat) st.cloudMat.color.setHex(0xf4eee6).multiplyScalar(1 - st.night * 0.72);
      for (const c of clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 1200) c.position.x = -700; }
      st.wheelA += dt * 0.07; wheel.rotation.z = -st.wheelA;
      const cab = wheel.userData.cab, m = new THREE.Matrix4(), c = new THREE.Color();
      for (let i = 0; i < wheel.userData.NC; i++) { const a = i / wheel.userData.NC * PI * 2; m.compose(new V3(Math.cos(a) * WHR, Math.sin(a) * WHR - 1.6, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, st.wheelA)), new V3(1, 1, 1)); cab.setMatrixAt(i, m); }
      cab.instanceMatrix.needsUpdate = true;
      // sillage : seulement quand l'hydravion court sur l'eau
      const h = avia && avia.libres && avia.libres.hydravion;
      if (h && h.spec && h.spec.flight && h.spec.flight.float) {
        const spd = Math.hypot(h.vel ? h.vel.x : 0, h.vel ? h.vel.z : 0), onW = h.pos.y < W.waterY + 1.2;
        wakeT -= dt;
        if (onW && spd > 3 && wakeT <= 0) {
          wakeT = 0.06; const w = wake[wakeI++ % wake.length]; w.visible = true; w.userData.a = 1; w.position.set(h.pos.x - Math.sin(h.yaw) * -3.2, W.waterY + 0.08, h.pos.z - Math.cos(h.yaw) * -3.2); w.userData.s = 3 + spd * 0.12;
        }
      }
      for (const w of wake) if (w.visible) { w.userData.a -= dt * 0.35; if (w.userData.a <= 0) { w.visible = false; continue; } const s = w.userData.s * (1.4 - w.userData.a * 0.6); w.scale.set(s, s, 1); w.material.opacity = w.userData.a * 0.6; }
    }

    return {
      update, camera: cameraStep, feed, look, setDrive, toggleDrone, toggleCine, group: CG,
      get drone() { return st.drone; }, get cine() { return st.cine; }, stats: () => ({ towers: st.towers, lanes: st.lanes, clouds: st.clouds, umbrellas: st.umbrellas, night: st.night, drone: st.drone, cine: st.cine, lod: LOD })
    };
  };
})();
