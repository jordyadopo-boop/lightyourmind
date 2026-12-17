/* LY10 — matières procédurales (étape 4) : asphalte mouillable, pavés, béton, enduit, brique.
   Textures générées au démarrage (DataTexture RGBA : R,G = normale tangente, B = albédo ×0.5, A = rugosité),
   plaquées en coordonnées monde (axe dominant), injectées dans les matériaux existants par onBeforeCompile (chaînage).
   LY.gfx : bas = désactivé (aucun coût de texture), moyen = 512 px, haut = 1024 px, ultra = 2048 px. Palette chaude, aucun bleu.
   Façades : enduit taloché, crépi, brique, béton, pierre de taille (choix par teinte du mur), verre (atlas), métal laqué (pièces sombres). */
(function () {
  'use strict';
  const LY = window.LY = window.LY || {};
  const M = LY.Mat = { K: { value: 1 }, tex: {} };

  // ---------- bruit tuilable ----------
  function rng(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
  function hash(x, y, p, seed) { x = ((x % p) + p) % p; y = ((y % p) + p) % p; let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(u, v, p, seed) { // u,v en cellules, période p
    const x = Math.floor(u), y = Math.floor(v); let fx = u - x, fy = v - y; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = hash(x, y, p, seed), b = hash(x + 1, y, p, seed), c = hash(x, y + 1, p, seed), d = hash(x + 1, y + 1, p, seed);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(u, v, p, seed, oct) { let s = 0, a = 0.5, n = 0; for (let o = 0; o < oct; o++) { s += a * vnoise(u, v, p, seed + o * 17); n += a; u *= 2; v *= 2; p *= 2; a *= 0.5; } return s / n; }

  // construit une texture à partir de fonctions (x,y ∈ [0,1[) → {h, a, r}
  function build(S, fn, bump) {
    const H = new Float32Array(S * S), A = new Float32Array(S * S), R = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = fn(x / S, y / S); const i = y * S + x; H[i] = o.h; A[i] = o.a; R[i] = o.r; }
    const d = new Uint8Array(S * S * 4), k = bump * S / 256;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, xl = y * S + (x + S - 1) % S, xr = y * S + (x + 1) % S, yd = ((y + S - 1) % S) * S + x, yu = ((y + 1) % S) * S + x;
      const nx = (H[xl] - H[xr]) * k, ny = (H[yd] - H[yu]) * k, l = Math.sqrt(nx * nx + ny * ny + 1);
      d[i * 4] = 128 + 127 * nx / l; d[i * 4 + 1] = 128 + 127 * ny / l;
      d[i * 4 + 2] = Math.max(0, Math.min(255, A[i] * 128)); d[i * 4 + 3] = Math.max(0, Math.min(255, R[i] * 255));
    }
    const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }

  // ---------- les matières ----------
  const GEN = {
    asphalte(S) { // granulats, fissures, rapiéçages lisses (texture = 4 m)
      const r = rng(7), patches = [], cracks = [];
      for (let i = 0; i < 3; i++) patches.push([r(), r(), 0.1 + r() * 0.2, 0.08 + r() * 0.15]);
      for (let i = 0; i < 5; i++) { let x = r(), y = r(), a = r() * 6.28; const pts = []; for (let j = 0; j < 40; j++) { pts.push([x, y]); a += (r() - 0.5) * 0.9; x += Math.cos(a) * 0.006; y += Math.sin(a) * 0.006; } cracks.push(pts); }
      const crackD = new Float32Array(S * S).fill(1);
      for (const pts of cracks) for (const [cx, cy] of pts) { const px = Math.round(cx * S), py = Math.round(cy * S); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = ((py + dy + S) % S) * S + (px + dx + S) % S; crackD[i] = Math.min(crackD[i], (dx || dy) ? 0.55 : 0.1); } }
      return build(S, (x, y) => {
        const g = hash(Math.floor(x * S), Math.floor(y * S), S, 3), f = fbm(x * 8, y * 8, 8, 11, 4);
        let pa = 0; for (const p of patches) { const dx = Math.abs(((x - p[0] + 1.5) % 1) - 0.5), dy = Math.abs(((y - p[1] + 1.5) % 1) - 0.5); if (dx < p[2] * 0.5 && dy < p[3] * 0.5) pa = 1; }
        const cr = crackD[Math.floor(y * S) * S + Math.floor(x * S)];
        const spec = g > 0.93 ? 0.35 : g < 0.06 ? -0.25 : 0;
        return { h: (1 - pa) * (g * 0.5 + f * 0.6) + pa * 0.4 - (1 - cr) * 1.2, a: (0.82 + 0.3 * f + spec * (1 - pa)) * (pa ? 0.78 : 1) * (0.55 + 0.45 * cr), r: pa ? 0.62 : 0.86 - (1 - cr) * 0.4 };
      }, 2.2);
    },
    paves(S) { // pavés 8×8 par texture (2 m → 25 cm), joints sableux, bombés
      const n = 8;
      return build(S, (x, y) => {
        const row = Math.floor(y * n), off = (row % 2) * 0.5, u = x * n + off, cx = Math.floor(u), fx = u - cx, fy = y * n - row;
        const e = Math.min(fx, 1 - fx, fy, 1 - fy), j = hash(cx, row, n, 5), f = fbm(x * 16, y * 16, 16, 21, 3);
        const top = Math.min(1, e / 0.12); const bom = Math.sqrt(Math.max(0, top)) * (0.8 + 0.2 * j);
        const joint = e < 0.045;
        return { h: joint ? -0.2 + f * 0.1 : bom + f * 0.15, a: joint ? 0.62 + 0.2 * f : (0.78 + 0.38 * j) * (0.9 + 0.2 * f), r: joint ? 0.95 : 0.55 + 0.3 * f };
      }, 2.6);
    },
    beton(S) { // béton : pores, marques de banches (texture = 3 m)
      return build(S, (x, y) => {
        const f = fbm(x * 6, y * 6, 6, 31, 5), g = hash(Math.floor(x * S), Math.floor(y * S), S, 9);
        const pore = g > 0.975 ? -0.6 : 0, banche = Math.abs(((y * 3) % 1) - 0.5) > 0.495 ? -0.5 : 0;
        return { h: f * 0.7 + pore + banche, a: 0.85 + 0.25 * f + pore * 0.25 + banche * 0.15, r: 0.9 };
      }, 1.6);
    },
    enduit(S) { // enduit taloché : grain fin, coulures verticales (texture = 4 m)
      return build(S, (x, y) => {
        const f = fbm(x * 24, y * 24, 24, 41, 3), c = fbm(x * 10, y * 1.5, 10, 43, 3), big = fbm(x * 3, y * 3, 3, 47, 3);
        const st = fbm(x * 18, y * 0.8, 18, 49, 2);   // coulures sous appuis
        return { h: f * 0.8, a: 0.8 + 0.3 * big + 0.14 * f - 0.3 * Math.max(0, c - 0.5) * 2.5 - 0.12 * Math.max(0, st - 0.6) * 3, r: 0.94 };
      }, 1.4);
    },
    pierre(S) { // pierre de taille : 4 blocs × 6 assises (texture = 2.4 m), joints fins, taille au ciseau, blocs nuancés
      const nx = 4, ny = 6;
      return build(S, (x, y) => {
        const row = Math.floor(y * ny), off = (row % 2) * 0.5, u = x * nx + off, cx = Math.floor(u), fx = u - cx, fy = y * ny - row;
        const e = Math.min(Math.min(fx, 1 - fx) * 1.5, Math.min(fy, 1 - fy)), j = hash(cx, row, nx, 61), f = fbm(x * 28, y * 28, 28, 63, 3), w = fbm(x * 5, y * 5, 5, 67, 3);
        const joint = e < 0.035;
        return { h: joint ? -0.5 : Math.min(1, e / 0.08) * 0.35 + f * 0.35, a: joint ? 0.82 : (0.86 + 0.2 * j) * (0.92 + 0.14 * f) - 0.16 * Math.max(0, w - 0.55) * 3, r: joint ? 0.95 : 0.78 + 0.15 * f };
      }, 1.8);
    },
    crepi(S) { // crépi projeté : grain grossier et irrégulier (texture = 2 m), légères taches d'humidité
      return build(S, (x, y) => {
        const g = fbm(x * 64, y * 64, 64, 71, 2), c = fbm(x * 128, y * 128, 128, 73, 1), d = fbm(x * 3, y * 3, 3, 79, 3);
        const knob = Math.max(0, g - 0.5) * 2.2 + Math.max(0, c - 0.6) * 1.5;
        return { h: knob, a: 0.86 + 0.18 * knob - 0.22 * Math.max(0, d - 0.58) * 3, r: 0.97 };
      }, 3.2);
    },
    brique(S) { // appareil en panneresse : 6 briques × 18 rangs (texture = 1.5 m), joints de mortier clairs
      const nx = 6, ny = 18;
      return build(S, (x, y) => {
        const row = Math.floor(y * ny), off = (row % 2) * 0.5, u = x * nx + off, cx = Math.floor(u), fx = u - cx, fy = y * ny - row;
        const ex = Math.min(fx, 1 - fx) * 2.9, ey = Math.min(fy, 1 - fy), e = Math.min(ex, ey);
        const j = hash(cx, row, nx, 55), f = fbm(x * 20, y * 20, 20, 57, 3);
        const joint = e < 0.12;
        return { h: joint ? -0.4 : Math.min(1, e / 0.25) * 0.6 + f * 0.3, a: joint ? 1.2 + 0.1 * f : (0.72 + 0.4 * j) * (0.88 + 0.24 * f), r: joint ? 0.95 : 0.8 };
      }, 2.0);
    }
  };
  M.get = function (name) {
    const lod = LY.gfx && LY.gfx.lod != null ? LY.gfx.lod : 1, S = [128, 512, 1024, 2048][lod] || 512;
    return M.tex[name] || (M.tex[name] = GEN[name](S));
  };

  // ---------- injection shader ----------
  // mode 'sol' : horizontal sombre = asphalte, horizontal clair = pavés, vertical = béton
  // mode 'facade' : enduit ou brique (teinte rougeâtre), vitrages (texels non blancs de l'atlas) laissés lisses et plus brillants
  const SCALE = { asphalte: 4, paves: 1.3, beton: 3, enduit: 4, brique: 1.5, pierre: 2.4, crepi: 2 };
  const COMMON = `
    uniform float uMtK; varying vec3 vMtP; varying vec3 vMtN;
    vec3 mtNorm(vec4 s, vec3 N, vec3 T, vec3 B, float k) { return normalize(N + (T * (s.r * 2. - 1.) + B * (s.g * 2. - 1.)) * k * 1.4); }
    vec4 mtTri(sampler2D t, float sc, vec3 N, out vec3 T, out vec3 B) {
      vec3 a = abs(N);
      if (a.y > 0.7) { T = vec3(1., 0., 0.); B = vec3(0., 0., 1.); return texture2D(t, vMtP.xz / sc); }
      if (a.x > a.z) { T = vec3(0., 0., 1.); B = vec3(0., 1., 0.); return texture2D(t, vec2(vMtP.z, vMtP.y) / sc); }
      T = vec3(1., 0., 0.); B = vec3(0., 1., 0.); return texture2D(t, vMtP.xy / sc);
    }`;
  /* mode 'objet' (modèles GLB) : l'id de matière (attribut mtid) choisit bois (veinage), écorce (fissures), métal brossé
     (spéculaire teinté + reflet), verre (sombre, reflet de Fresnel du ciel chaud = couleur du brouillard). Bruit procédural, sans texture. */
  const OBJ_V = `attribute float mtid; varying float vMtId; varying vec3 vMtO; varying vec3 vMtWN;`;
  const OBJ_F = `uniform float uMtK; varying float vMtId; varying vec3 vMtO; varying vec3 vMtWN;
    float mtH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float mtN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(mtH(i), mtH(i + vec2(1., 0.)), f.x), mix(mtH(i + vec2(0., 1.)), mtH(i + vec2(1., 1.)), f.x), f.y); }
    vec3 mtSky(vec3 d) { vec3 hz = vec3(0.85, 0.55, 0.32);
      #ifdef USE_FOG
        hz = fogColor;
      #endif
      return mix(hz * 0.55, mix(hz, vec3(0.62, 0.42, 0.3), 0.35), smoothstep(-0.15, 0.6, d.y)); }`;
  function applyObjet(mat) {
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      sh.uniforms.uMtK = M.K;
      sh.vertexShader = OBJ_V + '\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMtId = mtid; vMtO = position; vMtWN = normal;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + OBJ_F + '\nfloat mtSp; float mtSh;\n')
        .replace('#include <color_fragment>', `#include <color_fragment>
          mtSp = 0.; mtSh = 0.;
          if (uMtK > 0.5 && vMtId < 0.97) {
            vec3 o = vMtO; vec3 an = abs(normalize(vMtWN));
            if (vMtId > 0.82) { // écorce : fissures verticales, plaques
              float a = atan(o.z, o.x) * 3.2 + mtN(o.xz * 9.) * 1.5;
              float fi = mtN(vec2(a * 2.2, o.y * 1.7 + mtN(vec2(a, o.y)) * 1.2));
              diffuseColor.rgb *= 0.55 + 0.75 * smoothstep(0.25, 0.65, fi) * (0.8 + 0.4 * mtN(o.xy * 23.));
            } else if (vMtId > 0.62) { // bois : veinage le long de la plus grande dimension
              vec2 q = an.y > 0.6 ? o.xz : (an.x > an.z ? o.zy : o.xy);
              float g = mtN(vec2(q.x * 2.5, q.y * 38. + mtN(q * 3.) * 4.)) * 0.7 + mtN(q * vec2(9., 90.)) * 0.3;
              diffuseColor.rgb *= 0.78 + 0.42 * g; mtSp = 0.12; mtSh = 18.;
            } else if (vMtId > 0.37) { // métal brossé, légère oxydation
              vec2 q = an.y > 0.6 ? o.xz : (an.x > an.z ? o.zy : o.xy);
              float b = mtN(vec2(q.x * 3., q.y * 45.)) * 0.45 + mtN(q * 5.) * 0.55; // fréquence basse : pas de scintillement
              diffuseColor.rgb *= 0.86 + 0.2 * b; mtSp = 0.45 + 0.12 * b; mtSh = 45.;
            } else if (vMtId > 0.18) { // verre
              diffuseColor.rgb = mix(diffuseColor.rgb * 0.5, vec3(0.2, 0.19, 0.18), 0.35); mtSp = 0.9; mtSh = 140.;
            } else { // laque de carrosserie : vernis brillant, reflet du ciel au Fresnel
              mtSp = 0.75; mtSh = 95.;
              float lu = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); // blanc/crème : albédo borné, sinon caisse délavée sans modelé
              diffuseColor.rgb *= mix(1., 0.58 / max(lu, 0.01), smoothstep(0.5, 0.9, lu));
            }
          }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (mtSp > 0.3) {
            vec3 vd = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, vd), 0., 1.), 3.);
            vec3 rw = inverseTransformDirection(reflect(-vd, normal), viewMatrix);
            float gl = step(0.85, mtSp), cc = step(0.7, mtSp) * (1. - gl);
            totalEmissiveRadiance += mtSky(rw) * mix(mix((0.05 + 0.3 * fr) * diffuseColor.rgb * 2.2, vec3(0.07 + 0.6 * fr) * (0.8 + 0.4 * smoothstep(-0.1, 0.35, rw.y)), gl), (vec3(0.16 + 0.6 * fr) + diffuseColor.rgb * 0.1) * mix(0.15, 1.35, smoothstep(-0.04, 0.08, rw.y)), cc); // ligne d'horizon nette dans le vernis
          }`)
        .replace('#include <lights_phong_fragment>', `#include <lights_phong_fragment>
          if (mtSp > 0.) { material.specularColor = mix(mix(vec3(0.9, 0.78, 0.62), diffuseColor.rgb * 1.6 + 0.08, step(0.3, mtSp) * (1. - step(0.85, mtSp))), vec3(0.95, 0.9, 0.84), step(0.7, mtSp) * (1. - step(0.85, mtSp))) * mtSp; material.specularShininess = mtSh; }`);
    };
    const pk = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
    mat.customProgramCacheKey = () => pk() + '|mtobjet';
    mat.needsUpdate = true;
    return mat;
  }
  M.apply = function (mat, mode) {
    if (!mat || mat.userData.mt) return mat; mat.userData.mt = mode;
    if (mode === 'objet') return applyObjet(mat);
    const prev = mat.onBeforeCompile, names = mode === 'facade' ? ['enduit', 'brique', 'beton', 'pierre', 'crepi'] : ['asphalte', 'paves', 'beton'];
    const tex = names.map(M.get);
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      sh.uniforms.uMtK = M.K; names.forEach((n, i) => { sh.uniforms['uMt' + i] = { value: tex[i] }; });
      sh.vertexShader = 'varying vec3 vMtP; varying vec3 vMtN;\n' + sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n { vec4 mp = vec4(transformed, 1.0); vec3 mn = objectNormal;\n #ifdef USE_INSTANCING\n mp = instanceMatrix * mp; mn = mat3(instanceMatrix) * mn;\n #endif\n vMtP = (modelMatrix * mp).xyz; vMtN = normalize(mat3(modelMatrix) * mn); }');
      let decl = COMMON + names.map((n, i) => `uniform sampler2D uMt${i};`).join('') + '\nvec4 mtS; vec3 mtT, mtB; float mtk, mtGl;\n';
      let pick;
      if (mode === 'facade') pick = `
        mtGl = 1.0;
        #ifdef USE_MAP
          mtGl = smoothstep(0.80, 0.95, min(texelColor.r, min(texelColor.g, texelColor.b)));
        #endif
        vec3 cc = vec3(1.0);
        #ifdef USE_COLOR
          cc = vColor;
        #endif
        bool brick = cc.r > cc.g * 1.42;
        vec3 fn = normalize(vMtN); bool wall = abs(fn.y) < 0.3, socle = wall && vMtP.y < 1.05 && vMtP.y > -0.5;   // soubassement en pierre au pied des murs
        float sat = max(cc.r, max(cc.g, cc.b)) - min(cc.r, min(cc.g, cc.b)), lu = dot(cc, vec3(0.3, 0.55, 0.15));
        bool grey = sat < 0.09, stone = grey && lu > 0.62, rough = !grey && !brick && fract(dot(cc, vec3(97.0, 31.0, 13.0))) > 0.5;   // 6 matières : enduit, crépi, brique, béton, pierre (+ verre)
        mtS = socle ? mtTri(uMt3, 1.6, fn, mtT, mtB) : brick ? mtTri(uMt1, ${SCALE.brique.toFixed(1)}, fn, mtT, mtB) : stone ? mtTri(uMt3, ${SCALE.pierre.toFixed(1)}, fn, mtT, mtB)
          : grey ? mtTri(uMt2, ${SCALE.beton.toFixed(1)}, fn, mtT, mtB) : rough ? mtTri(uMt4, ${SCALE.crepi.toFixed(1)}, fn, mtT, mtB) : mtTri(uMt0, ${SCALE.enduit.toFixed(1)}, fn, mtT, mtB);
        mtk = uMtK * mtGl * smoothstep(110.0, 35.0, length(cameraPosition - vMtP));
        diffuseColor.rgb *= mix(1.0, mtS.b * 2.0, mtk);
        if (wall && mtGl > 0.5) {
          float gr = 1.0 - 0.22 * smoothstep(2.4, 0.2, vMtP.y);                         // salissure qui remonte du trottoir
          float px = dot(vMtP.xz, vec2(-fn.z, fn.x));
          float strk = smoothstep(0.55, 0.9, fract(sin(floor(px * 1.6) * 91.7) * 4375.5)) * smoothstep(0.0, 6.0, mod(vMtP.y, 3.2) * 2.0) * 0.12;  // traînées verticales sous les appuis
          diffuseColor.rgb *= mix(1.0, gr * (1.0 - strk), uMtK);
          if (socle) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.37, 0.32) * (mtS.b * 2.0), 0.75 * uMtK);
        }`;
      else pick = `
        vec3 cc = vec3(0.5);
        #ifdef USE_COLOR
          cc = vColor;
        #endif
        float lum = dot(cc, vec3(0.3, 0.55, 0.15)); vec3 nn = normalize(vMtN); mtGl = 1.0;
        if (abs(nn.y) > 0.7) { if (lum < 0.22 || lum > 0.68) mtS = mtTri(uMt0, ${SCALE.asphalte.toFixed(1)}, nn, mtT, mtB); else mtS = mtTri(uMt1, ${SCALE.paves.toFixed(1)}, nn, mtT, mtB); }
        else if (lum < 0.24) mtS = vec4(0.5, 0.5, 0.5, 0.0);   // ferronnerie, descentes, menuiseries sombres : métal/peinture laquée, lisse et brillant
        else mtS = mtTri(uMt2, ${SCALE.beton.toFixed(1)}, nn, mtT, mtB);
        bool green = cc.g > cc.b * 1.6 && cc.g >= cc.r * 0.9;   // feuillages de repli : pas de matière minérale
        mtk = green ? 0.0 : uMtK * smoothstep(120.0, 30.0, length(cameraPosition - vMtP));
        diffuseColor.rgb *= mix(1.0, mtS.b * 2.0, mtk);`;
      sh.fragmentShader = decl + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + pick)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if (mtk > 0.001) { vec3 nw = mtNorm(mtS, normalize(vMtN), mtT, mtB, mtk); normal = normalize(mat3(viewMatrix) * nw); }`)
        .replace('#include <specularmap_fragment>', `#include <specularmap_fragment>
          specularStrength *= mix(1.0, mix(2.2, 0.25, mtS.a), mtk) * mix(2.5, 1.0, mtGl);`);
    };
    const pk = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
    mat.customProgramCacheKey = () => pk() + '|mt' + mode;
    mat.needsUpdate = true;
    return mat;
  };
  // LY.gfx : bas coupe la matière (uniforme), sans recompiler
  function sync() { M.K.value = LY.gfx && LY.gfx.lod === 0 ? 0 : 1; }
  if (LY.gfx && LY.gfx.onChange) LY.gfx.onChange(sync);
  sync();
})();
