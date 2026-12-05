/* LY10 — niveau de recherche : étoiles, agents à pied, zone de recherche, arrestation. */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  let ctx = null, hud = null, level = 0, lastSeen = null, unseen = 0, catchT = 0, busy = false;
  const agents = [];
  const LOOK = { top: { id: 't_long', col: 0x3a1418 }, bottom: { id: 'b_jean', col: 0x2a1a16 }, shoes: { id: 's_boot', col: 0x1e1612 }, jacket: { id: 'j_bomber', col: 0x3a1418 }, hat: { id: 'h_cap', col: 0xe8a25a } };

  function blocked(x, z, y) {
    for (const b of ctx.W.near(x, z, 1)) {
      if (!b.on || b.tag === 'npc' || b.y1 <= y + 0.4 || b.y0 >= y + 1.6) continue;
      if (x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3) return true;
    }
    return false;
  }
  function ground(x, z, y) {
    let g = z < ctx.W.quayZ + 0.6 ? 0.01 : -50;
    for (const b of ctx.W.near(x, z, 0.5)) {
      if (!b.on || b.y1 > y + 0.4) continue;
      if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) g = Math.max(g, b.y1);
    }
    return g;
  }

  function spawn() {
    const P = ctx.P, c = LY.makeCharacter({ ped: true, top: 0x3a1418, pants: 0x2a1a16, skin: LY.pick([0xb07a50, 0x8a5a3a, 0xd9a07a, 0x6a4028]), hair: 0x1e120c, shadow: false });
    LY.outfit.dress(c, LOOK);
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xff3a1a }));
    light.position.set(0.2, 1.42, 0.1); c.root.add(light);
    let x = P.pos.x, z = P.pos.z, y = 0.01;
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2, d = 26 + Math.random() * 14;
      const tx = P.pos.x + Math.sin(a) * d, tz = P.pos.z + Math.cos(a) * d;
      if (ctx.W.roomAt(tx, tz) || tz > ctx.W.quayZ + 0.4) continue;
      if (!blocked(tx, tz, 0.01)) { x = tx; z = tz; y = ground(tx, tz, 1.5); break; }
    }
    c.root.position.set(x, y, z); ctx.scene.add(c.root);
    agents.push({ c, light, t: Math.random() * 3, stuck: 0 });
  }
  function despawn(a) { ctx.scene.remove(a.c.root); }

  function render() {
    if (!hud) return;
    hud.innerHTML = level ? '★'.repeat(level) + '<i>' + '★'.repeat(5 - level) + '</i>' : '';
    hud.classList.toggle('on', level > 0);
  }
  function setLevel(n) {
    level = Math.max(0, Math.min(5, n));
    while (agents.length > (level ? level + 1 : 0)) despawn(agents.pop());
    while (agents.length < (level ? level + 1 : 0)) spawn();
    render();
  }

  function arrest() {
    busy = true;
    const G = ctx.game, stars = level, fine = Math.min(ctx.mis.credits, 50 * stars);
    G.fade(() => {
      ctx.mis.pay(-fine);
      const n = LY.outfit.confiscate();
      W.clear();
      const P = ctx.P; if (P.room) { /* sortie du bâtiment déjà gérée par le monde */ }
      busy = false;
      G.toast('Arrêté·e ! Amende : ' + fine + ' ₡' + (n ? ' · ' + n + (n > 1 ? ' vêtements volés confisqués' : ' vêtement volé confisqué') : '') + '.', 5);
    });
    ctx.game.say('Agent de police', 'On se calme. Vous venez avec moi.');
  }

  const W = (LY.wanted = {
    agents,
    get level() { return level; },
    get zone() { return level && lastSeen ? { x: lastSeen.x, z: lastSeen.z, r: 10 + unseen * 0.9 } : null; },
    init(c) { ctx = c; hud = document.getElementById('wanted'); render(); },
    report(stars, x, z) {
      if (!ctx) return;
      lastSeen = { x, z }; unseen = 0;
      setLevel(Math.max(level, 0) + stars);
      if (LY.sfx) LY.sfx('siren');
    },
    clear() { lastSeen = null; unseen = 0; catchT = 0; setLevel(0); },
    update(dt, t) {
      if (!ctx || !level) return;
      const P = ctx.P, drive = ctx.getDrive(), hx = P.pos.x, hz = P.pos.z;
      let seen = false;
      for (const a of agents) {
        const r = a.c.root, dx = hx - r.position.x, dz = hz - r.position.z, d = Math.hypot(dx, dz);
        a.t += dt;
        a.light.material.color.setHex(Math.floor(a.t * 5) % 2 ? 0xff3a1a : 0xffb000);
        if (d < 25 && Math.abs(P.pos.y - r.position.y) < 3) seen = true;
        // poursuite : vers le joueur si vu, sinon vers la dernière position connue
        const tx = d < 25 ? hx : (lastSeen ? lastSeen.x : hx), tz = d < 25 ? hz : (lastSeen ? lastSeen.z : hz);
        const base = Math.atan2(tx - r.position.x, tz - r.position.z), td = Math.hypot(tx - r.position.x, tz - r.position.z);
        let moving = false;
        if (td > 1.0) {
          const sp = (drive ? 7.5 : 5.8) * dt;
          for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
            const ang = base + off, nx = r.position.x + Math.sin(ang) * sp, nz = r.position.z + Math.cos(ang) * sp;
            if (!blocked(nx, nz, r.position.y)) {
              r.position.x = nx; r.position.z = nz; r.rotation.y = ang; moving = true; break;
            }
          }
          if (!moving) { a.stuck += dt; if (a.stuck > 4 && d > 15) { despawn(a); agents.splice(agents.indexOf(a), 1); spawn(); return; } }
          else a.stuck = 0;
          const g = ground(r.position.x, r.position.z, r.position.y + 0.5);
          r.position.y += (Math.max(g, r.position.y - 0.4) - r.position.y) * Math.min(1, dt * 12);
        } else r.rotation.y = base;
        LY.animate(a.c, dt, moving ? 'move' : 'idle', moving ? 5.8 : 0, t || 0);
      }
      if (seen) { lastSeen = { x: hx, z: hz }; unseen = 0; } else {
        unseen += dt;
        if (unseen > 20) { unseen = 0; setLevel(level - 1); if (!level) { ctx.game.toast('La police a perdu ta trace.', 3); lastSeen = null; } }
      }
      // arrestation (à pied uniquement)
      const close = !drive && !busy && agents.some((a) => Math.hypot(hx - a.c.root.position.x, hz - a.c.root.position.z) < 1.2 && Math.abs(P.pos.y - a.c.root.position.y) < 1);
      catchT = close ? catchT + dt : Math.max(0, catchT - dt * 2);
      if (catchT > 1.5) { catchT = 0; arrest(); }
    }
  });
})();
