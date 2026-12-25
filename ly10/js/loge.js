/* Loge d'artistes (derrière la scène du bar Rosa Nox) : maquillage aux miroirs à ampoules, essayage devant le grand miroir, costumes de scène longs et couvrants.
   Tout le monde a 25 ans ou plus et reste habillé. Le miroir est un vrai reflet : la pièce est dessinée une seconde fois, vue de derrière la glace. Pièce chargée en approchant, libérée en partant. */
(function () {
  const LY = window.LY = window.LY || {};
  LY.makeLoge = function (o) {
    const { scene, W, P, camera, renderer, life, fade, toast, hero } = o, OU = o.rueNuit.outils, FE = LY.Fete, { ch, col, sansHalo, tel, de, COMMUN } = OU, SOL = 0.16;
    const O = new THREE.Vector3(560, SOL, -800), PORTE = { x: -7.93, z: 30.78 }, PLAN = -3.268;
    const root = new THREE.Group(), pieceG = new THREE.Group(), dehors = new THREE.Group(); root.name = 'rueNuit-loge'; root.add(pieceG, dehors); scene.add(root); pieceG.position.copy(O); pieceG.visible = false; dehors.position.set(PORTE.x, SOL, PORTE.z); dehors.rotation.y = Math.PI / 2;
    const h0 = () => LY.heure || 0, ouvert = () => { const h = h0(); return h >= 17 && h < 22; }, T_GENS = [[16.9, 0], [17, .3], [18, .7], [19, 1], [21, 1], [21.6, .5], [22, .2], [22.1, 0]];

    /* ---------- Matières ---------- */
    const BRILLE = (k) => `vec3 g = vLo * 130.; vec2 ce = floor(abs(vNw.x) > abs(vNw.z) ? g.zy : g.xy); float a = h2(ce), b = h2(ce + 7.); vec3 Vw = normalize(cameraPosition - vW); float s = pow(.5 + .5 * sin(a * 40. + dot(Vw, vec3(23., 17., 29.)) + b * 6.), 14.); diffuseColor.rgb = uCol * (.45 + .55 * a); totalEmissiveRadiance += (uCol * .7 + vec3(.25)) * s * ${k}; rugD = .22 + .2 * b; relD = a * .0015;`;
    const M0 = Object.assign({}, COMMUN, {
      pont: { rug: 0.5, f: COMMUN.pont.f.replace(/float mo = [^;]+;/, 'float mo = 0.;') + ' diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.33))), diffuseColor.rgb, .62);' },
      mur: { rug: 0.85, col: 0x5c343a, f: `float u = abs(vNw.x) > abs(vNw.z) ? vLo.z : vLo.x; vec2 p = vec2(u / .30, vLo.y / .42); float r = floor(p.y); p.x += mod(r, 2.) * .5; vec2 c = fract(p) - .5; float an = atan(c.y, c.x), l = length(c * vec2(1., 1.15)), m = smoothstep(.02, -.02, l - .22 - .10 * cos(an * 4.)) - smoothstep(.02, -.02, l - .10 - .05 * cos(an * 4.)); float n = n2(vec2(u * 240., vLo.y * 30.)); diffuseColor.rgb = uCol * (.80 + .30 * n) * mix(1., 1.35, m); rugD = mix(.85, .5, m); relD = m * .0010 + n * .0004;` },
      lambris: { rug: 0.55, f: `float n = n2(vLo.xz * 9. + vLo.y * 5.); diffuseColor.rgb = vec3(.70, .58, .47) * (.92 + .14 * n); rugD = .5 + n * .1; relD = n * .0004;` },
      plafond: { rug: 0.9, f: `float n = n2(vLo.xz * 14.); diffuseColor.rgb = vec3(.62, .52, .43) * (.94 + .1 * n); rugD = .9; relD = n * .0006;` },
      laque: { rug: 0.25, cc: 0.6, col: 0xd8c3a4, f: `diffuseColor.rgb = uCol; rugD = .25; relD = 0.;` },
      miroir: { rug: 0.05, metal: 1, c: 0xc8ccd8 },
      carton: { rug: 0.75, col: 0xb06a72, f: `float n = n2(vec2(atan(vLo.z, vLo.x) * 30., vLo.y * 160.)); diffuseColor.rgb = uCol * (.85 + .25 * n); rugD = .75; relD = n * .0006;` },
      soie: { rug: 0.7, ds: 1, f: `float an = atan(vLo.z - .0, vLo.x); diffuseColor.rgb = vec3(.92, .72, .52); totalEmissiveRadiance += vec3(.95, .50, .22) * (.55 + .12 * sin(an * 60.)); rugD = .7; relD = 0.;` },
      affiche: { rug: 0.6, c: 0xcdb48a }, tapis: { rug: 0.95, col: 0x54182a, f: `vec2 p = vLo.xz + vec2(1.4, .35); float r = length(max(abs(p) - vec2(.8, .1), 0.)), a = smoothstep(.018, .0, abs(r - .66)) + smoothstep(.010, .0, abs(r - .60)), m = smoothstep(.0, .03, sin(p.x * 14.) * sin(p.y * 14.) - .72) * step(r, .56); diffuseColor.rgb = uCol * (1. + .5 * n2(vLo.xz * 80.)) + vec3(.42, .27, .12) * min(1., a + m) * .7; rugD = .95; relD = n2(vLo.xz * 100.) * .002;` },
      fards: { rug: 0.8, f: `vec2 g = floor((vLo.xz + vec2(.069, .044)) / vec2(.023, .022)); float a = h2(g + 3.); diffuseColor.rgb = .5 + .45 * cos(6.28 * (a * .55 + vec3(.0, .28, .42))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, .22, .18), .35); vec2 f = fract((vLo.xz + vec2(.069, .044)) / vec2(.023, .022)); diffuseColor.rgb *= smoothstep(.0, .12, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y))) * .8 + .2; rugD = .8; relD = 0.;` },
      poil: { rug: 0.9, c: 0x4a2a1c }, rouge: { rug: 0.35, c: 0xa8101e }, pierre: { rug: 0.8, f: `float n = n2(vLo.xy * 12.); diffuseColor.rgb = vec3(.52, .45, .38) * (.85 + .3 * n); rugD = .8; relD = n * .001;` },
      paillettes: { rug: 0.3, metal: 0.5, ds: 1, col: 0xc8a040, f: BRILLE('1.1') },
      satin: { rug: 0.34, ds: 1, col: 0x2a6a58, f: `vec3 Vw = normalize(cameraPosition - vW); float fr = pow(1. - abs(dot(normalize(vNw), Vw)), 2.); diffuseColor.rgb = uCol * (.7 + .9 * fr); rugD = .32; relD = 0.;` },
      drap: { rug: 0.9, ds: 1, col: 0x5a1226, f: `float n = n2(vLo.xy * 60.); vec3 Vw = normalize(cameraPosition - vW); float fr = pow(1. - abs(dot(normalize(vNw), Vw)), 3.); diffuseColor.rgb = uCol * (.75 + .35 * n + 1.1 * fr); rugD = .9; relD = n * .0004;` }
    });
    const ML = OU.monde(M0, 'loge-', O, `c = mix(vec3(.10, .055, .04), vec3(.05, .03, .028), abs(d.y)); c += vec3(2.6, 1.55, .75) * (ta(d, vec3(-.7, .12, -1.), .22) + ta(d, vec3(0., .12, -1.), .22) + ta(d, vec3(.45, .12, -1.), .18)) + vec3(1.3, .75, .4) * ta(d, vec3(.3, 1., 0.), .3) + vec3(.35, .10, .12) * ta(d, vec3(1., .1, .1), .5);`);
    const MD = OU.monde(M0, 'loge-', new THREE.Vector3(PORTE.x, SOL, PORTE.z), `c = mix(mix(vec3(.8, .89, .97), vec3(.2, .43, .8), clamp(d.y, 0., 1.)), vec3(.04, .03, .06), n);`);

    /* ---------- Costumes : drapés calculés (épaules, taille, ourlet, plis qui s'ouvrent vers le bas) ---------- */
    function robe(f) { // f(t, a) → [demi-largeur, demi-profondeur, y] ; t 0 en haut, 1 à l'ourlet
      const na = tel() ? f.na >> 1 : f.na, nt = tel() ? f.nt >> 1 : f.nt, p = [], ix = [], R = (t, a) => { const [w, d, y] = f.k(t), pl = 1 + (f.pli || 0) * Math.pow(t, 1.4) * Math.cos(a * f.np + Math.sin(a * 3) * 0.7), e = f.plat || 1; const c = Math.cos(a), s = Math.sin(a); return [w * pl * Math.sign(c) * Math.pow(Math.abs(c), e), y + (f.ep ? f.ep(t, c) : 0), d * pl * Math.sign(s) * Math.pow(Math.abs(s), e)]; };
      for (let j = 0; j <= nt; j++) for (let i = 0; i < na; i++) p.push(...R(j / nt, i / na * Math.PI * 2));
      for (let j = 0; j < nt; j++) for (let i = 0; i < na; i++) { const a = j * na + i, b = j * na + (i + 1) % na; ix.push(a, b, a + na, b, b + na, a + na); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
    }
    const mel = (a) => (t) => { let i = 1; while (i < a.length - 1 && a[i][0] < t) i++; const p = a[i - 1], q = a[i], k = Math.max(0, Math.min(1, (t - p[0]) / (q[0] - p[0]))), s = k * k * (3 - 2 * k); return [1, 2, 3].map((n) => p[n] + (q[n] - p[n]) * s); };
    const manche = (sx, L, r, ev) => { const g = robe({ na: 12, nt: 10, np: 3, pli: ev ? 0.12 : 0.05, k: (t) => [r * (1 + ev * t * t), r * 0.75 * (1 + ev * t * t), -0.055 - L * t] }), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const t = (-a.getY(i) - 0.055) / L; a.setX(i, a.getX(i) + sx * (0.185 + 0.045 * Math.sin(t * 2.2))); } g.computeVertexNormals(); return g; };
    const fond = (...gs) => { const p = [], n = [], ix = []; let k = 0; for (const g of gs) { p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (const i of g.index.array) ix.push(i + k); k += g.attributes.position.count; g.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; };
    const epaule = (t, c) => t < 0.12 ? -0.05 * Math.pow(Math.abs(c), 1.5) * (1 - t / 0.12) : 0;
    const PATRON = { // cintre en y = 0
      longue: () => fond(robe({ na: 56, nt: 24, np: 9, pli: 0.22, ep: epaule, k: mel([[0, .06, .035, 0], [.06, .19, .060, -.02], [.30, .150, .070, -.42], [1, .235, .105, -1.48]]) }), manche(1, 0.58, 0.055, 0.2), manche(-1, 0.58, 0.055, 0.2)),
      ample: () => fond(robe({ na: 64, nt: 24, np: 12, pli: 0.26, ep: epaule, k: mel([[0, .06, .035, 0], [.06, .19, .060, -.02], [.28, .145, .070, -.40], [1, .30, .135, -1.42]]) }), manche(1, 0.56, 0.060, 1.1), manche(-1, 0.56, 0.060, 1.1)),
      veste: () => fond(robe({ na: 40, nt: 16, np: 4, pli: 0.05, ep: epaule, k: mel([[0, .07, .040, 0], [.09, .205, .068, -.02], [.6, .180, .075, -.48], [1, .200, .085, -.78]]) }), manche(1, 0.60, 0.062, 0), manche(-1, 0.60, 0.062, 0)),
      cape: () => robe({ na: 60, nt: 22, np: 8, pli: 0.20, ep: epaule, k: mel([[0, .06, .035, 0], [.07, .20, .065, -.03], [.4, .235, .090, -.55], [1, .27, .125, -1.40]]) })
    }, GARDE = [['longue', 'paillettes', 0xc89a34], ['veste', 'drap', 0x16285a], ['ample', 'satin', 0x0f6a54], ['longue', 'drap', 0x6a1030], ['cape', 'satin', 0x3a1a62], ['veste', 'paillettes', 0xb0b4c4], ['ample', 'satin', 0xc44a1c], ['longue', 'paillettes', 0x1c4aa8], ['cape', 'drap', 0x1a1a20], ['ample', 'paillettes', 0xa81c3a], ['veste', 'satin', 0xe0cfa8]];
    let taillees = null;
    function garderobe(g) {
      taillees = {}; const crochet = new THREE.TorusGeometry(0.022, 0.003, 5, 12, 4.4), barre = new THREE.CylinderGeometry(0.004, 0.004, 0.06, 5); taillees.c = crochet; taillees.b = barre;
      GARDE.forEach(([f, m, c], i) => { const G = taillees[f] = taillees[f] || PATRON[f](), q = ML.H.mesh(G, ML.decor(m, c), true), z = 1.48 - i * 0.245, a = ((i * 37) % 11 - 5) * 0.030; q.position.set(-4.35, 1.775, z); q.rotation.y = a; g.add(q);
        const k = ML.H.mesh(crochet, ML.decor('laiton'), false); k.position.set(-4.35, 1.856, z); k.rotation.y = a; const b = ML.H.mesh(barre, ML.decor('laiton'), false); b.position.set(-4.35, 1.805, z); g.add(k, b); });
      // la robe de scène sur le buste de couture : longue, manches gigot, grande jupe à plis
      const G = taillees.buste = robe({ na: 84, nt: 34, np: 13, pli: 0.17, plat: 1, k: mel([[0, .066, .062, 1.505], [.05, .150, .100, 1.44], [.14, .186, .142, 1.30], [.28, .138, .112, 1.13], [.42, .215, .185, .95], [1, .46, .43, .035]]) }), q = ML.H.mesh(G, ML.decor('paillettes', 0x8c1838), true); q.position.set(3.95, 0, 1.75); q.rotation.y = -0.6; g.add(q);
      // rideau de la cabine d'essayage, sur sa tringle courbe
      const T = [[4.76, -1.05], [3.95, -1.02]]; for (const a of [25, 50, 75]) T.push([3.95 - 0.35 * Math.sin(a * Math.PI / 180), -0.67 - 0.35 * Math.cos(a * Math.PI / 180)]); T.push([3.60, -0.6], [3.60, 0.40]); for (const a of [25, 50]) T.push([3.95 - 0.35 * Math.cos(a * Math.PI / 180), 0.45 + 0.35 * Math.sin(a * Math.PI / 180)]);
      const cu = new THREE.CatmullRomCurve3(T.map((p) => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal'), nu = tel() ? 130 : 240, nv = 6, p = [], ix = [], P0 = new THREE.Vector3(), D0 = new THREE.Vector3();
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { cu.getPointAt(i / nu, P0); cu.getTangentAt(i / nu, D0); const t = j / nv, e = Math.sin(i / nu * Math.PI * 2 * 21) * (0.022 + 0.022 * t) + Math.sin(i / nu * 40) * 0.008 * t; p.push(P0.x - D0.z * e, 2.31 - 2.27 * t, P0.z + D0.x * e); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; ix.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
      const R = taillees.rideau = new THREE.BufferGeometry(); R.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); R.setIndex(ix); R.computeVertexNormals(); g.add(ML.H.mesh(R, ML.decor('drap', 0x1c3f3a), true));
    }

    /* ---------- Affiches et plaque (lieux et artistes inventés) ---------- */
    const papiers = [];
    function papier(w, h, L, H, peint) { const c = document.createElement('canvas'); c.width = w; c.height = h; peint(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.encoding = THREE.sRGBEncoding; const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), q = new THREE.Mesh(new THREE.PlaneGeometry(L, H), m); papiers.push(q); return q; }
    const vide = (g) => { for (let i = papiers.length - 1; i >= 0; i--) if (papiers[i].parent === g) { const q = papiers[i]; q.material.map.dispose(); q.material.dispose(); q.geometry.dispose(); g.remove(q); papiers.splice(i, 1); } };
    const AFF = [['LILA SORELLE', 'la voix du fleuve', '#7a1230', '#f0c060'], ['LE GRAND SOIR', 'revue musicale', '#12305a', '#f2dcb0'], ['VERA MONTÉS', 'en costume doré', '#5a3208', '#ffd98a']];
    const affiche = ([a, b, f, e], i) => papier(256, 384, 0.60, 0.88, (g, w, h) => { const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, f); d.addColorStop(1, '#140a10'); g.fillStyle = d; g.fillRect(0, 0, w, h); g.strokeStyle = e; g.globalAlpha = 0.5; for (let k = 0; k < 18; k++) { g.beginPath(); g.moveTo(w / 2, h * 0.62); const t = Math.PI + k / 17 * Math.PI; g.lineTo(w / 2 + Math.cos(t) * 300, h * 0.62 + Math.sin(t) * 300); g.stroke(); } g.globalAlpha = 1; g.fillStyle = e; g.beginPath(); g.arc(w / 2, h * 0.40, 62, 0, 7); g.fill(); g.fillStyle = f; if (i === 1) { for (let k = 0; k < 5; k++) { const t = -Math.PI / 2 + k * Math.PI * 0.4; g.beginPath(); g.arc(w / 2 + Math.cos(t) * 34, h * 0.40 + Math.sin(t) * 34, 13, 0, 7); g.fill(); } } else { g.fillRect(w / 2 - 5, h * 0.40, 10, 90); g.beginPath(); g.ellipse(w / 2, h * 0.38, 20, 28, 0, 0, 7); g.fill(); }
      g.fillStyle = e; g.textAlign = 'center'; g.font = '700 31px Georgia, serif'; g.fillText(a, w / 2, h * 0.77, w - 20); g.font = 'italic 21px Georgia, serif'; g.fillText(b, w / 2, h * 0.84, w - 20); g.font = '700 18px sans-serif'; g.fillText('ROSA NOX', w / 2, h * 0.94); });

    /* ---------- Le vrai miroir : une image de la pièce vue de l'autre côté de la glace ---------- */
    const cv = new THREE.PerspectiveCamera(), rt = {}, mt = new THREE.Matrix4(), pl = new THREE.Plane(), v4 = new THREE.Vector4(), qv = new THREE.Vector4(), v3 = new THREE.Vector3(), re = new THREE.Vector3(), nz = new THREE.Vector3(0, 0, 1), pm = new THREE.Vector3(), clr = new THREE.Color(), fr = new THREE.Frustum(), bx = new THREE.Box3(new THREE.Vector3(O.x - 3.9, SOL + 0.2, O.z + PLAN - 0.05), new THREE.Vector3(O.x + 3.6, SOL + 2.4, O.z + PLAN + 0.05));
    const uM = { tM: { value: null }, mM: { value: mt } }, matM = new THREE.ShaderMaterial({ uniforms: uM, vertexShader: 'uniform mat4 mM; varying vec4 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = mM * w; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'uniform sampler2D tM; varying vec4 vP; void main(){ vec2 u = vP.xy / vP.w; gl_FragColor = vec4(texture2D(tM, u).rgb * vec3(.90, .93, .92) + vec3(.004, .005, .006), 1.); }' });
    let glaces = [], impair = 0;
    function reflet() {
      LY.trisMiroir = 0; if (!glaces.length) return; camera.updateMatrixWorld(); re.setFromMatrixPosition(camera.matrixWorld); const zP = O.z + PLAN; if (re.z < zP + 0.02) return;
      fr.setFromProjectionMatrix(mt.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const vu = fr.intersectsBox(bx);
      const L = tel() ? 640 : 1280, H = Math.round(L / Math.max(0.5, camera.aspect)); if (!rt.t || rt.l !== L || Math.abs(rt.t.height - H) > 40) { if (rt.t) rt.t.dispose(); rt.t = new THREE.WebGLRenderTarget(L, H, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); rt.l = L; uM.tM.value = rt.t.texture; }
      if (!vu) return;
      cv.fov = camera.fov; cv.aspect = camera.aspect; cv.near = camera.near; cv.far = 40; cv.projectionMatrix.copy(camera.projectionMatrix);
      cv.position.set(re.x, re.y, 2 * zP - re.z); v3.set(0, 0, -1).transformDirection(camera.matrixWorld); v3.z *= -1; cv.up.set(0, 1, 0).transformDirection(camera.matrixWorld); cv.up.z *= -1; cv.lookAt(pm.copy(cv.position).add(v3)); cv.updateMatrixWorld();
      mt.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cv.projectionMatrix).multiply(cv.matrixWorldInverse);
      pl.setFromNormalAndCoplanarPoint(nz, pm.set(O.x, SOL + 1, zP)).applyMatrix4(cv.matrixWorldInverse); v4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const e = cv.projectionMatrix.elements;
      qv.set((Math.sign(v4.x) + e[8]) / e[0], (Math.sign(v4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v4.multiplyScalar(2 / v4.dot(qv)); e[2] = v4.x; e[6] = v4.y; e[10] = v4.z + 1 - 0.003; e[14] = v4.w; cv.projectionMatrixInverse.copy(cv.projectionMatrix).invert();
      const rd = renderer, s = { rt: rd.getRenderTarget(), a: rd.getClearAlpha(), c: rd.getClearColor(clr).clone(), tm: rd.toneMapping, ac: rd.autoClear, sh: rd.shadowMap.autoUpdate, bg: scene.background }, cache = [];
      for (const q of scene.children) if (q.visible && !q.isLight && q !== root && q !== hero) { q.visible = false; cache.push(q); }
      try { for (const g of glaces) g.visible = false; scene.background = null; rd.toneMapping = THREE.NoToneMapping; rd.autoClear = true; rd.shadowMap.autoUpdate = false; rd.setClearColor(0x0a0506, 1); rd.setRenderTarget(rt.t); rd.clear(); rd.render(scene, cv); LY.trisMiroir = rd.info.render.triangles; }
      finally { rd.setRenderTarget(s.rt); rd.setClearColor(s.c, s.a); rd.toneMapping = s.tm; rd.autoClear = s.ac; rd.shadowMap.autoUpdate = s.sh; scene.background = s.bg; for (const q of cache) q.visible = true; for (const g of glaces) g.visible = true; }
    }

    /* ---------- Qui est là ---------- */
    const HEROS = {
      lila: { haut: 0xa8848c, p: [-3.2, -2.50], r: Math.PI, rug: 0.44, cheveux: 0x8a7a70, brillant: 0.36, verni: 0x7a1030, relief: ['haut'], maillot: 0xb98a3a, sec: 1, chaussures: 0xc8a25a },
      fanta: { p: [-2.58, -2.35], r: -1.88, rug: 0.42, cheveux: 0x6a5a54, tablier: 0x23242c, bandeau: 0xffffff, wax: 1, relief: ['haut'] },
      vera: { p: [2.9, -1.66], y: 0.142, r: Math.PI + 0.22, rug: 0.46, haut: 0xa89a90, cheveux: 0x9a8878, verni: 0x2a1408, relief: ['haut'], maillot: 0x0c0c0e, sec: 1, chaussures: 0xd0a85c }
    };
    const LISTE = (() => { const g = (x, z, a, b, clip, femme, t) => FE.gens({ x, z, yaw: de(x, z, a, b), clip, femme, t }); return [
      g(-1.5, -2.42, -1.5, -4, 'assis', true, 0.2), g(-3.05, 2.86, -3.0, 1, 'assis2', false, 0.5), g(-2.10, 2.86, -2.3, 1, 'assis', true, 0.7), g(-3.62, 0.35, -4.4, 0.2, 'pose', true, 0.3), g(1.25, 1.55, 2.0, 1.9, 'parle', false, 0.1), g(2.0, 1.95, 1.25, 1.55, 'rit', true, 0.6)]; })();

    /* ---------- Pièce : chargement, départ ---------- */
    let eP = 0, eD = 0, S = null, dedans = false, ferme = false, tier = tel(), pinceau = null; const colS = [];
    const f = (n) => ch('assets/loge/' + n + (tel() ? '_m' : '') + '.glb'), chH = (n) => new Promise((res, rej) => new THREE.GLTFLoader().load('assets/heros/' + n + (tel() ? '_m' : '') + '.glb', (g) => { const m = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((q) => { if (q.isMesh) m[q.name] = q.geometry; else if (q.name === 'cou') m.cou = q.position.clone(); }); res(m); }, undefined, rej));
    function charge() {
      if (eP) return; eP = 1; tier = tel();
      Promise.all([f('loge'), f('objets'), ...Object.keys(HEROS).map(chH)]).then(([a, b, ...H]) => { if (eP !== 1) return; for (const k in a) ML.OBJ['P' + k] = a[k]; Object.assign(ML.OBJ, b); meuble(H); }).catch((e) => { eP = -1; console.warn('LY10 : loge indisponible.', e && e.message); });
    }
    function meuble(H) {
      const g = pieceG; ML.objet('P', { velours: 0x2c0b15, laque: 0x6e5338 }, g); glaces = []; g.children.forEach((q) => { if (/miroir$/.test(q.name)) { q.material = matM; q.castShadow = q.receiveShadow = false; glaces.push(q); } });
      garderobe(g); AFF.forEach((a, i) => { const q = affiche(a, i); q.position.set([-3.1, -2.1, 1.7][i], 1.80, 3.437); q.rotation.y = Math.PI; q.material.color.setScalar(0.42); g.add(q); });
      const y = 0.768, X = [-3.2, -1.5, 0.2]; ML.serie(g, 'siege', [[-3.2, -2.50, 0, 0], [-1.5, -2.42, 0.4, 0], [0.32, -2.40, 0.9, 0]], { velours: 0x7a1c34 });
      ML.serie(g, 'pot', X.map((x, i) => [x + 0.52, -3.27 + 0.03 * i, i, y])); ML.serie(g, 'pal', [[-3.36, -3.12, 0.3, y], [-1.7, -3.14, -0.2, y], [0.30, -3.12, 0.15, y]]); ML.serie(g, 'roug', [[-3.02, -3.10, 0, y], [-2.96, -3.13, 0, y], [-1.30, -3.08, 0, y], [0.02, -3.10, 0, y], [-0.03, -3.13, 0, y]]);
      ML.serie(g, 'parf', [[-3.72, -3.28, 0, y], [-1.98, -3.26, 1, y], [-0.30, -3.27, 2, y, 1.15]], { flacon: 0xb85a78 }); ML.serie(g, 'boit', [[-2.62, -3.30, 0.1, y], [-1.12, -3.12, -0.3, y], [-2.45, 2.05, 0.4, 0.436]], { velours: 0x2a1c52 }); ML.serie(g, 'bust', [[3.95, 1.75, -0.6]], { carton: 0xc8b48e });
      Object.keys(HEROS).forEach((n, i) => { const h = Object.assign({}, HEROS[n]), m = H[i], q = ML.H.monte(n, m, h, g); let bas = 9; for (const k in m) if (m[k].isBufferGeometry) { m[k].computeBoundingBox(); bas = Math.min(bas, m[k].boundingBox.min.y); } q.g.position.set(h.p[0], (h.y || 0) + 0.004 - bas, h.p[1]); q.g.rotation.y = h.r;
        if (n === 'fanta') { const pose = (nom, p, dir) => { const o3 = ML.objet(nom); o3.position.set(p[0], p[1], p[2]); if (dir) o3.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()); q.g.add(o3); return o3; }; pinceau = pose('pin', [-0.115, 1.165, 0.535], [0.15, 0.12, 1]); pose('pal', [0.128, 1.085, 0.45], [0.0, 1, -0.25]); } });
      const Y = O.y, L = (x, yy, z, p, c, k) => [O.x + x, Y + yy, O.z + z, p, c, k], a = [1.85, 1.6, 1.28]; ML.lampes([L(-3.2, 1.55, -2.92, 4.6, a, 1.0), L(-1.5, 1.55, -2.92, 4.2, a, .8), L(0.2, 1.55, -2.92, 4.2, a, .8), L(2.9, 2.75, -2.1, 5.5, [2.1, 1.75, 1.35], 1.15), L(-1.5, 2.30, -0.3, 7, [1.65, 1.42, 1.15], .9), L(1.9, 2.30, -0.3, 7, [1.65, 1.42, 1.15], .95)]);
      S = FE.scene(LISTE, { nom: 'loge', soir: true, y: 0 }); g.add(S.group); g.updateMatrixWorld(true); eP = 2;
      if (!colS.length) { const m = (x, z, a2, b2, h) => colS.push(col(O.x + x - a2, O.z + z - b2, O.x + x + a2, O.z + z + b2, 0, SOL + h, true, 'loge')); m(0, 0, 7, 6, 0); m(-1.5, -3.25, 2.45, 0.28, 1.2); [-3.2, -1.5, 0.32].forEach((x) => m(x, -2.45, 0.22, 0.24, 1.2)); m(-2.58, -2.35, 0.22, 0.22, 1.7); m(2.9, -1.7, 0.62, 0.62, 0.14); m(2.9, -1.66, 0.2, 0.2, 1.8); m(-4.45, -0.3 + 0.6, 0.38, 1.65, 1.9); m(4.25, -0.12, 0.62, 0.95, 2.3); m(3.95, 1.75, 0.42, 0.42, 1.6); m(-2.55, 3.05, 1.12, 0.42, 0.9); m(-2.55, 2.12, 0.34, 0.34, 0.45); }
    }
    function videP() { if (S) { S.vider(); S = null; } glaces = []; pinceau = null; vide(pieceG); ML.vide(pieceG); if (taillees) { for (const k in taillees) taillees[k].dispose(); taillees = null; } ML.vider(); if (rt.t) { rt.t.dispose(); rt.t = null; } LY.trisMiroir = 0; eP = 0; }
    function chargeD() { eD = 1; f('entree').then((a) => { if (eD !== 1) return; for (const k in a) MD.OBJ['E' + k] = a[k]; MD.objet('E', { laque: 0x360a16 }, dehors); const q = papier(512, 192, 0.48, 0.18, (g, w, h) => { g.fillStyle = '#120c10'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2cf8a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 58px Georgia, serif'; g.fillText('ENTRÉE', w / 2, h * 0.32); g.font = 'italic 46px Georgia, serif'; g.fillText('des artistes', w / 2, h * 0.72); }); q.position.set(-0.93, 1.72, 0.036); dehors.add(q); eD = 2; }).catch(() => { eD = -1; }); }
    function videD() { vide(dehors); MD.vide(dehors); MD.vider(); eD = 0; }

    /* ---------- Entrer, sortir ---------- */
    const R = { pocket: { x0: O.x - 5.5, x1: O.x + 5.5, z0: O.z - 4.3, z1: O.z + 5.6 }, id: 'loge', nuit: true, x0: O.x - 4.72, z0: O.z - 3.5, x1: O.x + 4.72, z1: O.z + 3.42, h: 3.05, y0: SOL, doorX: O.x, name: 'Loge des artistes' }; W.rooms.push(R);
    { const m = (a, b, c, d) => col(O.x + a, O.z + b, O.x + c, O.z + d, 0, 3.4, true, 'room'); m(-5.3, -4.0, -4.74, 4.0); m(4.74, -4.0, 5.3, 4.0); m(-5.3, -4.1, 5.3, -3.30); m(-5.3, 3.40, 5.3, 4.1); }
    // la loge est loin hors de la ville : les tours de l'horizon peuvent la traverser, on les masque tant qu'on y est
    let tours = null; const horizon = (v) => { if (!tours) { tours = []; const C = scene.children.find((c) => c.name === 'ciel'); if (C) C.traverse((c) => { if (c.isInstancedMesh && c.material.isShaderMaterial && c.geometry.type === 'BoxGeometry') tours.push(c); }); } for (const c of tours) c.visible = v; };
    function entre() { if (!ouvert()) { toast('La loge ouvre de 17 h à 22 h, avant le spectacle.'); return; } charge(); OU.va([O.x, SOL + 0.03, O.z + 2.7], Math.PI, 'Loge des artistes', () => { P.room = R; dedans = true; horizon(false); }); }
    function sort(msg) { if (!dedans) return; OU.va([PORTE.x + 1.2, SOL + 0.03, PORTE.z], Math.PI / 2, msg, () => { P.room = null; dedans = false; horizon(true); }); }
    if (LY.Bat && LY.Bat.avoid) LY.Bat.avoid.push({ x: PORTE.x, z: PORTE.z, ax: 'x', w: 0.95, kind: 'door' });
    W.interactions.push({ x: PORTE.x + 0.9, z: PORTE.z, r: 1.5, y: SOL, label: 'Entrer — Loge des artistes', act: entre });
    W.interactions.push({ x: O.x, z: O.z + 2.85, r: 1.2, y: SOL, inside: true, label: 'Sortir', when: () => dedans, act: () => sort() });
    [['Lila', -3.0, -1.75, ['Je chante à 21 h. Fanta me fait un teint de reine.', 'Avant la scène, je respire dix fois.']], ['Fanta', -2.35, -1.75, ['Le secret, c\'est la lumière : douze ampoules par miroir.', 'Ne bouge pas, Lila… voilà.']], ['Vera', 2.4, -0.75, ['Le doré, tu en penses quoi ? On le verra du fond de la salle.', 'Un costume doit bouger avec toi, pas contre toi.']]].forEach(([n, x, z, T]) => { let k = 0; W.interactions.push({ x: O.x + x, z: O.z + z, r: 1.0, y: SOL, inside: true, label: 'Parler — ' + n, when: () => dedans && eP === 2, act: () => toast(n + ' : « ' + T[k++ % T.length] + ' »', 4) }); });

    return { root, R, entre, sort, ML, get etat() { return [eP, eD]; }, get dedans() { return dedans; }, get gens() { return S; },
      update(dt, T) {
        const inR = P.room === R, d = Math.hypot(P.pos.x - PORTE.x, P.pos.z - PORTE.z), c = camera.position, dc = Math.hypot(c.x - PORTE.x, c.z - PORTE.z), dv = !P.room && dc < 45, h = h0(), l = LY.gfx.lod | 0;
        if (tier !== tel() && !inR) { tier = tel(); if (eP === 2) videP(); if (eD === 2) videD(); }
        if (dv && !eD) chargeD(); else if (!dv && eD === 2 && (P.room || dc > 60)) videD();
        dehors.visible = dv && eD === 2; if (dehors.visible) { const U = MD.U, n = life.night || 0; U.uT.value = T; U.uEns.value = 1; U.uNuit.value = Math.max(0.12, n); U.uL.value.copy(LY.SUN_DIR); U.uIbl.value = 0.5 + 0.3 * n; MD.nuit(n); papiers.forEach((q) => { if (q.parent === dehors) q.material.color.setScalar(0.45 + 0.25 * n); }); }
        if (!inR && !P.room) { if (d < 12 && ouvert() && !eP) charge(); if (d > 30 && eP === 2) videP(); if (dedans && !ferme) { dedans = false; horizon(true); } }
        pieceG.visible = inR && eP === 2;
        if (!pieceG.visible) { LY.trisMiroir = 0; LY.Glb.lampes.rend(ML.U); return; }
        const U = ML.U; U.uT.value = T; U.uNuit.value = U.uEns.value = 1; U.uIbl.value = 0.55; U.uL.value.set(0, 1, 0); ML.nuit(1); LY.Glb.lampes.donne(U);
        OU.peuple(S, FE.taux(T_GENS) * (l < 1 ? 3 : l < 2 ? 4 : LISTE.length)); ML.H.anime(dt, T, c);
        if (pinceau) { pinceau.rotation.z = 0.05 * Math.sin(T * 5) * Math.max(0, Math.sin(T * 0.7)); }
        if (!tel() || (impair = 1 - impair)) reflet();
        if (!ouvert() && !ferme) { ferme = true; sort('Le spectacle commence : la loge se vide.'); setTimeout(() => { ferme = false; }, 3000); }
      } };
  };
})();
