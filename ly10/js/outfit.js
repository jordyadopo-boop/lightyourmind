/* LY10 — tenues du joueur : garde-robe, boutique, cabine d'essayage, armoires (vol). */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  const KEY = 'ly10.outfit.v1';
  const SLOTS = [['top', 'Haut'], ['bottom', 'Bas'], ['shoes', 'Chaussures'], ['jacket', 'Veste'], ['hat', 'Couvre-chef'], ['glasses', 'Lunettes'], ['chain', 'Bijou'], ['watch', 'Montre']];
  const SLOT_NAME = Object.fromEntries(SLOTS);
  const OPTIONAL = { jacket: 1, hat: 1, glasses: 1, chain: 1, watch: 1 };
  const ACC_SLOTS = ['glasses', 'chain', 'watch'];
  // palette chaude uniquement
  const COLORS = [0xc94f2c, 0xe8a25a, 0xf4e2c8, 0x2a1a16, 0x7a2a4a, 0xb8473a, 0xffc86b, 0x5a3a26, 0xff4fd8, 0x8a5a2a, 0x5a6a2a];
  const ITEMS = [
    { id: 't_tee', slot: 'top', name: 'T-shirt coton', price: 25, col: 0xc94f2c, sleeve: 0.34 },
    { id: 't_long', slot: 'top', name: 'Pull fin', price: 45, col: 0xe8a25a, sleeve: 0.71 },
    { id: 't_print', slot: 'top', name: 'T-shirt imprimé', price: 35, col: 0x7a2a4a, sleeve: 0.34, print: 1 },
    { id: 't_shirt', slot: 'top', name: 'Chemise lin', price: 60, col: 0xf4e2c8, sleeve: 0.71 },
    { id: 'b_jean', slot: 'bottom', name: 'Pantalon droit', price: 50, col: 0x2a1a16, leg: 0 },
    { id: 'b_short', slot: 'bottom', name: 'Short', price: 30, col: 0x8a5a2a, leg: 0.52 },
    { id: 'b_cargo', slot: 'bottom', name: 'Cargo', price: 55, col: 0x5a6a2a, leg: 0 },
    { id: 's_snk', slot: 'shoes', name: 'Baskets', price: 60, col: 0xf4e2c8 },
    { id: 's_boot', slot: 'shoes', name: 'Bottines', price: 85, col: 0x5a3a26 },
    { id: 's_mocas', slot: 'shoes', name: 'Mocassins', price: 70, col: 0x2a1a16 },
    { id: 'j_bomber', slot: 'jacket', name: 'Blouson', price: 120, col: 0xb8473a },
    { id: 'j_leather', slot: 'jacket', name: 'Veste cuir', price: 180, col: 0x2a1a16 },
    { id: 'j_blazer', slot: 'jacket', name: 'Blazer', price: 150, col: 0xe8a25a },
    { id: 'h_cap', slot: 'hat', name: 'Casquette', price: 25, col: 0xc94f2c },
    { id: 'h_beanie', slot: 'hat', name: 'Bonnet', price: 20, col: 0x7a2a4a },
    { id: 'h_fedora', slot: 'hat', name: 'Feutre', price: 65, col: 0x5a3a26 },
    { id: 'g_sun', slot: 'glasses', name: 'Lunettes de soleil', price: 40, col: 0x2a1a16 },
    { id: 'g_round', slot: 'glasses', name: 'Lunettes rondes', price: 35, col: 0xffc86b },
    { id: 'a_chain', slot: 'chain', name: 'Chaîne dorée', price: 90, col: 0xffc86b },
    { id: 'w_watch', slot: 'watch', name: 'Montre', price: 110, col: 0xffc86b },
    // récompenses uniques des missions secondaires (étape 12 quinquies) : jamais en boutique
    { id: 'h_beret', slot: 'hat', name: 'Béret de la Terrasse', price: 300, col: 0x7a2a4a, sec: 1 },
    { id: 't_sana', slot: 'top', name: 'Blouse de Sana', price: 300, col: 0xf4e2c8, sleeve: 0.71, sec: 1 },
    { id: 'w_echo', slot: 'watch', name: 'Montre d’Écho', price: 300, col: 0xff9a3c, sec: 1 },
    // tenues rares : débloquées par le niveau (progression)
    { id: 'r_ardent', slot: 'jacket', name: 'Manteau Ardent', price: 420, col: 0xff7a3c, rare: 1, lvl: 3 },
    { id: 'r_veilleur', slot: 'top', name: 'Haut Veilleur', price: 260, col: 0xff4fd8, sleeve: 0.71, print: 1, rare: 1, lvl: 4 },
    { id: 'r_sel', slot: 'shoes', name: 'Bottes du Sel', price: 300, col: 0xe8c9a0, rare: 1, lvl: 5 },
    { id: 'r_failles', slot: 'chain', name: 'Collier des Failles', price: 500, col: 0xff9a3c, rare: 1, lvl: 6 }
  ];
  const lvlOk = (it) => !it.rare || !LY.prog || LY.prog.level() >= it.lvl;
  const BY = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
  const START = { top: { id: 't_tee', col: 0xf4e2c8 }, bottom: { id: 'b_jean', col: 0x2a201c }, shoes: { id: 's_snk', col: 0xe8dccb }, jacket: { id: 'j_bomber', col: 0x5a6a2a } };
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function fresh() {
    const owned = {}; for (const s in START) owned[START[s].id] = { stolen: false };
    return { owned, look: clone(START), saved: [null, null, null, null], taken: {}, flags: {} };
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.owned && s.look) {
        const f = fresh(); Object.assign(f, s);
        for (const k in f.look) if (!BY[f.look[k].id]) delete f.look[k];
        for (const k of ['top', 'bottom', 'shoes']) if (!f.look[k]) f.look[k] = clone(START[k]);
        return f;
      }
    } catch (e) { /* stockage indisponible */ }
    return fresh();
  }
  const st = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } }

  /* ---------- Habillage ---------- */
  const matCache = {};
  const lam = (h) => matCache[h] || (matCache[h] = new THREE.MeshLambertMaterial({ color: h }));
  const phong = (h, shine) => new THREE.MeshPhongMaterial({ color: h, shininess: shine || 30, specular: 0x3a2a1a });
  const box = (w, h, d, x, y, z, m) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return new THREE.Mesh(g, m); };
  const cyl = (rt, rb, h, x, y, z, m, seg) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg || 14); g.translate(x, y, z); return new THREE.Mesh(g, m); };

  // pièces d'accessoires, en coordonnées « tête » : origine au sommet du crâne / milieu des yeux
  function hatMeshes(id, col, s) {
    const m = lam(col), out = [];
    if (id === 'h_cap') {
      out.push(cyl(0.112 * s, 0.118 * s, 0.075 * s, 0, -0.025 * s, -0.005 * s, m));
      out.push(box(0.17 * s, 0.014 * s, 0.11 * s, 0, -0.06 * s, 0.13 * s, m));
      out.push(box(0.03 * s, 0.02 * s, 0.03 * s, 0, 0.018 * s, -0.005 * s, lam(0x2a1a16)));
    } else if (id === 'h_beanie') {
      out.push(cyl(0.1 * s, 0.12 * s, 0.11 * s, 0, -0.035 * s, -0.01 * s, m));
      out.push(cyl(0.122 * s, 0.122 * s, 0.035 * s, 0, -0.085 * s, -0.01 * s, lam(new THREE.Color(col).multiplyScalar(0.8).getHex())));
    } else if (id === 'h_beret') {
      out.push(cyl(0.135 * s, 0.118 * s, 0.035 * s, 0.012 * s, -0.035 * s, -0.01 * s, m, 18));
      out.push(cyl(0.012 * s, 0.012 * s, 0.025 * s, 0.012 * s, -0.005 * s, -0.01 * s, m, 6));
    } else if (id === 'h_fedora') {
      out.push(cyl(0.095 * s, 0.11 * s, 0.11 * s, 0, 0.0, -0.01 * s, m));
      out.push(cyl(0.112 * s, 0.112 * s, 0.025 * s, 0, -0.045 * s, -0.01 * s, lam(0x2a1a16)));
      out.push(cyl(0.2 * s, 0.2 * s, 0.012 * s, 0, -0.06 * s, -0.01 * s, m, 20));
    }
    return out;
  }
  function glassesMeshes(id, col, s) {
    const fr = phong(col, 60), ln = new THREE.MeshPhongMaterial({ color: id === 'g_sun' ? 0x1a0f0a : 0xf4e2c8, shininess: 90, transparent: id !== 'g_sun', opacity: 0.35 });
    const out = [], lw = (id === 'g_sun' ? 0.05 : 0.04) * s, lh = (id === 'g_sun' ? 0.032 : 0.036) * s;
    for (const sx of [-1, 1]) {
      out.push(box(lw, lh, 0.006 * s, sx * 0.034 * s, 0, 0.004 * s, ln));
      out.push(box(lw + 0.008 * s, 0.006 * s, 0.01 * s, sx * 0.034 * s, lh / 2, 0.004 * s, fr));
      out.push(box(0.006 * s, 0.006 * s, 0.11 * s, sx * 0.066 * s, 0.006 * s, -0.05 * s, fr));
    }
    out.push(box(0.02 * s, 0.006 * s, 0.008 * s, 0, 0.008 * s, 0.004 * s, fr));
    return out;
  }
  function ring(r, t, m) { return new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 20), m); }

  const BONE_POS = {
    m: { Head: [0, 1.60, -0.017], neck_01: [0, 1.52, -0.041], lowerarm_l: [0.463, 1.455, -0.06], top: 1.81, eyeY: 1.70, eyeZ: 0.098 },
    f: { Head: [0, 1.55, -0.011], neck_01: [0, 1.485, -0.041], lowerarm_l: [0.42, 1.418, -0.05], top: 1.77, eyeY: 1.66, eyeZ: 0.092 }
  };
  function clearAcc(c) { (c._acc || []).forEach((m) => { if (m.parent) m.parent.remove(m); }); c._acc = []; }

  function gltfAcc(c, look) {
    const G = c.gltf, sk = G.body.skeleton, B = BONE_POS[c.opts.female ? 'f' : 'm'];
    const att = (boneName, meshes, x, y, z, rot) => {
      const bi = sk.bones.findIndex((b) => b.name === boneName); if (bi < 0) return;
      const grp = new THREE.Group(); meshes.forEach((m) => grp.add(m));
      grp.position.set(x, y, z); if (rot) grp.rotation.set(rot[0], rot[1], rot[2]);
      const A = G.viv && G.viv.ancre(boneName, B[boneName]);
      if (A) { grp.position.add(A.decal); A.g.add(grp); c._acc.push(grp); return; } // nouveau maillage : suit l'os équivalent
      grp.updateMatrix();
      grp.matrixAutoUpdate = false; grp.matrix.multiplyMatrices(sk.boneInverses[bi], grp.matrix);
      sk.bones[bi].add(grp); c._acc.push(grp);
    };
    const s = c.opts.female ? 0.96 : 1;
    if (look.hat) att('Head', hatMeshes(look.hat.id, look.hat.col, s), 0, B.top - 0.01, B.Head[2] + 0.005);
    if (look.glasses) att('Head', glassesMeshes(look.glasses.id, look.glasses.col, s), 0, B.eyeY, B.eyeZ + 0.012);
    if (look.chain) att('neck_01', [ring(0.072 * s, 0.006, phong(look.chain.col, 80))], 0, B.neck_01[1] - 0.06, B.neck_01[2] + 0.035, [Math.PI / 2 - 0.5, 0, 0]);
    if (look.watch) {
      const g = [ring(0.032 * s, 0.009, lam(0x2a1a16)), cyl(0.014, 0.014, 0.008, 0, 0.034 * s, 0, phong(look.watch.col, 80), 10)];
      att('lowerarm_l', g, B.lowerarm_l[0] + 0.2 * s, B.lowerarm_l[1], B.lowerarm_l[2], [0, Math.PI / 2, 0]);
    }
  }

  function procAcc(c, look) {
    const add = (parent, meshes, x, y, z, rot) => {
      const g = new THREE.Group(); meshes.forEach((m) => g.add(m)); g.position.set(x, y, z);
      if (rot) g.rotation.set(rot[0], rot[1], rot[2]); parent.add(g); c._acc.push(g);
    };
    if (look.hat) add(c.head, hatMeshes(look.hat.id, look.hat.col, 1.25), 0, 0.31, 0);
    if (look.glasses) add(c.head, glassesMeshes(look.glasses.id, look.glasses.col, 1.25), 0, 0.17, 0.15);
    if (look.chain) add(c.torso, [ring(0.1, 0.008, phong(look.chain.col, 80))], 0, 0.5, 0.06, [Math.PI / 2 - 0.35, 0, 0]);
    if (look.watch) add(c.armL.e, [box(0.12, 0.035, 0.13, 0, 0, 0, lam(0x2a1a16)), box(0.03, 0.02, 0.03, -0.06, 0, 0, phong(look.watch.col, 80))], 0, -0.24, 0);
  }

  const dressed = [];
  function dress(c, look) {
    look = look || c._look; if (!look) return;
    if (!c._look) dressed.push(c);
    c._look = look;
    const top = look.top, bot = look.bottom, sh = look.shoes, jk = look.jacket;
    const ti = BY[top.id], bi = BY[bot.id];
    clearAcc(c);
    if (c.gltf) {
      const u = c.gltf.mat.userData.u;
      u.uTop.value.setHex(top.col); u.uPants.value.setHex(bot.col); u.uShoes.value.setHex(sh.col);
      u.uSleeve.value = jk ? Math.max(0.71, ti.sleeve) : ti.sleeve; u.uLeg.value = bi.leg || 0; u.uPrint.value = ti.print || 0;
      u.uBtn.value = /^t_(shirt|sana)$/.test(top.id) ? 1 : 0; u.uBelt.value = 1;
      u.uJk.value = jk ? 1 : 0; if (jk) u.uJacket.value.setHex(jk.col);
      c.opts.top = top.col;
      if (c.gltf.viv) { c.opts.pants = bot.col; const ST = { s_snk: [0, 0x1a1a1c], s_boot: [5, 0x1e1410], s_mocas: [3, 0x140c08] }[sh.id] || [0, 0x1a1a1c];
        c.gltf.viv.H.couleurs(jk ? jk.col : top.col, bot.col, { type: ST[0], col: sh.col, acc: ST[1] }); }
      gltfAcc(c, look);
      c._dressedG = c.gltf;
    } else {
      const tm = lam(top.col), jm = jk ? lam(jk.col) : tm, pm = lam(bot.col), skin = lam(c.opts.skin), shm = lam(sh.col);
      c.chest.material = jm; c.collar.material = tm;
      const longS = jk || ti.sleeve > 0.5;
      [c.armL, c.armR].forEach((a) => { a.s.children[0].material = jm; a.e.children[0].material = longS ? jm : skin; });
      const shorts = (bi.leg || 0) > 0.3;
      [c.legL, c.legR].forEach((l) => { l.t.children[0].material = pm; l.k.children[0].material = shorts ? skin : pm; l.k.children[1].material = shm; });
      c.hips.children[0].material = pm;
      procAcc(c, look);
      c._dressedG = null;
    }
  }

  /* ---------- État de jeu ---------- */
  let ctx = null, hero = null, panel = null, mode = null, opt = {}, tab = 'top', saveMode = false;
  let preview = null; // { slot, id, col } essayé sans être porté
  const basket = []; // { id, col, prev } : porté, pas encore payé
  let prevRoom = null, snap = false;
  const curLook = () => {
    const l = clone(st.look);
    if (preview) l[preview.slot] = { id: preview.id, col: preview.col };
    return l;
  };
  const redress = () => { if (hero) dress(hero, curLook()); };
  const credits = () => (ctx && ctx.mis ? ctx.mis.credits : 0);
  const inBasket = (id) => basket.find((b) => b.id === id);

  function wear(id, col) {
    const it = BY[id]; st.look[it.slot] = { id, col: col == null ? (st.look[it.slot] && st.look[it.slot].id === id ? st.look[it.slot].col : it.col) : col };
    save(); redress();
  }
  function addBasket(id, col) {
    const it = BY[id];
    const old = basket.findIndex((b) => BY[b.id].slot === it.slot);
    let prev = st.look[it.slot] ? clone(st.look[it.slot]) : null;
    if (old >= 0) { prev = basket[old].prev; basket.splice(old, 1); }
    basket.push({ id, col, prev });
    st.look[it.slot] = { id, col }; preview = null; redress();
  }
  function removeBasket(i) {
    const b = basket[i], it = BY[b.id];
    if (b.prev) st.look[it.slot] = b.prev; else delete st.look[it.slot];
    basket.splice(i, 1); save(); redress();
  }
  const total = () => basket.reduce((s, b) => s + BY[b.id].price, 0);
  function own(id, stolen) { st.owned[id] = { stolen: !!stolen || (st.owned[id] && st.owned[id].stolen) || false }; }

  /* ---------- Panneau ---------- */
  function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function build() {
    panel = el('div', ''); panel.id = 'outfit';
    panel.innerHTML = '<div class="ofHead"><div><span id="ofKind"></span><b id="ofTitle"></b></div><em id="ofCr"></em><button id="ofX" aria-label="Fermer">✕</button></div>' +
      '<div id="ofTabs"></div><div id="ofGrid"></div><div id="ofCols"></div><div id="ofInfo"></div><div id="ofFoot"></div>';
    document.body.appendChild(panel);
    panel.addEventListener('pointerdown', (e) => e.stopPropagation());
    panel.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    panel.querySelector('#ofX').addEventListener('click', () => O.close());
  }
  function btn(txt, fn, cls) { const b = el('button', cls || '', txt); b.addEventListener('click', (e) => { e.stopPropagation(); LY.sfx && LY.sfx('ui'); fn(); }); return b; }

  function itemsFor() {
    let list;
    if (mode === 'wardrobe') list = ITEMS.filter((i) => st.owned[i.id]);
    else if (mode === 'chest') list = (opt.items || []).map((id) => BY[id]).filter(Boolean);
    else list = ITEMS.filter((i) => !i.sec || st.owned[i.id]);
    if (mode !== 'chest') {
      const cat = tab === 'acc' ? ACC_SLOTS : [tab];
      list = list.filter((i) => cat.includes(i.slot));
    }
    return list;
  }

  function render() {
    if (!panel) return;
    const q = (s) => panel.querySelector(s);
    const KIND = { wardrobe: 'Garde-robe', shop: 'Boutique', cabin: 'Cabine d’essayage', chest: 'Armoire' };
    q('#ofKind').textContent = KIND[mode];
    q('#ofTitle').textContent = mode === 'chest' ? (opt.owner ? 'Chez ' + opt.owner : 'Armoire') : mode === 'wardrobe' ? 'Tes vêtements' : 'Atelier Braise';
    q('#ofCr').textContent = credits() + ' ₡';
    // onglets
    const tabs = q('#ofTabs'); tabs.innerHTML = '';
    if (mode !== 'chest') {
      const T = mode === 'shop' && opt.cat === 'acc' ? [['hat', 'Couvre-chef'], ['acc', 'Accessoires']] :
        [['top', 'Haut'], ['bottom', 'Bas'], ['shoes', 'Chaussures'], ['jacket', 'Veste'], ['hat', 'Couvre-chef'], ['acc', 'Accessoires']];
      for (const [k, n] of T) tabs.appendChild(btn(n, () => { tab = k; preview = null; redress(); render(); }, 'ofTab' + (tab === k ? ' on' : '')));
    }
    // grille
    const grid = q('#ofGrid'); grid.innerHTML = '';
    const list = itemsFor();
    if (!list.length) grid.appendChild(el('p', 'ofEmpty', mode === 'chest' ? 'L’armoire est vide.' : 'Rien ici pour l’instant.'));
    const taken = st.taken[opt.id] || [];
    for (const it of list) {
      const worn = st.look[it.slot] && st.look[it.slot].id === it.id, pv = preview && preview.id === it.id;
      const owned = !!st.owned[it.id], gone = mode === 'chest' && taken.includes(it.id);
      const card = el('button', 'ofItem' + (worn ? ' worn' : '') + (pv ? ' pv' : '') + (gone ? ' gone' : ''));
      const sw = el('i'); sw.style.background = hex(worn ? st.look[it.slot].col : pv ? preview.col : it.col); card.appendChild(sw);
      card.appendChild(el('b', '', it.name));
      let sub = SLOT_NAME[it.slot];
      if (mode === 'shop' || mode === 'cabin') sub = inBasket(it.id) ? 'au panier' : owned ? 'à toi' : it.rare ? '★ ' + it.price + ' ₡ · niv. ' + it.lvl : it.price + ' ₡';
      else if (mode === 'chest') sub = gone ? 'pris' : owned ? 'déjà à toi' : 'à ' + (opt.owner || 'quelqu’un');
      else if (st.owned[it.id].stolen) sub += ' · volé';
      card.appendChild(el('small', '', sub));
      card.addEventListener('click', () => {
        LY.sfx && LY.sfx('ui');
        if (gone) return;
        if (mode === 'wardrobe') { if (worn && OPTIONAL[it.slot]) { delete st.look[it.slot]; save(); redress(); } else wear(it.id); }
        else if (worn && !pv) { preview = null; redress(); }
        else { preview = { slot: it.slot, id: it.id, col: pv ? preview.col : (worn ? st.look[it.slot].col : it.col) }; redress(); }
        render();
      });
      grid.appendChild(card);
    }
    // couleurs
    const cols = q('#ofCols'); cols.innerHTML = '';
    const target = preview || (mode === 'wardrobe' && st.look[tabSlot()] ? Object.assign({ slot: tabSlot() }, st.look[tabSlot()]) : null);
    if (target && mode !== 'chest') {
      cols.appendChild(el('span', '', 'Couleur'));
      for (const c of COLORS) {
        const s = el('button', 'ofSw' + (c === target.col ? ' on' : '')); s.style.background = hex(c);
        s.addEventListener('click', () => {
          if (preview) preview.col = c;
          else { st.look[target.slot].col = c; const b = inBasket(st.look[target.slot].id); if (b) b.col = c; save(); }
          redress(); render();
        });
        cols.appendChild(s);
      }
    }
    // infos + pied
    const info = q('#ofInfo'), foot = q('#ofFoot'); info.innerHTML = ''; foot.innerHTML = '';
    if (mode === 'shop' || mode === 'cabin') {
      if (preview) {
        const it = BY[preview.id];
        if (!st.owned[it.id] && !lvlOk(it)) foot.appendChild(btn('★ Rare — niveau ' + it.lvl + ' requis', () => { LY.game && LY.game.toast('Pièce rare : atteins le niveau ' + it.lvl + '.', 2); }, 'lock'));
        else if (!st.owned[it.id]) foot.appendChild(btn('Prendre — ' + it.price + ' ₡', () => { addBasket(preview.id, preview.col); render(); }, 'pri'));
        else foot.appendChild(btn('Porter (déjà à toi)', () => { wear(preview.id, preview.col); preview = null; render(); }, 'pri'));
        foot.appendChild(btn('Reposer', () => { preview = null; redress(); render(); }));
      }
      if (basket.length) {
        const ul = el('div', 'ofBasket'); ul.appendChild(el('span', '', 'Panier · ' + total() + ' ₡ — à payer en caisse'));
        basket.forEach((b, i) => { const x = btn(BY[b.id].name + ' ✕', () => { removeBasket(i); render(); }, 'ofChip'); ul.appendChild(x); });
        info.appendChild(ul);
      } else if (!preview) info.appendChild(el('p', 'ofHint', mode === 'cabin' ? 'Choisis une pièce pour l’essayer devant le miroir.' : 'Touche un article pour l’essayer. Tu le gardes sur toi jusqu’à la caisse.'));
    } else if (mode === 'chest') {
      info.appendChild(el('p', 'ofHint', preview ? (st.owned[preview.id] ? 'Tu as déjà cette pièce.' : 'Ce n’est pas à toi. Si quelqu’un te voit, c’est du vol.') : 'Touche un vêtement pour le regarder de plus près.'));
      if (preview && !st.owned[preview.id] && !taken.includes(preview.id)) foot.appendChild(btn('Prendre', () => steal(preview.id, preview.col), 'pri warn'));
    } else {
      const sl = tabSlot();
      if (OPTIONAL[sl] && st.look[sl]) foot.appendChild(btn('Retirer ' + SLOT_NAME[sl].toLowerCase(), () => { delete st.look[sl]; save(); redress(); render(); }));
      const row = el('div', 'ofSaved');
      row.appendChild(el('span', '', saveMode ? 'Enregistrer dans :' : 'Tenues :'));
      st.saved.forEach((s, i) => {
        row.appendChild(btn((s ? '★ ' : '') + 'Tenue ' + (i + 1), () => {
          if (saveMode) { st.saved[i] = clone(st.look); saveMode = false; save(); LY.game && LY.game.toast('Tenue ' + (i + 1) + ' enregistrée.'); }
          else if (s) { const l = clone(s); for (const k in l) if (!st.owned[l[k].id]) delete l[k]; for (const k of ['top', 'bottom', 'shoes']) if (!l[k]) l[k] = st.look[k]; st.look = l; save(); redress(); }
          else LY.game && LY.game.toast('Emplacement vide — touche « Enregistrer » d’abord.');
          render();
        }, 'ofChip' + (s ? ' full' : '') + (saveMode ? ' save' : '')));
      });
      row.appendChild(btn(saveMode ? 'Annuler' : 'Enregistrer', () => { saveMode = !saveMode; render(); }, 'ofChip' + (saveMode ? '' : ' pri')));
      info.appendChild(row);
    }
    foot.appendChild(btn('Fermer', () => O.close()));
  }
  const tabSlot = () => (tab === 'acc' ? (preview && ACC_SLOTS.includes(preview.slot) ? preview.slot : ACC_SLOTS.find((s) => st.look[s]) || 'glasses') : tab);

  function steal(id, col) {
    own(id, true); (st.taken[opt.id] = st.taken[opt.id] || []).push(id);
    st.look[BY[id].slot] = { id, col }; preview = null; save(); redress();
    const who = ctx.W.seen ? ctx.W.seen(ctx.P.pos.x, ctx.P.pos.z) : null;
    if (who) {
      LY.game.say(who, LY.pick(['Hé ! Repose ça tout de suite !', 'Au voleur ! J’appelle la police !', 'Mais… c’est à moi, ça !']));
      LY.wanted && LY.wanted.report(1, ctx.P.pos.x, ctx.P.pos.z);
      O.close();
    } else { LY.game.toast(BY[id].name + ' — dans ton sac. Personne n’a rien vu.'); render(); }
  }

  /* ---------- Caméra d'aperçu et miroir ---------- */
  let mirror = null;
  function setupMirror() {
    const M = ctx.W.mirror; if (!M) return;
    const rt = new THREE.WebGLRenderTarget(256, 448);
    rt.texture.encoding = ctx.renderer.outputEncoding;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const tex = rt.texture; tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1; tex.offset.x = 1;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(M.w, M.h), mat);
    mesh.position.set(M.x, M.y, M.z); mesh.rotation.y = Math.PI / 2; ctx.scene.add(mesh);
    const cam = new THREE.PerspectiveCamera(50, M.w / M.h, 0.05, 30);
    cam.rotation.y = -Math.PI / 2;
    mirror = { M, rt, mat, mesh, cam, k: 0, live: false };
  }
  function mirrorUpdate() {
    if (!mirror) return;
    const M = mirror.M, P = ctx.P, c = ctx.camera, G = LY.gfx;
    const want = ctx.W.roomAt(P.pos.x, P.pos.z) === M.room && Math.hypot(P.pos.x - M.x, P.pos.z - M.z) < 7 && c.position.x > M.x + 0.05;
    if (want !== mirror.live) {
      mirror.live = want; mirror.mat.map = want ? mirror.rt.texture : null;
      mirror.mat.color.setHex(want ? 0xfff3e6 : 0x8a6a5a); mirror.mat.needsUpdate = true;
    }
    if (!want || (mirror.k++ % (G.level === 'bas' ? 3 : G.level === 'moyen' ? 2 : 1))) return;
    const rw = G.level === 'bas' ? 128 : 256; // reflet allégé en graphismes bas
    if (mirror.rt.width !== rw) mirror.rt.setSize(rw, rw * 1.75);
    const vx = 2 * M.x - c.position.x, vy = c.position.y, vz = c.position.z, d = M.x - vx, n = Math.max(0.05, d - 0.02);
    const mc = mirror.cam; mc.position.set(vx, vy, vz); mc.updateMatrixWorld();
    const l = (M.z - M.w / 2 - vz) * n / d, r = (M.z + M.w / 2 - vz) * n / d, b = (M.y - M.h / 2 - vy) * n / d, t = (M.y + M.h / 2 - vy) * n / d;
    mc.near = n; mc.projectionMatrix.makePerspective(l, r, t, b, n, 30); mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
    const R = ctx.renderer, old = R.getRenderTarget(), sm = R.shadowMap.autoUpdate;
    mirror.mesh.visible = false; R.shadowMap.autoUpdate = false;
    R.setRenderTarget(mirror.rt); R.clear(); R.render(ctx.scene, mc); R.setRenderTarget(old);
    R.shadowMap.autoUpdate = sm; mirror.mesh.visible = true;
  }

  const tv = new THREE.Vector3();
  function camera(dt) {
    if (!mode) return false;
    const P = ctx.P, c = ctx.camera, k = snap ? 1 : 1 - Math.exp(-dt * 5); snap = false;
    let px, py, pz, lx, ly, lz;
    if (mode === 'cabin' && ctx.W.mirror) {
      const M = ctx.W.mirror;
      px = P.pos.x + 1.0; py = P.pos.y + 1.55; pz = P.pos.z + 0.55; lx = M.x; ly = P.pos.y + 1.2; lz = M.z;
    } else {
      const y = hero.root.rotation.y, fx = Math.sin(y), fz = Math.cos(y), D = 2.3;
      px = P.pos.x + fx * D; pz = P.pos.z + fz * D; py = P.pos.y + 1.35;
      lx = P.pos.x + fz * 0.62; lz = P.pos.z - fx * 0.62; ly = P.pos.y + 0.95;
    }
    c.position.lerp(tv.set(px, py, pz), k);
    c.lookAt(lx, ly, lz);
    return true;
  }

  /* ---------- API ---------- */
  const O = (LY.outfit = {
    ITEMS, SLOTS, COLORS, state: st, basket, dress,
    init(c) {
      ctx = c; hero = c.hero; dress(hero, curLook()); build(); setupMirror();
    },
    isOpen: () => !!mode,
    flag(k, v) { if (v === undefined) return st.flags[k]; st.flags[k] = v; save(); return v; },
    open(m, o) {
      snap = true;
      if (!ctx) return;
      mode = m; opt = o || {}; saveMode = false; preview = null;
      tab = opt.cat === 'acc' ? 'acc' : opt.cat || 'top';
      if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
      const P = ctx.P;
      if (m === 'cabin' && ctx.W.mirror) {
        const s = ctx.W.mirror.spot; P.pos.x = s.x; P.pos.z = s.z; hero.root.rotation.y = -Math.PI / 2;
      } else { // le héros se tourne vers la caméra
        hero.root.rotation.y = Math.atan2(ctx.camera.position.x - P.pos.x, ctx.camera.position.z - P.pos.z);
      }
      P.vel && P.vel.set(0, 0); P.speed = 0; P.dancing = false;
      panel.classList.add('on'); document.body.classList.add('ofOpen');
      if (m === 'chest' && opt.owner && ctx.W.seen) {
        const who = ctx.W.seen(P.pos.x, P.pos.z);
        if (who) LY.game.say(who, 'Euh… qu’est-ce que tu fais dans mes affaires ?');
      }
      render();
    },
    close() {
      if (!mode) return;
      if ((mode === 'shop' || mode === 'cabin') && basket.length) LY.game.toast('Panier : ' + total() + ' ₡ — passe en caisse avant de sortir.', 4);
      mode = null; preview = null; redress(); panel.classList.remove('on'); document.body.classList.remove('ofOpen');
      if (ctx.cam) ctx.cam.yaw = hero.root.rotation.y + Math.PI;
    },
    cashLabel: () => (basket.length ? 'Payer en caisse — ' + total() + ' ₡' : 'Caisse'),
    checkout() {
      if (!basket.length) { LY.game.say('Noé, caissier', LY.pick(['Bonjour ! Les cabines sont au fond à gauche.', 'Tout est fait main ici, à Solène.', 'Nouvelle collection « Coucher de soleil », sur le portant du fond.'])); return; }
      const sum = total();
      if (!ctx.mis.pay(-sum)) { LY.game.say('Noé, caissier', 'Il te manque ' + (sum - credits()) + ' ₡… Tu peux reposer un article.'); LY.sfx && LY.sfx('fail'); return; }
      for (const b of basket) own(b.id, false);
      basket.length = 0; save(); redress(); LY.sfx && LY.sfx('ui');
      LY.game.say('Noé, caissier', 'Et voilà, ' + sum + ' ₡. Ça te va super bien !');
    },
    shoplift() {
      if (!basket.length) return;
      for (const b of basket) own(b.id, true);
      const n = basket.length; basket.length = 0; save();
      if (ctx.W.shopAlarm) ctx.W.shopAlarm.t = 8;
      LY.sfx && LY.sfx('alarm');
      LY.game.say('Bastien, vigile', 'Hé ! Vous n’avez pas payé ! Arrêtez-vous !');
      LY.game.toast('Alarme ! ' + n + (n > 1 ? ' articles volés' : ' article volé') + ' — la police te cherche.', 4);
      LY.wanted && LY.wanted.report(2, ctx.P.pos.x, ctx.P.pos.z);
    },
    confiscate() {
      let n = 0;
      for (const id in st.owned) if (st.owned[id].stolen) { delete st.owned[id]; n++; }
      for (const s in st.look) if (!st.owned[st.look[s].id]) { if (OPTIONAL[s]) delete st.look[s]; else st.look[s] = clone(START[s]); own(START[s] ? START[s].id : '', false); }
      delete st.owned['']; basket.length = 0; save(); redress(); return n;
    },
    update(dt) {
      if (!ctx) return;
      const P = ctx.P, rid = P.room ? P.room.id : null;
      if (prevRoom === 'shop' && rid !== 'shop' && basket.length) O.shoplift();
      prevRoom = rid;
      for (const c of dressed) if (c.gltf && c._dressedG !== c.gltf) dress(c);
      if (mode) { // reste sur place pendant l'essayage
        if (panel && credits() + ' ₡' !== panel.querySelector('#ofCr').textContent) panel.querySelector('#ofCr').textContent = credits() + ' ₡';
      }
      mirrorUpdate();
    },
    camera,
    reset() { const f = fresh(); for (const k in st) delete st[k]; Object.assign(st, f); basket.length = 0; save(); redress(); }
  });
})();
