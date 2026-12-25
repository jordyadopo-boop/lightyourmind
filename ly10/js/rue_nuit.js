/* LY10 — la rue de nuit de Solène : deux bars en rez-de-chaussée (Cobalt, Rosa Nox) à côté du Lumen, leurs terrasses, la garde garée, et la salle où l'on entre.
   Décor rigide en Sculta (tools/sculta/rue_nuit). Aucune lumière three.js : les lampes sont calculées dans la matière (LY.Heros). La salle vit dans une poche loin de la ville.
   Rythme réel (LY.heure) : ouverture à 18 h, plein de 21 h à minuit, fermeture à 2 h. */
(function () {
  const G_BRUIT = `float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, r = b - a; return length(q - r * clamp(dot(q, r) / dot(r, r), 0., 1.)); } float lisMin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
    float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;
  const ZF = 32.02, SOL = 0.16, EX = 1.1, ZT = 36.05;                       // plan des façades, trottoir, étirement des façades, terrasses
  const BARS = {
    cobalt: { nom: 'Cobalt', x: -15.5, enduit: 0x24345e, na: 0x2468ff, nb: 0x8a3cff, lampe: [0.55, 1.25, 3.6], lampe2: [1.9, 0.8, 3.3], salle: 0x2c3a78, velours: 0x1c2f6e, tapis: 0x1a2550, st: 'ardent' },
    rosa: { nom: 'Rosa Nox', x: -10.5, enduit: 0x5a1a30, na: 0xff2a78, nb: 0xff3020, lampe: [3.6, 0.6, 1.5], lampe2: [3.4, 0.7, 0.45], salle: 0x6a1e3c, velours: 0x6a1430, tapis: 0x4a1024, st: 'kompa' }
  };
  const TERR = [{ x: -24.2, c: 0xff3c9a }, { x: -15.6, c: 0x5a4cff }, { x: -10.4, c: 0xff3a5c }], PX = (b) => b.x - 1.375 * EX;
  const O = new THREE.Vector3(520, SOL, -800);                                // poche de la salle
  LY.RueNuit = { obstacles: [] };                                             // [x, z] : le mobilier de rue évite les portes, les terrasses et la voiture de la garde
  TERR.forEach((t) => LY.RueNuit.obstacles.push([t.x - 1.6, ZT], [t.x, ZT], [t.x + 1.6, ZT])); LY.RueNuit.obstacles.push([-34.6, 36.1], [-31.8, 36.1], [-17, 33.4], [-12, 33.4]);

  LY.makeRueNuit = function (o) {
    if (!LY.Fete || !LY.Heros || !LY.Decor) return null;
    const SANS_OMBRE = /^(plante|facade|cobalt|rosa|photophore|coupe|court|haute(?!marbre))/;  // téléphone : ces petits objets ne projettent pas d'ombre (ils sont déjà dans celle de l'immeuble)
    const { scene, W, P, camera, renderer, life, fade, toast } = o, FE = LY.Fete, tel = () => (LY.gfx.lod | 0) < 2;
    const root = new THREE.Group(), rue = new THREE.Group(), salle = new THREE.Group(); root.name = 'rueNuit'; salle.position.copy(O); rue.visible = salle.visible = false; root.add(rue, salle); scene.add(root);
    const TL = new THREE.TextureLoader(), img = (f, rep) => { const t = TL.load(f); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = tel() ? 4 : 8; return t; };
    const tBois = img('assets/piscine/bois.jpg', true), tDalle = img('assets/piscine/dalle.jpg', true);

    /* ---------- Matières ---------- */
    const NEON = (k) => ({ rug: 0.4, cc: 0.3, col: 0xff4080, f: `diffuseColor.rgb = mix(vec3(.85), uCol, .45); rugD = .4; relD = 0.; totalEmissiveRadiance += (uCol * ${k} + .10) * (.04 + .35 * uEns * (1. - uNuit) + uNuit);` });
    const COMMUN = {
      pont: { rug: 0.6, f: `vec2 p = vW.xz - uC.xz; float la = p.y / .145, id = floor(la), fs = fract(la), dec = h2(vec2(id, 1.)) * 2.4, bo = (p.x + dec) / 2.4, ib = floor(bo); float hh = h2(vec2(id, ib)); float w = fwidth(p.x) + fwidth(p.y);
          float bj = min(min(fs, 1. - fs) * .145, min(fract(bo), 1. - fract(bo)) * 2.4), jt = (1. - smoothstep(.003, .003 + max(w, .002), bj)) * clamp(.02 / max(w, .004), .25, 1.);
          vec3 t = texture2D(uTex, vec2(p.x * .9 + hh * 7., p.y * 2.2 + hh * 3.)).rgb; float mo = smoothstep(.50, .74, n2(p * .8 + 11.) * .75 + n2(p * 4.) * .25) * step(.5, vNw.y) * smoothstep(.15, .6, uNuit);
          vec3 cD = t * mix(vec3(1.05, .86, .70), vec3(1.35, 1.18, 1.02), hh); cD = mix(cD, cD * .60, mo); cD *= mix(1., .28, jt); diffuseColor.rgb = cD; rugD = mix(.50 + t.r * .25, .16, mo); float lo = smoothstep(.014, .004, w); relD = ((t.r - .4) * .003 * (1. - mo) - jt * .003) * lo; rugD = mix(max(rugD, .34), rugD, lo);` },
      noyer: { rug: 0.4, f: `vec3 t = texture2D(uTex, vec2(vW.y * .8, (vW.x + vW.z) * 1.7)).rgb; diffuseColor.rgb = t * vec3(.95, .62, .42); rugD = .34 + t.r * .3; relD = t.r * .001;` },
      bois: { rug: 0.5, f: `vec3 a = abs(vNw); vec2 g = a.y > .6 ? vLo.xz : a.x > a.z ? vLo.zy : vLo.xy; vec3 t = texture2D(uTex, g * vec2(.9, 1.6) + floor(vLo.zx * 6.) * .13).rgb; diffuseColor.rgb = t * vec3(1.55, 1.25, 1.0); rugD = .42 + t.r * .3; relD = t.r * .001;` },
      marbre: { rug: 0.12, cc: 1, f: `vec2 p = vW.xz * 1.5; float n = n2(p * 1.7 + n2(p * 3.) * 2.), v = pow(1. - abs(n * 2. - 1.), 14.); diffuseColor.rgb = mix(vec3(.045, .045, .055) * (.7 + .6 * n2(p * 6.)), vec3(.55, .46, .36), v * .7); rugD = .14; relD = 0.;` },
      velours: { rug: 0.85, f: `float n = n2(vLo.xz * 30. + vLo.y * 20.); diffuseColor.rgb = uCol * (.75 + .4 * n); vec3 Vw = normalize(cameraPosition - vW); float fr = pow(1. - abs(dot(normalize(vNw), Vw)), 3.); diffuseColor.rgb += uCol * fr * 1.6; rugD = .85; relD = n * .0012;`, col: 0x4a1230 },
      laque: { rug: 0.18, cc: 1, c: 0x0d0d12 },
      noir: { rug: 0.42, c: 0x15161a },
      laiton: { rug: 0.22, metal: 1, c: 0xd9a85c },
      verre: { rug: 0.02, c: 0xdfeef0, tr: 0.22, cc: 1 },
      glace: { rug: 0.05, c: 0xeaf4f6, tr: 0.45 },
      flacon: { rug: 0.06, cc: 1, col: 0x2c6a48, f: `diffuseColor.rgb = uCol * .5; totalEmissiveRadiance += uCol * uNuit * .55 * (.4 + .6 * h2(floor(vW.xz * 9.))); rugD = .06; relD = 0.;` },
      papier: { rug: 0.8, f: 'diffuseColor.rgb = vec3(.85, .80, .68) * (.8 + .3 * step(.5, fract(vLo.y * 60.))); rugD = .8; relD = 0.;' },
      jus: { rug: 0.08, cc: 1, col: 0xe8742a, f: `diffuseColor.rgb = uCol; totalEmissiveRadiance += uCol * uNuit * .28; rugD = .08; relD = 0.;` },
      lueur: { rug: 0.4, cc: 0.3, f: `diffuseColor.rgb = vec3(.94, .88, .78); rugD = .4; relD = 0.; totalEmissiveRadiance += vec3(3.2, 1.9, .85) * uNuit;` },
      neona: NEON('2.9'), neonb: NEON('2.3'), neonrose: NEON('2.6'),
      enduit: { rug: 0.55, col: 0x24345e, f: `float n = n2(vLo.xy * 24.); diffuseColor.rgb = uCol * (1.5 + .25 * n); rugD = .5; relD = n * .0008;` }
    };
    const RUE = Object.assign({}, COMMUN, {
      /* Vitrine : une vraie profondeur calculée derrière la vitre (murs, étagères, comptoir, lampes, silhouettes qui bougent), sans un triangle de plus. */
      vitrine: { rug: 0.05, cc: 1, col: 0x2468ff, f: `vec3 d = normalize(vW - cameraPosition); vec3 p = vec3(vLo.xy, 0.); float iz = min(d.z, -1e-3); vec3 q; vec3 c;
          float tx = ((d.x > 0. ? 2.2 : -2.2) - p.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), ty = ((d.y > 0. ? 3.05 : .06) - p.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), tz = -3.5 / iz, t = min(tx, min(ty, tz)); q = p + d * t; float fd = -q.z / 3.5;
          if (t == tz) { c = uCol * .10 + vec3(.05, .03, .02); float dans = step(abs(q.x), 1.85) * step(.95, q.y) * step(q.y, 2.35), e = (q.y - .98) / .45, er = fract(e), id = floor(q.x / .085), bh = .42 + .34 * h2(vec2(id, floor(e)));
              vec3 et = vec3(1.3, .66, .24) * (.25 + .75 * exp(-er * 2.6)); float bo = step(er, bh) * smoothstep(.5, .34, abs(fract(q.x / .085) - .5)) * step(.12, h2(vec2(id, 4.))); et = mix(et, et * mix(vec3(.25, .6, .35), vec3(1., .35, .12), h2(vec2(id, 9.))) * .75, bo); et *= smoothstep(.0, .05, er); c = mix(c, et, dans); }
          else if (t == ty) c = d.y > 0. ? vec3(.02) + uCol * .10 * fd : vec3(.10, .06, .04) * (.5 + fd) + uCol * .05;
          else c = uCol * (.10 + .30 * exp(-pow((q.y - 2.1) * 1.6, 2.))) + vec3(.35, .17, .07) * exp(-6. * length(vec2(q.z + 1.6, q.y - 1.9)));
          float tc = -2.35 / iz; vec3 k = p + d * tc; if (tc < t && k.y < 1.08) { c = vec3(.13, .07, .04) * (.7 + .5 * n2(vec2(k.x * 9., k.y * 2.))); c += uCol * 1.4 * smoothstep(.022, .006, abs(k.y - 1.02)); }
          for (int i = 0; i < 3; i++) { float zi = i == 0 ? -2.0 : i == 1 ? -1.35 : -.7, ti = zi / iz; vec3 s = p + d * ti; if (ti > t) continue; float pas = .80 + .12 * float(i), id = floor(s.x / pas), rgen = h2(vec2(id, float(i) * 3. + 1.)); if (rgen > uMonde) continue;
            float ph = rgen * 40., bx = (id + .5) * pas + (h2(vec2(id, 7.)) - .5) * .28 + .035 * sin(uT * (.9 + rgen) + ph), ht = 1.52 + .16 * h2(vec2(id, 11.)) + .008 * sin(uT * 2.2 + ph); vec2 a = vec2(s.x - bx - .02 * sin(uT * .7 + ph) * (s.y - 1.), s.y - ht);
            float cote = h2(vec2(id, 13.)) > .5 ? 1. : -1., femme = step(.5, h2(vec2(id, 5.))); a.x *= cote;
            float te = length(a * vec2(1.22, .94)) - mix(.108, .122, femme), co = sdSeg(a, vec2(0., -.05), vec2(0., -.26)) - .045, ep = sdSeg(a, vec2(-.125, -.315), vec2(.125, -.315)) - .062;
            vec2 b = vec2(max(abs(a.x) - mix(.145, mix(.095, .135, smoothstep(-.62, -.85, a.y)), smoothstep(-.32, -.62, a.y)), 0.), max(abs(a.y + .58) - .26, 0.)); float tr = length(b) - .035, br = min(sdSeg(a, vec2(.17, -.33), vec2(.235, -.58)), sdSeg(a, vec2(.235, -.58), vec2(.10, -.47))) - .040; vec2 g = vec2(max(abs(a.x) - .085, 0.), max(abs(a.y + 1.15) - .45, 0.)); float ja = length(g) - .035;
            float e = lisMin(lisMin(te, co, .035), lisMin(lisMin(ep, tr, .06), min(br, ja), .02), .045), w = max(fwidth(s.x), .010), al = smoothstep(w, -w, e); vec3 h = mix(vec3(.030, .022, .024), femme > .5 ? uCol * .16 : vec3(.085, .055, .045), smoothstep(-.20, -.27, a.y));
            h += (uCol * .30 + vec3(.22, .11, .045)) * smoothstep(-.045, .0, e) * smoothstep(-.75, .05, a.y) * .45; c = mix(c, h, al); }
          for (int i = 0; i < 4; i++) { vec3 L = vec3(-1.5 + float(i), 2.25, -2.35), v = L - p; float di = length(cross(v, d)); c += vec3(1.5, .85, .38) * (smoothstep(.10, .05, di) + .22 * exp(-di * 7.)); }
          diffuseColor.rgb = vec3(.012); rugD = .04; relD = 0.; totalEmissiveRadiance += c * (.10 * (1. - uNuit) * (1. - uEns) + uEns * mix(.55, 1.15, uNuit));` },
      terre: { rug: 0.9, f: `diffuseColor.rgb = vec3(.13, .09, .06) * (.7 + .6 * n2(vLo.xz * 40.)); rugD = .9; relD = n2(vLo.xz * 60.) * .002;` },
      feuille: { rug: 0.5, ds: 1, f: `float n = h2(floor(vW.xz * 1.7)); diffuseColor.rgb = mix(vec3(.10, .30, .10), vec3(.22, .42, .12), n) * (.45 + 1.8 * clamp(vLo.y * 2., 0., .6)); rugD = .5; relD = 0.;` },
      feubleu: { rug: 0.12, cc: 1, f: `diffuseColor.rgb = vec3(.03, .10, .55); totalEmissiveRadiance += vec3(.10, .35, 2.6) * uNuit * (.25 + .75 * pow(.5 + .5 * sin(uT * 2.4), 6.));` },
      feurouge: { rug: 0.12, cc: 1, f: `diffuseColor.rgb = vec3(.55, .03, .03); totalEmissiveRadiance += vec3(2.2, .12, .08) * uNuit * .18;` },
      police: { rug: 0.3, cc: 1, f: `vec4 tx = texture2D(uTex, vec2((vLo.z > 0. ? vLo.x : -vLo.x) / 1.9 + .5, (vLo.y - .58) / .24)); float co = step(.72, abs(vLo.z)) * step(.5, abs(vNw.z)), ba = step(.58, vLo.y) * step(vLo.y, .82), li = step(.53, vLo.y) * step(vLo.y, .56); if (co * max(ba, li) < .5) discard;
          vec3 b = vec3(.02, .10, .42); vec2 g = floor(vec2(vLo.x, vLo.y - .58) / .06); if (abs(vLo.x) > 1.0) b = mix(b, vec3(.85), mod(g.x + g.y, 2.) * step(.70, vLo.y)); b = mix(b, vec3(.95), tx.a * step(abs(vLo.x), .95)); diffuseColor.rgb = mix(vec3(.62, .04, .05), b, ba); rugD = .3; relD = 0.;` }
    });
    const SALLE = Object.assign({}, COMMUN, {
      mur: { rug: 0.9, col: 0x2c3a78, f: `float u = abs(vNw.x) > abs(vNw.z) ? vLo.z : vLo.x, k = abs(fract(u / .14) - .5) * 2., n = n2(vec2(u, vLo.y) * 26.); diffuseColor.rgb = uCol * (.95 + .3 * n) * mix(.62, 1., smoothstep(.0, .35, 1. - k)); rugD = .82; relD = smoothstep(0., .4, 1. - k) * .004 + n * .0008;` },
      nuit: { rug: 0.4, c: 0x05060c }, miroir: { rug: 0.05, metal: 1, c: 0xc8ccd8 },
      tapis: { rug: 0.95, col: 0x1a2550, f: `float r = length(vLo.xz - vec2(0., .6)), a = smoothstep(.03, .0, abs(fract(r * 1.6) - .5) - .06); diffuseColor.rgb = uCol * (1.2 + .4 * n2(vLo.xz * 70.)) + vec3(.30, .20, .10) * a * .5; rugD = .95; relD = n2(vLo.xz * 90.) * .002;` },
      fondbar: { rug: 0.4, f: `float e = fract((vLo.y - 1.12) / .45); diffuseColor.rgb = vec3(.30, .18, .10); totalEmissiveRadiance += (vec3(1.25, .62, .22) * (.25 + .75 * exp(-e * 3.))) * uNuit * .8; rugD = .4; relD = 0.;` }
    });
    SALLE.lueur = Object.assign({}, COMMUN.lueur);

    /* Un « monde » : ses uniformes, ses reflets, ses lampes, ses matières, ses objets. */
    function monde(D, cle, C, ciel) {
      const U = { uT: { value: 0 }, uC: { value: C }, uNuit: { value: 0 }, uIbl: { value: 1 }, uL: { value: new THREE.Vector3(0, 1, 0) }, uGout: { value: null }, uEns: { value: 0 }, uMonde: { value: 0 } }, envs = []; let e0 = 0;
      const H = LY.Heros({ U, env: () => { if (!envs.length) faitEnv(); return envs[e0]; }, img, tel }), K = document.createElement('canvas'); K.width = 512; K.height = 64;
      const g = K.getContext('2d'); g.fillStyle = '#fff'; g.font = '700 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GARDE  SOLÈNE', 256, 34); const tP = new THREE.CanvasTexture(K); tP.anisotropy = 8;
      const DE = LY.Decor({ lie: H.lie, U, DECOR: D, glsl: 'uniform float uEns, uMonde; ' + G_BRUIT, cle, repli: 'noir', fin: { police: ' ' }, tex: (k) => k === 'police' ? tP : /^(pont|noyer|bois)$/.test(k) ? tBois : tDalle });
      function faitEnv() {
        const pm = new THREE.PMREMGenerator(renderer), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { n: { value: 0 } }, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `varying vec3 v; uniform float n; float ta(vec3 d, vec3 c, float r){ return smoothstep(r, r * .35, distance(d, normalize(c))); } void main(){ vec3 d = normalize(v), c; ${ciel} gl_FragColor = linearToOutputTexel(vec4(c, 1.)); }` }), es = new THREE.Scene(), b = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), m); es.add(b);
        for (const n of [0, 1]) { m.uniforms.n.value = n; envs[n] = pm.fromScene(es, 0.01).texture; } b.geometry.dispose(); m.dispose(); pm.dispose();
      }
      const M = { U, H, OBJ: {}, decor: DE.mat, nuit(n) { const e = n > 0.5 ? 1 : 0; if (e !== e0) { e0 = e; if (envs.length) for (const m of H.mats) m.envMap = envs[e]; } },
        lampes: (L) => L.forEach((l, i) => { U.uLa.value[i].set(l[0], l[1], l[2], l[3]); U.uLc.value[i].set(l[4][0] * l[5], l[4][1] * l[5], l[4][2] * l[5]); }),
        morceaux: (nom, f) => { for (const k in M.OBJ) if (k.indexOf(nom) === 0 && D[k.slice(nom.length)]) f(k, k.slice(nom.length)); },
        objet(nom, col, g) { g = g || new THREE.Group(); M.morceaux(nom, (k, mt) => { const t = D[mt].tr, q = H.mesh(M.OBJ[k], DE.mat(mt, col && col[mt]), !t && !/^(neon|lueur|vitrine)/.test(mt) && !(tel() && SANS_OMBRE.test(k))); q.name = k; if (t) q.renderOrder = mt === 'verre' ? 5 : 4; g.add(q); }); return g; },
        serie(g, nom, list, col) { const o3 = new THREE.Object3D(); if (list.length) M.morceaux(nom, (k, mt) => { const t = D[mt].tr, im = new THREE.InstancedMesh(M.OBJ[k], DE.mat(mt, col && col[mt]), list.length); list.forEach((p, i) => { o3.position.set(p[0], p[3] || 0, p[1]); o3.rotation.y = p[2] || 0; o3.scale.setScalar(p[4] || 1); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); }); im.name = k; im.castShadow = !t && !(tel() && SANS_OMBRE.test(k)); im.receiveShadow = true; im.frustumCulled = false; if (t) im.renderOrder = 5; g.add(im); }); },
        vide(g) { g.traverse((q) => { if (q.isInstancedMesh) q.dispose(); }); g.clear(); }, vider() { for (const k in M.OBJ) M.OBJ[k].dispose(); M.OBJ = {}; H.vider(); DE.vider(); } };
      return M;
    }
    const MR = monde(RUE, 'rue-', new THREE.Vector3(-15.6, 0, ZT), `vec3 j = mix(vec3(.80, .89, .97), vec3(.20, .43, .80), pow(clamp(d.y, 0., 1.), .55)); if (d.y < 0.) j = mix(vec3(.45, .38, .32), vec3(.25, .21, .18), smoothstep(0., -1., d.y));
        vec3 k = mix(vec3(.10, .05, .13), vec3(.012, .018, .05), smoothstep(0., .5, d.y)); if (d.y < 0.) k = vec3(.05, .03, .05); k += vec3(.9, .15, .5) * ta(d, vec3(-.4, .1, -1.), .35) + vec3(.2, .4, 1.4) * ta(d, vec3(.4, .1, -1.), .30) + vec3(1.2, .7, .3) * ta(d, vec3(1., .3, .5), .16) + vec3(1.1, .65, .3) * ta(d, vec3(-1., .3, .5), .16); c = mix(j, k, n);`);
    const MS = monde(SALLE, 'salle-', O, `c = mix(vec3(.05, .03, .05), vec3(.02, .015, .025), abs(d.y)); c += vec3(1.7, .85, .32) * ta(d, vec3(0., .12, -1.), .45) + vec3(.35, .25, .9) * ta(d, vec3(1., .35, .1), .30) + vec3(.9, .16, .45) * ta(d, vec3(-1., .35, .1), .30) + vec3(1.4, .8, .35) * ta(d, vec3(.2, 1., -.4), .22);`);
    const ch = (f) => new Promise((res, rej) => new THREE.GLTFLoader().load(f, (g) => { const m = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((q) => { if (q.isMesh) m[q.name.replace(/\./g, '')] = q.geometry; }); res(m); }, undefined, rej));
    const FICH = { rue: 'assets/rue_nuit/rue', salle: 'assets/rue_nuit/salle', toit: 'assets/rooftop/toit_objets', pisc: 'assets/piscine/piscine_objets' }, lis = (...n) => Promise.all(n.map((k) => ch(FICH[k] + (tel() ? '_m' : '') + '.glb')));
    const copie = (M, src, re) => { for (const k in src) if (re.test(k)) M.OBJ[k] = src[k]; else src[k].dispose(); };
    const matTel = new THREE.MeshBasicMaterial({ color: 0x1b1d24 }), RT = /^(haute|basse|photophore|coupe|court|bouteille|tabouret|enceinte|banquette)/;
    function mains(M, pi) { // verres et téléphones tenus en main
      const t0 = pi.telnoir; if (t0) { M.OBJ.telMain = t0.clone(); M.OBJ.telMain.translate(-0.03, -0.0757, 0.01).rotateY(1.134).rotateZ(Math.PI / 2).rotateY(Math.PI / 2); } for (const k in pi) pi[k].dispose();
      const pie = (nom, col) => M.objet(nom, col).children.map((q) => [q.geometry, q.material, q.renderOrder]), ob = { v: pie('coupe', { jus: 0xf0a02a }), s: pie('court', { jus: 0xc8741c }) }; if (M.OBJ.telMain) ob.t = [[M.OBJ.telMain, matTel, 0]]; return ob;
    }
    const de = (x, z, a, b) => Math.atan2(z - b, a - x), alea = (g) => () => (g = (g * 16807) % 2147483647) / 2147483647;   // yaw pour regarder (a, b)

    /* ---------- Heures ---------- */
    const T_ENS = [[17.3, 0], [18, 1], [26, 1], [26.4, 0]], T_RUE = [[17.5, 0], [18, .15], [19.5, .45], [21, 1], [24, 1], [25, .55], [25.8, .2], [26.2, .04], [27, 0]], T_SALLE = [[17.8, 0], [18, .12], [19.5, .4], [21, 1], [24, 1], [25, .55], [25.8, .2], [26, .08], [26.1, 0]];
    const heure = () => LY.heure || 0, ouvert = () => { const h = heure(); return h >= 18 || h < 2; };

    /* ---------- Gens de la rue : devant les bars, aux terrasses, en couple sur le quai. L'ordre est celui des arrivées. ---------- */
    const RH = 1.02, TABLES = []; TERR.forEach((t) => TABLES.push([t.x - 1.12, ZT - 0.12, 0], [t.x + 1.12, ZT - 0.12, 1]));
    const LISTE = (() => {
      const r = alea(4711), g = (x, z, yaw, clip, femme, h) => FE.gens({ x, z, yaw, clip, femme, h, t: r() }), autour = (i, a, clip, f) => { const T = TABLES[i], x = T[0] + 0.62 * Math.cos(a), z = T[1] + 0.62 * Math.sin(a); return g(x, z, de(x, z, T[0], T[1]), clip, f, 0.02); };
      const L = [], S = -Math.PI / 2, add = (...q) => L.push(...q);
      add(autour(2, -2.4, 'accoude', true), autour(2, -0.5, 'rit', false)); add(...FE.groupe(-8.9, 33.35, 3, 'toast', r, { a: 1.1 })); add(autour(4, 3.1, 'verre', false), autour(4, -1.2, 'parle', true));
      add(g(-14.9, 33.22, S - 0.12, 'pose', true), g(-14.35, 33.3, S + 0.05, 'selfie', false), g(-13.8, 33.22, S + 0.2, 'rit', true)); add(autour(0, -2.0, 'parle', false), autour(0, -0.3, 'verre', true));
      add(g(-22.0, 46.4, -Math.PI / 2 + 0.3, 'ecoute', true), g(-21.35, 46.35, Math.PI + 0.2, 'parle', false)); add(autour(3, -1.6, 'trinque', true), autour(3, 3.3, 'trinque', false), autour(3, 0.1, 'rit', true));
      add(...FE.groupe(-19.2, 33.05, 3, 'rire', r, { a: 0.4 })); add(autour(5, -2.6, 'rit', true), autour(5, -0.6, 'accoude', false)); add(autour(1, -2.7, 'verre', false), autour(1, -1.3, 'rit', true), autour(1, 0.2, 'parle', false)); add(...FE.groupe(-6.7, 33.6, 3, 'cause', r, { a: 2.0 })); add(autour(2, 0.6, 'verre', true));
      add(...FE.groupe(-23.0, 33.2, 4, 'film', r, { a: -1.4 })); add(g(-9.0, 46.6, S, 'filme', true), g(-8.4, 46.7, S + 0.4, 'ecoute', false)); add(...FE.groupe(-33.6, 33.1, 3, 'rire', r, { a: 2.6 })); add(autour(4, 0.5, 'rit', false), autour(0, 3.4, 'accoude', false));
      return L;
    })();

    /* ---------- Rue ---------- */
    let eR = 0, eS = 0, SR = null, SS = null, sol = [], bar = null, dedans = null, sauve = null, tier = tel(), garde = null; const gR = new THREE.Group(), gS = new THREE.Group(); rue.add(gR); salle.add(gS);
    MR.lampes([[-28, 3.2, 33.7, 9, [3.4, .55, 1.6], 1], [-15.5, 3.2, 33.9, 9, BARS.cobalt.lampe, 1], [-10.5, 3.2, 33.9, 9, BARS.rosa.lampe, 1], [-24.2, 2.6, 36, 6, [2.6, 1.2, .9], .8], [-15.6, 2.6, 36, 6, [1.7, 1.1, 2.4], .8], [-10.4, 2.6, 36, 6, [2.8, 1.1, .8], .8]]);
    function chargeRue() {
      eR = 1; lis('rue', 'toit', 'pisc').then(([a, b, c]) => {
        Object.assign(MR.OBJ, a); copie(MR, b, /^(haute|photophore|coupe|court)/);
        for (const id in BARS) { const B = BARS[id], g = new THREE.Group(), co = { neona: B.na, neonb: B.nb, enduit: B.enduit, vitrine: B.na }; MR.objet('facade', co, g); MR.objet(id, co, g); g.position.set(B.x, SOL, ZF); g.scale.x = EX; gR.add(g); }
        for (const t of TERR) { const g = MR.objet('terrasse', { neona: t.c }); g.position.set(t.x, 0, ZT); gR.add(g); }
        const pl = []; TERR.forEach((t, j) => { const n = tel() ? 8 : 14; for (let i = 0; i < n; i++) pl.push([t.x - 1.98 + 3.96 * i / (n - 1), ZT + 0.76 + 0.03 * Math.sin(i * 3.1), i * 1.7 + j, 0.58, 0.9 + 0.35 * ((i * 7 + j) % 5) / 5]); for (const s of [-1, 1]) for (let i = 0; i < (tel() ? 2 : 4); i++) pl.push([t.x + s * 2.18, ZT - 0.55 + i * (tel() ? 0.6 : 0.32), i * 2.3 + s, 0.58, 0.95]); });
        MR.serie(gR, 'plante', pl); MR.serie(gR, 'haute', TABLES.map((t) => [t[0], t[1], t[2], 0.185])); MR.serie(gR, 'photophore', TABLES.map((t) => [t[0] + 0.05, t[1] - 0.04, 0, 0.185 + 1.098]));
        MR.serie(gR, 'coupe', TABLES.map((t, i) => [t[0] - 0.16, t[1] + 0.1, i, 0.185 + 1.098])); MR.serie(gR, 'court', TABLES.map((t, i) => [t[0] + 0.12, t[1] + 0.15, i, 0.185 + 1.098]));
        faitSol(); const ob = mains(MR, c); SR = FE.scene(LISTE, { nom: 'rue-nuit', soir: true, y: SOL, objets: ob, libre: (p) => Math.hypot(p.x - P.pos.x, p.z - P.pos.z) > 0.7 }); rue.add(SR.group); eR = 2; voitures();
      }).catch((e) => { eR = -1; console.warn('LY10 : rue de nuit indisponible.', e && e.message); });
    }
    function voitures() { // la garde et un taxi qui attend
      const G = LY.Glb; if (!G || G.failed || eR !== 2) return; if (!G.ready) { setTimeout(voitures, 800); return; }
      const g = new THREE.Group(), pose = (n, x, z, rot, col) => { const l1 = G.car(n, tel() ? 2 : 1); g.add(G.place(G.car(n, tel() ? 1 : 0), [{ x, y: 0, z, rot, col }], { shiny: true, lo: l1 })); };
      pose('berline', -33.2, 36.1, Math.PI, 0xf2f4f6); pose('taxi', -30.4, 43.9, 0, 0xf0b428); if (G.contactAO) g.add(G.contactAO([{ x: -33.2, z: 36.1, rx: 2.5, rz: 1.0 }, { x: -30.4, z: 43.9, rx: 2.5, rz: 1.0 }]));
      garde = new THREE.Group(); const M = G.models[G.car('berline', 0)]; for (const p of (M ? M.parts : [])) if (p.kind === 'tint') { const m = MR.decor('police'); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; garde.add(new THREE.Mesh(p.geo, m)); }
      const gy = MR.objet('gyro'); gy.position.set(-0.15, 1.46, 0); garde.add(gy); garde.position.set(-33.2, 0, 36.1); garde.rotation.y = Math.PI; g.add(garde); gR.add(g);
    }
    /* Lueurs des enseignes au sol : tache diffuse et reflet étiré, plus net quand la rue est mouillée. */
    const uMouille = { value: 0 };
    function faitSol() {
      const v3 = (a) => `vec3(${a.map((x) => x.toFixed(2)).join(', ')})`, E = [];
      for (const id in BARS) { const B = BARS[id]; E.push([B.x, 3.63, 1.55, 0.25, B.lampe], [B.x + 0.83, 1.88, 1.30, 0.95, [1.1, 0.62, 0.42]]); } E.push([-28, 3.6, 1.7, 0.3, [3.4, 0.55, 1.6]]);
      const code = E.map((e) => `{ vec3 q = vP + r * ((32.45 - vP.z) / min(r.z, -.02)); float l = length(q - vP), bx = .10 + .10 * l, by = .25 + .30 * l; vec2 a = abs(q.xy + vec2(j * .10 * l, 0.) - vec2(${e[0].toFixed(2)}, ${e[1].toFixed(2)})); float m = smoothstep(${e[2].toFixed(2)} + bx, ${e[2].toFixed(2)} - bx, a.x) * smoothstep(${e[3].toFixed(2)} + by, max(${e[3].toFixed(2)} - by, -.4), a.y);
          vec3 s = vec3(${e[0].toFixed(2)}, ${e[1].toFixed(2)}, 32.6) - vP; float d2 = dot(s, s); c += ${v3(e[4])} * (m * fr + .16 * di * s.y / sqrt(d2) / (1. + d2 * .11)); }`).join('\n');
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uF: MR.U.uNuit, uW: uMouille }, vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `varying vec3 vP; uniform float uF, uW; ${G_BRUIT}\n void main(){ vec3 d = normalize(vP - cameraPosition), r = vec3(d.x, -d.y, d.z), c = vec3(0.); float g = n2(vP.xz * 38.), fl = smoothstep(.38, .72, n2(vP.xz * .55) * .7 + n2(vP.xz * 2.1) * .3), j = g - .5, di = .55 + .9 * g; float fr = (.05 + .95 * pow(1. - clamp(-d.y, 0., 1.), 4.)) * mix(.16 + .14 * g, .95, clamp(uW * .8 + fl * .35, 0., 1.)); if (r.z > -.001) fr = 0.;
          ${code}\n float b = smoothstep(-40., -34., vP.x) * smoothstep(-1., -7., vP.x) * smoothstep(48., 41., vP.z); gl_FragColor = vec4(c * uF * b * .55, 1.); \n#include <encodings_fragment>\n }` });
      const plan = (x0, x1, z0, z1, y) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), q = new THREE.Mesh(g, mat); q.renderOrder = 2; q.name = 'lueur-sol'; sol.push(q); gR.add(q); };
      plan(-40, -1, 32.05, 34.98, SOL + 0.012); plan(-40, -1, 35.02, 45, 0.012);
    }
    function videRue() { if (SR) { SR.vider(); rue.remove(SR.group); SR = null; } garde = null; sol.forEach((q) => q.geometry.dispose()); sol = []; MR.vide(gR); MR.vider(); eR = 0; }

    /* ---------- Salle ---------- */
    const COM = (x) => 1.63 + 0.09 * x * x, TX = [-2.0, -1.2, 1.2, 2.0], TB = { cobalt: { banq: [[2.75, 0.9, Math.PI / 2], [-2.75, 0.9, -Math.PI / 2]], haute: [[-1.6, 2.75, 0], [2.3, 3.0, 1]] }, rosa: { banq: [[-2.75, 0.9, -Math.PI / 2]], haute: [[2.9, 0.2, 0], [3.3, 2.3, 1], [-2.6, 3.0, 2]] } };
    /* rot 0 : dossier vers −z, assise ouverte vers +z ; siège i autour de la petite table */
    function gensSalle(id) {
      const r = alea(id === 'rosa' ? 911 : 313), T = TB[id], L = [], g = (x, z, yaw, clip, femme, h) => L.push(FE.gens({ x, z, yaw, clip, femme, h, t: r() }));
      const siege = (b, a, clip, f) => { const B = T.banq[b], w = B[2] === Math.PI / 2 ? a : Math.PI + a, x = B[0] + 1.70 * Math.cos(w), z = B[1] + 1.70 * Math.sin(w); g(x, z, de(x, z, B[0], B[1]), clip, f, 0.465); };
      const haut = (i, a, clip, f) => { const B = T.haute[i], x = B[0] + 0.62 * Math.cos(a), z = B[1] + 0.62 * Math.sin(a); g(x, z, de(x, z, B[0], B[1]), clip, f); }, comptoir = (x, clip, f, dy) => g(x, -COM(x) + 0.40, Math.PI / 2 + (dy || 0), clip, f);
      L.push(FE.gens({ x: 0.15, z: -2.95, yaw: -Math.PI / 2, clip: 'barman', femme: false, t: 0.2 })); comptoir(-0.55, 'accoude', true, 0.25); comptoir(0.25, 'accoude', false, -0.3);
      const c0 = id === 'cobalt';
      siege(0, 0.35, 'assis', true); siege(0, -0.30, 'assis2', false); haut(0, 2.6, 'rit', true); haut(0, 0.3, 'verre', false);
      if (c0) { siege(1, 0.30, 'assis2', false); siege(1, -0.35, 'assis', true); L.push(...FE.groupe(0.2, 1.1, 3, 'toast', r, { a: 0.8 })); } else L.push(...FE.groupe(0.3, 1.3, 4, 'danse', r, { a: 0.8 }));
      comptoir(1.55, 'accoude', true, 0.2); haut(1, 3.0, 'parle', true); haut(1, -1.2, 'verre', false); siege(0, 0.95, 'assis2', true); comptoir(-1.7, 'verre', false, 0.5);
      if (c0) { siege(1, 0.95, 'assis', false); siege(1, -0.98, 'assis2', true); } else { haut(2, -1.7, 'rit', false); haut(2, 0.2, 'trinque', true); } siege(0, -0.95, 'assis', false); haut(0, -1.5, 'parle', false); haut(1, 1.2, 'rit', false);
      return L;
    }
    function chargeSalle(id) {
      if (bar && bar !== id) videSalle(false); bar = id; const B = BARS[id]; if (eS === 3) { meuble(); return; }
      eS = 1; lis('salle', 'toit', 'pisc').then(([a, b, c]) => { if (eS !== 1) return; for (const k in a) MS.OBJ['S' + k] = a[k]; copie(MS, b, RT); MS.mains = mains(MS, c); meuble(); }).catch((e) => { eS = -1; console.warn('LY10 : salle du bar indisponible.', e && e.message); });
    }
    function meuble() {
      const B = BARS[bar], T = TB[bar], co = { neona: B.na, neonb: B.nb, neonrose: B.nb, mur: B.salle, velours: B.velours, tapis: B.tapis };
      MS.objet('S', co, gS); for (const b of T.banq) { const g = MS.objet('banquette', co); g.position.set(b[0], 0, b[1]); g.rotation.y = b[2] > 0 ? -Math.PI / 2 : Math.PI / 2; gS.add(g); }
      MS.serie(gS, 'basse', T.banq.map((b) => [b[0], b[1], 0])); MS.serie(gS, 'haute', T.haute); MS.serie(gS, 'tabouret', TX.map((x, i) => [x + (x > 0 ? 0.45 : -0.45), -COM(x) + 0.50, i])); MS.serie(gS, 'enceinte', [[4.3, -3.1, -0.6], [-4.3, -3.1, 0.6]]);
      const ph = T.banq.map((b) => [b[0] + 0.05, b[1] - 0.08, 0, 0.418]).concat(T.haute.map((h) => [h[0], h[1], 0, 1.098]), [-2.1, -1.1, 0.8, 2.2].map((x) => [x, -COM(x) - 0.2, 0, 1.10])); MS.serie(gS, 'photophore', ph);
      MS.serie(gS, 'coupe', ph.map((p, i) => [p[0] + 0.14, p[1] + 0.10, i, p[3]])); MS.serie(gS, 'court', ph.map((p, i) => [p[0] - 0.15, p[1] + 0.06, i, p[3]]));
      const bo = []; [1.133, 1.593, 2.033].forEach((y, e) => [-1.52, 0, 1.52].forEach((x, n) => { for (let i = 0; i < 6; i++) if ((i * 5 + e * 3 + n) % 7 !== 2) bo.push([x - 0.50 + i * 0.20 + ((i * 13 + e * 7) % 5) * 0.012, -3.72, i, y]); })); [0x2c6a48, 0xa85a1c, 0x8a9fb4].forEach((c, i) => MS.serie(gS, 'bouteille', bo.filter((_, j) => j % 3 === i), { flacon: c }));
      const X = O.x, Y = O.y, Z = O.z, ch0 = [2.4, 1.25, 0.55]; MS.lampes([[X - 1.1, Y + 2.05, Z - 1.7, 7, ch0, 1], [X + 1.1, Y + 2.05, Z - 1.7, 7, ch0, 1], [X - 4.2, Y + 2.1, Z + 0.9, 7, B.lampe, .85], [X + 4.2, Y + 2.1, Z + 0.9, 7, B.lampe2, .85], [X, Y + 3.1, Z + 1.4, 8, B.lampe, .7], [X, Y + 2.3, Z + 3.4, 6, ch0, .6]]);
      SS = FE.scene(gensSalle(bar), { nom: 'salle-nuit', soir: true, y: 0, objets: MS.mains }); salle.add(SS.group); SS.group.updateMatrixWorld(true); eS = 2; colSalle();
    }
    function videSalle(tout) { if (SS) { SS.vider(); salle.remove(SS.group); SS = null; } MS.vide(gS); colS.forEach((b) => { b.on = false; }); if (tout) { MS.vider(); MS.mains = null; eS = 0; bar = null; } else eS = eS === 2 ? 3 : eS; }

    /* ---------- Collisions et accès ---------- */
    const col = (x0, z0, x1, z1, y0, y1, on, tag) => { const b = { x0, x1, z0, z1, y0, y1, on, tag: tag || 'rueNuit' }; W.addCollider(b); return b; }, colR = [], colP = [], colS = [];
    for (const t of TERR) { col(t.x - 2.3, ZT + 0.62, t.x + 2.3, ZT + 0.93, 0, 0.8, true); for (const s of [-1, 1]) col(t.x + s * 2.18 - 0.14, ZT - 0.75, t.x + s * 2.18 + 0.14, ZT + 0.9, 0, 0.8, true); col(t.x - 2.3, ZT - 0.93, t.x + 2.3, ZT + 0.93, 0, 0.17, true); } TABLES.forEach((t) => col(t[0] - 0.28, t[1] - 0.28, t[0] + 0.28, t[1] + 0.28, 0, 1.28, true));
    col(-35.65, 35.15, -30.75, 37.05, 0, 1.5, true); col(-32.85, 42.95, -27.95, 44.85, 0, 1.5, true); for (const p of LISTE) colP.push(col(p.x - 0.22, p.z - 0.22, p.x + 0.22, p.z + 0.22, 0, 1.75, false));
    const R = { pocket: { x0: O.x - 5.5, x1: O.x + 5.5, z0: O.z - 4.5, z1: O.z + 6.5 }, id: 'rue_nuit', x0: O.x - 4.95, z0: O.z - 3.95, x1: O.x + 4.95, z1: O.z + 3.95, h: 3.4, y0: SOL, doorX: O.x, name: 'Bar' }; W.rooms.push(R);
    { const m = (a, b, c, d, h) => col(O.x + a, O.z + b, O.x + c, O.z + d, 0, h || 3.6, true, 'room'); m(-5.4, -4.3, -4.92, 4.3); m(4.92, -4.3, 5.4, 4.3); m(-5.4, -4.4, 5.4, -3.45); m(-5.4, 3.92, 5.4, 4.4); for (let i = 0; i < 11; i++) { const x = -2.75 + i * 0.55, z = -COM(x) - 0.33; m(x - 0.28, z - 0.33, x + 0.28, z + 0.33, 1.28); } m(-4.9, -3.6, -3.0, -2.4, 1.3); m(3.0, -3.6, 4.9, -2.4, 1.3); }
    function colSalle() { let i = 0; const m = (x, z, a, b, h) => { const q = colS[i] || (colS[i] = col(O.x - 7, O.z - 6, O.x + 7, O.z + 6, 0, 1, false)); i++; q.x0 = O.x + x - a; q.x1 = O.x + x + a; q.z0 = O.z + z - b; q.z1 = O.z + z + b; q.y1 = SOL + h; q.on = true; q.p = null; }, T = TB[bar]; m(0, 0, 7, 6, 0); // le plancher
      for (const b of T.banq) { const s = b[2] > 0 ? 1 : -1; m(b[0] + s * 1.72, b[1], 0.42, 1.5, 0.9); m(b[0] + s * 0.9, b[1] - 1.65, 0.6, 0.35, 0.9); m(b[0] + s * 0.9, b[1] + 1.65, 0.6, 0.35, 0.9); m(b[0], b[1], 0.34, 0.34, 0.45); } T.haute.forEach((h) => m(h[0], h[1], 0.28, 0.28, 1.1)); TX.forEach((x) => m(x + (x > 0 ? 0.45 : -0.45), -COM(x) + 0.5, 0.17, 0.17, 0.8));
      SS.liste.forEach((p, k) => { if (k) { m(p.x, p.z, 0.2, 0.2, 1.7); colS[i - 1].p = k; colS[i - 1].on = false; } }); for (; i < colS.length; i++) colS[i].on = false; }
    const va = (p, yaw, msg, f) => fade(() => { P.pos.set(p[0], p[1], p[2]); P.vy = 0; P.vel.set(0, 0); if (f) f(); o.getCam().yaw = yaw; }, msg);
    function entre(id) { const B = BARS[id]; if (!ouvert()) { toast(B.nom + ' ouvre à 18 h.'); return; } if (bar !== id || eS < 1) chargeSalle(id); choisi = id; va([O.x, SOL + 0.03, O.z + 3.2], Math.PI, B.nom, () => { P.room = R; R.name = B.nom; dedans = id; choisi = null; }); }
    // Le halo des quartiers lointains (ciel.js) est une nappe à 1,5 m du sol : elle traverserait la salle, on la cache dedans.
    let halo = null, choisi = null;
    function sansHalo(on) {
      if (on === !!halo) return;
      if (!on) { halo.forEach((m) => { m.visible = true; }); halo = null; return; }
      let sc = root; while (sc.parent) sc = sc.parent;
      const c = sc.getObjectByName('ciel'); halo = [];
      if (c) c.children.forEach((m) => { if (m.isMesh && m.visible && m.position.y === 1.5 && m.material.blending === THREE.AdditiveBlending) { m.visible = false; halo.push(m); } });
    }
    function sort(msg) { const B = BARS[dedans]; if (!B) return; va([PX(B), SOL + 0.03, ZF + 1.5], 0, msg, () => { P.room = null; dedans = null; }); }
    if (LY.Bat && LY.Bat.avoid) for (const id in BARS) LY.Bat.avoid.push({ x: PX(BARS[id]), z: ZF, ax: 'z', w: 0.95, kind: 'door' });   // pas de porte automatique (js/rue.js) entre les deux bars
    for (const id in BARS) W.interactions.push({ x: PX(BARS[id]), z: ZF + 0.95, r: 1.5, y: SOL, label: 'Entrer — ' + BARS[id].nom, act: () => entre(id) });
    W.interactions.push({ x: O.x, z: O.z + 3.3, r: 1.3, y: SOL, inside: true, label: 'Sortir', when: () => !!dedans, act: () => sort() });

    /* ---------- Musique : sourde derrière le mur au loin, claire à la porte, pleine dedans ---------- */
    const sons = Object.keys(BARS).map((id) => ({ id: 'bar-' + id, st: BARS[id].st, r: 26, get dedans() { return dedans === id; }, on: () => ouvert() && (!dedans || dedans === id),
      pos: () => dedans === id ? { x: O.x, z: O.z - 2.8 } : { x: PX(BARS[id]), z: Math.hypot(P.pos.x - PX(BARS[id]), P.pos.z - ZF) < 8.5 ? ZF + 0.8 : ZF - 1.2 } }));

    /* ---------- Vie ---------- */
    let ferme = false;
    const peuple = (S, n) => { const gx = LY.gfx, h0 = gx.hLod; if (tel()) { gx.hLod = gx.lod < 1 ? [1.8, 4] : [2, 4.5]; gx.hLoin = 5.5; } S.anime(n); if (tel()) { gx.hLod = h0; gx.hLoin = 0; } };
    return { outils: { monde, ch, copie, mains, de, alea, col, va, sansHalo, COMMUN, tel, img, peuple }, root, rue, salle, sons, entre, sort, R, get etat() { return [eR, eS]; }, get dedans() { return dedans; }, get foule() { return SR; }, get clients() { return SS; }, MR, MS,
      update(dt, T) {
        const c = camera.position, d = Math.hypot(c.x + 18, c.z - 36), inR = P.room === R, vue = !P.room && !P.ly10 && !P.ship && c.y > -5 && d < (tel() ? 90 : 150), h = heure(), n = life.night || 0, l = LY.gfx.lod | 0;
        if (tier !== tel()) { tier = tel(); if (!inR) { if (eR === 2) videRue(); if (eS === 2) videSalle(true); } }
        if (vue && eR === 0) chargeRue(); if (!vue && !inR && eR === 2 && d > (tel() ? 110 : 180)) videRue();
        const ens = FE.taux(T_ENS), t = FE.taux(T_RUE);
        rue.visible = vue && eR === 2; salle.visible = inR && eS === 2;
        if (rue.visible) {
          const U = MR.U; U.uT.value = T; U.uEns.value = ens; U.uNuit.value = n * Math.max(ens, 0.02); U.uMonde.value = 0.85 * FE.taux(T_SALLE); U.uL.value.copy(LY.SUN_DIR); U.uIbl.value = 0.55 + 0.35 * n; MR.nuit(n); uMouille.value = life.wet || 0;
          const pres = d < (tel() ? 42 : 70); LY.Glb.lampes[pres ? 'donne' : 'rend'](U); for (const q of sol) q.visible = U.uNuit.value > 0.03; if (garde) garde.visible = Math.hypot(c.x + 33.2, c.z - 36.1) < 45;
          SR.group.visible = pres && SR.n > 0; if (pres) peuple(SR, t * (l < 1 ? 16 : l < 2 ? 22 : LISTE.length)); colP.forEach((b, i) => { b.on = pres && SR.etat === 2 && SR.present(i); });
        } else { LY.Glb.lampes.rend(MR.U); if (SR) colP.forEach((b) => { b.on = false; }); }
        /* La salle se prépare quand on s'approche d'une porte et se libère quand on s'éloigne. */
        sansHalo(inR || !!(P.room && P.room.nuit));
        if (!inR && !P.room) { let pb = null, pd = 14; for (const id in BARS) { const e = Math.hypot(P.pos.x - PX(BARS[id]), P.pos.z - ZF); if (e < pd) { pd = e; pb = id; } } if (pb && ouvert() && !dedans && !choisi && eS !== 1 && eS >= 0 && (eS !== 2 || (pb !== bar && pd < 4))) chargeSalle(pb); if (!pb && eS === 2 && d > 30) videSalle(true); if (dedans && !ferme) dedans = null; }
        if (salle.visible) {
          const U = MS.U; U.uT.value = T; U.uNuit.value = U.uEns.value = 1; U.uIbl.value = 0.6; U.uL.value.set(0, 1, 0); MS.nuit(1); LY.Glb.lampes.donne(U);
          const N = SS.liste.length; peuple(SS, Math.max(ouvert() ? 2 : 0, FE.taux(T_SALLE) * (l < 1 ? 13 : l < 2 ? 17 : N))); for (const b of colS) if (b.p) b.on = SS.etat === 2 && SS.present(b.p);
          if (!ouvert() && !ferme && h < 18) { ferme = true; sort('Le bar ferme, tout le monde rentre.'); setTimeout(() => { ferme = false; }, 3000); }
        } else LY.Glb.lampes.rend(MS.U);
      } };
  };
})();
