/* LY10 : terrasse-piscine sur le toit de l'hôtel de Solène (lot 1 bis).
   Décor rigide : tools/sculta/piscine/ (Sculta). Personnages : tools/heros_piscine.py (corps MPFB d'une seule pièce, adultes, toujours en maillot).
   Repère local : centre du toit, x est, z sud, y = 0 au niveau du toit nu ; D = dessus de la terrasse. */
(function () {
  const LY = window.LY = window.LY || {};
  LY.HOTEL = [-127, -127, -98, -98];
  const D = 1.34, EAU = D - 0.10, S2 = Math.SQRT1_2;
  const BX = -0.6, BZ = 0.6;                         // centre du bassin
  const loc = (a, b) => [BX + (-a + b) * S2, BZ + (-a - b) * S2];  // a : vers le nord-ouest, b : vers le nord-est

  /* ---------- GLSL partagé ---------- */
  const G_BASSIN = `
    vec2 bassinAB(vec2 w){ vec2 p = w - uC.xz - vec2(${BX}, ${BZ}); return vec2(-p.x - p.y, p.x - p.y) * ${S2.toFixed(6)}; }
    float bassinD(vec2 q){ vec2 d = abs(q) - vec2(5.8, 3.5) + 2.7; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - 2.7; }
    float bassinS(vec2 q){ vec2 c = vec2(3.1, .8), a = abs(q); if (a.x > c.x && a.y > c.y) return 40. + atan(a.y - c.y, a.x - c.x) * 2.7; return a.x > c.x ? q.y + 9. : q.x + 20.; }
    float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    vec2 onde(vec2 p, float t){ vec2 g = vec2(0.); float k = 1.9, a = .030; vec2 d = vec2(.8, .6); p += .22 * vec2(sin(p.y * 1.3 + t * .5), sin(p.x * 1.1 - t * .4));
      for (int i = 0; i < 6; i++) { float s = dot(p, d) * k + t * sqrt(k) * 1.25 + float(i) * 1.7; g += d * cos(s) * a; d = vec2(d.x * -.737 - d.y * .676, d.x * .676 - d.y * .737); k *= 1.62; a *= .86; } return g; }`;
  const G_CIEL = `
    vec3 cielP(vec3 d, vec3 L, float nuit){ float y = d.y; vec3 j = mix(vec3(.80, .89, .97), vec3(.20, .43, .80), pow(clamp(y, 0., 1.), .55));
      float s = max(dot(d, L), 0.); j += vec3(1., .86, .62) * (pow(s, 24.) * .35 + pow(s, 420.) * 2.5);
      return mix(j, vec3(.02, .035, .08) + vec3(.10, .07, .05) * pow(1. - clamp(y, 0., 1.), 6.), nuit); }`;

  LY.makePiscine = function (o) {
    const { scene, W, P, camera, renderer, sun, life, fade, toast } = o;
    const H = LY.HOTEL.H; if (!H) return null;
    const C = new THREE.Vector3(-112.5, H, -112.5), SOL = H + D;
    const root = new THREE.Group(); root.name = 'piscine'; root.position.copy(C); root.visible = false; scene.add(root);
    const gDecor = new THREE.Group(), gVie = new THREE.Group(); gVie.name = 'piscine-vie'; root.add(gDecor, gVie);
    const tel = () => (LY.gfx.lod | 0) < 2;
    const U = { uT: { value: 0 }, uC: { value: C }, uNuit: { value: 0 }, uIbl: { value: 0.55 }, uL: { value: new THREE.Vector3(0, 1, 0) }, uGout: { value: null },
      uCorps: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 0, -1)) } };
    const TL = new THREE.TextureLoader();
    const img = (f, rep) => { const t = TL.load(f); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = tel() ? 4 : 8; return t; };

    /* ---------- Environnement (reflets) : ciel bleu, terrasse claire, bassin ---------- */
    let env = null;
    function faitEnv() {
      const es = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { L: { value: LY.SUN_DIR.clone() } },
        vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec3 v; uniform vec3 L; ${G_CIEL}
          void main(){ vec3 d = normalize(v), c = cielP(d, L, 0.); float a = atan(d.z, d.x);
            float tour = step(d.y, .10 + .16 * fract(sin(floor(a * 5.) * 91.7) * 437.5)) * step(.0, d.y); c = mix(c, vec3(.62, .60, .58), tour * .75);
            if (d.y < 0.) { c = mix(vec3(.74, .67, .56), vec3(.50, .45, .38), smoothstep(0., -1., d.y)); c = mix(c, vec3(.12, .46, .60), smoothstep(.2, .7, dot(normalize(d.xz + 1e-4), vec2(-.7, .7))) * .8); }
            gl_FragColor = linearToOutputTexel(vec4(c, 1.)); }` });
      es.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), m));
      const pm = new THREE.PMREMGenerator(renderer); env = pm.fromScene(es, 0.01).texture; pm.dispose(); m.dispose();
    }

    /* ---------- Gouttelettes d'eau : relief tuilable (rg = pente, b = présence) ---------- */
    function gouttes() {
      const N = 256, h = new Float32Array(N * N), d = new Uint8Array(N * N * 4); let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 120; k++) { const x = r() * N, y = r() * N, R = 1.6 + Math.pow(r(), 3) * 6, e = 1 + r() * 0.5;
        for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const q = 1 - (i * i * e + j * j / e) / (R * R); if (q > 0) { const p = ((Math.floor(y) + j + N) % N) * N + (Math.floor(x) + i + N) % N; h[p] = Math.max(h[p], Math.sqrt(q) * R); } } }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = y * N + x, gx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], gy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
        d[p * 4] = Math.max(0, Math.min(255, 128 - gx * 45)); d[p * 4 + 1] = Math.max(0, Math.min(255, 128 - gy * 45)); d[p * 4 + 2] = h[p] > 0 ? 255 : 0; d[p * 4 + 3] = 255; }
      const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
    }

    /* ---------- Matières ---------- */
    const CH = THREE.ShaderChunk, mats = [];
    const lie = (m, cle, f) => { m.envMap = env; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, m.userData.u || {});
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n iblIrradiance *= uIbl;').replace('#include <common>', '#include <common>\nuniform float uIbl;\n'); f(s); }; m.customProgramCacheKey = () => 'piscine-' + cle; mats.push(m); return m; };

    /* Corps : respiration, tête mobile, occlusion précalculée. */
    const CORPS_V = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _ly; varying vec3 vLy; uniform float uResp; uniform vec3 uCou; uniform mat3 uTete;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = mix(objectNormal, uTete * objectNormal, _ly.y); vLy = _ly;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normal * _ly.x * uResp * .006; transformed = mix(transformed, uCou + uTete * (transformed - uCou), _ly.y);'); };
    const AO_F = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', 'float aoL = clamp(vLy.z, 0., 1.); reflectedLight.indirectDiffuse *= pow(vec3(aoL), vec3(.7, 1., 1.1)); reflectedLight.indirectSpecular *= clamp(aoL * aoL * 1.2, 0., 1.);'); };
    const PEAU_L = CH.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += ( 1.0 - clearcoatDHR ) * irradiance * BRDF_Diffuse_Lambert( material.diffuseColor );',
      `vec3 wS = vec3(.32, .13, .07); vec3 dS = max((dot(geometry.normal, directLight.direction) + wS) / (1. + wS), 0.);
       reflectedLight.directDiffuse += ( 1.0 - clearcoatDHR ) * dS * directLight.color * PI * BRDF_Diffuse_Lambert( material.diffuseColor );`);
    const PEAU_B = CH.lights_fragment_begin.replace(/directLight\.color \*= (all\( bvec2\( directLight\.visible, receiveShadow \) \) \? getShadow\( directionalShadowMap[^;]*: 1\.0);/, 'directLight.color *= pow(vec3(max($1, 1e-4)), vec3(.62, 1., 1.12));');
    function peau(n, h) {
      const m = new THREE.MeshPhysicalMaterial({ map: img('assets/heros/' + n + '_peau' + (tel() ? '_m' : '') + '.jpg'), normalMap: img('assets/heros/' + n + '_relief.jpg'), roughness: h.rug || 0.5, clearcoat: h.eau, clearcoatRoughness: 0.2, envMapIntensity: 0.8 });
      m.map.flipY = m.normalMap.flipY = false; m.normalScale.set(0.9, 0.9); m.color.set(h.peau || 0xffffff); m.userData.u = h.u;
      return lie(m, 'peau' + (tel() ? 'm' : ''), (s) => { CORPS_V(s); AO_F(s);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLy; uniform sampler2D uGout; uniform float uMouille; vec4 rlP; vec4 gtP;')
          .replace('#include <map_fragment>', `#include <map_fragment>\n rlP = texture2D(normalMap, vUv); gtP = texture2D(uGout, vUv * 27.); gtP.z *= uMouille * (1. - vLy.y * .85);`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + (rlP.b - .5) * .5, .2, .9); roughnessFactor = mix(roughnessFactor, .12, gtP.z * .7);')
          .replace('#include <normal_fragment_maps>', `vec3 mapN; mapN.xy = (rlP.xy * 2. - 1.) * normalScale + (gtP.xy * 2. - 1.) * gtP.z * .5; mapN.z = sqrt(max(1. - dot(mapN.xy, mapN.xy), .05)); normal = perturbNormal2Arb(-vViewPosition, normal, mapN, faceDirection);`)
          .replace('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal = normalize(mix(geometryNormal, normal, .75));')
          .replace('#include <lights_physical_pars_fragment>', PEAU_L).replace('#include <lights_fragment_begin>', PEAU_B); });
    }
    function fleurs() { // imprimé de short : fleurs claires et feuilles sur fond bleu nuit
      const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#17405e'; x.fillRect(0, 0, 512, 512); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const un = (px, py, R, a, f) => { for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { x.save(); x.translate(px + dx, py + dy); x.rotate(a); f(R); x.restore(); } };
      const feuille = (R) => { x.fillStyle = '#3f8f7b'; for (let i = 0; i < 5; i++) { x.save(); x.rotate((i - 2) * 0.42); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(R * 0.16, -R * 0.6, 0, -R); x.quadraticCurveTo(-R * 0.16, -R * 0.6, 0, 0); x.fill(); x.restore(); } };
      const fleur = (R) => { for (let i = 0; i < 5; i++) { x.save(); x.rotate(i * 1.2566); const g = x.createRadialGradient(0, 0, 2, 0, 0, R); g.addColorStop(0, '#d8563a'); g.addColorStop(0.35, '#f4b48c'); g.addColorStop(1, '#fbeedd'); x.fillStyle = g;
        x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(R * 0.7, -R * 0.35, R * 0.55, -R * 1.05, 0, -R * 0.93); x.bezierCurveTo(-R * 0.55, -R * 1.05, -R * 0.7, -R * 0.35, 0, 0); x.fill(); x.restore(); } x.fillStyle = '#f0c040'; x.beginPath(); x.arc(0, 0, R * 0.12, 0, 7); x.fill(); };
      const PT = [[90, 110], [330, 60], [440, 270], [210, 280], [70, 400], [330, 440]];
      for (const p of PT) { un(p[0] + 40, p[1] + 30, 92, r() * 6, feuille); un(p[0] - 40, p[1] - 10, 80, r() * 6, feuille); }
      for (const p of PT) un(p[0], p[1], 50 + r() * 16, r() * 6, fleur);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 4; return t;
    }
    function piece(n, p, h) { // tissu, lunettes, casquette, yeux
      const u = h.u; let m;
      if (p === 'yeux') { m = new THREE.MeshPhysicalMaterial({ map: img('assets/heros/' + n + '_yeux.jpg'), roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04 }); m.map.flipY = false; m.color.set(0xd8d4d0); }
      else if (p === 'lunettes') m = new THREE.MeshPhysicalMaterial({ color: h.lunettes || 0x0c0a09, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.2, side: THREE.DoubleSide });
      else if (/^maillot/.test(p)) m = new THREE.MeshPhysicalMaterial({ color: h.maillot || 0xffffff, map: h.fleurs ? fleurs() : null, roughness: h.sec ? 0.72 : 0.5, clearcoat: h.sec ? 0 : 0.25, clearcoatRoughness: 0.4, side: THREE.DoubleSide, envMapIntensity: 0.6 });
      else m = new THREE.MeshPhysicalMaterial({ color: h.casquette || 0x2a5fa8, roughness: 0.82, side: THREE.DoubleSide, envMapIntensity: 0.5 });
      m.userData.u = u; return lie(m, p === 'yeux' ? 'yeux' : 'tissu', (s) => { CORPS_V(s); AO_F(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLy;'); });
    }
    function poils(n, p, h, bord) { // cheveux, sourcils, cils : une passe nette, puis les bords fondus
      const m = new THREE.MeshStandardMaterial({ map: img('assets/heros/' + n + '_' + p + '.webp'), roughness: 0.42, side: THREE.DoubleSide, envMapIntensity: 0.55 });
      m.map.flipY = false; m.color.set(p === 'cheveux' ? h.cheveux : h.sourcils || 0x8a7a70); m.userData.u = h.u;
      if (bord) { m.transparent = true; m.depthWrite = false; m.depthFunc = THREE.LessDepth; m.alphaTest = 0.03; } else m.alphaTest = p === 'cheveux' ? 0.5 : 0.35;
      return lie(m, 'poils', (s) => { CORPS_V(s); AO_F(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLy;'); });
    }

    /* Décor fixe : textures posées selon la position dans le monde. */
    const MONDE_V = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vNw, vLo;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vLo = position; vec4 pW = vec4(position, 1.); vec3 nW = objectNormal;
        #ifdef USE_INSTANCING\n pW = instanceMatrix * pW; nW = mat3(instanceMatrix) * nW;\n#endif\n vW = (modelMatrix * pW).xyz; vNw = mat3(modelMatrix) * nW;`); };
    const tDalle = img('assets/piscine/dalle.jpg', true), tBois = img('assets/piscine/bois.jpg', true);
    const DECOR = {
      dalle: { rug: 0.62, f: `vec2 p = vW.xz - uC.xz; vec2 k = p / .6 + .5, id = floor(k), f = fract(k); float hh = h2(id);
          vec2 g = p * .55 + vec2(hh, h2(id + 7.)) * 3.; vec3 t = texture2D(uTex, hh > .5 ? g : g.yx).rgb; vec2 e = min(f, 1. - f) * .6; float w = fwidth(p.x) + fwidth(p.y);
          float jt = 1. - smoothstep(.0025, .0025 + max(w, .002), min(e.x, e.y)); jt *= clamp(.02 / max(w, .004), .25, 1.);
          vec3 cD = t * (.90 + .13 * hh); float dB = bassinD(bassinAB(vW.xz)); float mo = smoothstep(.62, .30, dB * .42 + n2(p * 1.7) * .55 + n2(p * 6.) * .14) * step(.5, vNw.y); mo = max(mo, smoothstep(.78, .86, n2(p * .9 + 31.)) * .5 * step(.5, vNw.y));
          cD = mix(cD, cD * vec3(.62, .60, .58), mo); cD *= mix(1., .62, jt); diffuseColor.rgb = cD; rugD = mix(.62 + t.r * .1, .16, mo); relD = (t.r - .8) * .006 * (1. - mo) - jt * .002;` },
      margelle: { rug: 0.5, f: `vec2 q = bassinAB(vW.xz); float s = bassinS(q), id = floor(s / .6), fs = fract(s / .6); float hh = h2(vec2(id, 3.)); vec3 t = texture2D(uTex, vW.xz * .5 + hh * 5.).rgb;
          float w = fwidth(vW.x) + fwidth(vW.z), jt = (1. - smoothstep(.002, .002 + max(w, .002), min(fs, 1. - fs) * .6)) * clamp(.02 / max(w, .004), .2, 1.);
          float mo = smoothstep(.55, .35, n2(vW.xz * 2.3) * .6 + n2(vW.xz * 8.) * .2 + smoothstep(-.05, .32, bassinD(q)) * .25);
          vec3 cD = mix(t, vec3(dot(t, vec3(.33))), .25) * (1.05 + .08 * hh); cD = mix(cD, cD * vec3(.72, .70, .68), mo); cD *= mix(1., .66, jt); diffuseColor.rgb = cD; rugD = mix(.55, .13, mo); relD = (t.r - .8) * .005 * (1. - mo * .8) - jt * .002;` },
      carreau: { rug: 0.25, f: `vec3 wp = vW; float sousEau = uC.y + ${EAU.toFixed(3)} - wp.y; float so = step(0., sousEau); vec3 V = normalize(wp - cameraPosition); vec3 sf = wp - V * (sousEau / min(V.y, -.08));
          vec2 g = onde(sf.xz, uT); wp.xz -= g * 1.5 * so * min(sousEau, 1.2); wp.y += (g.x + g.y) * .5 * so;
          vec2 q = bassinAB(wp.xz); vec2 c = vNw.y > .5 ? q : vec2(bassinS(q), wp.y); vec2 k = c / .05, id = floor(k), f = fract(k); float w = max(fwidth(k.x), fwidth(k.y)), far = smoothstep(.35, 1.4, w); w = min(w, 1.);
          vec2 e = min(f, 1. - f); float jt = (1. - smoothstep(.05, .05 + max(w, .04), min(e.x, e.y))) * (1. - far); float hh = mix(h2(id), .5, far);
          vec3 cD = mix(vec3(.10, .42, .60), vec3(.26, .62, .76), hh); cD = mix(cD, vec3(.10, .36, .56), step(.86, h2(id + 3.)) * (1. - far)); cD = mix(cD, vec3(.62, .74, .78), jt * .6 + far * .10);
          if (vNw.y < .5 && wp.y > uC.y + ${(EAU - 0.1).toFixed(3)}) cD = mix(cD, vec3(.09, .24, .42), .55);
          vec2 cp = wp.xz * .62; vec2 g1 = onde(cp + 3., uT * 1.2), g2 = onde(cp * 1.31 - 9., uT * 1.05 + 4.); float ca = pow(1. - clamp(abs(g1.x + g2.y) * 9., 0., 1.), 3.) + pow(1. - clamp(abs(g1.y - g2.x) * 9., 0., 1.), 3.);
          cD *= 1. + so * (ca * .42 * (1. - uNuit) - .10); cD *= mix(vec3(1.), exp(-max(sousEau, 0.) * vec3(1.05, .26, .16)), so); diffuseColor.rgb = cD; rugD = .3; relD = 0.; totalEmissiveRadiance += cD * uNuit * vec3(.35, .75, .85) * so;` },
      facade: { rug: 0.85, f: `float n = n2(vW.xz * 9. + vW.y * 7.) * .5 + n2(vW.xy * 31. + vW.z * 23.) * .5; diffuseColor.rgb = vec3(.86, .82, .75) * (.93 + .1 * n); rugD = .85; relD = n * .0012;` },
      corniche: { rug: 0.8, f: `float n = n2(vW.xz * 11. + vW.y * 9.); diffuseColor.rgb = vec3(.90, .87, .81) * (.94 + .08 * n); rugD = .8; relD = n * .0008;` },
      noir: { rug: 0.42, c: 0x15171a }, inox: { rug: 0.18, metal: 1, c: 0xd0d4d8 }, or: { rug: 0.16, metal: 1, c: 0xe8b45a }, vitre: { rug: 0.04, c: 0x16232c },
      bois: { rug: 0.5, f: `vec3 a = abs(vNw); vec2 g = a.y > .6 ? vLo.xz : a.x > a.z ? vLo.zy : vLo.xy; if (abs(vLo.x) > .27 || a.x > .7) g = g.yx; vec3 t = texture2D(uTex, g * vec2(1.6, .9) + floor(vLo.zx * 9.) * .13).rgb; diffuseColor.rgb = t * vec3(1.75, 1.75, 1.8); rugD = .42 + t.r * .3; relD = 0.;` },
      coussin: { rug: 0.9, f: `float c = sin(vLo.x * 900.) * sin((vLo.y + vLo.z) * 900.); diffuseColor.rgb = vec3(.90, .88, .83) * (.97 + .03 * n2(vLo.xz * 60.)); rugD = .9; relD = n2(vLo.xz * 14. + vLo.y * 9.) * .003;` },
      toile: { rug: 0.92, ds: 1, f: `diffuseColor.rgb = vec3(.93, .90, .84) * (.96 + .05 * n2(vLo.xz * 40.)); rugD = .92; relD = 0.; if (!gl_FrontFacing) totalEmissiveRadiance += vec3(.30, .27, .22) * (1. - uNuit);` },
      serviette: { rug: 1, f: `float n = n2(vLo.xz * 420. + vLo.y * 300.); diffuseColor.rgb = uCol * (.72 + .5 * n); rugD = 1.; relD = n * .0016;` },
      terre: { rug: 0.85, f: `float bas = smoothstep(.535, .525, vLo.y) + step(.40, length(vLo.xz)); diffuseColor.rgb = mix(vec3(.16, .11, .08), vec3(.80, .77, .72) * (.92 + .1 * n2(vLo.xy * 20. + vLo.z * 13.)), clamp(bas, 0., 1.)); rugD = .85; relD = n2(vLo.xz * 60.) * .002;` },
      rouge: { rug: 0.3, c: 0xc8322c, cc: 0.6 }, blanc: { rug: 0.3, c: 0xf2efe8, cc: 0.6 },
      jus: { rug: 0.08, cc: 1, f: `float y = clamp((vLo.y - .04) / .10, 0., 1.); diffuseColor.rgb = mix(vec3(.62, .02, .03), vec3(.90, .10, .07), y); totalEmissiveRadiance += vec3(.30, .02, .015) * (1. - uNuit) * (.5 + y); rugD = .08; relD = 0.;` },
      fraise: { rug: 0.35, cc: 0.7, f: `vec2 k = vec2(atan(vLo.z, vLo.x - .045) * 5., vLo.y * 190.); k.x += step(1., mod(k.y, 2.)) * .5; vec2 f = fract(k) - .5; float g = smoothstep(.2, .1, length(f * vec2(1.4, 1.))); diffuseColor.rgb = mix(vec3(.80, .05, .05), vec3(.95, .75, .35), g); rugD = .35; relD = -g * .0006;` },
      menthe: { rug: 0.5, ds: 1, f: `diffuseColor.rgb = vec3(.20, .47, .16) * (.8 + .4 * n2(vLo.xy * 300.)); totalEmissiveRadiance += vec3(.03, .09, .02) * (1. - uNuit); rugD = .5; relD = 0.;` },
      paille: { rug: 0.4, f: `diffuseColor.rgb = mix(vec3(.95), vec3(.80, .12, .12), step(.5, fract(vLo.y * 60. + atan(vLo.z, vLo.x) * .16))); rugD = .4; relD = 0.;` },
      glace: { rug: 0.05, c: 0xeaf4f6, tr: 0.45 }, verre: { rug: 0.02, c: 0xdfeef0, tr: 0.2, cc: 1 }, pied: { rug: 0.12, c: 0x9fb4ba }
    };
    const decM = {};
    function decor(k, col) {
      const id = k + (col || ''); if (decM[id]) return decM[id];
      const d = DECOR[k] || DECOR.facade, ph = d.cc || d.tr, m = new (ph ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: d.c === undefined ? 0xffffff : d.c, roughness: d.rug, metalness: d.metal || 0, side: d.ds ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: d.metal ? 1.25 : 0.9 });
      if (d.cc) { m.clearcoat = d.cc; m.clearcoatRoughness = 0.06; }
      if (d.tr) { m.transparent = true; m.opacity = d.tr; m.depthWrite = false; }
      m.userData.u = { uTex: { value: k === 'bois' ? tBois : tDalle }, uCol: { value: new THREE.Color(col || 0xffffff) } };
      m.extensions = { derivatives: true };
      decM[id] = lie(m, 'dec-' + k, (s) => { MONDE_V(s);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW, vNw, vLo; uniform float uT, uNuit; uniform vec3 uC, uCol; uniform sampler2D uTex; float rugD = ${d.rug.toFixed(3)}, relD = 0.; ${G_BASSIN}`)
          .replace('#include <map_fragment>', (d.f || '') + (d.cc || d.metal || k === 'noir' || k === 'vitre' ? '' : k === 'carreau' ? ' diffuseColor.rgb *= .62;' : ' diffuseColor.rgb *= vec3(.55, .53, .50);')).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rugD;')
          .replace('#include <normal_fragment_maps>', d.f ? `{ vec3 X = dFdx(vViewPosition), Y = dFdy(vViewPosition); vec3 rA = cross(Y, normal), rB = cross(normal, X); float dt = dot(X, rA); vec3 g = sign(dt) * (dFdx(relD) * rA + dFdy(relD) * rB); normal = normalize(abs(dt) * normal + clamp(g, -abs(dt) * .6, abs(dt) * .6)); }` : ''); });
      return decM[id];
    }

    /* ---------- Eau ---------- */
    let eau = null;
    function faitEau() {
      const sh = new THREE.Shape(), a = 5.84, b = 3.54, r = 2.74; sh.moveTo(-a + r, -b); sh.lineTo(a - r, -b); sh.absarc(a - r, -b + r, r, -Math.PI / 2, 0); sh.lineTo(a, b - r); sh.absarc(a - r, b - r, r, 0, Math.PI / 2); sh.lineTo(-a + r, b); sh.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); sh.lineTo(-a, -b + r); sh.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
      const g = new THREE.ShapeGeometry(sh, 16); g.rotateX(-Math.PI / 2); g.rotateY(-Math.PI / 4);
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: Object.assign({ uSun: { value: 1 } }, U), extensions: { derivatives: true },
        vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `varying vec3 vW; uniform float uT, uNuit, uSun; uniform vec3 uC, uL, uCorps[3]; ${G_BASSIN} ${G_CIEL}
          void main(){ vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW); vec2 g = onde(vW.xz, uT) + onde(vW.zx * 2.7 + 5., uT * 1.4) * .45; float ombre = 0.;
            for (int i = 0; i < 3; i++) { vec2 d = vW.xz - uC.xz - uCorps[i].xy; float r = length(d), R = uCorps[i].z; if (R > 0.) { g += d / max(r, .01) * cos((r - R) * 26. - uT * 3.2) * .10 * exp(-max(r - R, 0.) * 2.6); ombre = max(ombre, smoothstep(R + .22, R - .02, r)); } }
            g *= 1. / (1. + dist * .035); vec3 N = normalize(vec3(-g.x, 1., -g.y)); float nv = max(dot(N, V), .0); float F = .02 + .98 * pow(1. - nv, 5.); F *= .82;
            vec3 R = reflect(-V, N); R.y = abs(R.y); float a = atan(R.z, R.x); vec3 re = cielP(normalize(R), uL, uNuit); float tour = step(R.y, .08 + .12 * h2(vec2(floor(a * 6.), 2.))); re = mix(re, mix(vec3(.55, .56, .57), vec3(.10, .08, .06), uNuit), tour * .6); float gc = smoothstep(.10, .0, R.y); re = mix(re, re * .45, gc);
            vec3 hv = normalize(uL + V); float s = pow(max(dot(N, hv), 0.), 900.) * 5. + pow(max(dot(N, hv), 0.), 120.) * .22; vec3 gl = vec3(1., .95, .85) * s * (1. - uNuit) * uSun;
            float bord = smoothstep(-.10, .0, bassinD(bassinAB(vW.xz)));
            float aT = .22 + ombre * .22; vec3 teinte = mix(vec3(.07, .47, .62), vec3(.03, .20, .30), uNuit) * (1. - ombre * .55) * (1. - bord * .25); float al = 1. - (1. - aT) * (1. - F); vec3 c = teinte * aT * (1. - F) + re * F;
            gl_FragColor = vec4(c / al + gl, min(1., al + s)); }` });
      eau = new THREE.Mesh(g, m); eau.position.set(BX, EAU, BZ); eau.renderOrder = 2; eau.name = 'piscine-eau'; gDecor.add(eau);
    }

    /* ---------- Chargement ---------- */
    const ch = (f) => new Promise((res, rej) => new THREE.GLTFLoader().load(f, (g) => { const m = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((q) => { if (q.isMesh) m[q.name] = q.geometry; else if (q.name === 'cou') m.cou = q.position.clone(); }); res(m); }, undefined, rej));
    const mesh = (g, m, om) => { const q = new THREE.Mesh(g, m); q.castShadow = om !== false; q.receiveShadow = true; return q; };
    const suf = () => tel() ? '_m' : '';
    let etat = 0, vieE = 0, OBJ = null;
    function objet(nom, col) { // objet Sculta complet (un maillage par matière)
      const g = new THREE.Group(); for (const k in OBJ) if (k.indexOf(nom) === 0) { const mt = k.slice(nom.length), t = DECOR[mt] && DECOR[mt].tr; const q = mesh(OBJ[k], decor(mt, col && col[mt]), !t); if (t) q.renderOrder = mt === 'verre' ? 5 : 4; g.add(q); } return g;
    }
    function serie(nom, list, col) { // mobilier répété : une instance par exemplaire
      const o3 = new THREE.Object3D(); for (const k in OBJ) if (k.indexOf(nom) === 0) { const im = new THREE.InstancedMesh(OBJ[k], decor(k.slice(nom.length), col), list.length);
        list.forEach((p, i) => { o3.position.set(p.x, D, p.z); o3.rotation.y = p.r || 0; o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; gDecor.add(im); }
    }
    // mobilier : rangée de transats derrière le bassin (sud-ouest), face à l'eau
    const vers = Math.PI / 4, TR = [], PA = [], TA = [], BAC = [];
    [[-4.6, 0], [-3.4, 1], [-0.6, 2], [0.6, 3], [3.4, 4], [4.6, 5]].forEach(([a]) => { const p = loc(a, -6.0); TR.push({ x: p[0], z: p[1], r: Math.PI * 0.75 }); });
    [-4.0, 0, 4.0].forEach((a) => { const p = loc(a, -6.9), q = loc(a, -6.0); PA.push({ x: p[0], z: p[1], r: vers }); TA.push({ x: q[0], z: q[1], r: vers }); });
    [[-7.0, -6.2], [-2.0, -7.6], [2.0, -7.6], [7.0, -6.2]].forEach(([a, b], i) => { const p = loc(a, b); BAC.push({ x: p[0], z: p[1], r: i * 1.7 }); });
    [[-12.6, -12.6], [12.6, -12.6], [-12.6, 4], [12.6, 3]].forEach(([x, z], i) => BAC.push({ x, z, r: i * 2.1 }));

    function charge() {
      etat = 1; if (!env) faitEnv(); if (!U.uGout.value) U.uGout.value = gouttes();
      const s = suf();
      Promise.all([ch('assets/piscine/piscine' + s + '.glb'), ch('assets/piscine/piscine_objets' + s + '.glb')]).then(([p, ob]) => {
        OBJ = ob; for (const k in p) { const q = mesh(p[k], decor(k), k !== 'vitre' && k !== 'carreau'); q.name = 'piscine-' + k; gDecor.add(q); }
        faitEau(); serie('transat', TR, 0x9fb7bd); serie('parasol', PA); serie('table', TA); serie('bac', BAC);
        etat = 2; palmes(); if (vieE === 1) vieE = 0;
      }).catch((e) => { etat = -1; console.warn('LY10 : terrasse de l\'hôtel indisponible.', e && e.message); });
    }
    function palmes() {
      const G = LY.Glb; if (!G || G.failed) return; if (!G.ready) { setTimeout(palmes, 800); return; }
      const n = G.prop('palmier'); if (!n) return;
      const g = G.place(n, BAC.map((b, i) => ({ x: b.x, y: D + 0.5, z: b.z, rot: b.r, s: 0.5 + (i % 3) * 0.06 })), { wind: true }); gDecor.add(g);
    }

    /* ---------- Personnages ---------- */
    const pI = loc(0.4, 3.16), pM = loc(5.96, 0), pT = loc(-1.7, 0.2), pA = loc(-3.3, 4.55);
    const HEROS = {
      ines: { p: pI, y: D + 0.036 - 1.112, r: Math.PI * 0.75, peau: 0xd6c2b6, eau: 0.55, mouille: 1, rug: 0.46, cheveux: 0xc8a890, maillot: 0x9c2036, rond: 0.24 },
      awa: { p: pA, y: D + 0.01, r: Math.PI * 0.75 + 0.35, eau: 0.32, mouille: 0.25, rug: 0.44, cheveux: 0xb0a8a4, maillot: 0xf0a81c, sec: 1 },
      marco: { p: pM, y: D + 0.036 - 0.86, r: vers, eau: 0.4, mouille: 0.7, rug: 0.5, peau: 0xaa9384, cheveux: 0xb8a89c, maillot: 0x2a66b8 },
      teo: { p: pT, y: EAU - 0.95, r: Math.PI * 0.75 - 0.15, eau: 0.45, mouille: 0.9, rug: 0.48, peau: 0xc6aa9a, cheveux: 0xc0a890, fleurs: 1, rond: 0.62, casquette: 0xd9d4c8 }
    };
    const gens = [];
    function chargeVie() {
      vieE = 1; const s = suf();
      Promise.all(Object.keys(HEROS).map((n) => ch('assets/heros/' + n + s + '.glb').then((m) => monte(n, m)))).then(() => { accessoires(); vieE = 2; })
        .catch((e) => { vieE = -1; console.warn('LY10 : personnages de la piscine indisponibles.', e && e.message); });
    }
    function monte(n, m) {
      const h = Object.assign({}, HEROS[n]), g = new THREE.Group(), tete = new THREE.Group(); g.name = 'heros-' + n; g.position.set(h.p[0], h.y, h.p[1]); g.rotation.order = 'YXZ'; g.rotation.y = h.r; if (n === 'marco') g.rotation.x = -0.05;
      tete.position.copy(m.cou); g.add(tete);
      h.u = { uResp: { value: 0 }, uCou: { value: m.cou }, uTete: { value: new THREE.Matrix3() }, uMouille: { value: h.mouille } };
      for (const k in m) { if (k === 'cou') continue; const geo = m[k];
        if (k === 'cheveux' || k === 'sourcils' || k === 'cils') {
          const q = mesh(geo, poils(n, k, h, false), k === 'cheveux'); if (k === 'cheveux') q.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: q.material.map, alphaTest: 0.5, side: THREE.DoubleSide }); g.add(q);
          if (!tel() || k !== 'cheveux') { const f = mesh(geo, poils(n, k, h, true), false); f.renderOrder = 3; g.add(f); }
        } else g.add(mesh(geo, k === 'peau' ? peau(n, h) : piece(n, k, h), k !== 'yeux')); }
      g.traverse((q) => { if (q.isMesh) q.frustumCulled = false; });
      gVie.add(g); gens.push({ n, g, tete, u: h.u, ph: gens.length * 1.9 });
    }
    const qui = (n) => gens.find((q) => q.n === n);
    function accessoires() {
      const pose = (o3, a, b, y, r) => { const p = loc(a, b); o3.position.set(p[0], y, p[1]); o3.rotation.y = r || 0; gVie.add(o3); return o3; };
      pose(objet('verre'), -0.14, 3.74, D + 0.036, 0.6);
      pose(objet('tel', { serviette: 0x3a3c40 }), 0.98, 3.76, D + 0.034, Math.PI * 0.75 - 0.2);
      const b = objet('bouee'), t = qui('teo'); b.position.set(0, 0.97, 0); b.scale.setScalar(1.0); t.g.add(b);
      const av = objet('verre'); av.position.set(-0.225, 1.085, 0.40); av.rotation.z = 0.05; qui('awa').g.add(av);
      const i = qui('ines'), c = i.tete.position;
      [[0.060, 1.440, 0.261], [-0.072, 1.427, 0.219]].forEach((l) => { const k = objet('creole'); k.position.set(l[0] - c.x, l[1] - 0.021 - c.y, l[2] - c.z); k.rotation.set(Math.PI / 2, 0, 0); k.rotation.order = 'YXZ'; k.rotation.y = 1.2; i.tete.add(k); });
      const br = objet('bracelet'); br.position.set(0.10, 1.175, 0.455); br.rotation.set(0, 0.12, Math.PI / 2 + 0.05); i.g.add(br);
      U.uCorps.value[0].set(pI[0], pI[1], 0.2); U.uCorps.value[1].set(pT[0], pT[1], 0.6);
      gVie.traverse((q) => { if (q.isMesh) q.frustumCulled = false; });
    }

    /* ---------- Collisions et accès ---------- */
    (function sols() {
      const y1 = SOL, y0 = H - 1, add = (x0, z0, x1, z1, a, b) => W.addCollider({ x0: C.x + x0, x1: C.x + x1, z0: C.z + z0, z1: C.z + z1, y0: a, y1: b, on: true, tag: 'piscine' });
      const dans = (x, z) => { const px = x - BX, pz = z - BZ, a = Math.abs((-px - pz) * S2) - 3.1, b = Math.abs((px - pz) * S2) - 0.8; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) < 2.72; };
      const pas = 0.5; for (let z = -14.5; z < 14.5 - 1e-6; z += pas) { let a = null, b = null; for (let x = -14.5; x <= 14.5; x += 0.1) if (dans(x, z + pas / 2)) { if (a === null) a = x; b = x; }
        if (a === null) add(-14.5, z, 14.5, z + pas, y0, y1); else { add(-14.5, z, a, z + pas, y0, y1); add(b, z, 14.5, z + pas, y0, y1); add(a, z, b, z + pas, y0, SOL + 3); } }
      const g = 14.22, e = 0.08, h = SOL + 1.2; add(-g - e, -g, -g + e, g, y1, h); add(g - e, -g, g + e, g, y1, h); add(-g, -g - e, g, -g + e, y1, h); add(-g, g - e, g, g + e, y1, h);
      add(9.5, 9.7, 14.3, 14.3, y1, SOL + 2.8);
      TR.forEach((t) => add(t.x - 0.75, t.z - 0.75, t.x + 0.75, t.z + 0.75, y1, SOL + 0.7)); BAC.forEach((t) => add(t.x - 0.42, t.z - 0.42, t.x + 0.42, t.z + 0.42, y1, SOL + 3)); PA.forEach((t) => add(t.x - 0.1, t.z - 0.1, t.x + 0.1, t.z + 0.1, y1, SOL + 2.6));
      add(pA[0] - 0.28, pA[1] - 0.28, pA[0] + 0.28, pA[1] + 0.28, y1, SOL + 1.75);
    })();
    const BASP = { x: C.x + 11.2, y: 0.16, z: LY.HOTEL[3] + 1.3 }, HAUT = { x: C.x + 11.2, y: SOL + 0.02, z: C.z + 8.6 };
    const va = (p, yaw, msg) => fade(() => { P.pos.set(p.x, p.y, p.z); P.vy = 0; P.vel.set(0, 0); o.getCam().yaw = yaw; }, msg);
    W.interactions.push({ x: BASP.x, z: BASP.z, r: 1.8, y: BASP.y, label: 'Hôtel — monter à la piscine', act: () => va(HAUT, 0, 'La piscine, tout en haut… et la mer au bout.') });
    W.interactions.push({ x: HAUT.x, z: HAUT.z, r: 1.6, y: HAUT.y, label: 'Redescendre dans la rue', act: () => va(BASP, Math.PI) });

    /* ---------- Vie ---------- */
    const eul = new THREE.Euler(), m4 = new THREE.Matrix4(); let tier = tel();
    const api = { root, C, D, SOL, gens, U, loc, get etat() { return [etat, vieE]; }, dessus: false,
      update(dt, T) {
        const c = camera.position, d = Math.hypot(c.x - C.x, c.z - C.z), vue = d < (tel() ? 150 : 240) && c.y > -5 && !P.room && !P.ly10;
        if (vue && etat === 0) charge();
        if (etat === 2 && tier !== tel()) { vider(); return; }
        root.visible = vue && etat === 2; if (!root.visible) return;
        const pres = d < (tel() ? 45 : 60) && c.y > H - 2; if (pres && vieE === 0) chargeVie();
        gVie.visible = pres && vieE === 2;
        const n = life.night || 0; U.uT.value = T; U.uNuit.value = n; U.uIbl.value = 0.55 * (1 - n * 0.85); U.uL.value.copy(LY.SUN_DIR); if (eau) eau.material.uniforms.uSun.value = Math.min(1, sun.intensity / 1.2);
        const k = 1 - n * 0.88; for (const m of mats) { if (m.userData.e0 === undefined) m.userData.e0 = m.envMapIntensity; m.envMapIntensity = m.userData.e0 * k; }
        if (gVie.visible) for (const q of gens) { const t = T + q.ph * 3; q.u.uResp.value = Math.sin(t * 1.5) * 0.5 + 0.5; eul.set(Math.sin(t * 0.43) * 0.035, Math.sin(t * 0.31) * 0.07 + Math.sin(t * 0.13) * 0.05, 0); q.tete.rotation.copy(eul); q.u.uTete.value.setFromMatrix4(m4.makeRotationFromEuler(eul));
          if (q.n === 'teo') { q.g.position.y = HEROS.teo.y + Math.sin(T * 1.1) * 0.012; q.g.rotation.z = Math.sin(T * 0.8) * 0.012; q.g.rotation.x = Math.sin(T * 0.67 + 1) * 0.01; } }
      },
      /* Sur la terrasse, juste avant le rendu : la rue (cachée par la dalle) n'est pas dessinée et l'ombre du soleil se resserre. Tout est rétabli par apres(). */
      avant() {
        const c = camera.position; api.dessus = root.visible && gVie.visible && Math.hypot(c.x - C.x, c.z - C.z) < 22 && c.y > SOL - 0.3; if (!api.dessus) { loin = null; return; }
        if (tier) for (const q of (loin = loin || auLoin())) if (q.visible) { q.visible = false; cache.push(q); }
        for (const q of scene.children) if (RUE.test(q.name) && q.visible) { q.visible = false; cache.push(q); }
        for (const nm of ['ville', 'rues']) { const g = scene.getObjectByName(nm); if (g) g.traverse((q) => { if (q.castShadow) { q.castShadow = false; ombr.push(q); } }); }
        const L = LY.SUN_DIR, s = sun.shadow.camera, sx = C.x + BX * 0.5, sz = C.z + BZ * 0.5; Object.assign(s, { left: -15, right: 15, top: 15, bottom: -15, near: 60, far: 230 }); s.updateProjectionMatrix();
        sun.target.position.set(sx, SOL, sz); sun.position.set(sx + L.x * 120, SOL + L.y * 120 + 40, sz + L.z * 120); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); sauveB = [sun.shadow.bias, sun.shadow.normalBias]; sun.shadow.bias = -0.00008; sun.shadow.normalBias = 0.012;
      },
      apres() {
        if (!api.dessus) return; while (cache.length) cache.pop().visible = true; while (ombr.length) ombr.pop().castShadow = true;
        const s = sun.shadow.camera; Object.assign(s, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 260 }); s.updateProjectionMatrix(); sun.shadow.bias = sauveB[0]; sun.shadow.normalBias = sauveB[1];
      } };
    const RUE = /^(rueDense|ruesMobilierGlb|ruesArbresGlb|glb-ville|glb:p:etal)$/, cache = [], ombr = []; let sauveB = null;
    /* Téléphone : maillages lourds et bas : moins de 12 m de haut à plus de 120 m (quelques pixels), ou mobilier de rue (< 4 m) vu du toit. */
    let loin = null;
    function auLoin() {
      const r = [], bx = new THREE.Box3(), b1 = new THREE.Box3(), m = new THREE.Matrix4(), pt = new THREE.Vector3(C.x, 0, C.z); scene.updateMatrixWorld();
      for (const o of scene.children) if (o !== root) o.traverse((q) => { const g = q.geometry; if (!q.isMesh || !g || !g.attributes.position) return; const n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (q.isInstancedMesh ? q.count : 1); if (n < 700) return;
        if (!g.boundingBox) g.computeBoundingBox(); if (q.isInstancedMesh) { bx.makeEmpty(); for (let i = 0; i < q.count; i++) { q.getMatrixAt(i, m); bx.union(b1.copy(g.boundingBox).applyMatrix4(m)); } } else bx.copy(g.boundingBox);
        bx.applyMatrix4(q.matrixWorld); if (bx.isEmpty() || bx.max.y > 12) return; pt.y = bx.min.y; if (bx.distanceToPoint(pt) > (bx.max.y < 4 ? 14 : 120)) r.push(q); });
      return r;
    }
    function vider() { // changement de palier de qualité : tout est repris au bon niveau
      tier = tel(); for (const g of [gDecor, gVie]) { g.traverse((q) => { if (q.geometry) q.geometry.dispose(); if (q.isInstancedMesh) q.dispose(); }); g.clear(); }
      for (const m of mats) m.dispose(); mats.length = 0; for (const k in decM) delete decM[k]; gens.length = 0; eau = null; etat = vieE = 0; root.visible = false;
    }
    return api;
  };
})();
