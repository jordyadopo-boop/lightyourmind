/* LY10 — boucle principale : rendu, joueur, caméra, entrées, HUD. */
(function () {
  'use strict';
  const LY = window.LY;
  const $ = (id) => document.getElementById(id);
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (isTouch) document.body.classList.add('touch');

  /* ---------- Rendu ---------- */
  const G = LY.gfx;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: G.touch ? 'default' : 'high-performance' });
  { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); G.soft = /swiftshader|llvmpipe|software/i.test(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''); }   // rendu logiciel (tests) : budget fixe
  renderer.setPixelRatio(G.pr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = G.sm > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('game').appendChild(renderer.domElement);
  let post = LY.Post(renderer, isTouch, G);
  post.setSize(innerWidth, innerHeight, renderer.getPixelRatio());

  LY.renderer = renderer;   // cuisson des images de la foule (foule.js)
  const scene = new THREE.Scene();
  scene.background = LY.FOG.clone();
  scene.fog = new THREE.FogExp2(LY.FOG, G.fog);
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, G.far);
  LY.camera = camera; // niveau de détail des personnages animés

  const hemi = new THREE.HemisphereLight(0xffb48a, 0x3a2018, 0.62), amb = new THREE.AmbientLight(0x4a2a24, 0.25);
  scene.add(hemi, amb);
  const sun = new THREE.DirectionalLight(0xffa868, 1.25); if (LY.Glb && LY.Glb.ombreLegere) LY.Glb.ombreLegere(sun, scene);
  sun.castShadow = G.sm > 0;
  let SM = G.sm || 1024;
  sun.shadow.mapSize.set(SM, SM);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 260 });
  sun.shadow.bias = -0.00015; sun.shadow.normalBias = 0.04; sun.shadow.radius = G.shr || 1; // ombres plus ou moins douces selon LY.gfx.shr
  scene.add(sun, sun.target);

  const W = LY.buildWorld(scene);
  const VS = LY.makeVehicles(scene, W);
  const REG = LY.makeRegion(scene, W); REG.init(); LY.region = REG; // monde 100 km par chunks (région.js)
  ['citadine', 'sportive', 'moto'].forEach((id, i) => { const sp = W.garage.spots[i]; VS.add(id, sp.x, 0.16, sp.z, sp.yaw); });
  let drive = null;
  const garageCars = VS.list.slice();
  // Prototype d'Exode (étape 7) : garé sur le quai, près d'Inès, utilisable une fois « Le prototype volé » terminé
  const zeph = VS.add('volante', 108, 0.16, 52, -Math.PI / 2);
  W.interactions.push({
    get x() { return zeph.pos.x; }, get z() { return zeph.pos.z; }, get y() { return zeph.pos.y; }, r: 3.4,
    get label() { return unlocked() ? 'Monter — ' + zeph.spec.name : 'Prototype d’Exode — réservé aux pilotes recrutés'; },
    act: () => { if (unlocked()) enter(zeph); else toast('Rends service à Inès (Exode) pour essayer le prototype.'); }
  });
  { // pad d'atterrissage Exode : disque cuivre au sol, lisible depuis le ciel
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
    g.strokeStyle = '#ffb347'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke();
    g.fillStyle = '#ffc86b'; g.font = '700 120px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('E', 128, 134);
    const pad = new THREE.Mesh(new THREE.CircleGeometry(6, 40), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(108, 0.05, 52); scene.add(pad);
  }
  const unlocked = () => !!(mis && mis.done.includes('proto'));
  for (const v of garageCars) W.interactions.push({
    get x() { return v.pos.x; }, get z() { return v.pos.z; }, get y() { return v.pos.y; }, r: v.spec.kind === 'bike' ? 2 : 2.9,
    label: 'Monter — ' + v.spec.name, act: () => enter(v)
  });

  /* ---------- Joueur ---------- */
  const hero = LY.makeCharacter({ top: 0xf4e2c8, pants: 0x2a201c, hair: 0x1e120c, skin: 0xb07a50 });
  scene.add(hero.root);
  const P = {
    pos: new THREE.Vector3(18, 0.16, 33.6), vy: 0, ground: true, yaw: 0, speed: 0,
    vel: new THREE.Vector2(), dancing: false, room: null
  };
  const SPAWN = P.pos.clone();
  if (W.roofAccess) { // monter / descendre du toit-terrasse
    const RA = W.roofAccess;
    const tp = (to, yaw, msg) => fade(() => { P.pos.set(to.x, to.y, to.z); P.vy = 0; P.vel.set(0, 0); cam.yaw = yaw; }, msg);
    W.interactions.push({ x: RA.ground.x, z: RA.ground.z - 0.4, r: 1.8, y: RA.ground.y, label: 'Monter sur le toit', act: () => tp(RA.roof, Math.PI, 'Tout là-haut… la ville à tes pieds.') });
    W.interactions.push({ x: RA.roof.x, z: RA.roof.z - 0.6, r: 1.6, y: RA.roof.y, label: 'Redescendre dans la rue', act: () => tp(RA.ground, 0) });
  }
  // carte d'environnement PMREM (reflets des carrosseries et des personnages) : ciel chaud + lumières de ville
  const ENV = { gold: null, night: null, cur: null };
  function buildEnv(night) {
    const es = new THREE.Scene();
    const sph = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { n: { value: night ? 1 : 0 } }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float n; varying vec3 vP; void main(){ float y = normalize(vP).y;
        vec3 top = mix(vec3(0.3,0.5,0.85), vec3(0.01,0.015,0.035), n), hor = mix(vec3(1.05,1.0,0.94), vec3(0.3,0.16,0.1), n), gnd = mix(vec3(0.22,0.2,0.18), vec3(0.04,0.03,0.025), n);
        vec3 c = y > 0. ? mix(hor, top, pow(y, 0.6)) : mix(hor, gnd, pow(-y, 0.4)); gl_FragColor = linearToOutputTexel(vec4(c, 1.)); }` }));
    es.add(sph);
    const lm = new THREE.MeshBasicMaterial({ color: night ? 0xffb060 : 0xffe0b0 });
    for (let i = 0; i < 14; i++) { // bandes lumineuses (lampadaires, vitrines)
      const b = new THREE.Mesh(new THREE.BoxGeometry(night ? 6 : 3, 0.8, 0.5), lm); const a = i / 14 * Math.PI * 2;
      b.position.set(Math.cos(a) * 30, night ? 6 + (i % 3) * 3 : 25, Math.sin(a) * 30); b.lookAt(0, b.position.y, 0); es.add(b);
    }
    const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(es, 0.02); pm.dispose();
    es.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    return rt.texture;
  }
  function useEnv(night) {
    if (!(G.env > 0)) { if (scene.environment) { scene.environment = null; LY.setCarEnv && LY.setCarEnv(null); } return; }
    const k = night ? 'night' : 'gold';
    if (!ENV[k]) ENV[k] = buildEnv(night);
    if (ENV.cur !== ENV[k]) { ENV.cur = ENV[k]; scene.environment = ENV[k]; LY.setCarEnv && LY.setCarEnv(ENV[k]); }
  }
  const life = LY.makeLife(scene, W, VS, { sun, hemi, amb, P, camera, isTouch, getDrive: () => drive });
  let mis = null;
  const arche = LY.makeArche({ scene, W, P, hero, camera, hemi, amb, sun, getCam: () => cam, getMis: () => mis });
  const ly10 = LY.makeLY10({ scene, W, P, hero, camera, hemi, amb, sun, getCam: () => cam, getMis: () => mis, VS, enter: (v) => enter(v), radioWorld: (w) => { if (radio) radio.setWorld(w); } });
  mis = LY.makeMissions({ scene, W, VS, P, getDrive: () => drive });
  const failles = LY.makeFailles({ scene, W, P, hero, camera, getMis: () => mis });
  const zones = LY.makeZones({ scene, W, P, hemi, amb, sun, getDrive: () => drive });
  const actes = LY.makeActes({ scene, W, P, getMis: () => mis, failles, zones, getDrive: () => drive });
  const ann = LY.makeAnnexes({ scene, W, P, getMis: () => mis, getDrive: () => drive });
  const ev = LY.makeEveil({ scene, W, P, camera, sun, hemi, amb, getMis: () => mis, getDrive: () => drive }); LY.eveil = ev;
  const sec = LY.makeSecondaires({ scene, W, P, getMis: () => mis, failles, zones, getDrive: () => drive, enter: (v) => enter(v), VS });
  const act = LY.makeActivites({ scene, W, P, getMis: () => mis, failles, zones, getDrive: () => drive, enter: (v) => enter(v), VS });
  const rue = LY.makeRue({ scene, W, P, life, hero, camera, VS, getMis: () => mis, getDrive: () => drive, getHour: () => (minutes / 60) % 24, getCam: () => cam, enter: (v) => enter(v), fade: (f, m) => fade(f, m) });
  const ar = LY.makeAR({ camera, P, W, getMis: () => mis, getLife: () => life, toast: (t, d) => toast(t, d), isTouch });
  const prog = LY.makeProg({ scene, W, P, VS, ly10, failles, getMis: () => mis, owned: () => garageCars.concat([zeph], sec.cars()), canUse: (v) => v !== zeph || unlocked() });
  const eau = LY.makeEau({ scene, W, P, VS, hero, life, ly10, camera, getMis: () => mis, getDrive: () => drive, enter: (v) => enter(v), toast: (m, t) => toast(m, t), fade: (f, m) => fade(f, m), isTouch });
  const avia = LY.makeAviation({ board: (v) => boardAnim(v), scene, W, P, VS, getMis: () => mis, getDrive: () => drive, enter: (v) => enter(v), toast: (m, t) => toast(m, t), fade: (f, m) => fade(f, m), isTouch });
  const banc = LY.makeBanc({ scene, W, P, hero, camera, getMis: () => mis, getDrive: () => drive, toast: (m, t) => toast(m, t), isTouch, eau });
  const trans = LY.makeTransport({ scene, W, P, getDrive: () => drive, toast: (m, t) => toast(m, t) });
  const lois = LY.makeLoisirs({ scene, W, P, avia, eau, ly10, zones, hero, camera, getCam: () => cam, getMis: () => mis, getDrive: () => drive, getHour: () => (minutes / 60) % 24, toast: (m, t) => toast(m, t), isTouch, bail: (v) => bail(v) });
  const motos = LY.makeMotos({ scene, W, P, VS, ly10, hero, getMis: () => mis, getDrive: () => drive, getHour: () => (minutes / 60) % 24, toast: (m, t) => toast(m, t), isTouch, enter: (v) => enter(v), exitVehicle: () => exitVehicle() });
  const ciel = LY.makeCiel({ scene, W, P, camera, life, avia, isTouch });
  const kart = LY.makeKarting({ scene, W, P, ly10, hero, camera, getCam: () => cam, getMis: () => mis, getDrive: () => drive, toast: (m, t) => toast(m, t), isTouch });
  const vie = LY.makeVie({ scene, W, P, ly10, zones, life, eau, hero, camera, getCam: () => cam, getHour: () => (minutes / 60) % 24, getDrive: () => drive, toast: (m, t) => toast(m, t), isTouch });
  const amours = LY.makeAmours({ scene, W, P, life, vie, hero, camera, renderer, getCam: () => cam, getHour: () => (minutes / 60) % 24, getDrive: () => drive, toast: (m, t) => toast(m, t), fade: (f, m) => fade(f, m), isTouch });
  const lensK = () => (P.room || P.ship) ? 0 : Math.min(1, (life.rain || 0) * 1.2);
  const meteo = LY.makeMeteo({ scene, camera, W, life, P, hemi, amb, sun });
  const aero = LY.makeAeronefs({ scene, W, P, camera, life });
  LY.makeRues({ scene, W });
  const rueDense = LY.RueDense ? LY.RueDense.create({   // rue dense de Solène : devantures, foule, trafic réglé par les feux
    parent: scene, camera, seed: 1717, xs: W.XS, zs: W.ZS, rw: W.RW, y: 0.16, roadY: 0, lanes: [6.3, 6.8], gap: 3.6, lane: W.RW * 0.32,
    footprints: W.footprints, feux: LY.rues ? LY.rues.feux : [], glbFeux: () => W.glbFeux, addCollider: W.addCollider, avoid: (W.lampPos || []).concat(LY.RueNuit ? LY.RueNuit.obstacles : []),
    env: () => ({ night: life.night || 0, wet: life.wet || 0, wind: life.mt ? life.mt.wind : 0 }), active: () => !P.ly10,
    otherCars: () => (life.cars || []).map(c => c.v.pos).concat(VS.list.filter((v) => !v.boat && !v.ai && v.alt < 2 && Math.hypot(v.pos.x - P.pos.x, v.pos.z - P.pos.z) < 140).map((v) => v.pos)).concat(LY.vraieVie ? LY.vraieVie.traversants() : [])   // la circulation s'arrête aussi derrière les voitures du joueur
  }) : null;
  LY.rueDense = rueDense;
  const piscine = LY.makePiscine ? LY.makePiscine({ scene, W, P, camera, renderer, sun, life, getCam: () => cam, fade: (f, m) => fade(f, m), toast: (m, t) => toast(m, t) }) : null; // terrasse-piscine de l'hôtel
  const rooftop = LY.makeRooftop ? LY.makeRooftop({ scene, W, P, camera, renderer, sun, life, getCam: () => cam, fade: (f, m) => fade(f, m), toast: (m, t) => toast(m, t) }) : null; // terrasse-rooftop de l'hôtel
  const rueNuit = LY.makeRueNuit ? LY.makeRueNuit({ scene, W, P, camera, renderer, sun, life, getCam: () => cam, fade: (f, m) => fade(f, m), toast: (m, t) => toast(m, t) }) : null;
  const loge = rueNuit && LY.makeLoge ? LY.makeLoge({ scene, W, P, camera, renderer, life, rueNuit, hero: hero.root, fade: (f, m) => fade(f, m), toast: (m, t) => toast(m, t) }) : null;
  const quart = LY.makeQuartiers({ scene, W, P, getAudio: () => ({ AC, master }) });
  const metro = LY.makeMetro({ scene, W, P, fade: (f, m) => fade(f, m), toast: (m, t) => toast(m, t), getHour: () => (minutes / 60) % 24 }); LY.metro = metro;
  const marche = LY.makeMarche({ scene, W, P, getHour: () => (minutes / 60) % 24 });
  let voyage = null;
  const R = 0.35, STEP = 0.45, HEIGHT = 1.75;

  /* ---------- Entrées ---------- */
  const keys = {};
  const cam = { yaw: Math.PI, pitch: 0.28, dist: 5, curDist: 5, idle: 0 };
  let playing = false, paused = false;
  const joy = { x: 0, y: 0, id: null, cx: 0, cy: 0 };
  let jumpReq = false, actReq = false, runTouch = false, radioReq = false, cycleReq = false, slotReq = -1;

  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && playing) { if (LY.compte.isOpen()) LY.compte.close(); else if ($('musCredits').classList.contains('on')) creditsClose(); else if (prog.isOpen()) prog.close(); else if (LY.outfit.isOpen()) LY.outfit.close(); else if (kart.arcadeOpen) kart.closeArcade(); else setPause(!paused); return; }
    keys[e.code] = true;
    if (!playing || paused) return;
    if (e.code === 'Space') { jumpReq = true; e.preventDefault(); }
    if (e.code === 'KeyE' || e.code === 'Enter') actReq = true;
    if (e.code === 'KeyR' && !e.repeat) rHold = 0.0001; // appui court : station suivante ; maintenu : roue des stations
    if (e.code === 'KeyQ' && !e.repeat && P.ly10) cycleReq = true;
    if (/^Digit[1-5]$/.test(e.code) && !e.repeat && P.ly10 && !document.body.classList.contains('choosing')) slotReq = +e.code.slice(5) - 1;
    if (e.code === 'KeyG' && !e.repeat && playing) ar.toggle();
    if (e.code === 'KeyH' && !e.repeat) LY.sfx('horn');
    if (e.code === 'KeyM' && !e.repeat && LY.bigmap && !LY.bigmap.isOpen()) setTimeout(() => LY.bigmap.show(), 0); // après l'écouteur « M ferme la carte » (même cible, ordre d'inscription)
    if (e.code === 'KeyT' && !e.repeat && playing) avia.toggleChrono();
    if (e.code === 'KeyV' && !e.repeat && !P.ly10 && !P.ship) ciel.toggleDrone();
    if (e.code === 'KeyB' && !e.repeat && drive && drive.spec.air) ciel.toggleCine();
  });
  addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'KeyR' && rHold > 0) { if (wheel.open) wheelPick(wheel.sel); else radioReq = true; rHold = 0; }
  });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  const cv = renderer.domElement;
  let drag = null;
  cv.addEventListener('mousedown', (e) => {
    if (!playing || paused || isTouch) return;
    if (document.pointerLockElement !== cv && cv.requestPointerLock) { try { cv.requestPointerLock(); } catch (_) { /* ignore */ } }
    drag = { x: e.clientX, y: e.clientY };
  });
  addEventListener('mouseup', () => { drag = null; });
  addEventListener('mousemove', (e) => {
    if (!playing || paused) return;
    let dx = 0, dy = 0;
    if (document.pointerLockElement === cv) { dx = e.movementX; dy = e.movementY; }
    else if (drag) { dx = e.clientX - drag.x; dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; }
    else return;
    (ciel.drone ? ciel.look(dx * 0.0024, dy * 0.0024) : turnCam(dx * 0.0024, dy * 0.0024));
  });
  addEventListener('wheel', (e) => { // roue ouverte : la molette choisit la station, sinon elle règle le zoom
    if (wheel.open) { e.preventDefault(); wheelMove(Math.sign(e.deltaY)); return; }
    if (e.target === cv) cam.dist = Math.min(8, Math.max(2.2, cam.dist + Math.sign(e.deltaY) * 0.5));
  }, { passive: false });
  function turnCam(dx, dy) { cam.yaw -= dx; cam.pitch = Math.min(1.15, Math.max(-0.35, cam.pitch + dy)); cam.idle = 0; }

  // Tactile : joystick à gauche, glisser à droite pour la caméra
  const joyEl = $('joy'), knob = $('joyKnob');
  const looks = {};
  addEventListener('touchstart', (e) => {
    if (!playing || paused) return;
    for (const t of e.changedTouches) {
      if (t.target.closest && t.target.closest('.tbtn, .uibtn, #choice')) continue;
      if (t.clientX < innerWidth * 0.42 && joy.id === null) {
        joy.id = t.identifier; joy.cx = t.clientX; joy.cy = t.clientY;
        joyEl.style.left = (t.clientX - 60) + 'px'; joyEl.style.top = (t.clientY - 60) + 'px'; joyEl.classList.add('on');
      } else looks[t.identifier] = { x: t.clientX, y: t.clientY };
    }
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) {
        let dx = (t.clientX - joy.cx) / 55, dy = (t.clientY - joy.cy) / 55;
        const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
        joy.x = dx; joy.y = dy; runTouch = l > 0.85;
        knob.style.transform = `translate(${dx * 42}px, ${dy * 42}px)`;
      } else if (looks[t.identifier]) {
        const L = looks[t.identifier];
        (ciel.drone ? ciel.look((t.clientX - L.x) * 0.006, (t.clientY - L.y) * 0.005) : turnCam((t.clientX - L.x) * 0.006, (t.clientY - L.y) * 0.005)); L.x = t.clientX; L.y = t.clientY;
      }
    }
    if (playing) e.preventDefault();
  }, { passive: false });
  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) { joy.id = null; joy.x = joy.y = 0; runTouch = false; knob.style.transform = ''; joyEl.classList.remove('on'); joyEl.style.left = joyEl.style.top = ''; }
      delete looks[t.identifier];
    }
  };
  addEventListener('touchend', endTouch); addEventListener('touchcancel', endTouch);
  const tb = (id, fn) => { const el = $(id); el.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false }); el.addEventListener('click', fn); };
  tb('bJump', () => { jumpReq = true; }); tb('bAct', () => { actReq = true; }); tb('bRadio', () => { if (wheel.open) wheelClose(); else wheelOpen(); }); tb('bGlove', () => { cycleReq = true; }); tb('bChrono', () => avia.toggleChrono()); tb('bAR', () => { if (playing) ar.toggle(); }); tb('bDrone', () => { if (!P.ly10 && !P.ship) ciel.toggleDrone(); });
  const held = {};
  for (const id of ['bJump', 'bBoost', 'bDown', 'bFire', 'bGaz', 'bFrein']) {
    const el = $(id), on = (v) => (e) => { e.preventDefault(); held[id] = v; el.classList.toggle('held', v); };
    el.addEventListener('touchstart', on(true), { passive: false });
    el.addEventListener('touchend', on(false)); el.addEventListener('touchcancel', on(false));
  }

  voyage = LY.makeVoyage({ scene, P, hero, camera, hemi, amb, sun, getCam: () => cam, getJoy: () => joy, held, keys, arche, ly10, isTouch });

  /* ---------- Sons (WebAudio, tout en code) ---------- */
  // bus : mainG (pause) ← master (effets) + musicBus (radio, film, musiques du monde)
  let AC = null, master = null, mainG = null, musicBus = null, score = null, beatT = 0;
  const AUD_KEY = 'ly10.audio.v1', aud = { music: 0.8, sfx: 0.8 };
  try { const a = JSON.parse(localStorage.getItem(AUD_KEY)); if (a) { if (a.music >= 0 && a.music <= 1) aud.music = a.music; if (a.sfx >= 0 && a.sfx <= 1) aud.sfx = a.sfx; } } catch (_) { /* stockage indisponible */ }
  function applyAudio() {
    if (!AC) return;
    master.gain.setTargetAtTime(0.5 * aud.sfx / 0.8, AC.currentTime, 0.05);
    musicBus.gain.setTargetAtTime(aud.music / 0.8, AC.currentTime, 0.05);
  }
  function initAudio() {
    if (AC) return;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      mainG = AC.createGain(); mainG.connect(AC.destination);
      master = AC.createGain(); master.gain.value = 0.5; master.connect(mainG);
      musicBus = AC.createGain(); musicBus.gain.value = 0.5; musicBus.connect(mainG);
    } catch (_) { AC = null; }
    if (AC) { radio = LY.makeRadio(AC, musicBus); radio.onChange = radioHud; score = LY.makeScore(AC, musicBus); applyAudio(); }
  }
  /* ---------- Roue des stations (R maintenu + molette, ou bouton ♪) ---------- */
  let rHold = 0;
  const wheel = { open: false, sel: 0, items: [] };
  function wheelOpen() {
    initAudio(); if (!radio) return;
    const list = radio.list();
    wheel.items = list.map((s, i) => ({ i, s })).concat([{ i: -1, s: null }]);
    const cur = radio.station();
    wheel.sel = cur ? wheel.items.findIndex((it) => it.s === cur) : wheel.items.length - 1;
    const ring = $('rwRing'); ring.innerHTML = '';
    const n = wheel.items.length, R = Math.max(127, Math.min(165, innerHeight / 2 - 42), n * 100 / (2 * Math.PI));
    // téléphone en paysage : roue en ellipse (plus large que haute) pour rester dans l'écran
    const ry = Math.min(R, innerHeight / 2 - 42), rx = ry < R ? Math.min(innerWidth / 2 - 46, R * 1.45) : R;
    wheel.items.forEach((it, k) => {
      const a = -Math.PI / 2 + (k / n) * Math.PI * 2, b = document.createElement('button');
      b.type = 'button'; b.dataset.k = k;
      b.style.left = (Math.cos(a) * rx).toFixed(1) + 'px'; b.style.top = (Math.sin(a) * ry).toFixed(1) + 'px';
      b.innerHTML = it.s ? `${it.s.name}<small>${it.s.tag}</small>` : 'Coupée<small>off</small>';
      const pick = (e) => { e.preventDefault(); e.stopPropagation(); wheelPick(k); };
      b.addEventListener('touchstart', pick, { passive: false }); b.addEventListener('click', pick);
      ring.appendChild(b);
    });
    wheel.open = true; $('radioWheel').classList.add('on'); wheelShow();
  }
  function wheelShow() {
    [...$('rwRing').children].forEach((b, k) => b.classList.toggle('sel', k === wheel.sel));
    const it = wheel.items[wheel.sel];
    $('rwInfo').innerHTML = it && it.s ? `<b>${it.s.name}</b>${it.s.tag}` : '<b>Radio coupée</b>';
  }
  function wheelMove(d) { if (!wheel.open) return; const n = wheel.items.length; wheel.sel = (wheel.sel + d + n) % n; wheelShow(); LY.sfx('ui'); }
  function wheelClose() { wheel.open = false; $('radioWheel').classList.remove('on'); }
  function wheelPick(k) {
    const it = wheel.items[k]; wheelClose();
    if (!it || !radio) return;
    radioTouched = true; radio.select(it.i); LY.sfx('ui');
  }
  { const bg = $('radioWheel'), close = (e) => { if (e.target === bg) { e.preventDefault(); wheelClose(); } };
    bg.addEventListener('touchstart', close, { passive: false }); bg.addEventListener('click', close); }
  /* ---------- Radio (touche R / bouton ♪) ---------- */
  let radio = null, radioTouched = false, radioHudT = 0;
  function radioHud(st, track) {
    const el = $('radio');
    document.body.classList.toggle('radio-on', !!st);
    if (!st) { el.classList.remove('on'); toast('Radio coupée', 1.6); return; }
    const R = radio;
    el.innerHTML = R && R.kind === 'antenne' ? `<b>♪ ${st.name}</b><span>${R.say.startsWith('Pub') || R.say.startsWith('Ad') ? '' : '🎙 '}${R.say}</span>`
      : `<b>♪ ${st.name}</b><span>${st.tag} · « ${track} »</span>`;
    el.classList.add('on', 'fresh'); radioHudT = 4;
  }
  function radioToggle() {
    initAudio(); if (!radio) return;
    radioTouched = true; radio.cycle(); LY.sfx('ui');
  }
  function tone(f0, f1, dur, vol, type, when, dest) {
    if (!AC) return;
    const t = when || AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.02);
  }
  LY.sfx = function (n, v) {
    if (n === 'thunder' && AC) { const t0 = AC.currentTime, k = v || 0.7; burst(t0, 3.2, 0.5 * k, 'lowpass', 220, 0.8); burst(t0 + 0.15, 2, 0.35 * k, 'lowpass', 90, 0.7); burst(t0 + 0.9, 2.4, 0.28 * k, 'lowpass', 140, 0.7); }
    if (n === 'door') { tone(180, 90, 0.18, 0.25, 'triangle'); tone(900, 600, 0.05, 0.05, 'square'); }
    if (n === 'ui') tone(660, 880, 0.08, 0.08, 'sine');
    if (n === 'check') { tone(880, 880, 0.07, 0.09, 'triangle'); tone(1320, 1320, 0.1, 0.07, 'triangle', AC && AC.currentTime + 0.07); }
    if (n === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.32, 0.1, 'triangle', AC && AC.currentTime + i * 0.12));
    if (n === 'fail') { tone(392, 196, 0.5, 0.12, 'sawtooth'); tone(311, 155, 0.6, 0.08, 'triangle'); }
    if (n === 'crash') { tone(140, 40, 0.3, 0.35, 'square'); tone(2400, 300, 0.12, 0.08, 'sawtooth'); }
    if (n === 'start') { tone(60, 140, 0.5, 0.18, 'sawtooth'); }
    if (n === 'alarm') for (let i = 0; i < 6; i++) tone(i % 2 ? 1180 : 880, i % 2 ? 1180 : 880, 0.22, 0.09, 'square', AC && AC.currentTime + i * 0.25);
    if (n === 'siren') [0, 0.45].forEach((d) => { tone(620, 980, 0.4, 0.06, 'sawtooth', AC && AC.currentTime + d); });
    if (n === 'ora') { tone(880, 1320, 0.25, 0.05, 'sine'); tone(1320, 1760, 0.3, 0.04, 'sine', AC && AC.currentTime + 0.12); }
    if (n === 'ignite') { tone(40, 220, 3.5, 0.3, 'sawtooth'); tone(90, 30, 2.5, 0.2, 'square'); burst(AC ? AC.currentTime : 0, 4, 0.3, 'lowpass', 600, 0.7); }
    if (n === 'horn' && drive) { const b = drive.spec.kind === 'bike' ? 520 : 330; tone(b, b, 0.45, 0.12, 'square'); tone(b * 1.26, b * 1.26, 0.45, 0.09, 'square'); }
  };
  let noiseBuf = null;
  function noiseSrc(loop) {
    if (!noiseBuf) {
      noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = !!loop; return s;
  }
  function burst(t, dur, vol, type, f, q) { // bruit filtré court (pas, tonnerre…)
    const s = noiseSrc(false), fl = AC.createBiquadFilter(), g = AC.createGain();
    fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.08, dur * 0.1)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  // crissement des pneus : bruit passe-bande dont le volume suit la glisse
  let skid = null;
  function tires(v) {
    if (!AC) return;
    if (!skid) {
      const s = noiseSrc(true), f = AC.createBiquadFilter(), g = AC.createGain();
      f.type = 'bandpass'; f.frequency.value = 2100; f.Q.value = 6; g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(master); s.start(); skid = { f, g };
    }
    const t = AC.currentTime, sp = v ? Math.abs(v.speed) : 0;
    const k = v && v.ground ? Math.min(1, Math.max(0, (v.slip - 2.2) / 6)) * Math.min(1, sp / 8) : 0;
    skid.g.gain.setTargetAtTime(k * (life.wet ? 0.07 : 0.16), t, 0.05);
    skid.f.frequency.setTargetAtTime((life.wet ? 1300 : 1900) + k * 700, t, 0.1);
  }
  // pas : petit bruit sourd à chaque foulée (plus « mouillé » sous la pluie)
  let stepPh = 0;
  function footsteps(dt) {
    if (!AC || drive || !P.ground || P.dancing || P.speed < 0.5) { stepPh = 0.6; return; }
    stepPh += dt * 2 * (hero.dem && hero.dem.cadence || 0.7 + P.speed * 0.16); // deux appuis par foulée : le son tombe avec le pied
    if (stepPh >= 1) {
      stepPh -= 1;
      const wet = life.wet && !P.room;
      burst(AC.currentTime, wet ? 0.12 : 0.07, wet ? 0.05 : 0.07, wet ? 'bandpass' : 'lowpass', wet ? 2400 : 700 + Math.random() * 300, wet ? 1.5 : 1);
    }
  }
  // tonnerre : éclair à l'écran puis grondement retardé selon la distance
  let thunderT = 12;
  function thunder(dt) {
    if (life.rain < 0.55) { thunderT = Math.max(thunderT, 6); return; }
    if ((thunderT -= dt) > 0) return;
    thunderT = 9 + Math.random() * 22;
    const dist = Math.random(), lag = 0.4 + dist * 3.2, inside = !!P.room;
    if (!inside) { const fl = $('flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
    if (!AC) return;
    const t = AC.currentTime + lag, k = (1 - dist * 0.6) * (inside ? 0.35 : 1);
    if (dist < 0.35) burst(t, 0.5, 0.25 * k, 'lowpass', 2400);
    burst(t, 3.5 + dist * 2, 0.5 * k, 'lowpass', 160 + (1 - dist) * 160, 0.7);
    burst(t + 0.6, 2.5, 0.3 * k, 'lowpass', 90, 0.7);
  }
  // voitures IA proches : ronronnement dont le volume suit la distance
  let traf = null;
  function traffic() {
    if (!AC) return;
    if (!traf) {
      const o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain();
      o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 380; g.gain.value = 0;
      o.connect(f); f.connect(g); g.connect(master); o.start(); traf = { o, g };
    }
    let best = 1e9, bv = null;
    for (const c of life.cars) { const d = Math.hypot(c.v.pos.x - P.pos.x, c.v.pos.z - P.pos.z); if (d < best) { best = d; bv = c.v; } }
    const t = AC.currentTime, k = bv && !P.room ? Math.max(0, 1 - best / 26) : 0;
    traf.g.gain.setTargetAtTime(k * k * 0.06, t, 0.15);
    if (bv) traf.o.frequency.setTargetAtTime(34 + Math.abs(bv.speed) * 2.4, t, 0.2);
  }
  // moteur : deux oscillateurs filtrés dont la hauteur suit le régime
  let eng = null;
  function engine(v, dt) {
    if (!AC) return;
    if (!eng && v) {
      const o1 = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain();
      o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 600; g.gain.value = 0;
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(master); o1.start(); o2.start();
      eng = { o1, o2, f, g, rpm: 0 };
    }
    if (!eng) return;
    const t = AC.currentTime;
    if (!v) { eng.g.gain.setTargetAtTime(0, t, 0.08); return; }
    const s = v.spec, air = v.mode === 'air', r = Math.min(1, Math.abs(v.speed) / (air ? s.flight.maxSpeed : s.maxSpeed)), gears = air ? 1 : 5, gr = Math.min(gears - 1, Math.floor(r * gears));
    const want = 0.25 + (r * gears - gr) * 0.75 + (v.boosting ? 0.25 : 0);
    eng.rpm += (want - eng.rpm) * (1 - Math.exp(-dt * 8));
    const sport = s.id === 'sportive' || s.model === 'sportive' || s.model === 'supercar' || s.id === 'supercar' || s.id === 'gt';   // lot 7d : supercar = V8 plus grave et plus rauque
    const base = s.kind === 'bike' ? 70 : sport ? 31 : s.flight ? 62 : 38;
    eng.o1.frequency.setTargetAtTime(base * (1 + eng.rpm * 2.2), t, 0.03);
    eng.o2.frequency.setTargetAtTime(base * 0.5 * (1 + eng.rpm * 2.2), t, 0.03);
    eng.f.frequency.setTargetAtTime((sport ? 300 : 400) + eng.rpm * (sport ? 1700 : 1400), t, 0.05);
    eng.g.gain.setTargetAtTime(0.05 + eng.rpm * 0.05, t, 0.05);
  }
  let hum = null;
  function shipHum() { // ronronnement du vaisseau : deux sinus graves + souffle filtré
    if (!AC) return;
    if (!hum) {
      const o1 = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain();
      o1.type = 'sine'; o1.frequency.value = 52; o2.type = 'triangle'; o2.frequency.value = 78.5; g.gain.value = 0;
      o1.connect(g); o2.connect(g); g.connect(master); o1.start(); o2.start(); hum = g;
    }
    hum.gain.setTargetAtTime(P.ship ? 0.06 : ly10.active ? 0.05 : arche.cine ? 0.1 : 0, AC.currentTime, 0.4);
  }
  let rainG = null;
  /* ---------- Musiques du monde : spatialisées, étouffées derrière les murs ---------- */
  const EMIT = [
    { id: 'club', st: 'braise', r: 60, pos: () => ({ x: 79, z: 20 }), on: () => life.club > 0.05 },
    { id: 'terrasse', st: 'jazz', r: 32, pos: () => ({ x: W.bar.doorX + 3, z: W.bar.z1 + 5 }), on: () => true },
    { id: 'foire', st: 'ardent', r: 70, pos: () => ({ x: -270, z: 24 }), on: () => true },
    { id: 'bateaux', st: 'kompa', r: 75, pos: () => ({ x: -118, z: 150 }), on: () => true }, // bateaux de fête sur le banc de sable
    { id: 'voiture', st: 'rap', r: 18, pos: () => carEmit, on: () => !!carEmit }
  ].concat(rueNuit ? rueNuit.sons : []); // bars de la rue de nuit
  let carEmit = null, emitT = 0;
  const emitDbg = [];
  function occluded(ax, az, bx, bz) { // un bâtiment (collider haut) coupe-t-il le segment écouteur → source ?
    const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
    for (const c of W.colliders) {
      if (c.on === false || c.y1 < 2 || c.x1 < x0 || c.x0 > x1 || c.z1 < z0 || c.z0 > z1) continue;
      // test segment / rectangle (méthode des pentes)
      let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
      const clip = (p, q) => { if (Math.abs(p) < 1e-9) return q >= 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
      if (clip(-dx, ax - c.x0) && clip(dx, c.x1 - ax) && clip(-dz, az - c.z0) && clip(dz, c.z1 - az) && t1 - t0 > 0.02 && t0 > 0.01 && t1 < 0.99) return true;
    }
    return false;
  }
  function emitters(dt) {
    const L = AC.listener, cp = camera.position, fw = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    if (L.positionX) { L.positionX.value = cp.x; L.positionY.value = cp.y; L.positionZ.value = cp.z; L.forwardX.value = fw.x; L.forwardY.value = fw.y; L.forwardZ.value = fw.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else if (L.setPosition) { L.setPosition(cp.x, cp.y, cp.z); L.setOrientation(fw.x, fw.y, fw.z, 0, 1, 0); }
    emitT -= dt;
    const check = emitT <= 0; if (check) emitT = 0.25;
    if (check) { // autoradio de la voiture IA la plus proche
      carEmit = null; let best = 18;
      if (!P.room && !P.ship && !P.ly10) for (const c of life.cars) { const d = Math.hypot(c.v.pos.x - P.pos.x, c.v.pos.z - P.pos.z); if (d < best && c.v !== drive) { best = d; carEmit = c.v.pos; } }
    }
    const away = P.ship || P.ly10 || arche.cine;
    // au plus 3 sources actives : les plus proches
    const cand = EMIT.map((e) => { const p = e.on() && !away ? e.pos() : null; return { e, p, d: p ? Math.hypot(p.x - P.pos.x, p.z - P.pos.z) : 1e9 }; })
      .sort((a, b) => a.d - b.d);
    emitDbg.length = 0;
    cand.forEach((c, i) => {
      const e = c.e, act = c.p && c.d < e.r && i < 3;
      if (act && !e.pl) {
        e.lp = AC.createBiquadFilter(); e.lp.type = 'lowpass'; e.lp.frequency.value = 12000;
        e.pan = AC.createPanner(); e.pan.panningModel = 'equalpower'; e.pan.distanceModel = 'inverse'; e.pan.refDistance = 5; e.pan.rolloffFactor = 1.1; e.pan.maxDistance = 200;
        e.lp.connect(e.pan); e.pan.connect(musicBus);
        e.pl = LY.makeRadio(AC, e.lp, { fixed: e.st, lite: true }); e.cut = 12000;
      }
      if (!e.pl) { emitDbg.push({ id: e.id, active: false, occluded: false, cut: 0 }); return; }
      if (act) {
        if (e.pan.positionX) { e.pan.positionX.value = c.p.x; e.pan.positionY.value = 2; e.pan.positionZ.value = c.p.z; } else e.pan.setPosition(c.p.x, 2, c.p.z);
        if (check) e.occ = (!!P.room && e.id !== 'voiture' && !e.dedans) || occluded(cp.x, cp.z, c.p.x, c.p.z);
        e.cut = e.occ ? 480 : 12000; e.lp.frequency.setTargetAtTime(e.cut, AC.currentTime, 0.15);
      }
      const fade = act ? Math.min(1, (e.r - c.d) / (e.r * 0.3)) : 0;
      e.pl.update(fade * (e.occ ? 0.75 : 0.5) * (1 - (score ? score.level : 0) * 0.6));
      emitDbg.push({ id: e.id, active: !!act, occluded: !!e.occ, cut: e.cut, dist: Math.round(c.d) });
    });
  }
  function music(dt) { // basse + kick du Lumen (plus fort dedans) + Club Braise la nuit sur la place
    if (!AC) return;
    const b = W.bar, d = Math.hypot(P.pos.x - b.doorX, P.pos.z - (b.z1 + 0.3));
    const inside = P.room === b, door = W.doors.find((x) => x.room === b);
    let vol = inside ? 0.5 : Math.max(0, 1 - d / 28) * (door.open ? 0.35 : 0.15);
    if (!P.room && life.club > 0) vol = Math.max(vol, life.club * Math.max(0, 1 - life.clubDist(P.pos) / 55) * 0.45);
    // pluie : bruit filtré en boucle
    if (!rainG) {
      const buf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
      rainG = AC.createGain(); rainG.gain.value = 0;
      src.connect(f); f.connect(rainG); rainG.connect(master); src.start();
    }
    rainG.gain.setTargetAtTime(life.rain * (P.room ? 0.03 : drive && drive.spec.kind !== 'bike' ? 0.07 : 0.12), AC.currentTime, 0.3);
    // radio : plus forte au volant, s'efface sous la musique du Lumen ou du Braise
    // musique de film : monte avec la mission, la poursuite et les étoiles de recherche
    if (score) {
      const a = mis.active, k = a && a.m.steps[a.i] ? a.m.steps[a.i].kind : '', wl = LY.wanted.level;
      let tg = a ? (/chase|tail|ring|defend/.test(k) ? 0.6 : 0.35) : 0;
      if (wl) tg = Math.max(tg, 0.3) + 0.15 * wl;
      if (arche.cine) tg = Math.max(tg, 0.5);
      score.target = P.ship ? 0 : Math.min(1, tg); score.update(dt);
    }
    emitters(dt);
    // radio : plus forte au volant, s'efface sous la musique du Lumen ou du Braise et sous la musique de film
    if (radio) radio.update(P.ship || arche.cine ? 0 : (drive ? 0.55 : 0.3) * Math.max(0, 1 - vol * 2.4) * (1 - (score ? score.level : 0) * 0.85));
    shipHum();
    beatT -= dt;
    if (beatT <= 0) {
      beatT += 60 / 124;
      if (vol > 0.01) {
        tone(120, 40, 0.22, vol, 'sine', 0, musicBus);
        const notes = [55, 55, 65.4, 49];
        tone(notes[Math.floor(performance.now() / 1935) % 4], notes[Math.floor(performance.now() / 1935) % 4] * 0.98, 0.4, vol * 0.25, 'sawtooth', AC.currentTime + 0.24, musicBus);
        tone(6000, 4000, 0.04, vol * 0.08, 'square', AC.currentTime + 0.24, musicBus);
      }
    }
  }

  /* ---------- Horloge, HUD ---------- */
  let minutes = 19 * 60 + 12, day = 1;
  const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  function clockText() {
    const m = Math.floor(minutes) % 1440;
    return `${DAYS[(day + 3) % 7]} · ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
  let toastT = 0;
  function toast(txt, dur) { const el = $('toast'); el.textContent = txt; el.classList.add('on'); toastT = dur || 3.2; }
  let sayT = 0;
  function say(who, txt) { $('sayWho').textContent = who; $('sayTxt').textContent = txt; $('say').classList.add('on'); document.body.classList.add('saying'); sayT = 5; }
  function fade(fn, msg) {
    const f = $('fade'); f.classList.add('on'); toastT = 0; $('toast').classList.remove('on');
    setTimeout(() => { fn(); setTimeout(() => { f.classList.remove('on'); if (msg) toast(msg, 4); }, 350); }, 600);
  }
  LY.game = {
    toast, say,
    sleep() {
      fade(() => { day++; minutes = 19 * 60; P.dancing = false; }, 'Tu as dormi d’une traite. 19:00 — le soleil se couche encore sur Solène.');
    },
    wardrobe() { LY.outfit.open('wardrobe'); },
    hour: () => (minutes / 60) % 24,
    pay: (d) => mis.pay(d),
    fade,
    news() {
      say('Solène Info', LY.pick([
        'Les premiers taxis volants survoleront le port dès l’an prochain, promet la mairie.',
        'Exode annonce le recrutement de pilotes pour sa mission « LY10 ». Les candidatures affluent.',
        'Météo : coucher de soleil spectaculaire attendu ce soir sur la baie de Solène.',
        'Un signal inexpliqué capté par l’observatoire des Hauts relance les rumeurs.']));
    },
    dance() {
      P.dancing = !P.dancing;
      if (P.dancing) { hero.style = Math.floor(Math.random() * 4); toast('Tu te lâches sur la piste !'); }
    }
  };

  // Mini-carte pré-rendue (2 px / m)
  /* palette cartographique réaliste, partagée par toutes les cartes (Solène, région, villes, P.ly10, arche) */
  LY.mapCol = { land: '#dfe6cf', landC: new THREE.Color(0xe8e4d8), urban: '#e4ddd2', park: '#a9cf8a', water: '#6fa8d6', deep: '#5d9ccf', sand: '#eedfb8',
    road: '#ffffff', roadEdge: '#c9c2b6', mot: '#f7c873', bld: '#cfc3b4', bldTall: '#b9ab9a', bldEdge: '#a89a88', run: '#9aa0a6', apron: '#c3c7cb' };
  LY.paintBuilt = function (g, X, Z, S, x0, z0, x1, z1, list) { // emprises réelles du bâti (colliders statiques), teinte selon la hauteur
    const MC = LY.mapCol; g.lineWidth = Math.max(0.6, S * 0.35); g.strokeStyle = MC.bldEdge;
    for (const b of (list || W.colliders)) {
      if (b.on === false || b.veh || b.kart || b.y1 < 2.5 || b.x1 < x0 || b.x0 > x1 || b.z1 < z0 || b.z0 > z1) continue;
      if (LY.surPlanReel && LY.surPlanReel((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)) continue;   // ville au plan réel : vrais contours, pas les blocs de collision
      const w = b.x1 - b.x0, d = b.z1 - b.z0; if (w < 1.5 || d < 1.5 || w * d < 9 || w > 400 || d > 400) continue;
      g.fillStyle = b.y1 > 22 ? MC.bldTall : MC.bld; const px = X(b.x0), pz = Z(b.z0), pw = X(b.x1) - px, pd = Z(b.z1) - pz;
      g.fillRect(px, pz, pw, pd); if (pw > 3 && pd > 3) g.strokeRect(px, pz, pw, pd);
    }
  };
  const MAP = (() => {
    const b = W.bounds, S = 2, c = document.createElement('canvas'), MC = LY.mapCol;
    c.width = (b.x1 - b.x0) * S; c.height = (b.z1 - b.z0) * S;
    const g = c.getContext('2d'), X = (x) => (x - b.x0) * S, Z = (z) => (z - b.z0) * S;
    g.fillStyle = MC.urban; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = MC.sand; g.fillRect(0, Z(W.quayZ) - 2 * S, c.width, 4 * S);
    g.fillStyle = MC.water; g.fillRect(0, Z(W.quayZ), c.width, c.height);
    g.fillStyle = MC.deep; g.fillRect(0, Z(W.quayZ + 60), c.width, c.height);
    // chaussées blanches bordées (le fond des îlots reste du sol urbain)
    g.fillStyle = MC.roadEdge;
    for (const x of W.XS) g.fillRect(X(x - W.RW - 0.8), 0, (2 * W.RW + 1.6) * S, Z(W.quayZ));
    for (const z of W.ZS) if (z < W.quayZ) g.fillRect(0, Z(z - W.RW - 0.8), c.width, (2 * W.RW + 1.6) * S);
    g.fillStyle = MC.road;
    for (const x of W.XS) g.fillRect(X(x - W.RW), 0, 2 * W.RW * S, Z(W.quayZ));
    for (const z of W.ZS) if (z < W.quayZ) g.fillRect(0, Z(z - W.RW), c.width, 2 * W.RW * S);
    g.fillStyle = '#d9d2c6'; g.fillRect(0, Z(45), c.width, (W.quayZ - 45) * S); // promenade du quai
    g.fillStyle = '#b8b0a2'; g.fillRect(X(20), Z(W.quayZ), 6 * S, 48 * S); g.fillRect(X(-62), Z(W.quayZ), 5 * S, 28 * S); // jetées
    // parc : pelouse, allées, bassin
    if (W.XS.length > 2 && W.ZS.length > 3) {
      const px0 = W.XS[1] + W.RW, px1 = W.XS[2] - W.RW, pz0 = W.ZS[2] + W.RW, pz1 = W.ZS[3] - W.RW, cx = (px0 + px1) / 2, cz = (pz0 + pz1) / 2;
      g.fillStyle = MC.park; g.fillRect(X(px0), Z(pz0), (px1 - px0) * S, (pz1 - pz0) * S);
      g.fillStyle = '#efe6d2'; g.fillRect(X(cx - 1.2), Z(pz0), 2.4 * S, (pz1 - pz0) * S); g.fillRect(X(px0), Z(cz - 1.2), (px1 - px0) * S, 2.4 * S);
      g.fillStyle = MC.water; g.beginPath(); g.arc(X(cx), Z(cz), 6 * S, 0, 6.2832); g.fill();
      g.fillStyle = '#86b46a'; for (const [dx, dz] of [[-14, -10], [14, -10], [-14, 10], [14, 10], [-17, 0], [17, 0], [0, -14], [0, 14], [-8, -15], [8, 15]]) { g.beginPath(); g.arc(X(cx + dx), Z(cz + dz), 2.2 * S, 0, 6.2832); g.fill(); }
    }
    avia.paintMap(g, X, Z, S);
    for (const [x0, z0, x1, z1, h] of W.footprints) {
      g.fillStyle = h > 22 ? MC.bldTall : MC.bld; g.fillRect(X(x0), Z(z0), (x1 - x0) * S, (z1 - z0) * S);
      g.strokeStyle = MC.bldEdge; g.lineWidth = 0.8; g.strokeRect(X(x0), Z(z0), (x1 - x0) * S, (z1 - z0) * S);
    }
    LY.paintBuilt(g, X, Z, S, b.x0, b.z0, b.x1, b.z1);
    return { c, X, Z };
  })();
  { const mg0 = MAP.c.getContext('2d'); LY.capMapPx = (x, z) => { const i = Math.floor(MAP.X(x)), j = Math.floor(MAP.Z(z)); if (i < 0 || j < 0 || i >= MAP.c.width || j >= MAP.c.height) return null; return mg0.getImageData(i, j, 1, 1).data; }; }
  const mm = $('minimap'), mg = mm.getContext('2d');
  // zoom de la carte : pincer (2 doigts), double toucher (cycle), molette
  let MZ = 0.9; const MZS = [0.45, 0.9, 1.7];
  const clampZ = (v) => Math.max(0.35, Math.min(2.6, v));
  mm.style.pointerEvents = 'auto'; mm.style.touchAction = 'none';
  {
    const pts = new Map(); let d0 = 0, z0 = 1, tapT = 0, tapM = 0;
    const dist = () => { const a = [...pts.values()]; return a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0; };
    mm.addEventListener('pointerdown', (e) => { e.stopPropagation(); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { mm.setPointerCapture(e.pointerId); } catch (_) {}
      if (pts.size === 2) { d0 = dist() || 1; z0 = MZ; }
      else if (pts.size === 1) { tapT = performance.now(); tapM = 0; } });
    mm.addEventListener('pointermove', (e) => { if (!pts.has(e.pointerId)) return; e.stopPropagation(); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); tapM += 1; if (pts.size === 2) { tapM = 99; MZ = clampZ(z0 * dist() / d0); } });
    const up = (e) => { e.stopPropagation(); const one = pts.size === 1 && e.type === 'pointerup'; pts.delete(e.pointerId); if (one && tapM < 6 && performance.now() - tapT < 500) LY.bigmap.show(); };
    mm.addEventListener('pointerup', up); mm.addEventListener('pointercancel', up);
    mm.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    mm.addEventListener('wheel', (e) => { e.preventDefault(); MZ = clampZ(MZ * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
    LY.mapZoom = { get: () => MZ, set: (v) => { MZ = clampZ(v); } };
  }
  // Grande carte plein écran (toucher la mini-carte) : zoom, déplacement, noms des zones, missions, choix d'un point de départ
  const BIG = (() => {
    const ZONES = [ // [nom, x0, z0, x1, z1, taille du texte]
      ['Aiguille de Solène', -190, -10, -146, 46, 1], ['Fête foraine', -295, -10, -245, 50, 1], ['Arcade Solène', -345, 30, -303, 64, 1],
      ['Circuit de karting', -465, -42, -388, 22, 1], ['Piste d’aviation', -252, -52, -204, -6, 1],
      ['Docks d’Exode', 45, 40, 150, 62, 1], ['Quais de la Marée Dorée', -140, 40, 45, 62, 1], ['Baie de Solène', -472, 62, 150, 115, 2],
      ['Place des Lumières', -45, -45, 45, 40, 2], ['Jardins d’Ambre', -140, -45, -45, 40, 2], ['Résidence Aurore', 45, -45, 150, 40, 2],
      ['Les Hauts de Cendrelune', -140, -150, 150, -45, 2], ['Terres de Vermeil', -472, -150, -140, 115, 3]].concat((LY.QUARTIERS || []).map((q) => [q[0], q[2], q[3], q[4], q[5], q[6]]));
    const SN_X = { '-135': 'Boulevard des Cèdres Rouges', '-90': 'Rue des Lanternes', '-45': 'Avenue du Crépuscule', '0': 'Grand Boulevard de Solène', '45': 'Avenue Cuivre-et-Miel', '90': 'Rue des Marronniers Dorés', '135': 'Boulevard de l’Horizon' };
    const SN_Z = { '-135': 'Rue des Ardoises', '-90': 'Avenue des Embruns', '-45': 'Boulevard Belle-Ambre', '0': 'Avenue de la Corniche', '40': 'Promenade des Quais' };
    // itinéraire : point → route la plus proche → grille des rues (Dijkstra) → route la plus proche → point
    function route(a, b) {
      const XS = W.XS, ZS = W.ZS, nid = (i, j) => i * ZS.length + j, N = XS.length * ZS.length, adj = Array.from({ length: N + 2 }, () => []);
      const link = (u, v, w) => { adj[u].push([v, w]); adj[v].push([u, w]); };
      const pos = (n) => n < N ? [XS[(n / ZS.length) | 0], ZS[n % ZS.length]] : null;
      for (let i = 0; i < XS.length; i++) for (let j = 0; j < ZS.length; j++) { if (i + 1 < XS.length) link(nid(i, j), nid(i + 1, j), XS[i + 1] - XS[i]); if (j + 1 < ZS.length) link(nid(i, j), nid(i, j + 1), ZS[j + 1] - ZS[j]); }
      const snapRoad = (p) => { let best = null;
        for (let i = 0; i < XS.length; i++) for (let j = 0; j < ZS.length; j++) {
          if (i + 1 < XS.length) { const x = Math.max(XS[i], Math.min(XS[i + 1], p[0])), d = Math.hypot(p[0] - x, p[1] - ZS[j]); if (!best || d < best.d) best = { d, q: [x, ZS[j]], u: nid(i, j), v: nid(i + 1, j) }; }
          if (j + 1 < ZS.length) { const z = Math.max(ZS[j], Math.min(ZS[j + 1], p[1])), d = Math.hypot(p[0] - XS[i], p[1] - z); if (!best || d < best.d) best = { d, q: [XS[i], z], u: nid(i, j), v: nid(i, j + 1) }; } }
        return best; };
      const A = snapRoad(a), B = snapRoad(b), S = N, E = N + 1, pts = (n) => n === S ? A.q : n === E ? B.q : pos(n), dd = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
      for (const [n, R] of [[S, A], [E, B]]) { link(n, R.u, dd(R.q, pos(R.u))); link(n, R.v, dd(R.q, pos(R.v))); }
      if (A.u === B.u && A.v === B.v) link(S, E, dd(A.q, B.q));
      const dist = new Array(N + 2).fill(1e12), prev = new Array(N + 2).fill(-1), done = new Array(N + 2).fill(false); dist[S] = 0;
      for (;;) { let u = -1; for (let k = 0; k < N + 2; k++) if (!done[k] && (u < 0 || dist[k] < dist[u])) u = k; if (u < 0 || dist[u] >= 1e11 || u === E) break; done[u] = true; for (const [v, w] of adj[u]) if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; } }
      const path = []; for (let n = E; n >= 0; n = prev[n]) path.unshift(pts(n)); path.unshift(a); path.push(b);
      let len = 0; for (let k = 1; k < path.length; k++) len += dd(path[k - 1], path[k]);
      return { path, len };
    }
    const PLACES = [['Garage', 'G', '#ff9a3c', () => [(W.garage.x0 + W.garage.x1) / 2, W.garage.z1]], ['Bar Lumen', '♪', '#ff4fd8', () => [W.bar.doorX, W.bar.z1 + 0.5]],
      ['Chez toi', 'M', '#ffc86b', () => [W.apt.doorX, W.apt.z1 + 0.5]], ['Hôtel', 'H', '#e8a25a', () => { const R = W.rooms.find((r) => r.id === 'hotel'); return [R.doorX, R.z1 + 0.5]; }],
      ['Boutique', 'A', '#ff9a3c', () => { const R = W.rooms.find((r) => r.id === 'shop'); return [R.doorX, R.z1 + 0.5]; }],
      ['Fête foraine', 'F', '#ffd27a', () => [-270, 18]], ['Karting', 'K', '#ffd27a', () => [-425, -10]], ['Aiguille', '▲', '#ffd27a', () => [-168, 18]],
      ['Aviation', '✈', '#ffb347', () => [-238, -21]], ['Docks', '⚓', '#ffb347', () => [112, 50]]];
    const zoneAt = (x, z) => { const rn = REG.active && !REG.inOld(x, z) && REG.zoneName(x, z); if (rn) return rn; let b = null, ba = 1e12; for (const q of ZONES) if (x >= q[1] && x <= q[3] && z >= q[2] && z <= q[4]) { const a = (q[3] - q[1]) * (q[4] - q[2]); if (a < ba) { ba = a; b = q; } } return b ? b[0] : 'Solène'; };
    const css = document.createElement('style');
    css.textContent = '#bigmap{position:fixed;inset:0;z-index:60;background:#1a0c05;display:none;touch-action:none}#bigmap.on{display:block}#bigmap canvas{position:absolute;inset:0;width:100%;height:100%}'
      + '#bmTop{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 8px) 12px 8px;background:linear-gradient(#1a0c05ee,#1a0c0500);color:#fff3dd;font:600 16px Jost,sans-serif;pointer-events:none}'
      + '#bmTop b{flex:1;letter-spacing:.06em}#bmTop button,#bmCard button{pointer-events:auto;font:700 15px Jost,sans-serif;border:0;border-radius:22px;padding:11px 18px;background:#27120a;color:#ffc86b;border:1px solid #c94f2c}'
      + '#bmCard{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);transform:translateX(-50%);display:none;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;padding:12px 16px;border-radius:18px;background:#27120aee;border:1px solid #c94f2c;color:#fff3dd;font:600 15px Jost,sans-serif;max-width:94vw}'
      + '#bmCard.on{display:flex}#bmCard button.go{background:#ff9a3c;color:#1a0c05;border-color:#ff9a3c}#bmLeg{position:absolute;left:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 10px);color:#e8a25a;font:600 12px Jost,sans-serif;line-height:1.5;pointer-events:none;text-shadow:0 1px 3px #000}';
    document.head.appendChild(css);
    const root = document.createElement('div'); root.id = 'bigmap';
    root.innerHTML = '<canvas></canvas><div id="bmTop"><b>CARTE DU MONDE</b><button id="bmW">Monde</button><button id="bmMe">Moi</button><button id="bmX">✕</button></div><div id="bmLeg">★ mission · ! objectif · lettres = lieux<br>Touche la carte pour choisir où partir</div><div id="bmCard"><span id="bmTxt"></span><button class="go" id="bmGo">Partir ici</button><button id="bmNo">Annuler</button></div>';
    document.body.appendChild(root);
    const cv = root.querySelector('canvas'), g = cv.getContext('2d');
    let cx = 0, cz = 0, sc = 2.2, pin = null, rt = null, open = false, wasPaused = false, dpr = 1;
    const MP = () => avia.map() || MAP;
    const scMin = () => REG.active ? Math.max(0.0035, innerWidth / 205000) : Math.max(0.5, innerWidth / 700);
    const toS = (x, z) => [cv.width / 2 + (x - cx) * sc * dpr, cv.height / 2 + (z - cz) * sc * dpr];
    const toW = (sx, sy) => [cx + (sx * dpr - cv.width / 2) / (sc * dpr), cz + (sy * dpr - cv.height / 2) / (sc * dpr)];
    function free(x, z) {
      if (REG.active && !REG.inOld(x, z)) return REG.free(x, z);
      const b = W.bounds; if (x < b.x0 + 3 || x > b.x1 - 3 || z < b.z0 + 3 || z > W.quayZ - 1.5) return false;
      for (const c of W.colliders) if (c.on !== false && c.y0 < 2 && c.y1 > 0.3 && x > c.x0 - 1.1 && x < c.x1 + 1.1 && z > c.z0 - 1.1 && z < c.z1 + 1.1) return false;
      return true;
    }
    function snap(x, z) { if (REG.active && !REG.inOld(x, z)) { const q = REG.snap(x, z); return q ? [q.x, q.z] : null; } for (let r = 0; r <= 40; r += 1.5) for (let k = 0; k < (r ? 12 : 1); k++) { const a = k / 12 * 6.283, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (free(px, pz)) return [px, pz]; } return null; }
    function draw() {
      if (!open) return; const m = MP(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = LY.mapCol.deep; g.fillRect(0, 0, cv.width, cv.height);
      const reg = REG.active && !avia.map(), img = !reg || sc > 0.12, near = !reg || sc > 0.35; // loin : pas d'amas d'étiquettes
      if (reg) { g.setTransform(dpr, 0, 0, dpr, 0, 0); REG.drawMap(g, cx, cz, sc, cv.width / dpr, cv.height / dpr, dpr); g.setTransform(1, 0, 0, 1, 0, 0); }
      const k = sc * dpr / 2; g.imageSmoothingEnabled = true; if (img) g.drawImage(m.c, cv.width / 2 - m.X(cx) * k, cv.height / 2 - m.Z(cz) * k, m.c.width * k, m.c.height * k);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const fs = (n) => Math.round(n * dpr);
      if (near) for (const q of ZONES) { // noms des zones : plus ils sont grands, plus ils restent visibles de loin
        const area = (q[3] - q[1]) * (q[4] - q[2]); const vis = q[5] === 3 ? sc < 3.2 : q[5] === 2 ? true : sc > 1.6; if (!vis) continue;
        const [sx, sy] = toS((q[1] + q[3]) / 2, (q[2] + q[4]) / 2); const big = q[5] >= 2;
        g.font = `700 ${fs(big ? 15 : 12)}px Jost, sans-serif`; g.lineWidth = fs(3.5); g.strokeStyle = 'rgba(26,12,5,.85)'; g.fillStyle = big ? '#ffd9a0' : '#fff3dd';
        const t = big ? q[0].toUpperCase() : q[0]; g.strokeText(t, sx, sy); g.fillText(t, sx, sy);
      }
      const dot = (x, z, col, lbl, r) => { const [sx, sy] = toS(x, z); g.fillStyle = col; g.strokeStyle = '#1a0c05'; g.lineWidth = fs(2); g.beginPath(); g.arc(sx, sy, fs(r), 0, 6.283); g.fill(); g.stroke(); if (lbl) { g.fillStyle = '#1a0c05'; g.font = `800 ${fs(r * 1.1)}px Jost, sans-serif`; g.fillText(lbl, sx, sy + fs(0.5)); } };
      const lab = (x, z, t) => { const [sx, sy] = toS(x, z); g.font = `600 ${fs(11)}px Jost, sans-serif`; g.lineWidth = fs(3); g.strokeStyle = 'rgba(26,12,5,.9)'; g.fillStyle = '#fff3dd'; g.strokeText(t, sx, sy + fs(17)); g.fillText(t, sx, sy + fs(17)); };
      if (near) for (const p of PLACES) { const [x, z] = p[3](); dot(x, z, p[2], p[1], 9); if (sc > 1.3) lab(x, z, p[0]); }
      if (near) metro.drawMap(g, toS, fs, sc);
      if (near) for (const mk of mis.marks().concat(avia.marks(), actes.marks(), sec.marks(), ann.marks(), ev.marks(), act.marks(), lois.marks(), motos.marks(), kart.marks(), prog.marks(), metro.marks(), marche.marks())) if ((mk.x > -1e5 && mk.x < 1e5) || mk.far) dot(mk.x, mk.z, mk.col, mk.lbl || '', mk.lbl ? 10 : 6);
      for (const mk of mis.marks()) if (mk.lbl === '★' && sc > 1.3) lab(mk.x, mk.z, 'Mission');
      if (rt) { g.lineJoin = 'round'; g.lineCap = 'round'; for (const [w, c] of [[8, '#1a0c05'], [5, '#ffc86b']]) { g.lineWidth = fs(w * Math.max(0.8, Math.min(1.6, sc / 2.2))); g.strokeStyle = c; g.beginPath(); rt.path.forEach((q, i) => { const [sx, sy] = toS(q[0], q[1]); i ? g.lineTo(sx, sy) : g.moveTo(sx, sy); }); g.stroke(); } }
      if (near && sc > 1.5) { g.font = `600 ${fs(10)}px Jost, sans-serif`; g.lineWidth = fs(3); g.strokeStyle = 'rgba(26,12,5,.9)'; g.fillStyle = '#e8a25a';
        for (const x of W.XS) { const [sx, sy] = toS(x, W.ZS[1] + 22); g.save(); g.translate(sx, sy); g.rotate(-Math.PI / 2); g.strokeText(SN_X[x], 0, 0); g.fillText(SN_X[x], 0, 0); g.restore(); }
        for (const z of W.ZS) { const [sx, sy] = toS(-112 + (W.ZS.indexOf(z) % 2) * 112, z - 3.2); g.strokeText(SN_Z[z], sx, sy); g.fillText(SN_Z[z], sx, sy); } }
      const wp = rue.waypoint; if (wp) dot(wp.x, wp.z, '#ffc86b', '▣', 10);
      const [px, pz] = toS(P.pos.x, P.pos.z); g.save(); g.translate(px, pz); g.rotate(-((drive ? drive.yaw : hero.root.rotation.y)) + Math.PI); g.fillStyle = '#fff3dd'; g.strokeStyle = '#c94f2c'; g.lineWidth = fs(2.5);
      g.beginPath(); g.moveTo(0, -fs(11)); g.lineTo(fs(8), fs(8)); g.lineTo(0, fs(4)); g.lineTo(-fs(8), fs(8)); g.closePath(); g.fill(); g.stroke(); g.restore();
      if (pin) { const [qx, qy] = toS(pin.x, pin.z); g.fillStyle = '#ff9a3c'; g.strokeStyle = '#fff3dd'; g.lineWidth = fs(2.5); g.beginPath(); g.arc(qx, qy - fs(14), fs(9), 0, 6.283); g.fill(); g.stroke(); g.beginPath(); g.moveTo(qx - fs(5), qy - fs(8)); g.lineTo(qx, qy); g.lineTo(qx + fs(5), qy - fs(8)); g.fill(); }
    }
    function resize() { dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; draw(); }
    function show() { if (open || P.ship || P.ly10 || !playing) return; open = true; wasPaused = paused; paused = true; root.classList.add('on'); pin = null; rt = null; $('bmCard').classList.remove('on'); sc = Math.max(scMin(), 1.5); cx = P.pos.x; cz = P.pos.z; resize(); loop(); }
    function hide() { if (!open) return; open = false; paused = wasPaused; root.classList.remove('on'); }
    const loop = () => { if (!open) return; draw(); requestAnimationFrame(loop); };
    const pts = new Map(); let d0 = 0, s0 = 1, moved = 0, t0 = 0;
    const dist = () => { const a = [...pts.values()]; return a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0; };
    cv.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId); if (pts.size === 1) { moved = 0; t0 = performance.now(); } else { d0 = dist() || 1; s0 = sc; moved = 99; } });
    cv.addEventListener('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 2) { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); sc = Math.max(scMin() * 0.8, Math.min(8, s0 * dist() / d0)); return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy); cx -= dx / sc; cz -= dy / sc; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    cv.addEventListener('pointerup', (e) => { const had = pts.size === 1; pts.delete(e.pointerId);
      if (had && moved < 10 && performance.now() - t0 < 500) { const [x, z] = toW(e.clientX, e.clientY); const s = snap(x, z); pin = s ? { x: s[0], z: s[1] } : { x, z, bad: true }; rt = s ? (REG.active && !(REG.inOld(P.pos.x, P.pos.z) && REG.inOld(s[0], s[1])) ? ((r) => { r.path = r.path.map((q) => Array.isArray(q) ? q : [q.x, q.z]); return r; })(REG.route({ x: P.pos.x, z: P.pos.z }, { x: s[0], z: s[1] }, route)) : route([P.pos.x, P.pos.z], s)) : null;
        $('bmTxt').textContent = (pin.bad ? '🌊 ' : '📍 ') + zoneAt(x, z) + (pin.bad ? ' — point inaccessible' : ' · ' + (rt.len >= 1000 ? (rt.len / 1000).toFixed(1) + ' km' : Math.round(rt.len) + ' m') + ' · ' + Math.max(1, Math.ceil((rt.time || rt.len / 11) / 60)) + ' min en voiture'); $('bmGo').style.display = pin.bad ? 'none' : ''; $('bmCard').classList.add('on'); } });
    cv.addEventListener('pointercancel', (e) => pts.delete(e.pointerId));
    cv.addEventListener('wheel', (e) => { e.preventDefault(); sc = Math.max(scMin() * 0.8, Math.min(8, sc * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); }, { passive: false });
    $('bmX').onclick = hide; $('bmNo').onclick = () => { pin = null; rt = null; $('bmCard').classList.remove('on'); }; $('bmW').onclick = () => LY.planet.open();
    LY.planet.hook = { go: (pre, name) => { hide(); fade(() => { const t = pre(); const oldz = REG.inOld(t.x, t.z); if (REG.active && !oldz) REG.ensure(t.x, t.z); const y = REG.active && !oldz ? REG.h(t.x, t.z) : 0; if (drive) drive.teleport(t.x, y + 0.16, t.z, drive.yaw); else { P.pos.set(t.x, y + 0.6, t.z); P.vy = 0; P.vel.set(0, 0); P._lx = t.x; P._lz = t.z; } }, name); } }; $('bmMe').onclick = () => { cx = P.pos.x; cz = P.pos.z; };
    $('bmGo').onclick = () => { if (!pin || pin.bad) return; const t = pin; hide(); fade(() => { const oldz = REG.inOld(t.x, t.z); if (REG.active && !oldz) REG.ensure(t.x, t.z); const y = REG.active && !oldz ? REG.h(t.x, t.z) : 0; if (drive) drive.teleport(t.x, y + 0.16, t.z, drive.yaw); else { P.pos.set(t.x, y + 0.6, t.z); P.vy = 0; P.vel.set(0, 0); P._lx = t.x; P._lz = t.z; } }, zoneAt(t.x, t.z)); };
    addEventListener('keydown', (e) => { if (open && (e.code === 'Escape' || e.code === 'KeyM')) { hide(); e.stopPropagation(); } }, true);
    addEventListener('resize', () => open && resize());
    return { show, hide, isOpen: () => open };
  })();
  LY.bigmap = BIG;
  function drawMinimap() {
    const MP = P.ly10 ? ly10.map : P.ship ? arche.map : (REG.on && !REG.inOld(P.pos.x, P.pos.z) && !avia.map() ? REG.localMap(P.pos.x, P.pos.z) : (avia.map() || MAP));
    const s = mm.width, h = s / 2;
    mg.save(); mg.clearRect(0, 0, s, s);
    mg.beginPath(); mg.arc(h, h, h - 2, 0, Math.PI * 2); mg.clip();
    mg.fillStyle = P.ly10 || P.ship ? '#2a1d16' : LY.mapCol.deep; mg.fillRect(0, 0, s, s);
    mg.translate(h, h); mg.rotate(cam.yaw); mg.scale(MZ, MZ);
    mg.drawImage(MP.c, -MP.X(P.pos.x), -MP.Z(P.pos.z));
    const mark = (x, z, col, lbl) => {
      const mx = MP.X(x) - MP.X(P.pos.x), mz = MP.Z(z) - MP.Z(P.pos.z);
      mg.fillStyle = col; mg.beginPath(); mg.arc(mx, mz, 5, 0, Math.PI * 2); mg.fill();
      mg.save(); mg.translate(mx, mz); mg.rotate(-(cam.yaw)); mg.fillStyle = '#1a0f0a'; mg.font = 'bold 8px Jost, sans-serif'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText(lbl, 0, 0.5); mg.restore();
    };
    const R0 = h / MZ - 9;
    for (const k of (P.ly10 ? [] : mis.marks().concat(avia.marks())).concat(actes.marks(), sec.marks(), ann.marks(), ev.marks(), act.marks(), lois.marks(), motos.marks(), kart.marks(), LY.sports ? LY.sports.marks() : [])) { // objectifs : collés au bord si hors de la carte
      let mx = MP.X(k.x) - MP.X(P.pos.x), mz = MP.Z(k.z) - MP.Z(P.pos.z); const d = Math.hypot(mx, mz);
      if (k.edge && d > R0) { mx *= R0 / d; mz *= R0 / d; }
      mg.fillStyle = k.col; mg.strokeStyle = '#1a0f0a'; mg.lineWidth = 2; mg.beginPath(); mg.arc(mx, mz, k.lbl ? 7 : 4.5, 0, Math.PI * 2); mg.fill(); mg.stroke();
      if (k.lbl) { mg.save(); mg.translate(mx, mz); mg.rotate(-(cam.yaw)); mg.fillStyle = '#1a0f0a'; mg.font = 'bold 10px Jost, sans-serif'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText(k.lbl, 0, 0.5); mg.restore(); }
    }
    // livraison en cours (rue) : repère sur la carte
    const wp = !P.ship && !P.ly10 && rue.waypoint; if (wp) { const k = { x: wp.x, z: wp.z }; let mx = MP.X(k.x) - MP.X(P.pos.x), mz = MP.Z(k.z) - MP.Z(P.pos.z); const d = Math.hypot(mx, mz); if (d > R0) { mx *= R0 / d; mz *= R0 / d; } mg.fillStyle = '#ffc86b'; mg.strokeStyle = '#1a0f0a'; mg.lineWidth = 2; mg.beginPath(); mg.arc(mx, mz, 7, 0, Math.PI * 2); mg.fill(); mg.stroke(); mg.save(); mg.translate(mx, mz); mg.rotate(-(cam.yaw)); mg.fillStyle = '#1a0f0a'; mg.font = 'bold 10px Jost, sans-serif'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText('▣', 0, 0.5); mg.restore(); }
    if (!P.ship && !P.ly10) mark(W.apt.doorX, W.apt.z1 + 0.3, '#ffc86b', 'M'); mark((W.garage.x0 + W.garage.x1) / 2, W.garage.z1, '#ff9a3c', 'G'); mark(W.bar.doorX, W.bar.z1 + 0.3, '#ff4fd8', '♪');
    if (!P.ship && !P.ly10) for (const R of W.rooms) { if (R.id === 'shop') mark(R.doorX, R.z1 + 0.3, '#ff9a3c', 'A'); if (R.id === 'hotel') mark(R.doorX, R.z1 + 0.3, '#e8a25a', 'H'); }
    for (const k of prog.marks()) mark(k.x, k.z, k.col, k.lbl);
    for (const k of metro.marks()) mark(k.x, k.z, k.col, k.lbl);
    const Z = P.ship || P.ly10 ? null : LY.wanted.zone;
    if (Z) { mg.strokeStyle = 'rgba(255,58,26,.8)'; mg.fillStyle = 'rgba(255,58,26,.16)'; mg.lineWidth = 2; mg.beginPath(); mg.arc(MP.X(Z.x) - MP.X(P.pos.x), MP.Z(Z.z) - MP.Z(P.pos.z), Z.r * (MP.X(1) - MP.X(0)), 0, Math.PI * 2); mg.fill(); mg.stroke(); }
    if (!P.ship && !P.ly10) for (const a of LY.wanted.agents) { mg.fillStyle = (T * 4 | 0) % 2 ? '#ff3a1a' : '#ffb000'; mg.beginPath(); mg.arc(MP.X(a.c.root.position.x) - MP.X(P.pos.x), MP.Z(a.c.root.position.z) - MP.Z(P.pos.z), 3.2, 0, Math.PI * 2); mg.fill(); }
    mg.restore();
    // flèche d'itinéraire : pointe vers l'objectif en cours (mission, sinon livraison), sur l'anneau de la carte
    { const a = mis.active, st = a && a.m.steps[a.i]; const T0 = !P.ship && !P.ly10 && ((a && a.target) || (st && st.pts && st.pts[a.ring + 1]) || rue.waypoint);
      if (T0) { const ddx = MP.X(T0.x) - MP.X(P.pos.x), ddz = MP.Z(T0.z) - MP.Z(P.pos.z), rr = cam.yaw, c = Math.cos(rr), sn = Math.sin(rr);
        const sx = ddx * c - ddz * sn, sy = ddx * sn + ddz * c;
        if (Math.hypot(sx, sy) * MZ > h - 16) { mg.save(); mg.translate(h, h); mg.rotate(Math.atan2(sy, sx) + Math.PI / 2); mg.fillStyle = '#ffc86b'; mg.strokeStyle = '#1a0f0a'; mg.lineWidth = 1.5; mg.beginPath(); mg.moveTo(0, -(h - 3)); mg.lineTo(8, -(h - 17)); mg.lineTo(-8, -(h - 17)); mg.closePath(); mg.fill(); mg.stroke(); mg.restore(); } } }
    // joueur (toujours au centre, flèche orientée)
    mg.save(); mg.translate(h, h); mg.rotate(-((drive ? drive.yaw : hero.root.rotation.y) - cam.yaw) + Math.PI);
    mg.fillStyle = '#fff3dd'; mg.strokeStyle = '#1a0f0a'; mg.lineWidth = 1.5;
    mg.beginPath(); mg.moveTo(0, -7); mg.lineTo(5, 5); mg.lineTo(0, 2.5); mg.lineTo(-5, 5); mg.closePath(); mg.fill(); mg.stroke();
    mg.restore();
    mg.strokeStyle = 'rgba(255,200,107,.55)'; mg.lineWidth = 2; mg.beginPath(); mg.arc(h, h, h - 2, 0, Math.PI * 2); mg.stroke();
  }

  /* ---------- Physique du joueur ---------- */
  function physics(dt, near) {
    // entrée
    let ix = 0, iz = 0;
    if (keys.KeyW || keys.ArrowUp) iz += 1;
    if (keys.KeyS || keys.ArrowDown) iz -= 1;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1;
    if (keys.KeyD || keys.ArrowRight) ix += 1;
    if (joy.id !== null) { ix += joy.x; iz -= joy.y; }
    let l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; l = 1; }
    const run = keys.ShiftLeft || keys.ShiftRight || runTouch || (typeof joy.id === 'string' && Math.hypot(joy.x, joy.y) > 0.85);
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    let dx = fx * iz + rx * ix, dz = fz * iz + rz * ix;
    if (l > 0.05 && P.dancing) P.dancing = false;
    const allure = (k) => k < 0.62 ? 0.7 + 1.0 * Math.min(1, k / 0.55) : 1.7 + 1.4 * Math.min(1, (k - 0.62) / 0.2); // manche à demi : vraie marche ; à fond : petites foulées
    const target = l > 0.05 ? (run ? 6.2 : allure(l)) * (P.swim ? 0.34 : P.wade ? 0.62 : 1) : 0;
    const acc = P.ground ? 8 : P.swim ? 5 : 3;
    if (l > 0.05) { const n = Math.hypot(dx, dz); dx /= n; dz /= n; }
    if (P.ground || P.swim) {
      // au sol : le héros pivote d'abord vers l'entrée puis avance toujours face à sa marche (jamais à reculons)
      let y = hero.root.rotation.y; const along0 = Math.hypot(P.vel.x, P.vel.y);
      if (l > 0.05) { let d = Math.atan2(dx, dz) - y; d = Math.atan2(Math.sin(d), Math.cos(d)); y += d * (1 - Math.exp(-(along0 < 1 ? 32 : 14) * dt)); hero.root.rotation.y = y; } // à l'arrêt : pivot quasi immédiat
      const fx2 = Math.sin(y), fz2 = Math.cos(y), along = Math.max(0, P.vel.x * fx2 + P.vel.y * fz2);
      const cosd = l > 0.05 ? Math.max(0, dx * fx2 + dz * fz2) : 0;
      const v = along + (target * cosd - along) * (1 - Math.exp(-acc * dt));
      P.vel.x = fx2 * v; P.vel.y = fz2 * v;
    } else {
      P.vel.x += (dx * target - P.vel.x) * (1 - Math.exp(-acc * dt));
      P.vel.y += (dz * target - P.vel.y) * (1 - Math.exp(-acc * dt));
    }
    P.speed = P.vel.length();
    if (P.speed > 0.3 && !(P.ground || P.swim)) {
      const want = Math.atan2(P.vel.x, P.vel.y);
      let d = want - hero.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      hero.root.rotation.y += d * (1 - Math.exp(-12 * dt));
    }
    // saut + gravité
    if (jumpReq && P.ground && !P.dancing) { P.vy = P.ly10 ? 8 : 7.5; P.ground = false; }
    jumpReq = false;
    P.vy -= (P.ly10 ? 17 : 22) * dt;
    // déplacement horizontal + collisions (cercle vs AABB)
    P.pos.x += P.vel.x * dt; P.pos.z += P.vel.y * dt;
    for (let it = 0; it < 2; it++) for (const b of near) {
      if (!b.on || b.y1 <= P.pos.y + STEP || b.y0 >= P.pos.y + HEIGHT) continue;
      const cx = Math.max(b.x0, Math.min(P.pos.x, b.x1)), cz = Math.max(b.z0, Math.min(P.pos.z, b.z1));
      let ox = P.pos.x - cx, oz = P.pos.z - cz; const d2 = ox * ox + oz * oz;
      if (d2 >= R * R) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); P.pos.x += ox / d * (R - d); P.pos.z += oz / d * (R - d); }
      else {
        const pen = [P.pos.x - b.x0 + R, b.x1 - P.pos.x + R, P.pos.z - b.z0 + R, b.z1 - P.pos.z + R], m = Math.min(...pen);
        if (m === pen[0]) P.pos.x = b.x0 - R; else if (m === pen[1]) P.pos.x = b.x1 + R; else if (m === pen[2]) P.pos.z = b.z0 - R; else P.pos.z = b.z1 + R;
      }
      // tête contre plafond
      if (P.vy > 0 && b.y0 > P.pos.y + 1) P.vy = 0;
    }
    if (REG.active && !P.room && LY.mursOSM) for (const m of LY.mursOSM.values()) m.pousse(P.pos, R);
    eau.collide(R);
    const B = P.room && P.room.pocket ? P.room.pocket : P.ly10 ? ly10.bounds : P.ship ? arche.bounds : avia.bounds();
    const inReg = REG.active && !P.ship && !P.ly10 && !B.trip && !(P.room && P.room.pocket);
    if (inReg) { // région : plus de bord ni de mur d'eau (l'eau profonde fait nager) ; seules les zones réservées (portails) arrêtent
      if (REG.excluded(P.pos.x, P.pos.z)) { if (P._lx != null) { P.pos.x = P._lx; P.pos.z = P._lz; } }
      P._lx = P.pos.x; P._lz = P.pos.z;
    } else if (!P.ly10) { // Néo-Ardent : la mer l'entoure, aucune borne ; les poches (pièces, arche, voyages) restent closes
    P.pos.x = Math.max(B.x0 + 1, Math.min(B.x1 - 1, P.pos.x));
    P.pos.z = Math.max(B.z0 + 1, Math.min(P.ship || B.trip || (P.room && P.room.pocket) ? B.z1 - 1 : 1e9, P.pos.z));
    }
    // sol
    let g = inReg && !REG.inOld(P.pos.x, P.pos.z) ? REG.h(P.pos.x, P.pos.z) : P.pos.z < W.quayZ + 0.6 ? 0.01 : -50;
    if (inReg && LY.solRue) g = LY.solRue(P.pos.x, P.pos.z, P.pos.y, g);   // épaisseur réelle de la chaussée ou du trottoir
    for (const b of near) {
      if (!b.on || b.y1 > P.pos.y + STEP) continue;
      if (P.pos.x > b.x0 - 0.12 && P.pos.x < b.x1 + 0.12 && P.pos.z > b.z0 - 0.12 && P.pos.z < b.z1 + 0.12) g = Math.max(g, b.y1);
    }
    g = eau.ground(P.pos.x, P.pos.z, P.pos.y + STEP, g);
    g = kart.ground(P.pos.x, P.pos.z, P.pos.y + STEP, g);
    P.pos.y += P.vy * dt;
    if (P.pos.y <= g) { P.pos.y = g; P.vy = 0; P.ground = true; }
    else if (P.pos.y - g < 0.06 && P.vy <= 0 && P.ground) { P.pos.y = g; P.vy = 0; } // descendre une marche
    else P.ground = P.pos.y - g < 0.02;
    // nage, plongée, souffle (eau du port, plage de Solène, lac thermal)
    eau.water(dt, g, !!(keys.ControlLeft || keys.KeyC || held.bDown));
    P.room = W.roomAt(P.pos.x, P.pos.z);
  }

  /* ---------- Conduite ---------- */
  const SEAT = { thighs: -1.35, knees: 1.55 };
  // Joystick → altitude : au sol, pousser à fond en vitesse fait décoller ;
  // en vol, pousser fort fait monter, le milieu tient l'altitude, tirer fait descendre (et poser à basse vitesse).
  function touchLift(v, thr) {
    if (v.mode !== 'air') return thr > 0.8 && (Math.abs(v.speed) > 9 || (v.spec || {}).kind === 'heli') ? 1 : 0;
    if (thr > 0.55) return Math.min(1, (thr - 0.55) / 0.35);
    if (thr < -0.2) return -1;
    return 0;
  }
  function driveInput() {
    let thr = 0, st = 0;
    if (keys.KeyW || keys.ArrowUp) thr += 1;
    if (keys.KeyS || keys.ArrowDown) thr -= 1;
    if (keys.KeyD || keys.ArrowRight) st += 1;
    if (keys.KeyA || keys.ArrowLeft) st -= 1;
    if (joy.id !== null) { st += joy.x; thr -= joy.y * 1.15; }
    thr = Math.max(-1, Math.min(1, thr));
    let lift = (keys.Space || held.bJump ? 1 : 0) - (keys.ControlLeft || keys.KeyC || held.bDown ? 1 : 0);
    // Mobile et téléphone-manette : le vol se pilote au joystick seul (pas de boutons ⤒/⤓).
    const stickFly = man.stickFly();
    if (stickFly && drive && drive.spec.flight) lift = joy.id === null ? 0 : touchLift(drive, thr);
    return {
      throttle: thr, steer: Math.max(-1, Math.min(1, st)),
      hand: !!(keys.Space || (held.bJump && !(stickFly && drive && drive.spec.flight))), boost: !!(keys.ShiftLeft || keys.ShiftRight || held.bBoost),
      lift, wheelie: !!keys.KeyX
    };
  }
  /* Hydravions (18 bis) : embarquement et sortie animés — marche vers le flotteur, pied posé dessus, entrée en cabine, hélice qui démarre */
  let seq = null;
  const isFloat = (v) => !!(v.spec.flight && v.spec.flight.float);
  function seqRun(v, from, segs, done) { seq = { v, from: from.slice(), segs, i: 0, t: 0, done, yaw: hero.root.rotation.y }; if (segs[0].on) segs[0].on(); }
  function seqStep(dt) {
    const q = seq, g = q.segs[q.i], v = q.v; q.t += dt;
    const k = Math.min(1, q.t / g.d), e = k * k * (3 - 2 * k), to = g.to();
    const x = q.from[0] + (to[0] - q.from[0]) * e, z = q.from[2] + (to[2] - q.from[2]) * e;
    const y = q.from[1] + (to[1] - q.from[1]) * e + (g.hop || 0) * Math.sin(Math.PI * k);
    const dx = to[0] - q.from[0], dz = to[2] - q.from[2];
    if (Math.hypot(dx, dz) > 0.05) { let d = Math.atan2(dx, dz) - q.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); q.yaw += d * (1 - Math.exp(-14 * dt)); }
    hero.root.rotation.y = q.yaw; P.pos.set(x, y, z); P.vel.set(0, 0); P.vy = 0; P.ground = true; P.swim = false;
    P.speed = g.walk ? 1.7 : 0; q.anim = g.walk ? 'move' : 'idle';
    if (g.rpm !== undefined) v.rpm = g.rpm * e; else if (g.rpmK !== undefined) v.rpm = g.rpmK;
    if (k >= 1) {
      q.from = to; q.i++; q.t = 0;
      if (q.i >= q.segs.length) { const f = q.done; seq = null; P.speed = 0; if (f) f(); } else if (q.segs[q.i].on) q.segs[q.i].on();
    }
  }
  function sidePt(v, lat, lon, y) { const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw); return [v.pos.x + cy * lat + sy * lon, v.pos.y + y, v.pos.z - sy * lat + cy * lon]; }
  function boardAnim(v) {
    if (drive || seq) return;
    if (!isFloat(v)) return enter(v);
    const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), side = ((P.pos.x - v.pos.x) * cy - (P.pos.z - v.pos.z) * sy) >= 0 ? 1 : -1, W2 = v.spec.wid / 2;
    const y0 = P.pos.y, A = () => sidePt(v, side * (W2 + 0.9), 0.5, y0 - v.pos.y), B = () => sidePt(v, side * W2 * 0.62, 0.5, 0.5), C = () => sidePt(v, side * 0.4, 0.3, 0.95);
    const d0 = Math.min(3.5, Math.max(0.5, Math.hypot(A()[0] - P.pos.x, A()[2] - P.pos.z) / 2.4));
    P.dancing = false; LY.sfx('ui');
    seqRun(v, [P.pos.x, P.pos.y, P.pos.z], [
      { d: d0, to: A, walk: true, rpmK: 0 },
      { d: 0.65, to: B, hop: 0.22, on: () => LY.sfx('door'), rpmK: 0 },
      { d: 0.7, to: C, walk: true, hop: 0.12, rpm: 0.3, on: () => toast(isTouch ? 'Moteur — démarrage…' : 'Moteur — démarrage…', 1.2) },
      { d: 0.45, to: C, rpm: 0.55 }
    ], () => { enter(v); });
    cam.yaw = v.yaw + Math.PI + 0.8 * side; cam.pitch = 0.22; cam.idle = 0;
  }
  function exitAnim(v, spot) {
    const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), side = (spot[0] * cy - spot[1] * sy) >= 0 ? 1 : -1, W2 = v.spec.wid / 2;
    const B = () => sidePt(v, side * W2 * 0.62, 0.5, 0.5), C = () => sidePt(v, side * 0.4, 0.3, 0.95), Z = [v.pos.x + spot[0], v.pos.y + 0.05, v.pos.z + spot[1]];
    if (Z[0] > -60 && Z[0] < -50 && Z[2] > 70 && Z[2] < 84) { Z[0] = -56.6; Z[1] = W.waterY + 0.2; } // amarré : on pose le héros sur le ponton
    seqRun(v, C(), [
      { d: 0.35, to: C, rpmK: v.rpm * 0.6 },
      { d: 0.55, to: B, hop: 0.2, walk: true },
      { d: 0.9, to: () => Z, hop: 0.35, walk: true }
    ], null);
    P.pos.set(...C()); cam.yaw = v.yaw + Math.PI + 0.8 * side; cam.pitch = 0.22; cam.idle = 0;
  }
  function enter(v) {
    if (drive) return;
    drive = v; v.driver = hero; P.dancing = false; P.vel.set(0, 0);
    if (v.spec.kind === 'bike' || v.spec.ride) { v.m.seat.add(hero.root); hero.root.position.set(0, 0, 0); hero.root.rotation.set(0, 0, 0); }
    else hero.root.visible = false;
    cam.yaw = v.yaw + Math.PI; cam.pitch = 0.2; cam.idle = 9;
    document.body.classList.add('driving'); $('spdN').textContent = v.spec.name;
    if (radio && !radioTouched && !radio.on) { radioTouched = true; setTimeout(() => radio.setOn(true), 700); } // la radio s'allume au premier démarrage
    LY.sfx('start'); LY.sfx('door');
    if (v.boat) toast(v.spec.name + (isTouch ? ' — joystick pour naviguer, ✋ pour ' : ' — Z/W gaz · S marche arrière · Q/D barre' + (v.spec.sail ? ' (le vent compte !)' : ' · Maj boost') + ' · E pour ') + (v.spec.yacht ? 'jeter l’ancre.' : 'descendre.'), 4);
    else toast(v.spec.name + (isTouch ? ' — joystick pour conduire, ✋ pour descendre.' : ' — Z/W gaz · S frein · Espace frein à main · Maj boost · E descendre.'));
    if (v.spec.kind === 'plane') toast(isTouch ? v.spec.name + ' — prends de la vitesse sur la piste puis pousse le joystick à fond pour décoller · tire pour descendre' : v.spec.name + ' — Z pour rouler, Espace décoller / monter · Ctrl ou C descendre · pose-toi sur la piste.', 6);
    else if (v.spec.kind === 'heli') toast(isTouch ? v.spec.name + ' — pousse le joystick à fond pour décoller · oriente-le pour avancer · tire pour descendre' : v.spec.name + ' — Espace monter · Ctrl ou C descendre · Z avancer, Q/D tourner.', 6);
    else if (v.spec.flight) toast(isTouch ? 'Zéphyr — pousse le joystick à fond pour décoller et monter · tire pour descendre et te poser' : 'Zéphyr — Espace décoller / monter · Ctrl ou C descendre · lâche Z pour planer.', 6);
  }
  function freeSpot(x, z, y, near) {
    for (const b of near) if (b.on && b.y1 > y + STEP && b.y0 < y + HEIGHT && x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R) return false;
    if (REG.on && !REG.inOld(x, z)) return !REG.water(x, z) && !REG.excluded(x, z);
    return !(z > W.quayZ + 0.4);
  }
  function exitVehicle() {
    const v = drive; if (!v) return;
    if (v.boat) {
      const p = eau.exitSpot(v);
      if (v.spec.ride) scene.add(hero.root);
      hero.root.visible = true; hero.root.rotation.set(0, v.yaw, 0);
      P.pos.set(p.x, p.y, p.z); P.vy = 0; P.vel.set(0, 0);
      v.driver = null; drive = null; engine(null, 0);
      document.body.classList.remove('driving', 'flying'); $('altV').textContent = ''; LY.sfx('door');
      camera.fov = 62; camera.updateProjectionMatrix();
      return;
    }
    const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), w = v.spec.wid / 2 + 0.55, l = v.spec.len / 2 + 0.6;
    const near = VS.near(v);
    if (rueDense && !P.ly10) for (const b of rueDense.carBoxes()) near.add({ on: true, y0: 0, y1: 1.6, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 });   // ne pas descendre dans une voiture qui passe
    const cands = [[cy * w, -sy * w], [-cy * w, sy * w], [-sy * l, -cy * l], [sy * l, cy * l]];
    let spot = cands.find(([ox, oz]) => freeSpot(v.pos.x + ox, v.pos.z + oz, v.pos.y, near));
    if (!spot && isFloat(v)) { // hydravion : on descend vers le ponton le plus proche (sinon à l'eau)
      const dk = (c) => Math.hypot(v.pos.x + c[0] + 56.6, v.pos.z + c[1] - 77); spot = cands.slice(0, 2).sort((a, b) => dk(a) - dk(b))[0];
    }
    if (!spot) { toast('Pas la place de descendre ici.'); return; }
    if (isFloat(v)) {
      hero.root.visible = true; v.driver = null; drive = null; engine(null, 0);
      document.body.classList.remove('driving', 'flying'); $('altV').textContent = ''; LY.sfx('door');
      camera.fov = 62; camera.updateProjectionMatrix(); P.vy = 0; P.vel.set(0, 0); exitAnim(v, spot); return;
    }
    if (v.spec.kind === 'bike') scene.add(hero.root);
    hero.root.visible = true; hero.root.rotation.set(0, v.yaw, 0);
    P.pos.set(v.pos.x + spot[0], v.pos.y + 0.05, v.pos.z + spot[1]); P.vy = 0; P.vel.set(0, 0);
    v.driver = null; drive = null; engine(null, 0);
    document.body.classList.remove('driving', 'flying'); $('altV').textContent = ''; LY.sfx('door');
    camera.fov = 62; camera.updateProjectionMatrix();
  }
  VS.onSplash = (v) => {
    if (v.splashing) return; v.splashing = true;
    const go = () => { const e = W.garage.exit; v.teleport(e.x, 0.16, e.z, e.yaw); v.splashing = false; if (v === drive) cam.yaw = Math.PI; };
    if (v === drive) fade(go, 'Le port n’est pas une route ! La dépanneuse te ramène au garage.'); else go();
  };
  let shake = 0;
  function driving(dt) {
    const v = drive;
    const inp = driveInput();
    VS.step(dt, inp, v); jumpReq = false;
    if (v.boat) v.step(dt, inp);
    P.pos.copy(v.pos); P.speed = Math.abs(v.speed); P.room = null;
    if (v.impact > 4 + 2 * (v.armor || 0)) { LY.sfx('crash'); shake = Math.min(1, v.impact / 18) * (1 - 0.2 * (v.armor || 0)); }
    const seated = v.spec.kind === 'bike' || v.spec.ride;
    if (seated && hero.gltf) LY.animate(hero, dt, 'drive', 0, T, 0);
    else if (seated) { // pose assise
      LY.animate(hero, dt, 'idle', 0, T, 0);
      for (const L of [hero.legL, hero.legR]) { L.t.rotation.x = SEAT.thighs; L.k.rotation.x = SEAT.knees; }
      hero.legL.t.rotation.z = -0.12; hero.legR.t.rotation.z = 0.12;
      hero.torso.rotation.x = 0.55 + (v.boosting ? 0.15 : 0);
      for (const A of [hero.armL, hero.armR]) { A.s.rotation.x = -1.0; A.e.rotation.x = -0.35; }
      hero.armL.s.rotation.z = -0.25; hero.armR.s.rotation.z = 0.25;
      hero.head.rotation.x = -0.45; hero.hips.position.y = 0.95;
    }
    if (seated && LY.Postures) LY.Postures.ride(hero, v, 6);
    engine(v, dt);
  }

  /* ---------- Caméra orbitale avec collisions ---------- */
  const tgt = new THREE.Vector3(), camPos = new THREE.Vector3(), tmp = new THREE.Vector3();
  function pointBlocked(p, near) {
    if (REG.on && !REG.inOld(p.x, p.z)) { if (p.y < REG.h(p.x, p.z) - 0.1) return true; } else if (p.y < 0.25 && p.z < W.quayZ) return true;
    if (REG.on && LY.mursOSM) for (const m of LY.mursOSM.values()) if (m.dans(p.x, p.y, p.z, 0.22)) return true;   // villes au plan réel : contour exact des façades
    for (const b of near) if (b.on && b.tag !== 'npc' && p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y > b.y0 && p.y < b.y1) return true;
    return false;
  }
  function updateCamera(dt, near) {
    if (drive) return chaseCamera(dt, near);
    if (playing && P.speed > 1 && !drag && document.pointerLockElement !== cv && Object.keys(looks).length === 0) {
      cam.idle += dt;
      if (cam.idle > 1.2) { // suivi doux derrière le joueur
        let d = (hero.root.rotation.y + Math.PI) - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        cam.yaw += d * (1 - Math.exp(-dt * 1.2));
      }
    }
    const want = P.room ? Math.min(cam.dist, 3.1) : cam.dist;
    tgt.set(P.pos.x, P.pos.y + 1.55, P.pos.z);
    const dir = tmp.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
    castCam(want, dir, near, dt);
    camPos.copy(tgt).addScaledVector(dir, cam.curDist);
    if (P.diving) camPos.y = Math.min(camPos.y, (P.waterS == null ? W.waterY : P.waterS) - 0.55); // plongée : la caméra passe sous la surface
    camera.position.copy(camPos); if (LY.Glb && LY.Glb.camFade) LY.Glb.camFade(camPos, tgt);  // couronnes proches effacées : vue jamais obstruée
    camera.lookAt(tgt);
  }

  const tmpD = new THREE.Vector3();
  function reach(want, dir, near) { // recul libre dans une direction
    for (let s = 0.2; s <= want; s += 0.12) { camPos.copy(tgt).addScaledVector(dir, s); if (pointBlocked(camPos, near)) return Math.max(0.12, s - 0.25); }
    return want;
  }
  function castCam(want, dir, near, dt) {
    let hit = reach(want, dir, near), up = 0;
    if (hit < 1.5) for (let k = 1, best = hit; k <= 5; k++) { // dos au mur : la caméra passe au-dessus de l'épaule au lieu de rentrer dans la tête
      const p = Math.min(1.3, Math.max(cam.pitch, 0) + k * 0.24), h = reach(Math.min(want, 2.6), tmpD.set(Math.sin(cam.yaw) * Math.cos(p), Math.sin(p), Math.cos(cam.yaw) * Math.cos(p)), near);
      if (h > best + 0.1) { best = h; up = p - cam.pitch; } if (h >= 1.8 || p >= 1.3) break;
    }
    cam.lift = (cam.lift || 0) + (up - (cam.lift || 0)) * (1 - Math.exp(-dt * (up > (cam.lift || 0) ? 9 : 3)));
    if (cam.lift > 0.01) { const p = cam.pitch + cam.lift; dir.set(Math.sin(cam.yaw) * Math.cos(p), Math.sin(p), Math.cos(cam.yaw) * Math.cos(p)); hit = reach(want, dir, near); }
    cam.curDist = hit < cam.curDist ? hit : cam.curDist + (hit - cam.curDist) * (1 - Math.exp(-dt * 4));
  }
  // caméra de poursuite : se recale derrière le véhicule, recule et élargit le champ avec la vitesse
  function chaseCamera(dt, near) {
    const v = drive, s = v.spec, sp = Math.abs(v.speed);
    const looking = drag || document.pointerLockElement === cv && cam.idle < 0.9 || Object.keys(looks).length > 0;
    cam.idle += dt;
    if (!looking && cam.idle > 0.9) {
      const back = v.speed < -2 ? v.yaw : v.yaw + Math.PI;
      let d = back - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      cam.yaw += d * (1 - Math.exp(-dt * (2.5 + sp * 0.08)));
      cam.pitch += (0.13 - cam.pitch) * (1 - Math.exp(-dt * 2));
    }
    const air = v.mode === 'air';
    const want = s.camDist * 0.86 + sp * 0.05 * (s.camDist / 6.5) + (air ? 2.5 : 0);
    tgt.set(v.m.root.position.x, v.m.root.position.y + s.camH * 0.78, v.m.root.position.z);
    if (air) cam.pitch += ((0.2 + Math.max(-0.12, Math.min(0.12, -v.vel.y * 0.012))) - cam.pitch) * (1 - Math.exp(-dt * 1.5)) * (cam.idle > 0.9 ? 1 : 0);
    const dir = tmp.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
    const set = VS.near(v); for (const b of near) set.add(b); set.delete(v.col);
    castCam(want, dir, set, dt);
    camPos.copy(tgt).addScaledVector(dir, cam.curDist);
    shake *= Math.exp(-dt * 6);
    if (shake > 0.01) camPos.add(tmp.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(shake * 0.5));
    camera.position.copy(camPos); if (LY.Glb && LY.Glb.camFade) LY.Glb.camFade(camPos, tgt);
    camera.lookAt(tgt.x, tgt.y + 0.3, tgt.z);
    const fov = 62 + Math.min(1, sp / (air ? s.flight.maxSpeed : s.maxSpeed)) * 10 + (v.boosting ? 6 : 0);
    if (Math.abs(fov - camera.fov) > 0.05) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 4)); camera.updateProjectionMatrix(); }
  }

  /* ---------- Interactions ---------- */
  function bail(v) { // sauter d'un aéronef en vol
    if (!v || drive !== v) return;
    hero.root.visible = true; hero.root.rotation.set(0, v.yaw, 0);
    P.pos.set(v.pos.x, v.pos.y - 2.5, v.pos.z); P.vy = 0; P.vel.set(0, 0);
    v.driver = null; drive = null; engine(null, 0);
    document.body.classList.remove('driving', 'flying'); $('altV').textContent = ''; LY.sfx('door');
    camera.fov = 62; camera.updateProjectionMatrix();
    lois.startFall(Math.max(4, Math.min(14, Math.abs(v.speed) * 0.25)), v.yaw);
  }
  let current = null;
  function interactions() {
    current = null; let best = 1e9;
    if (amours.busy || seq) current = null;
    else if (lois.busy && !drive) current = lois.prompt();
    else if (kart.busy && !drive) current = kart.prompt();
    else if (drive) {
      if (drive.mode === 'air') current = lois.bailPrompt(drive);
      else if (Math.abs(drive.speed) < 6) current = { label: drive.boat ? eau.driveLabel(drive) : 'Descendre', act: exitVehicle };
    } else if (!LY.outfit.isOpen() && !prog.isOpen() && !kart.arcadeOpen) for (const it of W.interactions) {
      if (!!it.inside !== !!P.room) continue;
      if (it.when && !it.when()) continue;
      if (Math.abs(P.pos.y - it.y) > 1.2) continue;
      const d = Math.hypot(P.pos.x - it.x, P.pos.z - it.z);
      if (d < it.r && d < best) { best = d; current = it; }
    }
    if (!drive && !seq && !amours.busy && !lois.busy && !kart.busy && !kart.arcadeOpen && !LY.outfit.isOpen() && !prog.isOpen()) { const ep = eau.prompt(); if (ep) current = ep; const bp = banc.prompt(); if (bp) current = bp; }
    if (current && current.label === 'Danser' && P.dancing) current = { label: 'Arrêter de danser', act: current.act };
    const pr = $('prompt'), po = $('bPorte'), out = !!current && current.act === exitVehicle;
    const veh = !!current && (out || current.veh || /^(Monter|Voler|Partir sans payer) — |^Monter à bord/.test(current.label || ''));
    po.classList.toggle('on', veh); po.classList.toggle('out', out); po.title = veh ? current.label : ''; // icône ronde « ouvrir la portière » / « sortir »
    if (veh) pr.classList.remove('on');
    else if (current) { pr.innerHTML = `<b>${isTouch ? '✋' : 'E'}</b>${current.label}`; pr.classList.add('on'); }
    else pr.classList.remove('on');
    $('bAct').classList.toggle('ready', !!current);
    if (actReq && current) current.act();
    actReq = false;
  }

  /* ---------- Menu / pause ---------- */
  function setPause(v) {
    paused = v; $('pause').classList.toggle('on', v);
    if (mainG) mainG.gain.setTargetAtTime(v ? 0.24 : 1, AC.currentTime, 0.1);
    if (v) wheelClose();
    if (v && document.exitPointerLock) document.exitPointerLock();
  }
  $('bPorte').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); actReq = true; });
  $('btnPlay').addEventListener('click', () => {
    initAudio(); if (AC && AC.state === 'suspended') AC.resume();
    LY.sfx('ui');
    if (isTouch) { // paysage uniquement sur téléphone
      try {
        const de = document.documentElement, rq = de.requestFullscreen || de.webkitRequestFullscreen;
        const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) {} };
        const pr = rq && !document.fullscreenElement ? rq.call(de, { navigationUI: 'hide' }) : null;
        if (pr && pr.then) pr.then(lock, lock); else lock();
      } catch (e) {}
    }
    fade(() => {
      $('menu').classList.remove('on'); $('hud').classList.add('on');
      playing = true; cam.yaw = 0; cam.pitch = 0.22; cam.curDist = cam.dist;
      if (prog.spawn()) toast('De retour chez toi.', 2);
    }, isTouch ? 'Joystick à gauche, glisse à droite pour regarder.' : 'Clique pour capturer la souris · ZQSD/WASD pour marcher · Maj pour courir.');
  });
  $('btnResume').addEventListener('click', () => setPause(false));
  // volumes séparés musique / effets + crédits musicaux
  const volUI = () => { $('volMusic').value = Math.round(aud.music * 100); $('volSfx').value = Math.round(aud.sfx * 100); $('volMusicV').textContent = Math.round(aud.music * 100) + ' %'; $('volSfxV').textContent = Math.round(aud.sfx * 100) + ' %'; };
  const setVol = (k, v) => { aud[k] = Math.max(0, Math.min(1, v)); applyAudio(); volUI(); try { localStorage.setItem(AUD_KEY, JSON.stringify(aud)); } catch (_) { /* stockage indisponible */ } };
  volUI();
  $('volMusic').addEventListener('input', (e) => setVol('music', e.target.value / 100));
  $('volSfx').addEventListener('input', (e) => setVol('sfx', e.target.value / 100));
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  function creditsOpen() {
    $('credList').innerHTML = LY.radioData.CREDITS.map((c) => '<li><b>' + esc(c.title) + '</b> — ' + esc(c.by) + '<i>' + esc(c.lic) + '</i></li>').join('');
    $('musCredits').classList.add('on'); LY.sfx('ui');
  }
  const creditsClose = () => $('musCredits').classList.remove('on');
  $('btnCredits').addEventListener('click', creditsOpen);
  $('btnCredClose').addEventListener('click', creditsClose);
  $('btnCarnet').addEventListener('click', () => { LY.sfx('ui'); prog.open('carnet'); });
  $('btnJournal').addEventListener('click', () => ann.openJournal());
  LY.compte.init({ getMis: () => mis, kart, VS });
  for (const id of ['btnCompte', 'btnCompte2']) $(id).addEventListener('click', (e) => { e.stopPropagation(); LY.sfx('ui'); LY.compte.open(); });
  // manettes : API Gamepad + téléphone-manette (QR / WebRTC), bascule depuis la pause, vibrations
  const man = LY.makeManette({ joy, keys, isTouch, turnCam, toast, isPaused: () => paused, isPlaying: () => playing,
    getCtx: () => ({ drive: !!drive, boat: !!(drive && drive.boat), fly: !!(drive && drive.spec.flight), ly10: !!ly10.active }) });
  man.hookSfx();
  if (isTouch) matchMedia('(orientation: portrait)').addEventListener('change', (e) => { if (e.matches && playing && !paused) setPause(true); });
  // bande-annonce de 30 s depuis le menu
  const trailer = LY.makeTrailer({ camera, life, arche, ly10, audio: () => radio, setTime: (h) => { minutes = h * 60; }, getMinutes: () => minutes });
  $('btnTrailer').addEventListener('click', () => {
    initAudio(); if (AC && AC.state === 'suspended') AC.resume();
    LY.sfx('ui'); fade(() => trailer.start());
  });
  $('btnHelp').addEventListener('click', () => $('help').classList.toggle('on'));
  document.addEventListener('pointerlockchange', () => { cam.idle = 0; });

  // réglage graphismes en direct (résolution, ombres, post, distance) ; densités au prochain lancement
  G.onChange(() => {
    renderer.setPixelRatio(G.pr);
    renderer.shadowMap.enabled = G.sm > 0; sun.castShadow = G.sm > 0; sun.shadow.radius = G.shr || 1;
    if (G.sm > 0 && G.sm !== SM) { SM = G.sm; sun.shadow.mapSize.set(SM, SM); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
    scene.fog.density = G.fog; camera.far = G.far; camera.updateProjectionMatrix();
    post.dispose(); post = LY.Post(renderer, isTouch, G);
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight, renderer.getPixelRatio());
    if (life.setGfx) life.setGfx(G);
  });
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight, renderer.getPixelRatio());
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  });

  /* ---------- Boucle ---------- */
  let last = performance.now(), T = 0, hudT = 0, frames = 0, fpsT = 0, fps = 0, nOmbre = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!G.image(now, paused || !playing)) return;   // verrou d'images par seconde
    if (G.touch) { renderer.shadowMap.autoUpdate = false; if (++nOmbre & 1) renderer.shadowMap.needsUpdate = true; }   // téléphone : ombres refaites une image sur deux
    let dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; // jamais négatif (1re image : rAF < performance.now)
    man.update(dt);
    if (paused) dt = 0;
    if (playing) LY.compte.tick(dt);
    { const B0 = avia.bounds(); const act = playing && !P.ship && !P.ly10 && !B0.trip && !(P.room && P.room.pocket); REG.setActive(act); if (act) REG.update(P.pos.x, P.pos.z, dt, true); }
    T += dt;
    if (ciel.drone) ciel.feed(keys, joy);
    ciel.setDrive(drive); if (ciel.cine && !(drive && drive.spec.air)) ciel.toggleCine(false);
    const near = W.near(P.pos.x, P.pos.z, drive ? 12 : 7);
    if (playing) {
      if (drive) driving(dt);
      else {
        VS.step(dt, null, null);
        for (const v of VS.list) if (Math.abs(v.pos.x - P.pos.x) < 8 && Math.abs(v.pos.z - P.pos.z) < 8) near.add(v.col);
        if (seq) { seqStep(dt); jumpReq = false;
        } else if (lois.busy) { // activité de loisirs : elle pilote le héros
          let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), iz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
          if (joy.id !== null) { ix += joy.x; iz -= joy.y; }
          lois.step(dt, { ix: Math.max(-1, Math.min(1, ix)), iz: Math.max(-1, Math.min(1, iz)), jump: jumpReq, up: !!(keys.Space || held.bJump), down: !!(keys.KeyC || keys.ControlLeft || held.bDown), act: false });
          jumpReq = false;
        } else if (kart.busy) { // course de karts : le kart pilote le héros
          let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), iz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
          if (joy.id !== null) { ix += joy.x; iz -= joy.y; }
          kart.step(dt, { ix: Math.max(-1, Math.min(1, ix)), iz: Math.max(-1, Math.min(1, iz)) });
          jumpReq = false;
        } else if (vie.riding) { // à dos de grazelle : la monture porte le héros
          let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), iz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
          if (joy.id !== null) { ix += joy.x; iz -= joy.y; }
          const run = !!(keys.ShiftLeft || keys.ShiftRight || runTouch || (typeof joy.id === 'string' && Math.hypot(joy.x, joy.y) > 0.85));
          vie.ride(dt, { ix: Math.max(-1, Math.min(1, ix)), iz: Math.max(-1, Math.min(1, iz)), run });
          jumpReq = false;
        } else if (amours.busy) { P.speed = 0; P.vel.set(0, 0); jumpReq = false;
        } else if (kart.arcadeOpen) { P.speed = 0; P.vel.set(0, 0); jumpReq = false;
        } else if (!LY.outfit.isOpen() && !prog.isOpen() && !arche.cine && !voyage.active && !mis.helming) physics(dt, near);
        else { P.speed = 0; P.vel.set(0, 0); }
      }
      W.focus = P.pos; LY.outfit.update(dt); LY.wanted.update(dt, T);
      if (voyage.active) { current = null; jumpReq = actReq = false; $('prompt').classList.remove('on'); } else interactions();
      minutes += dt * 1.0; // 1 minute de jeu par seconde
      if (minutes >= 1440) { minutes -= 1440; day++; }
      if (radioReq) radioToggle(); radioReq = false;
      if (rHold > 0 && keys.KeyR) { rHold += dt; if (rHold > 0.3 && !wheel.open) wheelOpen(); }
      music(dt); tires(drive); footsteps(dt); thunder(dt); traffic();
    }
    // animation du héros
    if (!drive) {
      const st = (seq && seq.anim) || amours.anim() || vie.anim() || lois.anim() || kart.anim() || (P.lounge ? 'idle' : P.dancing ? 'dance' : P.swim ? 'idle' : !P.ground ? 'air' : P.speed > 0.35 ? 'move' : 'idle');
      LY.animate(hero, dt, st, P.swim ? 0 : P.speed, T, hero.style);
      hero.root.position.copy(P.pos);
      eau.pose(hero, dt, T);
      vie.pose(hero);
      if (vie.riding && LY.Postures) LY.Postures.apply(hero, 'grazelle', { keepHip: true, iters: 6 });
      amours.pose(hero);
      lois.pose(hero, dt);
    }
    W.update(T, dt);
    if (playing) mis.update(dt, T);
    LY.jour = day; LY.minutesJeu = (day - 1) * 1440 + minutes; LY.heure = minutes / 60; life.update(T, dt, minutes / 60); if (quart.update) quart.update(dt, T); metro.update(dt, T); marche.update(dt, T); quart.ambience(P.pos.x, P.pos.z); rue.update(dt); if (rueDense) { rueDense.update(dt, T, P.pos.x, P.pos.z); if (!document.body.classList.contains('driving')) rueDense.pushOut(P.pos, 0.35); } meteo.update(T, dt); aero.update(dt, T);
    arche.update(dt, T); ly10.update(dt, T, life.night || 0, eau.lake); zones.update(dt, T, life.night || 0); meteo.planet(T, dt); voyage.update(dt, T, playing && !paused);
    failles.tick(T);
    if (playing && !paused) {
      failles.update(dt, T, { fire: !!(keys.KeyF || held.bFire), cycle: cycleReq, slot: slotReq, drive: !!drive || !!P.ship, blocked: voyage.active || LY.outfit.isOpen() || prog.isOpen() || document.body.classList.contains('choosing') });
      cycleReq = false; slotReq = -1;
      actes.update(dt, T);
      sec.update(dt, T);
      ann.update(dt, T);
      ev.update(dt, T);
      act.update(dt, T); eau.update(dt, T); banc.update(dt, T); avia.update(dt, T); trans.update(dt, T); lois.update(dt, T); ciel.update(dt, T); motos.update(dt, T); kart.update(dt, T); vie.update(dt, T); amours.update(dt, T);
    }
    prog.update(dt); if (playing) ar.update(dt);
    useEnv((life.night || 0) > 0.5); LY.carNight && LY.carNight(life.night || 0);

    if (playing) { if (!ciel.camera(dt) && !voyage.camera() && !arche.camera() && !LY.outfit.camera(dt) && !lois.camera(dt) && !kart.camera(dt) && !amours.camera(dt)) updateCamera(dt, near); }
    else if (!trailer.camera()) { // caméra d'accueil : survol lent du port
      const a = T * 0.05 + 2.2;
      camera.position.set(Math.sin(a) * 60 + 5, 22 + Math.sin(T * 0.13) * 4, 30 + Math.cos(a) * 45);
      camera.lookAt(10, 4, 55);
    }
    // l'ombre suit la caméra (alignée sur les texels pour éviter le scintillement)
    if (dbgView) { camera.position.set(dbgView[0], dbgView[1], dbgView[2]); camera.lookAt(dbgView[3], dbgView[4], dbgView[5]); }
    const fc = playing ? P.pos : tmp.set(10, 0, 50);
    const snap = 76 / SM;
    const sx = Math.round(fc.x / snap) * snap, sz = Math.round(fc.z / snap) * snap;
    sun.target.position.set(sx, 0, sz);
    sun.position.set(sx + LY.SUN_DIR.x * 120, LY.SUN_DIR.y * 120 + 40, sz + LY.SUN_DIR.z * 120);
    // en intérieur : le soleil s'efface (pas d'ombres extérieures qui traversent les murs)
    const sunK = Math.min(1, Math.max(0, 1 - Math.exp(-dt * 6)));
    sun.intensity += ((arche.cine || arche.prev ? 1.7 : playing && P.room ? 0.08 : life.sunI * (ly10.active ? 0.78 : 1)) - sun.intensity) * sunK;
    if (!arche.aboard && !arche.cine && !voyage.active && !trailer.on && camera.fov !== 62 && !drive) { camera.fov = 62; camera.updateProjectionMatrix(); }
    W.sky.position.copy(camera.position); W.sky.scale.setScalar(Math.min(1, camera.far * 0.92 / 450));

    // HUD (≈10 Hz)
    hudT -= dt;
    if (playing && hudT <= 0) {
      hudT = 0.1;
      $('clock').textContent = clockText();
      $('place').textContent = P.room ? P.room.name : (P.ly10 ? ly10.zoneName : (x, z) => (REG.on && REG.zoneName(x, z)) || W.zoneName(x, z))(P.pos.x, P.pos.z);
      drawMinimap();
      if (drive) { $('spdV').textContent = drive.kmh; $('altV').textContent = drive.spec.flight && drive.mode === 'air' ? 'alt. ' + Math.round(drive.alt) + ' m' : ''; document.body.classList.toggle('flying', !!drive.spec.flight); $('boostFill').style.width = Math.round(drive.boostE * 100) + '%'; }
    }
    if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
    if (radioHudT > 0 && (radioHudT -= dt) <= 0) $('radio').classList.remove('fresh');
    if (sayT > 0 && (sayT -= dt) <= 0) { $('say').classList.remove('on'); document.body.classList.remove('saying'); }
    meteo.shake(T, camera);
    if (LY.Glb && LY.Glb.hLum) { LY.Glb.hLum.uNuit.value = life.night || 0; LY.Glb.hLum.uDore.value = life.gold || 0; }
    if (LY.Glb && LY.Glb.cull) LY.Glb.cull(camera);
    if (piscine) { piscine.update(dt, T); piscine.avant(); } if (rooftop) { rooftop.update(dt, T); rooftop.avant(); }
    if (rueNuit) rueNuit.update(dt, T);
    if (loge) loge.update(dt, T);
    post.render(scene, camera, { night: life.night || 0, wet: life.wet || 0, gold: life.gold || 0, flash: (life.mt && life.mt.flash) || 0, lens: lensK(), t: T });
    if (piscine) piscine.apres(); if (rooftop) rooftop.apres();
    if (LY.capture) LY.capture.afterRender();
    const rawMs = now - last0; frames++; fpsT += rawMs / 1000; last0 = now; if (playing && !paused) G.rythme(rawMs);
    if (G.adapt && G.adapt(rawMs)) { renderer.setPixelRatio(G.pr); post.setSize(innerWidth, innerHeight, renderer.getPixelRatio()); }
    if (fpsT >= 1) { fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; }
  }
  let last0 = performance.now();
  requestAnimationFrame(frame);
  let dbgView = null;
  LY.outfit.init({ renderer, scene, W, hero, P, mis, camera, cam });
  LY.wanted.init({ scene, W, P, mis, game: LY.game, getDrive: () => drive });
  LY.debug = { piscine, rooftop, rueNuit, loge, quart, metro, marche, REG, ar, boardAnim: (v) => boardAnim(v), seqOn: () => !!seq, rue, banc, meteo, aero, ciel, amours, touchLift, joy, man, eau, avia, lois, motos, kart, vie, arche, ly10, failles, voyage, zones, actes, sec, ann, eveil: ev, act, prog, outfit: LY.outfit, wanted: LY.wanted, view: (v) => { dbgView = v; }, get fps() { return fps; }, gfx: G, hero, mis, post, P, cam, W, VS, get drive() { return drive; }, enter, exitVehicle, keys, renderer, scene, camera, start: () => $('btnPlay').click(), get playing() { return playing; }, life, setTime: (h) => { minutes = h * 60; }, get radio() { return radio; }, get minutes() { return minutes; },
    audio: { get musicVol() { return aud.music; }, get sfxVol() { return aud.sfx; }, setMusicVol: (v) => setVol('music', v), setSfxVol: (v) => setVol('sfx', v), get musicGain() { return musicBus ? musicBus.gain.value : null; }, get sfxGain() { return master ? master.gain.value : null; }, emitters: emitDbg, get score() { return score; }, wheel, wheelOpen, wheelPick, wheelClose, initAudio, occluded, creditsOpen, creditsClose, data: LY.radioData }, trailer };
})();
