/* LY10 — Marché de la Mirabelle (quartier des Jardins) + foule instanciée réutilisable.
   Étals fusionnés en un seul maillage, passants en 3 InstancedMesh. Aucun tirage dans LY.rand :
   tout vient d'un hachage de position (déterministe). Textes FR + EN. Noms inventés. */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  const EN = () => { try { return localStorage.getItem('ly10.lang') === 'en'; } catch (e) { return false; } };
  const hash = (a, b, k) => { let h = (Math.imul(Math.round(a * 13), 73856093) ^ Math.imul(Math.round(b * 13), 19349663) ^ Math.imul(k | 0, 83492791)) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; return (h % 10000) / 10000; };
  const SHIRT = [0xc94f2c, 0xe8a25a, 0xf2c14e, 0x8a3a1a, 0x7a8a3a, 0xd8c0a0, 0x9a6a3a, 0xb83a5a, 0xf4ece0], PANTS = [0x3a2a22, 0x5a4a3a, 0x2a2018, 0x7a5a3a], SKIN = [0xf0c8a0, 0xd9a07a, 0x8a5a3a, 0x6a3f2a, 0xe8b890];

  /* ---------- foule : list = [{ax,az,bx,bz,y,sp,ph,seed,walk}] ---------- */
  LY.makeCrowd = function (scene, list) {
    const n = list.length, out = { n, root: new THREE.Group(), update() {} };
    if (!n) return out;
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.75, 0.2).translate(0, 0.375, 0), mat, n);
    const torso = new THREE.InstancedMesh(new THREE.BoxGeometry(0.44, 0.62, 0.23).translate(0, 1.06, 0), mat, n);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.125, 8, 6).translate(0, 1.54, 0.01), mat, n);
    const c = new THREE.Color();
    list.forEach((o, i) => {
      legs.setColorAt(i, c.set(PANTS[Math.floor(hash(o.seed, 1, 2) * PANTS.length)]));
      torso.setColorAt(i, c.set(SHIRT[Math.floor(hash(o.seed, 2, 3) * SHIRT.length)]));
      head.setColorAt(i, c.set(SKIN[Math.floor(hash(o.seed, 3, 4) * SKIN.length)]));
    });
    for (const m of [legs, torso, head]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = false; out.root.add(m); }
    const d = new THREE.Object3D();
    let F = null;
    out.update = (T) => {
      if (!F && LY.Glb && LY.Glb.ready && LY.Glb.foule) { F = LY.Glb.foule(n, { shadow: false }); if (F) { out.root.add(F.group); legs.visible = torso.visible = head.visible = false; } }
      if (F) { // passants GLB arrondis : 8 morphologies tirées par hachage (déterministe)
        F.begin();
        for (let i = 0; i < n; i++) {
          const o = list[i]; let x = o.ax, z = o.az, rot = (o.ang || 0) - Math.PI / 2, sw = 0, y = o.y, ph = null;
          if (o.walk) {
            const L = Math.hypot(o.bx - o.ax, o.bz - o.az) || 1, s = (((T * o.sp + o.ph * L) % (2 * L)) + 2 * L) % (2 * L), f = s < L ? s / L : 2 - s / L, sg = s < L ? 1 : -1;
            x = o.ax + (o.bx - o.ax) * f; z = o.az + (o.bz - o.az) * f; rot = Math.atan2(-(o.bz - o.az) * sg, (o.bx - o.ax) * sg);
            ph = T * o.sp * 4.3 + i; sw = Math.sin(ph) * 0.5;
          }
          F.add(Math.floor(hash(o.seed, 5, 6) * 12), x, y, z, rot, 0.92 + hash(o.seed, 7, 8) * 0.14, SHIRT[Math.floor(hash(o.seed, 2, 3) * SHIRT.length)], PANTS[Math.floor(hash(o.seed, 1, 2) * PANTS.length)], sw, -sw * 0.8, sw * 0.8, ph);
        }
        F.end(); return;
      }
      for (let i = 0; i < n; i++) {
        const o = list[i]; let x = o.ax, z = o.az, ang = o.ang || 0, bob = 0;
        if (o.walk) {
          const L = Math.hypot(o.bx - o.ax, o.bz - o.az) || 1, s = (((T * o.sp + o.ph * L) % (2 * L)) + 2 * L) % (2 * L), f = s < L ? s / L : 2 - s / L;
          x = o.ax + (o.bx - o.ax) * f; z = o.az + (o.bz - o.az) * f; ang = Math.atan2((o.bx - o.ax) * (s < L ? 1 : -1), (o.bz - o.az) * (s < L ? 1 : -1));
          bob = Math.abs(Math.sin(T * o.sp * 4 + i)) * 0.03;
        } else bob = Math.sin(T * 1.3 + i * 2.1) * 0.006;
        d.position.set(x, o.y, z); d.rotation.set(0, ang, 0); d.scale.set(1, 1, 1); d.updateMatrix(); legs.setMatrixAt(i, d.matrix);
        d.position.y = o.y + bob; d.updateMatrix(); torso.setMatrixAt(i, d.matrix); head.setMatrixAt(i, d.matrix);
      }
      legs.instanceMatrix.needsUpdate = torso.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
    };
    out.update(0); scene.add(out.root); return out;
  };

  /* ---------- le marché ---------- */
  const KINDS = [
    ['Fruits', 'Fruits', [0xe0503a, 0xf2c14e, 0xff8a5a, 0xb8c040]], ['Légumes', 'Vegetables', [0x7a9a3a, 0xe0503a, 0xd89a3a, 0x8a5a9a]],
    ['Fleurs', 'Flowers', [0xe0503a, 0xf2c14e, 0xd8588a, 0xf4ece0]], ['Épices', 'Spices', [0xc94f2c, 0xd8a040, 0x8a3a1a, 0xe8c070]],
    ['Pains', 'Bakery', [0xc89048, 0xb87a38, 0xe0b868, 0x9a5a28]], ['Tissus', 'Fabrics', [0xc94f2c, 0xf2c14e, 0x7a8a3a, 0xb83a5a]]
  ];
  const OWNER = ['Chez Dorine', 'Maison Ambroise', 'Les Paniers d’Isaure', 'Étal Bastien', 'Chez Mélusine', 'Aux Quatre Saisons', 'Chez Octave', 'La Belle Corbeille'];
  const OWNER_EN = ['Dorine’s', 'Ambroise’s House', 'Isaure’s Baskets', 'Bastien’s Stall', 'Mélusine’s', 'Four Seasons', 'Octave’s', 'The Fine Basket'];
  const AWN = [0xc94f2c, 0x8a3a1a, 0xd8a040, 0x7a8a3a, 0xa83a3a, 0xe0b040];

  LY.makeMarche = function (ctx) {
    const { scene, W, P, getHour } = ctx, lod = (LY.gfx && LY.gfx.lod) || 0;
    const XS = W.XS, ZS = W.ZS, edge = W.RW / 2 + W.WALK;
    // bloc du parc (1,2) : jardins de la Mirabelle
    const bx0 = XS[1] + edge, bx1 = XS[2] - edge, bz0 = ZS[2] + edge, bz1 = ZS[3] - edge, cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
    const out = { stalls: [], center: { x: cx, z: cz }, crowd: null, active: false };
    const B = new LY.Builder(), G = 0.16;
    const blocked = (x0, z0, x1, z1) => {
      for (const c of W.colliders) if (c.on !== false && c.y0 < 2.5 && c.y1 > 0.3 && x1 > c.x0 - 0.4 && x0 < c.x1 + 0.4 && z1 > c.z0 - 0.4 && z0 < c.z1 + 0.4) return true;
      return false;
    };
    // candidats : deux rangées de part et d'autre de chaque allée (la fontaine occupe le centre)
    const cand = [];
    for (const side of [-1, 1]) for (const d of [10, 13.6, 17.2, 20.8]) for (const sg of [-1, 1]) {
      cand.push({ x: cx + sg * d, z: cz + side * 3.4, fx: 0, fz: -side }); // allée est-ouest, face à l’allée
      cand.push({ x: cx + side * 3.4, z: cz + sg * d, fx: -side, fz: 0 }); // allée nord-sud
    }
    const maxN = [8, 14, 22, 32][lod];
    let placed = 0;
    for (const s of cand) {
      if (placed >= maxN) break;
      const hw = s.fz ? 1.6 : 1.0, hd = s.fz ? 1.0 : 1.6; // empreinte 3,2 × 2
      if (s.x - hw < bx0 + 1 || s.x + hw > bx1 - 1 || s.z - hd < bz0 + 1 || s.z + hd > bz1 - 1) continue;
      if (blocked(s.x - hw, s.z - hd, s.x + hw, s.z + hd)) continue;
      const k = Math.floor(hash(s.x, s.z, 5) * KINDS.length), o = Math.floor(hash(s.x, s.z, 6) * OWNER.length);
      out.stalls.push({ x: s.x, z: s.z, fx: s.fx, fz: s.fz, kind: k, owner: o });
      placed++;
    }
    // construction d'un étal (repère local : lx le long de l’allée, lz vers les clients)
    const col = (h) => new THREE.Color(h);
    const Bs = new LY.Builder(), etals = [];  // Bs : étal en volumes simples (repli tant que le modèle Sculta n'est pas chargé)
    for (const s of out.stalls) {
      const rx = -s.fz, rz = s.fx; // vecteur « droite » (le long de l’étal)
      const P3 = (lx, lz) => [s.x + rx * lx + s.fx * lz, s.z + rz * lx + s.fz * lz];
      const sbB = (Bx) => (l0, y0, z0, l1, y1, z1, c) => { const a = P3(l0, z0), b = P3(l1, z1); Bx.box(Math.min(a[0], b[0]), y0, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y1, Math.max(a[1], b[1]), c, {}); };
      const sb = sbB(Bs), sg = sbB(B);
      { const c = P3(0, 0.3); etals.push({ x: c[0], y: G, z: c[1], rot: Math.atan2(-s.fz, s.fx), s: 1.25, col: AWN[Math.floor(hash(s.x, s.z, 7) * AWN.length)] }); }
      const aw = AWN[Math.floor(hash(s.x, s.z, 7) * AWN.length)], cream = 0xf0e2c8, goods = KINDS[s.kind][2];
      // comptoir, fond, poteaux
      sb(-1.5, G, -0.2, 1.5, G + 0.85, 0.7, col(0x7a5030)); sb(-1.5, G + 0.85, -0.2, 1.5, G + 0.9, 0.7, col(0xb88a58));
      sb(-1.5, G, -1.0, 1.5, G + 2.0, -0.9, col(0x6a4a30));
      for (const [lx, lz] of [[-1.45, -0.95], [1.4, -0.95], [-1.45, 0.75], [1.4, 0.75]]) sb(lx, G, lz, lx + 0.08, G + 2.3, lz + 0.08, col(0x4a3020));
      // toile rayée en pente (3 niveaux)
      for (let i = 0; i < 8; i++) { const c = i % 2 ? cream : aw, l0 = -1.6 + i * 0.4; sb(l0, G + 2.3, -1.05, l0 + 0.4, G + 2.38, -0.25, col(c)); sb(l0, G + 2.22, -0.25, l0 + 0.4, G + 2.3, 0.45, col(c)); sb(l0, G + 2.1, 0.45, l0 + 0.4, G + 2.2, 0.85, col(c)); }
      // marchandises : caisses + tas colorés
      for (let i = 0; i < 6; i++) { const l0 = -1.4 + i * 0.5, h = 0.08 + hash(s.x + i, s.z, 8) * 0.1; sb(l0, G + 0.9, 0.05, l0 + 0.42, G + 0.9 + h + 0.1, 0.55, col(0x8a6a40)); sb(l0 + 0.04, G + 0.9 + 0.1, 0.09, l0 + 0.38, G + 0.9 + 0.1 + h, 0.51, col(goods[i % goods.length])); }
      // caisses au sol
      sg(-1.4, G, 1.12, -0.9, G + 0.4, 1.56, col(0x8a6a40)); sg(-1.36, G + 0.4, 1.16, -0.94, G + 0.5, 1.52, col(goods[0]));
      // ardoise-prix
      sb(1.1, G + 0.9, 0.62, 1.4, G + 1.2, 0.66, col(0x2a2018));
      const a = P3(-1.5, -0.45), b = P3(1.5, 1.05);
      W.addCollider({ x0: Math.min(a[0], b[0]), y0: G, z0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: G + 0.9, z1: Math.max(a[1], b[1]), on: true, tag: 'stall' });
    }
    if (out.stalls.length) {
      const ms = Bs.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 0, specular: 0 })); ms.castShadow = false; ms.receiveShadow = true; scene.add(ms);
      // étal Sculta (bâche inclinée, montants fins, cageots) dès que le mobilier est chargé ; LOD lointain « etal_l »
      if (LY.Glb && LY.Glb.promise) LY.Glb.promise.then(() => { const Gb = LY.Glb, n = Gb.ready && Gb.prop && Gb.prop('etal'); if (!n) return; scene.add(out.etals = Gb.place(n, etals, { lo: Gb.prop('etal_l') })); ms.visible = false; }).catch(() => {});
    }
    if (out.stalls.length) { const m = B.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 0, specular: 0 })); m.castShadow = false; m.receiveShadow = true; scene.add(m); }
    // foule : promeneurs sur les allées (4 tronçons autour de la fontaine) + clients devant les étals
    const list = []; const nw = [6, 12, 20, 30][lod], ns = [2, 5, 9, 14][lod];
    const seg = [[cx - 24, cz, cx - 8, cz], [cx + 8, cz, cx + 24, cz], [cx, cz - 24, cx, cz - 8], [cx, cz + 8, cx, cz + 24]];
    for (let i = 0; i < nw; i++) {
      const sg = seg[i % 4], lat = (hash(i, 9, 10) - 0.5) * 1.5, ew = i % 4 < 2;
      list.push({ ax: sg[0] + (ew ? 0 : lat), az: sg[1] + (ew ? lat : 0), bx: sg[2] + (ew ? 0 : lat), bz: sg[3] + (ew ? lat : 0), y: G + 0.03, sp: 0.55 + hash(i, 3, 11) * 0.6, ph: hash(i, 4, 12) * 2, seed: 100 + i, walk: true });
    }
    for (let i = 0; i < Math.min(ns, out.stalls.length); i++) {
      const s = out.stalls[(i * 3) % out.stalls.length], off = (hash(i, 5, 13) - 0.5) * 2.4, rx = -s.fz, rz = s.fx;
      list.push({ ax: s.x + rx * off + s.fx * 1.35, az: s.z + rz * off + s.fz * 1.35, y: G + 0.03, ang: Math.atan2(-s.fx, -s.fz), seed: 300 + i, walk: false });
    }
    out.crowd = out.stalls.length ? LY.makeCrowd(scene, list) : null;
    // interaction : l’étal le plus proche
    let near = null;
    const lbl = (s) => EN() ? KINDS[s.kind][1] + ' stall — ' + OWNER_EN[s.owner] : 'Étal de ' + KINDS[s.kind][0].toLowerCase() + ' — ' + OWNER[s.owner];
    W.interactions.push({
      get x() { return near ? near.x + near.fx * 1.4 : 1e6; }, get z() { return near ? near.z + near.fz * 1.4 : 1e6; }, y: G, r: 2.2,
      get label() { return near ? (EN() ? 'Browse · ' : 'Regarder · ') + lbl(near) : ''; },
      when: () => !!near && !P.room && !P.ship && !P.ly10,
      act() { if (near && LY.game) LY.game.toast(lbl(near) + (EN() ? '. Fresh every morning at Mirabelle Market.' : '. Frais chaque matin au marché de la Mirabelle.'), 3.5); }
    });
    out.update = (dt, T) => {
      const dx = P.pos.x - cx, dz = P.pos.z - cz, d2 = dx * dx + dz * dz, h = getHour ? getHour() : 12;
      out.active = d2 < 140 * 140 && !P.room;
      if (out.etals) out.etals.visible = d2 < 500 * 500;
      if (out.crowd) { out.crowd.root.visible = out.active && h >= 7.5 && h < 20; if (out.crowd.root.visible) out.crowd.update(T); }
      near = null;
      if (out.active && d2 < 30 * 30) { let bd = 3.2; for (const s of out.stalls) { const d = Math.hypot(P.pos.x - (s.x + s.fx * 1.4), P.pos.z - (s.z + s.fz * 1.4)); if (d < bd) { bd = d; near = s; } } }
    };
    out.marks = () => out.stalls.length ? [{ x: cx, z: cz, col: '#f2c14e', lbl: '✿' }] : [];
    out.name = () => EN() ? 'Mirabelle Market' : 'Marché de la Mirabelle';
    return out;
  };
})();
