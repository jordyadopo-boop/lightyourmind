/* LY10 — Métro de Solène : 7 stations, 3 lignes (Ambre, Braise, Safran), noms inventés FR/EN.
   Entrées en kiosque sur les trottoirs (placées par recherche déterministe), station souterraine en « poche »
   (le sol implicite interdit toute vraie descente), rame animée, panneaux dynamiques, menu tactile.
   Aucun tirage dans LY.rand : tout est calculé / haché par position. */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  const EN = () => { try { return localStorage.getItem('ly10.lang') === 'en'; } catch (e) { return false; } };
  const STN = [
    ['Opaline-Centre', 'Opaline Centre', 4.2, -67], ['Brisemiel-Halles', 'Brisemiel Market', 4.2, -22], ['Fils-d’Or', 'Golden Thread', 94.2, -22],
    ['Forge-Braise', 'Emberforge', 94.2, -112], ['Mirabelle-Parc', 'Mirabelle Park', -85.8, -22], ['Marée-Dorée', 'Golden Tide', -40.8, 30], ['Gare de Solène', 'Solène Station', 94.2, -67]
  ];
  const LINES = [
    { id: 'ambre', fr: 'Ambre', en: 'Amber', col: '#ff9a3c', st: [5, 4, 1, 0] },
    { id: 'braise', fr: 'Braise', en: 'Ember', col: '#e0503a', st: [0, 1, 2, 6, 3] },
    { id: 'safran', fr: 'Safran', en: 'Saffron', col: '#f2c14e', st: [5, 1, 6] }
  ];
  const nm = (i) => EN() ? STN[i][1] : STN[i][0];
  const lname = (L) => EN() ? L.en : L.fr;
  const linesOf = (i) => LINES.filter((L) => L.st.includes(i));
  const CYCLE = 36;

  LY.METRO = { stations: STN, lines: LINES };

  LY.makeMetro = function (ctx) {
    const { scene, W, P, fade, toast, getHour } = ctx, lod = (LY.gfx && LY.gfx.lod) || 0, G = 0.16;
    const col = (h) => new THREE.Color(h);
    const out = { cur: 0, inside: false, entrances: [], rides: 0 };
    const XS = W.XS, ZS = W.ZS;
    const blocked = (x0, z0, x1, z1) => {
      for (const c of W.colliders) if (c.on !== false && c.y0 < 2.5 && c.y1 > 0.3 && x1 > c.x0 - 0.5 && x0 < c.x1 + 0.5 && z1 > c.z0 - 0.5 && z0 < c.z1 + 0.5) return true;
      return false;
    };

    /* ---------- textures ---------- */
    const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    function roundelTex() {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      g.fillStyle = '#e8a040'; g.beginPath(); g.arc(64, 64, 62, 0, 6.283); g.fill(); g.fillStyle = '#3a1c0e'; g.beginPath(); g.arc(64, 64, 50, 0, 6.283); g.fill();
      g.fillStyle = '#ffe2b0'; g.font = '800 74px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', 64, 68);
      const t = new THREE.CanvasTexture(c); return t;
    }
    function nameTex(i) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
      g.fillStyle = '#3a1c0e'; rr(g, 2, 2, 508, 92, 14); g.fill(); g.strokeStyle = '#e8a040'; g.lineWidth = 4; g.stroke();
      g.fillStyle = '#ffe2b0'; g.font = '700 40px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nm(i), 256, 40);
      linesOf(i).forEach((L, k, a) => { g.fillStyle = L.col; g.beginPath(); g.arc(256 + (k - (a.length - 1) / 2) * 34, 77, 9, 0, 6.283); g.fill(); });
      return new THREE.CanvasTexture(c);
    }

    /* ---------- entrées en kiosque ---------- */
    const roundel = roundelTex();
    const EB = new LY.Builder(), GB = new LY.Builder();
    const placed = [];
    STN.forEach((s, i) => {
      let k = 0; for (let j = 1; j < XS.length; j++) if (Math.abs(XS[j] - s[2]) < Math.abs(XS[k] - s[2])) k = j;
      const r = XS[k], side0 = s[2] >= r ? 1 : -1;
      let best = null;
      for (let t = 0; t < 40 && !best; t++) {
        const dz = (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 1.5;
        for (const side of [side0, -side0]) {
          const pz = s[3] + dz;
          if (ZS.some((q) => Math.abs(pz - q) < 8) || pz > W.quayZ - 6) continue;
          const xi = r + side * 2.9, xb = r + side * 5.1;
          if (!blocked(Math.min(xi, xb), pz - 1.8, Math.max(xi, xb), pz + 1.8)) { best = { r, side, pz, xi, xb }; break; }
        }
      }
      if (!best) best = { r, side: side0, pz: s[3], xi: r + side0 * 2.9, xb: r + side0 * 5.1 };
      best = { r, pz: best.pz, side: -best.side, xi: best.xb, xb: best.xi }; // l’escalier s’ouvre sur le trottoir : personne n’attend plus sur la chaussée
      const f = -best.side, cx = (best.xi + best.xb) / 2, cz = best.pz;
      const bx = (a, y0, c0, e, y1, c1, c, B) => (B || EB).box(Math.min(a, e), y0, Math.min(c0, c1), Math.max(a, e), y1, Math.max(c0, c1), col(c), {});
      const sw = (a, y0, c0, e, y1, c1, c) => { bx(a, y0, c0, e, y1, c1, c); W.addCollider({ x0: Math.min(a, e), y0, z0: Math.min(c0, c1), x1: Math.max(a, e), y1, z1: Math.max(c0, c1), on: true, tag: 'metro' }); };
      sw(best.xb - best.side * 0.18, G, cz - 1.5, best.xb, G + 2.7, cz + 1.5, 0xa8502c); // fond
      sw(best.xi, G, cz - 1.5, best.xb, G + 2.7, cz - 1.35, 0xb8602c); sw(best.xi, G, cz + 1.35, best.xb, G + 2.7, cz + 1.5, 0xb8602c); // côtés
      bx(best.xi - f * -0.0 - best.side * 0.25, G + 2.7, cz - 1.75, best.xb + best.side * 0.1, G + 2.9, cz + 1.75, 0xe8a040); // toit ambre
      bx(best.xi, G, cz - 1.35, best.xb - best.side * 0.18, G + 0.05, cz + 1.35, 0x3a2a22); // sol
      for (let q = 0; q < 5; q++) { const a = best.xi + best.side * (0.25 + q * 0.4); bx(a, G + 0.05, cz - 1.2, a + best.side * 0.18, G + 0.08, cz + 1.2, q % 2 ? 0xe8c070 : 0x5a3a28); } // marches
      for (const zz of [cz - 1.5, cz + 1.4]) bx(best.xi - best.side * 0.05, G, zz, best.xi + best.side * 0.05, G + 1.1, zz + 0.1, 0xf2c14e); // potelets
      bx(best.xi - best.side * 0.05, G + 1.05, cz - 1.5, best.xi + best.side * 0.05, G + 1.12, cz + 1.5, 0xf2c14e); // lisse
      bx(best.xi + best.side * 0.4, G + 2.62, cz - 1.0, best.xi + best.side * 0.9, G + 2.7, cz + 1.0, 0xffd890, GB); // lampe
      // panneau de nom au-dessus de l’ouverture
      const nt = nameTex(i);
      const nmesh = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.52), new THREE.MeshBasicMaterial({ map: nt, side: THREE.DoubleSide }));
      nmesh.position.set(best.xi - best.side * 0.02, G + 2.4, cz); nmesh.rotation.y = f > 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(nmesh);
      const e = { i, x: cx, z: cz, side: best.side, f, road: best.r, px: best.xi + f * 1.7, pz: cz, sx: best.xi - best.side * 0.05, sz: cz - 1.6 };
      placed.push(e); out.entrances.push(e);
    });
    const em = EB.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 0, specular: 0 })); em.castShadow = false; em.receiveShadow = true; scene.add(em);
    const gm = GB.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })); scene.add(gm);
    // enseignes « M » : une seule géométrie instanciée (une par entrée)
    const rm = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: roundel, transparent: true, side: THREE.DoubleSide, alphaTest: 0.3 }), placed.length);
    const pole = new LY.Builder(); const d = new THREE.Object3D();
    placed.forEach((e, n) => { d.position.set(e.sx, G + 3.55, e.sz); d.rotation.set(0, 0, 0); d.updateMatrix(); rm.setMatrixAt(n, d.matrix); pole.box(e.sx - 0.04, G, e.sz - 0.04, e.sx + 0.04, G + 3.1, e.sz + 0.04, col(0x3a2a22), {}); });
    scene.add(rm); const pm = pole.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 0, specular: 0 })); scene.add(pm);

    /* ---------- station souterraine (poche) ---------- */
    const X0 = 800, Z0 = -900, WD = 48, DP = 16, H = 4.4, T = 0.3, Y0 = 0.16, X1 = X0 + WD, Z1 = Z0 + DP, TRK = Z0 + 5.2;
    const B = new LY.Builder(), LB = new LY.Builder();
    const solid = (a, b, c, e, f, g, cc, tag) => { B.box(a, b, c, e, f, g, col(cc), {}); W.addCollider({ x0: a, y0: b, z0: c, x1: e, y1: f, z1: g, on: true, tag: tag || 'room' }); };
    const vis = (a, b, c, e, f, g, cc, BB) => (BB || B).box(a, b, c, e, f, g, col(cc), {});
    solid(X0, Y0, Z0, X1, Y0 + H, Z0 + T, 0x6a4a34); solid(X0, Y0, Z1 - T, X1, Y0 + H, Z1, 0x7a5a42);
    solid(X0, Y0, Z0, X0 + T, Y0 + H, Z1, 0x6a4a34); solid(X1 - T, Y0, Z0, X1, Y0 + H, Z1, 0x6a4a34);
    solid(X0, Y0 + H, Z0, X1, Y0 + H + 0.3, Z1, 0x4a3022); solid(X0 + T, Y0 - 0.2, Z0 + T, X1 - T, Y0 + 0.03, Z1 - T, 0x9a8468, 'room');
    vis(X0 + T, Y0 + 0.03, Z0 + 2.4, X1 - T, Y0 + 0.07, Z0 + 8.0, 0x2a2018); // ballast
    for (const dz of [-0.72, 0.72]) vis(X0 + T, Y0 + 0.07, TRK + dz - 0.04, X1 - T, Y0 + 0.13, TRK + dz + 0.04, 0xa8a090); // rails
    for (let x = X0 + 1; x < X1 - 1; x += 1.1) vis(x, Y0 + 0.07, TRK - 1.0, x + 0.3, Y0 + 0.1, TRK + 1.0, 0x4a3426); // traverses
    vis(X0 + T, Y0 + 0.03, Z0 + 8.6, X1 - T, Y0 + 0.05, Z0 + 9.0, 0xf2c14e); // bande d’éveil
    for (let x = X0 + 2; x < X1 - 2; x += 1.6) vis(x, Y0 + 0.05, Z0 + 9.0, x + 0.8, Y0 + 0.055, Z1 - T, 0xb89c78); // dallage alterné
    // carrelage des murs : bandeau terracotta
    vis(X0 + T, Y0 + 1.0, Z0 + T, X1 - T, Y0 + 1.15, Z0 + T + 0.04, 0xc8703a); vis(X0 + T, Y0 + 1.0, Z1 - T - 0.04, X1 - T, Y0 + 1.15, Z1 - T, 0xc8703a);
    // piliers + bancs
    for (let x = X0 + 6; x < X1 - 3; x += 9) { solid(x - 0.35, Y0, Z0 + 11, x + 0.35, Y0 + H, Z0 + 11.7, 0x7a5a42); vis(x - 0.4, Y0 + 2.2, Z0 + 10.95, x + 0.4, Y0 + 2.3, Z0 + 11.75, 0xe8a040); }
    for (let x = X0 + 10.5; x < X1 - 6; x += 9) { solid(x - 1.0, Y0 + 0.03, Z0 + 13.3, x + 1.0, Y0 + 0.5, Z0 + 13.9, 0x8a5a32); vis(x - 1.0, Y0 + 0.5, Z0 + 13.2, x + 1.0, Y0 + 0.56, Z0 + 14.0, 0xb88a58); }
    // barrières de quai (portes palières vitrées) : vitre + cadre + collider
    const gl = new LY.Builder();
    for (let x = X0 + T; x < X1 - T - 0.1; x += 4.2) {
      const xe = Math.min(x + 4.0, X1 - T);
      gl.box(x, Y0 + 0.05, Z0 + 8.2, xe, Y0 + 2.2, Z0 + 8.26, col(0x9ac8c0), {}); // vitre légèrement verdâtre
      vis(x, Y0 + 0.05, Z0 + 8.18, xe, Y0 + 0.2, Z0 + 8.3, 0x3a2a22); vis(x, Y0 + 2.2, Z0 + 8.18, xe, Y0 + 2.3, Z0 + 8.3, 0x3a2a22); vis(x, Y0 + 0.05, Z0 + 8.18, x + 0.08, Y0 + 2.3, Z0 + 8.3, 0x3a2a22);
      W.addCollider({ x0: x, y0: Y0, z0: Z0 + 8.15, x1: xe, y1: Y0 + 2.4, z1: Z0 + 8.35, on: true, tag: 'metro' });
    }
    // escalier de sortie (au sud-ouest)
    for (let q = 0; q < 6; q++) vis(X0 + 2.0, Y0 + 0.05 + q * 0.4, Z1 - 1.0 - q * 0.0, X0 + 5.0, Y0 + 0.05 + q * 0.4 + 0.4, Z1 - T - 0.0 - q * 0.0, q % 2 ? 0xc8a070 : 0xa88050);
    vis(X0 + 2.0, Y0 + 2.4, Z1 - T - 0.05, X0 + 5.0, Y0 + 3.6, Z1 - T, 0x2a1a10); // cage d’escalier sombre
    vis(X0 + 1.9, Y0 + 3.6, Z1 - T - 0.2, X0 + 5.1, Y0 + 3.8, Z1 - T, 0xe8a040);
    // plafonniers
    for (let x = X0 + 4; x < X1 - 2; x += 8) vis(x - 1.4, Y0 + H - 0.1, Z0 + 3.2, x + 1.4, Y0 + H, Z0 + 3.7, 0xffe2b0, LB), vis(x - 1.4, Y0 + H - 0.1, Z0 + 12.5, x + 1.4, Y0 + H, Z0 + 13.0, 0xffe2b0, LB);
    const wallMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 0, specular: 0 });
    for (const m of [B.mesh(wallMat)]) { m.castShadow = false; m.receiveShadow = true; scene.add(m); }
    scene.add(LB.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));
    const glm = gl.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x444444, transparent: true, opacity: 0.35, depthWrite: false })); scene.add(glm);
    const lights = [];
    for (const lx of [X0 + 10, X0 + 38]) { const l = new THREE.PointLight(0xffd9a0, 0, 34, 1.5); l.position.set(lx, Y0 + H - 0.8, Z0 + 9); scene.add(l); lights.push(l); }

    // panneaux dynamiques : nom de station (mur des voies, ×4) et plan du réseau (mur sud)
    const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 160; const sg = sc.getContext('2d'), stex = new THREE.CanvasTexture(sc);
    const mc = document.createElement('canvas'); mc.width = 1024; mc.height = 480; const mg = mc.getContext('2d'), mtex = new THREE.CanvasTexture(mc);
    const pos = (i) => { const xs = STN.map((s) => s[2]), zs = STN.map((s) => s[3]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); return [80 + (STN[i][2] - x0) / (x1 - x0) * 860, 70 + (STN[i][3] - z0) / (z1 - z0) * 330]; };
    function redraw() {
      sg.clearRect(0, 0, 1024, 160); sg.fillStyle = '#3a1c0e'; rr(sg, 4, 4, 1016, 152, 20); sg.fill(); sg.strokeStyle = '#e8a040'; sg.lineWidth = 6; sg.stroke();
      sg.fillStyle = '#ffe2b0'; sg.font = '800 76px Jost, sans-serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText(nm(out.cur), 512, 66);
      linesOf(out.cur).forEach((L, k, a) => { sg.fillStyle = L.col; rr(sg, 512 + (k - a.length / 2) * 150 + 6, 112, 138, 30, 15); sg.fill(); sg.fillStyle = '#2a1408'; sg.font = '700 22px Jost, sans-serif'; sg.fillText(lname(L), 512 + (k - a.length / 2) * 150 + 75, 127); });
      stex.needsUpdate = true;
      mg.fillStyle = '#2a1408'; mg.fillRect(0, 0, 1024, 480); mg.fillStyle = '#ffe2b0'; mg.font = '700 30px Jost, sans-serif'; mg.textAlign = 'left'; mg.fillText(EN() ? 'Solène metro' : 'Métro de Solène', 24, 34);
      mg.lineCap = mg.lineJoin = 'round';
      LINES.forEach((L, li) => { mg.strokeStyle = L.col; mg.lineWidth = 10; mg.beginPath(); L.st.forEach((s, k) => { const [x, y] = pos(s); const o = (li - 1) * 7; k ? mg.lineTo(x + o, y + o) : mg.moveTo(x + o, y + o); }); mg.stroke(); });
      STN.forEach((s, i) => { const [x, y] = pos(i); const here = i === out.cur; mg.fillStyle = '#fff3dd'; mg.strokeStyle = '#2a1408'; mg.lineWidth = 5; mg.beginPath(); mg.arc(x, y, here ? 15 : 10, 0, 6.283); mg.fill(); mg.stroke(); if (here) { mg.strokeStyle = '#ffd24a'; mg.lineWidth = 4; mg.beginPath(); mg.arc(x, y, 24, 0, 6.283); mg.stroke(); } mg.fillStyle = here ? '#ffd24a' : '#fff3dd'; mg.font = (here ? '800 ' : '600 ') + '24px Jost, sans-serif'; mg.textAlign = 'center'; mg.fillText(nm(i), x, y + (y > 300 ? -34 : 40)); });
      mg.fillStyle = '#ffd24a'; mg.font = '700 22px Jost, sans-serif'; mg.textAlign = 'left'; mg.fillText((EN() ? 'You are here: ' : 'Vous êtes ici : ') + nm(out.cur), 24, 460);
      mtex.needsUpdate = true;
    }
    for (const sx of [6, 18, 30, 42]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.0), new THREE.MeshBasicMaterial({ map: stex, transparent: true })); m.position.set(X0 + sx, Y0 + 2.9, Z0 + T + 0.06); scene.add(m); }
    const map = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.4), new THREE.MeshBasicMaterial({ map: mtex })); map.position.set(X0 + 24, Y0 + 2.3, Z1 - T - 0.06); map.rotation.y = Math.PI; scene.add(map);
    const mmap = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.4), new THREE.MeshBasicMaterial({ map: mtex })); mmap.position.set(X0 + 36, Y0 + 2.3, Z1 - T - 0.06); mmap.rotation.y = Math.PI; scene.add(mmap);

    // rame : 3 voitures dans un seul groupe
    const train = new THREE.Group(), tb = new LY.Builder(), ts = new LY.Builder(), td = new LY.Builder();
    for (let w = 0; w < 3; w++) {
      const x0 = w * 11.2, x1 = x0 + 10.8, z0 = TRK - 1.3, z1 = TRK + 1.3;
      tb.box(x0, Y0 + 0.3, z0, x1, Y0 + 3.2, z1, col(0xe9d9bc), {}); tb.box(x0, Y0 + 0.3, z0 - 0.02, x1, Y0 + 0.6, z1 + 0.02, col(0x5a3a28), {}); tb.box(x0, Y0 + 3.2, z0 + 0.2, x1, Y0 + 3.35, z1 - 0.2, col(0x7a5a42), {});
      ts.box(x0, Y0 + 2.5, z0 - 0.03, x1, Y0 + 2.62, z1 + 0.03, col(0xffffff), {}); // filet de ligne (coloré par le matériau)
      for (let q = 0; q < 4; q++) { const wx = x0 + 0.5 + q * 2.6; tb.box(wx, Y0 + 1.5, z0 - 0.04, wx + 1.4, Y0 + 2.4, z1 + 0.04, col(0x3a4a48), {}); }
      for (const dx of [3.6, 7.2]) td.box(x0 + dx, Y0 + 0.62, z0 - 0.05, x0 + dx + 1.5, Y0 + 2.9, z1 + 0.05, col(0xffe2b0), {}); // portes éclairées
    }
    const tbody = tb.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 10, specular: 0x222222 })), tstripe = ts.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xff9a3c })), tdoors = td.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }));
    train.add(tbody, tstripe, tdoors); train.position.set(X0 + 24 - 16.8, 0, 0); train.visible = false; scene.add(train);

    const R = { pocket: { x0: X0 - 0.5, x1: X1 + 0.5, z0: Z0 - 0.5, z1: Z1 + 3 }, id: 'metro', x0: X0 + T, z0: Z0 + T, x1: X1 - T, z1: Z1 - T, h: H, y0: Y0, doorX: X0 + 3.5, name: 'Métro' };
    W.rooms.push(R);

    /* ---------- entrer / sortir / voyager ---------- */
    const lineFor = (a, b) => LINES.find((L) => L.st.includes(a) && L.st.includes(b));
    function route(a, b) { // plus court en changements (BFS sur stations avec lignes)
      const q = [[a, []]], seen = new Set([a]);
      while (q.length) { const [s, path] = q.shift(); if (s === b) return path; for (const L of linesOf(s)) { const k = L.st.indexOf(s); for (const n of [L.st[k - 1], L.st[k + 1]]) if (n !== undefined && !seen.has(n)) { seen.add(n); q.push([n, path.concat([[L, n]])]); } } }
      return [];
    }
    function setStation(i) { out.cur = i; tstripe.material.color.set((linesOf(i)[0] || LINES[0]).col); redraw(); }
    function enter(i) {
      fade(() => { setStation(i); out.inside = true; P.pos.set(X0 + 6.5, Y0 + 0.03, Z1 - 2.2); P.vy = 0; P.vel.set(0, 0); P.room = R; for (const l of lights) l.intensity = 1.6; const c = ctx.getCam && ctx.getCam(); if (c) c.yaw = Math.PI; }, EN() ? 'Going down…' : 'On descend…');
    }
    function leave() {
      const e = out.entrances[out.cur]; if (!e) return;
      fade(() => { out.inside = false; closeMenu(); P.pos.set(e.px, G, e.pz); P.vy = 0; P.vel.set(0, 0); P.room = null; for (const l of lights) l.intensity = 0; train.visible = false; }, EN() ? 'Going up…' : 'On remonte…');
    }
    function ride(dest) {
      if (dest === out.cur) return; const path = route(out.cur, dest), names = path.map((p) => lname(p[0])).filter((v, k, a) => a.indexOf(v) === k);
      closeMenu(); out.rides++;
      const msg = (EN() ? 'Line ' : 'Ligne ') + names.join(' → ') + (EN() ? ' · to ' : ' · vers ') + nm(dest);
      fade(() => { setStation(dest); P.pos.set(X0 + 24, Y0 + 0.03, Z0 + 10.2); P.vy = 0; P.vel.set(0, 0); P.room = R; train.position.x = X0 + 24 - 16.8; out.t0 = null; }, msg);
    }
    // entrées
    out.entrances.forEach((e) => W.interactions.push({
      get x() { return e.x + e.f * 1.2; }, z: e.z, y: G, r: 2.6,
      get label() { return (EN() ? 'Take the metro · ' : 'Prendre le métro · ') + nm(e.i); },
      when: () => !P.room && !P.ship, act: () => enter(e.i)
    }));
    // dans la station
    W.interactions.push({ x: X0 + 3.5, z: Z1 - 1.2, y: Y0, r: 2.2, inside: true, get label() { return EN() ? 'Go up to the street' : 'Remonter à la rue'; }, when: () => out.inside, act: leave });
    for (const px of [X0 + 14, X0 + 34]) W.interactions.push({ x: px, z: Z0 + 10.2, y: Y0, r: 3.2, inside: true, get label() { return EN() ? 'Board a train' : 'Prendre la rame'; }, when: () => out.inside && !menu, act: () => openMenu() });
    W.interactions.push({ x: X0 + 40, z: Z1 - 1.5, y: Y0, r: 2.6, inside: true, get label() { return EN() ? 'Read the network map' : 'Lire le plan du réseau'; }, when: () => out.inside, act: () => toast(LINES.map((L) => lname(L) + ' : ' + L.st.map(nm).join(' – ')).join('  ·  '), 7) });

    /* ---------- menu tactile ---------- */
    let menu = null;
    function closeMenu() { if (menu) { menu.remove(); menu = null; } }
    function openMenu() {
      closeMenu(); const d = document.createElement('div'); menu = d;
      d.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(20,10,4,.55);font-family:Jost,sans-serif;touch-action:manipulation';
      const box = document.createElement('div'); box.style.cssText = 'background:#2a1408;border:2px solid #e8a040;border-radius:16px;padding:14px;max-width:min(92vw,520px);max-height:92vh;overflow:auto;color:#ffe2b0';
      const h = document.createElement('div'); h.textContent = (EN() ? 'Destination — ' : 'Destination — ') + nm(out.cur); h.style.cssText = 'font-weight:800;font-size:20px;margin-bottom:8px'; box.appendChild(h);
      STN.forEach((s, i) => {
        if (i === out.cur) return; const b = document.createElement('button'); b.type = 'button';
        b.style.cssText = 'display:flex;align-items:center;gap:8px;width:100%;min-height:48px;margin:5px 0;padding:6px 12px;background:#4a2a14;border:1px solid #8a5a32;border-radius:10px;color:#fff3dd;font:600 17px Jost,sans-serif;text-align:left;cursor:pointer';
        b.innerHTML = '<span style="flex:1">' + nm(i) + '</span>' + linesOf(i).map((L) => '<i style="width:14px;height:14px;border-radius:50%;background:' + L.col + ';display:inline-block"></i>').join('');
        b.onclick = () => ride(i); box.appendChild(b);
      });
      const x = document.createElement('button'); x.type = 'button'; x.textContent = EN() ? 'Close' : 'Fermer'; x.style.cssText = 'width:100%;min-height:48px;margin-top:6px;background:#e8a040;border:0;border-radius:10px;color:#2a1408;font:800 17px Jost,sans-serif;cursor:pointer'; x.onclick = closeMenu; box.appendChild(x);
      d.appendChild(box); d.addEventListener('pointerdown', (ev) => { if (ev.target === d) closeMenu(); }); document.body.appendChild(d);
    }

    /* ---------- boucle ---------- */
    out.update = (dt, T) => {
      if (!out.inside) return;
      const ph = (LY.minutesJeu != null ? LY.minutesJeu : T) % CYCLE; train.visible = ph < 32; let x;
      const base = X0 + 24 - 16.8;
      const ease = (u) => 1 - (1 - u) * (1 - u);
      if (ph < 8) x = base - 80 + 80 * ease(ph / 8); else if (ph < 24) x = base; else if (ph < 32) { const u = (ph - 24) / 8; x = base + 80 * u * u; } else x = base - 80;
      train.position.x = x; tdoors.visible = ph >= 8.5 && ph < 23.5;
    };
    out.marks = () => out.entrances.map((e) => ({ x: e.x, z: e.z, col: '#ff9a3c', lbl: 'M' }));
    // tracé du réseau sur la grande carte (g, toS(x,z)→[sx,sy], fs(n), sc)
    out.drawMap = (g, toS, fs, sc) => {
      if (sc < 0.6) return; g.lineCap = g.lineJoin = 'round';
      LINES.forEach((L, li) => { g.strokeStyle = L.col; g.lineWidth = fs(3.5); g.globalAlpha = 0.85; g.beginPath(); L.st.forEach((s, k) => { const e = out.entrances[s], [sx, sy] = toS(e.x + (li - 1) * 1.6, e.z + (li - 1) * 1.6); k ? g.lineTo(sx, sy) : g.moveTo(sx, sy); }); g.stroke(); });
      g.globalAlpha = 1;
      out.entrances.forEach((e) => { const [sx, sy] = toS(e.x, e.z); g.fillStyle = '#fff3dd'; g.strokeStyle = '#2a1408'; g.lineWidth = fs(2); g.beginPath(); g.arc(sx, sy, fs(5), 0, 6.283); g.fill(); g.stroke(); if (sc > 1.3) { g.font = '600 ' + fs(11) + 'px Jost, sans-serif'; g.textAlign = 'center'; g.lineWidth = fs(3); g.strokeStyle = 'rgba(26,12,5,.9)'; g.fillStyle = '#ffd9a0'; g.strokeText(nm(e.i), sx, sy + fs(14)); g.fillText(nm(e.i), sx, sy + fs(14)); } });
    };
    out.debug = { enter, leave, ride, openMenu, closeMenu, setStation, route, get menuOpen() { return !!menu; }, R, train, lines: LINES, stations: STN };
    setStation(0);
    return out;
  };
})();
