/* Solène — quartiers, monuments, gare, métro, ambiances sonores (étape 2b). Noms inventés.
   Aucun tirage dans LY.rand ici (hachage de position) : le reste du monde ne bouge pas. */
(function () {
  const C = (h) => new THREE.Color(h);
  // [fr, en, x0, z0, x1, z1, taille du texte sur les cartes, ambiance]
  const Q = [
    ['Centre d’Affaires Opaline', 'Opaline Business Centre', -45, -135, 45, -45, 2, 'biz'],
    ['Vieille Ville de Brisemiel', 'Brisemiel Old Town', -45, -45, 45, 0, 2, 'old'],
    ['Faubourg des Tisserands', 'Weavers’ Quarter', 45, -45, 150, 0, 2, 'work'],
    ['Zone Forge-Braise', 'Emberforge Industrial Zone', 45, -150, 150, -90, 2, 'ind'],
    ['Cité des Mirabelliers', 'Mirabelle Gardens', -140, -45, -45, 40, 2, 'res'],
    ['Marée Dorée · Front de mer', 'Golden Tide Seafront', -140, 40, 45, 62, 1, 'sea']];
  LY.QUARTIERS = Q;
  LY.quartierAt = (x, z) => { let b = null, ba = 1e12; for (const q of Q) if (x >= q[2] && x <= q[4] && z >= q[3] && z <= q[5]) { const a = (q[4] - q[2]) * (q[5] - q[3]); if (a < ba) { ba = a; b = q; } } return b; };
  const EN = () => /^en/i.test(navigator.language || '');
  LY.quartierName = (x, z) => { const q = LY.quartierAt(x, z); return q ? (EN() ? q[1] : q[0]) : null; };

  // îlots dédiés aux monuments (indices [ix,iz] de la grille de world.js)
  const MON = { '1,2': 'parc', '2,1': 'cathedrale', '2,0': 'tour', '3,2': 'musee', '5,2': 'stade', '5,1': 'gare' };
  LY.Monu = {
    has: (ix, iz) => !!MON[ix + ',' + iz],
    // c = { plain, glow, solidBox, collider, tree, bench, W } ; b = { x0, z0, x1, z1 } (intérieur d'îlot)
    build(ix, iz, c, b) {
      const k = MON[ix + ',' + iz], { plain, glow, solidBox, W } = c, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, G = 0.16;
      const fp = (x0, z0, x1, z1, h) => W.footprints.push([x0, z0, x1, z1, h]);
      const win = (x0, y0, z0, x1, y1, z1) => glow.box(x0, y0, z0, x1, y1, z1, C(0xffd9a0), {});
      if (k === 'parc') {
        plain.box(b.x0, G, b.z0, b.x1, G + 0.03, b.z1, 0x5e7a30, {});
        plain.box(cx - 1.2, G + 0.03, b.z0, cx + 1.2, G + 0.05, b.z1, 0xd8b890, {}); plain.box(b.x0, G + 0.03, cz - 1.2, b.x1, G + 0.05, cz + 1.2, 0xd8b890, {});
        solidBox(cx - 6, G, cz - 6, cx + 6, 0.5, cz + 6, 0xd9b48a, {}); plain.box(cx - 5.4, 0.5, cz - 5.4, cx + 5.4, 0.54, cz + 5.4, 0x3a7a8a, {});
        solidBox(cx - 0.5, 0.5, cz - 0.5, cx + 0.5, 3.2, cz + 0.5, 0xe8c9a0, {}); plain.box(cx - 1.4, 3.2, cz - 1.4, cx + 1.4, 3.4, cz + 1.4, 0xc94f2c, {});
        for (const [dx, dz] of [[-14, -10], [14, -10], [-14, 10], [14, 10], [-17, 0], [17, 0], [0, -14], [0, 14], [-8, -15], [8, 15]]) c.tree(cx + dx, cz + dz);
        for (const [dx, dz, r] of [[-9, -2, 0], [9, 2, Math.PI], [-2, 9, Math.PI / 2], [2, -9, -Math.PI / 2]]) c.bench(cx + dx, cz + dz, r);
        // kiosque à musique
        solidBox(b.x0 + 3, G, b.z0 + 3, b.x0 + 9, 0.7, b.z0 + 9, 0xe8d2b0, {}); for (const [px, pz] of [[3.3, 3.3], [8.5, 3.3], [3.3, 8.5], [8.5, 8.5]]) plain.box(b.x0 + px, 0.7, b.z0 + pz, b.x0 + px + 0.25, 3.4, b.z0 + pz + 0.25, 0xb8473a, {});
        plain.box(b.x0 + 2.6, 3.4, b.z0 + 2.6, b.x0 + 9.4, 3.8, b.z0 + 9.4, 0x7a2a4a, {});
      } else if (k === 'cathedrale') {
        const x0 = cx - 11, x1 = cx + 11, z0 = b.z0 + 3, z1 = b.z1 - 3;
        plain.box(b.x0, G, b.z0, b.x1, G + 0.03, b.z1, 0xb89c7c, {});
        const zn = z0 + 8, PI_ = 0xb9a588, CL = 0xcdbb9d, SO = 0x8f7f68, JO = 0xa39076, TU = 0x6e4034, NO = 0x23272e;   // pierre, pierre claire, socle, joint, tuile, vitrail
        solidBox(x0, G, zn, x1, 17, z1, PI_, {}); fp(x0, zn, x1, z1, 17);
        // face : origine, sens u, normale ; bx en repère (u, y, saillie)
        const face = (ox, oz, ux, uz, nx, nz) => (u0, u1, y0, y1, d0, d1, col, g) => { const xa = ox + ux * u0 + nx * d0, xb = ox + ux * u1 + nx * d1, za = oz + uz * u0 + nz * d0, zb = oz + uz * u1 + nz * d1;
          (g || plain).box(Math.min(xa, xb), y0, Math.min(za, zb), Math.max(xa, xb), y1, Math.max(za, zb), col.isColor ? col : C(col), {}); };
        // baie en lancette : ébrasement clair, vitrail coloré à meneau et traverses, appui, arc en gradins
        const VIT = [0x6f8fc0, 0xc07a4a, 0x7fa07a, 0xc0a050];
        const baie = (bx, u, y0, y1, w, k) => {
          bx(u - w - 0.28, u + w + 0.28, y0 - 0.1, y1, 0, 0.12, CL); bx(u - w - 0.4, u + w + 0.4, y0 - 0.32, y0 - 0.1, 0, 0.3, CL);
          bx(u - w, u + w, y0, y1, 0, 0.14, NO);
          for (let i = 0; i < 4; i++) { const s0 = w * [1, 0.86, 0.62, 0.32][i], h0 = y1 + i * w * 0.42; bx(u - s0 - 0.28, u + s0 + 0.28, h0, h0 + w * 0.42 + 0.2, 0, 0.12, CL); bx(u - s0, u + s0, h0 - 0.02, h0 + w * 0.42, 0, 0.14, NO); }
          const n = Math.max(3, Math.round((y1 - y0) / 1.1)), hh = (y1 - y0) / n;
          for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const c = C(VIT[(i * 2 + (s > 0 ? 1 : 0) + k) % 4]).multiplyScalar(0.62); bx(s < 0 ? u - w + 0.06 : u + 0.05, s < 0 ? u - 0.05 : u + w - 0.06, y0 + i * hh + 0.06, y0 + (i + 1) * hh - 0.06, 0, 0.16, c, glow); }
        };
        const L = z1 - zn, nb = Math.max(2, Math.round(L / 4.4)), st = L / nb;
        for (const bx of [face(x0, zn, 0, 1, -1, 0), face(x1, zn, 0, 1, 1, 0)]) {
          bx(0, L, G, 1.3, 0, 0.3, SO); bx(0, L, 1.3, 1.5, 0, 0.36, CL); bx(0, L, 16.2, 16.6, 0, 0.35, CL); bx(0, L, 16.6, 17, 0, 0.55, CL);
          for (let y = 2.4; y < 16; y += 0.9) bx(0, L, y, y + 0.05, 0, 0.012, JO);   // assises
          for (let i = 0; i <= nb; i++) { const u = Math.min(L - 0.5, Math.max(0.5, i * st)); bx(u - 0.5, u + 0.5, G, 9, 0, 0.95, PI_); bx(u - 0.55, u + 0.55, 9, 9.3, 0, 1.05, CL); bx(u - 0.42, u + 0.42, 9.3, 14.4, 0, 0.6, PI_); bx(u - 0.47, u + 0.47, 14.4, 14.7, 0, 0.7, CL); }   // contreforts à ressauts
          for (let i = 0; i < nb; i++) baie(bx, (i + 0.5) * st, 4.2, 12.2, Math.min(0.95, st * 0.24), i);
        }
        { const bx = face(x0, z1, 1, 0, 0, 1), W2 = x1 - x0;   // chevet
          bx(0, W2, G, 1.3, 0, 0.3, SO); bx(0, W2, 1.3, 1.5, 0, 0.36, CL); bx(0, W2, 16.4, 17, 0, 0.4, CL);
          for (let y = 2.4; y < 16; y += 0.9) bx(0, W2, y, y + 0.05, 0, 0.012, JO);
          for (const u of [0.5, W2 * 0.27, W2 * 0.73, W2 - 0.5]) { bx(u - 0.5, u + 0.5, G, 9, 0, 0.95, PI_); bx(u - 0.55, u + 0.55, 9, 9.3, 0, 1.05, CL); bx(u - 0.42, u + 0.42, 9.3, 14.4, 0, 0.6, PI_); }
          baie(bx, W2 / 2 - 2.3, 4.2, 12.6, 0.85, 0); baie(bx, W2 / 2, 4.2, 13.4, 0.85, 1); baie(bx, W2 / 2 + 2.3, 4.2, 12.6, 0.85, 2); baie(bx, W2 * 0.135, 5, 11, 0.7, 3); baie(bx, W2 * 0.865, 5, 11, 0.7, 1); }
        // toit à deux pans, pignons, faîtage
        { const e0 = x0 - 0.7, e1 = x1 + 0.7, yT = 25.5, tu = C(TU), pi = C(PI_), T = plain;
          T.quad([e1, 16.9, z1 + 0.3], [e1, 16.9, zn], [cx, yT, zn], [cx, yT, z1 + 0.3], tu, null); T.quad([e0, 16.9, zn], [e0, 16.9, z1 + 0.3], [cx, yT, z1 + 0.3], [cx, yT, zn], C(TU).multiplyScalar(0.88), null);
          T._tri([x0, 17, z1], [x1, 17, z1], [cx, yT - 0.4, z1], 0, 0, 1, pi); T._tri([x1, 17, zn], [x0, 17, zn], [cx, yT - 0.4, zn], 0, 0, -1, pi);
          T.box(cx - 0.18, yT - 0.12, zn, cx + 0.18, yT + 0.12, z1 + 0.3, 0x5a5a5e, {});
          for (let i = 1; i < 9; i++) { const k = i / 9, y = 16.9 + (yT - 16.9) * k + 0.03, dx = (e1 - cx) * (1 - k); T.box(cx + dx - 0.06, y - 0.05, zn, cx + dx + 0.02, y + 0.03, z1 + 0.3, 0x5c342a, {}); T.box(cx - dx - 0.02, y - 0.05, zn, cx - dx + 0.06, y + 0.03, z1 + 0.3, 0x54302a, {}); } }
        // tours : socle, cordons, chaînes d'angle, baies, flèche à quatre pans
        for (const s of [x0 - 1, x1 - 4]) {
          solidBox(s, G, z0, s + 5, 30, zn, PI_, {});
          plain.box(s - 0.25, G, z0 - 0.25, s + 5.25, 1.4, zn + 0.1, SO, {});
          for (const y of [9.4, 17, 23, 29.4]) plain.box(s - 0.22, y, z0 - 0.22, s + 5.22, y + 0.45, zn + 0.22, CL, {});
          for (const px of [s, s + 5]) for (const pz of [z0, zn]) plain.box(px - 0.32, G, pz - 0.32, px + 0.32, 29.6, pz + 0.32, CL, {});
          for (const bx of [face(s, z0, 1, 0, 0, -1), face(s, zn, 1, 0, 0, 1)]) { baie(bx, 2.5, 24.4, 27.2, 0.8, 2); baie(bx, 2.5, 18.6, 21, 0.55, 1); }
          for (const bx of [face(s, z0, 0, 1, -1, 0), face(s + 5, z0, 0, 1, 1, 0)]) { baie(bx, 4, 24.4, 27.2, 0.8, 0); baie(bx, 4, 18.6, 21, 0.55, 3); }
          const a0 = s - 0.35, a1 = s + 5.35, c0 = z0 - 0.35, c1 = zn + 0.35, mx = s + 2.5, mz = (z0 + zn) / 2, q = [mx, 41, mz], t0 = C(TU), t1 = C(TU).multiplyScalar(0.85);
          const tri = (a, b, col) => { const ax = q[0] - a[0], ay = q[1] - a[1], az = q[2] - a[2], ex = b[0] - a[0], ez = b[2] - a[2]; let nx = -ez * ay, ny = ez * ax - ex * az, nz = ex * ay; const l = Math.hypot(nx, ny, nz) || 1; plain._tri(a, b, q, nx / l, ny / l, nz / l, col); };
          tri([a0, 29.85, c1], [a1, 29.85, c1], t0); tri([a1, 29.85, c1], [a1, 29.85, c0], t1); tri([a1, 29.85, c0], [a0, 29.85, c0], t0); tri([a0, 29.85, c0], [a0, 29.85, c1], t1);
          plain.box(mx - 0.06, 40.6, mz - 0.06, mx + 0.06, 42.6, mz + 0.06, 0x4a4a4e, {});
        }
        // façade d'entrée : portail à ébrasements, rosace à douze lobes
        { const bx = face(x0 + 4, zn, 1, 0, 0, -1), W3 = x1 - x0 - 8, m = W3 / 2;
          for (let i = 0; i < 4; i++) { const w = 2.6 - i * 0.4; bx(m - w, m + w, G, 5.4 - i * 0.35, 0, 0.8 - i * 0.18, i % 2 ? PI_ : CL); }
          bx(m - 1.35, m + 1.35, G, 4.2, 0, 0.4, 0x3a2618); bx(m - 0.04, m + 0.04, G, 4.2, 0, 0.43, 0x1c120c); bx(0, W3, 7.6, 8, 0, 0.3, CL);
          const ry = 12, pt = (r, a) => [cx + Math.cos(a) * r, ry + Math.sin(a) * r]; const zz = zn - 0.1;
          for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, b1 = (i + 1) / 24 * Math.PI * 2, o0 = pt(3.1, a), o1 = pt(3.1, b1), i0 = pt(2.6, a), i1 = pt(2.6, b1), k0 = pt(0.6, a + 0.03), k1 = pt(0.6, b1 - 0.03), j0 = pt(2.5, a + 0.03), j1 = pt(2.5, b1 - 0.03);
            plain.quad([o1[0], o1[1], zz], [o0[0], o0[1], zz], [i0[0], i0[1], zz], [i1[0], i1[1], zz], C(CL), null);
            plain.quad([i1[0], i1[1], zz + 0.04], [i0[0], i0[1], zz + 0.04], [cx, ry, zz + 0.04], [cx, ry, zz + 0.04], C(NO), null);
            glow.quad([j1[0], j1[1], zz], [j0[0], j0[1], zz], [k0[0], k0[1], zz], [k1[0], k1[1], zz], C(VIT[(i >> 1) % 4]).multiplyScalar(0.7), null); } }
        plain.box(cx - 3, G, z0 - 4, cx + 3, 0.5, z0, 0xe8d2b0, {}); // parvis
      } else if (k === 'tour') {
        const x0 = cx - 14, x1 = cx + 14, z0 = cz - 14, z1 = cz + 14;
        const tiers = [[14, 0, 20], [11, 20, 46], [8, 46, 66]];
        for (const [h, y0, y1] of tiers) { solidBox(cx - h, y0 || G, cz - h, cx + h, y1, cz + h, y0 ? 0x4a5a6a ^ 0x201008 : 0x6a5a52, {}); }
        fp(x0, z0, x1, z1, 66);
        for (const [h, y0, y1] of tiers) for (let y = y0 + 3; y < y1 - 1; y += 3) for (const [a, bb, cc, dd] of [[-h, -h - 0.05, h, -h + 0.04], [-h, h - 0.04, h, h + 0.05]]) win(cx + a + 1, y, cz + bb, cx + cc - 1, y + 1.4, cz + dd);
        plain.box(cx - 0.2, 66, cz - 0.2, cx + 0.2, 80, cz + 0.2, 0xc94f2c, {}); glow.box(cx - 0.5, 80, cz - 0.5, cx + 0.5, 81, cz + 0.5, C(0xff4020), {});
        plain.box(b.x0, G, b.z0, b.x1, G + 0.03, b.z1, 0x9a8878, {});
      } else if (k === 'musee') {
        const x0 = b.x0 + 3, x1 = b.x1 - 3, z0 = b.z0 + 4, z1 = b.z1 - 3;
        solidBox(x0, G, z0, x1, 12, z1, 0xdcc8a6, {}); fp(x0, z0, x1, z1, 12);
        // modénature sur les quatre faces : socle, pilastres, bandeau, hautes fenêtres à encadrement (pas de mur nu)
        plain.box(x0 - 0.15, G, z0 - 0.15, x1 + 0.15, 1.1, z1 + 0.15, 0xb8a284, {});
        plain.box(x0 - 0.12, 6.6, z0 - 0.12, x1 + 0.12, 7.0, z1 + 0.12, 0xc8b496, {});
        const faces = [[x0, z0, x0, z1, -1, 0], [x1, z0, x1, z1, 1, 0], [x0, z1, x1, z1, 0, 1]];
        for (const [ax, az, bx, bz, nx, nz] of faces) {
          const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.floor(L / 4)), st = L / n, ux = (bx - ax) / L, uz = (bz - az) / L;
          const bx3 = (u0, u1, y0, y1, d0, d1, col, g) => { const xa = ax + ux * u0 + nx * d0, xb = ax + ux * u1 + nx * d1, za = az + uz * u0 + nz * d0, zb = az + uz * u1 + nz * d1;
            (g || plain).box(Math.min(xa, xb), y0, Math.min(za, zb), Math.max(xa, xb), y1, Math.max(za, zb), g ? C(col) : col, {}); };
          for (let i = 0; i <= n; i++) bx3(i * st - 0.35, i * st + 0.35, 1.1, 11.6, 0, 0.18, 0xe4d4b6);          // pilastres
          for (let i = 0; i < n; i++) { const u = (i + 0.5) * st;
            bx3(u - 0.85, u + 0.85, 2.0, 5.6, -0.02, 0.12, 0xb09a7c); bx3(u - 0.7, u + 0.7, 2.15, 5.45, 0, 0.04, 0x2c2a28);   // encadrement + vitrage sombre
            bx3(u - 0.95, u + 0.95, 5.6, 5.85, 0, 0.2, 0xd8c6a6);                                                   // linteau
            bx3(u - 0.55, u + 0.55, 8.0, 10.6, -0.02, 0.1, 0xb09a7c); bx3(u - 0.42, u + 0.42, 8.15, 10.45, 0, 0.03, 0xffd9a0, glow); }
        }
        plain.box(x0 - 0.5, 12, z0 - 0.5, x1 + 0.5, 12.8, z1 + 0.5, 0xb8a888, {});
        for (let x = x0 + 2; x < x1 - 1; x += 4) plain.box(x, G, z0 - 3, x + 0.8, 11, z0 - 2.2, 0xf4ece0, {}); // colonnade
        plain.box(x0 - 1, 11, z0 - 3.2, x1 + 1, 12.4, z0 - 1.8, 0xd8c8a8, {});
        for (let s = 0; s < 4; s++) plain.box(x0 + 1, G + s * 0.12, z0 - 7 + s * 1.2, x1 - 1, G + (s + 1) * 0.12, z0 - 6 + s * 1.2, 0xd2c2a8, {});
        glow.box(cx - 5, 6, z0 - 0.05, cx + 5, 9, z0 + 0.02, C(0xc94f2c), {}); // bannière d’exposition
      } else if (k === 'stade') {
        const x0 = b.x0 + 1, x1 = b.x1 - 1, z0 = b.z0 + 1, z1 = b.z1 - 1;
        plain.box(x0, G, z0, x1, G + 0.04, z1, 0x4e7a2a, {}); plain.box(cx - 0.2, G + 0.04, z0 + 3, cx + 0.2, G + 0.06, z1 - 3, 0xf4ece0, {});
        for (const [a, bb, cc, dd] of [[x0, z0, x1, z0 + 4], [x0, z1 - 4, x1, z1], [x0, z0 + 4, x0 + 4, z1 - 4], [x1 - 4, z0 + 4, x1, z1 - 4]]) {
          solidBox(a, G, bb, cc, 6, dd, 0xb8a080, {}); plain.box(a, 6, bb, cc, 6.4, dd, 0x8a3a26, {}); fp(a, bb, cc, dd, 6.4);
        }
        for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { plain.box(px - 0.3, 6.4, pz - 0.3, px + 0.3, 17, pz + 0.3, 0x5a4a40, {}); glow.box(px - 1.2, 17, pz - 1.2, px + 1.2, 17.8, pz + 1.2, C(0xfff0c8), {}); }
      } else if (k === 'gare') {
        const x0 = b.x0, x1 = b.x1, z0 = b.z0, z1 = b.z1;
        plain.box(x0, G, z0, x1, G + 0.03, z1, 0x8a7868, {});
        solidBox(x0 + 2, G, z1 - 12, x1 - 2, 9, z1 - 2, 0xd8b890, {}); fp(x0 + 2, z1 - 12, x1 - 2, z1 - 2, 9);
        plain.box(x0 + 1, 9, z1 - 13, x1 - 1, 9.6, z1 - 1, 0x8a3a26, {});
        solidBox(cx - 2, 9.6, z1 - 8, cx + 2, 14, z1 - 6, 0xe8d2b0, {}); glow.box(cx - 1.3, 10.5, z1 - 6.05, cx + 1.3, 12.5, z1 - 5.95, C(0xfff0c8), {}); // horloge
        for (let x = x0 + 5; x < x1 - 5; x += 6) win(x, 3, z1 - 1.95, x + 2, 6, z1 - 1.9);
        // voies : 2 rails, 2 quais surélevés, auvent
        const ty = [z0 + 8, z0 + 17];
        for (const z of ty) { plain.box(x0, G, z - 0.8, x1, G + 0.1, z - 0.65, 0x4a3a30, {}); plain.box(x0, G, z + 0.65, x1, G + 0.1, z + 0.8, 0x4a3a30, {}); for (let x = x0 + 1; x < x1; x += 1.6) plain.box(x, G - 0.01, z - 1.1, x + 0.5, G + 0.05, z + 1.1, 0x6a4a30, {}); }
        for (const z of [z0 + 12.5, z0 + 2.5]) { plain.box(x0 + 3, G, z - 2, x1 - 3, 0.5, z + 2, 0xc8b090, {}); plain.box(x0 + 3, 0.5, z - 2, x1 - 3, 0.53, z - 1.7, 0xffc86b, {}); }
        plain.box(x0 + 3, 4.6, z0 + 10.5, x1 - 3, 4.9, z0 + 14.5, 0x7a2a4a, {});
        for (let x = x0 + 6; x < x1 - 4; x += 10) plain.box(x, 0.5, z0 + 12.4, x + 0.25, 4.6, z0 + 12.65, 0x5a4a40, {});
        glow.box(cx - 4, 5, z0 + 12.3, cx + 4, 5.5, z0 + 12.7, C(0xffc27a), {});
        // wagons à quai (statiques, voie nord) : le train animé passe sur la voie sud
        for (let i = 0; i < 3; i++) { const xa = x0 + 8 + i * 9; solidBox(xa, G + 0.4, ty[0] - 1.3, xa + 8.4, 3.8, ty[0] + 1.3, i ? 0xc94f2c : 0x7a2a4a, {}); win(xa + 1, 2, ty[0] - 1.34, xa + 7.4, 3, ty[0] - 1.3); win(xa + 1, 2, ty[0] + 1.3, xa + 7.4, 3, ty[0] + 1.34); }
        W.station = { x0, x1, z: ty[1], y: G + 0.4 };
      }
    }
  };

  LY.makeQuartiers = function (ctx) {
    const { scene, W, P, getAudio } = ctx, out = { train: null };
    // noms de quartier dans le HUD et la carte du monde
    const old = W.zoneName;
    W.zoneName = (x, z) => { const n = LY.quartierName(x, z); return n ? 'Solène · ' + n : old(x, z); };
    // train animé sur la voie sud de la gare
    const st = W.station;
    if (st) {
      const g = new THREE.Group(), mats = [C(0xe8a25a), C(0xc94f2c)].map((col) => new THREE.MeshPhongMaterial({ color: col }));
      for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.0, 2.6), mats[i % 2]); m.position.set(i * 9, 1.9, 0); g.add(m); const w = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.7, 2.64), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); w.position.set(i * 9, 2.6, 0); g.add(w); }
      g.position.set(st.x0 - 40, 0, st.z); scene.add(g); out.train = g;
      out.update = (dt, T) => { const span = (st.x1 - st.x0) + 90, ph = (T % 40) / 40; g.position.x = st.x0 - 40 + ph * span; };
      out.stationPos = () => g.position.x;
    }
    // ambiances sonores par quartier : bruit filtré, très discret, lancé seulement si l’audio est actif
    let nz = null, flt = null, gn = null, cur = '';
    const PR = { biz: [900, 0.10, 0.5], old: [600, 0.12, 0.8], work: [500, 0.12, 1], ind: [220, 0.2, 2], res: [1400, 0.05, 0.4], sea: [350, 0.14, 0.7] };
    out.ambience = (x, z) => {
      const a = getAudio && getAudio(); if (!a || !a.AC) return;
      if (!nz) {
        const b = a.AC.createBuffer(1, a.AC.sampleRate * 2, a.AC.sampleRate), d = b.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1; }
        nz = a.AC.createBufferSource(); nz.buffer = b; nz.loop = true; flt = a.AC.createBiquadFilter(); flt.type = 'lowpass'; gn = a.AC.createGain(); gn.gain.value = 0; nz.connect(flt); flt.connect(gn); gn.connect(a.master); nz.start();
      }
      const q = LY.quartierAt(x, z), k = q ? q[7] : '', p = PR[k];
      if (k !== cur) { cur = k; const t = a.AC.currentTime; if (p) { flt.frequency.setTargetAtTime(p[0], t, 0.5); gn.gain.setTargetAtTime(p[1] * 0.25, t, 0.8); } else gn.gain.setTargetAtTime(0, t, 0.8); }
    };
    out.kind = () => cur;
    return out;
  };
})();
