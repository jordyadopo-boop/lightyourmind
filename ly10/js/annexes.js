/* LY10 — Missions annexes (étape 2a) : des missions « de pays », indépendantes de l'histoire principale.
   Chaque ville et un village sur trois de chaque pays d'Ylmara a un donneur qui propose une mission réelle
   (livraison, enquête, sauvetage, transport, ravitaillement, veille), générée de façon déterministe à partir de la graine du pays.
   Elles ne touchent jamais à la chaîne principale (missions.js) : leur progression vit dans mis.flags.annexes.
   Textes FR + EN (langue lue dans ly10.lang). Noms de lieux et de personnages inventés. */
(function () {
  'use strict';
  const LY = window.LY;

  const GIVERS = ['Aïcha Dorlen', 'Matéo Brask', 'Noura Veltin', 'Isidor Maley', 'Yanis Ordo', 'Lérys Tamm', 'Ilda Corvane', 'Tobiah Rensk', 'Mahaut Sevrin', 'Otto Lanzel',
    'Sayda Prel', 'Ewen Marak', 'Zélie Dornac', 'Basile Orlin', 'Kenza Moray', 'Anselme Vitrac', 'Rahel Doune', 'Corto Belmar', 'Lioba Senn', 'Idris Calvane',
    'Maëlys Trudo', 'Gaspar Olen', 'Thaïs Verrou', 'Hugo Pelan'];
  const LOOKS = [
    { top: 0xe8a25a, pants: 0x3a2a24, hair: 0x120a06, skin: 0xc48a5a }, { top: 0x7a2a4a, pants: 0x2a1e18, hair: 0x3a1a10, skin: 0x8a5a3a, female: true },
    { top: 0xc8782a, pants: 0x2a1e18, hair: 0x7a7a6a, skin: 0xa8704a }, { top: 0xf4e2c8, pants: 0x4a3a2a, hair: 0x5a2a14, skin: 0xd9a07a, female: true },
    { top: 0x9a3a1a, pants: 0x3a2a24, hair: 0x1a0e08, skin: 0x6a4228 }, { top: 0xd9a24a, pants: 0x4a2a1a, hair: 0x2a1a10, skin: 0xe0b08a, female: true }
  ];

  // archétypes : titre, introduction, texte d'objectif de chaque étape, conclusion (a = village du donneur, b / c = lieux voisins)
  const ARCH = [
    { id: 'livraison', fr: 'Livraison', en: 'Delivery',
      title: { fr: 'Sérum pour {b}', en: 'Serum for {b}' },
      intro: { fr: 'La clinique de {b} n’a plus de sérum et la glacière ne tient que {t} minutes. Porte-lui cette caisse, vite.', en: 'The clinic in {b} is out of serum and this cooler only holds for {t} minutes. Get it there, fast.' },
      go: { fr: 'Livre la glacière à {b}', en: 'Deliver the cooler to {b}' }, out: { fr: 'Le sérum est arrivé à temps. Des vies sauvées à {b}.', en: 'The serum arrived in time. Lives saved in {b}.' } },
    { id: 'enquete', fr: 'Enquête', en: 'Inquiry',
      title: { fr: 'Les nuits de {a}', en: 'The nights of {a}' },
      intro: { fr: 'Chaque nuit, des récoltes disparaissent à {a}. Examine le hangar de {b}, puis le pont de {c}, et reviens me dire ce que tu as vu.', en: 'Every night, harvests vanish in {a}. Check the barn in {b}, then the bridge at {c}, and report back.' },
      s1: { fr: 'Examine le hangar de {b}', en: 'Check the barn in {b}' }, s2: { fr: 'Examine le pont de {c}', en: 'Check the bridge at {c}' },
      back: { fr: 'Rapporte ce que tu as vu à {a}', en: 'Report what you saw in {a}' }, out: { fr: 'Des traces de chariots… Merci, on tiendra une veille. La prime est pour toi.', en: 'Cart tracks… Thanks, we’ll set a watch. The bounty is yours.' } },
    { id: 'sauvetage', fr: 'Sauvetage', en: 'Rescue',
      title: { fr: 'Blessé près de {b}', en: 'Injured near {b}' },
      intro: { fr: 'Un randonneur est coincé près de {b}, la jambe prise. Soigne-le sur place puis ramène-le à notre infirmerie avant {t} minutes.', en: 'A hiker is stuck near {b} with a trapped leg. Treat them on the spot, then bring them to our infirmary within {t} minutes.' },
      s1: { fr: 'Rejoins le blessé près de {b}', en: 'Reach the injured hiker near {b}' }, tend: { fr: 'Soigne le blessé (reste près de lui)', en: 'Treat the hiker (stay close)' },
      back: { fr: 'Ramène-le à l’infirmerie de {a}', en: 'Bring them to the infirmary in {a}' }, out: { fr: 'Il respire, il est sauvé. Tu as été rapide.', en: 'They’re breathing — saved. You were quick.' } },
    { id: 'transport', fr: 'Transport', en: 'Haulage',
      title: { fr: 'Camion pour {b}', en: 'Truck for {b}' },
      intro: { fr: 'Les silos de {b} sont vides avant l’hiver. Il faut un véhicule pour y conduire le grain : prends-en un (voiture, camion, moto) et file là-bas.', en: 'The silos in {b} are empty before winter. Someone must drive the grain over: take a vehicle (car, truck, bike) and head there.' },
      go: { fr: 'Conduis le grain jusqu’à {b} (en véhicule)', en: 'Drive the grain to {b} (in a vehicle)' }, out: { fr: 'Les silos de {b} sont pleins. L’hiver sera moins dur.', en: 'The silos in {b} are full. Winter will be easier.' } },
    { id: 'ravitaillement', fr: 'Ravitaillement', en: 'Supplies',
      title: { fr: 'Vivres pour {b} et {c}', en: 'Supplies for {b} and {c}' },
      intro: { fr: 'La route est coupée depuis la crue. {b} puis {c} attendent des vivres : décharge-les sur place, tu as {t} minutes.', en: 'The road has been cut since the flood. {b} then {c} are waiting for supplies: unload them there, you have {t} minutes.' },
      s1: { fr: 'Décharge les vivres à {b}', en: 'Unload supplies at {b}' }, s2: { fr: 'Décharge les vivres à {c}', en: 'Unload supplies at {c}' },
      out: { fr: 'Deux villages nourris. La rumeur de ton passage va courir.', en: 'Two villages fed. Word of your visit will spread.' } },
    { id: 'veille', fr: 'Veille', en: 'Watch',
      title: { fr: 'Veille à {b}', en: 'Watch at {b}' },
      intro: { fr: 'La digue de {b} fuit et personne ne veut y passer la nuit. Reste près de la brèche, signale chaque fuite, puis reviens me voir.', en: 'The dyke at {b} leaks and nobody wants to spend the night there. Stay near the breach, flag each leak, then come back to me.' },
      s1: { fr: 'Rejoins la digue de {b}', en: 'Reach the dyke at {b}' }, hold: { fr: 'Surveille la brèche (reste dans le cercle)', en: 'Watch the breach (stay in the circle)' },
      back: { fr: 'Reviens à {a} faire ton rapport', en: 'Return to {a} and report' }, out: { fr: 'On a pu réparer à temps. Merci pour ta veille.', en: 'We fixed it in time. Thanks for your watch.' } }
  ];

  LY.makeAnnexes = function (ctx) {
    const { scene, W, P, getMis, getDrive } = ctx;
    const $ = (id) => document.getElementById(id);
    const A = {};
    const lang = () => { try { return localStorage.getItem('ly10.lang') === 'en' ? 'en' : 'fr'; } catch (e) { return 'fr'; } };
    const fill = (o, v) => { let s = typeof o === 'string' ? o : (o[lang()] || o.fr); for (const k in v) s = s.split('{' + k + '}').join(v[k]); return s; };
    const mis = () => getMis();
    const pos = () => { const d = getDrive && getDrive(); return d && d.pos ? d.pos : P.pos; };
    const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const say = (w, l) => LY.game && LY.game.say && LY.game.say(w, l);
    const toast = (t, s) => LY.game && LY.game.toast && LY.game.toast(t, s || 4);
    const sfx = (n) => LY.sfx && LY.sfx(n);
    const hash = (a, b, c) => { let h = (Math.imul(a + 1, 73856093) ^ Math.imul(b + 1, 19349663) ^ Math.imul((c || 0) + 1, 83492791)) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15; return h >>> 0; };
    const planet = () => LY.planet;
    const curId = () => { const c = planet() && planet().current && planet().current(); return c ? c.id : 0; };
    const curR = () => (planet() && planet().region ? planet().region() : LY.region);
    const TCH = () => document.body.classList.contains('touch');

    /* ---------- génération déterministe des offres d'un pays ---------- */
    const cache = {};
    function offersOf(id) {
      if (cache[id]) return cache[id];
      const R = planet().getR(id), all = [];
      for (const c of R.cities) if (!c.cap) all.push({ k: 'c' + c.id, n: c.id, x: c.x, z: c.z, name: c.name, city: true });
      for (const v of R.villages) all.push({ k: 'v' + v.id, n: v.id, x: v.x, z: v.z, name: v.name, city: false });
      for (const s of all) { const q = R.snap(s.x, s.z); if (q) { s.x = q.x; s.z = q.z; } }
      const out = [];
      for (const s of all) {
        const h = hash(id, s.n, 7);
        if (!s.city && h % 3 !== 0) continue;
        const near = all.filter((o) => o !== s).sort((p, q) => dist(p, s) - dist(q, s)).slice(0, 4);
        if (near.length < 2) continue;
        const b = near[(h >>> 3) % Math.min(3, near.length)], c = near.find((o) => o !== b) || near[0];
        const kind = ARCH[(h >>> 5) % ARCH.length], key = id + '.' + s.k;
        const dAB = dist(s, b), dBC = dist(b, c), dCA = dist(c, s);
        const mins = (sec) => Math.max(2, Math.round(sec / 60));
        let steps = [], time = 0, len = dAB;
        const at = (o) => ({ x: o.x, z: o.z }), v = { a: s.name, b: b.name, c: c.name };
        const tAB = Math.min(1800, 150 + dAB / 14);
        if (kind.id === 'livraison') { steps = [{ k: 'goto', at: at(b), r: 14, time: tAB, text: fill(kind.go, v), place: b.name }]; time = tAB; }
        else if (kind.id === 'transport') { steps = [{ k: 'goto', at: at(b), r: 16, veh: true, text: fill(kind.go, v), place: b.name }]; len = dAB * 1.2; }
        else if (kind.id === 'enquete') { steps = [{ k: 'hold', at: at(b), r: 22, sec: 6, text: fill(kind.s1, v), place: b.name }, { k: 'hold', at: at(c), r: 22, sec: 6, text: fill(kind.s2, v), place: c.name }, { k: 'goto', at: at(s), r: 14, text: fill(kind.back, v), place: s.name }]; len = dAB + dBC + dCA; }
        else if (kind.id === 'sauvetage') { time = Math.min(2400, 200 + (dAB * 2) / 14); steps = [{ k: 'goto', at: at(b), r: 14, text: fill(kind.s1, v), place: b.name }, { k: 'hold', at: at(b), r: 10, sec: 8, text: fill(kind.tend, v), place: b.name, victim: true }, { k: 'goto', at: at(s), r: 14, time, text: fill(kind.back, v), place: s.name, clock: true }]; len = dAB * 2; }
        else if (kind.id === 'ravitaillement') { time = Math.min(2400, 200 + (dAB + dBC) / 12); steps = [{ k: 'hold', at: at(b), r: 18, sec: 4, text: fill(kind.s1, v), place: b.name, time, clock: true }, { k: 'hold', at: at(c), r: 18, sec: 4, text: fill(kind.s2, v), place: c.name }]; len = dAB + dBC; }
        else { steps = [{ k: 'goto', at: at(b), r: 14, text: fill(kind.s1, v), place: b.name }, { k: 'hold', at: at(b), r: 28, sec: 20, text: fill(kind.hold, v), place: b.name }, { k: 'goto', at: at(s), r: 14, text: fill(kind.back, v), place: s.name }]; len = dAB * 2; }
        v.t = mins(time || tAB);
        out.push({
          key, country: id, from: s, kind: kind.id, ka: kind, v, steps, time, giver: GIVERS[(h >>> 7) % GIVERS.length], look: LOOKS[(h >>> 11) % LOOKS.length],
          reward: Math.min(900, Math.max(120, Math.round((100 + len / 40 + (kind.id === 'transport' ? 80 : 0)) / 10) * 10)),
          title: () => fill(kind.title, v), intro: () => fill(kind.intro, v), outro: () => fill(kind.out, v), type: () => fill({ fr: kind.fr, en: kind.en }, v)
        });
      }
      return (cache[id] = out);
    }
    const findOffer = (key) => { const id = parseInt(key, 10); return offersOf(id).find((m) => m.key === key); };

    /* ---------- progression (sauvegardée dans mis.flags.annexes) ---------- */
    const store = () => { const g = mis(); if (!g) return { done: {} }; if (!g.flags.annexes) g.flags.annexes = { done: {} }; if (!g.flags.annexes.done) g.flags.annexes.done = {}; return g.flags.annexes; };
    const isDone = (key) => !!store().done[key];
    A.isDone = isDone;
    A.doneCount = () => Object.keys(store().done).length;
    A.offers = (id) => offersOf(id == null ? curId() : id);
    A.total = () => (planet().countries || []).length;

    /* ---------- donneur (un seul personnage, déplacé près de la bonne ville) ---------- */
    let giverC = null, giverAt = null, giverOffer = null, victim = null, refreshT = 0;
    function makeChar(look) { try { return LY.makeCharacter(look); } catch (e) { return null; } }
    function placeNpc(c, x, z, yaw) {
      const R = curR(), y = R && R.h ? R.h(x, z) : 0;
      c.root.position.set(x, y + 0.16, z); c.root.rotation.y = yaw; c.root.visible = true; if (!c.root.parent) scene.add(c.root);
      return y;
    }
    function hideNpc(c) { if (c && c.root) c.root.visible = false; }
    let giverLook = null;
    function showGiver(o) {
      if (!giverC || giverLook !== o.look) { if (giverC) scene.remove(giverC.root); giverC = makeChar(o.look); giverLook = o.look; if (giverC) { const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xffb347 })); gem.position.y = 2.35; giverC.root.add(gem); } }
      if (!giverC) return;
      giverAt = { x: o.from.x + 2.4, z: o.from.z + 1.2 }; giverOffer = o; placeNpc(giverC, giverAt.x, giverAt.z, Math.PI * 0.8);
    }
    function dropGiver() { giverOffer = null; giverAt = null; hideNpc(giverC); }

    /* ---------- état de la mission en cours ---------- */
    let cur = null, bannerT = 0;
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    beacon.visible = false; scene.add(beacon);
    function banner(k, t, win) {
      const b = $('misBanner'); if (!b) return; b.querySelector('i').textContent = k; b.querySelector('b').textContent = t;
      b.classList.toggle('fail', !win); b.classList.add('on'); bannerT = 3.4;
    }
    const busy = () => { const m = mis(); return !!((m && m.active) || (LY.secondaires && LY.secondaires.active) || (LY.actes && LY.actes.active) || (LY.activites && LY.activites.active)); };
    function start(o) {
      if (cur || busy()) { if (!cur) say(o.giver, fill({ fr: 'Termine d’abord ta mission en cours.', en: 'Finish your current mission first.' }, {})); return false; }
      cur = { o, i: -1, t: 0, s: null, country: curId() };
      say(o.giver, o.intro()); sfx('ui');
      banner(fill({ fr: 'Annexe', en: 'Side job' }, {}) + ' · ' + o.type(), o.title(), true); next(); return true;
    }
    function next() {
      cur.i++; const s = cur.o.steps[cur.i]; cur.s = { t: 0, prog: 0 };
      if (!s) { finish(); return; }
      if (s.k === 'hold' && s.victim) showVictim(s.at); else if (cur.o.kind === 'sauvetage' && cur.i > 1) hideNpc(victim);
    }
    function showVictim(a) {
      if (!victim) { victim = makeChar({ top: 0x6a8a3a, pants: 0x3a2a24, hair: 0x2a1a10, skin: 0xc48a5a }); }
      if (victim) placeNpc(victim, a.x + 1.2, a.z + 0.6, 0.6);
    }
    function finish() {
      const o = cur.o, g = mis(); store().done[o.key] = 1;
      if (g) { g.pay(o.reward); g.save(); } if (LY.prog && LY.prog.gain) LY.prog.gain(o.reward, 'terre');
      banner(fill({ fr: 'Mission accomplie', en: 'Mission complete' }, {}), o.title() + ' · +' + o.reward + ' ₡', true); sfx('win');
      say(o.giver, o.outro()); hideNpc(victim); cur = null; dropGiver();
    }
    function fail(why) {
      if (!cur) return; hideNpc(victim);
      banner(fill({ fr: 'Mission échouée', en: 'Mission failed' }, {}), why, false); sfx('fail'); cur = null;
      toast(fill({ fr: 'Retourne voir le donneur pour réessayer.', en: 'Go back to the contact to try again.' }, {}), 4);
    }
    A.abort = () => { if (cur) { hideNpc(victim); cur = null; const m = $('mis'); if (m) m.classList.remove('on'); } };
    const fmtT = (s) => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.max(0, Math.floor(s % 60))).padStart(2, '0');

    /* ---------- donneur : parler ---------- */
    function talk() {
      const o = giverOffer; if (!o) return;
      if (cur) { const s = cur.o.steps[cur.i]; say(o.giver, cur.o.key === o.key ? (s ? s.text + '.' : '…') : fill({ fr: 'Tu as déjà fort à faire.', en: 'You have your hands full.' }, {})); return; }
      if (isDone(o.key)) { say(o.giver, fill({ fr: 'Merci encore, vraiment.', en: 'Thanks again, truly.' }, {})); return; }
      start(o);
    }
    W.interactions.push({
      get x() { return giverOffer && !cur ? giverAt.x : (giverOffer && cur && cur.o.key === giverOffer.key ? giverAt.x : 1e6); },
      get z() { return giverAt ? giverAt.z : 0; }, get y() { return P.pos.y; }, r: 2.6,
      get label() { return giverOffer ? (cur ? giverOffer.giver + ' — ' + giverOffer.title() : fill({ fr: 'Parler à ', en: 'Talk to ' }, {}) + giverOffer.giver + ' — « ' + giverOffer.title() + ' »') : ''; },
      act: talk
    });

    /* ---------- mise à jour ---------- */
    A.update = function (dt, T) {
      if (bannerT > 0 && (bannerT -= dt) <= 0) { const b = $('misBanner'); if (b && !(mis() && mis().active) && !(LY.actes && LY.actes.active)) b.classList.remove('on'); }
      beacon.visible = false;
      const p = pos();
      if (!cur) { // quel donneur est à portée ?
        refreshT -= dt; if (refreshT > 0) return; refreshT = 0.4;
        const R = curR(); if (!R || !planet()) return;
        const id = curId(); let best = null, bd = 220;
        for (const o of offersOf(id)) { if (isDone(o.key)) continue; const d = dist(p, o.from); if (d < bd) { bd = d; best = o; } }
        if (best) { if (!giverOffer || giverOffer.key !== best.key) showGiver(best); } else dropGiver();
        return;
      }
      if (curId() !== cur.country) { fail(fill({ fr: 'Tu as quitté le pays.', en: 'You left the country.' }, {})); return; }
      if (mis() && mis().active) { A.abort(); toast(fill({ fr: 'Mission annexe suspendue.', en: 'Side job set aside.' }, {}), 3); return; }
      const s = cur.o.steps[cur.i]; if (!s) return;
      const c = cur.s; c.t += dt; const d = dist(p, s.at); let info = '', time = '', bar = 0;
      if (s.time) { // chrono : il court dès le début de l'étape qui le porte
        const left = s.time - c.t; time = fmtT(left); bar = 1 - left / s.time;
        if (left <= 0) { fail(fill({ fr: 'Trop tard !', en: 'Too late!' }, {})); return; }
      }
      if (s.k === 'goto') {
        info = Math.round(d) + ' m';
        if (s.veh && !(getDrive && getDrive())) info = fill({ fr: 'Il te faut un véhicule · ', en: 'You need a vehicle · ' }, {}) + info;
        else if (d < s.r) { next(); return; }
      } else {
        const inside = d < s.r; c.prog = inside ? c.prog + dt : Math.max(0, c.prog - dt * 0.5);
        if (c.prog >= s.sec) { next(); return; }
        info = inside ? Math.floor(c.prog / s.sec * 100) + ' %' : fill({ fr: 'Reviens dans le cercle · ', en: 'Get back in the circle · ' }, {}) + Math.round(d) + ' m';
        if (!s.time) bar = c.prog / s.sec;
      }
      cur.target = s.at;
      beacon.visible = true; beacon.position.set(s.at.x, (curR().h ? curR().h(s.at.x, s.at.z) : 0) + 20, s.at.z); beacon.material.opacity = 0.22 + Math.sin(T * 4) * 0.08;
      const m = $('mis'); if (!m) return; m.classList.add('on');
      $('misType').textContent = fill({ fr: 'Annexe', en: 'Side job' }, {}) + ' · ' + cur.o.type() + ' · ' + cur.o.reward + ' ₡'; $('misTitle').textContent = cur.o.title();
      $('misObj').textContent = s.text; $('misInfo').textContent = info;
      const tm = $('misTime'); tm.textContent = time; tm.classList.toggle('low', !!time && s.time - c.t < 10);
      $('misBar').style.width = Math.round(Math.min(1, bar) * 100) + '%';
    };
    A.marks = function () {
      const out = []; if (!planet() || !curR()) return out;
      if (cur) { if (cur.target) out.push({ x: cur.target.x, z: cur.target.z, col: '#ffb347', lbl: '!', edge: true, far: true }); return out; }
      if (busy()) return out;
      for (const o of offersOf(curId())) if (!isDone(o.key)) out.push({ x: o.from.x, z: o.from.z, col: '#ffb347', lbl: '◇', far: true });
      return out;
    };
    Object.defineProperty(A, 'active', { get: () => cur });

    /* ---------- journal par pays ---------- */
    let jv = null, jc = 0;
    const CSS = '#annexJ{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(10,6,4,.78);pointer-events:auto}#annexJ.on{display:flex}' +
      '#annexJ .jc{width:min(560px,94vw);max-height:92vh;display:flex;flex-direction:column;background:rgba(26,12,5,.96);border:1px solid var(--line);border-radius:18px;padding:12px 14px;color:var(--paper);font:500 14px Jost,sans-serif}' +
      '#annexJ h3{font:700 17px Jost,sans-serif;color:var(--gold);margin:0}#annexJ .jh{display:flex;gap:8px;align-items:center;margin-bottom:8px}#annexJ .jh h3{flex:1;text-align:center}' +
      '#annexJ button{min-height:44px;min-width:44px;padding:6px 14px;border-radius:22px;background:rgba(16,9,5,.7);border:1px solid var(--line);color:var(--gold);font:700 16px Jost,sans-serif}' +
      '#annexJ .jl{overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;display:flex;flex-direction:column;gap:6px}' +
      '#annexJ .jr{padding:8px 10px;border-radius:12px;background:rgba(255,200,107,.07);border:1px solid rgba(255,200,107,.18)}#annexJ .jr.ok{opacity:.65}' +
      '#annexJ .jr b{color:var(--gold)}#annexJ .jr i{font-style:normal;color:#e8a25a;font-size:12px;display:block}#annexJ .js{font-size:12px;color:#d9c3a0;margin-bottom:6px}';
    function buildJ() {
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      jv = document.createElement('div'); jv.id = 'annexJ'; jv.innerHTML = '<div class="jc"><div class="jh"><button id="jPrev" aria-label="‹">‹</button><h3 id="jTitle"></h3><button id="jNext" aria-label="›">›</button><button id="jX" aria-label="✕">✕</button></div><div class="js" id="jSum"></div><div class="jl" id="jList"></div></div>';
      document.body.appendChild(jv);
      const stop = (e) => e.stopPropagation();
      for (const ev of ['pointerdown', 'touchstart', 'click']) jv.addEventListener(ev, stop);
      $('jX').onclick = closeJ; jv.addEventListener('click', (e) => { if (e.target === jv) closeJ(); });
      $('jPrev').onclick = () => { jc = (jc + A.total() - 1) % A.total(); renderJ(); sfx('ui'); };
      $('jNext').onclick = () => { jc = (jc + 1) % A.total(); renderJ(); sfx('ui'); };
    }
    function renderJ() {
      const cs = planet().countries, c = cs[jc], list = offersOf(jc), nd = list.filter((o) => isDone(o.key)).length;
      $('jTitle').textContent = c.name; $('jSum').textContent = fill({ fr: 'Journal des missions annexes · {n}/{m} terminées ici · {t} au total', en: 'Side-job log · {n}/{m} done here · {t} overall' }, { n: nd, m: list.length, t: A.doneCount() });
      $('jList').innerHTML = list.map((o) => '<div class="jr' + (isDone(o.key) ? ' ok' : '') + '"><b>' + (isDone(o.key) ? '✓ ' : '◇ ') + o.title() + '</b> · ' + o.reward + ' ₡<i>' + o.type() + ' — ' + o.from.name + ' · ' + o.giver + '</i></div>').join('');
    }
    function openJ() { if (!jv) buildJ(); jc = curId(); renderJ(); jv.classList.add('on'); sfx('ui'); }
    function closeJ() { if (jv) jv.classList.remove('on'); }
    A.openJournal = openJ; A.closeJournal = closeJ; A.journalOpen = () => !!(jv && jv.classList.contains('on'));
    addEventListener('keydown', (e) => { if (e.code === 'KeyJ' && !e.repeat && LY.debug && LY.debug.playing) { A.journalOpen() ? closeJ() : openJ(); e.stopPropagation(); } else if (e.code === 'Escape' && A.journalOpen()) { closeJ(); e.stopPropagation(); } }, true);

    /* ---------- débogage déterministe ---------- */
    A.talk = talk; A.start = (key) => { const o = findOffer(key); return o ? start(o) : false; };
    A.step = function (sec) { let T = performance.now() / 1000; for (let t = 0; t < sec; t += 0.05) { T += 0.05; refreshT = 0; A.update(0.05, T); } };
    A.state = () => cur ? { key: cur.o.key, i: cur.i, k: cur.o.steps[cur.i] && cur.o.steps[cur.i].k, at: cur.o.steps[cur.i] && cur.o.steps[cur.i].at, n: cur.o.steps.length } : null;
    A.giver = () => giverOffer && { key: giverOffer.key, x: giverAt.x, z: giverAt.z, name: giverOffer.giver };
    A.offersOf = offersOf;
    LY.annexes = A;
    return A;
  };
})();
