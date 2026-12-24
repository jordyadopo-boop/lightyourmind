/* LY10 — étape 16 sexies bis : la fête sur le banc de sable de Solène.
   Eau peu profonde émeraude (transparence et caustiques dans le shader d'eau de world.js), bar sur pilotis au toit de paille,
   tables plantées dans l'eau, parasols, glacières et bouées, yachts / vedettes / voiliers / jet skis à l'ancre, foule en maillots,
   verres à acheter, boire, lâcher, danse et saluts, gros cumulus et oiseaux de mer. Déterministe (LCG), palette chaude, dosé par LY.gfx. */
(function () {
  'use strict';
  LY.makeBanc = function (ctx) {
    const { scene, W, P, hero, eau, getMis, getDrive, toast } = ctx;
    const G = LY.gfx, B = W.banc, WY = W.waterY, PI = Math.PI;
    const lod = () => Math.max(0, Math.min(3, (G.lod | 0)));
    const sfx = (n) => LY.sfx && LY.sfx(n);
    let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const floor = (x, z) => { const h = W.bancH(x, z); return h === null ? -6 : h; };
    const m4 = (x, y, z, ry) => { const m = new THREE.Matrix4().makeTranslation(x, y, z); if (ry) m.multiply(new THREE.Matrix4().makeRotationY(ry)); return m; };
    const cyl = (b, r0, r1, h, x, y, z, col, seg) => b.geom(new THREE.CylinderGeometry(r0, r1, h, seg || 8), m4(x, y + h / 2, z), col);
    const cols = [];
    const solid = (x0, y0, z0, x1, y1, z1) => { const c = W.addCollider({ x0, x1, y0, y1, z0, z1, on: true, tag: 'banc' }); cols.push(c); return c; };

    /* ---------- Fond de sable : cuvette douce, tons chauds ---------- */
    {
      const g = new THREE.CircleGeometry(B.R + 6, 56, 0, PI * 2); g.rotateX(-PI / 2);
      const p = g.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(0xe6c48c), b2 = new THREE.Color(0xc99a62), t = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) + B.x, z = p.getZ(i) + B.z, d = Math.hypot(p.getX(i), p.getZ(i));
        p.setY(i, d < B.R ? floor(x, z) : -6);
        t.copy(a).lerp(b2, Math.min(1, Math.max(0, (d - B.r0) / (B.R - B.r0)) + (((Math.sin(x * 1.7) * Math.cos(z * 1.3)) + 1) * 0.06)));
        c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, eau.fondEau(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), W.waterY));
      m.position.set(B.x, 0, B.z); m.receiveShadow = true; m.name = 'bancSable'; scene.add(m);
    }

    /* ---------- Bar sur pilotis, toit de paille ---------- */
    const BX = B.x, BZ = B.z + 12.5, DK = WY + 0.6;   // centre du bar, hauteur du plancher
    const bar = new LY.Builder();
    const WOOD = 0x8a5a34, WOOD2 = 0x6b4226, STRAW = 0xd9ab55, STRAW2 = 0xb98a3c, BOT = [0xe8604c, 0xffc247, 0x6fbf8e, 0xff9a52];
    {
      const fl = floor(BX, BZ);
      bar.box(BX - 4.6, DK - 0.12, BZ - 2.2, BX + 4.6, DK, BZ + 2.2, WOOD);                          // plancher
      for (const sx of [-4.2, 0, 4.2]) for (const sz of [-1.9, 1.9]) cyl(bar, 0.14, 0.12, DK - fl + 0.1, BX + sx, fl - 0.1, BZ + sz, WOOD2, 7);   // pilotis
      bar.box(BX - 3.4, DK, BZ - 2.0, BX + 3.4, DK + 1.08, BZ - 1.1, WOOD2);                         // comptoir
      bar.box(BX - 3.55, DK + 1.08, BZ - 2.15, BX + 3.55, DK + 1.14, BZ - 0.95, 0xd9a566);           // dessus
      for (const sx of [-4.4, 4.4]) for (const sz of [-2.0, 2.0]) cyl(bar, 0.07, 0.07, 2.7, BX + sx, DK, BZ + sz, WOOD2, 6);   // poteaux
      bar.geom(new THREE.ConeGeometry(5.9, 1.7, 14, 1), m4(BX, DK + 3.55, BZ), STRAW);                // toit de paille
      bar.geom(new THREE.ConeGeometry(6.0, 0.5, 14, 1, true), m4(BX, DK + 2.85, BZ), STRAW2);          // frange
      bar.geom(new THREE.ConeGeometry(0.6, 0.7, 8), m4(BX, DK + 4.7, BZ), STRAW2);
      bar.box(BX - 3.2, DK + 1.2, BZ + 1.6, BX + 3.2, DK + 1.26, BZ + 2.0, WOOD2);                   // étagère
      for (let i = 0; i < 9; i++) cyl(bar, 0.04, 0.05, 0.28, BX - 2.8 + i * 0.7, DK + 1.26, BZ + 1.8, BOT[i % 4], 6);   // bouteilles
      for (let i = 0; i < 5; i++) cyl(bar, 0.06, 0.05, 0.12, BX - 2.4 + i * 1.2, DK + 1.14, BZ - 1.5, 0xfff1d6, 8);     // verres sur le comptoir
      bar.box(BX - 4.4, DK + 2.35, BZ - 2.25, BX + 4.4, DK + 2.5, BZ - 2.15, 0xe8604c);              // enseigne
      for (let i = 0; i < 7; i++) bar.geom(new THREE.SphereGeometry(0.07, 6, 4), m4(BX - 4.2 + i * 1.4, DK + 2.2, BZ - 2.3), i % 2 ? 0xffd28a : 0xffa36b);   // guirlande
      solid(BX - 4.7, fl - 0.5, BZ - 2.3, BX + 4.7, DK + 0.05, BZ + 2.3);                           // plancher : on ne marche pas dessus
      solid(BX - 3.6, DK, BZ - 2.2, BX + 3.6, DK + 1.2, BZ - 0.9);
    }
    /* tables, tabourets, parasols dans l'eau */
    const TABLES = [[-9.5, 5], [9.5, 4.5], [-5.5, -5.5], [6.5, -6], [0.5, 4]];
    const PARA = [[-12, -1, 0xff7a45], [12, -2, 0xffc247], [-2, -11, 0xe8604c], [3, 10, 0x6fbf8e]];
    {
      for (const [dx, dz] of TABLES) {
        const x = B.x + dx, z = B.z + dz, f = floor(x, z);
        cyl(bar, 0.05, 0.07, 1.0, x, f, z, WOOD2, 6); cyl(bar, 0.5, 0.5, 0.06, x, f + 1.0, z, 0xd9a566, 12);
        for (let i = 0; i < 3; i++) { const a = i * 2.09 + dx, sx = x + Math.cos(a) * 0.85, sz = z + Math.sin(a) * 0.85; cyl(bar, 0.03, 0.04, 0.62, sx, floor(sx, sz), sz, WOOD2, 5); cyl(bar, 0.15, 0.15, 0.06, sx, floor(sx, sz) + 0.62, sz, BOT[i % 4], 8); }
        solid(x - 0.55, f - 0.5, z - 0.55, x + 0.55, f + 1.06, z + 0.55);
      }
      for (const [dx, dz, col] of PARA) {
        const x = B.x + dx, z = B.z + dz, f = floor(x, z);
        cyl(bar, 0.04, 0.05, 2.7, x, f, z, 0xf4ead5, 6);
        bar.geom(new THREE.ConeGeometry(1.6, 0.7, 10, 1), m4(x, f + 2.95, z), col); bar.geom(new THREE.ConeGeometry(1.62, 0.12, 10, 1, true), m4(x, f + 2.62, z), 0xfff1d6);
        solid(x - 0.1, f - 0.5, z - 0.1, x + 0.1, f + 2.7, z + 0.1);
      }
    }
    const barMesh = bar.mesh(W.plainMat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    barMesh.castShadow = lod() > 0; barMesh.receiveShadow = true; barMesh.name = 'bancBar'; scene.add(barMesh); (LY.decorLoin = LY.decorLoin || []).push(barMesh);

    /* ---------- Glacières et bouées flottantes (bercées par la houle) ---------- */
    const floaters = [];
    {
      const cm = [0xf4ead5, 0xff7a45, 0xffc247, 0xe8604c];
      const n = [3, 5, 7, 9][lod()];
      for (let i = 0; i < n; i++) {
        const a = rnd() * PI * 2, r = 8 + rnd() * 12, x = B.x + Math.cos(a) * r, z = B.z + Math.sin(a) * r;
        if (Math.abs(x - BX) < 6 && z > BZ - 4) { continue; }
        let o;
        if (i % 2) { o = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 0.5), new THREE.MeshStandardMaterial({ color: cm[i % 4], roughness: 0.6 })); b.position.y = 0.08; const l = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.07, 0.54), new THREE.MeshStandardMaterial({ color: 0xfff1d6, roughness: 0.6 })); l.position.y = 0.3; o.add(b, l); }
        else { o = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 8, 18), new THREE.MeshStandardMaterial({ color: cm[(i + 1) % 4], roughness: 0.5 })); o.rotation.x = PI / 2; }
        o.position.set(x, WY + 0.06, z); o.castShadow = lod() > 1; scene.add(o);
        floaters.push({ o, x, z, ph: rnd() * 6, base: o.rotation.x });
      }
    }

    /* ---------- Bateaux de fête à l'ancre tout autour ---------- */
    const boats = [];
    {
      const ids = ['yacht', 'vedette', 'jetski', 'voilier', 'yacht', 'jetski', 'vedette', 'jetski', 'voilier', 'vedette'].slice(0, [5, 7, 9, 10][lod()]);
      ids.forEach((id, i) => {
        const spec = Object.assign({}, eau.SPECS[id], { id });
        const a = -PI * 0.15 + (i / ids.length) * PI * 2.3 + 0.2, r = 40 + (i % 3) * 5;
        const x = B.x + Math.cos(a) * r, z = B.z + Math.sin(a) * r;
        if (z < W.quayZ + 30) return;
        const m = eau.build(spec), yaw = a + PI / 2 + 0.3 * (i % 2 ? 1 : -1);
        m.root.position.set(x, WY, z); m.root.rotation.y = yaw; scene.add(m.root);
        const hl = spec.len / 2, hw = spec.wid / 2, ex = Math.abs(Math.sin(yaw)) * hl + Math.abs(Math.cos(yaw)) * hw, ez = Math.abs(Math.cos(yaw)) * hl + Math.abs(Math.sin(yaw)) * hw;
        const col = solid(x - ex, -6, z - ez, x + ex, WY + spec.hgt, z + ez);
        boats.push({ id, x, z, yaw, root: m.root, m, col, ph: i * 1.3 });
      });
    }

    /* ---------- Foule : maillots, danse, trinque, discute, touristes ---------- */
    const SKINS = [0xf1c8a0, 0xd9a07a, 0xb07a50, 0x8a5a3a, 0x6b4226, 0xe8b88c, 0xc08a5c];
    const SUITS = [0xc8242a, 0x1f5f8f, 0xf2c21e, 0x18806a, 0xd8357a, 0x222428, 0x1fa392, 0x2b3f9c, 0x7a3f8c, 0x2aa0b8];
    const SHORTS = [0x22405c, 0x1f6a5a, 0xc8242a, 0x222428, 0xf0c020, 0x3a5fa8];
    const HAIRS = [0x1e120c, 0x2a1a12, 0x5a3a22, 0xc8a050, 0xe8c9a0, 0x7a2a1a];
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const crowd = [];
    const cupGroup = () => {
      const g = new THREE.Group();
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.034, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0xfff1d6, roughness: 0.2, transparent: true, opacity: 0.55 }));
      const dr = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.085, 8), new THREE.MeshStandardMaterial({ color: 0xe8902a, roughness: 0.4 })); dr.position.y = -0.016;
      const um = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.03, 6), new THREE.MeshStandardMaterial({ color: 0xff6f91, roughness: 0.6 })); um.position.set(0.02, 0.09, 0);
      g.add(cup, dr, um); g.userData.drink = dr; g.position.set(0, -0.3, 0.07); return g;
    };
    function spawn(kind, x, z, yaw, o) {
      const female = rnd() < 0.5, skin = pick(SKINS);
      const c = LY.makeCharacter(Object.assign({ female, skin, top: female ? pick(SUITS) : pick(SHORTS), pants: pick(SHORTS), hair: pick(HAIRS), shadow: false, shoes: skin }, o || {}));
      if (female) c.setTop(pick(SUITS));
      c.root.position.set(x, o && o.y !== undefined ? o.y : floor(x, z), z); c.root.rotation.y = yaw;
      c.armR.e.add(cupGroup()); c.cup = c.armR.e.children[c.armR.e.children.length - 1]; c.cup.visible = kind === 'toast' || kind === 'chat';
      (o && o.bord ? o.bord.root : scene).add(c.root);
      const n = { c, kind, x, z, yaw, col: female ? pick(SUITS) : pick(SHORTS), bain: kind === 'barman' ? 0 : female ? (rnd() < 0.35 ? 2 : 3) : rnd() < 0.55 ? 4 : 1, style: Math.floor(rnd() * 4), wave: 0, ph: rnd() * 6, fy: c.root.position.y };
      crowd.push(n); return n;
    }
    {
      const want = [10, 16, 24, 32][lod()], keep = [];
      const free = (x, z) => {
        if (Math.abs(x - BX) < 6 && z > BZ - 4.2) return false;
        for (const [dx, dz] of TABLES) if (Math.hypot(x - B.x - dx, z - B.z - dz) < 1.6) return false;
        for (const [dx, dz] of PARA) if (Math.hypot(x - B.x - dx, z - B.z - dz) < 0.9) return false;
        for (const k of keep) if (Math.hypot(x - k[0], z - k[1]) < 1.05) return false;
        return true;
      };
      for (let i = 0, tries = 0; i < want && tries < 400; tries++) {
        const a = rnd() * PI * 2, r = Math.sqrt(rnd()) * 18, x = B.x + Math.cos(a) * r, z = B.z + Math.sin(a) * r;
        if (!free(x, z)) continue;
        keep.push([x, z]);
        const k = i % 5 < 2 ? 'dance' : i % 5 === 2 ? 'toast' : i % 5 === 3 ? 'chat' : 'tourist';
        let yaw = rnd() * PI * 2;
        if (k === 'dance') yaw = Math.atan2(B.x - x, B.z - z) + (rnd() - 0.5) * 1.2;
        spawn(k, x, z, yaw); i++;
      }
      // barman derrière le comptoir, sur le plancher
      const bm = spawn('barman', BX + 1.2, BZ + 0.6, PI, { y: DK, female: false, top: 0xf4ead5, pants: 0x3a2418, skin: 0xb07a50, hair: 0x1e120c });
      // à bord des bateaux de fête : on danse, on trinque, on discute (repère du bateau : ils suivent la houle)
      const BORD = {
        yacht: [['dance', -0.85, 3.82, -0.7, 2.6], ['toast', 0.5, 1.52, -5.2, 3.3], ['dance', 0.75, 3.82, -0.5, -2.7], ['chat', -0.7, 1.52, -4.7, 1.2], ['toast', -0.5, 1.52, 4.6, 0.5], ['dance', 0.6, 1.52, 5.0, -1.2]],
        vedette: [['toast', 0.05, 0.97, 1.6, 0.4], ['chat', -0.6, 0.97, -1.05, 2.4]],
        voilier: [['chat', -0.72, 0.97, -0.5, 1.5], ['toast', 0.72, 0.97, -1.0, -1.4]] };
      for (const b of boats) for (const [k, x, y, z, w] of (BORD[b.id] || []).slice(0, [2, 3, 5, 6][lod()])) {
        const n = spawn(k, x, z, w, { y, bord: b }), sy = Math.sin(b.yaw), cy = Math.cos(b.yaw); n.bord = b; n.x = b.x + x * cy + z * sy; n.z = b.z - x * sy + z * cy;
      }
      bm.c.opts.female = false; bm.fy = DK; bm.c.cup.visible = false; W.banc.barman = bm;
    }

    /* ---------- Ciel : gros cumulus lumineux, oiseaux de mer ---------- */
    const clouds = [];
    {
      const n = [2, 3, 4, 5][lod()];
      for (let k = 0; k < n; k++) {
        const b = new LY.Builder(), cx = B.x + (rnd() - 0.5) * 220, cz = B.z + 70 + rnd() * 160, cy = 85 + rnd() * 40;
        for (let i = 0; i < 9; i++) { const s = 9 + rnd() * 11; b.geom(new THREE.IcosahedronGeometry(s, 1), m4((rnd() - 0.5) * 38, (rnd() - 0.2) * 9, (rnd() - 0.5) * 20), i < 5 ? 0xfff4e0 : 0xf2d8b4); }
        const m = b.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, fog: true, depthWrite: false }));
        m.position.set(cx, cy, cz); m.frustumCulled = false; scene.add(m); clouds.push({ m, x0: cx, sp: 0.4 + rnd() * 0.5 });
      }
    }
    const birds = [];
    {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, -0.55, 0.05, -0.1, 0, 0, -0.12, 0, 0, 0.12, 0, 0, -0.12, 0.55, 0.05, -0.1], 3)); g.computeVertexNormals();
      const bm = new THREE.MeshBasicMaterial({ color: 0xfff1d6, side: THREE.DoubleSide, fog: true });
      for (let i = 0; i < [4, 7, 10, 14][lod()]; i++) { const m = new THREE.Mesh(g, bm); scene.add(m); birds.push({ m, a: rnd() * 6.3, r: 18 + rnd() * 40, h: 10 + rnd() * 14, sp: 0.25 + rnd() * 0.3, ph: rnd() * 6 }); }
    }

    /* ---------- Le verre du joueur ---------- */
    const glass = { has: false, sips: 0, t: 0, sip: 0 };
    let heroCup = null, wave = 0, served = 0, dropped = [], pool = [];
    const PRICE = 12;
    const onBanc = () => !P.ly10 && !P.ship && Math.hypot(P.pos.x - B.x, P.pos.z - B.z) < B.R + 2;
    function giveGlass() { glass.has = true; glass.sips = 0; if (!heroCup) { heroCup = cupGroup(); hero.armR.e.add(heroCup); } heroCup.visible = true; heroCup.userData.drink.scale.y = 1; heroCup.userData.drink.position.y = -0.016; }
    function dropGlass() {
      glass.has = false; if (heroCup) heroCup.visible = false;
      const o = pool.pop() || cupGroup(); o.position.set(P.pos.x + Math.sin(hero.root.rotation.y) * 0.5, WY + 0.05, P.pos.z + Math.cos(hero.root.rotation.y) * 0.5); o.rotation.set(0, 0, 0); o.visible = true;
      if (!o.parent) scene.add(o); o.userData.life = 18; dropped.push(o); if (dropped.length > 10) { const q = dropped.shift(); q.visible = false; pool.push(q); }
    }
    function drink(all) {
      glass.sips = all ? 3 : glass.sips + 1; glass.sip = 1.4; sfx('pickup');
      const k = Math.max(0.04, 1 - glass.sips / 3); heroCup.userData.drink.scale.y = k; heroCup.userData.drink.position.y = -0.016 - (1 - k) * 0.0425;
      toast(glass.sips >= 3 ? 'Tu finis ton verre — c’était frais !' : 'Une gorgée de punch glacé.', 1.6);
    }
    function nearest(r) {
      let best = null, bd = r;
      for (const n of crowd) { if (n.kind === 'barman' || n.bord) continue; const d = Math.hypot(n.x - P.pos.x, n.z - P.pos.z); if (d < bd) { bd = d; best = n; } }
      return best;
    }
    function prompt() {
      if (getDrive() || !onBanc() || P.swim) return null;
      const bd = Math.hypot(P.pos.x - BX, P.pos.z - (BZ - 3.2));
      if (!glass.has && bd < 4.2) return { label: 'Acheter un verre — ' + PRICE + ' ₡', act: () => {
        const mis = getMis(); if (!mis || !mis.pay(-PRICE)) { toast('Pas assez de crédits pour un verre.', 1.8); return; }
        giveGlass(); served = 1.2; sfx('coin'); toast('Le barman te tend un punch coco. (' + PRICE + ' ₡)', 2);
      } };
      if (glass.has) {
        if (glass.sips < 2) return { label: 'Boire une gorgée', act: () => drink(false) };
        if (glass.sips < 3) return { label: 'Finir le verre', act: () => drink(true) };
        return { label: 'Lâcher le verre', act: dropGlass };
      }
      const n = nearest(2.8);
      if (n && (n.kind === 'dance' || P.dancing)) return { label: P.dancing ? 'Arrêter de danser' : 'Danser avec la foule', act: () => {
        P.dancing = !P.dancing; if (P.dancing) { hero.style = n.style; hero.root.rotation.y = Math.atan2(n.x - P.pos.x, n.z - P.pos.z); toast('La foule t’embarque !', 1.8); }
      } };
      if (n) return { label: n.kind === 'tourist' ? 'Saluer le touriste' : 'Saluer', act: () => {
        wave = 1.6; n.wave = 2; const dx = P.pos.x - n.x, dz = P.pos.z - n.z; n.yaw = Math.atan2(dx, dz); n.c.root.rotation.y = n.yaw;
        hero.root.rotation.y = Math.atan2(-dx, -dz); toast(n.kind === 'tourist' ? ['Hello ! Beautiful place, isn’t it ?', 'Salut ! On vient de débarquer, c’est magnifique.'][crowd.indexOf(n) % 2] : ['Salut ! Santé !', 'Ça va ? Belle journée pour le banc de sable !', 'Rejoins-nous, on danse !'][crowd.indexOf(n) % 3], 2.2);
      } };
      return null;
    }

    /* ---------- Mise à jour ---------- */
    let T = 0;
    function update(dt, t) {
      T = t;
      const px = P.pos.x, pz = P.pos.z;
      // pataugeage : l'eau monte aux genoux ou à la taille, démarche ralentie, éclaboussures
      let wade = 0;
      if (onBanc() && !P.swim) { const f = floor(px, pz), d = WY - f; if (d > 0.25) wade = d; }
      P.wade = wade;
      if (wade > 0 && P.speed > 1 && eau.splash) { splashT -= dt; if (splashT <= 0) { eau.splash(px, WY, pz, 0.25 + wade * 0.2); splashT = 0.28; } }
      const el = (mesh, x, z) => Math.hypot(camPos.x - x, camPos.z - z);
      const camPos = ctx.camera.position, vis = 140;
      // bateaux et flotteurs bercés par la houle (positions fixes, tangage doux)
      for (const b of boats) { b.root.position.y = WY + Math.sin(t * 0.9 + b.ph) * 0.05; b.root.rotation.z = Math.sin(t * 0.7 + b.ph) * 0.012; b.root.rotation.x = Math.sin(t * 0.6 + b.ph * 2) * 0.01;
        // téléphone bas/moyen : au-delà de 70 m, coque Sculta remplacée par les pièces codées (même règle que eau.js, budget ≤ 300 k)
        if (b.m.glb) { const f = !(LY.gfx && LY.gfx.lod >= 2) && Math.hypot(camPos.x - b.x, camPos.z - b.z) > 70;
          if (f !== !!b.m.far) { b.m.far = f; b.m.glb.visible = !f; b.root.traverse((o) => { if (o.userData.sk) o.visible = f; }); } } }
      for (const f of floaters) { f.o.position.y = WY + 0.05 + Math.sin(t * 1.3 + f.ph) * 0.04; f.o.rotation.z = Math.sin(t * 1.1 + f.ph) * 0.08; }
      for (const o of dropped.slice()) { o.userData.life -= dt; o.position.y = WY + 0.05 + Math.sin(t * 1.5 + o.id) * 0.03; o.rotation.z = Math.sin(t * 1.2 + o.id) * 0.15; if (o.userData.life <= 0) { o.visible = false; dropped.splice(dropped.indexOf(o), 1); pool.push(o); } }
      for (const c of clouds) c.m.position.x = c.x0 + ((t * c.sp) % 400) - 200;
      for (const b of birds) { b.a += dt * b.sp; b.m.position.set(B.x + Math.cos(b.a) * b.r, WY + b.h + Math.sin(t * 0.6 + b.ph) * 1.2, B.z + Math.sin(b.a) * b.r); b.m.rotation.y = -b.a; b.m.scale.y = 0.5 + Math.abs(Math.sin(t * 5 + b.ph)) * 1.0; }
      // foule
      for (const n of crowd) {
        const c = n.c, d = Math.hypot(camPos.x - n.x, camPos.z - n.z);
        c.root.visible = d < vis; if (d >= vis) continue;
        const viv = c.gltf && c.gltf.viv; if (n.bain && viv && n.suit !== viv) { n.suit = viv; LY.maillot(c, n.col, n.bain); }   // vrai corps de baigneur
        const dance = n.kind === 'dance' || (n.kind === 'barman' && false);
        LY.animate(c, dt, dance ? 'dance' : 'idle', 0, t, n.style);
        c.root.position.y = n.fy;
        const sw = Math.sin(t * 1.4 + n.ph);
        if (n.kind === 'toast' || n.kind === 'chat') { c.armR.s.rotation.x = -0.9 - sw * 0.05; c.armR.e.rotation.x = -1.35; c.head.rotation.y = Math.sin(t * 0.5 + n.ph) * 0.35; }
        if (n.kind === 'chat') { c.armL.s.rotation.x = -0.5 + Math.sin(t * 2.2 + n.ph) * 0.35; c.armL.e.rotation.x = -1.0; }
        if (n.kind === 'tourist') { c.head.rotation.y = Math.sin(t * 0.4 + n.ph) * 0.6; if (Math.sin(t * 0.25 + n.ph) > 0.8) { c.armR.s.rotation.x = -1.3; c.armR.e.rotation.x = -1.0; } }
        if (n.kind === 'barman') {
          const sv = served > 0; c.hips.rotation.y = 0; c.head.rotation.y = sv ? 0 : Math.sin(t * 0.3) * 0.4;
          c.armR.s.rotation.x = sv ? -1.2 : -0.5 + Math.sin(t * 3) * 0.12; c.armR.e.rotation.x = sv ? -0.3 : -1.1; c.armL.s.rotation.x = -0.5; c.armL.e.rotation.x = -1.2;
          c.root.rotation.y = PI + (Math.atan2(P.pos.x - n.x, P.pos.z - n.z) - PI) * (onBanc() && Math.hypot(P.pos.x - n.x, P.pos.z - n.z) < 9 ? 0.6 : 0);
        }
        if (n.wave > 0) { n.wave -= dt; c.armR.s.rotation.x = -2.6; c.armR.s.rotation.z = 0.3 + Math.sin(t * 12) * 0.3; c.armR.e.rotation.x = -0.4; }
      }
      served = Math.max(0, served - dt);
      // le joueur : verre en main, gorgée, salut
      if (glass.has && !P.dancing) {
        glass.sip = Math.max(0, glass.sip - dt); const sp = glass.sip > 0 ? Math.sin(Math.min(1, glass.sip / 1.4) * PI) : 0;
        hero.armR.s.rotation.x = -0.75 - sp * 0.9; hero.armR.e.rotation.x = -1.25 - sp * 0.7;
      }
      if (wave > 0) { wave -= dt; hero.armL.s.rotation.x = -2.6; hero.armL.s.rotation.z = -0.3 - Math.sin(t * 12) * 0.3; hero.armL.e.rotation.x = -0.4; }
      if (heroCup && glass.has && P.swim) dropGlass();
    }
    let splashT = 0;

    return { update, prompt, onBanc, floor, crowd, boats, floaters, birds, clouds, cols, glass, give: giveGlass, drop: dropGlass, bar: { x: BX, z: BZ, y: DK, mesh: barMesh }, tables: TABLES, parasols: PARA, get wave() { return wave; } };
  };
})();
