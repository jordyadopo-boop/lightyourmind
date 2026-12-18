/* LY10 — progression et économie : niveau, réputation, améliorations, appartements, Carnet */
(function () {
  'use strict';
  const LY = window.LY;
  const SAVE = 'ly10.prog.v1';
  const WORLDS = { terre: 'Terre · Solène', arche: 'Arche Lumen', ly10: 'LY10' };
  const TERRE = ['colis', 'course', 'proto', 'vol'];
  // améliorations : niveaux d'achat (prix, niveau de joueur requis)
  const UP = {
    speed: { name: 'Moteur', desc: 'vitesse et accélération +7 % par cran', shop: 'garage', tiers: [[300, 1], [600, 3], [1000, 5]] },
    armor: { name: 'Blindage', desc: 'chocs adoucis, carrosserie plus solide', shop: 'garage', tiers: [[250, 1], [500, 3], [900, 5]] },
    dmg: { name: 'Noyau de plasma', desc: 'dégâts du gantelet +20 % par cran', shop: 'forge', tiers: [[350, 2], [700, 4], [1100, 6]] },
    en: { name: 'Cellule d’énergie', desc: 'énergie max +25 et recharge +25 % par cran', shop: 'forge', tiers: [[300, 2], [600, 4], [1000, 6]] },
    rafale: { name: 'Rafale', desc: 'nouvelle arme : gerbe de 5 éclats (touche 5)', shop: 'forge', tiers: [[900, 4]] }
  };
  const PAINTS = [0xc0392b, 0xff7a3c, 0xffb347, 0xffd36b, 0xe8dccb, 0x8a3a1a, 0x2a1a14, 0xff4fd8];
  const PAINT_COST = 80, PAINT_LVL = 2;
  const APTS = {
    loft: { name: 'Loft des Quais', world: 'terre', x: 44, z: 12, yaw: Math.PI / 2, price: 1500, lvl: 3 },
    refuge: { name: 'Refuge Ardent', world: 'ly10', x: 24, z: -2676, yaw: Math.PI, price: 2200, lvl: 4 }
  };
  const fresh = () => ({ xp: 0, rep: { terre: 0, arche: 0, ly10: 0 }, up: { speed: 0, armor: 0, dmg: 0, en: 0, rafale: 0, paint: null }, apts: {}, home: null });

  LY.makeProg = function (ctx) {
    const { scene, W, P, VS, ly10, failles } = ctx;
    const mis = () => ctx.getMis();
    const $ = (id) => document.getElementById(id);
    const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
    const btn = (txt, fn, c) => { const b = el('button', 'uibtn pgBtn' + (c ? ' ' + c : ''), txt); b.addEventListener('click', () => { LY.sfx && LY.sfx('ui'); fn(); }); return b; };
    let st = load();
    function load() {
      const s = fresh();
      try {
        const o = JSON.parse(localStorage.getItem(SAVE));
        if (o && typeof o.xp === 'number') return Object.assign(s, o, { rep: Object.assign(s.rep, o.rep), up: Object.assign(s.up, o.up), apts: o.apts || {} });
      } catch (e) { /* stockage indisponible */ }
      // première fois : l'XP rattrape les missions déjà faites
      const m = mis(); if (!m) return s;
      for (const d of m.MISSIONS) if (m.done.includes(d.id)) { s.xp += d.reward; s.rep[(d.world === 'terre' || TERRE.includes(d.id)) ? 'terre' : 'arche'] += d.reward; }
      if (m.done.includes('alerte')) { s.xp += 150; s.rep.ly10 += 150; }
      for (const d of (LY.actes && LY.actes.MISSIONS) || []) if (m.done.includes(d.id)) { s.xp += d.rew; s.rep.ly10 += d.rew; }
      return s;
    }
    const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(st)); } catch (e) { /* stockage indisponible */ } };
    const lvlOf = (xp) => 1 + Math.floor(Math.sqrt(xp / 200));
    const xpFor = (l) => 200 * (l - 1) * (l - 1);
    const repRank = (r) => (r >= 3000 ? 'Légende' : r >= 1500 ? 'Respecté·e' : r >= 600 ? 'Connu·e' : r > 0 ? 'Nouveau venu' : 'Inconnu·e');

    const Pg = {};
    Pg.level = () => lvlOf(st.xp);
    Pg.state = () => st;
    Pg.has = (id) => !!st.up[id];
    Pg.grant = (id) => { st.up[id] = Math.max(st.up[id] || 0, 1); save(); Pg.apply(); }; // récompense de mission secondaire
    Pg.gain = function (xp, world) {
      if (!(xp > 0)) return;
      const before = Pg.level(); st.xp += Math.round(xp);
      if (world && st.rep[world] != null) st.rep[world] += Math.round(xp);
      save();
      lvlUp(before);
    };
    function lvlUp(before) {
      const after = Pg.level();
      if (after > before) { LY.sfx && LY.sfx('win'); LY.game.toast('Niveau ' + after + ' ! Nouvelles améliorations et missions — ouvre le Carnet (pause).', 3.2); }
    }
    Pg.kill = (rew) => { const b = Pg.level(); st.xp += Math.max(1, Math.round(rew / 2)); st.rep.ly10 += 1; dirty = 2; lvlUp(b); };
    let dirty = 0;

    /* ---------- Effets ---------- */
    function owned() {
      const o = (ctx.owned ? ctx.owned() : []).concat(ly10 ? ly10.cars : []);
      return o.filter((v, i) => v && o.indexOf(v) === i);
    }
    function paint(v, col) {
      const body = v.m && v.m.body; if (!body) return;
      const c = body.geometry.getAttribute('color'); if (!c) return;
      if (!v._paint0) { v._paint0 = Float32Array.from(c.array); v._paintKey = new THREE.Color(v.spec.color); }
      const k = v._paintKey, src = v._paint0, to = new THREE.Color(col == null ? v.spec.color : col);
      for (let i = 0; i < src.length; i += 3) {
        const hit = Math.abs(src[i] - k.r) < 0.004 && Math.abs(src[i + 1] - k.g) < 0.004 && Math.abs(src[i + 2] - k.b) < 0.004;
        c.array[i] = hit ? to.r : src[i]; c.array[i + 1] = hit ? to.g : src[i + 1]; c.array[i + 2] = hit ? to.b : src[i + 2];
      }
      c.needsUpdate = true; v._painted = col; if (LY.glbPaint) LY.glbPaint(v, col);
    }
    Pg.apply = function () {
      const u = st.up, sm = 1 + 0.07 * u.speed;
      for (const v of owned()) {
        const s = v.spec;
        if (!v._base) { v._base = { maxSpeed: s.maxSpeed, accel: s.accel }; if (s.flight) { s.flight = Object.assign({}, s.flight); v._base.fMax = s.flight.maxSpeed; v._base.fAcc = s.flight.accel; } }
        s.maxSpeed = v._base.maxSpeed * sm; s.accel = v._base.accel * sm;
        if (s.flight) { s.flight.maxSpeed = v._base.fMax * sm; s.flight.accel = v._base.fAcc * sm; }
        v.armor = u.armor;
        if (v._painted !== u.paint) paint(v, u.paint);
      }
      if (failles) {
        const sb = (k) => (LY.secondaires ? LY.secondaires.bonus(k) : 1);
        failles.dmgMul = (1 + 0.2 * u.dmg) * sb('dmg'); failles.regenMul = (1 + 0.25 * u.en) * sb('regen');
        const em = 100 + 25 * u.en; if (failles.enMax !== em) { failles.enMax = em; failles.en = Math.min(failles.en, em); failles.hudDirty = true; }
        if (!Pg.has('rafale') && failles.weapon === 4) failles.weapon = 0;
      }
      nOwned = owned().length;
    };
    let nOwned = -1;

    /* ---------- Lieux : boutiques et appartements ---------- */
    const mat = (c) => new THREE.MeshBasicMaterial({ color: c });
    const gPost = new THREE.BoxGeometry(0.16, 2.5, 0.16), gTop = new THREE.BoxGeometry(1.6, 0.16, 0.16), gPanel = new THREE.PlaneGeometry(1.24, 2.3), gSign = new THREE.PlaneGeometry(1.2, 0.34);
    function door(x, z, yaw, col) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw;
      const fm = mat(col);
      for (const sx of [-0.72, 0.72]) { const p = new THREE.Mesh(gPost, fm); p.position.set(sx, 1.25, 0); g.add(p); }
      const t = new THREE.Mesh(gTop, fm); t.position.y = 2.5; g.add(t);
      const pn = new THREE.Mesh(gPanel, new THREE.MeshBasicMaterial({ color: 0x2a140c, side: THREE.DoubleSide })); pn.position.set(0, 1.17, -0.02); g.add(pn);
      const sg = new THREE.Mesh(gSign, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide })); sg.position.set(0, 2.85, 0); g.add(sg);
      scene.add(g); return g;
    }
    const inLY = () => !!(ly10 && ly10.active);
    const terreOk = () => !inLY() && !P.ship && !P.room;
    for (const id in APTS) {
      const A = APTS[id];
      A.g = door(A.x, A.z, A.yaw, 0xffb347);
      W.interactions.push({ x: A.x, z: A.z, y: 0, r: 2.4, when: () => (A.world === 'ly10' ? inLY() : terreOk()),
        get label() { return st.apts[id] ? A.name + ' — chez toi' : A.name + ' — à vendre (' + A.price + ' ₡)'; }, act: () => Pg.open(st.apts[id] ? 'home' : 'buy', id) });
    }
    const SHOPS = { garage: { name: 'Atelier de Rico — améliorations', world: 'terre', x: 36, z: 39.5 }, forge: { name: 'Forge de Kaïra — gantelet', world: 'ly10', x: -12, z: -2674 } };
    SHOPS.forge.g = door(SHOPS.forge.x, SHOPS.forge.z, 0, 0xff7a3c);
    for (const id in SHOPS) {
      const S = SHOPS[id];
      W.interactions.push({ x: S.x, z: S.z, y: 0, r: 2.2, when: () => (S.world === 'ly10' ? inLY() : terreOk()), label: S.name, act: () => Pg.open(id) });
    }
    Pg.APTS = APTS; Pg.SHOPS = SHOPS; Pg.UP = UP; Pg.PAINTS = PAINTS;
    Pg.marks = function () {
      if (P.ship) return [];
      const w = inLY() ? 'ly10' : 'terre', out = [];
      for (const id in APTS) if (APTS[id].world === w) out.push({ x: APTS[id].x, z: APTS[id].z, col: st.apts[id] ? '#ffc86b' : '#c8782a', lbl: st.apts[id] ? '⌂' : '$' });
      for (const id in SHOPS) if (SHOPS[id].world === w) out.push({ x: SHOPS[id].x, z: SHOPS[id].z, col: '#ff7a3c', lbl: id === 'garage' ? '⚙' : '✦' });
      return out;
    };

    /* ---------- Achats ---------- */
    const pay = (n) => { const m = mis(); if (!m || !m.pay(-n)) { LY.game.toast('Pas assez de crédits (' + n + ' ₡).', 2); LY.sfx && LY.sfx('fail'); return false; } return true; };
    Pg.buyUp = function (id) {
      const U = UP[id], t = st.up[id]; if (!U || t >= U.tiers.length) return false;
      const [price, lvl] = U.tiers[t];
      if (Pg.level() < lvl) { LY.game.toast('Niveau ' + lvl + ' requis.', 2); return false; }
      if (!pay(price)) return false;
      st.up[id] = t + 1; save(); Pg.apply(); LY.sfx && LY.sfx('win');
      LY.game.toast(U.name + (U.tiers.length > 1 ? ' — cran ' + st.up[id] : '') + ' installé.', 2.2);
      return true;
    };
    Pg.buyPaint = function (col) {
      if (st.up.paint === col) return true;
      if (Pg.level() < PAINT_LVL) { LY.game.toast('Niveau ' + PAINT_LVL + ' requis.', 2); return false; }
      if (!pay(PAINT_COST)) return false;
      st.up.paint = col; save(); Pg.apply(); LY.game.toast('Nouvelle peinture sur tous tes véhicules.', 2); return true;
    };
    Pg.buyApt = function (id) {
      const A = APTS[id]; if (!A || st.apts[id]) return !!A;
      if (Pg.level() < A.lvl) { LY.game.toast('Niveau ' + A.lvl + ' requis pour acheter.', 2); return false; }
      if (!pay(A.price)) return false;
      st.apts[id] = 1; save(); LY.sfx && LY.sfx('win'); LY.game.toast(A.name + ' est à toi : point de sauvegarde et garage.', 2.8); return true;
    };
    Pg.rest = function (id) {
      const A = APTS[id]; if (!st.apts[id]) return false;
      st.home = id; save();
      if (failles) { failles.hp = failles.hpMax; failles.en = failles.enMax; failles.hudDirty = true; }
      const m = mis(); if (m) m.save();
      LY.game.toast('Partie sauvegardée — tu reprendras au ' + A.name + '.', 2.4); return true;
    };
    const garageList = (id) => (APTS[id].world === 'ly10' ? (ly10 ? ly10.cars : []) : owned().filter((v) => ly10 ? !ly10.cars.includes(v) : true)).filter((v) => !v.driver && (!ctx.canUse || ctx.canUse(v)));
    Pg.fetch = function (id, v) {
      const A = APTS[id]; if (!st.apts[id] || !v) return false;
      const ox = Math.sin(A.yaw), oz = Math.cos(A.yaw);
      v.teleport(A.x + ox * 4 - oz * 2.5, 0.16, A.z + oz * 4 + ox * 2.5, A.yaw);
      LY.game.toast(v.spec.name + ' t’attend devant la porte.', 2); return true;
    };
    Pg.spawn = function () { // au lancement : reprendre chez soi
      const id = st.home, A = id && APTS[id]; if (!A || !st.apts[id]) return false;
      if (A.world === 'ly10') { if (!ly10 || !(mis() && mis().done.includes('secret'))) return false; ly10.enter(); }
      P.pos.set(A.x + Math.sin(A.yaw) * 1.6, 0.16, A.z + Math.cos(A.yaw) * 1.6); P.vy = 0; P.vel.set(0, 0);
      return true;
    };
    Pg.restore = function (o) { st = Object.assign(fresh(), JSON.parse(JSON.stringify(o))); save(); Pg.apply(); };
    Pg.reset = function () { st = fresh(); save(); Pg.apply(); };

    /* ---------- Panneau (Carnet, boutiques, appartements) ---------- */
    const root = el('div', 'overlay'); root.id = 'prog';
    const card = el('div', 'card pgCard'); root.appendChild(card);
    const head = el('div', 'pgHead'), body = el('div', 'pgBody');
    card.appendChild(head); card.appendChild(body); document.body.appendChild(root);
    let mode = null, arg = null;
    // complétion globale (Carnet + comptes en ligne) : missions, secondaires, activités et objets cachés
    Pg.completion = function () {
      const m = mis(), done = (m && m.done) || [];
        const all = [].concat((m ? m.MISSIONS : []).map((d) => ({ id: d.id, title: d.title, act: (d.world === 'terre' || TERRE.includes(d.id)) ? 'Acte I · Solène' : 'Acte II · Arche Lumen', rew: d.reward })),
          [{ id: 'alerte', title: 'Alerte sécurité', act: 'Acte III · LY10', rew: 150 }],
          ((LY.actes && LY.actes.MISSIONS) || []).map((d) => ({ id: d.id, title: d.title, act: d.act + (d.path ? ' · ' + d.path : '') + ' · LY10', rew: d.rew, lvl: d.lvl, branch: d.branch })),
          ((LY.secondaires && LY.secondaires.MISSIONS) || []).map((d) => ({ id: d.id, title: d.title, act: 'Secondaires · ' + LY.secondaires.LINES.find((l) => l.id === d.line).name, rew: d.rew, side: d.line })),
          ((LY.activites && LY.activites.ACTS) || []).map((d) => ({ id: d.id, title: d.title, act: 'Activités · ' + LY.activites.CAT[d.cat], rew: d.rew, actv: d })));
        const AV = LY.activites, items = AV ? AV.ITEMS : [], nItems = items.filter((i) => done.includes(i.id)).length;
        const chosen = done.includes('rives') && m && m.flags.rives, way = chosen || 'fermer';
        const counted = all.filter((d) => !d.branch || d.branch === way);
        const nDone = counted.filter((d) => done.includes(d.id)).length + nItems, nAll = counted.length + items.length, pct = Math.round((nDone / Math.max(1, nAll)) * 100);
      return { pct, nDone, nAll, all, chosen, items, nItems, done: done.length };
    };
    Pg.isOpen = () => !!mode;
    Pg.open = function (m, a) {
      mode = m; arg = a; root.classList.add('on'); document.body.classList.add('progOpen');
      if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
      render();
    };
    Pg.close = function () { mode = null; root.classList.remove('on'); document.body.classList.remove('progOpen'); };
    root.addEventListener('click', (e) => { if (e.target === root) Pg.close(); });
    function header(kicker, title) {
      head.innerHTML = '';
      head.appendChild(el('p', 'kicker', kicker)); head.appendChild(el('h2', '', title));
      const lv = Pg.level(), a = xpFor(lv), b = xpFor(lv + 1);
      const row = el('div', 'pgLvl'); row.appendChild(el('b', '', 'Niveau ' + lv));
      const bar = el('i', 'pgBar'), fill = el('s'); fill.style.width = Math.min(100, ((st.xp - a) / (b - a)) * 100).toFixed(0) + '%'; bar.appendChild(fill); row.appendChild(bar);
      row.appendChild(el('span', '', st.xp + ' / ' + b + ' XP · ' + (mis() ? mis().credits : 0) + ' ₡'));
      head.appendChild(row);
      head.appendChild(btn('✕', Pg.close, 'pgX'));
    }
    const sec = (t) => { const s = el('section', 'pgSec'); s.appendChild(el('h3', '', t)); body.appendChild(s); return s; };
    function upRow(s, id) {
      const U = UP[id], t = st.up[id], n = U.tiers.length, r = el('div', 'pgRow');
      const txt = el('div', 'pgTxt'); txt.appendChild(el('b', '', U.name + (n > 1 ? ' ' + '●'.repeat(t) + '○'.repeat(n - t) : t ? ' ✓' : ''))); txt.appendChild(el('small', '', U.desc)); r.appendChild(txt);
      if (t >= n) r.appendChild(el('em', 'pgOk', n > 1 ? 'max' : 'à toi'));
      else {
        const [price, lvl] = U.tiers[t];
        if (Pg.level() < lvl) r.appendChild(el('em', 'pgLock', '🔒 niv. ' + lvl));
        else r.appendChild(btn(price + ' ₡', () => { Pg.buyUp(id); render(); }, 'pri'));
      }
      s.appendChild(r);
    }
    function render() {
      body.innerHTML = '';
      const m = mis(), done = (m && m.done) || [];
      if (mode === 'carnet') {
        header('Pause · Carnet', 'Carnet de Solène');
        const { pct, nDone, nAll, all, chosen, items, nItems } = Pg.completion(), AV = LY.activites;
        const top = el('div', 'pgPct'); top.appendChild(el('b', '', pct + ' %')); top.appendChild(el('span', '', nDone + ' / ' + nAll + ' missions, activités et objets')); body.appendChild(top);
        const rs = sec('Réputation');
        for (const w in WORLDS) { const r = el('div', 'pgRow'); const t = el('div', 'pgTxt'); t.appendChild(el('b', '', WORLDS[w])); t.appendChild(el('small', '', repRank(st.rep[w]))); r.appendChild(t); r.appendChild(el('em', '', st.rep[w] + ' pts')); rs.appendChild(r); }
        if (LY.vie && LY.vie.bestiary) { const bl = LY.vie.bestiary(), nb = bl.filter((b) => b.got).length, bs = sec('Bestiaire de LY10 — ' + nb + ' / ' + bl.length); for (const b of bl) { const r = el('div', 'pgRow'); const t = el('div', 'pgTxt'); t.appendChild(el('b', '', b.got ? '📷 ' + b.name : '? ? ?')); t.appendChild(el('small', '', b.got ? b.desc : b.hint)); r.appendChild(t); r.appendChild(el('em', b.got ? 'pgOk' : 'pgLock', b.got ? 'photographié' : 'à trouver')); bs.appendChild(r); } }
        if (LY.karting && LY.karting.records) { const ks = sec('Records — karting et arcade'); for (const k of LY.karting.records()) { const r = el('div', 'pgRow'); const t = el('div', 'pgTxt'); t.appendChild(el('b', '', k.name)); r.appendChild(t); r.appendChild(el('em', '', k.value)); ks.appendChild(r); } }
        if (LY.actes && LY.actes.hasSnap && LY.actes.hasSnap()) {
          const ss = sec('Sauvegarde'); const r = el('div', 'pgRow'); const t = el('div', 'pgTxt');
          t.appendChild(el('b', '', 'Avant « Les Deux Rives »')); t.appendChild(el('small', '', 'Recharge la partie juste avant le choix pour vivre l’autre fin')); r.appendChild(t);
          r.appendChild(btn('Charger', () => { Pg.close && Pg.close(); LY.actes.loadBeforeChoice(); }, 'pri')); ss.appendChild(r);
        }
        let curAct = null, s = null; const next = all.find((d) => !d.side && !d.actv && !done.includes(d.id) && (!d.branch || d.branch === chosen));
        for (const d of all) {
          if (d.act !== curAct) { curAct = d.act; s = sec(d.act); }
          const r = el('div', 'pgRow pgMis' + (done.includes(d.id) ? ' ok' : ''));
          const t = el('div', 'pgTxt'); t.appendChild(el('b', '', d.title)); t.appendChild(el('small', '', d.rew + ' ₡')); r.appendChild(t);
          let tag = done.includes(d.id) ? '✓ faite' : d === next ? 'disponible' : 'à venir';
          if (!done.includes(d.id) && d.lvl && Pg.level() < d.lvl) tag = '🔒 niveau ' + d.lvl;
          if (!done.includes(d.id) && d.side) { const sm = LY.secondaires.MISSIONS.filter((x) => x.line === d.side).find((x) => !done.includes(x.id)); tag = sm && sm.id === d.id && LY.secondaires.progress(d.side).open ? 'disponible' : 'à venir'; }
          if (d.actv) { const md = AV.medal(d.id); tag = done.includes(d.id) ? (md ? '★ ' + AV.MEDALS[md] : '✓ faite') : (!d.actv.req || done.includes(d.actv.req)) ? 'disponible' : 'plus tard'; }
          if (!done.includes(d.id) && d.branch) tag = !chosen ? 'après le choix' : d.branch !== chosen ? 'autre fin' : tag;
          r.appendChild(el('em', done.includes(d.id) ? 'pgOk' : d === next || tag === 'disponible' ? 'pgNext' : 'pgLock', tag)); s.appendChild(r);
        }
        if (LY.secondaires) {
          const ps = sec('Récompenses uniques — missions secondaires');
          for (const l of LY.secondaires.LINES) { const p = LY.secondaires.progress(l.id), ok = LY.secondaires.lineDone(l.id), r = el('div', 'pgRow'); const t = el('div', 'pgTxt'); t.appendChild(el('b', '', (ok ? '★ ' : '') + l.prize.name)); t.appendChild(el('small', '', l.name + ' · ' + p.n + ' / ' + p.of + (p.open ? '' : ' · plus tard dans l’histoire'))); r.appendChild(t); r.appendChild(el('em', ok ? 'pgOk' : 'pgLock', ok ? 'obtenue' : 'à gagner')); ps.appendChild(r); }
        }
        if (AV) {
          const cs = sec('Collection — objets cachés (' + nItems + ' / ' + items.length + ')');
          for (const k in AV.KINDS) { const n = AV.got(k), of = items.filter((i) => i.kind === k).length, r = el('div', 'pgRow'); const t = el('div', 'pgTxt'); t.appendChild(el('b', '', (n === of ? '★ ' : '') + AV.KINDS[k])); t.appendChild(el('small', '', AV.KWHERE[k])); r.appendChild(t); r.appendChild(el('em', n === of ? 'pgOk' : '', n + ' / ' + of)); cs.appendChild(r); }
        }
        const us = sec('Améliorations');
        for (const id in UP) { const r = el('div', 'pgRow'); const t = el('div', 'pgTxt'); t.appendChild(el('b', '', UP[id].name)); t.appendChild(el('small', '', UP[id].shop === 'garage' ? 'Atelier de Rico (Solène)' : 'Forge de Kaïra (LY10)')); r.appendChild(t); r.appendChild(el('em', st.up[id] ? 'pgOk' : '', st.up[id] + ' / ' + UP[id].tiers.length)); us.appendChild(r); }
        const as = sec('Appartements');
        for (const id in APTS) { const A = APTS[id], r = el('div', 'pgRow'); const t = el('div', 'pgTxt'); t.appendChild(el('b', '', A.name)); t.appendChild(el('small', '', WORLDS[A.world] + (st.home === id ? ' · point de sauvegarde' : ''))); r.appendChild(t); r.appendChild(el('em', st.apts[id] ? 'pgOk' : 'pgLock', st.apts[id] ? 'à toi' : A.price + ' ₡ · niv. ' + A.lvl)); as.appendChild(r); }
        const rare = (LY.outfit && LY.outfit.ITEMS ? LY.outfit.ITEMS : []).filter((i) => i.rare);
        if (rare.length) {
          const os = sec('Tenues rares — Atelier Braise');
          for (const it of rare) { const r = el('div', 'pgRow'); const t = el('div', 'pgTxt'); t.appendChild(el('b', '', '★ ' + it.name)); t.appendChild(el('small', '', it.price + ' ₡')); r.appendChild(t); const ow = !!LY.outfit.state.owned[it.id]; r.appendChild(el('em', ow ? 'pgOk' : Pg.level() < it.lvl ? 'pgLock' : '', ow ? 'à toi' : Pg.level() < it.lvl ? '🔒 niv. ' + it.lvl : 'disponible')); os.appendChild(r); }
        }
      } else if (mode === 'garage') {
        header('Solène · garage', 'Atelier de Rico');
        const s = sec('Mécanique'); upRow(s, 'speed'); upRow(s, 'armor');
        const ps = sec('Peinture — ' + PAINT_COST + ' ₡' + (Pg.level() < PAINT_LVL ? ' · 🔒 niv. ' + PAINT_LVL : ''));
        const sw = el('div', 'pgSw');
        for (const c of PAINTS) { const b = btn('', () => { Pg.buyPaint(c); render(); }, 'pgCol' + (st.up.paint === c ? ' on' : '')); b.style.background = '#' + c.toString(16).padStart(6, '0'); b.setAttribute('aria-label', 'Peinture'); sw.appendChild(b); }
        sw.appendChild(btn('Origine', () => { st.up.paint = null; save(); Pg.apply(); render(); }, 'pgColO'));
        ps.appendChild(sw);
      } else if (mode === 'forge') {
        header('LY10 · forge', 'Forge de Kaïra');
        const s = sec('Gantelet'); upRow(s, 'dmg'); upRow(s, 'en'); upRow(s, 'rafale');
      } else if (mode === 'buy') {
        const A = APTS[arg]; header(WORLDS[A.world] + ' · à vendre', A.name);
        const s = sec('L’appartement');
        s.appendChild(el('p', 'pgP', 'Un lit pour sauvegarder et reprendre ici, et un garage : fais venir n’importe lequel de tes véhicules devant la porte.'));
        const r = el('div', 'pgRow'); r.appendChild(el('div', 'pgTxt', A.price + ' ₡'));
        r.appendChild(Pg.level() < A.lvl ? el('em', 'pgLock', '🔒 niveau ' + A.lvl) : btn('Acheter', () => { if (Pg.buyApt(arg)) Pg.open('home', arg); }, 'pri'));
        s.appendChild(r);
      } else if (mode === 'home') {
        const A = APTS[arg]; header(WORLDS[A.world] + ' · chez toi', A.name);
        const s = sec('Repos'); s.appendChild(btn(st.home === arg ? 'Se reposer et sauvegarder ✓' : 'Se reposer et sauvegarder', () => { Pg.rest(arg); render(); }, 'pri wide'));
        const g = sec('Garage'), list = garageList(arg);
        if (!list.length) g.appendChild(el('p', 'pgP', 'Aucun véhicule disponible.'));
        for (const v of list) { const r = el('div', 'pgRow'); r.appendChild(el('div', 'pgTxt', v.spec.name)); r.appendChild(btn('Faire venir', () => { Pg.fetch(arg, v); Pg.close(); })); g.appendChild(r); }
      }
    }
    Pg.render = render;

    Pg.update = function (dt) {
      if (nOwned !== owned().length) Pg.apply();
      if (dirty > 0 && (dirty -= dt) <= 0) { dirty = 0; save(); }
      for (const id in APTS) APTS[id].g.visible = APTS[id].world === 'ly10' ? inLY() : !inLY();
      SHOPS.forge.g.visible = inLY();
    };
    Pg.apply();
    return (LY.prog = Pg);
  };
})();
