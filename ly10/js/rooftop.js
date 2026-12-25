/* LY10 : bar-terrasse sur un toit, ouvert le soir (lot 1 bis, scène 2).
   Décor rigide : tools/sculta/rooftop/ (Sculta). Personnages : tools/heros_piscine.py (corps MPFB, adultes, en tenue de soirée).
   Repère local : centre du toit, x est, z sud, y = 0 au niveau du toit nu ; D = dessus du plancher. */
(function () {
  const LY = window.LY = window.LY || {};
  LY.ROOFTOP = [98, -112.26083275187838, 127, -98];
  const D = 0.34;
  const G_BRUIT = `
    float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;
  /* Ville au loin : trois rangs de tours aux sommets arrondis, fenêtres chaudes, une tour à façade lumineuse. d : direction ; rend couleur + opacité. */
  const G_VILLE = `${G_BRUIT}
    vec4 rang(float a, float e, float N, float haut, float gr, vec3 fond, float t){
      float k = a / 6.2831853 * N, id = floor(k), x = (fract(k) - .5), h = haut * (.35 + .65 * h2(vec2(id, N))) * (.6 + .4 * n2(vec2(id * .13, N))), larg = .30 + .17 * h2(vec2(id, N + 3.));
      float px = x / N * 6.2831853, w = larg / N * 6.2831853, r = min(w, h) * (.25 + .6 * h2(vec2(id, 8.)));
      vec2 q = vec2(abs(px) - w + r, e - h + r); float dd = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r, aa = max(fwidth(e), .0006); float al = smoothstep(aa, -aa, dd) * step(-.2, e);
      vec2 c = vec2(px / gr, e / (gr * 1.35)), ci = floor(c), f = fract(c) - .5; float fw = max(fwidth(e) / gr, .0001), net = smoothstep(.9, .25, fw);
      float al1 = step(.48, h2(ci + id * 7.3)) * (.35 + .65 * h2(ci.yx + id)), fen = smoothstep(.36 + fw * .5, .36 - fw * .5, max(abs(f.x), abs(f.y) * 1.25)); float lum = mix(.22, al1 * fen, net);
      vec3 teinte = mix(vec3(1., .62, .28), vec3(.72, .82, 1.), step(.82, h2(vec2(id, 5.)))); vec3 col = fond * (1. + .5 * smoothstep(0., h, e)) + teinte * lum * .85 * step(dd, -.0025);
      return vec4(col, al); }
    vec3 ecran(vec2 p, float t){ float v = sin(p.y * 5. - t * .5 + sin(p.x * 6. + t * .3)) * .5 + .5; vec3 c = mix(vec3(1., .12, .42), vec3(.16, .38, 1.), v); return mix(c, vec3(1., .55, .15), pow(max(sin(p.y * 2.3 + t * .22 + p.x * 2.), 0.), 4.)); }
    vec4 villeN(vec3 d, float t){ float a = atan(d.z, d.x), e = d.y / max(length(d.xz), .001); vec4 o = vec4(0.);
      vec4 c = rang(a + .7, e, 96., .20, .0042, vec3(.050, .052, .105), t); o = c;
      c = rang(a + 2.1, e, 60., .27, .0056, vec3(.030, .032, .070), t); o = vec4(mix(o.rgb, c.rgb, c.a), max(o.a, c.a));
      vec2 q = vec2(abs(a + .46) - .034, e - .33); float dd = length(max(q + .022, 0.)) + min(max(q.x, q.y) + .022, 0.) - .022, aa = max(fwidth(e), .0006), al = smoothstep(aa, -aa, dd);
      vec2 g = fract(vec2(a, e) / .0052) - .5; vec3 ec = ecran(vec2((a + .46) * 22., e * 6.), t) * mix(.62, 1.15, smoothstep(.45, .2, max(abs(g.x), abs(g.y))) ) ; o = vec4(mix(o.rgb, ec * .95, al), max(o.a, al));
      c = rang(a + 4.3, e, 38., .17, .0078, vec3(.016, .017, .040), t); o = vec4(mix(o.rgb, c.rgb, c.a), max(o.a, c.a));
      float br = exp(-max(e, 0.) * 13.); vec3 bru = vec3(.34, .15, .34); o.rgb = mix(o.rgb, bru * .8, br * .42 * o.a); float voile = br * .55 * step(-.05, e); o = vec4(mix(bru, o.rgb, o.a / max(o.a + voile * (1. - o.a), .001)), o.a + voile * (1. - o.a)); return o; }`;

  LY.makeRooftop = function (o) {
    const { scene, W, P, camera, renderer, sun, life, fade, toast } = o;
    const H = LY.ROOFTOP.H; if (!H) return null;
    const C = new THREE.Vector3(112.5, H, (LY.ROOFTOP[1] + LY.ROOFTOP[3]) / 2), SOL = H + D;
    const root = new THREE.Group(); root.name = 'rooftop'; root.position.copy(C); root.visible = false; scene.add(root);
    const gDecor = new THREE.Group(), gVie = new THREE.Group(), gFoule = new THREE.Group(); gVie.name = 'rooftop-vie'; gFoule.name = 'rooftop-foule'; root.add(gDecor, gVie, gFoule);
    const tel = () => (LY.gfx.lod | 0) < 2;
    const U = { uT: { value: 0 }, uC: { value: C }, uNuit: { value: 0 }, uIbl: { value: 1 }, uL: { value: new THREE.Vector3(0, 1, 0) }, uGout: { value: null } };
    const TL = new THREE.TextureLoader();
    let attend = 0; const fini = () => { attend--; };
    const img = (f, rep) => { attend++; const t = TL.load(f, fini, undefined, fini); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = tel() ? 4 : 8; return t; };

    /* ---------- Reflets : une ambiance de jour, une de nuit (ville et néons) ---------- */
    const envs = []; let nuitE = 0;
    function faitEnv() {
      const pm = new THREE.PMREMGenerator(renderer);
      for (const n of [0, 1]) { const es = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide,
        vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec3 v; float ta(vec3 d, vec3 c, float r){ return smoothstep(r, r * .35, distance(d, normalize(c))); }
          void main(){ vec3 d = normalize(v), c; ${n ? `float y = d.y; c = mix(vec3(.16, .11, .24), vec3(.030, .042, .11), smoothstep(-.02, .5, y)); float a = atan(d.z, d.x);
            float tr = step(0., y) * step(y, .10 + .22 * fract(sin(floor(a * 6.) * 91.7) * 437.5)); vec2 g = fract(vec2(a * 26., y * 42.)); c = mix(c, vec3(.05, .05, .09) + vec3(1.5, .92, .42) * step(.5, g.x) * step(.5, g.y), tr);
            if (y < 0.) c = mix(vec3(.13, .09, .12), vec3(.035, .030, .040), smoothstep(0., -.7, y));
            c += vec3(2.6, 1.45, .6) * ta(d, vec3(1., .12, -.25), .34) + vec3(2.4, .30, .95) * ta(d, vec3(-.4, .02, .9), .36) + vec3(.35, .7, 2.6) * ta(d, vec3(-.5, .25, -.8), .36) + vec3(.9, .35, 2.1) * ta(d, vec3(.5, .5, .7), .30);` :
            'c = mix(vec3(.80, .89, .97), vec3(.20, .43, .80), pow(clamp(d.y, 0., 1.), .55)); if (d.y < 0.) c = mix(vec3(.45, .38, .32), vec3(.25, .21, .18), smoothstep(0., -1., d.y));'}
            gl_FragColor = linearToOutputTexel(vec4(c, 1.)); }` });
        es.add(new THREE.Mesh(new THREE.SphereGeometry(20, 48, 32), m)); envs[n] = pm.fromScene(es, 0.01).texture; m.dispose(); }
      pm.dispose();
    }
    const HR = LY.Heros({ U, env: () => envs[nuitE], img, tel }), { mats, gens, lie, mesh } = HR;

    /* ---------- Matières ---------- */
    const tDalle = img('assets/piscine/dalle.jpg', true), tBois = img('assets/piscine/bois.jpg', true);
    const NEON = (r, g, b, k) => ({ rug: 0.4, cc: 0.3, f: `diffuseColor.rgb = mix(vec3(.85), vec3(${r}, ${g}, ${b}), .4); rugD = .4; relD = 0.; totalEmissiveRadiance += vec3(${r}, ${g}, ${b}) * ${k} * (.04 + uNuit);` });
    const DECOR = {
      pont: { rug: 0.6, f: `vec2 p = vW.xz - uC.xz; float la = p.y / .145, id = floor(la), fs = fract(la), dec = h2(vec2(id, 1.)) * 2.4, bo = (p.x + dec) / 2.4, ib = floor(bo); float hh = h2(vec2(id, ib)); float w = fwidth(p.x) + fwidth(p.y);
          float bj = min(min(fs, 1. - fs) * .145, min(fract(bo), 1. - fract(bo)) * 2.4), jt = (1. - smoothstep(.003, .003 + max(w, .002), bj)) * clamp(.02 / max(w, .004), .25, 1.);
          vec3 t = texture2D(uTex, vec2(p.x * .9 + hh * 7., p.y * 2.2 + hh * 3.)).rgb; float mo = smoothstep(.50, .74, n2(p * .8 + 11.) * .75 + n2(p * 4.) * .25) * step(.5, vNw.y) * smoothstep(.15, .6, uNuit);
          vec3 cD = t * mix(vec3(1.05, .86, .70), vec3(1.35, 1.18, 1.02), hh); cD = mix(cD, cD * .60, mo); cD *= mix(1., .28, jt); diffuseColor.rgb = cD; rugD = mix(.50 + t.r * .25, .16, mo); float lo = smoothstep(.014, .004, w); relD = ((t.r - .4) * .003 * (1. - mo) - jt * .003) * lo; rugD = mix(max(rugD, .34), rugD, lo);` },
      noyer: { rug: 0.4, f: `vec3 t = texture2D(uTex, vec2(vW.y * .8, (vW.x + vW.z) * 1.7)).rgb; diffuseColor.rgb = t * vec3(.95, .62, .42); rugD = .34 + t.r * .3; relD = t.r * .001;` },
      bois: { rug: 0.5, f: `vec3 a = abs(vNw); vec2 g = a.y > .6 ? vLo.xz : a.x > a.z ? vLo.zy : vLo.xy; vec3 t = texture2D(uTex, g * vec2(.9, 1.6) + floor(vLo.zx * 6.) * .13).rgb; diffuseColor.rgb = t * vec3(1.55, 1.25, 1.0); rugD = .42 + t.r * .3; relD = t.r * .001;` },
      pierre: { rug: 0.75, f: `vec3 t = texture2D(uTex, (vW.xz + vW.y * vec2(.6, .3)) * .5).rgb; diffuseColor.rgb = t * vec3(.62, .60, .62); rugD = .7; relD = t.r * .003;` },
      marbre: { rug: 0.12, cc: 1, f: `vec2 p = vW.xz * 1.5; float n = n2(p * 1.7 + n2(p * 3.) * 2.), v = pow(1. - abs(n * 2. - 1.), 14.); diffuseColor.rgb = mix(vec3(.045, .045, .055) * (.7 + .6 * n2(p * 6.)), vec3(.55, .46, .36), v * .7); rugD = .14; relD = 0.;` },
      velours: { rug: 0.85, f: `float n = n2(vLo.xz * 30. + vLo.y * 20.); diffuseColor.rgb = uCol * (.75 + .4 * n); vec3 Vw = normalize(cameraPosition - vW); float fr = pow(1. - abs(dot(normalize(vNw), Vw)), 3.); diffuseColor.rgb += uCol * fr * 1.6; rugD = .85; relD = n * .0012;`, col: 0x4a1230 },
      coussin: { rug: 0.9, f: `float c = n2(vLo.xz * 60.); diffuseColor.rgb = vec3(.86, .84, .82) * (.9 + .12 * c); rugD = .9; relD = n2(vLo.xz * 14. + vLo.y * 9.) * .004;` },
      tissu: { rug: 0.9, f: `float c = n2(vLo.xz * 80. + vLo.y * 50.); diffuseColor.rgb = uCol * (.8 + .3 * c); rugD = .9; relD = n2(vLo.xz * 14. + vLo.y * 9.) * .003;`, col: 0x27406e },
      rideau: { rug: 0.92, ds: 1, f: `diffuseColor.rgb = vec3(.88, .87, .86) * (.95 + .06 * n2(vLo.xz * 40.)); rugD = .92; relD = 0.; totalEmissiveRadiance += vec3(.05, .10, .30) * uNuit * smoothstep(.2, 2.4, vLo.y);` },
      laque: { rug: 0.18, cc: 1, c: 0x0d0d12 }, noir: { rug: 0.42, c: 0x15161a }, laiton: { rug: 0.22, metal: 1, c: 0xd9a85c }, vitre: { rug: 0.04, c: 0xa8c4d4, tr: 0.13 }, verre: { rug: 0.02, c: 0xdfeef0, tr: 0.22, cc: 1 },
      glace: { rug: 0.05, c: 0xeaf4f6, tr: 0.45 }, flacon: { rug: 0.06, cc: 1, col: 0x2c6a48, f: `diffuseColor.rgb = uCol * .5; totalEmissiveRadiance += uCol * uNuit * .55 * (.4 + .6 * h2(floor(vW.xz * 9.))); rugD = .06; relD = 0.;` },
      papier: { rug: 0.8, f: 'diffuseColor.rgb = vec3(.85, .80, .68) * (.8 + .3 * step(.5, fract(vLo.y * 60.))); rugD = .8; relD = 0.;' },
      jus: { rug: 0.08, cc: 1, col: 0xe8742a, f: `diffuseColor.rgb = uCol; totalEmissiveRadiance += uCol * uNuit * .28; rugD = .08; relD = 0.;` },
      fondbar: { rug: 0.4, f: `float e = fract((vW.y - uC.y) / .45); diffuseColor.rgb = vec3(.30, .18, .10); totalEmissiveRadiance += vec3(1.25, .62, .22) * uNuit * (.35 + .65 * exp(-e * 3.)); rugD = .4; relD = 0.;` },
      lueur: { rug: 0.4, cc: 0.3, f: `diffuseColor.rgb = vec3(.94, .88, .78); rugD = .4; relD = 0.; totalEmissiveRadiance += vec3(3.2, 1.9, .85) * uNuit;` },
      terre: { rug: 0.7, f: `float bas = clamp(smoothstep(.535, .525, vLo.y) + step(.40, length(vLo.xz)), 0., 1.); diffuseColor.rgb = mix(vec3(.10, .07, .05), vec3(.16, .16, .18), bas); rugD = .6; relD = n2(vLo.xz * 60.) * .001;` },
      neonambre: NEON('1.', '.52', '.14', '2.2'), neonviolet: NEON('.52', '.20', '1.', '2.0'), neonrose: NEON('1.', '.13', '.42', '2.8'), neonbleu: NEON('.16', '.42', '1.', '2.6')
    };
    const DE = LY.Decor({ lie, U, DECOR, glsl: G_BRUIT, cle: 'toit-', repli: 'pierre', tex: (k) => /^(pont|noyer|bois)$/.test(k) ? tBois : tDalle }), decor = DE.mat;

    /* ---------- Lampes calculées : bleu (lits), rose (banquette), ambre (bar), violet (guirlandes), orange (brasero), rose (piste) ---------- */
    [[-6.4, 2.15, -3.6, 10, 0.55, 1.05, 3.1], [-5.0, 0.75, 4.1, 6.5, 3.4, 0.45, 1.25], [10.3, 2.35, -2.6, 8.5, 2.0, 1.1, 0.5], [0.6, 3.1, 0.2, 13, 1.55, 0.85, 2.3], [2.5, 0.75, 4.2, 6, 3.3, 1.35, 0.35], [7.6, 2.9, 3.4, 10, 2.5, 0.55, 1.5]]
      .forEach((l, i) => { U.uLa.value[i].set(C.x + l[0], SOL + l[1], C.z + l[2], l[3]); U.uLc.value[i].set(l[4], l[5], l[6]); });

    /* ---------- Chargement du décor ---------- */
    const ch = (f) => new Promise((res, rej) => new THREE.GLTFLoader().load(f, (g) => { const m = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((q) => { if (q.isMesh) m[q.name] = q.geometry; else if (q.name === 'cou') m.cou = q.position.clone(); }); res(m); }, undefined, rej));
    const suf = () => tel() ? '_m' : '';
    let etat = 0, vieE = 0, OBJ = null, ville = null;
    const morceaux = (nom, f) => { for (const k in OBJ) if (k.indexOf(nom) === 0 && DECOR[k.slice(nom.length)]) f(k, k.slice(nom.length)); };
    function objet(nom, col) { const g = new THREE.Group(); morceaux(nom, (k, mt) => { const t = DECOR[mt].tr, q = mesh(OBJ[k], decor(mt, col && col[mt]), !t); q.name = k; if (t) q.renderOrder = mt === 'verre' ? 5 : 4; g.add(q); }); return g; }
    function serie(nom, list, col, y0) {
      const o3 = new THREE.Object3D(); morceaux(nom, (k, mt) => { const t = DECOR[mt].tr, im = new THREE.InstancedMesh(OBJ[k], decor(mt, col && col[mt]), list.length);
        list.forEach((p, i) => { o3.position.set(p[0], p[3] === undefined ? D : D + p[3], p[1]); o3.rotation.y = p[2] || 0; o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); }); im.name = k; im.castShadow = !t; im.receiveShadow = true; im.frustumCulled = false; if (t) im.renderOrder = 5; gDecor.add(im); });
    }
    const tab = (r, a) => [12.6 + r * Math.cos(a), -2.6 + r * Math.sin(a)];
    const PL = {
      cabanon: [[-10.6, -5.0, 0], [-6.4, -5.0, 0], [-2.2, -5.0, 0]], banquette: [[-5.0, 3.95, Math.PI], [2.5, 4.15, Math.PI]], brasero: [[2.5, 3.75, 0]],
      basse: [[-5.0, 3.75, 0], [-8.5, -2.95, 0], [-4.3, -2.95, 1]], haute: [[3.2, -4.8, 0], [6.4, -4.9, 1], [6.6, 0.4, 2]], enceinte: [[10.0, 6.1, Math.PI + 0.5], [10.1, 3.0, -Math.PI / 2 - 0.35]],
      tabouret: [2.35, 2.72, 3.14, 3.55, 3.95].map((a, i) => { const p = tab(2.95, a); return [p[0], p[1], i]; }), bac: [[-13.7, -6.4, 0], [-13.7, 6.3, 2], [0.5, -6.35, 1], [8.6, 6.35, 3], [-0.9, 6.35, 4]]
    };
    PL.photophore = [[-5.2, 3.6, 0, 0.418], [-4.8, 3.95, 0, 0.418], [-8.35, -3.05, 0, 0.418], [-4.45, -2.85, 0, 0.418], [3.30, -4.95, 0, 1.098], [6.45, -5.0, 0, 1.098], [6.5, 0.3, 0, 1.098]].concat([2.5, 2.95, 3.4, 3.8].map((a) => tab(2.42, a).concat([0, 1.10])));
    PL.coupe = [[-5.05, 4.0, 0, 0.418], [6.72, 0.5, 0, 1.098], [6.25, -4.85, 0, 1.098]].concat([tab(2.45, 2.65).concat([0, 1.10])]); PL.court = [[-4.75, 3.55, 0, 0.418], [-8.6, -2.85, 0, 0.418], [3.0, -4.7, 0, 1.098]].concat([tab(2.45, 3.62).concat([0, 1.10])]);
    PL.bouteille = []; for (let e = 0; e < 3; e++) for (let i = 0; i < 9; i++) if ((i * 7 + e * 5) % 11 !== 3) PL.bouteille.push([13.74, -4.25 + i * 0.42 + ((i * 13 + e * 7) % 5) * 0.02, i, 0.985 + [0, 0.455, 0.9][e]]);
    function charge() {
      etat = 1; if (!envs.length) faitEnv(); const s = suf();
      Promise.all([ch('assets/rooftop/toit' + s + '.glb'), ch('assets/rooftop/toit_objets' + s + '.glb'), ch('assets/piscine/piscine_objets' + s + '.glb')]).then(([p, ob, pi]) => {
        OBJ = ob; for (const k in pi) if (/^bac/.test(k)) OBJ[k] = pi[k];
        const t0 = pi['tel.noir']; if (t0) { OBJ.telMain = t0.clone(); OBJ.telMain.translate(-0.03, -0.0757, 0.01).rotateY(1.134).rotateZ(Math.PI / 2).rotateY(Math.PI / 2); }
        for (const k in p) { if (!DECOR[k]) continue; const q = mesh(p[k], decor(k), k !== 'vitre' && !/^(neon|lueur)/.test(k)); q.name = 'rooftop-' + k; if (k === 'vitre') q.renderOrder = 3; gDecor.add(q); }
        for (const k in PL) { if (k !== 'bouteille') serie(k, PL[k]); else [0x2c6a48, 0xa85a1c, 0x8a9fb4].forEach((c, i) => serie(k, PL[k].filter((_, j) => j % 3 === i), { flacon: c })); }
        faitVille(); etat = 2; palmes(); if (vieE === 1) vieE = 0;
      }).catch((e) => { etat = -1; console.warn('LY10 : bar-terrasse indisponible.', e && e.message); });
    }
    function palmes() {
      const G = LY.Glb; if (!G || G.failed || etat !== 2) return; if (!G.ready) { setTimeout(palmes, 800); return; }
      const n = G.prop('palmier'); if (n) gDecor.add(G.place(n, PL.bac.map((b, i) => ({ x: b[0], y: D + 0.5, z: b[1], rot: i * 2.3, s: 0.42 + (i % 3) * 0.05 })), { wind: true }));
    }
    /* La ville au loin (dessinée sur une sphère autour de la caméra, derrière les vrais immeubles) et les points lumineux flous. */
    function faitVille() {
      const m = new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: U, extensions: { derivatives: true },
        vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p; }',
        fragmentShader: `varying vec3 vD; uniform float uT, uNuit; ${G_VILLE}\n void main(){ vec4 c = villeN(normalize(vD), uT); gl_FragColor = vec4(c.rgb, c.a * smoothstep(.25, .7, uNuit)); }` });
      const g = new THREE.CylinderGeometry(1, 1, 0.75, 96, 1, true); g.translate(0, 0.30, 0);
      ville = new THREE.Mesh(g, m); ville.frustumCulled = false; ville.renderOrder = -1; ville.name = 'rooftop-ville'; root.add(ville);
      const N = tel() ? 60 : 130, p = new Float32Array(N * 3), c = new Float32Array(N * 3), z = new Float32Array(N); let s = 31; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < N; i++) { const a = r() * 6.2832, e = -0.03 + Math.pow(r(), 1.8) * 0.17; p.set([Math.cos(a), e, Math.sin(a)], i * 3); c.set([[1, .62, .26], [1, .45, .18], [1, .25, .5], [.45, .6, 1], [1, .8, .55]][Math.floor(r() * 5)], i * 3); z[i] = 0.35 + r() * 0.75; }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.setAttribute('t', new THREE.BufferAttribute(z, 1));
      const pt = new THREE.Points(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: Object.assign({ uPx: { value: 1 } }, U),
        vertexShader: 'attribute vec3 color; attribute float t; uniform float uPx, uT; varying vec3 vC; void main(){ vC = color * (.75 + .25 * sin(uT * (.6 + t) + t * 40.)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = t * uPx; }',
        fragmentShader: 'varying vec3 vC; uniform float uNuit; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .82, r) * (.55 + .45 * smoothstep(.55, .95, r)); gl_FragColor = vec4(vC * a * .30 * uNuit, 1.); }' }));
      pt.frustumCulled = false; pt.renderOrder = -1; ville.add(pt); ville.userData.pt = pt;
    }

    /* ---------- Quatre personnes en gros plan ---------- */
    const vers = (x, z, a, b) => Math.atan2(a - x, b - z);
    const HEROS = {
      maya: { p: [9.62, -2.62], y: D + 0.005, r: vers(9.62, -2.62, 5.4, 0.6), eau: 0, rug: 0.42, cheveux: 0xa89080, maillot: 0x06291f, sec: 1, verni: 0x100e10, relief: ['haut'] },
      dana: { debout: 1, p: [0.15, 0.95], y: D + 0.026, r: vers(0.15, 0.95, -0.9, 3.4) , rug: 0.46, cheveux: 0x8a8088, maillot: 0x9a1230, jupe: 0x9a1230, sec: 1, verni: 0x100e10 },
      karim: { debout: 1, p: [1.25, 1.95], y: D + 0.004, r: vers(1.25, 1.95, -0.7, 1.9), rug: 0.5, peau: 0xe0cfc4, cheveux: 0x8a7c74, chaussures: 0x4a3a34, relief: ['haut', 'chaussures'] },
      boris: { debout: 1, p: [3.2, -4.12], y: D + 0.016, r: Math.PI, rug: 0.5, relief: ['haut', 'chaussures'] }
    };
    function chargeVie() {
      vieE = 1; const s = suf();
      Promise.all(Object.keys(HEROS).map((n) => ch('assets/heros/' + n + s + '.glb').then((m) => { const h = Object.assign({}, HEROS[n]), q = HR.monte(n, m, h, gVie); q.g.position.set(h.p[0], h.y, h.p[1]); q.g.rotation.y = h.r; })))
        .then(() => { accessoires(); const pret = () => { if (vieE !== 1) return; if (attend > 0) setTimeout(pret, 120); else vieE = 2; }; pret(); })
        .catch((e) => { vieE = -1; console.warn('LY10 : clients du bar-terrasse indisponibles.', e && e.message); });
    }
    const qui = (n) => gens.find((q) => q.n === n);
    function accessoires() {
      const v = (n, ob, x, y, z, c) => { const g = objet(ob, { jus: c }); g.position.set(x, y, z); qui(n).g.add(g); };
      v('maya', 'coupe', -0.172, 1.215, 0.515, 0xf0a02a); v('dana', 'coupe', 0.175, 1.181, 0.350, 0xe83a5a); v('karim', 'court', -0.202, 1.205, 0.455, 0xc8741c);
      gVie.traverse((q) => { if (q.isMesh) q.frustumCulled = false; });
    }

    /* ---------- Autour : clients, danseurs, barman, aux platines (js/fete.js : tenues de soirée, gestes, verres) ---------- */
    const FE = LY.Fete, de = (x, z, a, b) => Math.atan2(z - b, a - x), obst = [].concat(PL.cabanon.map((p) => [p[0], p[1], 2.25]), PL.banquette.map((p) => [p[0], p[1] + 0.3, 2.55]), PL.haute.map((p) => [p[0], p[1], 0.62]), PL.basse.map((p) => [p[0], p[1], 0.7]), PL.enceinte.map((p) => [p[0], p[1], 0.75]), PL.bac.map((p) => [p[0], p[1], 0.75]), PL.tabouret.map((p) => [p[0], p[1], 0.5]),
      Object.keys(HEROS).map((n) => [HEROS[n].p[0], HEROS[n].p[1], 1.0]), [[12.6, -2.6, 2.75], [11.4, 5.0, 1.5], [-13, 0.6, 1.9], [-0.6, 3.2, 1.7], [-1.6, 5.4, 1.5], [8.3, -1.2, 0.9]]);
    const LISTE = (() => { // les plus utiles d'abord : le téléphone n'en montre que le début
      let g = 77; const r = () => (g = (g * 16807) % 2147483647) / 2147483647, L = [], G1 = (q) => L.push(FE.gens(q)), f = true;
      const arc = (cx, cz, a, clip, femme) => { const x = cx + 1.70 * Math.cos(a), z = cz + 1.70 * Math.sin(a); G1({ x, z, yaw: de(x, z, cx, cz), clip, h: 0.465, femme }); };
      const siege = (x, z, yaw, clip, femme) => G1({ x, z, yaw, clip, h: 0.50, femme }), haut1 = (k, a, clip, femme) => { const t = PL.haute[k], x = t[0] + 0.66 * Math.cos(a), z = t[1] + 0.66 * Math.sin(a); G1({ x, z, yaw: de(x, z, t[0], t[1]), clip, femme }); };
      G1({ x: 12.75, z: -2.5, yaw: Math.PI, clip: 'barman', femme: false, haut: 0x16161a, v: 1 }); G1({ x: 12.75, z: 5.0, yaw: Math.PI, clip: 'platines', femme: false, haut: 0x1a1c24, v: 0 });
      arc(-5.0, 3.95, 1.05, 'assis', true); arc(-5.0, 3.95, 1.95, 'assis2', false); L.push(...FE.groupe(6.0, 2.9, 4, 'danse', r, { a: 0.5 })); haut1(2, -1.2, 'accoude', false); haut1(2, 0.6, 'rit', true);
      siege(-6.0, -4.18, -1.2, 'assis2', true); siege(-7.0, -4.15, -1.9, 'assis', false); L.push(...FE.groupe(-1.2, -0.9, 3, 'toast', r, { a: 2.2 })); haut1(0, 1.0, 'accoude', true); haut1(0, 2.6, 'parle', false); haut1(1, 0.4, 'verre', false); haut1(1, 2.0, 'rit', true);
      siege(-2.5, -4.16, -1.5, 'assis', true); arc(2.5, 4.15, 1.15, 'assis2', true); arc(2.5, 4.15, 2.05, 'assis', false); L.push(...FE.groupe(4.3, 4.6, 2, 'danse', r, { a: 1.3 })); siege(-10.3, -4.15, -1.4, 'assis2', false);
      const libre = (x, z) => Math.abs(x) < 13.7 && Math.abs(z) < 6.3 && obst.every((o) => Math.hypot(o[0] - x, o[1] - z) > o[2]) && L.every((o) => Math.hypot(o.x - x, o.z - z) > 0.66), jeux = ['toast', 'film', 'rire', 'danse', 'cause'];
      for (let e = 0, k = 0; e < 1400 && L.length < 72; e++) { const x = (r() * 2 - 1) * 13.4, z = (r() * 2 - 1) * 6.2, n = 2 + Math.floor(r() * 3), q = FE.groupe(x, z, n, x > 3 && z > 0.5 ? 'danse' : jeux[k % 5], r); if (q.every((p) => libre(p.x, p.z))) { L.push(...q); k++; } }
      return L; })();
    const JOUR = (() => { const r = () => 0.37, T0 = [[4, 0xe8dcc8, 0x8a7a62], [0, 0x9ab4c4, 0x4a4a44], [10, 0x2f7480, 0x27324a], [2, 0xf0ece4, 0x3a4a60], [5, 0x7a9a7c, 0xd8cdb8], [1, 0x34486a, 0xb8a888], [11, 0xd8b45a, 0xf0e8da]]; // l'après-midi : quelques clients en tenue de ville
      return [[-5.85, 5.42, 0, 'assis2', 0.465], [-4.35, 5.52, 0, 'assis', 0.465], [6.18, 1.02, 2, 'parle'], [7.22, 0.70, 2, 'verre'], [-7.0, -4.15, -1.9, 'assis', 0.50], [-1.9, -0.4, 9, 'ecoute'], [-1.25, -1.0, 9, 'selfie']].map((p, i) => { const c = p[2] === 0 ? PL.banquette[0] : p[2] === 2 ? PL.haute[2] : null, t = T0[i];
        return FE.gens({ x: p[0], z: p[1], yaw: c ? de(p[0], p[1], c[0], c[1]) : p[2] === 9 ? (i === 5 ? de(p[0], p[1], -1.25, -1.0) : de(p[0], p[1], -13, -4)) : p[2], clip: p[3], h: p[4], v: t[0], haut: t[1], bas: t[2], femme: t[0] > 3 }); }); })();
    let SO = null, JO = null; const colGens = [];   // collisions des personnes : seulement quand elles sont là
    function scenes() { const pie = (nom, col) => { const L = []; objet(nom, col).children.forEach((q) => L.push([q.geometry, q.material, q.renderOrder])); return L; };
      const tel1 = OBJ.telMain || null, ob = { v: pie('coupe', { jus: 0xf0a02a }), s: pie('court', { jus: 0xc8741c }) }; if (tel1) ob.t = [[tel1, matTel, 0]];
      SO = FE.scene(LISTE, { nom: 'rooftop-soir', soir: true, y: D, objets: ob, libre: (p) => !JO.pris(p) }); JO = FE.scene(JOUR, { nom: 'rooftop-jour', y: D, objets: ob }); gFoule.add(SO.group, JO.group); }
    const matTel = new THREE.MeshBasicMaterial({ color: 0x1b1d24 });
    /* Vie réelle : quelques clients l'après-midi, le toit se remplit dès 18 h, plein de 20 h à 1 h, vide ensuite. */
    const T_JOUR = [[12, 0], [14, 0.6], [15.5, 1], [18, 1], [19, 0], [36, 0]], T_SOIR = [[17.9, 0], [18, 0.12], [20, 1], [24.8, 1], [25.4, 0.25], [25.7, 0], [41, 0]];
    function animeFoule() { if (!SO) scenes(); const gx = LY.gfx, h0 = gx.hLod, l = gx.lod, tj = FE.taux(T_JOUR), ts = FE.taux(T_SOIR); if (tel()) gx.hLod = l < 1 ? [1.8, 4] : [2, 4.5];   // téléphone : silhouettes légères de près, pour cette foule seulement
      if (tj > 0 || JO.n) JO.anime(tj * JOUR.length); if (ts > 0 || SO.n) SO.anime(ts ? Math.max(2, ts * (l < 1 ? 20 : l < 2 ? 28 : l < 3 ? 56 : 72)) : 0); if (tel()) gx.hLod = h0; }

    /* ---------- Collisions et accès ---------- */
    (function sols() {
      const y1 = SOL, add = (x0, z0, x1, z1, a, b) => W.addCollider({ x0: C.x + x0, x1: C.x + x1, z0: C.z + z0, z1: C.z + z1, y0: a, y1: b, on: true, tag: 'rooftop' }), rond = (x, z, r, h) => add(x - r, z - r, x + r, z + r, y1, SOL + h);
      add(-14.5, -7.13, 14.5, 7.13, H - 1, y1); const gx = 14.3, gz = 6.9, h = SOL + 1.0; add(-gx - .2, -gz, -gx, gz, y1, h); add(gx, -gz, gx + .2, gz, y1, h); add(-gx, -gz - .2, gx, -gz, y1, h); add(-gx, gz, gx, gz + .2, y1, h);
      PL.cabanon.forEach((p) => { add(p[0] - 1.6, p[1] - 1.4, p[0] + 1.6, p[1] + 0.7, y1, SOL + 0.5); add(p[0] - 1.86, p[1] - 1.48, p[0] + 1.86, p[1] - 1.3, y1, SOL + 2.6); });
      PL.banquette.forEach((p) => { add(p[0] - 1.3, p[1] + 1.2, p[0] + 1.3, p[1] + 2.2, y1, SOL + 0.9); add(p[0] - 2.18, p[1] + 0.2, p[0] - 1.3, p[1] + 1.7, y1, SOL + 0.9); add(p[0] + 1.3, p[1] + 0.2, p[0] + 2.18, p[1] + 1.7, y1, SOL + 0.9); });
      rond(2.5, 3.75, 0.5, 0.45); PL.basse.forEach((p) => rond(p[0], p[1], 0.38, 0.42)); PL.haute.forEach((p) => rond(p[0], p[1], 0.3, 1.1)); PL.enceinte.forEach((p) => rond(p[0], p[1], 0.35, 1.9)); PL.tabouret.forEach((p) => rond(p[0], p[1], 0.18, 0.8)); PL.bac.forEach((p) => rond(p[0], p[1], 0.42, 2.5));
      for (let i = 0; i < 9; i++) { const p = tab(2.05, 1.75 + i * 0.35); rond(p[0], p[1], 0.42, 1.12); } add(13.5, -5.2, 14.3, 0, y1, SOL + 2.8); add(10.9, 3.7, 11.9, 6.3, y1, SOL + 1.05);
      const gen = (x, z) => { const b = { x0: C.x + x - .24, x1: C.x + x + .24, z0: C.z + z - .24, z1: C.z + z + .24, y0: y1, y1: SOL + 1.75, on: false, tag: 'rooftop' }; W.addCollider(b); colGens.push(b); };
      for (const n in HEROS) gen(HEROS[n].p[0], HEROS[n].p[1]); for (const p of LISTE.concat(JOUR)) gen(p.x, p.z);
    })();
    const BAS = { x: C.x + 11.2, y: 0.16, z: LY.ROOFTOP[3] + 1.3 }, HAUT = { x: C.x - 13.0, y: SOL + 0.02, z: C.z + 0.6 };
    const va = (p, yaw, msg) => fade(() => { P.pos.set(p.x, p.y, p.z); P.vy = 0; P.vel.set(0, 0); o.getCam().yaw = yaw; }, msg);
    const dit = (n, L) => { let i = 0; const p = HEROS[n].p; W.interactions.push({ x: C.x + p[0], z: C.z + p[1], r: 1.7, y: SOL, label: 'Parler', act: () => { if (!soir()) return; if (LY.game && LY.game.say) LY.game.say(n[0].toUpperCase() + n.slice(1), L[i++ % L.length]); } }); };
    const soir = () => { if ((life.night || 0) > 0.3) return true; toast('Le bar ouvre à la tombée de la nuit.'); return false; };
    W.interactions.push({ x: BAS.x, z: BAS.z, r: 1.8, y: BAS.y, label: 'Bar sur le toit — monter', act: () => va(HAUT, -Math.PI / 2, (life.night || 0) > 0.3 ? 'La ville s’allume tout autour.' : 'Le bar ouvre à la tombée de la nuit.') });
    W.interactions.push({ x: HAUT.x, z: HAUT.z, r: 1.5, y: HAUT.y, label: 'Redescendre dans la rue', act: () => va(BAS, Math.PI) });
    dit('maya', ['Tu viens d’arriver ? D’ici, on voit toute la ville.', 'Le cocktail à la mangue, sans hésiter.']); dit('dana', ['Cette chanson, je l’adore. Tu danses ?', 'Trouve-toi une place près du feu, c’est la meilleure.']);
    dit('karim', ['Belle soirée, hein ? On reste jusqu’à la dernière chanson.', 'Le DJ joue mieux quand il y a du monde sur la piste.']); dit('boris', ['Je surveille les verres. Quelqu’un doit bien le faire.', 'Regarde cette tour : elle change de couleur toute la nuit.']);

    /* ---------- Vie ---------- */
    let tier = tel(), hAv = 0;
    const TO = LY.SurToit({ scene, sun, root, camera, C, SOL, cible: [0, 0], actif: () => gFoule.visible, petit: () => tier, lune: () => 1 - 0.6 * (life.night || 0) });
    const vD = new THREE.Vector3(), vE = new THREE.Vector3(), devant = (c) => { camera.getWorldDirection(vE); return gens.some((q) => { const k = HEROS[q.n].p; vD.set(k[0] + C.x, c.y, k[1] + C.z).sub(c); const l = vD.length(); return l < 1 || vD.dot(vE) / l > 0.55; }); }; // un personnage principal est peut-être à l'écran : il ne part pas sous les yeux
    const api = { root, C, D, SOL, gens, U, get foule() { return SO; }, get jour() { return JO; }, get etat() { return [etat, vieE]; }, get dessus() { return TO.dessus; }, avant: TO.avant, apres: TO.apres,
      update(dt, T) {
        const c = camera.position, d = Math.hypot(c.x - C.x, c.z - C.z), vue = d < (tel() ? 140 : 220) && c.y > -5 && !P.room && !P.ly10;
        if (vue && etat === 0) charge();
        if (etat === 2 && tier !== tel()) { vider(); return; }
        root.visible = vue && etat === 2; if (!root.visible) { LY.Glb.lampes.rend(U); return; }
        const n = life.night || 0, haut = d < (tel() ? 40 : 55) && c.y > H - 2, hr = LY.heure || 0, pres = haut && (hr >= 19 || hr < 1.25); if (pres && vieE === 0) chargeVie();
        const saut = Math.abs(((hr - hAv + 36) % 24) - 12) > 0.15; hAv = hr; if (!haut || !gVie.visible || pres || saut || !devant(c)) gVie.visible = pres && vieE === 2; gFoule.visible = haut; if (haut) animeFoule();
        colGens.forEach((b, i) => { const k = i - 4; b.on = haut && !!SO && (k < 0 ? gVie.visible : k < LISTE.length ? SO.etat === 2 && SO.present(k) : JO.etat === 2 && JO.present(k - LISTE.length)); });
        LY.Glb.lampes[haut ? 'donne' : 'rend'](U); U.uT.value = T; U.uNuit.value = n; U.uL.value.copy(LY.SUN_DIR); U.uIbl.value = 0.55 + 0.35 * n;
        const ne = n > 0.5 ? 1 : 0; if (ne !== nuitE) { nuitE = ne; for (const m of mats) m.envMap = envs[ne]; }
        ville.visible = haut && n > 0.2; if (ville.visible) { ville.position.copy(c).sub(C); ville.scale.setScalar(camera.far * 0.9); ville.userData.pt.material.uniforms.uPx.value = renderer.domElement.height * 0.035; }
        if (gVie.visible) HR.anime(dt, T, c);
      } };
    function vider() {
      tier = tel(); if (SO) { SO.vider(); JO.vider(); gFoule.clear(); SO = JO = null; } for (const g of [gDecor, gVie]) { g.traverse((q) => { if (q.geometry) q.geometry.dispose(); if (q.isInstancedMesh) q.dispose(); }); g.clear(); }
      if (ville) { ville.geometry.dispose(); ville.userData.pt.geometry.dispose(); root.remove(ville); ville = null; } HR.vider(); DE.vider(); etat = vieE = 0; root.visible = false;
    }
    return api;
  };
})();
