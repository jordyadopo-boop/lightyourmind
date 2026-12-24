/* LY10 — L'ÉVEIL (mode secret). Taper 7777777 en jeu (ou 7 appuis rapides sur l'horloge, sur tactile) ouvre / ferme une seconde série
   de neuf missions à énigmes de symboles. Tout change : ciel (le soleil et la lune deviennent un GRAND ŒIL), lumière, sons, glyphes gravés
   (instanciés), journal, panneau de mission et récompenses propres. Mythologie INVENTÉE : un oiseau de feu, des soleils, des spirales, des portes, des cycles.
   Indépendant de missions.js et annexes.js : progression dans mis.flags.eveil. Textes FR + EN (langue lue dans ly10.lang). */
(function () {
  'use strict';
  const LY = window.LY;

  /* ---------- glyphes : atlas 8 × 4 (dessiné une fois sur canvas) ---------- */
  const GL = ['p3', 'p4', 'p5', 'p6', 'p7', 'tr', 's3', 's5', 's7', 's9', 'eye', 'spi', 'dE', 'dS', 'dT', 'dP', 'sun', 'bird', 's4', 's6', 's8', 'cyc', 'door'];
  const GI = {}; GL.forEach((g, i) => { GI[g] = i; });
  const SCAT = ['p5', 'tr', 's5', 'eye', 'spi', 'sun', 'p5', 'tr', 'eye', 'cyc', 'door', 's7']; // glyphes semés partout
  function drawGlyph(c, id, S) {
    c.save(); c.translate(S / 2, S / 2); c.lineWidth = S * 0.045; c.lineJoin = 'round'; c.lineCap = 'round';
    const R = S * 0.38, g = c.createRadialGradient(0, 0, 0, 0, 0, R * 1.4); g.addColorStop(0, '#fff2c0'); g.addColorStop(1, '#ffa830');
    c.strokeStyle = g; c.fillStyle = g;
    const poly = (n, r, rot, fill) => { c.beginPath(); for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); fill ? c.fill() : c.stroke(); };
    const star = (n, ro, ri, rot) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * Math.PI * 2, r = i % 2 ? ri : ro; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); };
    const eye = (s) => { c.beginPath(); c.moveTo(-R * s, 0); c.quadraticCurveTo(0, -R * 0.9 * s, R * s, 0); c.quadraticCurveTo(0, R * 0.9 * s, -R * s, 0); c.closePath(); c.stroke(); c.beginPath(); c.arc(0, 0, R * 0.3 * s, 0, 7); c.fill(); };
    const k = id;
    if (k[0] === 'p') { poly(+k[1], R, -Math.PI / 2); poly(+k[1], R * 0.45, -Math.PI / 2, false); }
    else if (k === 'tr') { poly(3, R, -Math.PI / 2); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * R * 1.12, Math.sin(a) * R * 1.12); c.lineTo(Math.cos(a) * R * 1.4, Math.sin(a) * R * 1.4); c.stroke(); } c.beginPath(); c.arc(0, R * 0.12, R * 0.12, 0, 7); c.fill(); }
    else if (k[0] === 's' && k.length === 2) { star(+k[1], R * 1.15, R * 0.5, -Math.PI / 2); }
    else if (k === 'eye') { eye(1.15); for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * R * 0.35, -R * 0.62 + Math.abs(i) * R * 0.1); c.lineTo(i * R * 0.45, -R * 0.95 + Math.abs(i) * R * 0.1); c.stroke(); } }
    else if (k === 'spi') { c.beginPath(); for (let t = 0; t < 4.6 * Math.PI; t += 0.1) { const r = R * 0.07 * t * 0.8 + 1; c[t ? 'lineTo' : 'moveTo'](Math.cos(t) * r, Math.sin(t) * r); } c.stroke(); }
    else if (k === 'sun') { c.beginPath(); c.arc(0, 0, R * 0.45, 0, 7); c.stroke(); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62); c.lineTo(Math.cos(a) * R * (i % 2 ? 0.95 : 1.2), Math.sin(a) * R * (i % 2 ? 0.95 : 1.2)); c.stroke(); } }
    else if (k === 'bird') { c.beginPath(); c.moveTo(0, -R); c.quadraticCurveTo(R * 1.1, -R * 0.2, R * 0.2, R * 0.2); c.lineTo(R * 0.5, R); c.lineTo(0, R * 0.55); c.lineTo(-R * 0.5, R); c.lineTo(-R * 0.2, R * 0.2); c.quadraticCurveTo(-R * 1.1, -R * 0.2, 0, -R); c.closePath(); c.stroke(); }
    else if (k === 'cyc') { for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, R * 0.9, i * Math.PI / 2 + 0.25, (i + 1) * Math.PI / 2 - 0.25); c.stroke(); const a = (i + 1) * Math.PI / 2 - 0.25; poly(3, R * 0.16, a + Math.PI / 2); } }
    else { // porte : arche + symbole intérieur
      c.beginPath(); c.moveTo(-R * 0.7, R); c.lineTo(-R * 0.7, -R * 0.15); c.arc(0, -R * 0.15, R * 0.7, Math.PI, 0); c.lineTo(R * 0.7, R); c.closePath(); c.stroke();
      c.save(); c.translate(0, R * 0.12); c.scale(0.5, 0.5);
      if (k === 'dE') eye(1.1); else if (k === 'dS') star(5, R * 1.1, R * 0.5, -Math.PI / 2); else if (k === 'dT') poly(3, R, -Math.PI / 2, true); else if (k === 'dP') poly(5, R, -Math.PI / 2, true); c.restore();
    }
    c.restore();
  }
  function atlas(THREE) {
    const S = 128, cv = document.createElement('canvas'); cv.width = S * 8; cv.height = S * 4; const c = cv.getContext('2d');
    GL.forEach((g, i) => { c.save(); c.translate((i % 8) * S, Math.floor(i / 8) * S); c.beginPath(); c.rect(0, 0, S, S); c.clip(); drawGlyph(c, g, S); c.restore(); });
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
  }

  /* ---------- textes ---------- */
  const lang = () => { try { return localStorage.getItem('ly10.lang') === 'en' ? 'en' : 'fr'; } catch (e) { return 'fr'; } };
  const L = (o) => (typeof o === 'string' ? o : (o[lang()] || o.fr));
  const UI = {
    tag: { fr: 'Éveil', en: 'Awakening' }, on: { fr: 'L’Œil s’ouvre sur Solène…', en: 'The Eye opens over Solène…' }, off: { fr: 'L’Œil se referme. Le monde reprend son souffle.', en: 'The Eye closes. The world catches its breath.' },
    away: { fr: 'L’Éveil ne parle qu’à Solène. Reviens sur l’île.', en: 'The Awakening only speaks in Solène. Come back to the island.' },
    wrong: { fr: 'L’Œil se ferme un instant. Ce n’est pas le bon symbole.', en: 'The Eye shuts for a moment. Wrong symbol.' },
    late: { fr: 'Trop lent, le cycle s’éteint. Reprends l’étape.', en: 'Too slow — the cycle fades. Try the step again.' },
    lost: { fr: 'Tu as perdu l’oiseau de vue. Il revient vers toi.', en: 'You lost sight of the bird. It returns to you.' },
    moved: { fr: 'Ne bouge pas : l’Œil te regarde.', en: 'Stay still: the Eye is watching you.' },
    bar: { fr: 'Éveil · mission ', en: 'Awakening · mission ' }, journal: { fr: 'Journal de l’Éveil', en: 'Awakening journal' }, close: { fr: 'Fermer', en: 'Close' },
    done: { fr: 'Fait', en: 'Done' }, todo: { fr: 'À venir', en: 'Ahead' }, cur: { fr: 'En cours', en: 'Current' }, hint: { fr: 'Indice', en: 'Hint' },
    inter: { fr: 'Toucher la stèle', en: 'Touch the stele' }
  };
  const MIS = [
    { id: 'oeil', reward: 80, title: { fr: 'L’Œil s’ouvre', en: 'The Eye opens' },
      intro: { fr: 'Une voix sans bouche : « Le premier soleil est un œil. Va à la stèle du port, laisse-le te regarder. »', en: 'A mouthless voice: “The first sun is an eye. Go to the harbour stele and let it look at you.” ' },
      outro: { fr: '« Il t’a vu. Les symboles dorment sous la ville : cherche leurs angles. »', en: '“It has seen you. Symbols sleep under the city: look for their angles.”' } },
    { id: 'angles', reward: 100, title: { fr: 'Les Cinq Angles', en: 'The Five Angles' },
      intro: { fr: 'Énigme : « Cinq angles, cinq côtés, ni plus ni moins : touche la stèle qui porte la forme que l’Œil compte sur ses doigts. »', en: 'Riddle: “Five corners, five sides, no more, no less: touch the stele that carries the shape the Eye counts on its fingers.”' },
      outro: { fr: 'Le pentagone brille. Premier sceau levé.', en: 'The pentagon glows. First seal lifted.' } },
    { id: 'triangle', reward: 120, title: { fr: 'Le Triangle Rayonnant', en: 'The Radiant Triangle' },
      intro: { fr: '« Trois sommets, un centre. Touche chaque pointe du triangle gravé, puis tiens-toi en son cœur. »', en: '“Three vertices, one centre. Touch each point of the engraved triangle, then stand in its heart.”' },
      outro: { fr: 'Les rayons se rejoignent. Le triangle respire.', en: 'The rays meet. The triangle breathes.' } },
    { id: 'etoiles', reward: 140, title: { fr: 'Sept Étoiles', en: 'Seven Stars' },
      intro: { fr: '« Quatre étoiles veillent, pauvres ou riches en rayons. Réveille-les du plus pauvre au plus riche. »', en: '“Four stars keep watch, poor or rich in rays. Wake them from the poorest to the richest.”' },
      outro: { fr: 'Les étoiles s’alignent dans l’ordre des rayons.', en: 'The stars line up in the order of their rays.' } },
    { id: 'phenix', reward: 160, title: { fr: 'Le Cycle du Phénix', en: 'The Phoenix Cycle' },
      intro: { fr: '« Le feu naît, brûle, meurt, renaît. Allume quatre brasiers puis reviens au premier avant que le cycle s’éteigne. »', en: '“Fire is born, burns, dies, is reborn. Light four braziers then return to the first before the cycle fades.”' },
      outro: { fr: 'Le cycle est bouclé : le feu se souvient de toi.', en: 'The cycle is closed: the fire remembers you.' } },
    { id: 'spirale', reward: 150, title: { fr: 'La Spirale', en: 'The Spiral' },
      intro: { fr: '« Ce qui tourne s’ouvre. Suis la spirale gravée de son cœur jusqu’au bord. »', en: '“What turns, opens. Follow the engraved spiral from its heart to its edge.”' },
      outro: { fr: 'Au bord de la spirale, un souffle chaud passe.', en: 'At the spiral’s edge, a warm breath passes.' } },
    { id: 'portes', reward: 180, title: { fr: 'Les Portes', en: 'The Doors' },
      intro: { fr: '« Quatre portes, une seule garde l’Œil ouvert. Frappe à celle qui le porte en son cadre. »', en: '“Four doors, only one keeps the Eye open. Knock on the one that carries it in its frame.”' },
      outro: { fr: 'La porte s’ouvre sur… le ciel.', en: 'The door opens onto… the sky.' } },
    { id: 'regard', reward: 200, title: { fr: 'Le Regard', en: 'The Gaze' },
      intro: { fr: '« Il est temps d’être vu. Tiens-toi immobile dans le cercle pendant que le Grand Œil te regarde en face. »', en: '“It is time to be seen. Stand still in the circle while the Great Eye looks you in the face.”' },
      outro: { fr: 'L’Œil cligne, une fois, comme un salut.', en: 'The Eye blinks once, like a greeting.' } },
    { id: 'oiseau', reward: 400, title: { fr: 'L’Oiseau de Feu', en: 'The Firebird' },
      intro: { fr: '« Il est né du cycle, de la spirale et du regard. Suis l’Oiseau de Feu sans le perdre, puis attends l’aube avec lui. »', en: '“Born of cycle, spiral and gaze. Follow the Firebird without losing it, then wait for dawn with it.”' },
      outro: { fr: 'L’Oiseau se fond dans le Grand Œil. L’Éveil est accompli ; tu peux encore le retaper pour rendormir le monde.', en: 'The Firebird melts into the Great Eye. The Awakening is complete; type the code again to put the world back to sleep.' } }
  ];
  const STEPT = {
    go: { fr: 'Rejoins le sceau', en: 'Reach the seal' }, still: { fr: 'Reste immobile dans le cercle', en: 'Stay still in the circle' },
    pent: { fr: 'Touche la stèle du pentagone', en: 'Touch the pentagon stele' }, tri: { fr: 'Touche chaque sommet du triangle', en: 'Touch each vertex of the triangle' },
    heart: { fr: 'Tiens-toi au cœur du triangle', en: 'Stand in the triangle’s heart' }, stars: { fr: 'Touche les étoiles : du moins au plus de rayons', en: 'Touch the stars: fewest to most rays' },
    fire: { fr: 'Allume les brasiers puis reviens au premier', en: 'Light the braziers then return to the first' }, spiral: { fr: 'Suis la spirale vers l’extérieur', en: 'Follow the spiral outwards' },
    door: { fr: 'Frappe à la porte qui garde l’Œil ouvert', en: 'Knock on the door that keeps the Eye open' }, follow: { fr: 'Suis l’Oiseau de Feu (reste près de lui)', en: 'Follow the Firebird (stay close)' },
    dawn: { fr: 'Attends l’aube avec l’Oiseau', en: 'Wait for dawn with the Firebird' }
  };

  /* ---------- sites (Solène) : candidats, déplacés hors des collisions à l'exécution ---------- */
  const SITES = {
    port: [14, 24], vieille: [0, -20], musee: [22, -22], cathedrale: [-22, -67], parc: [-67, -22], centre: [0, -100], faubourg: [100, -20], stade: [112, -22],
    gare: [112, -67], res: [-90, 0], mer: [-60, 50], tour: [-22, -112], indus: [100, -120]
  };
  const MONUS = [[-67, -22], [-22, -67], [-22, -112], [22, -22], [112, -22], [112, -67]];

  LY.makeEveil = function (ctx) {
    const { scene, W, P, camera, sun, hemi, amb, getMis, getDrive } = ctx;
    const THREE = window.THREE;
    const E = {}, $ = (id) => document.getElementById(id);
    const mis = () => getMis();
    const say = (w, l) => LY.game && LY.game.say && LY.game.say(w, l);
    const toast = (t, s) => LY.game && LY.game.toast && LY.game.toast(t, s || 4);
    const sfx = (n) => LY.sfx && LY.sfx(n);
    const pos = () => { const d = getDrive && getDrive(); return d && d.pos ? d.pos : P.pos; };
    const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const curId = () => { try { const c = LY.planet && LY.planet.current && LY.planet.current(); return c ? c.id : 0; } catch (e) { return 0; } };
    const hash = (a, b, c) => { let h = (Math.imul(a + 7, 73856093) ^ Math.imul(b + 7, 19349663) ^ Math.imul((c || 0) + 1, 83492791)) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15; return h >>> 0; };
    const rnd = (h) => (h % 10007) / 10007;
    const TCH = () => document.body.classList.contains('touch');
    const store = () => { const g = mis(); if (!g) return { on: false, i: 0, done: 0 }; if (!g.flags.eveil) g.flags.eveil = { on: false, i: 0, done: 0 }; return g.flags.eveil; };
    const save = () => { const g = mis(); if (g && g.save) g.save(); };
    const gx = (n) => { const q = LY.gfx || {}; const lv = q.level; return lv === 'bas' ? n * 0.3 : lv === 'moyen' ? n * 0.55 : lv === 'haut' ? n * 0.85 : n; };

    /* ===== blocage / sites ===== */
    function blocked(x, z, m) {
      let s; try { s = W.near(x, z, 6); } catch (e) { return false; }
      for (const b of s) if (x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m && b.y1 > 0.5 && b.y0 < 2.2) return true;
      return false;
    }
    function freeSpot(x, z, m) {
      if (!blocked(x, z, m)) return { x, z };
      for (let r = 2; r < 40; r += 2) for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283 + r, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!blocked(px, pz, m)) return { x: px, z: pz }; }
      return { x, z };
    }
    const siteCache = {};
    function site(name) { if (!siteCache[name]) { const s = SITES[name]; siteCache[name] = freeSpot(s[0], s[1], 1.6); } return siteCache[name]; }
    const around = (c, rad, n, ph) => Array.from({ length: n }, (_, i) => { const a = (ph || 0) + (i / n) * Math.PI * 2; return freeSpot(c.x + Math.cos(a) * rad, c.z + Math.sin(a) * rad, 1.2); });

    /* ===== étapes des 9 missions (construites au départ de chaque mission) ===== */
    function build(i) {
      const T = (k) => STEPT[k];
      if (i === 0) return [{ k: 'go', at: site('port'), r: 3.2, text: T('go') }, { k: 'hold', at: site('port'), r: 5, sec: 6, text: T('still') }];
      if (i === 1) { const c = site('vieille'), p = around(c, 6, 5, 0.4); const ids = ['p3', 'p4', 'p5', 'p6', 'p7']; const o = [2, 0, 3, 1, 4].map((j) => ({ at: p[j], g: ids[j] }));
        return [{ k: 'go', at: c, r: 9, text: T('go') }, { k: 'altar', mode: 'one', items: o, right: o.findIndex((q) => q.g === 'p5'), c, text: T('pent') }]; }
      if (i === 2) { const c = site('musee'), v = around(c, 22, 3, -Math.PI / 2); return [{ k: 'altar', mode: 'order', items: v.map((a) => ({ at: a, g: 'tr' })), seq: [0, 1, 2], c, text: T('tri'), lead: true }, { k: 'hold', at: c, r: 5, sec: 4, text: T('heart') }]; }
      if (i === 3) { const c = site('cathedrale'), p = around(c, 7, 4, 0.2); const g = ['s7', 's3', 's9', 's5']; const o = g.map((q, j) => ({ at: p[j], g: q })); return [{ k: 'go', at: c, r: 10, text: T('go') }, { k: 'altar', mode: 'order', items: o, seq: [1, 3, 0, 2], c, text: T('stars') }]; }
      if (i === 4) { const p = [site('parc'), site('vieille'), site('centre'), site('tour')]; return [{ k: 'chain', pts: p.concat([p[0]]), r: 3.4, time: 300, text: T('fire') }]; }
      if (i === 5) { const c = site('faubourg'), pts = []; for (let n = 0; n < 9; n++) { const a = n * 0.85, r = 3 + n * 3.2; pts.push(freeSpot(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, 1)); } return [{ k: 'go', at: c, r: 6, text: T('go') }, { k: 'chain', pts, r: 3.2, text: T('spiral') }]; }
      if (i === 6) { const c = site('stade'), p = around(c, 6, 4, 0.7); const g = ['dS', 'dT', 'dE', 'dP']; const o = g.map((q, j) => ({ at: p[j], g: q })); return [{ k: 'go', at: c, r: 10, text: T('go') }, { k: 'altar', mode: 'one', items: o, right: 2, c, text: T('door') }]; }
      if (i === 7) { const c = site('gare'); return [{ k: 'go', at: c, r: 4, text: T('go') }, { k: 'hold', at: c, r: 4.5, sec: 18, still: true, text: T('still') }]; }
      const a = [site('res'), site('mer'), site('port'), site('vieille'), site('musee'), site('parc')]; const fin = site('centre');
      return [{ k: 'follow', pts: a.concat([fin]), text: T('follow') }, { k: 'hold', at: fin, r: 7, sec: 8, text: T('dawn') }];
    }

    /* ===== objets 3D ===== */
    const ATL = atlas(THREE);
    const glMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide,
      uniforms: { uTex: { value: ATL }, uK: { value: 0 }, uT: { value: 0 } },
      vertexShader: 'attribute vec2 aOff; varying vec2 vUv; varying float vD; void main(){ vUv=(uv+aOff)/vec2(8.,4.); vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\n p=instanceMatrix*p;\n#endif\n vec4 mv=modelViewMatrix*p; vD=-mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D uTex; uniform float uK,uT; varying vec2 vUv; varying float vD; void main(){ vec4 t=texture2D(uTex,vUv); float a=t.a*uK*(0.75+0.25*sin(uT*1.6+vD*0.05))*smoothstep(150.,60.,vD); if(a<0.01) discard; gl_FragColor=vec4(t.rgb*a*1.6,a); }'
    });
    function glyphMesh(max) {
      const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2); const off = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); off.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aOff', off); const m = new THREE.InstancedMesh(geo, glMat, max); m.count = 0; m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m); return m;
    }
    const MAXS = 260, scat = glyphMesh(MAXS), altG = glyphMesh(24);
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
    function putG(mesh, n, gl, x, y, z, size, ry, face) { // face : plaque verticale ; sinon posée au sol
      if (face) _e.set(Math.PI / 2, ry, 0, 'YXZ'); else _e.set(0, ry, 0);
      _q.setFromEuler(_e); _s.set(size, size, size); _p.set(x, y, z); _m.compose(_p, _q, _s); mesh.setMatrixAt(n, _m);
      const a = mesh.geometry.getAttribute('aOff'); a.setXY(n, GI[gl] % 8, 3 - Math.floor(GI[gl] / 8)); // v inversé (canvas -> uv)
    }
    // stèles des autels (corps instanciés)
    const stelM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 2.1, 0.36), new THREE.MeshStandardMaterial({ color: 0x3a1a10, roughness: 0.8, emissive: 0x501808, emissiveIntensity: 0.6 }), 12);
    stelM.count = 0; stelM.visible = false; stelM.frustumCulled = false; scene.add(stelM);
    // balise
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    beacon.visible = false; scene.add(beacon);
    // oiseau de feu
    const bird = new THREE.Group(), bmat = new THREE.MeshBasicMaterial({ color: 0xffc040, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const bBody = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), bmat); bBody.scale.set(0.7, 0.7, 1.7);
    const wingG = new THREE.BufferGeometry(); wingG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.6, 2.4, 0.2, -0.2, 0, 0, -0.7], 3));
    const wL = new THREE.Mesh(wingG, bmat), wR = new THREE.Mesh(wingG, bmat); wR.scale.x = -1; bird.add(bBody, wL, wR);
    const tail = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xff7a1a, size: 1.4, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    const TN = 28, tp = new Float32Array(TN * 3); tail.geometry.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tail.frustumCulled = false; scene.add(tail);
    bird.visible = tail.visible = false; scene.add(bird);

    /* ===== le Grand Œil (shader procédural : œil CIRCULAIRE — disque rond, paupière en arc, iris et pupille ronds, cils, rayons) ===== */
    const eyeMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, uniforms: { uT: { value: 0 }, uOpen: { value: 1 }, uK: { value: 0 }, uLook: { value: new THREE.Vector2() }, uGlow: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: [
        'varying vec2 vUv; uniform float uT,uOpen,uK,uGlow; uniform vec2 uLook;',
        'void main(){ vec2 p=(vUv-.5)*2.; float r=length(p), ang=atan(p.y,p.x);',
        ' float rays=pow(abs(sin(ang*14.+uT*.25)),8.)*smoothstep(1.,.5,r)*smoothstep(.55,.72,r);',
        ' float halo=smoothstep(1.,.35,r)*.3*(.7+uGlow*.6); vec3 col=vec3(1.,.5,.12)*(halo+rays*.55); float a=halo+rays*.55;',
        ' float R=.6; float chord=uOpen*sqrt(max(R*R-p.x*p.x,0.)); float inEye=smoothstep(R+.012,R-.012,r)*smoothstep(chord+.012,chord-.012,abs(p.y));',
        ' float rim=smoothstep(.022,.0,abs(r-R)); float edge=rim*smoothstep(chord+.03,chord-.01,abs(p.y))*.9+smoothstep(.025,.0,abs(abs(p.y)-chord))*step(abs(p.x),R)*.9;',
        ' float arc=smoothstep(.028,.0,abs(r-(R+.055)))*smoothstep(-.25,.15,p.y)*step(.12,uOpen);',
        ' float lash=step(.5,fract(ang*4.456+.5))*step(R+.075,r)*step(r,R+.14)*smoothstep(-.1,.3,p.y)*.7*step(.12,uOpen);',
        ' vec3 scl=mix(vec3(.55,.16,.06),vec3(1.,.82,.45),1.-r*1.2); col=mix(col,scl,inEye); a=mix(a,1.,inEye);',
        ' vec2 c=uLook*vec2(.26,.2); vec2 d=p-c; float dr=length(d); float ia=atan(d.y,d.x);',
        ' float ir=smoothstep(.31,.295,dr); vec3 ic=mix(vec3(.95,.5,.06),vec3(1.,.9,.4),smoothstep(.3,.1,dr)); ic*=.82+.18*sin(ia*38.+uT*.4); ic=mix(ic,vec3(.35,.1,.02),smoothstep(.25,.3,dr));',
        ' float pu=smoothstep(.125,.11,dr); ic=mix(ic,vec3(.02,0.,0.),pu); ic+=vec3(1.,.6,.2)*smoothstep(.15,.125,dr)*(1.-pu)*.25;',
        ' col=mix(col,ic,ir*inEye); col+=vec3(1.,.7,.25)*(edge+arc+lash)*(.9+uGlow); a=max(a,(edge+arc+lash)*uK);',
         ' gl_FragColor=vec4(col,clamp(a,0.,1.)*uK); }'
      ].join('\n')
    });
    const eyeG = new THREE.Group(), eyeP = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), eyeMat); eyeP.renderOrder = 2; eyeG.add(eyeP); eyeG.visible = false; scene.add(eyeG);

    /* ===== sons (propre AudioContext, créé au geste de l'appui sur la touche) ===== */
    let AC = null, drone = null;
    const vol = () => { try { const v = LY.debug && LY.debug.audio && LY.debug.audio.sfxVol; return v == null ? 0.7 : v; } catch (e) { return 0.7; } };
    function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } } if (AC && AC.state === 'suspended') AC.resume().catch(() => {}); return AC; }
    function tone(f, t0, dur, g, type) { const a = ac(); if (!a) return; const o = a.createOscillator(), n = a.createGain(); o.type = type || 'sine'; o.frequency.value = f; n.gain.setValueAtTime(0, a.currentTime + t0); n.gain.linearRampToValueAtTime(g * vol(), a.currentTime + t0 + 0.02); n.gain.exponentialRampToValueAtTime(0.0005, a.currentTime + t0 + dur); o.connect(n); n.connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + dur + 0.05); }
    function arp(up) { const n = up ? [262, 330, 392, 523, 659] : [659, 523, 392, 330, 262]; n.forEach((f, i) => tone(f, i * 0.11, 1.1, 0.09, 'triangle')); }
    function startDrone() { const a = ac(); if (!a || drone) return; const g = a.createGain(); g.gain.value = 0; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; f.connect(g); g.connect(a.destination);
      const os = [55, 82.7, 110.4].map((hz, i) => { const o = a.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = hz; o.connect(f); o.start(); return o; }); drone = { g, os, f }; }
    function stopDrone() { if (!drone) return; const d = drone; drone = null; try { d.g.gain.linearRampToValueAtTime(0, AC.currentTime + 0.8); setTimeout(() => d.os.forEach((o) => { try { o.stop(); } catch (e) {} }), 1000); } catch (e) {} }

    /* ===== interface : panneau, journal, balises ===== */
    const css = document.createElement('style');
    css.textContent = '#evMis{display:none;width:100%;background:rgba(40,12,6,.78);border:1px solid #ffb347;border-left:3px solid #ffd27a;border-radius:12px;padding:8px 12px 9px;margin-bottom:6px;backdrop-filter:blur(4px);color:#ffe6b8}#evMis.on{display:block}#evMis i{display:block;font-style:normal;font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:#ffb347}#evMis b{display:block;font-size:14px}#evMis p{margin:2px 0 4px;font-size:12px;opacity:.9}#evMis .bar{height:3px;background:rgba(255,179,71,.2);border-radius:2px;overflow:hidden}#evMis .bar div{height:100%;width:0;background:linear-gradient(90deg,#ff8a1a,#ffe08a)}#evMis .row{display:flex;justify-content:space-between;font-size:11px;opacity:.85;margin-bottom:3px}'
      + '#evBtn{display:none;position:fixed;right:10px;bottom:10px;z-index:30;min-width:44px;min-height:44px;border-radius:22px;border:1px solid #ffb347;background:rgba(40,12,6,.82);color:#ffd27a;font-size:20px;cursor:pointer}#evBtn.on{display:block}body.touch #evBtn.on{bottom:auto;top:calc(var(--st) + 7px);right:calc(var(--sr) + 170px)}body.touch #evMis{position:fixed;left:var(--sl);top:calc(var(--st) + 120px);width:min(230px,26vw);margin:0;padding:5px 10px 6px}body.touch #evMis.on ~ #mis{display:none}'
      + '#evJ{display:none;position:fixed;inset:0;z-index:60;background:rgba(20,6,3,.9);color:#ffe6b8;overflow:auto;padding:18px}#evJ.on{display:block}#evJ h2{margin:0 0 4px;color:#ffd27a;font-weight:600}#evJ li{margin:8px 0;list-style:none;padding:8px 10px;border-left:3px solid #7a3a10;background:rgba(255,179,71,.06);border-radius:6px}#evJ li.d{border-color:#ffd27a}#evJ li.c{border-color:#ff8a1a;background:rgba(255,138,26,.14)}#evJ small{display:block;opacity:.75;margin-top:3px}#evJ button{min-height:44px;padding:0 18px;margin-top:12px;border-radius:10px;border:1px solid #ffb347;background:rgba(255,179,71,.15);color:#ffd27a}';
    document.head.appendChild(css);
    const hudHost = $('mis') && $('mis').parentNode;
    const panel = document.createElement('div'); panel.id = 'evMis'; panel.innerHTML = '<i></i><b></b><p></p><div class="row"><span></span><em></em></div><div class="bar"><div></div></div>';
    if (hudHost) hudHost.insertBefore(panel, $('mis')); else document.body.appendChild(panel);
    const pI = panel.querySelector('i'), pB = panel.querySelector('b'), pP = panel.querySelector('p'), pS = panel.querySelector('.row span'), pT = panel.querySelector('.row em'), pBar = panel.querySelector('.bar div');
    const btn = document.createElement('button'); btn.id = 'evBtn'; btn.textContent = '◉'; btn.setAttribute('aria-label', 'Éveil'); document.body.appendChild(btn);
    const jr = document.createElement('div'); jr.id = 'evJ'; document.body.appendChild(jr);
    function journal(open) {
      if (open === false) { jr.classList.remove('on'); return; }
      const s = store(); let h = '<h2>◉ ' + L(UI.journal) + '</h2><small>' + L(UI.tag) + ' · ' + Math.min(s.i, MIS.length) + '/' + MIS.length + '</small><ul style="padding:0">';
      MIS.forEach((m, i) => { const st = i < s.i ? 'd' : i === s.i ? 'c' : ''; h += '<li class="' + st + '"><b>' + (i + 1) + '. ' + L(m.title) + '</b> — ' + (i < s.i ? L(UI.done) : i === s.i ? L(UI.cur) : L(UI.todo)) + (i <= s.i ? '<small>' + L(m.intro) + '</small>' : '') + '<small>+' + m.reward + ' ₡</small></li>'; });
      jr.innerHTML = h + '</ul><button id="evJx">' + L(UI.close) + '</button>'; jr.classList.add('on'); jr.querySelector('#evJx').onclick = () => journal(false);
    }
    btn.addEventListener('click', () => journal(!jr.classList.contains('on')));
    addEventListener('keydown', (e) => { if (e.code === 'KeyY' && !e.repeat && E.on && LY.debug && LY.debug.playing && !isField(e.target)) journal(!jr.classList.contains('on')); });

    /* ===== état de mission ===== */
    let cur = null, noteT = 0, tgt = null, altarI = 0, altarSel = null;
    const stepNow = () => (cur ? cur.steps[cur.s] : null);
    function startMission() {
      const s = store();
      if (s.i >= MIS.length) { cur = null; return; }
      cur = { i: s.i, s: 0, steps: build(s.i), t: 0, prog: 0, n: 0, seq: 0, birdI: 0 }; sayIntro(); enterStep();
    }
    function sayIntro() { const m = MIS[cur.i]; say(L(UI.tag), L(m.intro)); toast(L(UI.bar) + (cur.i + 1) + ' — ' + L(m.title), 4); arp(true); }
    function enterStep() {
      const st = stepNow(); if (!st) { endMission(); return; }
      cur.t = 0; cur.prog = 0; cur.n = 0; cur.seq = 0; cur.birdI = 0;
      if (st.k === 'altar') setAltars(st); else setAltars(null);
      if (st.k === 'follow') { bird.position.set(st.pts[0].x, 3, st.pts[0].z); tail.visible = bird.visible = true; cur.bp = { x: st.pts[0].x, z: st.pts[0].z }; cur.birdI = 1; tp.fill(0); }
      else if (cur && cur.bp) { tail.visible = bird.visible = false; }
    }
    function nextStep() { cur.s++; sfx('check'); enterStep(); }
    function endMission() {
      const m = MIS[cur.i], s = store(); s.i = cur.i + 1; s.done = (s.done || 0) + 1; save(); setAltars(null); tail.visible = bird.visible = false;
      const g = mis(); if (g && g.pay) g.pay(m.reward); if (LY.prog && LY.prog.gain) LY.prog.gain(m.reward, 'terre');
      const b = $('misBanner'); if (b) { b.querySelector('i').textContent = L(UI.tag) + ' ' + (cur.i + 1) + '/' + MIS.length; b.querySelector('b').textContent = L(m.title) + ' · +' + m.reward + ' ₡'; b.classList.remove('fail'); b.classList.add('on'); bannerT = 3.6; }
      say(L(UI.tag), L(m.outro)); sfx('win'); arp(true); cur = null; noteT = 2.5; glow = 1;
    }
    let bannerT = 0, glow = 0;
    function setAltars(st) {
      if (!st) { stelM.count = 0; altG.count = 0; stelM.visible = altG.visible = false; altarsNow = []; return; }
      altarsNow = st.items.map((it, i) => ({ x: it.at.x, z: it.at.z, g: it.g, i, lit: false }));
      const c = st.c || altarsNow[0]; let n = 0;
      altarsNow.forEach((a, i) => {
        const ry = Math.atan2(c.x - a.x, c.z - a.z) || 0; a.ry = ry;
        _e.set(0, ry, 0); _q.setFromEuler(_e); _s.set(1, 1, 1); _p.set(a.x, 1.05, a.z); _m.compose(_p, _q, _s); stelM.setMatrixAt(i, _m);
        putG(altG, i, a.g, a.x + Math.sin(ry) * 0.2, 1.4, a.z + Math.cos(ry) * 0.2, 0.7, ry, true); n++;
      });
      stelM.count = altG.count = n; stelM.instanceMatrix.needsUpdate = true; altG.instanceMatrix.needsUpdate = true; altG.geometry.getAttribute('aOff').needsUpdate = true; stelM.visible = altG.visible = true;
    }
    let altarsNow = [];
    function touchAltar(a) {
      const st = stepNow(); if (!st || st.k !== 'altar') return;
      if (st.mode === 'one') { if (a.i === st.right) { sfx('ignite'); nextStep(); } else wrong(); }
      else { const need = st.seq[cur.seq]; if (a.i === need) { cur.seq++; a.lit = true; sfx('ora'); tone(330 + cur.seq * 110, 0, 0.9, 0.1, 'triangle'); if (cur.seq >= st.seq.length) nextStep(); } else { cur.seq = 0; altarsNow.forEach((q) => { q.lit = false; }); wrong(); } }
    }
    function wrong() { sfx('fail'); toast(L(UI.wrong), 3); blink = 1; }
    let blink = 0;
    for (let k = 0; k < 6; k++) W.interactions.push({
      get x() { const a = altarsNow[k]; return a && cur ? a.x : 1e6; }, get z() { const a = altarsNow[k]; return a ? a.z : 0; }, get y() { return P.pos.y; }, r: 2.4,
      get label() { const a = altarsNow[k]; return a ? '◉ ' + L(UI.inter) : ''; }, act: () => { const a = altarsNow[k]; if (a) touchAltar(a); }
    });

    /* ===== bascule ===== */
    let kk = 0, cur7 = 0, lastKey = 0, tapN = 0, tapT = 0;
    const isField = (t) => !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable));
    E.on = false;
    E.set = function (v, quiet) {
      v = !!v; if (E.on === v) return; E.on = v; const s = store(); s.on = v; save(); document.body.classList.toggle('eveil', v);
      btn.classList.toggle('on', v); panel.classList.toggle('on', false); journal(false);
      if (v) { startDrone(); if (!quiet) { arp(true); toast(L(UI.on), 4); } blink = 1; cur = null; wait = 0; } else { stopDrone(); if (!quiet) { arp(false); toast(L(UI.off), 4); } cur = null; setAltars(null); tail.visible = bird.visible = false; beacon.visible = false; panel.classList.remove('on'); }
    };
    E.toggle = () => E.set(!E.on);
    addEventListener('keydown', (e) => {
      if (e.repeat) return; if (e.code !== 'Digit7' && e.code !== 'Numpad7' && e.key !== '7') { cur7 = 0; return; }
      if (isField(e.target) || !(LY.debug && LY.debug.playing)) { cur7 = 0; return; }
      const t = performance.now(); if (t - lastKey > 1500) cur7 = 0; lastKey = t; if (++cur7 >= 7) { cur7 = 0; ac(); E.toggle(); }
    });
    const clk = $('clock');
    if (clk) clk.addEventListener('pointerdown', () => { const t = performance.now(); if (t - tapT > 700) tapN = 0; tapT = t; if (++tapN >= 7) { tapN = 0; ac(); if (LY.debug && LY.debug.playing) E.toggle(); } });

    /* ===== ciel / lumière sous l'Œil ===== */
    let K = 0, wait = 0, blinkT = 3, blinkP = 0, lookX = 0, lookY = 0, chimeT = 6;
    const mixc = (v, r, g, b, k) => { if (v.isColor) { v.r += (r - v.r) * k; v.g += (g - v.g) * k; v.b += (b - v.b) * k; } else { v.x += (r - v.x) * k; v.y += (g - v.y) * k; v.z += (b - v.z) * k; } };
    function sky(dt) {
      const k = K; if (k < 0.002) return; const u = W.sky.material.uniforms;
      mixc(u.uZen.value, 0.2, 0.04, 0.05, k); mixc(u.uMid.value, 0.6, 0.18, 0.08, k); mixc(u.uHor.value, 1.0, 0.52, 0.12, k); mixc(u.uLow.value, 0.4, 0.12, 0.06, k); mixc(u.uCloud.value, 1.0, 0.42, 0.16, k);
      if (u.uGlow && u.uGlow.value) mixc(u.uGlow.value, 1.0, 0.6, 0.15, k); if (u.uDisc && u.uDisc.value && u.uDisc.value.multiplyScalar) u.uDisc.value.multiplyScalar(1 - k);
      u.uSunK.value *= 1 - k * 0.9; u.uStars.value = Math.max(u.uStars.value, k * 0.9);
      const tf = 0.5 + 0; if (scene.fog) { mixc(scene.fog.color, 0.36, 0.13, 0.07, k * tf); if (scene.background && scene.background.isColor) scene.background.copy(scene.fog.color); LY.FOG.copy(scene.fog.color); }
      sun.color.lerp(_c.set(1.0, 0.5, 0.2), k * 0.55); hemi.color.lerp(_c.set(1.0, 0.45, 0.2), k * 0.5); hemi.groundColor.lerp(_c.set(0.28, 0.08, 0.05), k * 0.5); amb.color.lerp(_c.set(0.5, 0.2, 0.12), k * 0.5);
    }
    const _c = new THREE.Color();
    function eye(dt, T) {
      eyeMat.uniforms.uK.value = K; eyeG.visible = K > 0.01; glMat.uniforms.uK.value = K; glMat.uniforms.uT.value = T;
      if (!eyeG.visible) return;
      const far = camera.far || 500, dd = Math.min(380, far * 0.86), dir = _p.copy(LY.SUN_DIR); dir.y = Math.max(dir.y, 0.34); dir.normalize();
      eyeG.position.copy(camera.position).addScaledVector(dir, dd); eyeG.quaternion.copy(camera.quaternion); const sz = dd * 1.15; eyeP.scale.set(sz, sz, 1);
      blinkT -= dt; if (blinkT <= 0) { blinkP = 1; blinkT = 4 + Math.random() * 5; } if (blink > 0) { blinkP = Math.max(blinkP, blink); blink = 0; }
      blinkP = Math.max(0, blinkP - dt * 3.2); const open = Math.max(0.05, 1 - Math.sin(Math.min(1, blinkP) * Math.PI * (blinkP > 0.5 ? 1 : 1)) * 0.0 - (blinkP > 0 ? Math.sin(blinkP * Math.PI) : 0));
      eyeMat.uniforms.uOpen.value = open * (0.9 + 0.1 * Math.sin(T * 0.4)); eyeMat.uniforms.uT.value = T; eyeMat.uniforms.uGlow.value = glow;
      // regard : pupille vers le joueur (en coordonnées d'écran), lissée
      _v.set(pos().x, pos().y + 1.4, pos().z).project(camera); const ep = _w.copy(eyeG.position).project(camera);
      const tx = Math.max(-1, Math.min(1, (_v.x - ep.x) * 1.4)), ty = Math.max(-1, Math.min(1, (_v.y - ep.y) * 1.4));
      lookX += (tx - lookX) * Math.min(1, dt * 1.4); lookY += (ty - lookY) * Math.min(1, dt * 1.4); eyeMat.uniforms.uLook.value.set(lookX, lookY);
    }
    const _v = new THREE.Vector3(), _w = new THREE.Vector3();

    /* ===== glyphes gravés (sol, murs, monuments), semés par cellules déterministes ===== */
    let cellKey = '', cellT = 0;
    function scatter() {
      const p = pos(), cs = 18, cx = Math.floor(p.x / cs), cz = Math.floor(p.z / cs), key = cx + ',' + cz;
      if (key === cellKey) return; cellKey = key; let n = 0; const cap = Math.round(gx(MAXS)), rad = 5;
      for (const [mx, mz] of MONUS) if (n < cap && Math.hypot(mx - p.x, mz - p.z) < 160) { putG(scat, n++, 'sun', mx, 0.2, mz, 9, 0); putG(scat, n++, 'eye', mx, 0.21, mz, 3.4, 0); }
      for (let i = -rad; i <= rad && n < cap; i++) for (let j = -rad; j <= rad && n < cap; j++) {
        const X = cx + i, Z = cz + j, h = hash(X, Z, 11); if (h % 5 > 1) continue;
        const x = X * cs + rnd(h >>> 3) * cs, z = Z * cs + rnd(h >>> 7) * cs; if (blocked(x, z, 0.8)) continue;
        putG(scat, n++, SCAT[(h >>> 5) % SCAT.length], x, 0.2, z, 1.4 + (h % 3) * 0.55, rnd(h >>> 9) * 6.283);
      }
      // murs : faces de bâtiments proches
      let wn = 0; const wcap = Math.min(cap, n + Math.round(gx(70)));
      let S; try { S = W.near(p.x, p.z, 55); } catch (e) { S = []; }
      for (const b of S) {
        if (n >= wcap || b.y1 - b.y0 < 4) continue; const h = hash(Math.round(b.x0), Math.round(b.z0), 5); if (h % 3) continue;
        const f = (h >>> 4) % 4, bx = (b.x0 + b.x1) / 2, bz = (b.z0 + b.z1) / 2, y = Math.min(b.y0 + 2.4, b.y1 - 1), gl = SCAT[(h >>> 8) % SCAT.length];
        const wx = b.x0 + rnd(h >>> 3) * (b.x1 - b.x0), wz = b.z0 + rnd(h >>> 5) * (b.z1 - b.z0);
        if (f === 0) putG(scat, n++, gl, wx, y, b.z0 - 0.04, 2.2, 0, true); else if (f === 1) putG(scat, n++, gl, wx, y, b.z1 + 0.04, 2.2, Math.PI, true);
        else if (f === 2) putG(scat, n++, gl, b.x0 - 0.04, y, wz, 2.2, -Math.PI / 2, true); else putG(scat, n++, gl, b.x1 + 0.04, y, wz, 2.2, Math.PI / 2, true);
      }
      scat.count = n; scat.instanceMatrix.needsUpdate = true; scat.geometry.getAttribute('aOff').needsUpdate = true;
    }

    /* ===== mise à jour par image ===== */
    function panelSet(type, title, obj, info, time, bar) { pI.textContent = type; pB.textContent = title; pP.textContent = obj; pS.textContent = info; pT.textContent = time; pBar.style.width = Math.round(Math.max(0, Math.min(1, bar)) * 100) + '%'; panel.classList.add('on'); }
    const fmtT = (s) => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.max(0, Math.floor(s % 60))).padStart(2, '0');
    let lastP = null, still = 0;
    let restored = false;
    E.update = function (dt, T) {
      if (!restored) { restored = true; E.restore(); }
      const target = E.on ? 1 : 0; K += (target - K) * Math.min(1, dt * 0.9); if (Math.abs(K - target) < 0.003) K = target;
      if (glow > 0) glow = Math.max(0, glow - dt * 0.5); if (bannerT > 0 && (bannerT -= dt) <= 0) { const b = $('misBanner'); if (b && !(mis() && mis().active)) b.classList.remove('on'); }
      sky(dt); eye(dt, T);
      if (drone && AC) { try { drone.g.gain.value += (K * 0.06 * vol() - drone.g.gain.value) * Math.min(1, dt * 2); } catch (e) {} }
      scat.visible = K > 0.01; if (scat.visible) scatter(); else cellKey = '';
      if (!E.on) { beacon.visible = false; return; }
      if (E.on && AC) { chimeT -= dt; if (chimeT <= 0) { chimeT = 8 + Math.random() * 9; tone([523, 587, 659, 784][Math.floor(Math.random() * 4)], 0, 2.2, 0.035, 'sine'); } }
      const p = pos();
      if (curId() !== 0) { panelSet(L(UI.tag), '◉', L(UI.away), '', '', 0); beacon.visible = false; return; }
      if (!cur) { if (store().i >= MIS.length) { panelSet(L(UI.tag), '◉ ' + L(UI.tag) + ' ' + MIS.length + '/' + MIS.length, L(UI.done), '', '', 1); beacon.visible = false; return; } wait -= dt; if (wait > 0 || noteT > 0 && (noteT -= dt) > 0) return; startMission(); if (!cur) return; }
      const st = stepNow(); if (!st) return; cur.t += dt;
      const m = MIS[cur.i], head = L(UI.bar) + (cur.i + 1) + '/' + MIS.length + ' · ' + m.reward + ' ₡';
      let info = '', time = '', bar = 0, at = null;
      if (st.k === 'go') { at = st.at; const d = dist(p, at); info = Math.round(d) + ' m'; if (d < st.r) { nextStep(); return; } }
      else if (st.k === 'hold') {
        at = st.at; const d = dist(p, at), inside = d < st.r; let mv = 0;
        if (lastP) mv = Math.hypot(p.x - lastP.x, p.z - lastP.z) / Math.max(dt, 1e-3);
        const calm = !st.still || mv < 1.2;
        cur.prog = inside && calm ? cur.prog + dt : Math.max(0, cur.prog - dt * (inside ? 1.5 : 0.5));
        if (inside && !calm) info = L(UI.moved); else info = inside ? Math.floor(cur.prog / st.sec * 100) + ' %' : Math.round(d) + ' m';
        bar = cur.prog / st.sec; if (st.still && inside) glow = Math.max(glow, cur.prog / st.sec); if (cur.prog >= st.sec) { nextStep(); return; }
      }
      else if (st.k === 'chain') {
        const q = st.pts[Math.min(cur.n, st.pts.length - 1)]; at = q; const d = dist(p, q); info = (cur.n + 1) + '/' + st.pts.length + ' · ' + Math.round(d) + ' m';
        if (st.time) { const left = st.time - cur.t; time = fmtT(left); bar = cur.n / st.pts.length; if (cur.n > 0 && left <= 0) { toast(L(UI.late), 4); sfx('fail'); cur.n = 0; cur.t = 0; blink = 1; } if (cur.n === 0) cur.t = Math.min(cur.t, 0); } else bar = cur.n / st.pts.length;
        if (d < st.r) { cur.n++; tone(392 + cur.n * 60, 0, 0.8, 0.1, 'triangle'); if (cur.n >= st.pts.length) { nextStep(); return; } }
      }
      else if (st.k === 'altar') { const o = st.mode === 'order' ? st.seq[cur.seq] : st.right; at = altarsNow[st.mode === 'order' ? st.seq[0] : 0]; const near = altarsNow.reduce((b, a) => Math.min(b, dist(p, a)), 1e9); info = st.mode === 'order' ? cur.seq + '/' + st.seq.length : Math.round(near) + ' m'; bar = st.mode === 'order' ? cur.seq / st.seq.length : 0; at = st.c || at; }
      else if (st.k === 'follow') {
        const dest = st.pts[Math.min(cur.birdI, st.pts.length - 1)], bp = cur.bp, dp = dist(p, bp);
        if (dp < 26) { const dd = dist(bp, dest); if (dd < 2.5) { cur.birdI++; if (cur.birdI >= st.pts.length) { nextStep(); return; } } else { const sp = Math.min(dd, 7.5 * dt); bp.x += (dest.x - bp.x) / dd * sp; bp.z += (dest.z - bp.z) / dd * sp; } }
        else if (dp > 70) { bp.x += (p.x - bp.x) * Math.min(1, dt * 0.8); bp.z += (p.z - bp.z) * Math.min(1, dt * 0.8); if (!cur.lostT || cur.t - cur.lostT > 6) { cur.lostT = cur.t; toast(L(UI.lost), 3); } }
        bird.position.set(bp.x, 3 + Math.sin(T * 2) * 0.4, bp.z); bird.rotation.y = Math.atan2(dest.x - bp.x, dest.z - bp.z) + Math.PI; wL.rotation.z = Math.sin(T * 9) * 0.6; wR.rotation.z = -Math.sin(T * 9) * 0.6;
        for (let i = TN - 1; i > 0; i--) { tp[i * 3] = tp[i * 3 - 3]; tp[i * 3 + 1] = tp[i * 3 - 2]; tp[i * 3 + 2] = tp[i * 3 - 1]; } tp[0] = bp.x; tp[1] = bird.position.y; tp[2] = bp.z; tail.geometry.attributes.position.needsUpdate = true;
        at = bp; info = Math.round(dp) + ' m'; bar = cur.birdI / st.pts.length;
      }
      lastP = { x: p.x, z: p.z };
      cur.target = at;
      if (at) { beacon.visible = true; beacon.position.set(at.x, 20, at.z); beacon.material.opacity = 0.22 + Math.sin(T * 4) * 0.08; } else beacon.visible = false;
      if (st.k === 'follow' && bird.visible) { /* balise sur l'oiseau */ }
      panelSet(head, L(m.title), L(st.text), info, time, bar);
    };
    E.marks = function () { return E.on && cur && cur.target && curId() === 0 ? [{ x: cur.target.x, z: cur.target.z, col: '#ffd27a', lbl: '◉', edge: true, far: true }] : []; };

    /* ===== persistance au chargement + débogage ===== */
    E.restore = function () { const g = mis(); if (g && g.flags && g.flags.eveil && g.flags.eveil.on && !E.on) { E.on = true; document.body.classList.add('eveil'); btn.classList.add('on'); K = 1; startDroneLater = true; } };
    let startDroneLater = false;
    addEventListener('pointerdown', () => { if (startDroneLater && E.on) { startDroneLater = false; startDrone(); } }, { once: false });
    E.state = () => ({ on: E.on, k: +K.toFixed(2), i: store().i, done: store().done || 0, s: cur ? cur.s : -1, step: cur && stepNow() ? stepNow().k : null, id: cur ? MIS[cur.i].id : null, eye: eyeG.visible, eyeShape: 'rond', glyphs: scat.count, altars: altarsNow.length, target: cur ? cur.target : null });
    E.step = (sec) => { for (let t = 0; t < sec; t += 0.1) E.update(0.1, performance.now() / 1000); };
    E.skip = () => { if (!cur) { wait = 0; noteT = 0; E.update(0.1, 0); } if (cur) endMission(); };
    E.touch = (i) => { const a = altarsNow[i]; if (a) touchAltar(a); };
    E.altars = () => altarsNow.map((a) => ({ x: a.x, z: a.z, g: a.g }));
    E.steps = () => (cur ? cur.steps : null);
    E.bird = () => (cur && cur.bp ? { x: cur.bp.x, z: cur.bp.z } : null);
    E.missions = MIS.length;
    E.texts = () => ({ MIS, STEPT, UI });
    E.journal = journal;
    Object.defineProperty(E, 'active', { get: () => !!cur });
    return E;
  };
})();
