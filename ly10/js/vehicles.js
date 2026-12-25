/* LY10 — véhicules : modèles générés en code + physique arcade.
 * Un seul modèle pour tout ce qui roule ou vole : `mode` vaut 'ground' (roues, adhérence)
 * ou 'air' (sustentation, couloirs aériens). Les véhicules terrestres ont `flight: null` ;
 * une voiture volante (étape 7, LY10 étape 9) n'aura qu'à fournir une fiche `flight`,
 * ses roues se replient (fold) et ses tuyères (m.thrusters) servent de réacteurs.
 * Entrée commune : { throttle -1..1, steer -1..1 (droite +), hand, boost, lift -1..1 }. */
(function () {
  'use strict';
  const LY = window.LY;
  const V3 = THREE.Vector3;
  const GRAV = 22, STEP = 0.36, SUB = 1 / 120;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  // Fiches. Vitesses en m/s (×3,6 = km/h).
  LY.VEHICLES = {
    citadine: {
      name: 'Citadine Lumo', kind: 'car', color: 0xc07a48, len: 3.9, wid: 1.76, hgt: 1.5,
      wheelbase: 2.45, track: 1.52, wheelR: 0.31, accel: 11, maxSpeed: 34, reverse: 8, brake: 26,
      grip: 9, drift: 2.4, steer: 2.2, boost: 1.35, camDist: 6.4, camH: 1.55, flight: null
    },
    sportive: {
      name: 'Ardente GT', kind: 'car', color: 0xb8301e, len: 4.5, wid: 1.96, hgt: 1.24,
      wheelbase: 2.75, track: 1.68, wheelR: 0.34, accel: 17, maxSpeed: 56, reverse: 9, brake: 32,
      grip: 11, drift: 2.0, steer: 2.4, boost: 1.4, camDist: 6.9, camH: 1.35, flight: null
    },
    moto: {
      name: 'Faucon 650', kind: 'bike', color: 0x2a201c, accent: 0xffb347, len: 2.1, wid: 0.72, hgt: 1.3,
      wheelbase: 1.44, track: 0, wheelR: 0.33, accel: 15, maxSpeed: 48, reverse: 3, brake: 30,
      grip: 10, drift: 3.0, steer: 2.8, boost: 1.35, camDist: 4.9, camH: 1.5, flight: null
    },
    // Motos de l'étape 12 decies (concession Moto Solène, moto à coussin d'air sur LY10)
    m_roadster: { bike: 'roadster', name: 'Ocre 900 · roadster', kind: 'bike', color: 0xc8462a, accent: 0xf2c48a, len: 2.1, wid: 0.78, hgt: 1.25,
      wheelbase: 1.46, track: 0, wheelR: 0.33, accel: 15, maxSpeed: 46, reverse: 3, brake: 30, grip: 10, drift: 3.0, steer: 2.8, boost: 1.35, camDist: 4.9, camH: 1.5, price: 900, stars: 1, flight: null },
    m_sport: { bike: 'sport', name: 'Braise RR · sportive', kind: 'bike', color: 0xd23a1e, accent: 0xf4e2c8, len: 2.1, wid: 0.72, hgt: 1.15,
      wheelbase: 1.4, track: 0, wheelR: 0.32, accel: 19, maxSpeed: 62, reverse: 3, brake: 34, grip: 11, drift: 2.8, steer: 2.6, boost: 1.4, camDist: 4.8, camH: 1.4, price: 1600, stars: 2, flight: null },
    m_trail: { bike: 'trail', name: 'Dune 800 · trail', kind: 'bike', color: 0xd8a24a, accent: 0x5a3a2a, len: 2.25, wid: 0.9, hgt: 1.45,
      wheelbase: 1.52, track: 0, wheelR: 0.37, accel: 13, maxSpeed: 42, reverse: 3, brake: 28, grip: 11, drift: 3.2, steer: 2.7, boost: 1.3, camDist: 5.1, camH: 1.7, price: 1100, stars: 1, flight: null },
    m_scooter: { bike: 'scooter', name: 'Pétale 125 · scooter', kind: 'bike', color: 0xf2b880, accent: 0xf4e2c8, len: 1.8, wid: 0.7, hgt: 1.2,
      wheelbase: 1.3, track: 0, wheelR: 0.24, accel: 10, maxSpeed: 26, reverse: 2, brake: 24, grip: 10, drift: 3.0, steer: 3.2, boost: 1.25, camDist: 4.4, camH: 1.4, price: 400, stars: 1, flight: null },
    m_cross: { bike: 'cross', name: 'Gecko 450 · cross', kind: 'bike', color: 0xe8742a, accent: 0xf4e2c8, len: 2.15, wid: 0.8, hgt: 1.4,
      wheelbase: 1.48, track: 0, wheelR: 0.38, accel: 17, maxSpeed: 40, reverse: 3, brake: 30, grip: 12, drift: 3.6, steer: 3.0, boost: 1.35, camDist: 4.9, camH: 1.7, price: 1200, stars: 1, flight: null },
    m_hover: { bike: 'hover', hover: 0.55, name: 'Sirocco · moto à coussin d\'air', kind: 'bike', color: 0xe86a2a, accent: 0xffd27a, len: 2.3, wid: 0.8, hgt: 1.2,
      wheelbase: 1.4, track: 0, wheelR: 0.3, accel: 18, maxSpeed: 58, reverse: 3, brake: 30, grip: 9, drift: 2.6, steer: 2.7, boost: 1.4, camDist: 5.2, camH: 1.6, price: 2200, stars: 2, gear: [], flight: null },
    // Prototype d'Exode : roule comme une citadine, décolle avec Espace (étape 7)
    volante: {
      name: 'Zéphyr · Exode', kind: 'car', color: 0xf4e2c8, accent: 0xc8782a, len: 4.5, wid: 1.98, hgt: 1.3,
      wheelbase: 2.7, track: 1.62, wheelR: 0.32, accel: 13, maxSpeed: 38, reverse: 7, brake: 28,
      grip: 9, drift: 2.2, steer: 2.3, boost: 1.4, camDist: 8.2, camH: 1.5,
      flight: { hover: 1.7, climb: 12, accel: 17, maxSpeed: 62, grip: 2.4, turn: 1.55, maxAlt: 150, lanes: [24, 48, 72] }
    },
    // Voitures volantes de LY10 (étape 9) : même châssis que le Zéphyr, trois caractères
    aiguille: { // rapide, étroite, vive
      model: 'volante', name: 'Aiguille · Néo-Ardent', kind: 'car', color: 0x8a2a1a, accent: 0xffd27a, len: 4.9, wid: 1.76, hgt: 1.15,
      wheelbase: 2.9, track: 1.45, wheelR: 0.3, accel: 15, maxSpeed: 42, reverse: 7, brake: 30,
      grip: 8, drift: 2.4, steer: 2.5, boost: 1.55, camDist: 8.2, camH: 1.5,
      flight: { hover: 1.6, climb: 14, accel: 24, maxSpeed: 84, grip: 2.0, turn: 1.7, maxAlt: 170, lanes: [24, 48, 72] }
    },
    bastion: { // large, lourde, stable
      model: 'volante', name: 'Bastion · Néo-Ardent', kind: 'car', color: 0x3a2a24, accent: 0xff9a3c, len: 5.2, wid: 2.3, hgt: 1.5,
      wheelbase: 3.1, track: 1.9, wheelR: 0.36, accel: 11, maxSpeed: 34, reverse: 6, brake: 26,
      grip: 11, drift: 1.8, steer: 2.0, boost: 1.3, camDist: 9, camH: 1.7,
      flight: { hover: 1.9, climb: 9, accel: 13, maxSpeed: 52, grip: 3.2, turn: 1.3, maxAlt: 150, lanes: [24, 48, 72] }
    },
    libellule: { // légère, agile
      model: 'volante', name: 'Libellule · Néo-Ardent', kind: 'car', color: 0xe8a25a, accent: 0xff4fd8, len: 4.1, wid: 1.85, hgt: 1.2,
      wheelbase: 2.5, track: 1.5, wheelR: 0.3, accel: 14, maxSpeed: 36, reverse: 7, brake: 28,
      grip: 8, drift: 2.6, steer: 2.7, boost: 1.4, camDist: 7.6, camH: 1.4,
      flight: { hover: 1.5, climb: 16, accel: 19, maxSpeed: 66, grip: 1.6, turn: 2.0, maxAlt: 160, lanes: [24, 48, 72] }
    },
    // Aviation (12 octies) : avion de tourisme (décolle en piste) et hélicoptère (vol stationnaire)
    avion: {
      model: 'avion', name: 'Alouette · avion de tourisme', kind: 'plane', air: true, color: 0xf4e2c8, accent: 0xc8462a, len: 7.6, wid: 2.2, hgt: 2.6,
      wheelbase: 2.3, track: 2.2, wheelR: 0.3, accel: 9, maxSpeed: 40, reverse: 3, brake: 14,
      grip: 8, drift: 3, steer: 1.4, boost: 1.3, camDist: 14, camH: 3.4, price: 2400, stars: 2,
      gear: [[0, 2.15, true], [-1.1, -0.15, false], [1.1, -0.15, false]],
      flight: { plane: true, vr: 22, vmin: 20, hover: 0, climb: 13, accel: 9, maxSpeed: 70, grip: 3, turn: 0.9, maxAlt: 260, lanes: [] }
    },
    helico: {
      model: 'helico', name: 'Colibri · hélicoptère', kind: 'heli', air: true, color: 0xd8642a, accent: 0xf4e2c8, len: 6.8, wid: 1.9, hgt: 2.6,
      wheelbase: 2.4, track: 1.7, wheelR: 0.3, accel: 3, maxSpeed: 4, reverse: 2, brake: 10,
      grip: 9, drift: 3, steer: 1.6, boost: 1.25, camDist: 12, camH: 3, price: 3200, stars: 3, gear: [],
      flight: { hover: 0.05, climb: 9, accel: 12, maxSpeed: 46, grip: 2.2, turn: 1.4, maxAlt: 200, lanes: [] }
    },
    // Ciel (16 quater ter) : hydravion (flotteurs, amerrit), ULM, autogire, montgolfière
    hydravion: {
      model: 'hydravion', name: 'Marée · hydravion', kind: 'plane', air: true, color: 0xf4e2c8, accent: 0xe08a2e, len: 7.6, wid: 2.4, hgt: 3,
      wheelbase: 2.3, track: 2.3, wheelR: 0.3, accel: 8, maxSpeed: 36, reverse: 3, brake: 6,
      grip: 2.2, drift: 3, steer: 1.2, boost: 1.3, camDist: 14, camH: 3.6, price: 3600, stars: 2, gear: [],
      flight: { plane: true, float: true, vr: 20, vmin: 18, hover: 0, climb: 12, accel: 8, maxSpeed: 64, grip: 3, turn: 0.9, maxAlt: 260, lanes: [] }
    },
    ulm: {
      model: 'ulm', name: 'Cigale · ULM', kind: 'plane', air: true, color: 0xe8a25a, accent: 0xc8462a, len: 3.6, wid: 2.2, hgt: 2.4,
      wheelbase: 1.6, track: 1.5, wheelR: 0.26, accel: 6, maxSpeed: 26, reverse: 2, brake: 10,
      grip: 8, drift: 3, steer: 1.5, boost: 1.2, camDist: 11, camH: 3, price: 1500, stars: 1,
      gear: [[0, 1.3, true], [-0.8, -0.4, false], [0.8, -0.4, false]],
      flight: { plane: true, vr: 12, vmin: 10, hover: 0, climb: 8, accel: 6, maxSpeed: 34, grip: 3, turn: 1.1, maxAlt: 180, lanes: [] }
    },
    autogire: {
      model: 'autogire', name: 'Samare · autogire', kind: 'heli', air: true, color: 0xd8642a, accent: 0xf4e2c8, len: 4.2, wid: 1.7, hgt: 2.6,
      wheelbase: 1.8, track: 1.6, wheelR: 0.26, accel: 3, maxSpeed: 4, reverse: 2, brake: 10,
      grip: 9, drift: 3, steer: 1.6, boost: 1.2, camDist: 10, camH: 2.8, price: 2000, stars: 2, gear: [],
      flight: { hover: 0.05, climb: 7, accel: 8, maxSpeed: 30, grip: 2.2, turn: 1.3, maxAlt: 160, lanes: [] }
    },
    montgolfiere: {
      model: 'montgolfiere', name: 'Lanterne · montgolfière', kind: 'heli', air: true, color: 0xe8a25a, accent: 0xc8462a, len: 2.6, wid: 2.4, hgt: 15,
      wheelbase: 1.4, track: 1.4, wheelR: 0.3, accel: 2, maxSpeed: 3, reverse: 1, brake: 8,
      grip: 4, drift: 3, steer: 1, boost: 1, camDist: 24, camH: 9, price: 900, stars: 0, gear: [],
      flight: { hover: 0.05, climb: 3.2, accel: 1.6, maxSpeed: 8, grip: 0.7, turn: 0.5, maxAlt: 220, lanes: [] }
    }
  };
  /* Exemple de fiche de vol (prévue pour la voiture volante) :
     flight: { hover: 1.4, climb: 9, accel: 14, maxSpeed: 60, grip: 1.6, turn: 1.6, maxAlt: 160,
               lanes: [24, 48, 72] }  // altitudes des couloirs aériens */

  /* ---------- Modèles (étape 12 septies bis : carrosseries sculptées) ----------
   * Profils latéraux extrudés puis sculptés (épaules arrondies, taille de guêpe, ailes galbées sur
   * les roues), normales lissées, sphères/tores/cônes pour les détails. Tout est fusionné en deux
   * maillages par véhicule (carrosserie + feux). Le niveau de détail suit LY.gfx.lod ; la géométrie
   * est mise en cache par modèle et par niveau, seule la couleur de peinture est propre à chaque instance. */
  const PAINT = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x4a3426 });
  const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
  // peinture : brillante avec reflets d'environnement quand la carte PMREM existe (Moyen et plus)
  const PAINT_ENV = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.32, envMapIntensity: 1.1 });
  const usedPaint = [], usedGlass = [];
  // vitres teintées ambre, translucides (habitacle visible) ; reflets d'environnement quand la carte existe
  const GLASS_P = new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.52, shininess: 140, specular: 0xfff0d8, depthWrite: false });
  const GLASS_E = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.46, metalness: 0.3, roughness: 0.04, envMapIntensity: 1.5, depthWrite: false });
  LY.setCarEnv = function (tex) {
    PAINT_ENV.envMap = tex; PAINT_ENV.needsUpdate = true; GLASS_E.envMap = tex; GLASS_E.needsUpdate = true;
    for (const m of usedPaint) m.material = tex ? PAINT_ENV : PAINT;
    for (const m of usedGlass) m.material = tex ? GLASS_E : GLASS_P;
  };
  // plaques d'immatriculation : fond crème, bandeau ambre, caractères brun foncé (texture partagée)
  const PLATE_M = new THREE.MeshPhongMaterial({ shininess: 50, specular: 0x5a4030, map: (function () {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#3a2418'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#f2e2c0'; g.fillRect(4, 4, 248, 56);
    g.fillStyle = '#c8782a'; g.fillRect(4, 4, 30, 56); g.fillStyle = '#fff1d6'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText('LY', 19, 40);
    g.fillStyle = '#2a1a12'; g.font = 'bold 40px monospace'; g.fillText('SL-010-NE', 146, 47);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  })() });
  const plateG = new THREE.PlaneGeometry(0.4, 0.09);
  // halos de phares au sol (cône avant) et lueur des feux arrière : additifs, visibles la nuit
  function poolTex(cone) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
    const img = g.createImageData(64, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) {
      const v = y / 127, u = (x - 31.5) / 31.5; let a;
      if (cone) { const wdt = 0.25 + 0.75 * v; a = Math.max(0, 1 - Math.abs(u) / wdt) * Math.pow(1 - v, 1.3) * Math.min(1, v * 8); }
      else a = Math.max(0, 1 - Math.hypot(u, (v - 0.5) * 2));
      const i = (y * 64 + x) * 4; img.data[i] = 255; img.data[i + 1] = 255; img.data[i + 2] = 255; img.data[i + 3] = 255 * Math.min(1, a * a * 1.4);
    }
    g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); return t;
  }
  const HEAD_POOL = new THREE.MeshBasicMaterial({ map: poolTex(true), color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  const TAIL_POOL = new THREE.MeshBasicMaterial({ map: poolTex(false), color: 0x5e1509, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  const TAIL_GLOW = new THREE.MeshBasicMaterial({ map: TAIL_POOL.map, color: 0xff3018, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  // traînées lumineuses des feux à haute vitesse (Haut/Ultra)
  const TRAIL = new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  LY.carPools = { head: HEAD_POOL, tail: TAIL_POOL };   // flaques de phares / feux au sol, partagées avec le trafic GLB (rue_dense)
  LY.carNight = function (n) { HEAD_POOL.opacity = 0.55 * n; TAIL_POOL.opacity = 0.5 * n; TAIL_GLOW.opacity = 0.3 + 1.0 * n; TRAIL.opacity = 0.25 + 0.45 * n; };
  const FLAME_O = new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const FLAME_I = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const BLOB = new THREE.MeshBasicMaterial({ color: 0x1a0f0a, transparent: true, opacity: 0.4, depthWrite: false });
  const BLUR = new THREE.MeshBasicMaterial({ color: 0xe8d8c0, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const REFL = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false });  // test de profondeur : le reflet reste caché derrière les murs (l'eau n'écrit pas la profondeur)
  const MARKS = {}; // immatriculations : une texture par (texte, couleur)
  function markMat(t, c) {
    const k = t + '|' + c; if (MARKS[k]) return MARKS[k];
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d');
    x.font = 'bold 46px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#' + (c == null ? 0x2a1a12 : c).toString(16).padStart(6, '0'); x.fillText(t, 128, 34);
    const tx = new THREE.CanvasTexture(cv); tx.anisotropy = 4;
    return (MARKS[k] = new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }));
  }
  const flameG = new THREE.ConeGeometry(0.13, 1, 8).translate(0, 0.5, 0).rotateX(-Math.PI / 2);
  const trailG = new THREE.PlaneGeometry(0.07, 1).rotateX(Math.PI / 2).translate(0, 0, -0.5);

  const lodN = () => clamp((LY.gfx && LY.gfx.lod) | 0, 0, 3);
  const SENT = new THREE.Color(0x010203); // couleur témoin = peinture de l'instance
  function M(x, y, z, rx, ry, rz, sx, sy, sz) {
    const s = sx == null ? 1 : sx;
    return new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)),
      new V3(s, sy == null ? s : sy, sz == null ? s : sz));
  }
  // ajoute une géométrie en gardant ses normales (lissées) ; pas d'échelle négative
  function put(B, g, col, m) {
    const ng = g.index ? g.toNonIndexed() : g.clone();
    if (m) ng.applyMatrix4(m);
    if (!ng.attributes.normal) ng.computeVertexNormals();
    const c = col instanceof THREE.Color ? col : new THREE.Color(col);
    const P = ng.attributes.position.array, N = ng.attributes.normal.array;
    for (let i = 0; i < P.length; i += 3) {
      B.p.push(P[i], P[i + 1], P[i + 2]); B.n.push(N[i], N[i + 1], N[i + 2]);
      B.c.push(c.r, c.g, c.b); B.uv.push(0.01, 0.01);
    }
  }
  function rod(B, a, b, r, col, seg) {
    const A = new V3(...a), D = new V3(...b).sub(A), h = D.length();
    const g = new THREE.CylinderGeometry(r, r, h, seg || 6, 1);
    const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize());
    put(B, g, col, new THREE.Matrix4().compose(A.add(D.multiplyScalar(0.5)), q, new V3(1, 1, 1)));
  }
  function ell(B, x, y, z, sx, sy, sz, col, lod, ry) {
    const n = [6, 8, 12, 14][lod];
    put(B, new THREE.SphereGeometry(1, n + 2, n), col, M(x, y, z, 0, ry || 0, 0, sx, sy, sz));
  }
  function tube(B, x, y, z, r0, r1, len, col, lod, rx, ry) { // cylindre couché le long de z
    const g = new THREE.CylinderGeometry(r1, r0, len, [6, 8, 12, 14][lod], 1).rotateX(Math.PI / 2);
    put(B, g, col, M(x, y, z, rx || 0, ry || 0, 0));
  }
  // profil latéral (plan z,y) : dessus en spline, bas plat découpé par les passages de roues
  function profile(top, yb, arches) {
    const sh = new THREE.Shape();
    sh.moveTo(top[0][0], yb); sh.lineTo(top[0][0], top[0][1]);
    sh.splineThru(top.slice(1).map(([z, y]) => new THREE.Vector2(z, y)));
    sh.lineTo(top[top.length - 1][0], yb);
    for (const [zc, yc, r] of (arches || []).slice().sort((a, b) => b[0] - a[0])) {
      const a0 = Math.asin(clamp((yb - yc) / r, -1, 1));
      sh.absarc(zc, yc, r, a0, Math.PI - a0, false);
    }
    return sh;
  }
  const SEG = [{ st: 2, cu: 5, bs: 1 }, { st: 4, cu: 8, bs: 2 }, { st: 7, cu: 11, bs: 3 }, { st: 9, cu: 14, bs: 4 }];
  // extrusion en largeur + sculpture ; o = { y0, h, zm, zh, wz:[...], k, tuck }
  function side(sh, width, bev, lod, o) {
    const q = SEG[lod];
    const g = new THREE.ExtrudeGeometry(sh, { depth: width, steps: q.st, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: q.bs, curveSegments: q.cu });
    g.translate(0, 0, -width / 2); g.rotateY(-Math.PI / 2);
    const p = g.attributes.position, hw = width / 2 + bev;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i); const z = p.getZ(i);
      const t = clamp((y - o.y0) / o.h, 0, 1), ax = Math.min(1, Math.abs(x) / hw), u = Math.min(1.05, Math.abs(z - o.zm) / o.zh);
      y -= (o.k == null ? 1 : o.k) * 0.16 * ax * ax * ax * (0.3 + t) * (o.h / 1.15);
      let f = 1 - (o.tuck == null ? 0.2 : o.tuck) * t * t;
      const e = Math.max(0, u - 0.62) / 0.38; f *= 1 - 0.22 * e * e;
      if (o.wz) for (const wz of o.wz) f *= 1 + 0.07 * Math.exp(-(((z - wz) / 0.7) ** 2)) * (1 - t);
      p.setXYZ(i, x * f, y, z);
    }
    g.computeVertexNormals();
    smoothN(g);
    return g;
  }
  function smoothN(g) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, map = new Map(), out = new Float32Array(n.length);
    for (let i = 0; i < p.length; i += 3) {
      const k = Math.round(p[i] * 200) + ',' + Math.round(p[i + 1] * 200) + ',' + Math.round(p[i + 2] * 200);
      let l = map.get(k); if (!l) map.set(k, (l = [])); l.push(i);
    }
    for (const l of map.values()) for (const i of l) {
      let x = 0, y = 0, z = 0;
      for (const j of l) if (n[i] * n[j] + n[i + 1] * n[j + 1] + n[i + 2] * n[j + 2] > 0.64) { x += n[j]; y += n[j + 1]; z += n[j + 2]; }
      const d = Math.hypot(x, y, z) || 1; out[i] = x / d; out[i + 1] = y / d; out[i + 2] = z / d;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  }
  // petite pièce plate extrudée (aileron, dérive…) dans le plan z,y, épaisseur th centrée en x
  function fin(B, pts, x, th, col, lod) {
    const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: lod > 0, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 4 });
    g.translate(0, 0, -th / 2); g.rotateY(-Math.PI / 2); g.translate(x, 0, 0);
    put(B, g, col, null);
  }

  /* --- roues : pneu torique, jante chaude, moyeu, rayons, disque (Haut+) --- */
  const WCACHE = {};
  function wheelGeom(R, w, lod) {
    const key = R + ':' + w + ':' + lod; if (WCACHE[key]) return WCACHE[key];
    const B = new LY.Builder(), seg = [10, 14, 18, 22][lod], tb = w * 0.5, ox = w * 0.43; // ox : face extérieure (+x local)
    put(B, new THREE.TorusGeometry(R - tb, tb, lod ? 8 : 5, seg), 0x161110, M(0, 0, 0, 0, Math.PI / 2, 0, 1, 1, 1));
    put(B, new THREE.CylinderGeometry(R - tb * 0.9, R - tb * 0.9, w * 0.8, seg, 1).rotateZ(Math.PI / 2), 0x1e1715, null);
    put(B, new THREE.CylinderGeometry(R * 0.62, R * 0.62, w * 0.86, seg, 1).rotateZ(Math.PI / 2), 0xd8b48a, null); // jante
    put(B, new THREE.CylinderGeometry(R * 0.5, R * 0.5, w * 0.9, seg, 1).rotateZ(Math.PI / 2), 0x3a2a22, null);   // creux de jante
    put(B, new THREE.SphereGeometry(R * 0.13, 8, 6), 0x6a5040, M(0, 0, 0, 0, 0, 0, w * 3.8, 1, 1));            // moyeu
    if (lod >= 1) put(B, new THREE.TorusGeometry(R * 0.58, R * 0.035, 4, seg), 0xf0d4a8, M(ox, 0, 0, 0, Math.PI / 2, 0)); // lèvre polie
    const ns = lod ? 5 : 3, split = lod >= 2;
    for (let i = 0; i < ns; i++) { // rayons (doubles en Haut+, façon jante alliage) : rendent la rotation visible
      const a = (i / ns) * Math.PI * 2;
      for (const d of split ? [-0.11, 0.11] : [0]) {
        const b = a + d;
        put(B, new THREE.BoxGeometry(w * 0.92, R * 0.42, R * (split ? 0.06 : 0.1)), 0xe0c090, M(0, Math.cos(b) * R * 0.3, Math.sin(b) * R * 0.3, b, 0, 0));
      }
    }
    if (lod >= 2) {
      put(B, new THREE.CylinderGeometry(R * 0.44, R * 0.44, 0.02, seg, 1).rotateZ(Math.PI / 2), 0x5a4a40, M(-w * 0.47, 0, 0)); // disque
      for (let i = 0; i < 5; i++) { // écrous de roue
        const a = (i / 5 + 0.1) * Math.PI * 2;
        put(B, new THREE.CylinderGeometry(R * 0.022, R * 0.022, w * 0.12, 6, 1).rotateZ(Math.PI / 2), 0x8a6a50, M(w * 0.47, Math.cos(a) * R * 0.085, Math.sin(a) * R * 0.085));
      }
    }
    return (WCACHE[key] = B.mesh(PAINT).geometry);
  }

  /* --- détails rapportés (étape 16) : vitres, poignées, rétroviseurs, plaques posés sur la caisse réelle --- */
  let XG = null, XA = null; // vitrage et accessoires du modèle en cours de construction
  const GTINT = 0x6a4630, MIRR = 0x9a8270;
  const RC = new THREE.Raycaster();
  function hitAt(shell, o, d) { RC.set(new V3(...o), new V3(...d)); RC.far = 20; const h = RC.intersectObject(shell)[0]; return h ? h.point : null; }
  function addAtt(B, shell, a, lod, out) {
    for (const sx of [-1, 1]) {
      const h = hitAt(shell, [sx * 5, a.y, a.z], [-sx, 0, 0]); if (!h) continue;
      const x = h.x;
      if (a.k === 'handle') { // poignée affleurante : lame chromée sur un creux sombre
        const t = (u) => x + sx * u;
        B.box(Math.min(t(-0.01), t(0.004)), a.y - 0.022, a.z - 0.085, Math.max(t(-0.01), t(0.004)), a.y + 0.022, a.z + 0.085, DARK);
        B.box(Math.min(t(0.004), t(0.026)), a.y - 0.014, a.z - 0.075, Math.max(t(0.004), t(0.026)), a.y + 0.014, a.z + 0.075, CHROME);
        out.push({ k: 'handle', p: [t(0.004), a.y, a.z], d: [-sx, 0, 0] });
      } else { // rétroviseur : bras, coque peinte, glace réfléchissante
        rod(B, [x - sx * 0.02, a.y, a.z], [x + sx * 0.09, a.y + 0.03, a.z - 0.02], 0.016, DARK, 5);
        ell(B, x + sx * 0.15, a.y + 0.04, a.z - 0.02, 0.1, 0.065, 0.06, SENT, lod);
        if (lod >= 2) ell(B, x + sx * 0.15, a.y + 0.04, a.z - 0.072, 0.085, 0.052, 0.012, MIRR, lod);
        out.push({ k: 'mirror', p: [x + sx * 0.002, a.y, a.z], d: [-sx, 0, 0] });
      }
    }
  }
  function placePlate(shell, q) { // posée au point le plus saillant du bouclier, à 4 mm : ni enfoncée, ni flottante
    let zs = -Infinity, zc = null;
    for (const [dx, dy] of [[0, 0], [-0.19, -0.04], [0.19, -0.04], [-0.19, 0.04], [0.19, 0.04]]) {
      const h = hitAt(shell, [dx, q.y + dy, q.d * 10], [0, 0, -q.d]); if (!h) return null;
      const z = h.z * q.d; if (z > zs) zs = z; if (!dx) zc = z;
    }
    return { p: [0, q.y, q.d * (zs + 0.004)], d: q.d, gap: zs + 0.004 - zc };
  }

  /* --- carrosseries --- */
  const DARK = 0x1a1310, GLASS = 0x261a15, TRIM = 0x3a2c24, CHROME = 0xd8b48a;
  const HEAD = 0xfff0c8, TAILC = 0xff3a1e, AMBER = 0xffb347, DRL = 0xffd08a;

  function carCitadine(s, B, Gl, lod) {
    const L = s.len / 2, w = s.wid / 2, hb = s.wheelbase / 2, R = s.wheelR, ar = [[hb, R, R + 0.07], [-hb, R, R + 0.07]];
    const bev = 0.06, sc = { y0: 0.32, h: 1.15, zm: 0, zh: L, wz: [hb, -hb] };
    put(B, side(profile([[-1.97, 0.62], [-1.93, 0.9], [-1.8, 0.98], [-1.0, 1.0], [0.4, 0.98], [1.2, 0.88], [1.75, 0.74], [1.95, 0.55]], 0.26, ar), s.wid - 2 * bev, bev, lod, sc), SENT);
    put(XG, side(profile([[-1.82, 0.9], [-1.78, 1.38], [-1.2, 1.47], [0, 1.47], [0.45, 1.38], [1.05, 0.92]], 0.88), s.wid - 0.36, 0.03, lod,
      { y0: 0.9, h: 0.6, zm: -0.4, zh: 1.5, k: 0.5, tuck: 0.16 }), GTINT);
    put(B, side(profile([[-1.74, 1.42], [-1.6, 1.5], [-1.0, 1.53], [0, 1.52], [0.36, 1.44]], 1.4), s.wid - 0.5, 0.03, lod,
      { y0: 1.38, h: 0.2, zm: -0.6, zh: 1.2, k: 0.5, tuck: 0.05 }), SENT);
    B.box(-w + 0.03, 0.24, L - 0.14, w - 0.03, 0.44, L + 0.05, TRIM);   // pare-chocs
    B.box(-w + 0.03, 0.24, -L - 0.07, w - 0.03, 0.44, -L + 0.14, TRIM);
    B.box(-0.42, 0.46, L - 0.04, 0.42, 0.58, L + 0.02, DARK);            // calandre
    B.box(-w - 0.01, 0.26, -1.0, w + 0.01, 0.34, 1.0, DARK);             // bas de caisse
    // habitacle vu à travers les vitres : plancher sombre, planche de bord, banquette arrière et appuie-tête
    B.box(-w + 0.3, 0.9, -1.6, w - 0.3, 1.03, 0.5, DARK);
    B.box(-w + 0.28, 0.9, 0.5, w - 0.28, 1.04, 0.84, TRIM);
    if (lod >= 1) {
      B.box(-w + 0.3, 1.03, -1.2, w - 0.3, 1.22, -1.06, TRIM);
      for (const sx of [-1, 1]) B.box(sx * 0.4 - 0.11, 1.24, -1.18, sx * 0.4 + 0.11, 1.34, -1.1, TRIM);
      B.box(-w + 0.3, 1.03, -1.06, w - 0.3, 1.06, -0.82, TRIM);
    }
    XA.plates.push({ y: 0.34, d: 1 }, { y: 0.34, d: -1 });
    if (lod >= 1) XA.att.push({ k: 'handle', y: 0.82, z: 0.25 }, { k: 'handle', y: 0.82, z: -0.72 });
    for (const sx of [-1, 1]) {
      if (lod >= 1) B.box(sx * 0.6 - 0.26, 0.62, L - 0.02, sx * 0.6 + 0.26, 0.7, L + 0.04, DARK); // boîtier de phare (lot 7c : LED fines 2026)
      Gl.box(sx * 0.6 - 0.24, 0.65, L - 0.01, sx * 0.6 + 0.24, 0.68, L + 0.06, new THREE.Color(HEAD));
      Gl.box(sx * 0.6 - 0.2, 0.5, L - 0.01, sx * 0.6 + 0.2, 0.52, L + 0.06, new THREE.Color(DRL));
      if (lod >= 1) { ell(B, sx * (w + 0.06), 1.0, 0.72, 0.1, 0.07, 0.06, SENT, lod); rod(B, [sx * (w - 0.04), 0.96, 0.78], [sx * (w + 0.02), 0.99, 0.74], 0.015, DARK, 4); }
      if (lod >= 2) ell(B, sx * (w + 0.06), 1.0, 0.668, 0.085, 0.056, 0.012, MIRR, lod); // glace de rétroviseur
      if (lod >= 1) Gl.box(sx * 0.72 - 0.08, 0.6, -L - 0.075, sx * 0.72 + 0.08, 0.66, -L - 0.065, new THREE.Color(0xffe2b8)); // feu de recul
      if (lod >= 2) rod(B, [sx * 0.62, 1.58, -1.45], [sx * 0.62, 1.58, 0.15], 0.025, TRIM, 6); // barres de toit
    }
    Gl.box(-w + 0.1, 0.8, -L - 0.08, w - 0.1, 0.85, -L - 0.02, new THREE.Color(TAILC)); // bandeau arrière pleine largeur
    return { thrusters: [[0.5, 0.3, -L - 0.02]], trails: [[-0.72, 0.82, -L - 0.08], [0.72, 0.82, -L - 0.08]] };
  }

  function carSportive(s, B, Gl, lod) {
    const L = s.len / 2, w = s.wid / 2, hb = s.wheelbase / 2, R = s.wheelR, ar = [[hb, R, R + 0.07], [-hb, R, R + 0.07]];
    const bev = 0.07;
    put(B, side(profile([[-2.27, 0.6], [-2.2, 0.86], [-1.7, 0.95], [-1.0, 0.93], [0, 0.86], [0.9, 0.84], [1.5, 0.86], [2.0, 0.66], [2.26, 0.42]], 0.22, ar),
      s.wid - 2 * bev, bev, lod, { y0: 0.3, h: 0.95, zm: 0, zh: L, wz: [hb, -hb], k: 1.2 }), SENT);
    put(XG, side(profile([[-1.5, 0.84], [-1.1, 1.12], [-0.5, 1.2], [0.1, 1.16], [1.0, 0.8]], 0.78), s.wid - 0.4, 0.03, lod,
      { y0: 0.8, h: 0.42, zm: -0.3, zh: 1.3, k: 0.6, tuck: 0.24 }), GTINT);
    put(B, side(profile([[-1.18, 1.12], [-0.6, 1.23], [0.0, 1.21], [0.35, 1.12]], 1.1), s.wid - 0.6, 0.03, lod,
      { y0: 1.1, h: 0.15, zm: -0.4, zh: 0.8, k: 0.5, tuck: 0.05 }), SENT);
    B.box(-w + 0.18, 0.16, L - 0.02, w - 0.18, 0.22, L + 0.14, DARK);    // lame avant
    B.box(-w - 0.01, 0.2, -1.05, w + 0.01, 0.3, 1.05, DARK);             // bas de caisse
    B.box(-w + 0.35, 0.8, -1.1, w - 0.35, 0.97, 0.3, DARK);              // habitacle (plancher, baquets bas)
    B.box(-w + 0.3, 0.8, 0.3, w - 0.3, 0.9, 0.6, TRIM);                  // planche de bord
    if (lod >= 1) for (const sx of [-1, 1]) B.box(sx * 0.42 - 0.13, 0.97, -1.0, sx * 0.42 + 0.13, 1.08, -0.9, TRIM); // dossiers
    XA.plates.push({ y: 0.33, d: 1 }, { y: 0.52, d: -1 });
    XA.att.push({ k: 'mirror', y: 0.84, z: 0.78 });
    if (lod >= 1) XA.att.push({ k: 'handle', y: 0.74, z: -0.15 });
    for (const sx of [-1, 1]) {
      if (lod >= 1) B.box(sx * 0.62 - 0.24, 0.585, 1.99, sx * 0.62 + 0.24, 0.655, 2.07, DARK); // boîtier de phare
      rod(B, [sx * 0.6, 0.86, -1.92], [sx * 0.6, 1.08, -2.04], 0.025, DARK, 5); // mâts d'aileron
      ell(B, sx * (w - 0.01), 0.52, -0.45, 0.05, 0.12, 0.42, DARK, lod);         // prises d'air
      Gl.box(sx * 0.62 - 0.22, 0.6, 2.0, sx * 0.62 + 0.22, 0.64, 2.08, new THREE.Color(HEAD)); // phares fendus
      tube(B, sx * 0.42, 0.3, -L - 0.06, 0.06, 0.065, 0.32, CHROME, lod);       // échappements
      if (lod >= 1) {
        put(B, new THREE.TorusGeometry(0.05, 0.014, 4, 10), DARK, M(sx * 0.42, 0.3, -L - 0.22));
        fin(B, [[-2.32, 1.02], [-1.9, 1.02], [-1.94, 1.2], [-2.3, 1.22]], sx * (w - 0.03), 0.03, DARK, lod); // flasques
      }
    }
    fin(B, [[-2.32, 1.08], [-1.92, 1.1], [-1.98, 1.14], [-2.3, 1.15]], 0, s.wid - 0.1, SENT, lod);        // aileron
    Gl.box(-w + 0.12, 0.72, -L - 0.09, w - 0.12, 0.77, -L - 0.04, new THREE.Color(TAILC));                // bandeau arrière
    if (lod >= 1) for (let i = -2; i <= 2; i++) B.box(i * 0.22 - 0.015, 0.18, -L - 0.06, i * 0.22 + 0.015, 0.4, -L + 0.3, DARK); // diffuseur
    if (lod >= 2) for (let i = 0; i < 5; i++) B.box(-0.4, 0.94, -1.62 + i * 0.1, 0.4, 0.965, -1.58 + i * 0.1, DARK); // ouïes moteur
    return { thrusters: [[-0.42, 0.3, -L], [0.42, 0.3, -L]], trails: [[-0.7, 0.745, -L - 0.08], [0.7, 0.745, -L - 0.08]] };
  }

  function carVolante(s, B, Gl, lod) {
    const L = s.len / 2, w = s.wid / 2, hb = s.wheelbase / 2, R = s.wheelR, a = s.accent, k = s.hgt / 1.3, yb = 0.3;
    const Y = (y) => yb + (y - yb) * k, P = (pts) => pts.map(([z, y]) => [z * L, Y(y)]), bev = 0.07;
    put(B, side(profile(P([[-1.0, 0.62], [-0.97, 0.84], [-0.7, 0.9], [-0.2, 0.88], [0.3, 0.84], [0.7, 0.74], [0.92, 0.58], [1.0, 0.42]]), yb,
      [[hb, R, R + 0.07], [-hb, R, R + 0.07]]), s.wid - 2 * bev, bev, lod, { y0: 0.34, h: 0.8 * k, zm: 0, zh: L, wz: [hb, -hb], k: 1.3 }), SENT);
    put(XG, side(profile(P([[-0.68, 0.86], [-0.42, 1.28], [-0.05, 1.4], [0.28, 1.3], [0.52, 0.84]]), Y(0.8)), s.wid - 0.46, 0.04, lod,
      { y0: Y(0.85), h: 0.5 * k, zm: -0.08 * L, zh: 0.6 * L, k: 0.8, tuck: 0.3 }), GTINT);
    put(B, side(profile(P([[-0.5, 1.22], [-0.3, 1.36], [-0.05, 1.43], [0.1, 1.41]]), Y(1.2)), 0.36, 0.02, lod,
      { y0: Y(1.2), h: 0.2, zm: -0.2 * L, zh: 0.3 * L, k: 0.3, tuck: 0.1 }), SENT); // arête dorsale
    B.box(-w + 0.22, 0.28, L - 0.12, w - 0.22, 0.4, L + 0.05, TRIM);
    B.box(-w + 0.4, Y(0.8), -0.5 * L, w - 0.4, Y(0.93), 0.25 * L, DARK);   // habitacle
    if (lod >= 1) for (const sx of [-1, 1]) B.box(sx * 0.36 - 0.13, Y(0.93), -0.42 * L, sx * 0.36 + 0.13, Y(1.05), -0.38 * L, TRIM); // dossiers
    XA.plates.push({ y: 0.34, d: 1 }, { y: 0.5, d: -1 });
    XA.att.push({ k: 'mirror', y: Y(0.86), z: 0.38 * L });
    if (lod >= 1) XA.att.push({ k: 'handle', y: Y(0.8), z: 0.12 * L });
    const nx = w + 0.02;
    for (const sx of [-1, 1]) {
      ell(B, sx * nx, 0.58, -0.05, 0.19, 0.16, 1.45, a, lod);                         // nacelles de sustentation
      rod(B, [sx * (w - 0.12), 0.6, 0.5], [sx * nx, 0.6, 0.5], 0.05, TRIM, 6);
      rod(B, [sx * (w - 0.12), 0.6, -0.7], [sx * nx, 0.6, -0.7], 0.05, TRIM, 6);
      tube(B, sx * nx, 0.58, -1.5, 0.1, 0.13, 0.16, DARK, lod);
      ell(Gl, sx * nx, 0.58, 1.38, 0.05, 0.05, 0.05, AMBER, lod);
      fin(B, [[-L + 0.05, Y(0.86)], [-L + 0.6, Y(0.86)], [-L + 0.25, Y(1.22)], [-L - 0.05, Y(1.24)]], sx * (w - 0.32), 0.05, a, lod); // dérives
      tube(B, sx * 0.55, 0.45, -L + 0.1, 0.12, 0.15, 0.26, DARK, lod);               // tuyères
      Gl.box(sx * (w - 0.55) - 0.32, Y(0.66), -L - bev - 0.05, sx * (w - 0.55) + 0.32, Y(0.66) + 0.05, -L - bev - 0.01, new THREE.Color(TAILC));
      if (lod >= 1) {
        put(B, new THREE.TorusGeometry(0.15, 0.035, 5, 14), CHROME, M(sx * nx, 0.42, 0.2, Math.PI / 2, 0, 0)); // anneaux de poussée
        put(Gl, new THREE.TorusGeometry(0.1, 0.02, 4, 12), 0xff8a3a, M(sx * 0.55, 0.45, -L - 0.04));
        put(B, new THREE.TorusGeometry(0.12, 0.02, 4, 12), CHROME, M(sx * nx, 0.58, -1.58));
      }
    }
    // bandeau de phares sous le capot
    Gl.box(-w + 0.25, Y(0.62), 0.86 * L, w - 0.25, Y(0.62) + 0.05, 0.9 * L + 0.06, new THREE.Color(HEAD));
    if (s.id === 'bastion' && lod >= 1) // arceau de sécurité
      put(B, new THREE.TorusGeometry(w - 0.12, 0.05, 6, [10, 14, 20, 24][lod], Math.PI), TRIM, M(0, 0.62, -0.35 * L));
    return {
      thrusters: [[-0.55, 0.45, -L - 0.02], [0.55, 0.45, -L - 0.02], [-(w + 0.02), 0.38, 0.2, true], [w + 0.02, 0.38, 0.2, true]],
      trails: [[-(w - 0.55), Y(0.68), -L - 0.1], [w - 0.55, Y(0.68), -L - 0.1]]
    };
  }

  function bikeMoto(s, B, Gl, lod) {
    const a = s.accent, R = s.wheelR, zf = s.wheelbase / 2, zr = -s.wheelbase / 2;
    rod(B, [0, 0.98, 0.46], [0, 0.46, -0.18], 0.035, TRIM, 6);               // cadre
    rod(B, [0, 0.98, 0.46], [0, 0.84, -0.38], 0.03, TRIM, 6);
    rod(B, [0, 0.84, -0.38], [0, 0.44, -0.18], 0.03, TRIM, 6);
    for (const sx of [-0.09, 0.09]) {
      rod(B, [sx, 1.02, 0.5], [sx, R + 0.03, zf - 0.01], 0.026, CHROME, 6);   // fourche
      rod(B, [sx * 0.9, 0.42, -0.16], [sx * 0.9, R, zr], 0.025, DARK, 5);     // bras oscillant
    }
    ell(B, 0, 0.46, 0.02, 0.17, 0.17, 0.27, TRIM, lod);                         // moteur
    if (lod >= 1) for (let i = 0; i < 3; i++) put(B, new THREE.CylinderGeometry(0.13 - i * 0.015, 0.13 - i * 0.015, 0.02, 10), CHROME, M(0, 0.58 + i * 0.04, 0.12, -0.3, 0, 0));
    ell(B, 0, 0.88, 0.14, 0.2, 0.13, 0.32, a, lod);                             // réservoir
    ell(B, 0, 0.86, -0.42, 0.15, 0.06, 0.32, DARK, lod);                         // selle
    ell(B, 0, 0.88, -0.86, 0.12, 0.08, 0.24, SENT, lod);                         // coque arrière
    ell(B, 0, 0.98, 0.6, 0.19, 0.17, 0.16, SENT, lod);                           // carénage
    ell(B, 0, 1.14, 0.56, 0.14, 0.09, 0.03, GLASS, lod, 0);                      // bulle
    const fseg = [6, 8, 12, 14][lod];
    put(B, new THREE.TorusGeometry(R + 0.05, 0.04, 4, fseg, Math.PI * 0.6), SENT, M(0, R, zf, 0, Math.PI / 2, 0).multiply(M(0, 0, 0, 0, 0, Math.PI * 0.28)));  // garde-boue
    put(B, new THREE.TorusGeometry(R + 0.05, 0.04, 4, fseg, Math.PI * 0.6), SENT, M(0, R, zr, 0, Math.PI / 2, 0).multiply(M(0, 0, 0, 0, 0, Math.PI * 0.12)));
    rod(B, [0.12, 0.36, 0.1], [0.2, 0.38, -0.5], 0.04, CHROME, 6);               // échappement
    tube(B, 0.2, 0.39, -0.7, 0.07, 0.06, 0.36, CHROME, lod, 0.06);
    if (lod >= 1) put(B, new THREE.TorusGeometry(0.05, 0.012, 4, 10), DARK, M(0.2, 0.38, -0.88));
    rod(B, [-0.36, 1.05, 0.44], [0.36, 1.05, 0.44], 0.02, DARK, 5);              // guidon
    if (lod >= 2) for (const sx of [-1, 1]) { rod(B, [sx * 0.3, 1.05, 0.44], [sx * 0.34, 1.2, 0.46], 0.01, DARK, 4); ell(B, sx * 0.34, 1.22, 0.46, 0.05, 0.035, 0.02, DARK, lod); }
    ell(Gl, 0, 0.94, 0.76, 0.085, 0.085, 0.04, HEAD, lod);
    Gl.box(-0.07, 0.86, -1.1, 0.07, 0.9, -1.06, new THREE.Color(TAILC));
    Gl.box(-0.2, 0.62, 0.0, -0.195, 0.66, 0.3, new THREE.Color(AMBER)); Gl.box(0.195, 0.62, 0.0, 0.2, 0.66, 0.3, new THREE.Color(AMBER));
    return { thrusters: [[0.2, 0.38, -0.88]], trails: [[0, 0.88, -1.1]] };
  }

  /* ---------- Motos de l'étape 12 decies : cinq caractères + la moto à coussin d'air de LY10 ----------
   * Même grammaire que la Faucon : cadre en tubes, fourche chromée, bras oscillant, moteur à ailettes,
   * réservoir et selle sculptés. Chaque style ajoute ses pièces (carénage intégral, tablier, garde-boue
   * hauts, sacoches…). Peinture = SENT, liserés = accent. */
  function bikeStyled(s, B, Gl, lod) {
    const st = s.bike, a = s.accent, R = s.wheelR, zf = s.wheelbase / 2, zr = -s.wheelbase / 2;
    const fseg = [6, 8, 12, 14][lod], hover = st === 'hover';
    const tall = st === 'trail' || st === 'cross' ? 0.14 : st === 'scooter' ? -0.2 : 0, y0 = R + 0.13 + tall;
    const fin2 = (x, y, z, r) => { if (lod >= 1) for (let i = 0; i < 4; i++) put(B, new THREE.CylinderGeometry(r - i * 0.012, r - i * 0.012, 0.016, 10), CHROME, M(x, y + i * 0.035, z, -0.25, 0, 0)); };
    const guard = (z, rot, arc, col) => put(B, new THREE.TorusGeometry(R + 0.05, 0.035, 4, fseg, Math.PI * arc), col, M(0, R, z, 0, Math.PI / 2, 0).multiply(M(0, 0, 0, 0, 0, rot)));
    const bars = (y, z, w, rise) => {
      rod(B, [-w, y + rise, z - 0.04], [0, y, z], 0.02, DARK, 5); rod(B, [0, y, z], [w, y + rise, z - 0.04], 0.02, DARK, 5);
      for (const sx of [-1, 1]) tube(B, sx * (w + 0.04), y + rise, z - 0.04, 0.025, 0.025, 0.1, DARK, lod, 0, Math.PI / 2);
    };
    const mirrors = (y, z, w) => { if (lod >= 2) for (const sx of [-1, 1]) { rod(B, [sx * w, y, z], [sx * (w + 0.05), y + 0.16, z + 0.02], 0.009, DARK, 4); ell(B, sx * (w + 0.05), y + 0.18, z + 0.02, 0.055, 0.038, 0.015, DARK, lod); } };
    if (hover) {
      // ---- Sirocco : coque fuselée posée sur deux nacelles soufflantes, ailerons arrière
      ell(B, 0, 0.62, 0.05, 0.3, 0.2, 1.05, SENT, lod);                            // coque
      ell(B, 0, 0.5, 0.0, 0.33, 0.07, 0.95, a, lod);                               // liseré latéral
      ell(B, 0, 0.82, 0.36, 0.2, 0.12, 0.36, SENT, lod);                           // réservoir
      ell(B, 0, 0.98, 0.72, 0.15, 0.09, 0.04, GLASS, lod);                         // bulle
      ell(B, 0, 0.86, -0.32, 0.15, 0.06, 0.34, DARK, lod);                         // selle
      ell(B, 0, 0.84, -0.86, 0.12, 0.09, 0.26, SENT, lod);                         // queue
      for (const z of [0.72, -0.62]) {
        put(B, new THREE.TorusGeometry(0.34, 0.08, 6, fseg + 4), TRIM, M(0, 0.26, z, Math.PI / 2, 0, 0)); // nacelle
        put(B, new THREE.CylinderGeometry(0.28, 0.32, 0.14, fseg + 2), DARK, M(0, 0.26, z));
        Gl.box(-0.2, 0.17, z - 0.2, 0.2, 0.19, z + 0.2, new THREE.Color(0xffa040));    // souffle chaud
        rod(B, [0, 0.42, z * 0.7], [0, 0.32, z], 0.05, TRIM, 6);
      }
      for (const sx of [-1, 1]) fin(B, [[-1.12, 0.78], [-0.82, 0.8], [-1.0, 1.12], [-1.18, 1.14]], sx * 0.1, 0.03, a, lod); // ailerons
      bars(0.98, 0.5, 0.3, 0.02); mirrors(1.0, 0.48, 0.32);
      ell(Gl, 0, 0.74, 1.08, 0.12, 0.05, 0.03, HEAD, lod);
      Gl.box(-0.12, 0.82, -1.13, 0.12, 0.86, -1.1, new THREE.Color(TAILC));
      for (const sx of [-1, 1]) Gl.box(sx * 0.31 - 0.006, 0.5, -0.6, sx * 0.31 + 0.006, 0.53, 0.6, new THREE.Color(AMBER));
      return { thrusters: [[0, 0.5, -1.1]], trails: [[0, 0.84, -1.12]] };
    }
    // ---- partie commune : cadre, fourche, bras oscillant, moteur
    const hy = st === 'scooter' ? 0.9 : st === 'sport' ? 0.92 + tall : 1.0 + tall, hz = zf - 0.24;
    if (st !== 'scooter') {
      rod(B, [0, hy, hz], [0, y0 + 0.02, -0.16], 0.034, TRIM, 6);
      rod(B, [0, hy, hz], [0, y0 + 0.42, -0.4], 0.03, TRIM, 6);
      rod(B, [0, y0 + 0.42, -0.4], [0, y0, -0.16], 0.03, TRIM, 6);
    }
    for (const sx of [-0.09, 0.09]) {
      rod(B, [sx, hy + 0.04, hz + 0.02], [sx, R + 0.03, zf - 0.01], st === 'trail' || st === 'cross' ? 0.034 : 0.026, st === 'cross' ? new THREE.Color(0xc8902a) : CHROME, 6); // fourche
      if (st !== 'scooter') rod(B, [sx * 0.9, y0 - 0.02, -0.14], [sx * 0.9, R, zr], 0.026, DARK, 5);     // bras oscillant
    }
    if (st !== 'scooter') {
      ell(B, 0, y0 + 0.02, 0.02, 0.16, 0.16, 0.25, TRIM, lod);                     // carter moteur
      fin2(0, y0 + 0.12, 0.1, st === 'cross' ? 0.1 : 0.13);                        // cylindre à ailettes
      rod(B, [0, y0 + 0.36, -0.36], [0, R + 0.08, zr + 0.12], 0.03, new THREE.Color(0xc8902a), 6); // amortisseur
    }
    if (st === 'roadster') {
      ell(B, 0, y0 + 0.44, 0.12, 0.21, 0.14, 0.34, SENT, lod);                     // réservoir goutte
      ell(B, 0, y0 + 0.42, 0.12, 0.215, 0.03, 0.3, a, lod);                        // filet
      ell(B, 0, y0 + 0.4, -0.38, 0.17, 0.065, 0.34, DARK, lod);                    // selle biplace
      ell(B, 0, y0 + 0.36, -0.78, 0.11, 0.06, 0.18, SENT, lod);
      tube(B, 0, hy - 0.06, hz + 0.12, 0.1, 0.11, 0.12, CHROME, lod);              // phare rond
      guard(zf, 0.3, 0.55, SENT); guard(zr, 0.1, 0.5, SENT);
      for (const sx of [-1, 1]) { rod(B, [sx * 0.11, y0, 0.1], [sx * 0.2, R + 0.06, -0.45], 0.035, CHROME, 6); tube(B, sx * 0.2, R + 0.08, -0.7, 0.055, 0.05, 0.42, CHROME, lod, 0.04); }
      bars(hy + 0.02, hz - 0.02, 0.36, 0.05); mirrors(hy + 0.07, hz - 0.06, 0.36);
      put(Gl, new THREE.CircleGeometry(0.085, fseg + 2), new THREE.Color(HEAD), M(0, hy - 0.06, hz + 0.19));
      Gl.box(-0.06, y0 + 0.36, -0.97, 0.06, y0 + 0.39, -0.94, new THREE.Color(TAILC));
      for (const sx of [-1, 1]) ell(Gl, sx * 0.14, hy - 0.12, hz + 0.08, 0.025, 0.025, 0.03, AMBER, lod);
      return { thrusters: [[-0.2, R + 0.08, -0.92], [0.2, R + 0.08, -0.92]], trails: [[0, y0 + 0.37, -0.96]] };
    }
    if (st === 'sport') {
      ell(B, 0, y0 + 0.3, 0.38, 0.24, 0.24, 0.52, SENT, lod);                      // carénage intégral
      ell(B, 0, y0 + 0.08, 0.02, 0.22, 0.14, 0.5, SENT, lod);                      // sabot
      ell(B, 0, y0 + 0.28, 0.4, 0.245, 0.04, 0.46, a, lod);                        // bande
      ell(B, 0, hy + 0.12, hz + 0.12, 0.16, 0.12, 0.05, GLASS, lod, 0);           // bulle
      ell(B, 0, y0 + 0.42, -0.06, 0.18, 0.11, 0.26, SENT, lod);                    // réservoir
      ell(B, 0, y0 + 0.42, -0.42, 0.13, 0.05, 0.22, DARK, lod);                    // selle pilote
      ell(B, 0, y0 + 0.5, -0.78, 0.12, 0.1, 0.3, SENT, lod);                       // coque arrière relevée
      guard(zf, 0.32, 0.45, SENT);
      tube(B, 0.16, y0 + 0.28, -0.9, 0.06, 0.07, 0.36, CHROME, lod, -0.4);         // silencieux relevé
      rod(B, [-0.28, hy - 0.04, hz - 0.06], [0.28, hy - 0.04, hz - 0.06], 0.018, DARK, 5); // bracelets
      mirrors(hy + 0.06, hz + 0.08, 0.2);
      for (const sx of [-1, 1]) ell(Gl, sx * 0.09, y0 + 0.3, zf - 0.02, 0.07, 0.035, 0.04, HEAD, lod);
      Gl.box(-0.07, y0 + 0.52, -1.08, 0.07, y0 + 0.55, -1.05, new THREE.Color(TAILC));
      for (const sx of [-1, 1]) Gl.box(sx * 0.245 - 0.004, y0 + 0.24, 0.6, sx * 0.245 + 0.004, y0 + 0.27, 0.78, new THREE.Color(AMBER));
      return { thrusters: [[0.16, y0 + 0.36, -1.08]], trails: [[0, y0 + 0.53, -1.07]] };
    }
    if (st === 'trail') {
      ell(B, 0, y0 + 0.42, 0.14, 0.22, 0.15, 0.36, SENT, lod);                     // gros réservoir
      ell(B, 0, y0 + 0.36, 0.2, 0.225, 0.07, 0.3, a, lod);                         // écopes
      ell(B, 0, y0 + 0.4, -0.4, 0.15, 0.06, 0.38, DARK, lod);                      // selle longue
      ell(B, 0, hy + 0.06, hz + 0.18, 0.17, 0.16, 0.13, SENT, lod);                // tête de fourche
      ell(B, 0, hy + 0.26, hz + 0.14, 0.15, 0.16, 0.025, GLASS, lod, 0);           // haute bulle
      put(B, new THREE.TorusGeometry(R + 0.06, 0.05, 4, fseg, Math.PI * 0.38), SENT, M(0, hy - 0.12, zf + 0.06, 0, Math.PI / 2, 0).multiply(M(0, -R - 0.06, 0, 0, 0, Math.PI * 0.24))); // bec
      guard(zf, 0.3, 0.45, DARK); guard(zr, 0.1, 0.45, SENT);
      ell(B, 0, R + 0.16, 0.04, 0.17, 0.05, 0.32, CHROME, lod);                     // sabot de protection
      for (const sx of [-1, 1]) {
        ell(B, sx * 0.3, y0 + 0.2, -0.62, 0.1, 0.17, 0.24, TRIM, lod);             // sacoches
        ell(B, sx * 0.31, y0 + 0.28, -0.62, 0.105, 0.03, 0.2, a, lod);
        ell(B, sx * 0.36, hy + 0.06, hz - 0.02, 0.07, 0.04, 0.09, SENT, lod);       // protège-mains
      }
      rod(B, [0.12, y0, 0.06], [0.2, y0 + 0.3, -0.5], 0.035, CHROME, 6); tube(B, 0.2, y0 + 0.36, -0.72, 0.06, 0.055, 0.34, CHROME, lod, -0.2);
      bars(hy + 0.06, hz - 0.04, 0.38, 0.04); mirrors(hy + 0.1, hz - 0.08, 0.34);
      for (const sx of [-1, 1]) ell(Gl, sx * 0.06, hy + 0.04, hz + 0.3, 0.05, 0.05, 0.03, HEAD, lod);
      Gl.box(-0.06, y0 + 0.36, -0.86, 0.06, y0 + 0.4, -0.83, new THREE.Color(TAILC));
      return { thrusters: [[0.2, y0 + 0.4, -0.9]], trails: [[0, y0 + 0.38, -0.85]] };
    }
    if (st === 'scooter') {
      // carrosserie enveloppante : tablier avant, plancher plat, coque arrière sur le moteur
      ell(B, 0, 0.62, zf - 0.22, 0.24, 0.36, 0.12, SENT, lod);                     // tablier
      ell(B, 0, 0.64, zf - 0.28, 0.2, 0.3, 0.08, a, lod);                          // contre-tablier
      ell(B, 0, R + 0.08, 0.0, 0.2, 0.05, 0.44, TRIM, lod);                        // plancher
      ell(B, 0, R + 0.24, -0.38, 0.23, 0.2, 0.36, SENT, lod);                      // coque moteur
      ell(B, 0, R + 0.46, -0.32, 0.17, 0.06, 0.32, DARK, lod);                     // selle
      ell(B, 0, R + 0.52, -0.74, 0.17, 0.14, 0.15, a, lod);                        // top-case
      guard(zf, 0.25, 0.55, SENT);
      ell(B, 0, hy + 0.02, hz + 0.04, 0.2, 0.08, 0.12, SENT, lod);                 // couvre-guidon
      rod(B, [0.1, R, -0.3], [0.16, R + 0.04, -0.62], 0.03, CHROME, 6); tube(B, 0.17, R + 0.06, -0.7, 0.05, 0.045, 0.22, CHROME, lod);
      for (const sx of [-1, 1]) tube(B, sx * 0.24, hy, hz - 0.02, 0.025, 0.025, 0.1, DARK, lod, 0, Math.PI / 2);
      mirrors(hy + 0.04, hz + 0.02, 0.2);
      ell(Gl, 0, hy + 0.02, hz + 0.16, 0.08, 0.05, 0.03, HEAD, lod);
      Gl.box(-0.1, R + 0.32, -0.75, 0.1, R + 0.35, -0.72, new THREE.Color(TAILC));
      for (const sx of [-1, 1]) ell(Gl, sx * 0.16, 0.8, zf - 0.12, 0.03, 0.02, 0.02, AMBER, lod);
      return { thrusters: [[0.17, R + 0.06, -0.82]], trails: [[0, R + 0.34, -0.74]] };
    }
    // cross : fin, haut perché, garde-boue relevés, plaque numéro, pas de phare de route
    ell(B, 0, y0 + 0.4, 0.16, 0.16, 0.12, 0.28, SENT, lod);                        // réservoir étroit
    for (const sx of [-1, 1]) ell(B, sx * 0.15, y0 + 0.34, 0.2, 0.05, 0.12, 0.2, a, lod); // ouïes
    ell(B, 0, y0 + 0.44, -0.36, 0.11, 0.05, 0.46, DARK, lod);                      // selle plate
    ell(B, 0, y0 + 0.44, -0.86, 0.09, 0.03, 0.22, SENT, lod);                      // garde-boue arrière
    ell(B, 0, R + 0.14, zf + 0.08, 0.1, 0.025, 0.34, SENT, lod);                   // garde-boue avant haut
    ell(B, 0, hy - 0.04, hz + 0.16, 0.14, 0.15, 0.03, new THREE.Color(0xf4e2c8), lod, 0); // plaque numéro
    for (const sx of [-1, 1]) ell(B, sx * 0.2, y0 + 0.3, -0.62, 0.02, 0.1, 0.12, new THREE.Color(0xf4e2c8), lod); // plaques latérales
    rod(B, [0.1, y0, 0.06], [0.16, y0 + 0.38, -0.36], 0.032, CHROME, 6); tube(B, 0.16, y0 + 0.44, -0.62, 0.05, 0.05, 0.36, CHROME, lod, -0.12);
    bars(hy + 0.06, hz - 0.04, 0.4, 0.06);
    for (const sx of [-1, 1]) ell(B, sx * 0.4, hy + 0.12, hz - 0.08, 0.06, 0.035, 0.08, a, lod); // protège-mains
    ell(Gl, 0, hy - 0.04, hz + 0.18, 0.03, 0.03, 0.01, HEAD, lod);
    Gl.box(-0.04, y0 + 0.44, -1.08, 0.04, y0 + 0.47, -1.06, new THREE.Color(TAILC));
    return { thrusters: [[0.16, y0 + 0.5, -0.8]], trails: [[0, y0 + 0.45, -1.07]] };
  }

  // plaque plane extrudée en épaisseur (aile, empennage) : contour dans le plan (x, z), épaisseur th vers le haut
  function slab(B, pts, y, th, col, lod) {
    const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: lod > 0, bevelThickness: th * 0.3, bevelSize: th * 0.3, bevelSegments: lod > 1 ? 2 : 1, curveSegments: 4 });
    g.rotateX(-Math.PI / 2); g.translate(0, y, 0); put(B, g, col, null);
  }
  function planeAvion(s, B, Gl, lod) {
    const fl = !!s.flight.float, a = s.accent, red = new THREE.Color(TAILC), amb = new THREE.Color(AMBER);
    ell(B, 0, 1.22, 0.35, 0.64, 0.7, 2.55, SENT, lod);                    // fuselage
    tube(B, 0, 1.38, -2.3, 0.13, 0.52, 2.7, SENT, lod, -0.08);             // cône de queue
    ell(B, 0, 1.2, 0.35, 0.655, 0.12, 2.4, a, lod);                       // liseré
    ell(B, 0, 1.13, 2.72, 0.5, 0.5, 0.62, a, lod);                        // capot moteur
    ell(B, 0, 1.72, 1.05, 0.5, 0.44, 1.1, GLASS, lod);                    // verrière
    slab(B, [[-4.6, 0.55], [-0.4, 0.4], [0.4, 0.4], [4.6, 0.55], [4.6, 1.5], [0.4, 1.75], [-0.4, 1.75], [-4.6, 1.5]], 2.08, 0.12, SENT, lod); // aile haute
    for (const sx of [-1, 1]) {
      ell(B, sx * 4.6, 2.14, 1.02, 0.14, 0.09, 0.5, a, lod);              // saumons
      rod(B, [sx * 0.55, 0.85, 1.0], [sx * 2.4, 2.08, 1.05], 0.045, TRIM, 6); // haubans
      if (!fl) { rod(B, [sx * 0.45, 0.7, -0.1], [sx * 1.1, 0.32, -0.15], 0.06, TRIM, 6); // jambes de train
      ell(B, sx * 1.1, 0.36, -0.15, 0.16, 0.24, 0.42, SENT, lod); }         // carénages de roues
      Gl.box(sx * 4.62 - 0.05, 2.1, 0.85, sx * 4.62 + 0.05, 2.22, 1.1, sx < 0 ? red : amb); // feux de navigation
    }
    if (fl) floatsHydro(B, a, lod); else rod(B, [0, 0.75, 2.2], [0, 0.3, 2.15], 0.05, TRIM, 6); // flotteurs ou train avant
    slab(B, [[-1.75, -3.05], [1.75, -3.05], [1.6, -3.7], [-1.6, -3.7]], 1.42, 0.08, SENT, lod); // empennage horizontal
    fin(B, [[-3.85, 1.45], [-2.85, 1.5], [-3.45, 2.75], [-3.9, 2.8]], 0, 0.09, a, lod); // dérive
    Gl.box(-0.05, 2.78, -3.92, 0.05, 2.86, -3.8, red);                     // feu anticollision
    Gl.box(-0.18, 2.02, 1.5, 0.18, 2.08, 1.62, new THREE.Color(HEAD));    // phare d'atterrissage
    return { thrusters: [], trails: [[-4.6, 2.14, 0.6], [4.6, 2.14, 0.6]] };
  }
  function heliColibri(s, B, Gl, lod) {
    const a = s.accent, red = new THREE.Color(TAILC);
    ell(B, 0, 1.35, 0.35, 0.95, 0.92, 1.55, SENT, lod);                   // cabine
    ell(B, 0, 1.42, 1.15, 0.86, 0.78, 0.95, GLASS, lod);                  // bulle vitrée
    ell(B, 0, 2.2, -0.1, 0.55, 0.32, 1.05, TRIM, lod);                    // capot turbine
    tube(B, 0, 1.62, -2.6, 0.11, 0.3, 3.7, SENT, lod, -0.05);             // poutre de queue
    ell(B, 0, 1.0, 0.3, 0.97, 0.1, 1.45, a, lod);                         // bandeau
    tube(B, 0, 2.52, 0.3, 0.09, 0.09, 0.5, DARK, lod, Math.PI / 2);       // mât rotor
    fin(B, [[-4.55, 1.5], [-4.05, 1.62], [-4.35, 2.55], [-4.6, 2.6]], 0, 0.08, a, lod); // dérive
    slab(B, [[-0.8, -3.6], [0.8, -3.6], [0.7, -3.95], [-0.7, -3.95]], 1.62, 0.06, SENT, lod); // stabilisateur
    for (const sx of [-1, 1]) {
      tube(B, sx * 0.85, 0.08, 0.3, 0.05, 0.05, 3.1, CHROME, lod);       // patins
      ell(B, sx * 0.85, 0.12, 1.85, 0.05, 0.09, 0.12, CHROME, lod);
      rod(B, [sx * 0.85, 0.08, 1.0], [sx * 0.55, 0.75, 0.9], 0.04, TRIM, 6);
      rod(B, [sx * 0.85, 0.08, -0.5], [sx * 0.55, 0.75, -0.45], 0.04, TRIM, 6);
    }
    Gl.box(-0.05, 2.6, -4.62, 0.05, 2.68, -4.5, red);
    Gl.box(-0.2, 0.55, 1.7, 0.2, 0.62, 1.82, new THREE.Color(HEAD));
    return { thrusters: [], trails: [] };
  }

  function floatsHydro(B, a, lod) {
    for (const sx of [-1, 1]) {
      ell(B, sx * 1.2, 0.3, 0.3, 0.24, 0.3, 2.5, a, lod);                  // flotteur
      ell(B, sx * 1.2, 0.52, 2.55, 0.16, 0.2, 0.5, a, lod);                // étrave
      rod(B, [sx * 0.5, 0.85, 1.2], [sx * 1.15, 0.5, 1.5], 0.05, TRIM, 6);  // mâts avant
      rod(B, [sx * 0.5, 0.8, -0.2], [sx * 1.15, 0.5, -0.4], 0.05, TRIM, 6);
    }
    rod(B, [-1.15, 0.5, 1.5], [1.15, 0.5, 1.5], 0.04, TRIM, 6); rod(B, [-1.15, 0.5, -0.4], [1.15, 0.5, -0.4], 0.04, TRIM, 6);
    ell(B, 0, 0.18, -3.35, 0.05, 0.16, 0.34, DARK, lod);                   // gouvernail d'eau
  }
  function planeUlm(s, B, Gl, lod) {
    const a = s.accent, red = new THREE.Color(TAILC);
    slab(B, [[-4.2, -0.4], [0, 1.9], [4.2, -0.4], [3.4, -0.6], [0, 1.2], [-3.4, -0.6]], 2.15, 0.07, a, lod);      // voile delta
    for (const sx of [-1, 1]) rod(B, [0, 2.15, 1.9], [sx * 4.2, 2.15, -0.4], 0.04, TRIM, 6);
    rod(B, [0, 2.15, 1.5], [0, 2.15, -0.6], 0.05, TRIM, 6);
    ell(B, 0, 0.95, 0.35, 0.42, 0.45, 1.0, SENT, lod);                     // nacelle
    ell(B, 0, 1.3, 0.85, 0.3, 0.2, 0.5, GLASS, lod);                       // pare-brise
    rod(B, [0, 1.2, 0.2], [0, 2.1, 0.3], 0.07, TRIM, 6); rod(B, [0, 1.0, -0.2], [0, 2.1, -0.15], 0.06, TRIM, 6); // mât
    tube(B, 0, 0.9, -1.3, 0.1, 0.1, 1.9, DARK, lod);                       // poutre moteur
    ell(B, 0, 1.2, -0.95, 0.24, 0.24, 0.3, DARK, lod);                     // moteur
    rod(B, [0, 0.9, -2.2], [0, 1.6, -2.2], 0.04, TRIM, 6);
    for (const sx of [-1, 1]) { rod(B, [sx * 0.3, 0.7, 0.4], [sx * 0.8, 0.26, -0.4], 0.045, TRIM, 6); ell(B, sx * 0.8, 0.28, -0.4, 0.05, 0.26, 0.26, DARK, lod); }
    rod(B, [0, 0.7, 0.9], [0, 0.26, 1.3], 0.045, TRIM, 6); ell(B, 0, 0.26, 1.3, 0.05, 0.22, 0.22, DARK, lod);
    Gl.box(-0.05, 2.14, -0.62, 0.05, 2.22, -0.5, red);
    return { thrusters: [], trails: [[-4.2, 2.2, -0.4], [4.2, 2.2, -0.4]] };
  }
  function heliAutogire(s, B, Gl, lod) {
    const a = s.accent;
    ell(B, 0, 0.95, 0.5, 0.5, 0.58, 1.35, SENT, lod);                      // cabine
    ell(B, 0, 1.3, 1.1, 0.42, 0.3, 0.6, GLASS, lod);
    tube(B, 0, 1.0, -1.35, 0.1, 0.22, 1.9, SENT, lod, -0.04);              // poutre
    ell(B, 0, 1.0, 0.5, 0.52, 0.09, 1.3, a, lod);
    rod(B, [0, 1.3, 0.1], [0, 2.6, -0.1], 0.07, TRIM, 6);                  // mât rotor
    rod(B, [0, 2.6, -0.1], [0, 2.75, 0.1], 0.07, TRIM, 6);
    ell(B, 0, 1.15, -2.3, 0.2, 0.2, 0.38, DARK, lod);                      // moteur poussif
    fin(B, [[-2.4, 1.0], [-1.9, 1.05], [-2.15, 2.0], [-2.4, 2.05]], 0, 0.07, a, lod); // dérive
    slab(B, [[-0.9, -2.0], [0.9, -2.0], [0.8, -2.45], [-0.8, -2.45]], 1.0, 0.05, SENT, lod);
    for (const sx of [-1, 1]) { rod(B, [sx * 0.3, 0.55, 0.6], [sx * 0.8, 0.26, 0.2], 0.045, TRIM, 6); ell(B, sx * 0.8, 0.27, 0.2, 0.05, 0.26, 0.26, DARK, lod); }
    rod(B, [0, 0.5, 1.4], [0, 0.26, 1.7], 0.045, TRIM, 6); ell(B, 0, 0.26, 1.7, 0.05, 0.22, 0.22, DARK, lod);
    Gl.box(-0.2, 0.5, 1.75, 0.2, 0.56, 1.85, new THREE.Color(HEAD));
    return { thrusters: [], trails: [] };
  }
  function balloon(s, B, Gl, lod) {
    const a = s.accent, wick = 0x8a5a32;
    ell(B, 0, 9.5, 0, 6.2, 7.2, 6.2, SENT, lod);                           // enveloppe
    for (const y of [6.2, 9.5, 12.8]) { const k = (y - 9.5) / 7.2, rx = 6.2 * Math.sqrt(1 - k * k); ell(B, 0, y, 0, rx + 0.04, 0.55, rx + 0.04, a, lod); }
    tube(B, 0, 2.7, 0, 1.0, 1.9, 1.3, TRIM, lod, Math.PI / 2);             // jupe
    put(B, new THREE.BoxGeometry(1.5, 1.05, 1.5), wick, M(0, 0.55, 0));    // nacelle en osier
    put(B, new THREE.BoxGeometry(1.6, 0.1, 1.6), 0x5a3a2a, M(0, 1.1, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(B, [sx * 0.7, 1.1, sz * 0.7], [sx * 1.3, 2.9, sz * 1.3], 0.03, TRIM, 6);
    put(B, new THREE.CylinderGeometry(0.1, 0.1, 0.6, 8), CHROME, M(0, 1.85, 0));
    Gl.box(-0.12, 2.0, -0.12, 0.12, 2.6, 0.12, new THREE.Color(AMBER));    // flamme du brûleur
    return { thrusters: [], trails: [] };
  }
  // pièces tournantes (hélice, rotors), modelées à part pour pouvoir les faire tourner
  function spinner(s, lod) {
    if (LY.AERO.spin[s.model]) return LY.AERO.spin[s.model](s, lod, kit(), s.model);
    const B = new LY.Builder(), out = [];
    const pusher = (z, y, len, w) => { // hélice arrière (ULM, autogire)
      const P = new LY.Builder();
      for (const k of [0, Math.PI]) put(P, new THREE.BoxGeometry(0.08, len, 0.03), DARK, M(0, 0, 0, 0, 0.3, k, 1, 1, 1).multiply(M(0, len / 2, 0)));
      out.push({ g: P.mesh(PAINT).geometry, at: [0, y, z], axis: 'z' });
    };
    if (s.model === 'avion' || s.model === 'hydravion') {
      put(B, new THREE.ConeGeometry(0.17, 0.4, [6, 8, 12, 14][lod]).rotateX(Math.PI / 2), CHROME, M(0, 0, 0.12));
      for (const k of [0, Math.PI]) put(B, new THREE.BoxGeometry(0.11, 0.85, 0.04), DARK, M(0, 0, 0, 0, 0.25, k, 1, 1, 1).multiply(M(0, 0.45, 0)));
      out.push({ g: B.mesh(PAINT).geometry, at: [0, 1.13, 3.36], axis: 'z' });
    } else if (s.model === 'ulm') pusher(-1.62, 1.2, 0.8);
    else if (s.model === 'autogire') {
      pusher(-2.55, 1.15, 0.7);
      for (let i = 0; i < 2; i++) put(B, new THREE.BoxGeometry(0.2, 0.035, 3.7), i ? DARK : 0x5a3a2a, M(0, 0, 0, 0, i * Math.PI, 0).multiply(M(0, 0, 1.9)));
      put(B, new THREE.CylinderGeometry(0.15, 0.18, 0.14, 10), CHROME, null);
      out.push({ g: B.mesh(PAINT).geometry, at: [0, 2.82, 0.1], axis: 'y' });
    } else if (s.model === 'montgolfiere') { /* aucune pièce tournante */ }
    else {
      const n = lod >= 1 ? 4 : 2;
      for (let i = 0; i < n; i++) put(B, new THREE.BoxGeometry(0.26, 0.04, 4.4), i ? DARK : 0x5a3a2a, M(0, 0, 0, 0, i * Math.PI * 2 / n, 0).multiply(M(0, 0, 2.3)));
      put(B, new THREE.CylinderGeometry(0.18, 0.22, 0.18, 10), CHROME, null);
      out.push({ g: B.mesh(PAINT).geometry, at: [0, 2.8, 0.3], axis: 'y' });
      const T = new LY.Builder();
      for (const k of [0, Math.PI]) put(T, new THREE.BoxGeometry(0.03, 0.62, 0.1), DARK, M(0, 0, 0, k, 0, 0).multiply(M(0, 0.32, 0)));
      out.push({ g: T.mesh(PAINT).geometry, at: [0.14, 2.05, -4.4], axis: 'x' });
    }
    return out;
  }

  // registre des modèles d'aéronefs ajoutés par aviation.js (16 sexies ter) + outils de modelage partagés
  LY.AERO = { build: {}, spin: {} };
  const kit = () => ({ THREE, M, put, rod, ell, tube, fin, slab, G: XG, SENT, DARK, GLASS, TRIM, CHROME, HEAD, TAILC, AMBER, PAINT, lod: lodN });
  const TPL = {};
  function template(s, lod) {
    const key = s.id + ':' + lod; if (TPL[key]) return TPL[key];
    const B = new LY.Builder(), Gl = new LY.Builder();
    XG = new LY.Builder(); XA = { att: [], plates: [] };
    const r = LY.AERO.build[s.model] ? LY.AERO.build[s.model](s, B, Gl, lod, kit(), s.model) : s.model === 'avion' || s.model === 'hydravion' ? planeAvion(s, B, Gl, lod) : s.model === 'ulm' ? planeUlm(s, B, Gl, lod)
      : s.model === 'autogire' ? heliAutogire(s, B, Gl, lod) : s.model === 'montgolfiere' ? balloon(s, B, Gl, lod) : s.model === 'helico' ? heliColibri(s, B, Gl, lod)
      : (s.id === 'sportive' || s.model === 'sportive') ? carSportive(s, B, Gl, lod)
      : (s.id === 'volante' || s.model === 'volante') ? carVolante(s, B, Gl, lod)
        : s.kind === 'car' ? carCitadine(s, B, Gl, lod) : s.bike ? bikeStyled(s, B, Gl, lod) : bikeMoto(s, B, Gl, lod);
    const G = XG, X = XA, att = [], plates = []; XG = XA = null;
    const shell = X.att.length || X.plates.length ? B.mesh(PAINT) : null; // caisse seule, pour poser les accessoires
    if (shell) { for (const a of X.att) addAtt(B, shell, a, lod, att); for (const q of X.plates) { const p = placePlate(shell, q); if (p) plates.push(p); } }
    const bg = B.mesh(PAINT).geometry, c = bg.attributes.color.array, sent = [];
    for (let i = 0; i < c.length; i += 3)
      if (Math.abs(c[i] - SENT.r) < 0.002 && Math.abs(c[i + 1] - SENT.g) < 0.002 && Math.abs(c[i + 2] - SENT.b) < 0.002) sent.push(i);
    return (TPL[key] = { bg, sent, glow: Gl.mesh(GLOW).geometry, thrusters: r.thrusters, trails: r.trails, spin: s.air ? spinner(s, lod) : [],
      glass: G.p.length ? G.mesh(GLASS_P).geometry : null, att, plates, shell: shell && shell.geometry, marks: r.marks || [], pilotFeet: r.pilotFeet || null });
  }

  function buildModel(s) {
    const root = new THREE.Group(), tilt = new THREE.Group(), seat = new THREE.Group();
    root.add(tilt); tilt.add(seat);
    const lod = lodN(), T = template(s, lod), L = s.len / 2;
    // carrosserie : attributs partagés, couleurs propres à l'instance (peinture repérable par progression.paint)
    const g = new THREE.BufferGeometry(), col = T.bg.attributes.color.array.slice(), pc = new THREE.Color(s.color);
    for (const i of T.sent) { col[i] = pc.r; col[i + 1] = pc.g; col[i + 2] = pc.b; }
    g.setAttribute('position', T.bg.attributes.position); g.setAttribute('normal', T.bg.attributes.normal);
    g.setAttribute('uv', T.bg.attributes.uv); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.boundingSphere = T.bg.boundingSphere;
    const thrusters = T.thrusters.map((t) => t.slice());
    const body = new THREE.Mesh(g, PAINT); body.castShadow = true; body.receiveShadow = true;
    usedPaint.push(body); if (PAINT_ENV.envMap) body.material = PAINT_ENV;
    if (!s.air) { // halos au sol et lueur rouge des feux arrière
      const hl = new THREE.Mesh(new THREE.PlaneGeometry(s.kind === 'bike' ? 3 : 6, 14), HEAD_POOL);
      hl.rotation.x = -Math.PI / 2; hl.position.set(0, 0.04, L + 7); hl.renderOrder = 2; root.add(hl);
      const tl = new THREE.Mesh(new THREE.PlaneGeometry(s.wid + 1.2, 2.2), TAIL_POOL);
      tl.rotation.x = -Math.PI / 2; tl.position.set(0, 0.035, -L - 0.9); tl.renderOrder = 2; root.add(tl);
      const tg = new THREE.Mesh(new THREE.PlaneGeometry(s.kind === 'bike' ? 0.5 : s.wid * 1.2, 0.5), TAIL_GLOW);
      tg.position.set(0, s.kind === 'bike' ? 0.88 : 0.7, -L - 0.08); tg.rotation.y = Math.PI; tilt.add(tg);
    }
    const glow = new THREE.Mesh(T.glow, GLOW);
    tilt.add(body, glow);
    let glass = null;
    if (T.glass) { // vitrage translucide, dessiné après la caisse (habitacle visible au travers)
      glass = new THREE.Mesh(T.glass, PAINT_ENV.envMap ? GLASS_E : GLASS_P); glass.renderOrder = 1; glass.castShadow = true;
      usedGlass.push(glass); tilt.add(glass);
    }
    for (const q of T.plates) { const o = new THREE.Mesh(plateG, PLATE_M); o.position.set(...q.p); if (q.d < 0) o.rotation.y = Math.PI; o.name = 'plaque'; tilt.add(o); }
    // traînées des feux (Haut/Ultra) : purement visuelles, pilotées par la vitesse dans sync()
    const trails = lod >= 2 ? T.trails.map(([x, y, z]) => { const t = new THREE.Mesh(trailG, TRAIL); t.position.set(x, y, z); t.visible = false; t.renderOrder = 3; tilt.add(t); return t; }) : [];
    // roues : pivot (repli pour le vol) → direction → rotation
    const wg = wheelGeom(s.wheelR, s.kind === 'bike' ? 0.16 : 0.24, lod), wheels = [];
    const pos = s.gear || (s.kind === 'bike'
      ? [[0, s.wheelbase / 2, true], [0, -s.wheelbase / 2, false]]
      : [[-s.track / 2, s.wheelbase / 2, true], [s.track / 2, s.wheelbase / 2, true], [-s.track / 2, -s.wheelbase / 2, false], [s.track / 2, -s.wheelbase / 2, false]]);
    for (const [x, z, front] of pos) {
      const pivot = new THREE.Group(), steer = new THREE.Group(), spin = new THREE.Mesh(wg, PAINT);
      pivot.position.set(x, s.wheelR, z); spin.castShadow = true;
      if (x > 0) spin.rotation.y = Math.PI; // disque de frein toujours côté intérieur
      pivot.add(steer); steer.add(spin); tilt.add(pivot);
      wheels.push({ pivot, steer, spin, front, side: Math.sign(x) });
    }
    // flammes du boost (= futures tuyères)
    const flames = thrusters.map(([x, y, z, down]) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.userData.down = !!down; if (down) g.rotation.x = -Math.PI / 2;
      const o = new THREE.Mesh(flameG, FLAME_O), i = new THREE.Mesh(flameG, FLAME_I);
      i.scale.set(0.5, 0.5, 0.7); g.add(o, i); g.visible = false; tilt.add(g); return g;
    });
    seat.position.set(0, -0.12, s.kind === 'bike' ? -0.34 : -0.3);
    const props = T.spin.map((p) => { const o = new THREE.Mesh(p.g, p.blur ? BLUR : PAINT); o.position.set(...p.at); o.castShadow = !p.blur; if (p.blur) { o.renderOrder = 4; o.visible = false; } tilt.add(o); return { o, axis: p.axis, k: p.k || 1, blur: !!p.blur, fix: !!p.fix }; });
    for (const q of T.marks) { // immatriculation (texture partagée par texte) sur le fuselage / la queue
      const o = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.h), markMat(q.t, q.c)); o.position.set(...q.p); o.rotation.set(q.rx || 0, q.ry || 0, q.rz || 0); o.renderOrder = 2; tilt.add(o);
    }
    let refl = null;
    if (s.flight && s.flight.float) { // reflet sur l'eau : copie miroir de la caisse, translucide
      refl = new THREE.Mesh(g, REFL); refl.scale.y = -1; refl.renderOrder = 3; tilt.add(refl);
    }
    return { root, tilt, seat, wheels, flames, thrusters, body, glass, trails, props, refl, pilotFeet: T.pilotFeet };
  }

  /* ---------- Véhicule ---------- */
  /* Voitures au sol : carrosserie Sculta (models/city/voiture_<id>.glb) à la place du modèle code, une fois les GLB chargés.
     Le modèle code reste en mémoire (gabarit, accessoires, contrôles e2e) mais n'est plus affiché. */
  function glbSkin(v) {
    const s = v.spec, m = v.m, G = LY.Glb; m.glbTried = true;
    if (s.kind !== 'car' || s.flight || s.model || !G.models['voiture_' + s.id]) return;
    const name = G.car(s.id, lodN() >= 2 ? 0 : 1), M = G.models[name]; if (!M) return;
    const bb = new THREE.Box3(); for (const p of M.parts) { p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox); }
    const g = G.place(name, [{ x: 0, z: 0, col: v._painted == null ? s.color : v._painted }], { shiny: true });
    g.rotation.y = -Math.PI / 2; g.scale.setScalar(s.len / (bb.max.x - bb.min.x)); g.name = 'carrosserie';
    const hide = new Set([m.body, m.glass].concat(m.wheels.map((w) => w.spin))); m.tilt.children.forEach((o) => { if (o.isMesh && (hide.has(o) || o.name === 'plaque' || o.material === GLOW)) o.visible = false; });
    m.tilt.add(g); m.glb = g;
    g.traverse((o) => { if (o.isInstancedMesh && o.instanceColor) m.glbTint = o; });
  }
  LY.glbPaint = function (v, col) { const t = v.m && v.m.glbTint; if (t) { t.setColorAt(0, new THREE.Color(col == null ? v.spec.color : col)); t.instanceColor.needsUpdate = true; } };

  class Vehicle {
    constructor(id, x, y, z, yaw, scene) {
      const s = (this.spec = Object.assign({ id }, LY.VEHICLES[id]));
      this.id = id; this.pos = new V3(x, y, z); this.vel = new V3(); this.yaw = yaw; this.yawRate = 0;
      this.mode = 'ground'; this.driver = null; this.steerS = 0; this.ground = true;
      this.boostE = 1; this.boosting = false; this.slip = 0; this.impact = 0;
      this.pitch = 0; this.roll = 0; this.fold = 0; this.prevVf = 0; this.accS = 0; this.spin = 0; this.dy = y; this.alt = 0; this.rpm = 0; this.airT = 0; this.rot = 0;
      this.m = buildModel(s); scene.add(this.m.root); this.scene = scene;
      if (s.flight) { // ombre portée simple : repère de hauteur, même quand les ombres sont coupées
        this.blob = new THREE.Mesh(new THREE.CircleGeometry(1, 20), BLOB); this.blob.rotation.x = -Math.PI / 2; this.blob.renderOrder = 2; this.blob.visible = false; scene.add(this.blob);
      }
      this.col = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0, on: true, tag: 'veh', veh: this };
      this.r = s.kind === 'bike' ? 0.4 : s.wid / 2;
      this.offs = s.kind === 'bike' ? [-0.62, 0.62] : [-(s.len / 2 - this.r), 0, s.len / 2 - this.r];
      this.updateCol(); this.sync(0.016, null); Vehicle.ALL.push(this);
    }
    get speed() { return this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw); }
    set speed(v) { /* lecture seule (compat.) */ }
    get kmh() { return Math.round(Math.abs(this.speed) * 3.6); }
    setMode(m) { // 'air' seulement si la fiche sait voler
      if (m === 'air' && !this.spec.flight) return false;
      this.mode = m; this.ground = m === 'ground'; return true;
    }
    teleport(x, y, z, yaw) { this.pos.set(x, y, z); this.dy = y; this.vel.set(0, 0, 0); this.yaw = yaw; this.yawRate = 0; this.mode = 'ground'; this.ground = true; this.alt = 0; this.updateCol(); }
    updateCol() {
      const s = this.spec, sy = Math.abs(Math.sin(this.yaw)), cy = Math.abs(Math.cos(this.yaw));
      const ex = sy * s.len / 2 + cy * s.wid / 2, ez = cy * s.len / 2 + sy * s.wid / 2, c = this.col;
      c.x0 = this.pos.x - ex; c.x1 = this.pos.x + ex; c.z0 = this.pos.z - ez; c.z1 = this.pos.z + ez;
      c.y0 = this.pos.y + 0.05; c.y1 = this.pos.y + s.hgt;
    }

    step(dt, inp, sys) {
      const k = Math.abs(inp.steer) > Math.abs(this.steerS) ? 7 : 11;
      this.steerS += (inp.steer - this.steerS) * (1 - Math.exp(-k * dt));
      const near = sys.near(this);
      const F = this.spec.flight;
      if (F && this.mode === 'ground' && inp.lift > 0.5 && sys.canFly !== false && (!F.vr || this.speed > F.vr)) { this.setMode('air'); this.airT = 0; } // décollage (l'avion doit avoir sa vitesse)
      this.rpm += ((inp === IDLE ? 0 : this.mode === 'air' ? 1 : 0.55 + 0.45 * Math.abs(inp.throttle)) - this.rpm) * (1 - Math.exp(-1.5 * dt));
      const n = Math.max(1, Math.ceil(dt / SUB)), h = dt / n;
      this.impact = 0;
      for (let i = 0; i < n; i++) {
        if (this.mode === 'air') (F.plane ? this.planeStep(h, inp, near, sys) : this.airStep(h, inp, near, sys)); else this.groundStep(h, inp, near, sys);
      }
      if (this.boosting) this.boostE = Math.max(0, this.boostE - 0.3 * dt);
      else this.boostE = Math.min(1, this.boostE + 0.09 * dt);
      if (this.pos.y < sys.W.waterY - 0.8 && sys.onSplash) sys.onSplash(this);
      this.updateCol();
      this.sync(dt, near, sys);
    }

    // sol sous l'appareil : un hydravion flotte sur l'eau (niveau de la baie)
    gAt(sys, x, z, ymax, near) {
      const g = sys.groundAt(x, z, ymax, near), F = this.spec.flight;
      return F && F.float ? Math.max(g, sys.W.waterY + 0.05) : g;
    }

    // Décompose la vitesse dans le repère du véhicule (avant f, droite r)
    groundStep(h, inp, near, sys) {
      const s = this.spec, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      const fx = sy, fz = cy, rx = -cy, rz = sy;
      let vf = this.vel.x * fx + this.vel.z * fz, vl = this.vel.x * rx + this.vel.z * rz;
      const thr = inp.throttle;
      const boosting = inp.boost && this.boostE > 0.02 && thr > 0.1 && this.ground;
      this.boosting = boosting;
      // roue arrière (motos à roues) : touche dédiée, ou boost à basse vitesse
      this.wheelOn = s.kind === 'bike' && !s.hover && this.ground && thr > 0.3 && vf > 2 && (!!inp.wheelie || (boosting && vf < s.maxSpeed * 0.55));
      const vmax = s.maxSpeed * (boosting ? s.boost : 1) * (LY.region ? LY.region.speedMul(this.pos.x, this.pos.z) : 1);
      if (this.ground) {
        if (thr > 0.05) {
          if (vf < -0.5) vf += s.brake * thr * h;
          else vf += s.accel * (boosting ? 1.7 : 1) * thr * Math.min(1, Math.max(0, 1 - vf / vmax) * 2.2) * h;
        } else if (thr < -0.05) {
          if (vf > 0.5) vf -= s.brake * -thr * h;
          else if (vf > -s.reverse) vf -= s.accel * 0.6 * -thr * h;
        } else vf -= Math.sign(vf) * Math.min(Math.abs(vf), 2.4 * h); // roue libre
        if (vf > vmax) vf -= (vf - vmax) * 1.5 * h;
        vf -= vf * Math.abs(vf) * 0.0008 * h;
        if (inp.hand) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 6.5 * h);
        vl *= Math.exp(-(inp.hand ? s.drift : s.grip) * h);
        const sp = Math.abs(vf);
        const kk = Math.min(1, sp / 5) * (1 - 0.5 * Math.min(1, sp / (s.maxSpeed * 1.2)));
        const target = -this.steerS * s.steer * kk * (vf < -0.3 ? -1 : 1) * (inp.hand ? 1.4 : 1) * (1 - 1.3 * (this.wheel || 0));
        this.yawRate += (target - this.yawRate) * (1 - Math.exp(-10 * h));
      } else this.yawRate *= Math.exp(-1.5 * h);
      this.yaw += this.yawRate * h;
      this.vel.x = fx * vf + rx * vl; this.vel.z = fz * vf + rz * vl;
      this.slip = this.ground ? Math.abs(vl) : 0;
      // vertical
      this.vel.y -= GRAV * h;
      this.pos.addScaledVector(this.vel, h);
      this.collide(near, STEP);
      const g = this.gAt(sys, this.pos.x, this.pos.z, this.pos.y + STEP, near);
      if (this.pos.y <= g) {
        if (this.vel.y < -7) this.impact = Math.max(this.impact, -this.vel.y * 0.5);
        this.pos.y = g; this.vel.y = 0;
      }
      this.ground = this.pos.y - g < 0.22;
    }

    // Vol arcade (pour les voitures volantes) : maintien d'altitude, montée/descente, virage incliné.
    airStep(h, inp, near, sys) {
      const F = this.spec.flight, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      const fx = sy, fz = cy, rx = -cy, rz = sy;
      let vf = this.vel.x * fx + this.vel.z * fz, vl = this.vel.x * rx + this.vel.z * rz;
      const boosting = inp.boost && this.boostE > 0.02 && inp.throttle > 0.1;
      this.boosting = boosting;
      const vmax = F.maxSpeed * (boosting ? this.spec.boost : 1);
      vf += F.accel * inp.throttle * (boosting ? 1.6 : 1) * h;
      vf = clamp(vf - vf * (Math.abs(inp.throttle) < 0.05 ? 0.9 : 0.35) * h, -F.maxSpeed * 0.3, vmax); // lâcher les gaz = vol stationnaire
      vl *= Math.exp(-F.grip * h);
      this.yawRate += (-this.steerS * F.turn - this.yawRate) * (1 - Math.exp(-4 * h));
      this.yaw += this.yawRate * h;
      this.vel.x = fx * vf + rx * vl; this.vel.z = fz * vf + rz * vl;
      this.vel.y += (inp.lift * F.climb - this.vel.y) * (1 - Math.exp(-3 * h));
      this.pos.addScaledVector(this.vel, h);
      this.collide(near, 0);
      const g = this.gAt(sys, this.pos.x, this.pos.z, this.pos.y + 0.5, near);
      if (this.pos.y < g + F.hover) { this.pos.y += (g + F.hover - this.pos.y) * (1 - Math.exp(-8 * h)); this.vel.y = Math.max(0, this.vel.y); }
      this.alt = this.pos.y - g;
      if (this.pos.y > F.maxAlt) { this.pos.y = F.maxAlt; this.vel.y = Math.min(0, this.vel.y); }
      this.slip = 0;
      if (inp.lift < -0.5 && this.pos.y - g < F.hover + 0.3 && Math.abs(vf) < 8) this.setMode('ground');
    }

    // Avion : pas de vol stationnaire, vitesse mini, les gaz règlent la vitesse ; se pose roues en avant
    planeStep(h, inp, near, sys) {
      const F = this.spec.flight, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      const fx = sy, fz = cy, rx = -cy, rz = sy;
      let vf = this.vel.x * fx + this.vel.z * fz, vl = this.vel.x * rx + this.vel.z * rz;
      const boosting = inp.boost && this.boostE > 0.02 && inp.throttle > 0.1;
      this.boosting = boosting; this.airT += h;
      const vmax = F.maxSpeed * (boosting ? this.spec.boost : 1);
      vf += F.accel * inp.throttle * (boosting ? 1.6 : 1) * h - (vf - F.vmin) * 0.05 * h;
      vf = clamp(vf, F.vmin, vmax);
      vl *= Math.exp(-F.grip * h);
      this.yawRate += (-this.steerS * F.turn - this.yawRate) * (1 - Math.exp(-3 * h));
      this.yaw += this.yawRate * h;
      this.vel.x = fx * vf + rx * vl; this.vel.z = fz * vf + rz * vl;
      const sink = inp === IDLE ? -3 : 0; // sans pilote, il plane vers le sol
      this.vel.y += (inp.lift * F.climb + sink - this.vel.y) * (1 - Math.exp(-2.5 * h));
      this.pos.addScaledVector(this.vel, h);
      this.collide(near, 0.3);
      const g = this.gAt(sys, this.pos.x, this.pos.z, this.pos.y + 0.5, near);
      this.alt = this.pos.y - g;
      if (this.pos.y > F.maxAlt) { this.pos.y = F.maxAlt; this.vel.y = Math.min(0, this.vel.y); }
      this.slip = 0;
      if (this.pos.y <= g && this.airT > 0.8) { // toucher des roues
        if (this.vel.y < -7) this.impact = Math.max(this.impact, -this.vel.y * 0.6);
        this.pos.y = g; this.vel.y = 0; this.setMode('ground');
      } else if (this.pos.y < g) { this.pos.y = g; this.vel.y = Math.max(0, this.vel.y); }
    }

    // Cercles le long du véhicule contre les boîtes (décor + autres véhicules)
    collide(near, step) {
      const s = this.spec, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), r = this.r;
      const ylo = this.pos.y + step, yhi = this.pos.y + s.hgt;
      const wing = s.kind === 'plane' && this.mode !== 'ground' ? s.len * 0.62 : 0; // envergure : bouts d'ailes
      const pts = wing ? [...this.offs.map(o => [o, 0]), [0.5, -wing], [0.5, wing]] : this.offs.map(o => [o, 0]);
      for (let it = 0; it < 2; it++) for (const [o, lat] of pts) {
        let cx = this.pos.x + sy * o - cy * lat, cz = this.pos.z + cy * o + sy * lat;
        for (const b of near) {
          if (!b.on || b === this.col || b.y1 <= ylo || b.y0 >= yhi) continue;
          const px = clamp(cx, b.x0, b.x1), pz = clamp(cz, b.z0, b.z1);
          let nx = cx - px, nz = cz - pz, pen;
          const d2 = nx * nx + nz * nz;
          if (d2 >= r * r) continue;
          if (d2 > 1e-8) { const d = Math.sqrt(d2); nx /= d; nz /= d; pen = r - d; }
          else {
            const p = [cx - b.x0, b.x1 - cx, cz - b.z0, b.z1 - cz], m = Math.min(...p);
            nx = m === p[0] ? -1 : m === p[1] ? 1 : 0; nz = nx ? 0 : m === p[2] ? -1 : 1; pen = m + r;
          }
          const vn = this.vel.x * nx + this.vel.z * nz;
          if (b.veh) { // autre véhicule : on se partage la poussée et l'élan
            const ov = b.veh, rv = vn - (ov.vel.x * nx + ov.vel.z * nz);
            this.pos.x += nx * pen * 0.5; this.pos.z += nz * pen * 0.5;
            ov.pos.x -= nx * pen * 0.5; ov.pos.z -= nz * pen * 0.5;
            if (rv < 0) {
              const J = -rv * 0.6;
              this.vel.x += nx * J; this.vel.z += nz * J; ov.vel.x -= nx * J; ov.vel.z -= nz * J;
              this.impact = Math.max(this.impact, -rv);
            }
            ov.updateCol();
          } else {
            this.pos.x += nx * pen; this.pos.z += nz * pen;
            if (vn < 0) {
              this.vel.x -= nx * vn * 1.3; this.vel.z -= nz * vn * 1.3;
              this.vel.x *= 0.985; this.vel.z *= 0.985;
              this.yawRate = clamp(this.yawRate + o * (cy * nx - sy * nz) * -vn * 0.09, -4, 4);
              this.impact = Math.max(this.impact, -vn);
            }
          }
          cx += nx * pen; cz += nz * pen;
        }
      }
    }

    // Pose du modèle : assiette, roulis/inclinaison, roues, flammes
    sync(dt, near, sys) {
      const s = this.spec, m = this.m, vf = this.speed;
      if (!m.glbTried && LY.Glb && LY.Glb.ready) glbSkin(this);
      this.dy += (this.pos.y - this.dy) * (this.pos.y < this.dy - 0.5 ? 1 : 1 - Math.exp(-dt * 22));
      m.root.position.set(this.pos.x, this.dy, this.pos.z);
      m.root.rotation.y = this.yaw;
      const acc = (vf - this.prevVf) / Math.max(dt, 1e-3); this.prevVf = vf;
      this.accS += (acc - this.accS) * (1 - Math.exp(-dt * 6));
      let slope = 0;
      if (sys && near && this.mode === 'ground') {
        const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), hb = s.wheelbase / 2, ym = this.pos.y + STEP;
        const gf = this.gAt(sys, this.pos.x + sy * hb, this.pos.z + cy * hb, ym, near);
        const gr = this.gAt(sys, this.pos.x - sy * hb, this.pos.z - cy * hb, ym, near);
        slope = Math.atan2(clamp(gf - gr, -0.4, 0.4), s.wheelbase);
      }
      let pitchT = -slope - clamp(this.accS * 0.005, -0.06, 0.05);
      let rollT;
      if (this.mode === 'air') { rollT = clamp(-vf * this.yawRate / GRAV, -0.6, 0.6); pitchT = s.kind === 'heli' ? clamp(vf * 0.007, -0.15, 0.25) : -this.vel.y * 0.02; }
      else if (s.kind === 'bike') {
        rollT = clamp(-vf * this.yawRate / GRAV, -0.75, 0.75);
        // roue arrière : la moto pivote sur le pneu arrière (le groupe d'assiette remonte d'autant)
        this.wheel = (this.wheel || 0) + (((this.wheelOn && this.mode === 'ground') ? 0.42 : 0) - (this.wheel || 0)) * (1 - Math.exp(-dt * (this.wheelOn ? 3 : 5)));
        if (this.wheel > 0.22) { this.wheelT = (this.wheelT || 0) + dt; this.wheelTot = (this.wheelTot || 0) + dt; } else this.wheelT = 0;
        pitchT -= this.wheel;
      }
      else rollT = clamp(vf * this.yawRate * 0.012, -0.08, 0.08);
      const k = 1 - Math.exp(-dt * 8);
      this.pitch += (pitchT - this.pitch) * k; this.roll += (rollT - this.roll) * k;
      m.tilt.rotation.set(this.pitch, 0, this.roll);
      if (s.kind === 'bike') { // pivot sur la roue arrière ; la Sirocco flotte et respire sur son coussin
        this.bob = (this.bob || 0) + dt;
        m.tilt.position.y = s.hover ? s.hover + Math.sin(this.bob * 2.4) * 0.05 : (s.wheelbase / 2) * Math.sin(this.wheel || 0);
      }
      this.fold += ((this.mode === 'air' && !s.air ? 1 : 0) - this.fold) * (1 - Math.exp(-dt * 3));
      this.spin += (vf * dt) / s.wheelR;
      for (const w of m.wheels) {
        w.spin.rotation.x = this.spin;
        w.steer.rotation.y = w.front ? -this.steerS * (s.kind === 'bike' ? 0.35 : 0.5) : 0;
        w.pivot.rotation.z = this.fold * w.side * Math.PI / 2;
        if (s.flight) w.pivot.position.y = s.wheelR + this.fold * 0.4;
      }
      for (const f of m.flames) {
        const dn = f.userData.down;
        f.visible = dn ? this.mode === 'air' : this.boosting || this.mode === 'air';
        if (f.visible) { const l = (dn ? 0.5 + Math.abs(this.vel.y) * 0.05 : this.boosting ? 0.9 : 0.35) * (0.8 + Math.random() * 0.4); f.scale.set(1, 1, l); }
      }
      if (m.props.length) { // hélice / rotors : la vitesse suit le régime moteur
        this.rot += this.rpm * dt * (s.spinK || (s.model === 'avion' ? 55 : 28));
        for (const p of m.props) { if (p.blur) { p.o.visible = this.rpm > 0.4; continue; }
          p.o.rotation[p.axis] = (p.axis === 'x' ? this.rot * 2.5 : this.rot) * p.k; }
      }
      if (m.trails) { const sp = Math.abs(this.speed || 0); // traînées des feux (visuel pur)
        for (const t of m.trails) { t.visible = sp > 18; if (t.visible) t.scale.z = Math.min(6, (sp - 18) * 0.25); } }
      if (m.refl) m.refl.visible = this.alt < 6;
      if (this.blob) {
        const up = this.mode === 'air' && sys && near;
        this.blob.visible = !!up;
        if (up) {
          const gy = this.gAt(sys, this.pos.x, this.pos.z, this.pos.y + 0.5, near), h = Math.max(0, this.pos.y - gy);
          this.alt = h; this.blob.position.set(this.pos.x, gy + 0.06, this.pos.z); this.blob.rotation.z = -this.yaw;
          this.blob.scale.set(s.wid * 0.75, s.len * 0.62, 1); this.blob.material.opacity = 0.4 * Math.max(0, 1 - h / 60);
        }
      }
    }
  }

  /* ---------- Parc de véhicules ---------- */
  const IDLE = { throttle: 0, steer: 0, hand: true, boost: false, lift: 0 };
  /* Fiches des autres silhouettes de la rue (lot 7d) : une voiture prise dans la rue se conduit avec son vrai modèle GLB.
     [nom, longueur, largeur, hauteur, empattement, rayon de roue, accélération, vitesse max, adhérence] */
  const RUE = {
    berline: ['Berline Astrée', 4.86, 1.86, 1.47, 2.85, 0.33, 12, 40, 9.4], suv: ['SUV Vagabond', 4.78, 1.94, 1.72, 2.8, 0.38, 11, 37, 8.8],
    utilitaire: ['Utilitaire Porteur', 5.31, 1.96, 2.12, 3.1, 0.34, 8.5, 31, 8], taxi: ['Taxi de Solène', 4.82, 1.86, 1.6, 2.85, 0.33, 12, 40, 9.4],
    electrique: ['Électrique Onde', 4.76, 1.92, 1.6, 2.9, 0.36, 15, 42, 9.6], suv_compact: ['Compact Pico', 4.26, 1.8, 1.6, 2.64, 0.36, 11, 35, 9],
    suv_luxe: ['Grand Domaine', 5.15, 2, 1.89, 3, 0.43, 13, 42, 8.8], tout_terrain: ['Tout-terrain Falaise', 4.92, 2, 2.04, 2.7, 0.44, 11, 34, 8.6],
    pickup: ['Pick-up Rancho', 5.43, 1.9, 1.84, 3.08, 0.4, 11, 36, 8.4], supercar: ['Fulgurante V10', 4.79, 2.1, 1.17, 2.78, 0.36, 19, 62, 11.5],
    gt: ['Aurèle Grand Tourisme', 4.75, 1.98, 1.31, 2.8, 0.37, 17, 57, 11], berline_luxe: ['Berline Impériale', 5.39, 1.94, 1.52, 3.2, 0.38, 14, 46, 9.6],
    coupe: ['Coupé Vesper', 4.88, 1.9, 1.4, 2.86, 0.37, 16, 52, 10.6], cabriolet: ['Roadster Cigale', 3.95, 1.82, 1.13, 2.31, 0.32, 13, 43, 10.2]
  };
  for (const id in RUE) { const [name, len, wid, hgt, wheelbase, wheelR, accel, maxSpeed, grip] = RUE[id];
    LY.VEHICLES[id] = { name, kind: 'car', color: 0xb8b4ae, len, wid, hgt, wheelbase, track: wid - 0.26, wheelR, accel, maxSpeed, reverse: 8, brake: 26 + (accel - 11) * 0.8, grip, drift: 2.3, steer: 2.25, boost: 1.35, camDist: 2.8 + len * 0.95, camH: 0.75 + hgt * 0.52, flight: null }; }

  LY.makeVehicles = function (scene, W) {
    const list = [];
    const sys = {
      W, list, onSplash: null,
      add(id, x, y, z, yaw) { const v = new Vehicle(id, x, y, z, yaw, scene); list.push(v); return v; },
      drop(v) { const i = list.indexOf(v), j = Vehicle.ALL.indexOf(v); if (i >= 0) list.splice(i, 1); if (j >= 0) Vehicle.ALL.splice(j, 1); scene.remove(v.m.root); if (v.blob) scene.remove(v.blob); },
      near(v) {
        const set = W.near(v.pos.x, v.pos.z, v.spec.len + 3 + v.vel.length() * 0.06);
        for (const o of list) if (o !== v) set.add(o.col);
        return set;
      },
      groundAt(x, z, ymax, near) {
        const RG = LY.region;
        let g = RG && RG.on && !RG.inOld(x, z) ? Math.max(RG.h(x, z), -50) : z < W.quayZ + 0.6 ? 0.01 : -50;
        if (RG && RG.on && LY.solRue) g = LY.solRue(x, z, ymax, g);
        for (const b of near) {
          if (!b.on || b.veh || b.y1 > ymax) continue;
          if (x > b.x0 - 0.1 && x < b.x1 + 0.1 && z > b.z0 - 0.1 && z < b.z1 + 0.1 && b.y1 > g) g = b.y1;
        }
        return g;
      },
      step(dt, input, driven) {
        for (const v of list) {
          if (v.ai) continue; // piloté par la circulation (life.js)
          const idle = v !== driven;
          if (idle && v.mode === 'ground' && v.ground && v.vel.lengthSq() < 0.01 && Math.abs(v.yawRate) < 0.01) continue; // au repos
          v.step(dt, idle ? IDLE : input, sys);
        }
      }
    };
    return sys;
  };
  /* Appuis du pilote selon le modèle de moto, dans le repère d'inclinaison (tilt) :
     dessus de selle [y, z], poignées [x, y, z], repose-pieds [x, y, z]. Mêmes cotes que les modèles ci-dessus. */
  LY.bikeFit = function (s) {
    if (!s || s.kind !== 'bike') return null;
    const st = s.bike, R = s.wheelR, zf = s.wheelbase / 2;
    if (!st) return { seat: [0.92, -0.42], bar: [0.3, 1.05, 0.42], peg: [0.26, 0.5, -0.04] };
    if (st === 'hover') return { seat: [0.92, -0.32], bar: [0.27, 1.0, 0.45], peg: [0.32, 0.56, 0.02] };
    const tall = st === 'trail' || st === 'cross' ? 0.14 : st === 'scooter' ? -0.2 : 0, y0 = R + 0.13 + tall;
    const hy = st === 'scooter' ? 0.9 : st === 'sport' ? 0.92 + tall : 1.0 + tall, hz = zf - 0.24;
    const grip = (y, z, w, rise) => [w * 0.85, y + rise * 0.85, z - 0.035];
    if (st === 'roadster') return { seat: [y0 + 0.465, -0.38], bar: grip(hy + 0.02, hz - 0.02, 0.36, 0.05), peg: [0.25, y0 + 0.02, -0.06] };
    if (st === 'sport') return { seat: [y0 + 0.47, -0.42], bar: [0.25, hy - 0.04, hz - 0.06], peg: [0.24, y0 + 0.08, -0.22] };
    if (st === 'trail') return { seat: [y0 + 0.46, -0.4], bar: grip(hy + 0.06, hz - 0.04, 0.38, 0.04), peg: [0.25, y0 + 0.0, -0.06] };
    if (st === 'scooter') return { seat: [R + 0.52, -0.32], bar: [0.23, hy, hz - 0.02], peg: [0.12, R + 0.14, 0.06] };
    return { seat: [y0 + 0.49, -0.36], bar: grip(hy + 0.06, hz - 0.04, 0.4, 0.06), peg: [0.25, y0 + 0.0, -0.06] }; // cross
  };
  Vehicle.ALL = []; // tous les véhicules : masqués au-delà de la distance d'affichage (G.cull)
  LY.Vehicle = Vehicle;
  LY.vehTemplate = (id, lod) => template(Object.assign({ id }, LY.VEHICLES[id]), lod); // contrôles e2e (détails rapportés)
  void wrap;
})();
