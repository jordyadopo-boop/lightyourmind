/* LY10 — Voyage piloté : de l'orbite terrestre à Néo-Ardent, aux commandes de la navette.
   Balises (anneaux) à franchir, guidage (flèche + distance), vue cockpit / vue poursuite, atterrissage. */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  LY.makeVoyage = function (ctx) {
    const { scene, P, hero, camera, hemi, amb, sun, getCam, getJoy, held, keys, arche, ly10, isTouch } = ctx;
    const G = LY.gfx;
    const V = { active: false, view: 3, phase: '', passed: 0, missed: 0, landed: false, done: 0 };
    const BASE = new THREE.Vector3(0, 1600, 0);
    const root = new THREE.Group(); root.visible = false; scene.add(root);

    /* ---------- Parcours : balises ---------- */
    // [x, y, z, rayon, phase]  (repère local, -z = cap sur LY10)
    const COURSE = [
      [0, 0, -170, 16, 0], [26, 8, -340, 15, 0], [-10, 18, -520, 14, 0], [-40, 4, -700, 14, 0],
      [0, 0, -900, 22, 1], [30, -10, -1250, 20, 1], [-20, 6, -1620, 20, 1], [0, 0, -2000, 18, 1],
      [18, -20, -2220, 15, 2], [0, -40, -2420, 15, 2]
    ];
    const PAD = new THREE.Vector3(0, -70, -2700);
    const PHASES = ['Orbite terrestre', 'Saut — 0,995 c', 'Approche de LY10', 'Atterrissage'];
    const VMAX = [60, 150, 55, 32];
    const rings = [];
    const ringCol = [0xffb050, 0xff4fd8, 0xff8a3c];
    for (let i = 0; i < COURSE.length; i++) {
      const [x, y, z, r, ph] = COURSE[i];
      const grp = new THREE.Group(); grp.position.set(x, y, z);
      const mat = new THREE.MeshBasicMaterial({ color: ringCol[ph], fog: false, transparent: true, opacity: 0.95 });
      const tor = new THREE.Mesh(new THREE.TorusGeometry(r, ph === 1 ? 1.1 : 0.8, 8, 40), mat); grp.add(tor);
      const halo = new THREE.Mesh(new THREE.RingGeometry(r * 0.96, r * 1.25, 40), new THREE.MeshBasicMaterial({ color: ringCol[ph], fog: false, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      grp.add(halo);
      for (let k = 0; k < 4; k++) { // feux de balise
        const b = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2b0, fog: false }));
        const a = k * Math.PI / 2 + Math.PI / 4; b.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); grp.add(b);
      }
      root.add(grp);
      // normale = direction du parcours (vers la balise suivante, ou vers la plateforme)
      const nxt = i + 1 < COURSE.length ? new THREE.Vector3(...COURSE[i + 1].slice(0, 3)) : PAD;
      const prv = i > 0 ? new THREE.Vector3(...COURSE[i - 1].slice(0, 3)) : new THREE.Vector3(0, 0, 0);
      const n = nxt.clone().sub(prv).normalize();
      grp.lookAt(grp.position.clone().add(n));
      rings.push({ grp, mat, c: grp.position.clone(), n, r, ph, state: 0 });
    }
    V.rings = rings.length;

    /* ---------- Sol de LY10 + plateforme d'atterrissage ---------- */
    const ground = new THREE.Group(); ground.position.copy(PAD); root.add(ground);
    {
      const g = new THREE.Mesh(new THREE.CircleGeometry(900, 48), new THREE.MeshLambertMaterial({ color: 0x5a2a18 }));
      g.rotation.x = -Math.PI / 2; g.position.y = -0.6; ground.add(g);
      const dunes = new THREE.Mesh(new THREE.RingGeometry(120, 900, 48, 1), new THREE.MeshBasicMaterial({ color: 0x8a4422, transparent: true, opacity: 0.35, depthWrite: false }));
      dunes.rotation.x = -Math.PI / 2; dunes.position.y = -0.4; ground.add(dunes);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(22, 24, 1.2, 40), new THREE.MeshLambertMaterial({ color: 0x3a2a24 }));
      ground.add(pad);
      const mark = new THREE.Mesh(new THREE.RingGeometry(9, 11, 40), new THREE.MeshBasicMaterial({ color: 0xffc86b, side: THREE.DoubleSide }));
      mark.rotation.x = -Math.PI / 2; mark.position.y = 0.62; ground.add(mark);
      const h = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ map: LY.textTexture('H', { color: '#ff9a3c', size: 200, w: 256, h: 256, blur: 6 }), transparent: true, depthWrite: false }));
      h.rotation.x = -Math.PI / 2; h.position.y = 0.64; ground.add(h);
      V.padLights = [];
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2;
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff9a3c, fog: false }));
        l.position.set(Math.cos(a) * 23, 1, Math.sin(a) * 23); ground.add(l); V.padLights.push(l);
      }
      // tours de Néo-Ardent à l'horizon
      for (let k = 0; k < 26; k++) {
        const a = k / 26 * Math.PI * 2 + 0.2, d = 160 + (k * 53) % 220, hh = 20 + (k * 37) % 70;
        const t = new THREE.Mesh(new THREE.BoxGeometry(10, hh, 10), new THREE.MeshLambertMaterial({ color: k % 3 ? 0x6a3a28 : 0x7a4a30, emissive: 0x3a1408 }));
        t.position.set(Math.cos(a) * d, hh / 2, Math.sin(a) * d); ground.add(t);
      }
    }

    /* ---------- Traînées du saut ---------- */
    let streaks = null;
    function buildStreaks() {
      if (streaks) { root.remove(streaks); streaks.geometry.dispose(); }
      const n = { bas: 120, moyen: 240, haut: 400, ultra: 600 }[G.level] || 240;
      const pos = new Float32Array(n * 6);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = 12 + Math.random() * 60, z = -Math.random() * 400;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        pos.set([x, y, z, x, y, z + 18 + Math.random() * 20], i * 6);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      streaks = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffc890, transparent: true, opacity: 0, fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
      streaks.frustumCulled = false; root.add(streaks);
    }
    buildStreaks();
    if (G.onChange) G.onChange(() => buildStreaks());

    /* ---------- Navette ---------- */
    const craft = new THREE.Group(); root.add(craft);
    const hull = new THREE.MeshLambertMaterial({ color: 0xf2dcc0 });
    const dark = new THREE.MeshLambertMaterial({ color: 0x4a2a20 });
    const glowM = new THREE.MeshBasicMaterial({ color: 0xffb050 });
    const ext = new THREE.Group(); craft.add(ext); // parties extérieures (cachées en vue cockpit)
    {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 7, 12), hull); body.rotation.x = Math.PI / 2; ext.add(body);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.6, 12), hull); nose.rotation.x = -Math.PI / 2; nose.position.z = -4.8; ext.add(nose);
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x3a1a14, emissive: 0x401808 }));
      canopy.position.set(0, 0.75, -2.6); canopy.scale.set(1, 0.7, 1.8); ext.add(canopy);
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 2.4), hull); wing.position.set(s * 2.6, -0.3, 1.2); wing.rotation.z = s * -0.12; ext.add(wing);
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 1.6), dark); tip.position.set(s * 4.7, 0.05, 1.5); ext.add(tip);
        const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 2.4, 10), dark); eng.rotation.x = Math.PI / 2; eng.position.set(s * 1.7, -0.2, 3.2); ext.add(eng);
        const g = new THREE.Mesh(new THREE.CircleGeometry(0.45, 10), glowM); g.position.set(s * 1.7, -0.2, 4.42); ext.add(g);
      }
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.6, 2), hull); fin.position.set(0, 1.2, 2.6); ext.add(fin);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.25, 5), glowM); stripe.position.set(1.32, 0.2, 0); ext.add(stripe);
      const st2 = stripe.clone(); st2.position.x = -1.32; ext.add(st2);
    }
    const flames = [];
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xff8a3c, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      f.rotation.x = -Math.PI / 2; f.position.set(s * 1.7, -0.2, 5.8); craft.add(f); flames.push(f);
    }
    // cockpit (vue 1re personne) : tableau de bord, montants, instruments
    const cockpit = new THREE.Group(); craft.add(cockpit); cockpit.visible = false;
    const instCv = document.createElement('canvas'); instCv.width = 512; instCv.height = 128;
    const instTex = new THREE.CanvasTexture(instCv);
    {
      const frameM = new THREE.MeshBasicMaterial({ color: 0x2a1610 });
      const dash = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.6), frameM); dash.position.set(0, -0.62, -0.9); dash.rotation.x = -0.35; cockpit.add(dash);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshBasicMaterial({ map: instTex, transparent: true, depthWrite: false }));
      screen.position.set(0, -0.48, -0.74); screen.rotation.x = -0.6; cockpit.add(screen);
      for (const s of [-1, 1]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.08), frameM); pil.position.set(s * 0.95, 0.05, -1.05); pil.rotation.z = s * 0.32; cockpit.add(pil);
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.4, 1.6), frameM); side.position.set(s * 1.35, -0.3, -0.4); cockpit.add(side);
        const led = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.05), glowM); led.position.set(s * 0.55, -0.4, -0.66); led.rotation.x = -0.6; cockpit.add(led);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.6), frameM); top.position.set(0, 0.78, -0.95); cockpit.add(top);
      cockpit.traverse((o) => { if (o.material) { o.material.depthTest = false; o.renderOrder = 10; } });
      cockpit.children.forEach((o) => { o.material.fog = false; });
    }
    function drawInst() {
      const c = instCv.getContext('2d');
      c.clearRect(0, 0, 512, 128);
      c.fillStyle = 'rgba(30,12,6,.82)'; c.fillRect(0, 0, 512, 128);
      c.strokeStyle = '#ff9a3c'; c.lineWidth = 3; c.strokeRect(2, 2, 508, 124);
      c.fillStyle = '#ffc86b'; c.font = '600 22px Jost, sans-serif'; c.textAlign = 'left';
      c.fillText('VIT ' + Math.round(st.speed * (V.phaseI === 1 ? 6 : 3.6)) + (V.phaseI === 1 ? ' Mm/h' : ' km/h'), 14, 34);
      c.fillText('GAZ ' + Math.round(st.thr * 100) + '%', 14, 68);
      c.fillText(V.target ? V.target.label : '', 14, 104);
      c.textAlign = 'right'; c.fillStyle = '#ff9a3c';
      c.fillText(V.lyDist.toFixed(V.lyDist < 1 ? 2 : 1) + ' al', 498, 34);
      c.fillText(Math.round(V.dist) + ' m', 498, 68);
      // flèche de guidage
      const a = Math.atan2(V.gx, -V.gy || 1e-6);
      c.save(); c.translate(330, 64); c.rotate(a); c.fillStyle = V.gOn ? '#ffc86b' : '#ff4fd8';
      c.beginPath(); c.moveTo(0, -26); c.lineTo(14, 10); c.lineTo(0, 2); c.lineTo(-14, 10); c.closePath(); c.fill(); c.restore();
      instTex.needsUpdate = true;
    }

    /* ---------- Planète LY10 (dans le ciel de l'espace, suit la caméra) ---------- */
    const planet = new THREE.Group(); planet.visible = false;
    {
      const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
        fog: false,
        vertexShader: 'varying vec3 vN; void main(){ vN = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 vN; float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
          void main(){ vec3 n = normalize(vN); float b = sin(n.y*14. + sin(n.x*6.)*1.4)*0.5+0.5;
            vec3 c = mix(vec3(0.55,0.2,0.1), vec3(0.95,0.55,0.25), b); c = mix(c, vec3(1.,0.8,0.55), smoothstep(0.7,1.,h(floor(n*30.)))*0.25);
            float l = clamp(dot(n, normalize(vec3(-0.4,0.3,0.8))), 0., 1.); c *= 0.18 + 0.95*l;
            c += vec3(1.,0.5,0.2)*pow(1.-abs(n.z), 4.)*0.4; gl_FragColor = vec4(c,1.); }`
      }));
      planet.add(sph);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.2, 64), new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0.45, side: THREE.DoubleSide, fog: false, depthWrite: false }));
      ring.rotation.x = Math.PI / 2 - 0.35; ring.rotation.y = 0.2; planet.add(ring);
    }

    /* ---------- État de vol ---------- */
    const st = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, speed: 0, thr: 0.6, settle: 0 };
    const fwd = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
    let next = 0, t0 = 0, endT = 0, prevD = [], hidden = [], earth0 = null, camSave = null, lastYaw = 0, lastPitch = 0, instT = 0, fovNow = 66;
    V.dist = 0; V.lyDist = 10; V.gx = 0; V.gy = -1; V.gOn = true; V.phaseI = 0; V.target = null;

    function hideCity() {
      const keep = new Set([root, arche.space]);
      for (const o of scene.children) if (!o.isLight && !keep.has(o) && o.visible) { o.visible = false; hidden.push(o); }
    }
    function showCity() { for (const o of hidden) o.visible = true; hidden.length = 0; }
    function setView(v) {
      V.view = v; ext.visible = v === 3; cockpit.visible = v === 1;
      for (const f of flames) f.visible = v === 3;
      document.body.classList.toggle('voy1', v === 1);
      const b = $('vView'); if (b) b.textContent = v === 1 ? '3e' : '1re';
    }
    V.toggleView = () => { if (V.active) { setView(V.view === 1 ? 3 : 1); LY.sfx('ui'); } };

    V.start = function () {
      if (V.active) return;
      LY.game.fade(() => begin(), 'Navette parée. Cap sur LY10 — suis les balises.');
    };
    function begin() {
      V.active = true; V.landed = false; V.passed = 0; V.missed = 0; V.done = 0;
      next = 0; t0 = 0; endT = 0; st.settle = 0;
      st.pos.set(0, 0, 40); st.yaw = 0; st.pitch = 0; st.roll = 0; st.speed = 20; st.thr = 0.6;
      prevD = rings.map((r) => tmp.copy(st.pos).sub(r.c).dot(r.n));
      for (const r of rings) { r.state = 0; r.mat.opacity = 0.95; r.grp.visible = true; }
      hideCity(); root.visible = true; root.position.copy(BASE);
      arche.spaceOn(true);
      earth0 = { p: arche.earth.position.clone(), s: arche.earth.scale.x };
      arche.earth.position.set(40, -90, 300);
      arche.space.add(planet); planet.visible = true;
      const cam = getCam(); camSave = { yaw: cam.yaw, pitch: cam.pitch }; cam.yaw = 0; cam.pitch = 0.3; lastYaw = 0; lastPitch = 0.3;
      setView(isTouch ? 3 : 3);
      document.body.classList.add('voyage');
      $('voy').classList.add('on');
      LY.sfx('ignite');
    }
    function finish() {
      if (!V.active) return;
      V.active = false; V.done++;
      root.visible = false; showCity();
      arche.earth.position.copy(earth0.p); arche.earth.scale.setScalar(earth0.s);
      arche.space.remove(planet);
      if (streaks) streaks.material.opacity = 0;
      document.body.classList.remove('voyage', 'voy1');
      $('voy').classList.remove('on');
      const cam = getCam(); cam.yaw = camSave.yaw; cam.pitch = camSave.pitch;
      camera.fov = 62; camera.updateProjectionMatrix();
      if (arche.aboard) arche.leave({ x: 112 + 2.5, y: 0.16, z: 50, yaw: Math.PI / 2 });
      else arche.spaceOn(false);
      hero.root.visible = true;
      ly10.enter();
    }
    V.skip = function () {
      if (!V.active || endT) return;
      endT = 1; LY.sfx('ui');
      LY.game.fade(finish, 'LY10 — Néo-Ardent. Les couloirs aériens s’ouvrent devant toi.');
    };

    /* ---------- Entrées propres au voyage ---------- */
    addEventListener('keydown', (e) => {
      if (!V.active || $('pause').classList.contains('on')) return;
      if (e.code === 'KeyV' && !e.repeat) V.toggleView();
      if (e.code === 'KeyP' && !e.repeat) V.skip();
    });
    const tbtn = (id, fn) => { const el = $(id); if (!el) return; el.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false }); el.addEventListener('click', fn); };
    tbtn('vView', () => V.toggleView()); tbtn('vSkip', () => V.skip());

    function readInput() {
      const k = keys, j = getJoy(), cam = getCam();
      let yaw = 0, pitch = 0, thrUp = 0;
      if (k.KeyA || k.KeyQ || k.ArrowLeft) yaw += 1;
      if (k.KeyD || k.ArrowRight) yaw -= 1;
      if (k.ArrowUp || k.Space || held.bJump) pitch += 1;
      if (k.ArrowDown || k.ControlLeft || k.ControlRight || k.KeyC || held.bDown) pitch -= 1;
      if (k.KeyW || k.KeyZ || held.bGaz) thrUp += 1;
      if (k.KeyS || held.bFrein) thrUp -= 1;
      // joystick : gauche/droite = cap, haut/bas = tangage
      yaw -= j.x; pitch -= j.y;
      // souris / glisser : écart de caméra depuis la dernière image
      const dyaw = cam.yaw - lastYaw, dp = cam.pitch - lastPitch;
      cam.yaw = 0; cam.pitch = 0.3; lastYaw = 0; lastPitch = 0.3;
      return { yaw: clamp(yaw, -1, 1), pitch: clamp(pitch, -1, 1), thr: thrUp, boost: !!(k.ShiftLeft || k.ShiftRight || held.bBoost), mYaw: dyaw, mPitch: -dp };
    }
    function targetPoint() {
      if (next < rings.length) return rings[next].c;
      return tmp2.copy(PAD).add(tmp.set(0, 1.5, 0));
    }
    function autoInput() { // pilote automatique (débogage/tests) : vise la cible suivante
      const tp = targetPoint();
      tmp.copy(tp).sub(st.pos);
      const dYaw = Math.atan2(-tmp.x, -tmp.z), dPitch = Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z));
      let ey = dYaw - st.yaw; while (ey > Math.PI) ey -= Math.PI * 2; while (ey < -Math.PI) ey += Math.PI * 2;
      const ep = dPitch - st.pitch, d = tmp.length();
      let thr = 1;
      if (next >= rings.length) { const want = clamp(d * 0.35, 3, VMAX[3]); thr = st.speed > want ? -1 : 0.3; }
      return { yaw: clamp(ey * 3, -1, 1), pitch: clamp(ep * 3, -1, 1), thr, boost: false, mYaw: 0, mPitch: 0 };
    }

    function phaseIndex() {
      if (next >= rings.length) return 3;
      const r = rings[next]; return r.ph;
    }

    function sim(dt, inp) {
      if (V.landed) {
        st.settle += dt; st.speed *= Math.exp(-dt * 4);
        st.pos.y += ((PAD.y + 1.9) - st.pos.y) * (1 - Math.exp(-dt * 3));
        st.pitch *= Math.exp(-dt * 3); st.roll *= Math.exp(-dt * 3);
        return;
      }
      t0 += dt;
      const ph = phaseIndex(); V.phaseI = ph;
      const vmax = VMAX[ph] * (inp.boost ? 1.5 : 1);
      // gaz : maintenu par Z/S (ou boutons), sinon garde la valeur
      st.thr = clamp(st.thr + inp.thr * dt * 0.8, 0, 1);
      const wantV = vmax * (ph === 3 ? Math.max(st.thr, 0) : 0.15 + 0.85 * st.thr);
      st.speed += (wantV - st.speed) * (1 - Math.exp(-dt * (wantV < st.speed ? 1.6 : 0.9)));
      const turn = ph === 1 ? 0.7 : 1.1;
      st.yaw += (inp.yaw * turn) * dt + inp.mYaw * 0.9;
      st.pitch = clamp(st.pitch + inp.pitch * turn * 0.8 * dt + inp.mPitch * 0.9, -1.1, 1.1);
      st.roll += ((inp.yaw * 0.6 + inp.mYaw * 8) - st.roll) * (1 - Math.exp(-dt * 4));
      st.roll = clamp(st.roll, -0.8, 0.8);
      fwd.set(-Math.sin(st.yaw) * Math.cos(st.pitch), Math.sin(st.pitch), -Math.cos(st.yaw) * Math.cos(st.pitch));
      st.pos.addScaledVector(fwd, st.speed * dt);
      // sol de LY10 : on ne passe pas dessous
      if (st.pos.y < PAD.y + 1.9) { st.pos.y = PAD.y + 1.9; if (st.pitch < 0) st.pitch *= 0.5; }
      // franchissement des balises
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i]; if (r.state) continue;
        const d = tmp.copy(st.pos).sub(r.c).dot(r.n);
        if (prevD[i] < 0 && d >= 0) {
          const lat = tmp.copy(st.pos).sub(r.c).addScaledVector(r.n, -d).length();
          if (lat <= r.r * 1.1) { r.state = 1; V.passed++; LY.sfx('check'); }
          else if (i === next) { r.state = 2; V.missed++; LY.sfx('fail'); LY.game.toast('Balise manquée — vise la suivante.', 2); }
          if (r.state && i >= next) {
            for (let k = next; k < i; k++) if (!rings[k].state) { rings[k].state = 2; V.missed++; }
            next = i + 1;
            if (next < rings.length && rings[next].ph !== r.ph) { LY.sfx(rings[next].ph === 1 ? 'ignite' : 'door'); LY.game.toast(PHASES[rings[next].ph], 2.5); }
            if (next >= rings.length) LY.game.toast('Atterrissage — pose-toi sur la plateforme H, lentement (S / Frein).', 4);
          }
        }
        prevD[i] = d;
      }
      // atterrissage
      if (next >= rings.length) {
        const hx = Math.hypot(st.pos.x - PAD.x, st.pos.z - PAD.z), hy = st.pos.y - PAD.y;
        if (hx < 16 && hy < 6 && st.speed < 15) { V.landed = true; LY.sfx('win'); LY.game.toast('Posé sur LY10. Bienvenue à Néo-Ardent !', 3); }
      }
    }

    function render(dt, T) {
      // navette
      craft.position.copy(st.pos);
      craft.rotation.set(0, 0, 0); craft.rotation.order = 'YXZ';
      craft.rotation.set(st.pitch, st.yaw, st.roll);
      const burn = V.landed ? 0.05 : 0.3 + st.thr * 0.9;
      for (const f of flames) { f.scale.set(1, burn * (1 + Math.sin(T * 37) * 0.1), 1); f.position.z = 4.4 + 1.5 * burn; }
      // balises : cible en surbrillance
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        r.grp.visible = r.state !== 1 || false;
        r.mat.opacity = r.state === 2 ? 0.25 : i === next ? 0.75 + Math.sin(T * 6) * 0.25 : 0.7;
        r.grp.children[0].rotation.z += dt * (i === next ? 1.5 : 0.3);
      }
      for (let k = 0; k < V.padLights.length; k++) V.padLights[k].material.color.setHex(((k + Math.floor(T * 8)) % 12) < 3 ? 0xffe2b0 : 0xff6a20);
      ground.visible = next >= rings.length - 2 || V.landed;
      // caméra
      const tv = V.phaseI === 1 && !V.landed ? 82 : 66; fovNow += (tv - fovNow) * (1 - Math.exp(-dt * 2));
      if (Math.abs(camera.fov - fovNow) > 0.05) { camera.fov = fovNow; camera.updateProjectionMatrix(); }
      const q = craft.quaternion;
      if (V.view === 1) {
        camera.position.copy(tmp.set(0, 0.45, -1.9).applyQuaternion(q).add(st.pos).add(BASE));
        camera.quaternion.copy(q);
      } else {
        const back = tmp.set(0, 3.2, 13 + st.speed * 0.02).applyQuaternion(q).add(st.pos).add(BASE);
        const k = 1 - Math.exp(-dt * 6);
        if (camera.position.distanceTo(back) > 60) camera.position.copy(back); else camera.position.lerp(back, k);
        camera.lookAt(tmp2.set(0, 1.2, -8).applyQuaternion(q).add(st.pos).add(BASE));
      }
      // traînées du saut
      if (streaks) {
        const on = V.phaseI === 1 && !V.landed ? clamp(st.speed / 120, 0, 1) : 0;
        streaks.material.opacity += (on * 0.8 - streaks.material.opacity) * (1 - Math.exp(-dt * 3));
        streaks.visible = streaks.material.opacity > 0.01;
        streaks.position.copy(st.pos); streaks.rotation.set(st.pitch, st.yaw, 0, 'YXZ');
        const p = streaks.geometry.attributes.position, a = p.array, adv = st.speed * dt * 2;
        for (let i = 0; i < a.length; i += 6) { a[i + 2] += adv; a[i + 5] += adv; if (a[i + 2] > 30) { a[i + 2] -= 420; a[i + 5] -= 420; } }
        p.needsUpdate = true;
      }
      // ciel : la Terre s'éloigne, LY10 grossit
      const prog = clamp(-st.pos.z / -PAD.z, 0, 1);
      arche.earth.scale.setScalar(Math.max(3, 110 * Math.exp(-prog * 5)));
      planet.position.set(10, -30 - prog * 60, -360);
      planet.scale.setScalar(6 + Math.pow(prog, 2.2) * 150);
      planet.visible = !(ground.visible && prog > 0.97);
      arche.space.position.copy(camera.position); arche.space.scale.setScalar(Math.min(1, camera.far * 0.92 / 430));
      scene.fog.density = ground.visible ? 0.0016 : 0.00002;
      const fc = ground.visible ? 0x3a1a10 : 0x0a0408; scene.fog.color.setHex(fc); scene.background.setHex(fc);
      sun.color.setHex(0xffd0a0); hemi.color.setHex(0xffd9b0); hemi.groundColor.setHex(0x5a3020); hemi.intensity = 0.9;
      amb.color.setHex(0x6a3a30); amb.intensity = 0.5;
      hero.root.visible = false;
    }

    function guidance() {
      const tp = targetPoint();
      V.dist = tmp.copy(tp).sub(st.pos).length();
      V.lyDist = Math.max(0, 10 * (1 - clamp(-st.pos.z / -PAD.z, 0, 1)));
      V.phase = V.landed ? 'Posé sur LY10' : PHASES[phaseIndex()];
      V.target = next < rings.length ? { label: 'Balise ' + (next + 1) + '/' + rings.length } : { label: 'Plateforme H' };
      // projection écran de la cible
      tmp.copy(tp).add(BASE).project(camera);
      const behind = tmp.z > 1;
      let x = tmp.x, y = tmp.y; if (behind) { x = -x; y = -y; }
      V.gOn = !behind && Math.abs(x) < 0.9 && Math.abs(y) < 0.85;
      V.gx = x; V.gy = y;
    }

    let hudT = 0;
    function hud(dt) {
      hudT -= dt; if (hudT > 0) return; hudT = 0.1;
      $('vPhase').textContent = V.phase;
      $('vObj').textContent = V.landed ? 'Débarquement…' : V.target.label + ' · ' + Math.round(V.dist) + ' m';
      $('vLy').textContent = V.lyDist.toFixed(V.lyDist < 1 ? 2 : 1) + ' al';
      $('vSpd').textContent = Math.round(st.speed * 3.6) + ' km/h';
      $('vThr').style.width = Math.round(st.thr * 100) + '%';
      $('vRings').textContent = V.passed + '/' + rings.length + (V.missed ? ' · ' + V.missed + ' manquée' + (V.missed > 1 ? 's' : '') : '');
      const m = $('vMark'), ar = $('vArrow');
      const W2 = innerWidth / 2, H2 = innerHeight / 2;
      if (V.gOn) {
        m.style.display = 'block'; ar.style.display = 'none';
        m.style.transform = `translate(${W2 + V.gx * W2}px, ${H2 - V.gy * H2}px)`;
      } else {
        m.style.display = 'none'; ar.style.display = 'block';
        const a = Math.atan2(-V.gy, V.gx), r = Math.min(W2, H2) * 0.72;
        ar.style.transform = `translate(${W2 + Math.cos(a) * r}px, ${H2 + Math.sin(a) * r}px) rotate(${a}rad)`;
      }
    }

    V.update = function (dt, T, playing) {
      if (!V.active) return;
      if (playing && dt > 0) sim(dt, V.auto ? autoInput() : readInput());
      render(dt, T); guidance();
      if (playing) hud(dt);
      instT -= dt; if (V.view === 1 && instT <= 0) { instT = 0.2; drawInst(); }
      if (V.landed && st.settle > 1.6 && !endT) { endT = 1; LY.game.fade(finish, 'LY10 — Néo-Ardent. Les couloirs aériens s’ouvrent devant toi.'); }
    };
    V.camera = () => V.active;

    // pas de temps déterministe (tests headless) : avance la simulation de `sec` secondes
    V.step = function (sec, opt) {
      if (!V.active) return V.state();
      const n = Math.round(sec / 0.05), auto = !opt || opt.auto !== false;
      for (let i = 0; i < n && V.active && !V.landed; i++) sim(0.05, auto ? autoInput() : { yaw: 0, pitch: 0, thr: 0, boost: false, mYaw: 0, mPitch: 0 });
      render(0.05, performance.now() / 1000); guidance();
      return V.state();
    };
    V.state = () => ({ active: V.active, view: V.view, phase: V.phase, passed: V.passed, missed: V.missed, rings: rings.length, next, landed: V.landed, speed: Math.round(st.speed), dist: Math.round(V.dist), done: V.done });

    LY.voyage = V;
    return V;
  };
})();
