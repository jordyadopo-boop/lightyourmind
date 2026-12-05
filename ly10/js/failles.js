/* LY10 — Failles (étape 10) : passage Terre ↔ LY10, gantelet à quatre armes, Veilleurs, mission « Alerte sécurité ». */
(function () {
  'use strict';
  const LY = window.LY;
  const WEAPONS = [
    { id: 'plasma', name: 'Plasma', hint: 'tir rapide', cost: 5, cd: 0.16 },
    { id: 'cyclone', name: 'Cyclone', hint: 'aspire', cost: 0, cd: 0.05, drain: 24 },
    { id: 'singu', name: 'Singularité', hint: 'écrase les groupes', cost: 38, cd: 1.4 },
    { id: 'orbit', name: 'Frappe orbitale', hint: 'creuse le sol', cost: 55, cd: 2.6 },
    { id: 'rafale', name: 'Rafale', hint: 'gerbe de 5 éclats', cost: 14, cd: 0.5, lock: 'rafale' }
  ];
  const KINDS = { veilleur: { hp: 40, speed: 3.9, dmg: 11, scale: 1, rew: 4 }, brute: { hp: 110, speed: 2.7, dmg: 20, scale: 1.4, rew: 12 },
    pylone: { hp: 160, speed: 0, dmg: 0, scale: 1.6, rew: 20, still: true }, gardien: { hp: 600, speed: 2.2, dmg: 26, scale: 2.4, rew: 80 } };
  const WAVES = [[['veilleur', 3]], [['veilleur', 4]], [['veilleur', 3], ['brute', 1]]];
  const REWARD = 150;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  LY.makeFailles = function (ctx) {
    const { scene, W, P, hero, camera, getMis } = ctx;
    const L = LY.ly10, G = LY.gfx, root = L.group;
    const OX = L.OX, OZ = L.OZ, HALF = L.HALF, rects = L.towerRects;
    const F = { hp: 100, hpMax: 100, en: 100, enMax: 100, weapon: 0, enemies: [], craters: [], holes: [], shots: [], strikes: [], fx: [], kills: 0, has: false,
      M: { active: false, wave: 0, left: 0, next: 0 }, dying: false };
    const mis = () => getMis();
    const col = (c, k) => new THREE.Color(c).multiplyScalar(k || 1);
    const basic = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c, fog: false }, o || {}));
    const mLit = new THREE.MeshLambertMaterial({ vertexColors: true }), mGlow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const gSph = new THREE.SphereGeometry(1, 10, 8), gTor = new THREE.TorusGeometry(1, 0.07, 6, 28);
    const dir = new THREE.Vector3(), tmp = new THREE.Vector3();

    function free(x, z, m) {
      const B = L.bounds; if (x < B.x0 + 8 || x > B.x1 - 8 || z < B.z0 + 8 || z > B.z1 - 8) return false;
      for (const r of rects) if (x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m) return false;
      return true;
    }
    function spotNear(dx, dz) {
      for (let k = 0; k < 60; k++) { const a = k * 2.4, d = k * 0.9, x = OX + dx + Math.cos(a) * d, z = OZ + dz + Math.sin(a) * d; if (free(x, z, 3)) return { x, z }; }
      return { x: OX + dx, z: OZ + dz };
    }

    /* ---------- Failles (portails) ---------- */
    function makeFaille(parent, x, z) {
      const grp = new THREE.Group(), gb = new LY.Builder();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.16, 8, 36), basic(0xff9a3c)); rim.position.y = 2.6;
      const rim2 = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 6, 30), basic(0xff4fd8, { transparent: true, opacity: 0.8 })); rim2.position.y = 2.6;
      const core = new THREE.Mesh(new THREE.CircleGeometry(2.1, 28), basic(0xffb347, { transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })); core.position.y = 2.6;
      gb.box(-0.3, 0, -0.3, 0.3, 0.12, 0.3, col(0xffc86b, 1.4));
      grp.add(rim, rim2, core, gb.mesh(mGlow)); grp.position.set(x, 0.1, z); parent.add(grp);
      return { grp, rim, rim2, core };
    }
    const pT = { x: L.PORT.x + 9, z: L.PORT.z - 6 };
    const fT = makeFaille(scene, pT.x, pT.z), sL = spotNear(14, 26), fL = makeFaille(root, sL.x, sL.z);
    F.faille = { terre: pT, ly10: sL };
    const unlocked = () => { const m = mis(); return !!(m && m.done.includes('secret')); };
    W.interactions.push({
      x: pT.x, z: pT.z, y: 0, r: 3.2, when: () => !L.active && !P.ship,
      get label() { return unlocked() ? 'Faille — traverser vers LY10 (Néo-Ardent)' : 'Faille instable — termine d’abord l’Acte II'; },
      act: () => {
        if (!unlocked()) { LY.game.toast('La Faille crépite : elle n’est pas encore stable. Termine l’Acte II.'); return; }
        if (LY.wanted && LY.wanted.level > 0) { LY.game.toast('La police te surveille : la Faille refuse de s’ouvrir.'); return; }
        LY.game.fade(() => L.enter(), 'LY10 — Néo-Ardent. Le gantelet Faille se réveille à ton poignet.');
      }
    });
    W.interactions.push({
      x: sL.x, z: sL.z, y: 0, r: 3.2, when: () => L.active, label: 'Faille — retour à Solène',
      act: () => LY.game.fade(() => L.leave(), 'Solène, 2026. Le temps n’a pas encore passé…')
    });

    /* ---------- Kaïra : mission « Alerte sécurité » ---------- */
    const sK = spotNear(-12, 20);
    const kai = LY.makeCharacter({ female: true, top: 0x6a2a14, pants: 0x2a1a16, skin: 0xb07a50, hair: 0x1e120c, shadow: false });
    kai.root.position.set(sK.x, 0.01, sK.z); kai.root.rotation.y = Math.PI * 0.5; root.add(kai.root);
    F.kaira = sK;
    const done = () => { const m = mis(); return !!(m && m.done.includes('alerte')); };
    W.interactions.push({
      x: sK.x, z: sK.z, y: 0, r: 3.2, when: () => L.active,
      get label() { if (done() && LY.actes && LY.actes.relevant('kaira')) return LY.actes.label('kaira'); return done() ? 'Kaïra — contrat terminé' : F.M.active ? 'Kaïra — l’alerte est en cours' : 'Kaïra — Alerte sécurité (combat)'; },
      act: () => {
        if (done() && LY.actes) { LY.actes.talk('kaira'); return; }
        if (done()) { LY.game.say('Kaïra', 'Les Veilleurs se calment. Garde le gantelet : la prochaine alerte, ce sera toi qui sonneras.'); return; }
        if (F.M.active) { LY.game.say('Kaïra', 'Ils arrivent par vagues. Plasma pour les rapides, Singularité pour les groupes.'); return; }
        startAlert();
      }
    });
    function startAlert() {
      F.M.active = true; F.M.wave = 0; F.M.left = 0; F.M.next = 1.5; clearEnemies();
      LY.game.say('Kaïra', 'Alerte sécurité ! Trois vagues de Veilleurs. F : tirer · Q : changer d’arme. Tiens bon, je te paie après.');
    }
    function spawnWave() {
      const w = WAVES[F.M.wave]; F.M.wave++;
      for (const [k, n] of w) for (let i = 0; i < n; i++) spawn(k);
      F.M.left = F.enemies.length;
      LY.game.toast('Vague ' + F.M.wave + ' / ' + WAVES.length, 2.4);
    }
    function finishAlert() {
      F.M.active = false;
      const m = mis();
      if (m) { if (!m.done.includes('alerte')) m.done.push('alerte'); m.pay(REWARD); m.save(); if (LY.prog) LY.prog.gain(REWARD, 'ly10'); }
      LY.game.say('Kaïra', 'Secteur sécurisé. ' + REWARD + ' ₡ viennent d’arriver sur ton compte. Beau travail.');
      LY.game.toast('Alerte sécurité terminée · +' + REWARD + ' ₡', 4);
    }

    /* ---------- Veilleurs (ennemis) ---------- */
    const proto = {};
    function protoFor(kind) {
      if (proto[kind]) return proto[kind];
      const b = new LY.Builder(), gb = new LY.Builder(), brute = kind === 'brute' || kind === 'gardien';
      if (kind === 'pylone') {
        b.box(-0.5, 0, -0.5, 0.5, 0.4, 0.5, col(0x2a1410)); b.box(-0.18, 0.4, -0.18, 0.18, 2.6, 0.18, col(0x4a2418));
        gb.box(-0.3, 1.2, -0.3, 0.3, 2.2, 0.3, col(0xff4fd8, 1.4)); gb.box(-0.12, 2.6, -0.12, 0.12, 3.1, 0.12, col(0xffb347, 1.6));
        return (proto[kind] = { a: b.mesh(mLit).geometry, b: gb.mesh(mGlow).geometry });
      }
      const body = col(brute ? 0x4a1c10 : 0x3a2218), dark = col(0x1e120c);
      b.box(-0.3, 0.5, -0.2, 0.3, 1.2, 0.2, body); b.box(-0.22, 1.2, -0.18, 0.22, 1.55, 0.18, dark);
      b.box(-0.28, 0, -0.12, -0.08, 0.5, 0.12, dark); b.box(0.08, 0, -0.12, 0.28, 0.5, 0.12, dark);
      b.box(-0.46, 0.72, -0.12, -0.3, 1.18, 0.12, dark); b.box(0.3, 0.72, -0.12, 0.46, 1.18, 0.12, dark);
      gb.box(-0.14, 1.33, 0.17, 0.14, 1.43, 0.21, col(0xff7a3c, 1.6)); gb.box(-0.1, 0.82, 0.2, 0.1, 1.02, 0.24, col(brute ? 0xff4fd8 : 0xffb347, 1.5));
      return (proto[kind] = { a: b.mesh(mLit).geometry, b: gb.mesh(mGlow).geometry });
    }
    function spawn(kind, x, z) {
      const K = KINDS[kind], pr = protoFor(kind), g = new THREE.Group();
      g.add(new THREE.Mesh(pr.a, mLit), new THREE.Mesh(pr.b, mGlow)); g.scale.setScalar(K.scale);
      if (x === undefined) {
        x = P.pos.x; z = P.pos.z;
        for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, d = 20 + Math.random() * 12, tx = P.pos.x + Math.sin(a) * d, tz = P.pos.z + Math.cos(a) * d; if (free(tx, tz, 1.5)) { x = tx; z = tz; break; } }
      }
      g.position.set(x, 0, z); root.add(g);
      const e = { g, kind, hp: K.hp, max: K.hp, K, atk: 0.6, flash: 0, vx: 0, vz: 0, t: Math.random() * 6 };
      F.enemies.push(e); return e;
    }
    function boom(x, y, z, r, c) {
      const m = new THREE.Mesh(gSph, basic(c || 0xffb347, { transparent: true, opacity: 0.8, depthWrite: false })); m.position.set(x, y, z); root.add(m);
      F.fx.push({ m, t: 0, dur: 0.35, r });
    }
    function hurtEnemy(e, d) {
      if (e.hp <= 0) return; e.hp -= d * (F.dmgMul || 1); e.flash = 0.12;
      if (e.hp <= 0) {
        boom(e.g.position.x, 1, e.g.position.z, 1.6 * e.K.scale, 0xff7a3c);
        root.remove(e.g); F.kills++;
        const m = mis(); if (m) m.pay(e.K.rew); if (LY.prog) LY.prog.kill(e.K.rew);
        F.enemies.splice(F.enemies.indexOf(e), 1);
        if (e.onDie) e.onDie(e);
      }
    }
    function clearEnemies() { for (const e of F.enemies) root.remove(e.g); F.enemies.length = 0; }
    function hurtPlayer(d) {
      if (F.dying) return;
      F.hp = Math.max(0, F.hp - d); F.sinceHit = 0;
      document.body.classList.add('hurt'); clearTimeout(F.hurtT); F.hurtT = setTimeout(() => document.body.classList.remove('hurt'), 220);
      LY.sfx && LY.sfx('bump');
    }
    F.damage = hurtPlayer; F.spawn = spawn; F.hurtEnemy = hurtEnemy;

    /* ---------- Gantelet ---------- */
    const cyc = new THREE.Group();
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(gTor, basic(0xff9a3c, { transparent: true, opacity: 0.7 })); r.scale.setScalar(1 + i * 1.3); r.position.z = 1.5 + i * 2.6; cyc.add(r); }
    cyc.visible = false; root.add(cyc);
    const flash = new THREE.Mesh(gSph, basic(0xffe0a0, { transparent: true, opacity: 0.9, depthWrite: false })); flash.scale.setScalar(0.22); flash.visible = false; root.add(flash);
    function aim() {
      camera.getWorldDirection(dir); dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1); dir.normalize();
      let best = null, bd = 1e9;
      for (const e of F.enemies) {
        const dx = e.g.position.x - P.pos.x, dz = e.g.position.z - P.pos.z, d = Math.hypot(dx, dz);
        if (d < 1 || d > 40 || (dx * dir.x + dz * dir.z) / d < 0.9) continue;
        if (d < bd) { bd = d; best = e; }
      }
      if (best) dir.set(best.g.position.x - P.pos.x, 0, best.g.position.z - P.pos.z).normalize();
      return best;
    }
    function shoot(w, tgt) {
      const ox = P.pos.x + dir.x * 0.7, oz = P.pos.z + dir.z * 0.7, oy = P.pos.y + 1.25;
      flash.visible = true; flash.position.set(ox, oy, oz); F.flashT = 0.06;
      if (w === 0) {
        const m = new THREE.Mesh(gSph, basic(0xffb347)); m.scale.setScalar(0.17); m.position.set(ox, oy, oz); root.add(m);
        F.shots.push({ m, type: 'plasma', vx: dir.x * 42, vz: dir.z * 42, life: 1.1 });
      } else if (w === 4) { // Rafale : 5 éclats en éventail
        const a0 = Math.atan2(dir.x, dir.z);
        for (let k = -2; k <= 2; k++) {
          const a = a0 + k * 0.15, m = new THREE.Mesh(gSph, basic(0xff9a3c)); m.scale.setScalar(0.15); m.position.set(ox, oy, oz); root.add(m);
          F.shots.push({ m, type: 'plasma', vx: Math.sin(a) * 38, vz: Math.cos(a) * 38, life: 0.8 });
        }
      } else if (w === 2) {
        const m = new THREE.Mesh(gSph, basic(0xff4fd8)); m.scale.setScalar(0.4); m.position.set(ox, oy, oz); root.add(m);
        F.shots.push({ m, type: 'singu', vx: dir.x * 17, vz: dir.z * 17, life: 1.5 });
      } else if (w === 3) {
        const d = tgt ? Math.hypot(tgt.g.position.x - P.pos.x, tgt.g.position.z - P.pos.z) : 15;
        let x = P.pos.x + dir.x * d, z = P.pos.z + dir.z * d;
        x = clamp(x, L.bounds.x0 + 6, L.bounds.x1 - 6); z = clamp(z, L.bounds.z0 + 6, L.bounds.z1 - 6);
        const mk = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.5, 32), basic(0xff4a1a, { transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
        mk.rotation.x = -Math.PI / 2; mk.position.set(x, 0.12, z); root.add(mk);
        F.strikes.push({ x, z, t: 0.9, mk });
      }
    }
    function crater(x, z) {
      const grp = new THREE.Group();
      const d = new THREE.Mesh(new THREE.CircleGeometry(5.8, 28), basic(0x0c0604, { transparent: true, opacity: 0.88, depthWrite: false })); d.rotation.x = -Math.PI / 2; d.position.y = 0.06;
      const d2 = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24), basic(0x050202, { transparent: true, opacity: 0.9, depthWrite: false })); d2.rotation.x = -Math.PI / 2; d2.position.y = 0.07;
      const em = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.1, 28), basic(0xff5a1a, { transparent: true, opacity: 0.55, depthWrite: false })); em.rotation.x = -Math.PI / 2; em.position.y = 0.08;
      grp.add(d, d2, em);
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * 6.283 + Math.random() * 0.4, r = 5 + Math.random() * 1.2, s = 0.4 + Math.random() * 0.6;
        const rb = new THREE.Mesh(new THREE.BoxGeometry(s * 1.6, s, s), new THREE.MeshLambertMaterial({ color: 0x3a2218 })); rb.position.set(Math.cos(a) * r, s * 0.4, Math.sin(a) * r); rb.rotation.y = Math.random() * 3; grp.add(rb);
      }
      grp.position.set(x, 0, z); root.add(grp); F.craters.push({ x, z, grp });
      if (F.craters.length > 18) { const o = F.craters.shift(); root.remove(o.grp); }
    }
    function blast(x, z) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 90, 12, 1, true), basic(0xffd9a0, { transparent: true, opacity: 0.9, depthWrite: false }));
      beam.position.set(x, 45, z); root.add(beam); F.fx.push({ m: beam, t: 0, dur: 0.45, beam: true });
      boom(x, 1.2, z, 7, 0xff7a3c); crater(x, z);
      for (const e of F.enemies.slice()) { const d = Math.hypot(e.g.position.x - x, e.g.position.z - z); if (d < 6.8) hurtEnemy(e, 95 * (1 - d / 9)); }
      const dp = Math.hypot(P.pos.x - x, P.pos.z - z); if (dp < 5) hurtPlayer(25);
    }
    function hole(x, z) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(gSph, basic(0x120805)); core.scale.setScalar(0.9);
      const ring = new THREE.Mesh(gTor, basic(0xff4fd8)); ring.scale.setScalar(2.2); ring.rotation.x = Math.PI / 2;
      const ring2 = new THREE.Mesh(gTor, basic(0xffb347)); ring2.scale.setScalar(3.3); ring2.rotation.x = Math.PI / 2.4;
      g.add(core, ring, ring2); g.position.set(x, 1.2, z); root.add(g);
      F.holes.push({ x, z, t: 3, g, ring, ring2 });
    }
    function use(w, tgt) {
      const W_ = WEAPONS[w];
      if (w === 1) { if (F.en <= 0) return false; return true; }
      if (F.en < W_.cost) return false;
      F.en -= W_.cost; shoot(w, tgt); return true;
    }
    F.WEAPONS = WEAPONS;
    F.avail = (i) => { const w = WEAPONS[i]; return !!w && (!w.lock || !!(LY.prog && LY.prog.has(w.lock))); };
    F.select = (i) => {
      const n = WEAPONS.length; i = ((i % n) + n) % n;
      if (!F.avail(i)) { LY.game.toast('Gantelet : ' + WEAPONS[i].name + ' verrouillée — Forge de Kaïra', 1.6); return; }
      F.weapon = i; F.hudDirty = true; hudUpdate(); LY.game.toast('Gantelet : ' + WEAPONS[F.weapon].name + ' — ' + WEAPONS[F.weapon].hint, 1.6);
    };
    F.cycle = () => { let i = F.weapon + 1; while (!F.avail(i % WEAPONS.length)) i++; F.select(i); };

    /* ---------- Mise à jour ---------- */
    const hud = {};
    function hudInit() {
      for (const k of ['glove', 'gHp', 'gEn', 'gWpn', 'gMis']) hud[k] = document.getElementById(k);
    }
    let hudT = 0;
    function hudUpdate() {
      if (!hud.glove) hudInit(); if (!hud.glove) return;
      hud.gHp.style.width = (F.hp / F.hpMax * 100).toFixed(0) + '%'; hud.gEn.style.width = (F.en / F.enMax * 100).toFixed(0) + '%';
      hud.gWpn.textContent = (F.weapon + 1) + ' · ' + WEAPONS[F.weapon].name;
      const at = (LY.actes && LY.actes.gloveText()) || (LY.secondaires && LY.secondaires.gloveText()) || (LY.activites && LY.activites.gloveText());
      hud.gMis.textContent = at ? at : F.M.active ? 'Alerte sécurité · vague ' + Math.max(1, F.M.wave) + '/' + WAVES.length + ' · ' + F.enemies.length + ' restant' + (F.enemies.length > 1 ? 's' : '') : (F.enemies.length ? F.enemies.length + ' Veilleur' + (F.enemies.length > 1 ? 's' : '') + ' en vue' : '');
    }
    F.clear = clearEnemies;
    F.reset = function () { clearEnemies(); for (const s of F.shots) root.remove(s.m); F.shots.length = 0; for (const h of F.holes) root.remove(h.g); F.holes.length = 0; for (const s of F.strikes) root.remove(s.mk); F.strikes.length = 0; cyc.visible = false; F.M.active = false; F.hp = F.hpMax; F.en = F.enMax; document.body.classList.remove('hurt'); };
    let wasActive = false, grace = 0, ambT = 20;
    Object.defineProperty(F, 'grace', { get: () => grace, set: (v) => { grace = v; } });
    // Débogage : avance le temps de jeu de façon déterministe (pas de 0,05 s)
    F.step = function (sec, inp) { let T = performance.now() / 1000; for (let t = 0; t < sec; t += 0.05) { T += 0.05; F.update(0.05, T, Object.assign({ fire: false, cycle: false, slot: -1, drive: false, blocked: false }, inp || {})); } };

    F.update = function (dt, T, inp) {
      if (!L.active) { if (wasActive) { wasActive = false; F.reset(); } return; }
      if (!wasActive) {
        wasActive = true; grace = 8; ambT = 22; F.hp = F.hpMax; F.en = F.enMax;
        const m = mis(); if (m && !m.flags.glove) { m.flags.glove = 1; m.save(); LY.game.say('Gantelet Faille', 'F : tirer · Q : changer d’arme · 1 à 4 : choisir. Kaïra t’attend près de la Faille.'); }
        F.has = true;
      }
      const busy = !!inp.drive || !!inp.blocked, w = F.weapon;
      if (!busy) {
        if (inp.slot >= 0) F.select(inp.slot);
        if (inp.cycle) F.cycle();
      }
      F.sinceHit = (F.sinceHit === undefined ? 9 : F.sinceHit) + dt;
      if (F.sinceHit > 6) F.hp = Math.min(F.hpMax, F.hp + 8 * dt);
      F.cd = Math.max(0, (F.cd || 0) - dt);
      const firing = !busy && inp.fire && !F.dying;
      let cycOn = false;
      if (firing) {
        const tgt = aim();
        if (w === 1) {
          if (F.en > 0) { cycOn = true; F.en = Math.max(0, F.en - WEAPONS[1].drain * dt); F.regen = 0.5; }
        } else if (F.cd <= 0 && use(w, tgt)) { F.cd = WEAPONS[w].cd; F.regen = 0.9; }
      } else aim();
      F.regen = (F.regen || 0) - dt;
      if (F.regen <= 0 && !cycOn) F.en = Math.min(F.enMax, F.en + 16 * dt * (F.regenMul || 1));
      // cyclone
      cyc.visible = cycOn;
      if (cycOn) {
        cyc.position.set(P.pos.x, P.pos.y + 1.2, P.pos.z); cyc.rotation.y = Math.atan2(dir.x, dir.z);
        cyc.children.forEach((r, i) => { r.rotation.z = T * 6 + i; r.material.opacity = 0.35 + 0.35 * Math.sin(T * 12 + i); });
        for (const e of F.enemies.slice()) {
          const dx = e.g.position.x - P.pos.x, dz = e.g.position.z - P.pos.z, d = Math.hypot(dx, dz);
          if (d < 1.8 || d > 16 || (dx * dir.x + dz * dir.z) / d < 0.55) continue;
          e.g.position.x -= dx / d * 8 * dt; e.g.position.z -= dz / d * 8 * dt; hurtEnemy(e, 8 * dt);
        }
      }
      if (F.flashT > 0) { F.flashT -= dt; if (F.flashT <= 0) flash.visible = false; }
      // projectiles
      for (let i = F.shots.length - 1; i >= 0; i--) {
        const s = F.shots[i], p = s.m.position; let end = false;
        p.x += s.vx * dt; p.z += s.vz * dt; s.life -= dt;
        if (s.life <= 0 || !free(p.x, p.z, 0)) end = true;
        for (const e of F.enemies) {
          if (Math.hypot(e.g.position.x - p.x, e.g.position.z - p.z) < 0.9 * e.K.scale) { if (s.type === 'plasma') hurtEnemy(e, 11); end = true; break; }
        }
        if (end) { root.remove(s.m); F.shots.splice(i, 1); if (s.type === 'singu') hole(p.x, p.z); else boom(p.x, p.y, p.z, 0.7, 0xffb347); }
      }
      // trous noirs
      for (let i = F.holes.length - 1; i >= 0; i--) {
        const h = F.holes[i]; h.t -= dt; h.ring.rotation.z += dt * 7; h.ring2.rotation.z -= dt * 5;
        const sc = Math.min(1, h.t * 2); h.g.scale.setScalar(Math.max(0.01, sc));
        const near = F.enemies.filter((e) => Math.hypot(e.g.position.x - h.x, e.g.position.z - h.z) < 8);
        for (const e of near.slice()) {
          const dx = h.x - e.g.position.x, dz = h.z - e.g.position.z, d = Math.hypot(dx, dz) || 1;
          if (d > 0.8) { e.g.position.x += dx / d * 9 * dt; e.g.position.z += dz / d * 9 * dt; }
          hurtEnemy(e, (14 + 12 * near.length) * dt);
        }
        if (h.t <= 0) { root.remove(h.g); F.holes.splice(i, 1); boom(h.x, 1.2, h.z, 3, 0xff4fd8); }
      }
      // frappes orbitales
      for (let i = F.strikes.length - 1; i >= 0; i--) {
        const s = F.strikes[i]; s.t -= dt; s.mk.material.opacity = 0.4 + 0.4 * Math.sin(T * 24); s.mk.scale.setScalar(1 - Math.max(0, s.t) * 0.12);
        if (s.t <= 0) { root.remove(s.mk); F.strikes.splice(i, 1); blast(s.x, s.z); }
      }
      // effets
      for (let i = F.fx.length - 1; i >= 0; i--) {
        const f = F.fx[i]; f.t += dt; const k = f.t / f.dur;
        if (f.beam) f.m.scale.set(1 - k, 1, 1 - k); else f.m.scale.setScalar(0.2 + f.r * k);
        f.m.material.opacity = 0.85 * (1 - k);
        if (k >= 1) { root.remove(f.m); f.m.material.dispose(); F.fx.splice(i, 1); }
      }
      // ennemis
      const reach = !inp.drive && P.pos.y < 2.4;
      for (const e of F.enemies) {
        const g = e.g, K = e.K; e.t += dt; e.atk -= dt;
        const dx = P.pos.x - g.position.x, dz = P.pos.z - g.position.z, d = Math.hypot(dx, dz) || 1;
        if (K.still) { g.rotation.y += dt * 0.8; if (e.flash > 0) e.flash -= dt; continue; }
        g.rotation.y = Math.atan2(dx, dz);
        if (e.flash > 0) { e.flash -= dt; g.scale.setScalar(K.scale * 1.12); } else g.scale.setScalar(K.scale);
        if (!reach || grace > 0) { g.position.y = Math.sin(e.t * 3) * 0.05; continue; }
        if (d > 1.5) {
          const sp = K.speed * (1 + Math.min(0.3, d / 60)), nx = g.position.x + dx / d * sp * dt, nz = g.position.z + dz / d * sp * dt;
          if (free(nx, g.position.z, 0.6)) g.position.x = nx; if (free(g.position.x, nz, 0.6)) g.position.z = nz;
          g.position.y = Math.abs(Math.sin(e.t * 9)) * 0.12;
        } else if (e.atk <= 0) { e.atk = 0.9; hurtPlayer(K.dmg); }
      }
      grace = Math.max(0, grace - dt);
      // ambiance : deux rôdeurs de temps en temps (hors alerte)
      if (!F.M.active) {
        ambT -= dt;
        if (ambT <= 0) { ambT = 28; if (!inp.drive && grace <= 0 && !(LY.actes && LY.actes.busy()) && !(LY.secondaires && LY.secondaires.busy()) && !(LY.activites && LY.activites.busy()) && F.enemies.length < (G.peds <= 8 ? 1 : 2)) spawn('veilleur'); }
      } else {
        F.M.left = F.enemies.length;
        if (F.enemies.length === 0 && !F.dying) {
          F.M.next -= dt;
          if (F.M.next <= 0) { if (F.M.wave >= WAVES.length) finishAlert(); else { spawnWave(); F.M.next = 2.5; } }
        } else F.M.next = 2.5;
      }
      // mort du joueur
      if (F.hp <= 0 && !F.dying) {
        F.dying = true;
        const m = mis(); if (m) m.pay(-15);
        LY.game.fade(() => {
          clearEnemies(); F.hp = F.hpMax; F.en = F.enMax; F.sinceHit = 9;
          P.pos.set(OX, 0.16, OZ + 14); P.vy = 0; P.vel.set(0, 0); grace = 5;
          if (F.M.active) { F.M.wave = Math.max(0, F.M.wave - 1); F.M.next = 3; }
          F.dying = false; if (F.onRespawn) F.onRespawn();
        }, 'Hors service. Les secours t’ont ramené près de la navette (−15 ₡).');
      }
      // faille : anneaux qui tournent
      for (const f of [fL]) { f.rim.rotation.z = T * 0.8; f.rim2.rotation.z = -T * 1.3; f.core.material.opacity = 0.3 + Math.sin(T * 2.4) * 0.08; }
      hudT -= dt; if (hudT <= 0) { hudT = 0.1; hudUpdate(); }
    };
    // la Faille de la Terre tourne aussi (et s'éteint tant qu'elle est instable)
    F.tick = function (T) {
      if (L.active) return;
      const ok = unlocked();
      fT.rim.rotation.z = T * 0.8; fT.rim2.rotation.z = -T * 1.3;
      fT.core.material.opacity = ok ? 0.3 + Math.sin(T * 2.4) * 0.08 : 0.08 + Math.random() * 0.1;
      fT.rim.material.color.setHex(ok ? 0xff9a3c : 0x6a3a20);
    };
    F.WEAPONS = WEAPONS; F.WAVES = WAVES; F.startAlert = startAlert;
    LY.failles = F;
    return F;
  };
})();
