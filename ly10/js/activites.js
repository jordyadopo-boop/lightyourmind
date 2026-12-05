/* LY10 — Activités répétables et objets à collectionner (étape 12 sexies) :
   courses de rue et aériennes (médailles bronze/argent/or), contrats de chasse dans les Failles, livraisons, taxi,
   défis d'infiltration ; 40 objets cachés (journaux d'ORA, cristaux d'écho, fresques, épaves) comptés dans la complétion. */
(function () {
  'use strict';
  const LY = window.LY;

  LY.makeActivites = function (ctx) {
    const { scene, W, P, getMis, failles: F, zones: Z, getDrive } = ctx;
    const L = LY.ly10, AR = LY.arche, G = LY.gfx, $ = (id) => document.getElementById(id);
    const mis = () => getMis();
    const done = (id) => { const m = mis(); return !!(m && m.done.includes(id)); };
    const drv = () => getDrive && getDrive();
    const pos = () => { const d = drv(); return d && d.pos ? d.pos : P.pos; };
    const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const toast = (t, s) => LY.game && LY.game.toast && LY.game.toast(t, s || 4);
    const sfx = (n) => LY.sfx && LY.sfx(n);
    const world = () => (L.active ? 'ly10' : P.ship ? 'arche' : 'terre');
    const onTerre = () => !L.active && !P.ship && !P.room;
    const OX = 0, OZ = -2700, AZ = (k) => AR.spots.arrive.z + 5 + k;
    const A = {};

    /* ---------- Activités ---------- */
    const lenOf = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][pts[i].length - 1] - pts[i - 1][pts[i - 1].length - 1]); return s; };
    const race = (id, title, rew, pts, req) => ({ id, cat: 'rue', world: 'terre', title, rew, pts, req: req || null });
    const air = (id, title, rew, pts) => ({ id, cat: 'air', world: 'terre', title, rew, pts, req: 'proto' });
    const L10 = (x, z) => ({ x: OX + x, z: OZ + z });
    const ACTS = [
      race('r_quai', 'Le Grand Quai', 220, [[135, 40], [90, 40], [45, 40], [0, 40], [-45, 40], [-90, 40], [-135, 40]]),
      race('r_centre', 'Boucle du Centre', 240, [[0, 0], [45, 0], [45, -45], [0, -45], [-45, -45], [-45, 0], [0, 0]]),
      race('r_hauts', 'Les Hauts de Solène', 260, [[-135, -135], [-90, -135], [-45, -135], [0, -135], [45, -135], [90, -135], [135, -135]]),
      race('r_ruelles', 'Zigzag des Ruelles', 280, [[-90, 0], [-90, -45], [-45, -45], [-45, -90], [0, -90], [0, -135], [45, -135], [45, -90]]),
      race('r_port', 'Tour du Port', 300, [[90, 0], [135, 0], [135, 40], [90, 40], [45, 40], [45, 0], [90, 0]]),
      race('r_gp', 'Grand Prix de Solène', 420, [[-135, -45], [-135, -90], [-45, -90], [-45, -135], [45, -135], [45, -90], [135, -90], [135, -45], [45, -45], [45, 0], [-45, 0], [-135, 0], [-135, -45]]),
      air('a_port', 'Envol du Port', 320, [[100, 30, 20], [60, 40, -20], [0, 50, -40], [-60, 45, -20], [-100, 40, 20], [-40, 35, 40], [40, 30, 40], [100, 30, 20]]),
      air('a_tours', 'Les Tours', 360, [[0, 70, 0], [45, 60, -45], [90, 80, -90], [45, 90, -135], [-45, 80, -135], [-90, 60, -90], [-45, 70, -45], [0, 70, 0]]),
      air('a_rase', 'Rase-Mottes', 380, [[-135, 14, -90], [-90, 14, -90], [-45, 14, -90], [0, 14, -90], [45, 14, -90], [90, 14, -90], [135, 14, -90]]),
      air('a_tour', 'Grand Tour Aérien', 480, [[140, 90, -140], [0, 110, -140], [-140, 90, -140], [-140, 100, 0], [-140, 90, 100], [0, 80, 100], [140, 90, 100], [140, 100, 0], [140, 90, -140]])
    ];
    // contrats de chasse : difficulté croissante, chacun exige le précédent
    const ring = (q, kinds, r) => () => { const o = q(); return kinds.map((k, j) => { const a = j * (6.283 / kinds.length) + 0.4; return [k, o.x + Math.cos(a) * r, o.z + Math.sin(a) * r]; }); };
    const V = 'veilleur', B = 'brute';
    const HUNT = [
      ['h_1', 'Rôdeurs du Sel', 250, () => Z.race[0], [V, V, V]],
      ['h_2', 'Meute des Puits', 320, () => Z.geysers[0], [V, V, V, V]],
      ['h_3', 'La Brute de Sel', 400, () => Z.race[3], [B, V, V]],
      ['h_4', 'Lisière de Silice', 470, () => Z.path[0], [V, V, V, V, V]],
      ['h_5', 'Les Deux Brutes', 550, () => Z.geysers[4], [B, B, V, V]],
      ['h_6', 'Cœur de la Forêt', 650, () => Z.path[3], [B, B, V, V, V, V]],
      ['h_7', 'La Nuée', 750, () => Z.geysers[6], [B, V, V, V, V, V, V, V]],
      ['h_8', 'Le Grand Gibier', 900, () => Z.race[4], [B, B, B, V, V, V, V]]
    ];
    HUNT.forEach(([id, title, rew, at, kinds], i) => ACTS.push({ id, cat: 'chasse', world: 'ly10', title: 'Contrat ' + ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][i] + ' · ' + title, rew, at, list: ring(at, kinds, 10), req: i ? HUNT[i - 1][0] : 'alerte' }));
    // livraisons (dépôt du Port) et taxi (station de la Place)
    const DEPOT = { x: 124, z: 48 }, STAND = { x: 0, z: 36.5 };
    [['d_1', 'Colis Express', 150, [[-38, 33]]], ['d_2', 'Fleurs pour la Mairie', 180, [[7, -52]]], ['d_3', 'Tournée des Hauts', 240, [[-83, -83], [-128, -128]]],
      ['d_4', 'Verre Fragile', 260, [[52, -128]]], ['d_5', 'La Grande Tournée', 340, [[-38, -83], [-128, 7], [52, -38]]]]
      .forEach(([id, title, rew, stops]) => ACTS.push({ id, cat: 'livraison', world: 'terre', title, rew, stops, req: null }));
    [['t_1', 'Le Banquier Pressé', 180, [45, -41], [-90, -41]], ['t_2', 'La Touriste Égarée', 200, [-45, 4], [135, -86]], ['t_3', 'Le Musicien en Retard', 230, [90, -131], [-135, -4]],
      ['t_4', 'Les Fêtards du Port', 260, [135, 36], [-45, -131]], ['t_5', 'Le Passager Mystère', 320, [-90, -86], [90, 4]]]
      .forEach(([id, title, rew, pick, drop]) => ACTS.push({ id, cat: 'taxi', world: 'terre', title, rew, pick, drop, req: null }));
    // infiltration : à pied, sans entrer dans les cônes de lumière des rondes
    [['i_docks', 'Les Docks de Nuit', 'terre', 260, [50, 54], [78, 54], 2], ['i_ruelle', 'Ruelle des Contrebandiers', 'terre', 280, [-90, -52], [-90, -84], 2],
      ['i_marche', 'Le Marché Fermé', 'terre', 320, [8, -90], [40, -90], 3], ['i_camp', 'Camp des Veilleurs', 'ly10', 380, [300, 30], [334, 30], 3],
      ['i_foret', 'Sentier de Silice', 'ly10', 420, [-300, 0], [-334, -34], 3], ['i_ancres', 'Les Ancres du Nord', 'ly10', 480, [-20, -300], [18, -300], 4]]
      .forEach(([id, title, w, rew, s, t, n]) => {
        const S = w === 'ly10' ? L10(s[0], s[1]) : { x: s[0], z: s[1] }, T = w === 'ly10' ? L10(t[0], t[1]) : { x: t[0], z: t[1] };
        ACTS.push({ id, cat: 'infil', world: w, title, rew, s: S, t: T, n, req: w === 'ly10' ? 'alerte' : null });
      });
    const CAT = { rue: 'Course de rue', air: 'Course aérienne', chasse: 'Contrat de chasse', livraison: 'Livraison', taxi: 'Taxi', infil: 'Infiltration' };
    const LBL = { rue: 'R', air: 'A', chasse: 'C', livraison: 'L', taxi: 'T', infil: 'I' };
    for (const a of ACTS) if (a.pts) {
      const len = lenOf(a.pts), k = a.cat === 'air' ? [44, 34, 24] : [24, 18, 12];
      a.len = Math.round(len); a.medals = [len / k[0] + 4, len / k[1] + 6, len / k[2] + 10].map((x) => Math.round(x)); // or, argent, bronze (= délai)
    }
    A.ACTS = ACTS; A.CAT = CAT;
    const byId = {}; for (const a of ACTS) byId[a.id] = a;
    const open = (a) => !a.req || done(a.req);
    const medal = (id) => { const m = mis(); return (m && m.flags.med && m.flags.med[id]) || 0; };
    A.medal = medal;
    A.MEDALS = ['', 'Bronze', 'Argent', 'Or'];

    /* ---------- Objets à collectionner ---------- */
    const ITEMS = [];
    const addI = (kind, w, i, x, z, y, inside) => ITEMS.push({ id: 'c_' + kind + (i + 1), kind, world: w, x, z, y, inside: !!inside });
    [['vasco', 1.5, 1.5], ['sana', 1.5, -1.5], ['teo', -1.5, 1.5], ['machines', 2, 0], ['carre', -1.5, 1.5], ['core', 3, -2], ['jardin', 2, -1.5], ['soute', -2, 0], ['bridge', 3, -3], ['arrive', -3, 2]]
      .forEach(([k, dx, dz], i) => { const s = AR.spots[k]; addI('ora', 'arche', i, s.x + dx, s.z + dz, 1, true); });
    [[-294, 6], [-334, -34], [-406, -54], [-444, -126], [-506, -154], [-536, -180], [-320, 40], [-380, -20], [-470, -80], [-420, -160]]
      .forEach(([x, z], i) => addI('echo', 'ly10', i, OX + x, OZ + z, 1));
    [[-128.5, -112.5], [-83.5, -67.5], [-38.5, -22.5], [6.5, -112.5], [51.5, -67.5], [96.5, -22.5], [141.5, 20], [6.5, 20], [-83.5, 20], [51.5, -112.5]]
      .forEach(([x, z], i) => addI('fresque', 'terre', i, x, z, 1.4));
    [[330, 52], [552, -20], [610, -207], [430, 151], [300, -120], [480, 40], [380, -250], [640, 60], [520, -300], [290, 200]]
      .forEach(([x, z], i) => addI('epave', 'ly10', i, OX + x, OZ + z, 0.8));
    const KINDS = { ora: 'Journaux d’ORA', echo: 'Cristaux d’écho', fresque: 'Fresques de Solène', epave: 'Épaves' };
    const KWHERE = { ora: 'Arche Lumen', echo: 'Forêt de silice · LY10', fresque: 'Trottoirs de Solène', epave: 'Désert de sel · LY10' };
    A.ITEMS = ITEMS; A.KINDS = KINDS; A.KWHERE = KWHERE;
    // maillages : petits, chauds, lumineux ; halo seulement à partir de « moyen »
    const add = (o) => ({ transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const GEO = { ora: new THREE.BoxGeometry(0.5, 0.08, 0.66), echo: new THREE.OctahedronGeometry(0.42), fresque: new THREE.BoxGeometry(1.1, 0.8, 0.06), epave: new THREE.DodecahedronGeometry(0.45) };
    const MAT = { ora: new THREE.MeshBasicMaterial({ color: 0xffb347 }), echo: new THREE.MeshBasicMaterial({ color: 0xff7a3c }), fresque: new THREE.MeshBasicMaterial({ color: 0xd9643a }), epave: new THREE.MeshBasicMaterial({ color: 0xc8782a }) };
    const haloG = new THREE.CylinderGeometry(0.25, 0.25, 3.2, 8, 1, true), haloM = new THREE.MeshBasicMaterial(Object.assign({ color: 0xffd27a }, add(0.28)));
    const grp = { terre: new THREE.Group(), arche: new THREE.Group(), ly10: new THREE.Group() };
    scene.add(grp.terre, grp.arche); L.group.add(grp.ly10);
    for (const it of ITEMS) {
      const m = new THREE.Mesh(GEO[it.kind], MAT[it.kind]); m.position.set(it.x, it.y, it.z);
      if (G.lod >= 1) { const h = new THREE.Mesh(haloG, haloM); h.position.y = 1.2 - it.y * 0.5; m.add(h); }
      it.mesh = m; m.visible = !done(it.id); grp[it.world].add(m);
    }
    const got = (k) => ITEMS.filter((i) => (!k || i.kind === k) && done(i.id)).length;
    A.got = got;
    function collect(it) {
      const g = mis(); if (!g || g.done.includes(it.id)) return;
      g.done.push(it.id); g.pay(25); g.save(); it.mesh.visible = false; if (LY.prog) LY.prog.gain(20, it.world);
      const n = got(it.kind), t = ITEMS.filter((i) => i.kind === it.kind).length;
      toast(KINDS[it.kind] + ' · ' + n + ' / ' + t + (n === t ? ' — collection complète ! +500 ₡' : ' · +25 ₡'), 4); sfx(n === t ? 'win' : 'ring');
      if (n === t) { g.pay(500); g.save(); }
    }
    A.collect = (id) => { const it = ITEMS.find((i) => i.id === id); if (it) collect(it); };

    /* ---------- État, HUD, repères ---------- */
    let cur = null, bannerT = 0;
    const armed = {}; // un départ automatique ne se rearme qu'une fois sorti du cercle
    const repeat = { livraison: 0, taxi: 0, chasse: 0 };
    const otherBusy = () => { const m = mis(); return !!((m && m.active) || (LY.actes && LY.actes.active) || F.M.active || (LY.secondaires && LY.secondaires.active)); };
    function banner(k, t, win) {
      const b = $('misBanner'); if (!b) return; b.querySelector('i').textContent = k; b.querySelector('b').textContent = t;
      b.classList.toggle('fail', !win); b.classList.add('on'); bannerT = 3.4;
    }
    const beacon = (parent) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 40, 10, 1, true), new THREE.MeshBasicMaterial(Object.assign({ color: 0xffd27a }, add(0.3)))); b.visible = false; parent.add(b); return b; };
    const bL = beacon(L.group), bT = beacon(scene);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(6, 0.35, 8, G.lod >= 1 ? 32 : 16), new THREE.MeshBasicMaterial(Object.assign({ color: 0xffb347 }, add(0.7)))); hoop.visible = false; scene.add(hoop);
    // rondes d'infiltration : disques de lumière rouge-orangé
    const discG = new THREE.CircleGeometry(1, G.lod >= 1 ? 28 : 14), discs = { terre: [], ly10: [] };
    for (const w of ['terre', 'ly10']) for (let i = 0; i < 4; i++) {
      const d = new THREE.Mesh(discG, new THREE.MeshBasicMaterial(Object.assign({ color: 0xff4a1e }, add(0.5)))); d.rotation.x = -Math.PI / 2; d.visible = false;
      (w === 'ly10' ? L.group : scene).add(d); discs[w].push(d);
    }
    const PATROL_R = 3.2;
    function patrols(a, t) { // positions déterministes des rondes à l'instant t
      const dx = a.t.x - a.s.x, dz = a.t.z - a.s.z, len = Math.hypot(dx, dz), px = -dz / len, pz = dx / len, out = [];
      for (let k = 1; k <= a.n; k++) { const f = k / (a.n + 1), sw = Math.sin(t * (0.9 + k * 0.23) + k * 1.9) * 8; out.push({ x: a.s.x + dx * f + px * sw, z: a.s.z + dz * f + pz * sw, r: PATROL_R }); }
      return out;
    }
    A.patrols = patrols;

    const fmt = (s) => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.max(0, Math.floor(s % 60))).padStart(2, '0');
    const tag = (a) => 'Activité · ' + CAT[a.cat];
    const fight = () => !!(cur && cur.a.cat === 'chasse' && cur.st === 'kill');
    function start(a) {
      cur = { a, st: 'go', i: 0, t: 0, left: 0, rep: done(a.id) };
      if (a.pts) { cur.st = 'count'; cur.cd = 3; cur.i = 1; }
      else if (a.cat === 'chasse') cur.st = 'goto';
      else if (a.cat === 'taxi') cur.st = 'pick';
      else if (a.cat === 'infil') { cur.st = 'in'; if (L.active) F.clear(); }
      banner(tag(a), a.title, true); sfx('ui');
      if (a.pts) toast(a.cat === 'air' ? 'Passe dans les anneaux. Or ' + fmt(a.medals[0]) + ' · Argent ' + fmt(a.medals[1]) + ' · Bronze ' + fmt(a.medals[2]) : 'Reste dans le cercle… Or ' + fmt(a.medals[0]) + ' · Argent ' + fmt(a.medals[1]) + ' · Bronze ' + fmt(a.medals[2]), 5);
      if (a.cat === 'infil') toast('Reste à pied et évite les cercles de lumière rouge.', 5);
    }
    function finish(extra) {
      const a = cur.a, g = mis(), rep = cur.rep; let rew = a.rew, info = '';
      if (a.pts) {
        const t = cur.t, m = t <= a.medals[0] ? 3 : t <= a.medals[1] ? 2 : 1, best = medal(a.id);
        rew = Math.round(a.rew * [0, 1, 1.3, 1.7][m]); info = ' · ' + A.MEDALS[m] + ' en ' + t.toFixed(1) + ' s' + (m > best ? (best ? ' (record !)' : '') : '');
        if (g) { g.flags.med = g.flags.med || {}; if (m > best) g.flags.med[a.id] = m; }
        cur.lastMedal = m;
      }
      if (rep && !(a.pts && cur.lastMedal > 0 && extra === 'record')) rew = Math.round(rew * 0.4);
      if (g) { if (!g.done.includes(a.id)) g.done.push(a.id); g.pay(rew); g.save(); }
      if (LY.prog) LY.prog.gain(Math.round(rew * 0.8), a.world);
      banner(CAT[a.cat] + ' réussie', a.title + info + ' · +' + rew + ' ₡', true); sfx('win');
      A.last = { id: a.id, ok: true, rew, medal: cur.lastMedal || 0, t: cur.t };
      end();
    }
    function fail(why) {
      if (!cur) return;
      A.last = { id: cur.a.id, ok: false, why };
      banner(CAT[cur.a.cat] + ' ratée', why, false); sfx('fail'); end();
    }
    function end() {
      if (fight() || (cur && cur.left > 0)) F.clear();
      const p = pos(); for (const a of ACTS) { const s = startOf(a); if (s) armed[a.id] = dist(p, s) > 8; }
      armed.depot = armed.stand = false; cur = null;
    }
    A.fail = fail;
    const prevRespawn = F.onRespawn;
    F.onRespawn = () => { if (prevRespawn) prevRespawn(); if (cur && cur.a.cat === 'chasse') fail('Tu es tombé·e au combat.'); };
    function spawnE(kind, x, z) {
      const e = F.spawn(kind, x, z); if (!e) return; cur.left++;
      const tok = cur; e.onDie = () => { if (cur === tok) cur.left--; };
    }

    /* ---------- Départs ---------- */
    const P3 = (p) => p.length === 3 ? { x: p[0], y: p[1], z: p[2] } : { x: p[0], y: 0, z: p[1] };
    const startOf = (a) => a.pts ? P3(a.pts[0]) : null;
    const flying = () => { const d = drv(); return !!(d && d.spec.flight && d.mode === 'air'); };
    const carOk = () => { const d = drv(); return !!(d && d.mode !== 'air' && d.spec.kind !== 'bike'); };
    const slow = () => { const d = drv(); return !!d && Math.abs(d.speed) < 6 && Math.abs(d.vel.y || 0) < 6; };
    const nextOf = (cat) => { const list = ACTS.filter((a) => a.cat === cat && open(a)); const f = list.find((a) => !done(a.id)); return f || (list.length ? list[repeat[cat] % list.length] : null); };
    A.nextOf = nextOf;
    function autoStart() {
      const p = pos(), d = drv();
      for (const a of ACTS) {
        if (!a.pts) continue; const s = startOf(a), inR = dist(p, s) < 6 && (a.cat !== 'air' || Math.abs(p.y - s.y) < 7);
        if (!inR) { armed[a.id] = true; continue; }
        if (armed[a.id] === false || !open(a) || !d) continue;
        if (a.cat === 'air' ? !flying() : d.mode === 'air') continue;
        if (!slow()) continue;
        armed[a.id] = false; start(a); return;
      }
      const inS = d && dist(p, STAND) < 4;
      if (!inS) armed.stand = true;
      else if (armed.stand !== false && carOk() && slow()) { const a = nextOf('taxi'); if (a) { armed.stand = false; if (done(a.id)) repeat.taxi++; start(a); } }
    }
    // interactions à pied : dépôt, tableau des contrats, entrées d'infiltration
    const offLy = () => ({ x: F.kaira.x - 2.2, z: F.kaira.z + 1.8 });
    const free = () => !cur && !otherBusy();
    W.interactions.push({ x: DEPOT.x, z: DEPOT.z, y: 0, r: 2.4, when: () => onTerre() && free(),
      get label() { const a = nextOf('livraison'); return '◇ Dépôt du Port — ' + a.title + (done(a.id) ? ' (rejouer)' : ' (activité)'); },
      act: () => { const a = nextOf('livraison'); if (done(a.id)) repeat.livraison++; start(a); } });
    W.interactions.push({ get x() { return offLy().x; }, get z() { return offLy().z; }, y: 0, r: 2.2, when: () => L.active && free() && !!nextOf('chasse'),
      get label() { const a = nextOf('chasse'); return a ? '◇ Tableau des contrats — ' + a.title + (done(a.id) ? ' (rejouer)' : '') : ''; },
      act: () => { const a = nextOf('chasse'); if (!a) return; if (done(a.id)) repeat.chasse++; start(a); } });
    for (const a of ACTS) if (a.cat === 'infil') W.interactions.push({ x: a.s.x, z: a.s.z, y: 0, r: 2.2,
      when: () => (a.world === 'ly10' ? L.active : onTerre()) && free() && open(a),
      get label() { return '◇ Infiltration — ' + a.title + (done(a.id) ? ' (rejouer)' : ''); }, act: () => start(a) });
    A.startOf = (id) => { const a = byId[id]; return a.pts ? startOf(a) : a.cat === 'infil' ? a.s : a.cat === 'chasse' ? offLy() : a.cat === 'livraison' ? DEPOT : STAND; };

    /* ---------- Mise à jour ---------- */
    let pickT = 0;
    A.update = function (dt, T) {
      if (bannerT > 0 && (bannerT -= dt) <= 0 && !(LY.actes && LY.actes.active) && !(LY.secondaires && LY.secondaires.active)) { const b = $('misBanner'); if (b) b.classList.remove('on'); }
      const w = world();
      grp.terre.visible = w === 'terre'; grp.arche.visible = w === 'arche'; grp.ly10.visible = w === 'ly10';
      const p = pos(), py = drv() ? p.y : P.pos.y;
      if ((pickT -= dt) <= 0) { // ramassage (et rotation) des objets proches du monde courant
        pickT = 0.1;
        for (const it of ITEMS) if (it.world === w && it.mesh.visible && Math.abs(it.x - p.x) < 2.6 && Math.abs(it.z - p.z) < 2.6 && Math.hypot(it.x - p.x, it.z - p.z) < 2.4 && Math.abs(py - it.y) < 4) collect(it);
      }
      const spin = G.lod >= 1 ? T * 1.6 : 0;
      for (const it of ITEMS) if (it.world === w && it.mesh.visible) { it.mesh.rotation.y = spin + it.x; if (G.lod >= 1) it.mesh.position.y = it.y + Math.sin(T * 2 + it.z) * 0.12; }
      bL.visible = bT.visible = hoop.visible = false;
      for (const k in discs) for (const d of discs[k]) d.visible = false;
      if (!cur) { if (w === 'terre' && !otherBusy()) autoStart(); return; }
      const a = cur.a, d = drv(); cur.t += cur.st === 'count' ? 0 : dt;
      let info = '', time = '', bar = 0, target = null, obj = '';
      if (a.world !== w) { fail(a.world === 'ly10' ? 'Tu as quitté LY10.' : 'Tu as quitté Solène.'); return; }
      if (a.pts) {
        if (!d) { fail('Tu as quitté ton véhicule.'); return; }
        if (a.cat === 'air' && cur.st !== 'count' && d.mode !== 'air') { fail('Atterrissage avant l’arrivée.'); return; }
        const pts = a.pts.map(P3);
        if (cur.st === 'count') {
          if (dist(p, pts[0]) > 8) { fail('Faux départ.'); return; }
          cur.cd -= dt; obj = 'Départ dans ' + Math.max(1, Math.ceil(cur.cd)) + '…'; target = pts[0];
          if (cur.cd <= 0) { cur.st = 'go'; banner(tag(a), 'Partez !', true); sfx('ring'); }
        } else {
          const c = pts[cur.i], hit = dist(p, c) < (a.cat === 'air' ? 7 : 7.5) && (a.cat !== 'air' || Math.abs(p.y - c.y) < 7);
          if (hit) { cur.i++; sfx('ui'); if (cur.i >= pts.length) { finish(); return; } }
          const left = a.medals[2] - cur.t; if (left <= 0) { fail('Hors délai : pas de médaille.'); return; }
          const m = cur.t <= a.medals[0] ? 'Or' : cur.t <= a.medals[1] ? 'Argent' : 'Bronze';
          target = pts[cur.i]; obj = (cur.i === pts.length - 1 ? 'Ligne d’arrivée' : 'Point ' + cur.i + ' / ' + (pts.length - 1)) + ' · rythme ' + m;
          time = fmt(left); bar = (cur.i - 1) / (pts.length - 1); info = Math.round(dist(p, target)) + ' m' + (a.cat === 'air' ? ' · alt. ' + Math.round(target.y) + ' m' : '');
          cur.tl = left;
        }
        if (a.cat === 'air' && target) { hoop.visible = true; hoop.position.set(target.x, target.y, target.z); const n = pts[Math.min(pts.length - 1, cur.i + 1)]; hoop.lookAt(n.x === target.x && n.z === target.z ? p.x : n.x, target.y, n.x === target.x && n.z === target.z ? p.z : n.z); hoop.material.opacity = 0.55 + Math.sin(T * 5) * 0.15; }
      } else if (a.cat === 'chasse') {
        if (cur.st === 'goto') {
          target = a.at(); obj = 'Rejoins la zone du contrat'; info = Math.round(dist(p, target)) + ' m';
          if (dist(p, target) < 14) { cur.st = 'kill'; for (const [k, x, z] of a.list()) spawnE(k, x, z); }
        } else {
          if (cur.left <= 0) { finish(); return; }
          target = a.at(); obj = 'Abats les créatures du contrat'; info = 'Restantes : ' + cur.left;
        }
      } else if (a.cat === 'livraison') {
        const s = a.stops[cur.i], tgt = { x: s[0], z: s[1] }, from = cur.i ? { x: a.stops[cur.i - 1][0], z: a.stops[cur.i - 1][1] } : DEPOT, lim = Math.round(dist(from, tgt) / 7 + 18);
        cur.lt = (cur.lt || 0) + dt; const left = lim - cur.lt;
        if (left <= 0) { fail('Trop tard : colis refusé.'); return; }
        if (dist(p, tgt) < 4) { cur.i++; cur.lt = 0; sfx('ui'); if (cur.i >= a.stops.length) { finish(); return; } return; }
        target = tgt; obj = 'Livre le colis ' + (cur.i + 1) + ' / ' + a.stops.length; time = fmt(left); bar = 1 - left / lim; info = Math.round(dist(p, tgt)) + ' m'; cur.tl = left;
      } else if (a.cat === 'taxi') {
        if (!carOk()) { fail('Le client a besoin d’une voiture.'); return; }
        const tgt = cur.st === 'pick' ? { x: a.pick[0], z: a.pick[1] } : { x: a.drop[0], z: a.drop[1] };
        if (cur.st === 'pick') { obj = 'Va chercher le client'; if (dist(p, tgt) < 6 && slow()) { cur.st = 'drop'; cur.lt = 0; sfx('ui'); toast('Le client monte. Fonce !', 3); return; } }
        else {
          const lim = Math.round(Math.hypot(a.drop[0] - a.pick[0], a.drop[1] - a.pick[1]) / 11 + 14); cur.lt += dt; const left = lim - cur.lt;
          if (left <= 0) { fail('Le client est descendu, furieux.'); return; }
          obj = 'Dépose le client'; time = fmt(left); bar = 1 - left / lim; cur.tl = left;
          if (dist(p, tgt) < 6 && slow()) { finish(); return; }
        }
        target = tgt; info = Math.round(dist(p, tgt)) + ' m';
      } else if (a.cat === 'infil') {
        if (d) { fail('Repéré : reste à pied !'); return; }
        const ps = patrols(a, cur.t);
        for (const q of ps) if (dist(P.pos, q) < q.r) { fail('Repéré !'); return; }
        const dl = discs[w]; ps.forEach((q, i) => { if (dl[i]) { dl[i].visible = true; dl[i].position.set(q.x, 0.07, q.z); dl[i].scale.setScalar(q.r); dl[i].material.opacity = 0.42 + Math.sin(T * 6 + i) * 0.1; } });
        const tgt = cur.st === 'in' ? a.t : a.s;
        if (dist(P.pos, tgt) < 2.5) { if (cur.st === 'in') { cur.st = 'out'; sfx('ui'); toast('Dossier récupéré. Ressors par l’entrée.', 3); return; } finish(); return; }
        target = tgt; obj = cur.st === 'in' ? 'Atteins le dossier sans te faire voir' : 'Ressors par l’entrée'; info = Math.round(dist(P.pos, tgt)) + ' m · ' + ps.length + ' rondes';
      }
      cur.target = target;
      if (target) {
        const b = w === 'ly10' ? bL : bT; b.visible = !(a.cat === 'air' && cur.st !== 'count');
        b.position.set(target.x, (target.y || 0) + 20, target.z); b.material.opacity = 0.24 + Math.sin(T * 4) * 0.08;
      }
      $('mis').classList.add('on');
      $('misType').textContent = tag(a) + (cur.rep ? ' · rejouer' : '') + ' · ' + a.rew + ' ₡'; $('misTitle').textContent = a.title;
      $('misObj').textContent = obj; $('misInfo').textContent = info;
      const tm = $('misTime'); tm.textContent = time; tm.classList.toggle('low', !!time && cur.tl < 10);
      $('misBar').style.width = Math.round(Math.min(1, Math.max(0, bar)) * 100) + '%';
    };

    A.marks = function () {
      const out = [], w = world(), p = pos();
      if (cur) { if (cur.target) out.push({ x: cur.target.x, z: cur.target.z, col: '#ffd27a', lbl: '!', edge: true }); return out; }
      if (!otherBusy()) {
        for (const a of ACTS) if (a.world === w && open(a) && !done(a.id) && (a.pts || a.cat === 'infil')) { const s = a.pts ? startOf(a) : a.s; out.push({ x: s.x, z: s.z, col: '#ffd27a', lbl: LBL[a.cat] }); }
        if (w === 'terre') { out.push({ x: DEPOT.x, z: DEPOT.z, col: '#ffd27a', lbl: 'L' }, { x: STAND.x, z: STAND.z, col: '#ffd27a', lbl: 'T' }); }
        if (w === 'ly10' && nextOf('chasse')) { const o = offLy(); out.push({ x: o.x, z: o.z, col: '#ffd27a', lbl: 'C' }); }
      }
      for (const it of ITEMS) if (it.world === w && it.mesh.visible && dist(p, it) < 30) out.push({ x: it.x, z: it.z, col: '#ff7a3c', lbl: '' });
      return out;
    };
    A.busy = () => !!(cur && (cur.a.cat === 'chasse' || cur.a.cat === 'infil'));
    A.gloveText = () => fight() && cur.left > 0 ? 'Contrat · ' + cur.left + ' créature' + (cur.left > 1 ? 's' : '') : '';
    Object.defineProperty(A, 'active', { get: () => cur });
    A.total = () => ACTS.length + ITEMS.length;
    A.doneCount = () => ACTS.filter((a) => done(a.id)).length + got();
    A.restore = () => { for (const it of ITEMS) it.mesh.visible = !done(it.id); };

    /* ---------- Débogage déterministe ---------- */
    A.start = (id) => { const a = byId[id]; if (a && !cur) start(a); return !!cur; };
    A.step = function (sec) {
      let T = performance.now() / 1000;
      for (let t = 0; t < sec; t += 0.05) {
        T += 0.05; A.update(0.05, T);
        if (L.active) F.update(0.05, T, { fire: false, cycle: false, slot: -1, drive: false, blocked: false });
      }
    };
    A.state = () => cur ? { id: cur.a.id, st: cur.st, i: cur.i, t: +cur.t.toFixed(2), left: cur.left } : null;
    LY.activites = A;
    return A;
  };
})();
