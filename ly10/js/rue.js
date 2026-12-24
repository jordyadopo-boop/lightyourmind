/* LY10 — interaction de rue (étape 18, bloc A) : portes « Entrer » partout (intérieurs de poche cohérents,
   portes verrouillées hors horaires), « Monter » dans la circulation (conducteur éjecté), passants (discuter,
   coup de poing, esquive), témoins (fuite, cris, appel police), conversations entre PNJ, deals et livraisons. */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  const TYPES = {
    boutique: { name: 'Boutique', wall: 0xf0d9bc, floor: 0x9a6a46, shop: true, open: [8, 21] },
    bureau: { name: 'Bureau', wall: 0xe4d2b8, floor: 0x6a4a36, open: [8, 19] },
    logement: { name: 'Logement', wall: 0xefd5b0, floor: 0x8a5a3a, open: [0, 24] },
    cafe: { name: 'Café', wall: 0xe0b890, floor: 0x7a4a2a, shop: true, open: [7, 23] }
  };
  const TALK = ['Belle soirée, non ? Solène ne dort jamais.', 'Tu as vu les taxis volants du port ? Ça fait un boucan…', 'On dit qu’Exode recrute des pilotes.', 'Attention aux flaques, elles reflètent tout.', 'Le café du coin est excellent, tu devrais essayer.', 'Je cherche mon chemin vers les quais, tu sais où c’est ?', 'Le Lumen est plein ce soir, paraît-il.'];
  const CHAT = ['Tu as entendu la rumeur ?', 'Ah oui, incroyable…', 'On se retrouve au bar ?', 'Pourquoi pas, vers 21 h.', 'Il fait doux ce soir.', 'Très doux, oui.'];

  LY.makeRue = function (ctx) {
    const { scene, W, P, life, hero, camera } = ctx, G = () => LY.game, mis = () => ctx.getMis();
    const sfx = (n) => LY.sfx && LY.sfx(n);
    const state = { goods: 0, deal: null, chat: [], pockets: {}, inside: null, doors: [], menu: null, counter: 0, flee: [] };

    /* ---------- intérieurs de poche (un par type, loin de la ville, partagés) ---------- */
    const wallMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 0, specular: 0 });
    let slot = 0;
    function pocket(kind) {
      if (state.pockets[kind]) return state.pockets[kind];
      const T = TYPES[kind], x0 = 520 + slot++ * 40, z0 = -700, w = 16, d = 12, h = 3.4, t = 0.3, y0 = 0.16;
      const B = new LY.Builder(), wc = new THREE.Color(T.wall);
      const solid = (a, b, c, e, f, g, col) => { B.box(a, b, c, e, f, g, col, {}); W.addCollider({ x0: a, y0: b, z0: c, x1: e, y1: f, z1: g, on: true, tag: 'room' }); };
      const x1 = x0 + w, z1 = z0 + d;
      solid(x0, y0, z0, x1, y0 + h, z0 + t, wc); solid(x0, y0, z0, x0 + t, y0 + h, z1, wc); solid(x1 - t, y0, z0, x1, y0 + h, z1, wc);
      const dx = x0 + w / 2;
      solid(x0, y0, z1 - t, dx - 0.8, y0 + h, z1, wc); solid(dx + 0.8, y0, z1 - t, x1, y0 + h, z1, wc); solid(dx - 0.8, y0 + 2.6, z1 - t, dx + 0.8, y0 + h, z1, wc);
      solid(x0, y0 + h, z0, x1, y0 + h + 0.3, z1, wc.clone().multiplyScalar(0.9));
      solid(x0 + t, y0 - 0.2, z0 + t, x1 - t, y0 + 0.03, z1 - t, new THREE.Color(T.floor));
      const R = { pocket: { x0: x0 - 0.5, x1: x1 + 0.5, z0: z0 - 0.5, z1: z1 + 3 }, id: 'poche_' + kind, x0: x0 + t, z0: z0 + t, x1: x1 - t, z1: z1 - t, h, y0, doorX: dx, name: T.name };
      const fur = (a, b, c, e, f, g, col) => solid(x0 + a, y0 + 0.03 + b, z0 + c, x0 + e, y0 + 0.03 + f, z0 + g, new THREE.Color(col));
      if (kind === 'boutique' || kind === 'cafe') {
        fur(2, 0, 2.2, 14, 1.0, 3.2, 0x6a3a22); // comptoir
        for (const sx of [2, 8, 12]) fur(sx, 0, 8.2, sx + 1.4, 1.8, 9.4, 0x8a5a3a); // étagères
        for (const sx of [2, 8, 12]) B.box(x0 + sx + 0.1, y0 + 1.3, z0 + 8.3, x0 + sx + 1.3, y0 + 1.6, z0 + 9.3, new THREE.Color(0xc8703a), {});
        if (kind === 'cafe') for (const sx of [5, 9]) { fur(sx, 0.7, 5.5, sx + 1.2, 0.8, 6.7, 0x4a2a18); fur(sx + 0.55, 0, 6.0, sx + 0.65, 0.7, 6.1, 0x2a1a12); }
      } else if (kind === 'bureau') {
        for (const sx of [2.5, 8]) { fur(sx, 0.7, 3, sx + 3.2, 0.8, 4.4, 0x5a3a28); fur(sx + 1, 0, 4.4, sx + 2, 0.5, 5.2, 0x3a2a24); }
        fur(1.5, 0, 9, 14.5, 1.9, 9.8, 0x7a5a42);
      } else {
        fur(2, 0, 2, 5.2, 0.55, 4.4, 0xb8473a); fur(8, 0, 2, 12, 0.6, 3.2, 0x7a5a42); fur(2, 0, 8, 6, 0.8, 9.6, 0x6a4a36);
      }
      // plafonnier lumineux
      B.box(dx - 1.6, y0 + h - 0.08, z0 + d / 2 - 1.2, dx + 1.6, y0 + h, z0 + d / 2 + 1.2, new THREE.Color(0xffe2b0), {});
      const mesh = B.mesh(wallMat); mesh.castShadow = false; mesh.receiveShadow = true; scene.add(mesh);
      const light = new THREE.PointLight(0xffd9a0, 0, 22, 1.6); light.position.set(dx, y0 + h - 0.6, z0 + d / 2); scene.add(light);
      // porte de sortie
      W.interactions.push({ x: dx, z: z1 - 1.0, r: 1.6, y: y0, inside: true, get label() { return 'Sortir'; }, when: () => state.inside && state.inside.R === R, act: () => leave() });
      const o = { R, light, kind, door: { x: dx, z: z1 - 1.3 }, shopkeeper: null };
      if (T.shop) {
        const c = LY.makeCharacter({ ped: true, top: kind === 'cafe' ? 0xe8d8c0 : 0x8a3a1a, pants: 0x2a201a, hair: 0x2a1a12, skin: kind === 'cafe' ? 0xd9a07a : 0x8a5a3a, shadow: false });
        c.root.position.set(x0 + 8, y0 + 0.03, z0 + 1.3); c.root.rotation.y = 0; scene.add(c.root); o.shopkeeper = c;
        W.interactions.push({ x: x0 + 8, z: z0 + 3.9, r: 2.4, y: y0, inside: true, when: () => state.inside && state.inside.R === R, get label() { return kind === 'cafe' ? 'Parler au serveur · commander' : 'Parler au vendeur · négocier'; }, act: () => openMenu({ kind: 'shop', shop: kind }) });
      }
      W.rooms.push(R);
      return (state.pockets[kind] = o);
    }

    /* ---------- portes de bâtiments ---------- */
    const dB = new LY.Builder();
    const hashN = (a, b) => { let h = (Math.imul(Math.round(a * 7), 73856093) ^ Math.imul(Math.round(b * 7), 19349663)) >>> 0; return (h % 1000) / 1000; };
    function buildDoors() {
      const list = (LY.Bat && LY.Bat.list) || [], av = (LY.Bat && LY.Bat.avoid) || [], XS = W.XS, ZS = W.ZS, RW = W.RW;
      for (const b of list) {
        if (b.kind === 'room' || b.H < 4 || b.x1 - b.x0 < 5 || b.z1 - b.z0 < 5) continue;
        // face tournée vers la rue la plus proche
        const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
        const sides = [['n', cx, b.z0, cz - b.z0 + 0], ['s', cx, b.z1, 0], ['w', b.x0, cz, 0], ['e', b.x1, cz, 0]];
        let best = null, bd = 1e9;
        for (const [k, x, z] of sides) {
          const d = k === 'n' || k === 's' ? Math.min(...ZS.map((zz) => Math.abs(zz - z))) : Math.min(...XS.map((xx) => Math.abs(xx - x)));
          if (d < bd) { bd = d; best = { k, x, z }; }
        }
        if (!best || bd > RW + 6) continue;
        if (av.some((a) => Math.hypot(a.x - best.x, a.z - best.z) < 3.2)) continue;
        const r = hashN(b.x0, b.z0), kind = r < 0.3 ? 'boutique' : r < 0.5 ? 'cafe' : r < 0.75 ? 'bureau' : 'logement';
        const ax = best.k === 'n' || best.k === 's' ? 'z' : 'x', sg = best.k === 's' || best.k === 'e' ? 1 : -1, o = 0.06 * sg;
        const col = new THREE.Color([0x7a3a22, 0x5a3a26, 0x6a2a3a, 0x3a2a22][Math.floor(hashN(b.z0, b.x0) * 4)]);
        const frame = new THREE.Color(0x3a2a22), y = 0.16;
        if (ax === 'z') {
          const z = best.z + o, zs = best.z + sg * 0.09;
          dB.box(best.x - 0.8, y, Math.min(z, best.z), best.x + 0.8, y + 2.5, Math.max(z, best.z) + (sg > 0 ? 0.0 : 0), col, {});
          dB.box(best.x - 0.95, y, Math.min(zs, best.z), best.x - 0.8, y + 2.65, Math.max(zs, best.z), frame, {}); dB.box(best.x + 0.8, y, Math.min(zs, best.z), best.x + 0.95, y + 2.65, Math.max(zs, best.z), frame, {});
          dB.box(best.x - 0.95, y + 2.5, Math.min(zs, best.z), best.x + 0.95, y + 2.65, Math.max(zs, best.z), frame, {});
        } else {
          const x = best.x + o, xs = best.x + sg * 0.09;
          dB.box(Math.min(x, best.x), y, best.z - 0.8, Math.max(x, best.x), y + 2.5, best.z + 0.8, col, {});
          dB.box(Math.min(xs, best.x), y, best.z - 0.95, Math.max(xs, best.x), y + 2.65, best.z - 0.8, frame, {}); dB.box(Math.min(xs, best.x), y, best.z + 0.8, Math.max(xs, best.x), y + 2.65, best.z + 0.95, frame, {});
          dB.box(Math.min(xs, best.x), y + 2.5, best.z - 0.95, Math.max(xs, best.x), y + 2.65, best.z + 0.95, frame, {});
        }
        const nx = ax === 'x' ? sg : 0, nz = ax === 'z' ? sg : 0;
        state.doors.push({ x: best.x + nx * 1.1, z: best.z + nz * 1.1, nx, nz, kind, b, id: state.doors.length });
      }
      const mesh = dB.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 0, specular: 0 })); scene.add(mesh);
    }
    let doorsBuilt = false;
    const openNow = (d) => { const hr = ctx.getHour(), o = TYPES[d.kind].open; return hr >= o[0] && hr < o[1]; };
    // interaction unique dynamique : porte la plus proche
    let nearDoor = null;
    function findDoor() {
      nearDoor = null; if (P.room || P.ship || P.ly10 || ctx.getDrive()) return;
      let bd = 2.3;
      for (const L of [state.doors, LY.osmDoors || []]) for (const d of L) { const dd = Math.hypot(P.pos.x - d.x, P.pos.z - d.z); if (dd < bd && Math.abs(P.pos.y - (d.y === undefined ? 0.16 : d.y)) < 1.2) { bd = dd; nearDoor = d; } } // + portes des villes au plan réel (villes-osm.js)
    }
    const doorIt = {
      get x() { return nearDoor ? nearDoor.x : 1e6; }, get z() { return nearDoor ? nearDoor.z : 1e6; }, get y() { return nearDoor && nearDoor.y !== undefined ? nearDoor.y : 0.16; }, r: 2.4,
      get label() { return nearDoor ? (openNow(nearDoor) ? 'Entrer — ' + TYPES[nearDoor.kind].name : 'Verrouillé — ouvre à ' + TYPES[nearDoor.kind].open[0] + ' h') : ''; },
      act() { const d = nearDoor; if (!d) return; if (!openNow(d)) { sfx('door'); G().toast('La porte est verrouillée. Reviens à ' + TYPES[d.kind].open[0] + ' h.', 3); return; } enter(d); }
    };
    function enter(d) {
      const p = pocket(d.kind);
      ctx.fade(() => {
        state.inside = { d, R: p.R, from: { x: P.pos.x, z: P.pos.z, y: P.pos.y } };
        P.pos.set(p.door.x, p.R.y0 + 0.03, p.door.z - 0.2); P.vy = 0; P.vel.set(0, 0); P.room = p.R; p.light.intensity = 2.2;
        ctx.getCam().yaw = Math.PI;
      });
    }
    function leave() {
      const s = state.inside; if (!s) return;
      ctx.fade(() => {
        P.pos.set(s.from.x, s.from.y, s.from.z); P.vy = 0; P.vel.set(0, 0);
        for (const k in state.pockets) state.pockets[k].light.intensity = 0;
        state.inside = null; closeMenu();
      });
    }

    /* ---------- menu contextuel (passants, vendeur) ---------- */
    let menuEl = null;
    function ensureMenu() {
      if (menuEl) return menuEl;
      menuEl = document.createElement('div'); menuEl.id = 'rueMenu';
      menuEl.style.cssText = 'position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:30;display:none;gap:8px;flex-wrap:wrap;justify-content:center;max-width:92vw;padding:10px;background:rgba(40,20,12,.88);border:1px solid #ffb347;border-radius:12px;color:#ffe2b0;font:600 14px Jost,sans-serif';
      document.body.appendChild(menuEl); return menuEl;
    }
    function btn(label, fn) {
      const b = document.createElement('button'); b.textContent = label;
      b.style.cssText = 'min-height:44px;padding:8px 14px;background:#7a3a1a;color:#ffe2b0;border:1px solid #ffb347;border-radius:8px;font:inherit;cursor:pointer';
      b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); b.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true }); return b;
    }
    function closeMenu() { state.menu = null; if (menuEl) menuEl.style.display = 'none'; }
    function showMenu(title, buttons) {
      const el = ensureMenu(); el.innerHTML = '';
      const h = document.createElement('div'); h.textContent = title; h.style.cssText = 'width:100%;text-align:center;margin-bottom:4px'; el.appendChild(h);
      for (const [l, f] of buttons) el.appendChild(btn(l, f));
      el.appendChild(btn('✕', closeMenu)); el.style.display = 'flex';
    }
    function openMenu(m) {
      state.menu = m;
      if (m.kind === 'ped') {
        showMenu('Passant', [['Discuter', () => talk(m.ped)], ['Coup de poing', () => punch(m.ped)], ['Marchandise (' + state.goods + ')', () => sellGoods(m.ped)], ['Contact · livraison', () => offerDelivery()]]);
      } else if (m.kind === 'shop') {
        const cafe = m.shop === 'cafe';
        showMenu(cafe ? 'Café' : 'Boutique', cafe
          ? [['Café (4 ₡)', () => buy(4, 'Un café serré, parfait.')], ['Négocier le prix', () => buy(4, 'Café offert… presque.', true)]]
          : [['Lot de marchandise (30 ₡)', () => buyGoods(30, false)], ['Négocier (≈ −20 %)', () => buyGoods(30, true)], ['Revendre mon lot (' + state.goods + ')', () => sellShop()]]);
      }
    }
    function buy(price, msg, haggle) {
      const p = haggle ? Math.max(1, price - Math.round(Math.random() * 2)) : price;
      if (!mis().pay(-p)) { G().toast('Pas assez de crédits.', 2); return; } sfx('ui'); G().toast(msg + ' (−' + p + ' ₡)', 3);
    }
    function buyGoods(price, haggle) {
      let p = price;
      if (haggle) { if (Math.random() < 0.55) { p = Math.round(price * 0.8); G().say('Vendeur', 'Bon… pour toi, ' + p + ' ₡. Mais pas un de moins.'); } else G().say('Vendeur', 'Non, c’est ' + price + ' ₡. C’est déjà un prix d’ami.'); }
      if (!mis().pay(-p)) { G().toast('Pas assez de crédits.', 2); return; }
      state.goods++; sfx('win'); G().toast('Lot acheté (−' + p + ' ₡). Revends-le dans la rue à bon prix.', 3);
      openMenu(state.menu);
    }
    function sellShop() {
      if (!state.goods) { G().toast('Tu n’as aucun lot.', 2); return; }
      state.goods--; const g = 28 + Math.floor(Math.random() * 6); mis().pay(g); sfx('win'); G().toast('Le vendeur reprend ton lot : +' + g + ' ₡.', 3);
    }
    function sellGoods(ped) {
      if (!state.goods) { G().toast('Tu n’as aucun lot à vendre. Achète-en en boutique.', 3); return; }
      const g = 40 + Math.floor(Math.random() * 25); closeMenu();
      if (Math.random() < 0.82) { state.goods--; mis().pay(g); sfx('win'); G().say('Passant', 'Marché conclu. ' + g + ' ₡, tout rond.'); }
      else { G().say('Passant', 'Police ! Ce type vend de la marchandise !'); alarm(ped, 1); }
    }

    /* ---------- passants ---------- */
    let nearPed = null;
    function findPed() {
      nearPed = null; if (P.room || P.ship || P.ly10 || ctx.getDrive()) return;
      let bd = 2.2;
      for (const p of life.peds) { if (!p.c.root.visible || p.flee > 0 || p.down > 0) continue; const d = Math.hypot(P.pos.x - p.pos.x, P.pos.z - p.pos.z); if (d < bd) { bd = d; nearPed = p; } }
    }
    const pedIt = { get x() { return nearPed ? nearPed.pos.x : 1e6; }, get z() { return nearPed ? nearPed.pos.z : 1e6; }, y: 0.16, r: 2.3, get label() { return 'Passant · discuter / frapper / deal'; }, act() { if (nearPed) { face(nearPed); openMenu({ kind: 'ped', ped: nearPed }); } } };
    function face(p) { p.wait = Math.max(p.wait || 0, 6); p.yaw = Math.atan2(P.pos.x - p.pos.x, P.pos.z - p.pos.z); }
    function talk(p) { closeMenu(); face(p); sfx('ui'); G().say('Passant', LY.pick(TALK)); }
    function punch(p) {
      closeMenu(); face(p); sfx('hit'); hero.root.rotation.y = Math.atan2(p.pos.x - P.pos.x, p.pos.z - P.pos.z);
      state.punchT = 0.4;
      if (Math.random() < 0.35) { p.dodge = 0.55; const a = p.yaw + Math.PI / 2; p.dx = Math.sin(a); p.dz = Math.cos(a); G().toast('Il esquive le coup !', 2); alarm(p, 0); return; }
      // chute puis fuite
      p.down = 2.2; p.wait = 2.2; G().toast('Coup de poing ! Le passant s’écroule.', 2);
      alarm(p, 1);
    }
    function alarm(p, stars) {
      // témoins dans 22 m : fuite + cris ; si au moins un voit la scène, la police est appelée
      let seen = 0;
      for (const q of life.peds) {
        if (q === p) continue; const dx = q.pos.x - p.pos.x, dz = q.pos.z - p.pos.z, d = Math.hypot(dx, dz);
        if (d < 22 && q.c.root.visible) { q.flee = 5 + Math.random() * 3; const l = d || 1; q.fx = dx / l; q.fz = dz / l; seen++; }
      }
      if (p.pos && stars) { p.flee = 0; }
      if (seen) { sfx('scream'); sfx('siren'); state.callT = 2.5; state.callStars = stars; }
    }
    function offerDelivery() {
      closeMenu();
      if (state.deal) { G().toast('Tu as déjà une livraison en cours.', 3); return; }
      const ds = state.doors.filter((d) => Math.hypot(d.x - P.pos.x, d.z - P.pos.z) > 40 && Math.hypot(d.x - P.pos.x, d.z - P.pos.z) < 110);
      if (!ds.length) { G().toast('Rien à livrer pour le moment.', 3); return; }
      const d = LY.pick(ds); state.deal = { door: d, t: 240, reward: 60 };
      G().say('Contact', 'Livre ce colis à la porte marquée avant que le temps ne file. ' + state.deal.reward + ' ₡ à la clé.');
    }

    /* ---------- véhicules de la circulation ---------- */
    let nearCar = null;
    function findCar() {
      nearCar = null; if (P.room || P.ship || P.ly10 || ctx.getDrive()) return;
      let bd = 3.4;
      for (const c of life.cars) { const d = Math.hypot(P.pos.x - c.v.pos.x, P.pos.z - c.v.pos.z); if (d < bd && !c.v.driver) { bd = d; nearCar = c; } }
    }
    const carIt = { get x() { return nearCar ? nearCar.v.pos.x : 1e6; }, get z() { return nearCar ? nearCar.v.pos.z : 1e6; }, y: 0.16, r: 3.5, get label() { return nearCar ? 'Monter — ' + nearCar.v.spec.name + ' (éjecter le conducteur)' : ''; },
      act() { const c = nearCar; if (!c) return; steal(c); } };
    function steal(c) {
      const v = c.v, i = life.cars.indexOf(c); if (i >= 0) life.cars.splice(i, 1); v.ai = false; v.speed = 0;
      // conducteur éjecté : il court au loin
      const cc = LY.makeCharacter({ ped: true, top: 0x4a5a6a, pants: 0x2a2a2a, hair: 0x1a120c, skin: LY.pick([0xb07a50, 0x8a5a3a, 0xd9a07a]), shadow: false });
      cc.root.position.set(v.pos.x + Math.cos(v.yaw) * 1.6, 0.01, v.pos.z - Math.sin(v.yaw) * 1.6); scene.add(cc.root);
      const a = Math.atan2(cc.root.position.x - v.pos.x, cc.root.position.z - v.pos.z); state.flee.push({ c: cc, a, t: 5 });
      sfx('scream'); alarm({ pos: v.pos }, 1); ctx.enter(v);
      G().toast('Conducteur éjecté ! Les témoins appellent la police.', 3);
    }

    /* ---------- conversations entre PNJ ---------- */
    function bubble(p, txt) {
      const tex = LY.textTexture(txt, { color: '#ffe2b0', size: 38, w: 768, h: 128, blur: 4 });
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
      s.scale.set(3.2, 0.53, 1); s.position.set(0, 2.35, 0); p.c.root.add(s); return s;
    }
    function stepChats(dt) {
      for (const c of state.chat) {
        c.t += dt; c.a.wait = Math.max(c.a.wait, 0.5); c.b.wait = Math.max(c.b.wait, 0.5);
        if (c.t > c.next && c.line < 3) { const who = c.line % 2 ? c.b : c.a; if (c.sp) { c.sp.parent && c.sp.parent.remove(c.sp); } c.sp = bubble(who, c.lines[c.line++]); c.next += 2.4; }
        if (c.t > 9) { if (c.sp && c.sp.parent) c.sp.parent.remove(c.sp); c.done = true; c.a.wait = 0; c.b.wait = 0; }
      }
      state.chat = state.chat.filter((c) => !c.done);
      state.chatT = (state.chatT || 0) - dt;
      if (state.chatT > 0 || state.chat.length >= 3) return; state.chatT = 3;
      const ps = life.peds.filter((p) => p.c.root.visible && !p.onRoad && !(p.wait > 0) && !(p.flee > 0) && !p.down && Math.hypot(p.pos.x - P.pos.x, p.pos.z - P.pos.z) < 45);
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j], d = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
        if (d < 2.4 && d > 0.6) {
          a.wait = b.wait = 9; a.yaw = Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z); b.yaw = a.yaw + Math.PI;
          const k = Math.floor(Math.random() * 3) * 2; state.chat.push({ a, b, t: 0, next: 0.3, line: 0, lines: [CHAT[k], CHAT[k + 1], 'À bientôt !'] }); return;
        }
      }
    }

    /* ---------- boucle ---------- */
    function update(dt) {
      if (!doorsBuilt) { doorsBuilt = true; buildDoors(); }
      findDoor(); findPed(); findCar();
      if (state.punchT > 0) state.punchT -= dt;
      for (const p of life.peds) if (p.down > 0) { p.down -= dt; p.c.root.rotation.x += ((p.down > 0.4 ? -1.45 : 0) - p.c.root.rotation.x) * Math.min(1, dt * 8); if (p.down <= 0) { p.c.root.rotation.x = 0; p.flee = 4; p.fx = Math.sin(p.yaw + Math.PI); p.fz = Math.cos(p.yaw + Math.PI); } }
      if (state.callT > 0) { state.callT -= dt; if (state.callT <= 0 && state.callStars && LY.wanted) { LY.wanted.report(state.callStars, P.pos.x, P.pos.z); G().toast('Un témoin a appelé la police !', 3); } }
      for (const f of state.flee) { f.t -= dt; f.c.root.position.x += Math.sin(f.a) * 4.6 * dt; f.c.root.position.z += Math.cos(f.a) * 4.6 * dt; f.c.root.rotation.y = f.a; LY.animate(f.c, dt, 'move', 4.6, 0); if (f.t <= 0) { scene.remove(f.c.root); f.dead = true; } }
      state.flee = state.flee.filter((f) => !f.dead);
      if (!state.inside) stepChats(dt);
      if (state.menu && !state.inside) { if (state.menu.ped && Math.hypot(P.pos.x - state.menu.ped.pos.x, P.pos.z - state.menu.ped.pos.z) > 3.6) closeMenu(); }
      if (state.inside) { const sk = state.pockets[state.inside.d.kind].shopkeeper; if (sk) LY.animate(sk, dt, 'idle', 0, 0); }
      // livraison
      const dl = state.deal;
      if (dl) {
        dl.t -= dt;
        if (Math.hypot(P.pos.x - dl.door.x, P.pos.z - dl.door.z) < 2.6 && !P.room && !ctx.getDrive()) { mis().pay(dl.reward); sfx('win'); G().toast('Colis livré : +' + dl.reward + ' ₡.', 3); state.deal = null; }
        else if (dl.t <= 0) { G().toast('Livraison échouée : trop tard.', 3); state.deal = null; }
      }
    }
    /* ---------- véhicules du décor (garés, villes, région) : on les prend, ils deviennent conduisibles ----------
       LY.vehDecor : [{ x, z, y, rot, id }] rempli par tout module de décor ; les voitures garées du monde y sont ajoutées ici */
    const VD = (LY.vehDecor = LY.vehDecor || []);
    for (const o of W.parkedCars || []) VD.push({ x: o.x, z: o.z, y: 0.16, get rot() { return o.rotG == null ? (o.alongX ? Math.PI / 2 : 0) : o.rotG + Math.PI / 2; }, get id() { return o.id || 'citadine'; }, get col() { return o.colV == null ? o.col : o.colV; } });   // modèle et teinte : ceux de la voiture affichée (world.js)
    const horsBoite = (o) => { const s = LY.VEHICLES[o.id] || {}, dx = P.pos.x - o.x, dz = P.pos.z - o.z, c = Math.cos(o.rot), n = Math.sin(o.rot);   // distance du joueur à la carrosserie
      return Math.hypot(Math.max(0, Math.abs(dx * n + dz * c) - (s.len || 4) / 2), Math.max(0, Math.abs(dx * c - dz * n) - (s.wid || 1.8) / 2)); };
    let nearDecor = null;
    const decorIt = { get x() { return nearDecor ? nearDecor.x : 1e6; }, get z() { return nearDecor ? nearDecor.z : 1e6; }, get y() { return nearDecor ? nearDecor.y : 0.16; }, r: 5.2, veh: 1,
      get label() { return nearDecor ? 'Monter — ' + ((LY.VEHICLES[nearDecor.id] || {}).name || 'véhicule') : ''; },
      when: () => { nearDecor = null; if (P.room || P.ship || P.ly10 || ctx.getDrive() || !ctx.VS) return false; let bd = 2.4;
        for (const o of VD.concat(LY.vehLive || [], LY.rueDense ? LY.rueDense.live(P.pos.x, P.pos.z, 6) : [])) { if (o.taken || Math.abs(P.pos.x - o.x) > 6 || Math.abs(P.pos.z - o.z) > 6) continue; const d = horsBoite(o); if (d < bd && Math.abs(P.pos.y - o.y) < 1.5) { bd = d; nearDecor = o; } } return !!nearDecor; },
      act() { const o = nearDecor; if (!o) return; o.taken = true;
        if (o.take) o.take(); else hideInst(o.x, o.z, o.y); // véhicule animé (villes de la région) ou instance du décor du décor disparaît, sa boîte de collision aussi
        for (const b of W.near(o.x, o.z, 4)) if (b.auto === o || !b.auto && b.x0 < o.x && b.x1 > o.x && b.z0 < o.z && b.z1 > o.z && b.y1 < 2.2) { b.y0 = -9; b.y1 = -8; }
        const F = LY.VEHICLES[o.id], teinte = F.color; if (o.col != null) F.color = o.col;   // la fiche est copiée à la création : la teinte reste propre à cette voiture
        const v = ctx.VS.add(o.id, o.x, o.y, o.z, o.rot); F.color = teinte; if (o.v) v.vel.set(Math.sin(o.rot) * o.v * 0.4, 0, Math.cos(o.rot) * o.v * 0.4);
        prises.push(v); if (prises.length > 5) { const k = prises.findIndex((q) => !q.driver && Math.hypot(q.pos.x - P.pos.x, q.pos.z - P.pos.z) > 60); if (k >= 0) ctx.VS.drop(prises.splice(k, 1)[0]); }   // les plus anciennes, loin de la vue, sont rangées
        ctx.enter(v); } };
    const prises = [];
    function hideInst(x, z, y) { const M = new THREE.Matrix4(), V = new THREE.Vector3(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
      scene.traverse((m) => { if (!m.isInstancedMesh) return; for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); V.setFromMatrixPosition(M).applyMatrix4(m.matrixWorld); if (Math.abs(V.x - x) < 0.6 && Math.abs(V.z - z) < 0.6 && Math.abs(V.y - y) < 1.5) { m.setMatrixAt(i, Z); m.instanceMatrix.needsUpdate = true; } } }); }
    carIt.veh = 1;
    W.interactions.push(doorIt, pedIt, carIt, decorIt);
    document.addEventListener('keydown', (e) => { if (e.code === 'Escape') closeMenu(); });
    return { update, state, enter, leave, get inside() { return state.inside; }, get waypoint() { return state.deal ? { x: state.deal.door.x, z: state.deal.door.z, t: state.deal.t } : null; }, openMenu, closeMenu, get menuOpen() { return !!state.menu; }, pocket, alarm };
  };
})();
