/* LY10 — réalité augmentée (18 bis) : repères flottants sur les lieux, les personnes et les missions proches.
   Touche G / bouton tactile. Étiquettes HTML projetées, réutilisées (aucune géométrie ajoutée). */
(function () {
  'use strict';
  const FR = !/^en/i.test((navigator.language || 'fr'));
  const T = FR
    ? { on: 'Réalité augmentée activée — G pour couper.', onT: 'Réalité augmentée activée.', off: 'Réalité augmentée coupée.', apt: 'Appartement', garage: 'Garage', bar: 'Bar', shop: 'Boutique', hotel: 'Hôtel', mission: 'Mission', goal: 'Objectif', person: 'Passant', label: 'Réalité augmentée' }
    : { on: 'Augmented reality on — G to turn off.', onT: 'Augmented reality on.', off: 'Augmented reality off.', apt: 'Apartment', garage: 'Garage', bar: 'Bar', shop: 'Shop', hotel: 'Hotel', mission: 'Mission', goal: 'Objective', person: 'Passer-by', label: 'Augmented reality' };
  const COL = { place: '#ff9a3c', mission: '#ffc86b', person: '#ff4fd8' };
  const MAX = 12;

  LY.makeAR = function (ctx) {
    const { camera, P, W, getMis, getLife, toast, isTouch } = ctx;
    const layer = document.createElement('div'); layer.id = 'arLayer'; document.body.appendChild(layer);
    const pool = [];
    const v3 = new THREE.Vector3();
    const A = { on: false, T };
    let list = [], tick = 0;

    function gather() {
      const out = [], mis = getMis(), life = getLife();
      const add = (kind, name, x, y, z, rng, sub) => { const d = Math.hypot(x - P.pos.x, z - P.pos.z); if (d < rng) out.push({ kind, name, x, y, z, d, sub }); };
      add('place', T.apt, W.apt.doorX, 3.4, W.apt.z1 + 0.3, 150);
      add('place', T.garage, (W.garage.x0 + W.garage.x1) / 2, 4, W.garage.z1, 150);
      add('place', T.bar, W.bar.doorX, 3.4, W.bar.z1 + 0.3, 150);
      for (const R of W.rooms) if ((R.id === 'shop' || R.id === 'hotel') && R.doorX != null) add('place', T[R.id], R.doorX, 3.4, R.z1 + 0.3, 150);
      if (mis) {
        for (const k of mis.marks()) add('mission', k.lbl === '!' ? T.goal : T.mission, k.x, 4.2, k.z, 900);
        for (const id in mis.npcs) { const n = mis.npcs[id]; if (!n.ship && n.c && n.c.root.visible !== false) add('person', n.name, n.x, 2.6, n.z, 60); }
      }
      if (life) {
        const ps = life.peds.filter((p) => p.c.root.visible !== false).map((p) => ({ p, d: Math.hypot(p.pos.x - P.pos.x, p.pos.z - P.pos.z) })).filter((o) => o.d < 28).sort((a, b) => a.d - b.d).slice(0, 3);
        for (const o of ps) add('person', T.person, o.p.pos.x, 2.3, o.p.pos.z, 28);
      }
      out.sort((a, b) => a.d - b.d);
      return out.slice(0, MAX);
    }

    A.toggle = function (force) {
      A.on = force === undefined ? !A.on : !!force;
      document.body.classList.toggle('ar', A.on);
      layer.style.display = A.on ? 'block' : 'none';
      if (!A.on) list = [];
      toast(A.on ? (isTouch ? T.onT : T.on) : T.off, 1.8);
    };
    layer.style.display = 'none';

    A.update = function (dt) {
      if (!A.on) return;
      if (P.ly10 || P.ship || P.room) { for (const e of pool) e.style.display = 'none'; return; }
      tick -= dt; if (tick <= 0) { tick = 0.25; list = gather(); }
      const w = innerWidth, h = innerHeight; let n = 0;
      for (const it of list) {
        // les personnes bougent : on relit leur position au vol seulement pour les PNJ de mission (fixes) → suffisant
        v3.set(it.x, it.y, it.z).project(camera);
        if (v3.z > 1 || Math.abs(v3.x) > 1.02 || Math.abs(v3.y) > 1.02) continue;
        let e = pool[n]; if (!e) { e = pool[n] = document.createElement('div'); e.className = 'arTag'; e.innerHTML = '<b></b><i></i>'; layer.appendChild(e); }
        if (e._k !== it.kind) { e._k = it.kind; e.style.setProperty('--c', COL[it.kind]); }
        if (e._n !== it.name) { e._n = it.name; e.firstChild.textContent = it.name; }
        const dm = Math.round(it.d) + ' m'; if (e._d !== dm) { e._d = dm; e.lastChild.textContent = dm; }
        e.style.display = 'block';
        e.style.transform = 'translate(' + Math.round((v3.x * 0.5 + 0.5) * w) + 'px,' + Math.round((-v3.y * 0.5 + 0.5) * h) + 'px)';
        e.style.opacity = Math.max(0.35, 1 - it.d / (it.kind === 'mission' ? 900 : 160));
        n++;
      }
      for (let i = n; i < pool.length; i++) pool[i].style.display = 'none';
      A.shown = n;
    };
    return A;
  };
})();
