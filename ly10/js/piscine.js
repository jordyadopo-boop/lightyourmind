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

  /* Baie au loin, de jour : collines, front de mer, hôtels blancs et ocre dans la brume ; la nuit, leurs fenêtres s'allument. d : direction vue, a0 : axe de la baie. */
  const G_BAIE = `
    float col2(float a, float s){ return n2(vec2(a * 3.1 + s, s)) * .6 + n2(vec2(a * 8.3, s + 4.)) * .28 + n2(vec2(a * 23., s + 9.)) * .12; }
    vec4 hotels(float a, float e, float N, float sol, float haut, float brume, float nuit){
      float k = a / 6.2831853 * N, id = floor(k), x = fract(k) - .5, r0 = h2(vec2(id, N)), h = haut * (.22 + .78 * r0 * r0) * (.55 + .45 * n2(vec2(id * .21, N))), larg = .27 + .19 * h2(vec2(id, N + 3.));
      float px = x / N * 6.2831853, w = larg / N * 6.2831853, r = min(w, h) * (.10 + .5 * step(.6, h2(vec2(id, 8.))) * h2(vec2(id, 9.))); vec2 q = vec2(abs(px) - w + r, e - sol - h + r);
      float dd = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r, aa = max(fwidth(e), .0005), al = smoothstep(aa, -aa, dd) * step(sol - .006, e);
      float t = h2(vec2(id, 5.)); vec3 mur = t < .45 ? vec3(.86, .84, .80) : t < .7 ? vec3(.80, .68, .52) : t < .85 ? vec3(.72, .50, .40) : vec3(.55, .64, .70);
      float et = .0050, c = fract((e - sol) / et), fw = fwidth(e) / et, net = smoothstep(.75, .2, fw), cote = .82 + .18 * smoothstep(-.3, .3, px / w);
      float ouv = mix(.42, smoothstep(.30, .42, c) * smoothstep(1., .9, c) * (.55 + .45 * step(.22, fract(px / .0062))), net); vec3 v = mix(mur, vec3(.20, .27, .33), ouv * .62) * cote;
      vec2 f = floor(vec2(px / .0062, (e - sol) / et)); v = mix(v, vec3(.03, .035, .06) + vec3(1., .66, .34) * step(.55, h2(f + id)) * ouv * .8, nuit);
      return vec4(mix(v, mix(vec3(.60, .72, .83), vec3(.05, .05, .09), nuit), brume), al); }
    vec4 baieV(vec3 d, float a0, float nuit){
      float a = atan(d.z, d.x) - a0; a = atan(sin(a), cos(a)); float e = d.y / max(length(d.xz), .001), bord = smoothstep(1.75, .95, abs(a)), sol = -.014, aa = max(fwidth(e), .0005); vec4 o = vec4(0.);
      vec3 br = mix(vec3(.60, .72, .83), vec3(.05, .05, .09), nuit); float h1 = sol + (.035 + .085 * col2(a, 3.)) * bord, al = smoothstep(aa, -aa, e - h1); o = vec4(mix(mix(vec3(.30, .42, .44), vec3(.02, .025, .04), nuit), br, .56), al);
      h1 = sol + (.012 + .055 * col2(a + 5., 7.)) * bord; al = smoothstep(aa, -aa, e - h1); o = vec4(mix(o.rgb, mix(mix(vec3(.24, .33, .22), vec3(.015, .02, .025), nuit) * (.8 + .4 * n2(vec2(a * 160., e * 300.))), br, .30), al), max(o.a, al));
      vec4 c = hotels(a + 9., e, 120., sol, .105 * bord, .30, nuit); o = vec4(mix(o.rgb, c.rgb, c.a), max(o.a, c.a)); c = hotels(a + 12., e, 74., sol, .085 * bord, .14, nuit); o = vec4(mix(o.rgb, c.rgb, c.a), max(o.a, c.a));
      h1 = sol + (.004 + .010 * n2(vec2(a * 60., 2.)) + .004 * n2(vec2(a * 210., 5.))) * bord; al = smoothstep(aa, -aa, e - h1) * step(.02, bord); o = vec4(mix(o.rgb, mix(mix(vec3(.13, .24, .11), vec3(.01, .015, .012), nuit), br, .12), al), max(o.a, al));
      o.a *= smoothstep(0., .12, bord); return o; }`;

  /* ---------- Personnages complets (partagés entre les lieux) : peau, cheveux, tissus, regard, lampes de nuit ----------
     o : { U (uNuit, uIbl, uL…), env() (reflets), img, tel() } ; U.uLa / U.uLc : lampes (xyz monde + portée, couleur). */
  const NL = 6;
  LY.Heros = function (o) {
    const { U, env, img, tel } = o, CH = THREE.ShaderChunk, mats = [], gens = [];
    U.uGout = U.uGout || { value: null }; U.uPore = { value: null };
    U.uLa = { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -999, 0, 1)) }; U.uLc = { value: Array.from({ length: NL }, () => new THREE.Vector3()) };
    /* Gouttelettes d'eau : relief tuilable (rg = pente, b = présence) */
    function gouttes() {
      const N = 256, h = new Float32Array(N * N), d = new Uint8Array(N * N * 4); let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 120; k++) { const x = r() * N, y = r() * N, R = 1.6 + Math.pow(r(), 3) * 6, e = 1 + r() * 0.5;
        for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const q = 1 - (i * i * e + j * j / e) / (R * R); if (q > 0) { const p = ((Math.floor(y) + j + N) % N) * N + (Math.floor(x) + i + N) % N; h[p] = Math.max(h[p], Math.sqrt(q) * R); } } }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = y * N + x, gx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], gy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
        d[p * 4] = Math.max(0, Math.min(255, 128 - gx * 45)); d[p * 4 + 1] = Math.max(0, Math.min(255, 128 - gy * 45)); d[p * 4 + 2] = h[p] > 0 ? 255 : 0; d[p * 4 + 3] = 255; }
      const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
    }
    function pores() { // grain de peau tuilable : pores et fines rides croisées (rg = pente, b = creux)
      const N = 256, h = new Float32Array(N * N).fill(9), d = new Uint8Array(N * N * 4); let s = 4242; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, K = 26, e = N / K, px = [];
      for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) px.push([(i + r()) * e, (j + r()) * e, 0.6 + r() * 0.8]);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const ci = Math.floor(x / e), cj = Math.floor(y / e); let a = 99, b = 99, w = 1;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = px[((cj + j + K) % K) * K + (ci + i + K) % K]; let dx = Math.abs(q[0] - x), dy = Math.abs(q[1] - y); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy); const l = Math.hypot(dx, dy); if (l < a) { b = a; a = l; w = q[2]; } else if (l < b) b = l; }
        h[y * N + x] = Math.min(1, (b - a) / 3.2) * 0.55 - Math.exp(-a * a / (1.5 * w * w)) * 0.9 * w; }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = y * N + x, gx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], gy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x], c = (v) => Math.max(0, Math.min(255, v));
        d[p * 4] = c(128 - gx * 90); d[p * 4 + 1] = c(128 - gy * 90); d[p * 4 + 2] = c(150 + h[p] * 130); d[p * 4 + 3] = 255; }
      const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
    }

    /* Lampes de nuit calculées dans la matière : aucune vraie lumière ajoutée à la scène, donc aucune recompilation du reste de la ville. */
    const LAMPES = `
      if (uNuit > .02) for (int i = 0; i < ${NL}; i++) { vec3 vl = (viewMatrix * vec4(uLa[i].xyz, 1.)).xyz + vViewPosition; float dl = length(vl), po = uLa[i].w; if (dl < po) {
        IncidentLight lm; lm.direction = vl / dl; lm.visible = true; float at = 1. - pow(dl / po, 4.); lm.color = uLc[i] * uNuit * at * at / (1. + dl * dl * .35); RE_Direct(lm, geometry, material, reflectedLight); } }`;
    const lie = (m, cle, f) => { m.envMap = env(); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, m.userData.u || {});
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n iblIrradiance *= uIbl;' + LAMPES).replace('#include <common>', `#include <common>\nuniform float uIbl; uniform vec4 uLa[${NL}]; uniform vec3 uLc[${NL}];\n` + (m.userData.sansNuit ? '' : 'uniform float uNuit;\n')); f(s); }; m.customProgramCacheKey = () => 'piscine-' + cle; mats.push(m); return m; };

    /* Corps : respiration, tête mobile, occlusion précalculée ; visage : paupières (_cli) et sourire (_sou) ; yeux : rotation autour du centre du globe. */
    const CORPS_V = (s, g) => { s.uniforms.uEau = LY.SousEau.u; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uEau;')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        if (uNuit > .02 && uEau.w > 0.) { vec3 wB = cameraPosition - vViewPosition * mat3(viewMatrix), cB = uEau.xyz - wB; cB.xz *= max(0., 1. - 2.6 / max(length(cB.xz), .01)); float dB = length(cB); // bassin éclairé la nuit : grande lueur douce venue de l'eau
          IncidentLight lB; lB.direction = normalize((viewMatrix * vec4(cB + vec3(0., -.35, 0.), 0.)).xyz); lB.visible = true; lB.color = vec3(.55, .95, 1.0) * uNuit * .65 / (1. + dB * dB * .4); RE_Direct(lB, geometry, material, reflectedLight);
          irradiance += vec3(.30, .27, .25) * uNuit; }`).replace('#include <tonemapping_fragment>', LY.SousEau.glsl + '#include <tonemapping_fragment>');
      const vis = g === 'yeux' ? 'transformed = _cli + uOeil * (transformed - _cli);' : g === 'visage' ? 'transformed += _cli * uFace.x + _sou * uFace.y;' : '';
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _ly, _cli, _sou; varying vec3 vLy; uniform float uResp; uniform vec3 uCou; uniform mat3 uTete, uOeil; uniform vec2 uFace;' + (g === 'poils' ? ' varying vec3 vTg, vCo; varying vec2 vMe;' : ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = mix(objectNormal, uTete * objectNormal, _ly.y); vLy = _ly;' + (g === 'yeux' ? ' objectNormal = uOeil * objectNormal;' : '') + (g === 'poils' ? ' vTg = normalMatrix * mix(_cli, uTete * _cli, _ly.y); vCo = _sou; vMe = uv;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vis + ' transformed += normal * _ly.x * uResp * .006; transformed = mix(transformed, uCou + uTete * (transformed - uCou), _ly.y);'); };
    const AO_F = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', 'float aoL = clamp(vLy.z, 0., 1.); reflectedLight.indirectDiffuse *= pow(vec3(aoL), vec3(.7, 1., 1.1)); reflectedLight.indirectSpecular *= clamp(aoL * aoL * 1.2, 0., 1.);'); };
    const PEAU_L = CH.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += ( 1.0 - clearcoatDHR ) * irradiance * BRDF_Diffuse_Lambert( material.diffuseColor );',
      `vec3 wS = vec3(.21, .12, .08); vec3 dS = max((dot(geometry.normal, directLight.direction) + wS) / (1. + wS), 0.);
       reflectedLight.directDiffuse += ( 1.0 - clearcoatDHR ) * dS * directLight.color * PI * BRDF_Diffuse_Lambert( material.diffuseColor );`);
    const PEAU_B = CH.lights_fragment_begin.replace(/directLight\.color \*= (all\( bvec2\( directLight\.visible, receiveShadow \) \) \? getShadow\( directionalShadowMap[^;]*: 1\.0);/, 'directLight.color *= pow(vec3(max($1, 1e-4)), vec3(.62, 1., 1.12));');
    const SOMBRE = /directLight\.color \*= (all\( bvec2\( directLight\.visible, receiveShadow \) \) \? getShadow\( directionalShadowMap[^;]*: 1\.0);/;
    const BRUIT = 'float hP(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float nP(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hP(i), hP(i + vec2(1, 0)), f.x), mix(hP(i + vec2(0, 1)), hP(i + vec2(1, 1)), f.x), f.y); }';
    /* Peau : pores, zones grasses et mouillées distinctes (le vernis n'est posé que là où il y a de l'eau ou du gras). */
    function peau(n, h) {
      const m = new THREE.MeshPhysicalMaterial({ map: img('assets/heros/' + n + '_peau' + (tel() ? '_m' : '') + '.jpg'), normalMap: img('assets/heros/' + n + '_relief.jpg'), roughness: h.rug || 0.5, clearcoat: 1, clearcoatRoughness: 0.3, envMapIntensity: 0.7 });
      m.map.flipY = m.normalMap.flipY = false; m.normalScale.set(0.9, 0.9); m.color.set(h.peau || 0xffffff); m.userData.u = h.u;
      return lie(m, 'peau' + (tel() ? 'm' : ''), (s) => { CORPS_V(s, 'visage'); AO_F(s);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLy; uniform sampler2D uGout, uPore; uniform float uMouille; vec4 rlP, gtP, poP; float eauP, graP;' + BRUIT)
          .replace('#include <map_fragment>', `#include <map_fragment>\n rlP = texture2D(normalMap, vUv); gtP = texture2D(uGout, vUv * 27.); poP = texture2D(uPore, vUv * 46.);
            eauP = uMouille * (1. - vLy.y * .9) * smoothstep(.34, .62, nP(vUv * 17.) * .65 + nP(vUv * 53.) * .35); graP = smoothstep(.50, .18, rlP.b); gtP.z *= smoothstep(.15, .6, eauP);
            diffuseColor.rgb *= (.90 + .17 * poP.b) * (1. - .10 * eauP); diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .74) * vec3(1.02, 1.05, 1.07);`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + .06 + (rlP.b - .5) * .55 + (.6 - poP.b) * .16 - eauP * .10, .22, .92); roughnessFactor = mix(roughnessFactor, .12, gtP.z * .7);')
          .replace('#include <normal_fragment_maps>', `vec3 mapN; mapN.xy = (rlP.xy * 2. - 1.) * normalScale + (poP.xy * 2. - 1.) * .34 * (1. - eauP * .5) + (gtP.xy * 2. - 1.) * gtP.z * .5; mapN.z = sqrt(max(1. - dot(mapN.xy, mapN.xy), .05)); normal = perturbNormal2Arb(-vViewPosition, normal, mapN, faceDirection);`)
          .replace('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal = normalize(mix(geometryNormal, normal, .8));')
          .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat = clamp(eauP * .5 + graP * .16 + gtP.z * .4, 0., .85); material.clearcoatRoughness = mix(.42, .13, clamp(eauP + gtP.z, 0., 1.));')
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
      else if (p === 'chaussures' && h.verni != null) m = new THREE.MeshPhysicalMaterial({ color: h.verni, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1, side: THREE.DoubleSide });   // escarpins vernis
      else if (/^(haut|bas|chaussures)$/.test(p)) { // vêtement cousu : couleur et plis en texture
        const ch = p === 'chaussures', f = 'assets/heros/' + n + '_' + p, rel = h.relief && h.relief.indexOf(p) >= 0;
        m = new THREE.MeshPhysicalMaterial({ map: img(f + '.jpg'), normalMap: rel ? img(f + '_n.jpg') : null, roughness: ch ? 0.38 : (p === 'haut' && h.brillant) || 0.8, side: THREE.DoubleSide, envMapIntensity: ch || h.brillant ? 0.8 : 0.5 }); m.map.flipY = false; if (rel) m.normalMap.flipY = false; m.color.set(h[p] || 0xffffff); }
      else if (/^(maillot|jupe)/.test(p)) m = new THREE.MeshPhysicalMaterial({ color: (p === 'jupe' && h.jupe) || h.maillot || 0xffffff, map: h.fleurs ? fleurs() : null, roughness: h.sec ? 0.72 : 0.5, clearcoat: h.sec ? 0 : 0.25, clearcoatRoughness: 0.4, side: THREE.DoubleSide, envMapIntensity: 0.6 });
      else m = new THREE.MeshPhysicalMaterial({ color: h[p] || h.casquette || 0x2a5fa8, map: h.wax && p === 'bandeau' ? fleurs() : null, roughness: 0.82, side: THREE.DoubleSide, envMapIntensity: 0.5 });
      m.userData.u = u; return lie(m, p === 'yeux' ? 'yeux' : 'tissu', (s) => { CORPS_V(s, p); AO_F(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLy;'); });
    }
    /* Cheveux, sourcils, cils : une passe nette, puis les bords fondus. Cheveux et mèches : deux reflets étirés le long du cheveu, racine sombre, pointe claire et effilée. */
    function poils(n, p, h, bord) {
      const mec = p === 'meches', che = mec || p === 'cheveux';
      const m = new THREE.MeshStandardMaterial({ map: img('assets/heros/' + n + '_' + (mec ? 'cheveux' : p) + '.webp'), roughness: che ? 0.68 : 0.42, side: THREE.DoubleSide, envMapIntensity: che ? 0.35 : 0.55 });
      m.map.flipY = false; m.color.set(che ? h.cheveux : h.sourcils || 0x8a7a70); m.userData.u = h.u;
      if (bord) { m.transparent = true; m.depthWrite = false; m.depthFunc = THREE.LessDepth; m.alphaTest = 0.03; } else m.alphaTest = p === 'cheveux' ? 0.5 : 0.35;
      return lie(m, mec ? 'meches' : che ? 'cheveux' : p === 'cils' ? 'cils' : 'poils', (s) => { CORPS_V(s, che ? 'poils' : p === 'cils' ? 'visage' : ''); AO_F(s);
        let q = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLy;' + (che ? ' varying vec3 vTg, vCo; varying vec2 vMe; vec3 soD = vec3(0., 1., 0.), soC = vec3(0.); float grP = .5;' + BRUIT : ''));
        if (mec) q = q.replace('#include <map_fragment>', `float id = floor(vMe.x), fx = fract(vMe.x), ty = vMe.y, nb = 5. + floor(hP(vec2(id, 3.)) * 4.), xs = fx + sin(ty * 5. + id) * .05 * ty, br = floor(xs * nb), bx = fract(xs * nb) - .5, al = hP(vec2(br, id));
            float larg = .46 * (1. - smoothstep(.55 + al * .25, .82 + al * .18, ty)) * smoothstep(0., .06, ty + al * .05), aa = max(fwidth(xs * nb), .05); grP = al;
            float coP = smoothstep(larg + aa * .5, larg - aa * .5, abs(bx)); coP = mix(coP, larg * 1.7, smoothstep(.5, 1.1, aa)); coP *= step(.001, larg) * smoothstep(0., .04, fx) * smoothstep(1., .96, fx);
            diffuseColor.rgb *= vCo * (.55 + .75 * smoothstep(0., .8, ty)) * (.72 + .6 * al); diffuseColor.a = coP;`);
        else if (che) q = q.replace('#include <map_fragment>', '#include <map_fragment>\n grP = nP(vMe * 420.); diffuseColor.rgb *= .82 + .36 * grP;');
        if (che) q = q.replace('#include <lights_fragment_begin>', CH.lights_fragment_begin.replace(SOMBRE, 'directLight.color *= $1; if (UNROLLED_LOOP_INDEX == 0) { soD = directLight.direction; soC = directLight.color; }'))
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
            { vec3 tH = normalize(vTg + 1e-5), nH = geometry.normal, hH = normalize(soD + geometry.viewDir); float jt = (grP - .5) * .22; vec3 t1 = normalize(tH + nH * (.10 + jt)), t2 = normalize(tH + nH * (-.14 + jt));
              float a1 = dot(t1, hH), a2 = dot(t2, hH), fa = smoothstep(-.15, .5, dot(nH, soD)); reflectedLight.directSpecular += soC * fa * (vec3(1., .93, .84) * .085 * pow(max(1. - a1 * a1, 0.), 70.) + diffuseColor.rgb * 1.1 * pow(max(1. - a2 * a2, 0.), 16.)); }`);
        s.fragmentShader = q; });
    }

    /* ---------- Montage et vie ---------- */
    const mesh = (g, m, om) => { const q = new THREE.Mesh(g, m); q.castShadow = om !== false; q.receiveShadow = true; return q; };
    const eul = new THREE.Euler(), m4 = new THREE.Matrix4(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), qt = new THREE.Quaternion(), ha = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
    /* geos : pièces du GLB (+ cou) ; h : apparence (peau, eau, mouille, rug, cheveux, maillot…) */
    function monte(n, geos, h, parent) {
      if (!U.uGout.value) U.uGout.value = gouttes(); if (!U.uPore.value) U.uPore.value = pores();
      const g = new THREE.Group(), tete = new THREE.Group(); g.name = 'heros-' + n; g.rotation.order = 'YXZ'; tete.position.copy(geos.cou); g.add(tete);
      const u = h.u = { uResp: { value: 0 }, uCou: { value: geos.cou }, uTete: { value: new THREE.Matrix3() }, uOeil: { value: new THREE.Matrix3() }, uFace: { value: new THREE.Vector2() }, uMouille: { value: h.mouille || 0 } };
      for (const k in geos) { if (k === 'cou') continue; const geo = geos[k];
        if (/^(cheveux|meches|sourcils|cils)$/.test(k)) {
          const q = mesh(geo, poils(n, k, h, false), k === 'cheveux'); if (k === 'cheveux') q.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: q.material.map, alphaTest: 0.5, side: THREE.DoubleSide }); g.add(q);
          if (!tel() || k === 'sourcils' || k === 'cils') { const f = mesh(geo, poils(n, k, h, true), false); f.renderOrder = k === 'meches' ? 4 : 3; g.add(f); }
        } else g.add(mesh(geo, k === 'peau' ? peau(n, h) : piece(n, k, h), k !== 'yeux')); }
      g.traverse((q) => { if (q.isMesh) q.frustumCulled = false; });
      const p = { n, g, tete, u, ph: gens.length * 1.9, av: new THREE.Vector3(0, 0, 1), oe: new THREE.Vector3().copy(geos.cou), y: 0, x: 0, ry: 0, rx: 0 };
      if (geos.yeux && geos.yeux.attributes._cli) { // regard au repos : sommet de la cornée, le point le plus loin du centre du globe
        const a = geos.yeux.attributes.position, c = geos.yeux.attributes._cli; let mx = 0; p.oe.set(0, 0, 0);
        for (let i = 0; i < a.count; i++) { v1.fromBufferAttribute(a, i).sub(v2.fromBufferAttribute(c, i)); p.oe.add(v2); mx = Math.max(mx, v1.length()); } p.oe.divideScalar(a.count); p.av.set(0, 0, 0);
        for (let i = 0; i < a.count; i++) { v1.fromBufferAttribute(a, i).sub(v2.fromBufferAttribute(c, i)); if (v1.length() > mx * 0.985) p.av.add(v1); } p.av.normalize(); }
      parent.add(g); gens.push(p); if (h.debout && LY.Glb && LY.Glb.piedsFixe) LY.Glb.piedsFixe(g); return p;
    }
    /* Respiration, petits mouvements de tête, clignements irréguliers, regard qui se pose, sourire qui va et vient ; de près, on vous regarde. */
    function anime(dt, T, cam) {
      const e = 1 - Math.exp(-dt * 3), e2 = 1 - Math.exp(-dt * 26);
      for (const q of gens) { const t = T + q.ph * 3, u = q.u; u.uResp.value = Math.sin(t * 1.5) * 0.5 + 0.5;
        const k = Math.floor(t / 3.7), t0 = (k + 0.15 + ha(k + q.ph) * 0.6) * 3.7, cl = (d) => d < 0 || d > 0.26 ? 0 : d < 0.09 ? d / 0.09 : 1 - (d - 0.09) / 0.17; u.uFace.value.set(Math.max(cl(t - t0), ha(k + 9) > 0.75 ? cl(t - t0 - 0.34) : 0) * 0.96, Math.max(0, Math.sin(t * 0.37) * 0.6 + Math.sin(t * 0.23 + 2) * 0.5) * 0.42);
        // vers où regarder, dans le repère du corps
        v1.copy(cam); q.g.worldToLocal(v1); v1.sub(q.oe); const d = v1.length(); v1.divideScalar(d || 1); const ay = Math.atan2(q.av.x, q.av.z), ax = Math.asin(q.av.y); let dy = Math.atan2(v1.x, v1.z) - ay, dx = Math.asin(v1.y) - ax; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        const j = Math.floor(t / 1.9), vu = d < 5 && Math.abs(dy) < 0.75 && Math.abs(dx) < 0.6 && ha(Math.floor(t / 6.1) + q.ph) < 0.8, ry = vu ? Math.max(-0.28, Math.min(0.28, dy * 0.55)) : 0, rx = vu ? Math.max(-0.14, Math.min(0.14, dx * 0.4)) : 0;
        q.ry += (ry - q.ry) * e * 0.5; q.rx += (rx - q.rx) * e * 0.5;
        eul.set(Math.sin(t * 0.43) * 0.030 - q.rx, Math.sin(t * 0.31) * 0.06 + Math.sin(t * 0.13) * 0.045 + q.ry, Math.sin(t * 0.19 + 1) * 0.025, 'YXZ'); q.tete.rotation.copy(eul); m4.makeRotationFromEuler(eul); u.uTete.value.setFromMatrix4(m4);
        const jy = vu ? dy - eul.y : (ha(j * 3 + q.ph) - 0.5) * 0.42, jx = vu ? dx + eul.x : (ha(j * 5 + q.ph) - 0.5) * 0.16; q.y += (Math.max(-0.42, Math.min(0.42, jy)) - q.y) * e2; q.x += (Math.max(-0.22, Math.min(0.22, jx)) - q.x) * e2;
        // rotation de l'œil : de l'axe au repos vers l'axe voulu
        v2.set(Math.sin(ay + q.y) * Math.cos(ax + q.x), Math.sin(ax + q.x), Math.cos(ay + q.y) * Math.cos(ax + q.x)); qt.setFromUnitVectors(q.av, v2); u.uOeil.value.setFromMatrix4(m4.makeRotationFromQuaternion(qt)); }
    }
    return { mats, gens, lie, monte, anime, mesh, vider() { if (LY.Glb && LY.Glb.piedsOte) for (const q of gens) LY.Glb.piedsOte(q.g); for (const m of mats) m.dispose(); mats.length = 0; gens.length = 0; } };
  };

  /* Matières de décor calculées (piscine, rooftop) : DECOR = { clé : { rug, c couleur, cc vernis, metal, tr transparence, ds deux faces, f : GLSL qui écrit diffuseColor, rugD, relD et totalEmissiveRadiance } } ;
     motifs posés selon la position dans le monde (vW) ou dans l'objet (vLo). */
  LY.Decor = function (o) {
    const { lie, U, DECOR } = o, decM = {}, CB = o.cables && LY.gfx.lod < 2 ? o.cables : null;
    const MONDE_V = (s, k) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW, vNw, vLo;${CB && k === 'noir' ? ' varying float vCab;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vLo = position; vec4 pW = vec4(position, 1.); vec3 nW = objectNormal;
        #ifdef USE_INSTANCING\n pW = instanceMatrix * pW; nW = mat3(instanceMatrix) * nW;\n#endif\n vW = (modelMatrix * pW).xyz; vNw = mat3(modelMatrix) * nW;${k === 'noir' ? `\n ${CB ? `vCab = ${CB.map((y) => `step(abs(position.y - ${y.toFixed(3)}), .034)`).join(' + ')};` : ''} transformed += normalize(objectNormal) * clamp((length(cameraPosition - vW) - 6.) * ${(LY.gfx.lod | 0) < 2 ? '.0015, 0., .026' : '.0007, 0., .014'});` : ''}`); };
    function mat(k, col) {
      const id = k + (col || ''); if (decM[id]) return decM[id];
      const d = DECOR[k] || DECOR[o.repli], ph = d.cc || d.tr, m = new (ph ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: d.c === undefined ? 0xffffff : d.c, roughness: d.rug, metalness: d.metal || 0, side: d.ds ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: d.metal ? 1.25 : 0.9 });
      if (d.cc) { m.clearcoat = d.cc; m.clearcoatRoughness = 0.06; }
      if (d.tr) { m.transparent = true; m.opacity = d.tr; m.depthWrite = false; }
      m.userData.u = { uTex: { value: o.tex(k) }, uCol: { value: new THREE.Color(col || d.col || 0xffffff) } };
      m.extensions = { derivatives: true };
      decM[id] = lie(m, o.cle + k, (s) => { MONDE_V(s, k);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW, vNw, vLo; uniform float uT; uniform vec3 uC, uCol; uniform sampler2D uTex;${CB && k === 'noir' ? ' varying float vCab;' : ''} float rugD = ${d.rug.toFixed(3)}, relD = 0.; ${o.glsl}`)
          .replace('#include <map_fragment>', (CB && k === 'noir' ? ' if (vCab > .98 && distance(cameraPosition, vW) > 9.) discard;' : '') + (d.f || '') + (d.cc || d.metal || k === 'noir' || k === 'vitre' ? '' : (o.fin && o.fin[k]) || ' diffuseColor.rgb *= vec3(.55, .53, .50);')).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rugD;')
          .replace('#include <normal_fragment_maps>', d.f ? `{ vec3 X = dFdx(vViewPosition), Y = dFdy(vViewPosition); vec3 rA = cross(Y, normal), rB = cross(normal, X); float dt = dot(X, rA); vec3 g = sign(dt) * (dFdx(relD) * rA + dFdy(relD) * rB); normal = normalize(abs(dt) * normal + clamp(g, -abs(dt) * .6, abs(dt) * .6)); }` : ''); });
      return decM[id];
    }
    return { mat, vider() { for (const k in decM) delete decM[k]; } };
  };

  /* Sur un toit habité (piscine, bar), juste avant le rendu : la rue (cachée par la dalle) n'est pas dessinée et l'ombre du soleil se resserre. Tout est rétabli par apres(). */
  LY.SurToit = function (o) {
    const { scene, sun, root, camera, C, SOL } = o;
    const api = { dessus: false,
      avant() {
        const c = camera.position; api.dessus = root.visible && o.actif() && Math.hypot(c.x - C.x, c.z - C.z) < 22 && c.y > SOL - 0.3; if (!api.dessus) { loin = null; return; }
        if (o.petit()) for (const q of (loin = loin || auLoin())) if (q.visible) { q.visible = false; cache.push(q); }
        for (const q of scene.children) if (RUE.test(q.name) && q.visible) { q.visible = false; cache.push(q); }
        for (const nm of ['ville', 'rues']) { const g = scene.getObjectByName(nm); if (g) g.traverse((q) => { if (q.castShadow) { q.castShadow = false; ombr.push(q); } }); }
        const L = LY.SUN_DIR, s = sun.shadow.camera, sx = C.x + o.cible[0], sz = C.z + o.cible[1]; Object.assign(s, { left: -15, right: 15, top: 15, bottom: -15, near: 60, far: 230 }); s.updateProjectionMatrix();
        sun.target.position.set(sx, SOL, sz); sun.position.set(sx + L.x * 120, SOL + L.y * 120 + 40, sz + L.z * 120); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); sauveB = [sun.shadow.bias, sun.shadow.normalBias]; sun.shadow.bias = -0.00008; sun.shadow.normalBias = 0.012; sauveB[2] = sun.intensity; if (o.lune) sun.intensity *= o.lune(); // la lune reste douce sous les lampes
      },
      apres() {
        if (!api.dessus) return; while (cache.length) cache.pop().visible = true; while (ombr.length) ombr.pop().castShadow = true;
        const s = sun.shadow.camera; Object.assign(s, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 260 }); s.updateProjectionMatrix(); sun.shadow.bias = sauveB[0]; sun.shadow.normalBias = sauveB[1]; sun.intensity = sauveB[2];
      }
    };
    const RUE = /^(rueDense|ruesMobilierGlb|ruesArbresGlb|glb-ville|glb:p:etal)$/, cache = [], ombr = []; let sauveB = null;
    /* Téléphone : maillages lourds et bas : moins de 12 m de haut à plus de 120 m (quelques pixels), ou mobilier de rue (< 4 m) vu du toit. */
    let loin = null;
    function auLoin() {
      const r = [], bx = new THREE.Box3(), b1 = new THREE.Box3(), m = new THREE.Matrix4(), pt = new THREE.Vector3(C.x, 0, C.z); scene.updateMatrixWorld();
      for (const e of scene.children) if (e !== root) e.traverse((q) => { const g = q.geometry; if (!q.isMesh || !g || !g.attributes.position) return; const n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (q.isInstancedMesh ? q.count : 1); if (n < 700) return;
        if (!g.boundingBox) g.computeBoundingBox(); if (q.isInstancedMesh) { bx.makeEmpty(); for (let i = 0; i < q.count; i++) { q.getMatrixAt(i, m); bx.union(b1.copy(g.boundingBox).applyMatrix4(m)); } } else bx.copy(g.boundingBox);
        bx.applyMatrix4(q.matrixWorld); if (bx.isEmpty() || bx.max.y > 12) return; pt.y = bx.min.y; if (bx.distanceToPoint(pt) > (bx.max.y < 4 ? 14 : 120)) r.push(q); });
      return r;
    }
    return api;
  };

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
    let attend = 0; const fini = () => { attend--; }; // images en route : les personnages n'apparaissent qu'une fois leur peau chargée
    const img = (f, rep) => { attend++; const t = TL.load(f, fini, undefined, fini); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = tel() ? 4 : 8; return t; };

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

    const HR = LY.Heros({ U, env: () => env, img, tel }), { mats, gens, lie, mesh } = HR;

    const tDalle = img('assets/piscine/dalle.jpg', true), tBois = img('assets/piscine/bois.jpg', true);
    const DECOR = {
      dalle: { rug: 0.62, f: `vec2 p = vW.xz - uC.xz; vec2 k = p / .6 + .5, id = floor(k), f = fract(k); float hh = h2(id);
          vec2 g = p * .55 + vec2(hh, h2(id + 7.)) * 3.; vec3 t = texture2D(uTex, hh > .5 ? g : g.yx).rgb; vec2 e = min(f, 1. - f) * .6; float w = fwidth(p.x) + fwidth(p.y);
          float jt = 1. - smoothstep(.0025, .0025 + max(w, .002), min(e.x, e.y)); jt *= clamp(.02 / max(w, .004), .25, 1.);
          vec3 cD = t * (.90 + .13 * hh); float dB = bassinD(bassinAB(vW.xz)); float mo = smoothstep(.62, .30, dB * .42 + n2(p * 1.7) * .55 + n2(p * 6.) * .14) * step(.5, vNw.y);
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
      serviette: { rug: 1, f: `vec2 pB = abs(vNw.y) > .6 ? vLo.xz : vec2(vLo.x + vLo.z, vLo.y * 1.6); float lo = 1. - smoothstep(.25, 1.1, max(fwidth(pB.x), fwidth(pB.y)) * 620.), n = mix(.5, n2(pB * 620.) * .65 + n2(pB * 260.) * .35, lo), li = smoothstep(.0035, .0015, abs(abs(vLo.x) - .128)) + smoothstep(.0095, .0075, abs(abs(vLo.x) - .145)); li *= step(abs(vLo.z), .3); diffuseColor.rgb = mix(uCol, vec3(.16, .46, .56), min(li, 1.) * .8) * (.86 + .24 * n); rugD = 1.; relD = n * .0009;` },
      terre: { rug: 0.85, f: `float bas = smoothstep(.535, .525, vLo.y) + step(.40, length(vLo.xz)); diffuseColor.rgb = mix(vec3(.16, .11, .08), vec3(.80, .77, .72) * (.92 + .1 * n2(vLo.xy * 20. + vLo.z * 13.)), clamp(bas, 0., 1.)); rugD = .85; relD = n2(vLo.xz * 60.) * .002;` },
      rouge: { rug: 0.3, c: 0xc8322c, cc: 0.6 }, blanc: { rug: 0.3, c: 0xf2efe8, cc: 0.6 },
      jus: { rug: 0.08, cc: 1, f: `float y = clamp((vLo.y - .04) / .10, 0., 1.); diffuseColor.rgb = mix(vec3(.62, .02, .03), vec3(.90, .10, .07), y); totalEmissiveRadiance += vec3(.30, .02, .015) * (1. - uNuit) * (.5 + y); rugD = .08; relD = 0.;` },
      fraise: { rug: 0.35, cc: 0.7, f: `vec2 k = vec2(atan(vLo.z, vLo.x - .045) * 5., vLo.y * 190.); k.x += step(1., mod(k.y, 2.)) * .5; vec2 f = fract(k) - .5; float g = smoothstep(.2, .1, length(f * vec2(1.4, 1.))); diffuseColor.rgb = mix(vec3(.80, .05, .05), vec3(.95, .75, .35), g); rugD = .35; relD = -g * .0006;` },
      menthe: { rug: 0.5, ds: 1, f: `diffuseColor.rgb = vec3(.20, .47, .16) * (.8 + .4 * n2(vLo.xy * 300.)); totalEmissiveRadiance += vec3(.03, .09, .02) * (1. - uNuit); rugD = .5; relD = 0.;` },
      paille: { rug: 0.4, f: `diffuseColor.rgb = mix(vec3(.95), vec3(.80, .12, .12), step(.5, fract(vLo.y * 60. + atan(vLo.z, vLo.x) * .16))); rugD = .4; relD = 0.;` },
      lueur: { rug: 0.4, cc: 0.4, f: `diffuseColor.rgb = vec3(.94, .91, .85); rugD = .4; relD = 0.; totalEmissiveRadiance += vec3(1.5, 1.02, .58) * uNuit;` },
      glace: { rug: 0.05, c: 0xeaf4f6, tr: 0.45 }, verre: { rug: 0.02, c: 0xdfeef0, tr: 0.2, cc: 1 }, pied: { rug: 0.12, c: 0x9fb4ba }
    };
    const CABLES = [0.18, 0.40, 0.62, 0.84, 1.08].map((y) => D + y);
    /* Téléphone : au-delà de 9 m, les câbles et la main courante du garde-corps sont remplacés par une bande où chaque câble est filtré selon la distance (sinon ils se cassent en tirets). */
    function bandeCables() {
      const p = [], n = 6, R = 1.1, L = 14.22, c = L - R; for (let i = 0; i < 4; i++) for (let k = 0; k <= n; k++) { const t = (i + k / n) * Math.PI / 2, s = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i]; p.push([s[0] * c + Math.cos(t) * R, s[1] * c + Math.sin(t) * R]); }
      const v = [], ix = [], y0 = D + 0.08, y1 = D + 1.22; p.push(p[0]); p.forEach((q, i) => { v.push(q[0], y0, q[1], q[0], y1, q[1]); if (i) { const a = i * 2; ix.push(a - 2, a, a - 1, a - 1, a, a + 1); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix);
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNuit: U.uNuit }, extensions: { derivatives: true }, vertexShader: 'varying vec3 vL, vW; void main() { vL = position; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
        fragmentShader: `varying vec3 vL, vW; uniform float uNuit; float lisse(float h, float w, float e) { return clamp((e + w * .5 - abs(vL.y - h)) / w, 0., 1.) * min(1., e * 2. / w); }
          void main() { float w = max(fwidth(vL.y) * 1.3, .004); float a = ${CABLES.map((y, i) => `lisse(${y.toFixed(3)}, w, ${i < 4 ? '.016' : '.04'})`).join(' + ')}; if (distance(cameraPosition, vW) < 9.) discard; gl_FragColor = vec4(mix(vec3(.09, .095, .105), vec3(.02, .021, .026), uNuit), min(a, 1.) * .9); }` });
      const q = new THREE.Mesh(g, m); q.name = 'piscine-cables'; q.renderOrder = 3; gDecor.add(q);
    }
    const DE = LY.Decor({ lie, U, DECOR, glsl: G_BASSIN, cables: CABLES, cle: 'dec-', repli: 'facade', tex: (k) => k === 'bois' ? tBois : tDalle, fin: { carreau: ' diffuseColor.rgb *= .62;' } }), decor = DE.mat;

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
    const suf = () => tel() ? '_m' : '';
    let etat = 0, vieE = 0, OBJ = null;
    function objet(nom, col) { // objet Sculta complet (un maillage par matière)
      const g = new THREE.Group(); for (const k in OBJ) if (k.indexOf(nom) === 0) { const mt = k.slice(nom.length), t = DECOR[mt] && DECOR[mt].tr; const q = mesh(OBJ[k], decor(mt, col && col[mt]), !t); q.name = k; if (t) q.renderOrder = mt === 'verre' ? 5 : 4; g.add(q); } return g;
    }
    let toile = null, serviettes = null;
    function serie(nom, list, col) { // mobilier répété : une instance par exemplaire
      const o3 = new THREE.Object3D(); for (const k in OBJ) if (k.indexOf(nom) === 0) { const im = new THREE.InstancedMesh(OBJ[k], decor(k.slice(nom.length), col), list.length);
        list.forEach((p, i) => { o3.position.set(p.x, D, p.z); o3.rotation.y = p.r || 0; o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); }); im.name = k; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; gDecor.add(im); if (nom === 'parasol' && /toile/.test(k)) toile = im; if (nom === 'transat' && /serviette/.test(k)) serviettes = im; }
    }
    // mobilier : rangée de transats derrière le bassin (sud-ouest), face à l'eau
    const vers = Math.PI / 4, TR = [], PA = [], TA = [], BAC = [];
    [[-4.6, 0], [-3.4, 1], [-0.6, 2], [0.6, 3], [3.4, 4], [4.6, 5]].forEach(([a]) => { const p = loc(a, -6.0); TR.push({ x: p[0], z: p[1], r: Math.PI * 0.75 }); });
    [-4.0, 0, 4.0].forEach((a) => { const p = loc(a, -6.9), q = loc(a, -6.0); PA.push({ x: p[0], z: p[1], r: vers }); TA.push({ x: q[0], z: q[1], r: vers }); });
    [[-7.0, -6.2], [-2.0, -7.6], [2.0, -7.6], [7.0, -6.2]].forEach(([a, b], i) => { const p = loc(a, b); BAC.push({ x: p[0], z: p[1], r: i * 1.7 }); });
    [[-12.6, -12.6], [12.6, -12.6], [-12.6, 4], [12.6, 3]].forEach(([x, z], i) => BAC.push({ x, z, r: i * 2.1 }));
    // six lampes à globe autour de la terrasse : éteintes le jour, chaudes la nuit (éclairage calculé dans les matières, sans lumière three)
    const LAMP = [[-8.9, -3.2], [8.9, -3.2], [-8.9, 4.2], [8.9, 4.2], [-4.9, 7.0], [4.9, 7.0]].map(([a, b], i) => { const p = loc(a, b); U.uLa.value[i].set(C.x + p[0], SOL + 1.32, C.z + p[1], 8.5); U.uLc.value[i].set(1.9, 1.22, 0.66); return { x: p[0], z: p[1], r: i }; });

    function charge() {
      etat = 1; if (!env) faitEnv(); 
      const s = suf();
      Promise.all([ch('assets/piscine/piscine' + s + '.glb'), ch('assets/piscine/piscine_objets' + s + '.glb')]).then(([p, ob]) => {
        OBJ = ob; for (const k in p) { const q = mesh(p[k], decor(k), k !== 'vitre' && k !== 'carreau'); q.name = 'piscine-' + k; gDecor.add(q); }
        faitEau(); faitBaie(); if (LY.gfx.lod < 2) bandeCables(); range = [new Int8Array(PA.length).fill(-1), new Int8Array(TR.length).fill(-1)]; serie('transat', TR, 0x9fb7bd); serie('parasol', PA); serie('table', TA); serie('bac', BAC); serie('lampe', LAMP);
        etat = 2; palmes(); if (vieE === 1) vieE = 0;
      }).catch((e) => { etat = -1; console.warn('LY10 : terrasse de l\'hôtel indisponible.', e && e.message); });
    }
    function palmes() {
      const G = LY.Glb; if (!G || G.failed) return; if (!G.ready) { setTimeout(palmes, 800); return; }
      const n = G.prop('palmier'); if (!n) return;
      const g = G.place(n, BAC.map((b, i) => ({ x: b.x, y: D + 0.5, z: b.z, rot: b.r, s: 0.5 + (i % 3) * 0.06 })), { wind: true }); gDecor.add(g);
    }

    /* La baie et ses hôtels, derrière le bassin : dessinée autour de la caméra, avant tout le reste. */
    let baie = null;
    function faitBaie() {
      const g = new THREE.CylinderGeometry(1, 1, 0.34, 96, 1, true); g.translate(0, 0.08, 0);
      baie = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: U, extensions: { derivatives: true },
        vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec3 vD; uniform float uNuit; uniform vec3 uC; ${G_BASSIN} ${G_BAIE} void main(){ gl_FragColor = baieV(normalize(vD), 2.356, uNuit); if (gl_FragColor.a < .01) discard; }` }));
      baie.frustumCulled = false; baie.renderOrder = -1; baie.name = 'piscine-baie'; gDecor.add(baie);
    }

    /* ---------- Personnages ---------- */
    const pI = loc(0.4, 3.16), pM = loc(5.96, 0), pT = loc(-1.7, 0.2), pA = loc(-3.3, 4.55);
    const HEROS = {
      ines: { p: pI, y: D + 0.036 - 1.112, r: Math.PI * 0.75, peau: 0xd6c2b6, eau: 0.55, mouille: 1, rug: 0.46, cheveux: 0xc8a890, maillot: 0x9c2036, rond: 0.24 },
      awa: { p: pA, y: D + 0.01, r: Math.PI * 0.75 + 0.35, eau: 0.32, mouille: 0.25, rug: 0.44, cheveux: 0xb0a8a4, maillot: 0xf0a81c, sec: 1, debout: 1 },
      marco: { p: pM, y: D + 0.036 - 0.90, r: vers, eau: 0.4, mouille: 0.7, rug: 0.5, peau: 0xaa9384, cheveux: 0xb8a89c, maillot: 0x2a66b8 },
      teo: { p: pT, y: EAU - 0.95, r: Math.PI * 0.75 - 0.15, eau: 0.45, mouille: 0.9, rug: 0.48, peau: 0xc6aa9a, cheveux: 0xc0a890, fleurs: 1, rond: 0.62, casquette: 0xd9d4c8 }
    };
    function chargeVie() {
      vieE = 1; const s = suf();
      Promise.all(Object.keys(HEROS).map((n) => ch('assets/heros/' + n + s + '.glb').then((m) => monte(n, m)))).then(() => { accessoires(); const pret = () => { if (vieE !== 1) return; if (attend > 0) setTimeout(pret, 120); else vieE = 2; }; pret(); })
        .catch((e) => { vieE = -1; console.warn('LY10 : personnages de la piscine indisponibles.', e && e.message); });
    }
    function monte(n, m) { const h = Object.assign({}, HEROS[n]), q = HR.monte(n, m, h, gVie); q.g.position.set(h.p[0], h.y, h.p[1]); q.g.rotation.y = h.r; q.g.rotation.x = h.rx || 0; }
    const qui = (n) => gens.find((q) => q.n === n);
    let poses = [];
    function accessoires() {
      const pose = (o3, a, b, y, r) => { const p = loc(a, b); o3.position.set(p[0], y, p[1]); o3.rotation.y = r || 0; gVie.add(o3); return o3; };
      poses = [pose(objet('verre'), -0.14, 3.74, D + 0.036, 0.6),
      pose(objet('tel', { serviette: 0xf1ece2 }), 0.98, 3.76, D + 0.034, Math.PI * 0.75 - 0.2)];
      const b = objet('bouee'), t = qui('teo'); b.position.set(0, 0.97, 0); b.scale.setScalar(1.0); t.g.add(b);
      const av = objet('verre'); av.position.set(-0.225, 1.085, 0.40); av.rotation.z = 0.05; qui('awa').g.add(av);
      const i = qui('ines'), c = i.tete.position;
      [[0.060, 1.440, 0.261], [-0.072, 1.427, 0.219]].forEach((l) => { const k = objet('creole'); k.position.set(l[0] - c.x, l[1] - 0.021 - c.y, l[2] - c.z); k.rotation.set(Math.PI / 2, 0, 0); k.rotation.order = 'YXZ'; k.rotation.y = 1.2; i.tete.add(k); });
      const br = objet('bracelet'); br.position.set(0.10, 1.175, 0.455); br.rotation.set(0, 0.12, Math.PI / 2 + 0.05); i.g.add(br);
      U.uCorps.value[0].set(pI[0], pI[1], 0.2); U.uCorps.value[1].set(pT[0], pT[1], 0.6);
      gVie.traverse((q) => { if (q.isMesh) q.frustumCulled = false; });
    }

    /* ---------- Deux personnes marchent autour du bassin (même sens, un demi-tour d'écart ; corps vivant et démarche captée) ---------- */
    const gMarche = new THREE.Group(); gMarche.name = 'piscine-marche'; root.add(gMarche); let marche = null;
    const MA = 7.5, MB0 = -4.4, MB1 = 8.3, MR = 1.7, ML = MA * 2 - 2 * MR, MH = MB1 - MB0 - 2 * MR, MQ = MR * Math.PI / 2, MT = 2 * ML + 2 * MH + 4 * MQ;
    function chemin(s, out) { // rectangle arrondi (a, b) + direction
      s = ((s % MT) + MT) % MT; const cot = [ML, MH, ML, MH], co = [[-MA + MR, MB0, 1, 0], [MA, MB0 + MR, 0, 1], [MA - MR, MB1, -1, 0], [-MA, MB1 - MR, 0, -1]];
      for (let i = 0; i < 4; i++) { const c = co[i]; if (s < cot[i]) { out.a = c[0] + c[2] * s; out.b = c[1] + c[3] * s; out.da = c[2]; out.db = c[3]; return out; } s -= cot[i];
        if (s < MQ) { const t = s / MR, ex = c[0] + c[2] * cot[i], ez = c[1] + c[3] * cot[i], nx = -c[3], nz = c[2]; out.a = ex + c[2] * MR * Math.sin(t) + nx * MR * (1 - Math.cos(t)); out.b = ez + c[3] * MR * Math.sin(t) + nz * MR * (1 - Math.cos(t)); out.da = c[2] * Math.cos(t) + nx * Math.sin(t); out.db = c[3] * Math.cos(t) + nz * Math.sin(t); return out; } s -= MQ; }
      return out;
    }
    function creeMarche() {
      marche = [{ female: true, skin: 0x8a5a3a, hair: 0x1e120c, col: 0x1fa392, t: 2, style: 'flaneur' }, { female: false, skin: 0xbd8762, hair: 0x2a1a12, col: 0x1c3f66, t: 4, style: 'neutre' }].map((q, i) => {
        const c = LY.makeCharacter({ female: q.female, top: q.col, pants: q.col, skin: q.skin, hair: q.hair, shadow: true, shoes: q.skin }); c.root.visible = false; gMarche.add(c.root); return { c, q, s: MT * (0.12 + i * 0.5), v: 1.12, ok: false }; });
    }
    const pas0 = {};
    function promene(dt, T) {
      if (!marche) creeMarche();
      for (const m of marche) { const c = m.c; if (!m.ok) m.ok = LY.maillot(c, m.q.col, m.q.t); c.root.visible = m.ok && m.la === 1;
        chemin(m.s, pas0); const p = loc(pas0.a, pas0.b), d = loc(pas0.da, pas0.db), o0 = loc(0, 0); d[0] -= o0[0]; d[1] -= o0[1];
        const jx = P.pos.x - C.x - p[0], jz = P.pos.z - C.z - p[1], gene = Math.abs(P.pos.y - SOL) < 1.5 && Math.hypot(jx, jz) < 1.3 && jx * d[0] + jz * d[1] > 0; // le joueur est devant : on attend
        m.v += ((gene ? 0 : 1.12) - m.v) * Math.min(1, dt * 5); if (m.v < 0.03) m.v = 0; m.s += m.v * dt;
        c.root.position.set(p[0], D, p[1]); c.root.rotation.y = Math.atan2(d[0], d[1]); LY.animate(c, dt, m.v > 0.05 ? 'move' : 'idle', m.v, T); if (c.dem) c.dem.style = m.q.style; }
    }

    /* ---------- Autour : baigneurs sur les transats, au bord, dans l'eau, et groupes qui bavardent (créés un par un) ---------- */
    const gBain = new THREE.Group(), bain = []; gBain.name = 'piscine-baigneurs'; gBain.visible = false; scene.add(gBain); // repère du monde : les postures y travaillent
    const face = (a, b, a2, b2) => { const p = loc(a, b), q = loc(a2, b2); return Math.atan2(q[0] - p[0], q[1] - p[1]); };
    const COUPLE = (a, b, a2, b2) => [['idle', a, b, face(a, b, a2, b2), D], ['idle', a2, b2, face(a2, b2, a, b), D]];
    const PLACES = [['transat', 1], ['transat', 3], ...COUPLE(-5.4, -9.4, -4.5, -9.9), ['bord', -2.6, -3.62, face(-2.6, -3.62, -1.9, 0)], ['transat', 4], ...COUPLE(1.7, -9.7, 2.6, -9.3), ['bord', -1.7, -3.62, face(-1.7, -3.62, -2.2, 0)], ['transat', 0],
      ['idle', 3.0, -1.5, face(3.0, -1.5, 3.8, -.9), EAU - 1.12], ['idle', 3.8, -.9, face(3.8, -.9, 3.0, -1.5), EAU - 1.12], ...COUPLE(9.7, -1.6, 10.4, -.9), ['idle', 9.6, -.5, face(9.6, -.5, 10.1, -1.3), D], ['idle', -1.2, -12.6, face(0, 0, 0, -3), D], ['idle', -10.2, .4, face(-10.2, .4, -9.4, -.4), D], ['idle', -9.4, -.4, face(-9.4, -.4, -10.2, .4), D]];
    const PEAUX = [0x8a5a3a, 0xe0b08a, 0x5e3a26, 0xc08a5a, 0xefc6a2, 0xa06c48], CHEV = [0x1a0e0a, 0x3a2216, 0x120c0a, 0x6a4424], BAIN = [0x1b6f8f, 0xd8503a, 0x23305e, 0xe9e2d2, 0x2b7a4e, 0xc23a6a, 0x1d1f24, 0xe0a030];
    function peuple() {
      if (bain.length >= (tel() ? 10 : PLACES.length)) return; const i = bain.length, p = PLACES[i], f = i % 2 === 0, sk = PEAUX[(i * 5 + 1) % 6], col = BAIN[(i * 3) % 8];
      const c = LY.makeCharacter({ female: f, top: col, pants: col, skin: sk, hair: CHEV[(i * 3) % 4], hairStyle: f ? ['bun', 'long', 'tail'][(i >> 1) % 3] : ['short', 'crop', 'buzz'][(i >> 1) % 3], shadow: true, shoes: sk, lunettes: p[0] === 'transat' });
      c.root.rotation.order = 'YXZ'; c.root.visible = false; gBain.add(c.root); const q = { c, k: p[0], i, col, t: f ? 2 : 4, tr: i * 0.05, ok: false };
      if (q.k === 'transat') { const t = TR[p[1]]; q.a = { x: C.x + t.x - Math.sin(t.r) * 0.10, y: SOL + 0.50, z: C.z + t.z - Math.cos(t.r) * 0.10, yaw: t.r }; }
      else { const w = loc(p[1], p[2]); q.a = { x: C.x + w[0], y: q.k === 'bord' ? SOL + 0.036 + 0.10 : H + p[4], z: C.z + w[1], yaw: p[3] }; }
      bain.push(q);
    }
    function animeBain(dt, T) {
      if ((T * 10 | 0) % 3 === 0) peuple();
      for (const q of bain) { const c = q.c, a = q.a; if (!q.ok) q.ok = LY.maillot(c, q.col, q.t); c.root.visible = q.ok && q.la === 1; if (!q.la) continue;
        if (q.k === 'idle') { c.root.position.set(a.x, a.y, a.z); c.root.rotation.set(0, a.yaw + Math.sin(T * 0.2 + q.i * 2) * 0.12, 0); LY.animate(c, dt, 'idle', 0, T + q.i * 1.7, q.i % 4); }
        else { const viv = !!(c.gltf && c.gltf.viv); if (!q.lie || q.viv !== viv) { q.lie = true; q.viv = viv; LY.Postures.freeze(c, q.k === 'bord' ? 'assis' : 'transat', a); } else if ((q.tr -= dt) < 0) { q.tr = 0.6; if (LY.retarget) LY.retarget(c); } } }
    }

    /* ---------- Rythme de la journée : pleine de 11 h à 18 h, quelques personnes au coucher du soleil, vide la nuit, parasols fermés et serviettes ramassées ----------
       Chacun arrive et part à son heure, jamais sous les yeux du joueur (sauf si l'heure a sauté ou s'il vient d'arriver). */
    const MONDE = [[8.5, 0], [9, 0.08], [10, 0.45], [11, 0.9], [12, 1], [17.5, 1], [18.5, 0.6], [20, 0.25], [21, 0.12], [21.7, 0]];
    const HEURES = { ines: [10.8, 18.7], awa: [11.6, 20.7], marco: [9.6, 19.5], teo: [11.2, 18.1] }, HMARCHE = [[9.8, 20.3], [10.6, 19.1]];
    const fr = new THREE.Frustum(), frM = new THREE.Matrix4(), frB = new THREE.Sphere(new THREE.Vector3(), 1.3); let hAv = null, range = null, rT = 0;
    function rythme(dt) {
      if ((rT -= dt) > 0 && hAv !== null) return; rT = 0.4; const h = LY.heure || 0, saut = hAv === null || Math.abs(((h - hAv + 36) % 24) - 12) > 0.15; hAv = h;
      if (!saut) fr.setFromProjectionMatrix(frM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const libre = (x, y, z) => { if (saut) return true; frB.center.set(x, y, z); return !fr.intersectsSphere(frB); }, dans = (w) => (h >= w[0] && h < w[1] ? 1 : 0);
      const n = Math.round(LY.Fete.taux(MONDE, h) * (tel() ? 10 : PLACES.length));
      PLACES.forEach((p, i) => { const q = bain[i], v = i < n ? 1 : 0; if (q && q.la !== v && (q.la === undefined || libre(q.a.x, q.a.y + 0.8, q.a.z))) q.la = v; if (p.col) p.col.on = !!(q && q.la); });
      if (marche) marche.forEach((m, i) => { const v = dans(HMARCHE[i]), p = m.c.root.position; if (m.la !== v && (m.la === undefined || libre(p.x + C.x, SOL + 0.9, p.z + C.z))) m.la = v; });
      for (const q of gens) { const v = dans(HEURES[q.n]), p = HEROS[q.n].p; if (q.la !== v && (q.la === undefined || libre(p[0] + C.x, SOL + 0.5, p[1] + C.z))) { q.la = v; q.g.visible = !!v; }
        if (q.n === 'ines') { for (const k of poses) k.visible = q.g.visible; U.uCorps.value[0].z = v ? 0.2 : -1; } else if (q.n === 'teo') U.uCorps.value[1].z = q.g.visible ? 0.6 : -1; else if (q.n === 'awa') colAwa.on = q.g.visible; }
      if (!gens.length) colAwa.on = false;
      const nuit = h > 20.6 || h < 9 ? 1 : 0, o3 = new THREE.Object3D(); // parasols fermés, serviettes ramassées
      [[toile, PA, 0.13, 1, 2], [serviettes, TR, 0.001, 0.001, 0.4]].forEach(([im, li, kx, ky, y], j) => { if (im) li.forEach((p, i) => { if (range[j][i] === nuit || (range[j][i] >= 0 && !libre(p.x + C.x, SOL + y, p.z + C.z))) return; range[j][i] = nuit;
        o3.position.set(p.x, D, p.z); o3.rotation.y = p.r || 0; o3.scale.set(nuit ? kx : 1, nuit ? ky : 1, nuit ? kx : 1); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); im.instanceMatrix.needsUpdate = true; }); });
    }

    /* ---------- Collisions et accès ---------- */
    let colAwa = null;
    (function sols() {
      const y1 = SOL, y0 = H - 1, add = (x0, z0, x1, z1, a, b) => W.addCollider({ x0: C.x + x0, x1: C.x + x1, z0: C.z + z0, z1: C.z + z1, y0: a, y1: b, on: true, tag: 'piscine' });
      const dans = (x, z) => { const px = x - BX, pz = z - BZ, a = Math.abs((-px - pz) * S2) - 3.1, b = Math.abs((px - pz) * S2) - 0.8; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) < 2.72; };
      const pas = 0.5; for (let z = -14.5; z < 14.5 - 1e-6; z += pas) { let a = null, b = null; for (let x = -14.5; x <= 14.5; x += 0.1) if (dans(x, z + pas / 2)) { if (a === null) a = x; b = x; }
        if (a === null) add(-14.5, z, 14.5, z + pas, y0, y1); else { add(-14.5, z, a, z + pas, y0, y1); add(b, z, 14.5, z + pas, y0, y1); add(a, z, b, z + pas, y0, SOL + 3); } }
      PLACES.forEach((p) => { if (p[0] === 'idle' && p[4] === D) { const w = loc(p[1], p[2]); p.col = add(w[0] - 0.24, w[1] - 0.24, w[0] + 0.24, w[1] + 0.24, y1, SOL + 1.75); } });
      const g = 14.22, e = 0.08, h = SOL + 1.2; add(-g - e, -g, -g + e, g, y1, h); add(g - e, -g, g + e, g, y1, h); add(-g, -g - e, g, -g + e, y1, h); add(-g, g - e, g, g + e, y1, h);
      add(9.5, 9.7, 14.3, 14.3, y1, SOL + 2.8);
      TR.forEach((t) => add(t.x - 0.75, t.z - 0.75, t.x + 0.75, t.z + 0.75, y1, SOL + 0.7)); LAMP.forEach((t) => add(t.x - 0.12, t.z - 0.12, t.x + 0.12, t.z + 0.12, y1, SOL + 1.5)); BAC.forEach((t) => add(t.x - 0.42, t.z - 0.42, t.x + 0.42, t.z + 0.42, y1, SOL + 3)); PA.forEach((t) => add(t.x - 0.1, t.z - 0.1, t.x + 0.1, t.z + 0.1, y1, SOL + 2.6));
      colAwa = add(pA[0] - 0.28, pA[1] - 0.28, pA[0] + 0.28, pA[1] + 0.28, y1, SOL + 1.75);
    })();
    const BASP = { x: C.x + 11.2, y: 0.16, z: LY.HOTEL[3] + 1.3 }, HAUT = { x: C.x + 11.2, y: SOL + 0.02, z: C.z + 8.6 };
    const va = (p, yaw, msg) => fade(() => { P.pos.set(p.x, p.y, p.z); P.vy = 0; P.vel.set(0, 0); o.getCam().yaw = yaw; }, msg);
    W.interactions.push({ x: BASP.x, z: BASP.z, r: 1.8, y: BASP.y, label: 'Hôtel — monter à la piscine', act: () => va(HAUT, 0, 'La piscine, tout en haut… et la mer au bout.') });
    W.interactions.push({ x: HAUT.x, z: HAUT.z, r: 1.6, y: HAUT.y, label: 'Redescendre dans la rue', act: () => va(BASP, Math.PI) });

    /* ---------- Vie ---------- */
    const uEauC = new THREE.Vector3(C.x + BX, C.y + EAU, C.z + BZ); // centre de la surface de l'eau (corps teintés dessous)
    let tier = tel();
    const TO = LY.SurToit({ scene, sun, root, camera, C, SOL, cible: [BX * 0.5, BZ * 0.5], actif: () => gVie.visible, petit: () => tier });
    const api = { root, C, D, SOL, gens, U, loc, get etat() { return [etat, vieE]; }, presents: () => [gens.filter((q) => q.la).length, bain.filter((q) => q.la).length + (marche || []).filter((m) => m.la).length],
      update(dt, T) {
        const c = camera.position, d = Math.hypot(c.x - C.x, c.z - C.z), vue = d < (tel() ? 150 : 240) && c.y > -5 && !P.room && !P.ly10;
        if (vue && etat === 0) charge();
        if (etat === 2 && tier !== tel()) { vider(); return; }
        root.visible = vue && etat === 2; LY.SousEau.u.value.set(uEauC.x, uEauC.y, uEauC.z, root.visible ? 49 : 0); if (!root.visible) { gBain.visible = false; hAv = null; LY.Glb.lampes.rend(U); return; }
        const pres = d < (tel() ? 45 : 60) && c.y > H - 2; if (pres && vieE === 0) chargeVie();
        gVie.visible = pres && vieE === 2; gMarche.visible = pres; gBain.visible = pres; if (pres) { rythme(dt); promene(dt, T); animeBain(dt, T); } else hAv = null;
        if (baie) { baie.visible = c.y > H; baie.position.copy(c).sub(C); baie.scale.setScalar(camera.far * 0.9); }
        const n = life.night || 0; LY.Glb.lampes[pres ? 'donne' : 'rend'](U); U.uT.value = T; U.uNuit.value = n; U.uIbl.value = 0.55 * (1 - n * 0.85); U.uL.value.copy(LY.SUN_DIR); if (eau) eau.material.uniforms.uSun.value = Math.min(1, sun.intensity / 1.2);
        const k = 1 - n * 0.88; for (const m of mats) { if (m.userData.e0 === undefined) m.userData.e0 = m.envMapIntensity; m.envMapIntensity = m.userData.e0 * k; }
        if (gVie.visible) { HR.anime(dt, T, c); for (const q of gens)
          if (q.n === 'teo') { q.g.position.y = HEROS.teo.y + Math.sin(T * 1.1) * 0.012; q.g.rotation.z = Math.sin(T * 0.8) * 0.012; q.g.rotation.x = Math.sin(T * 0.67 + 1) * 0.01; } }
      },
      get dessus() { return TO.dessus; }, avant: TO.avant, apres: TO.apres };
    function vider() { // changement de palier de qualité : tout est repris au bon niveau
      tier = tel(); for (const g of [gDecor, gVie]) { g.traverse((q) => { if (q.geometry) q.geometry.dispose(); if (q.isInstancedMesh) q.dispose(); }); g.clear(); }
      HR.vider(); DE.vider(); eau = baie = toile = serviettes = null; poses = []; hAv = null; etat = vieE = 0; root.visible = false;
    }
    return api;
  };
})();
