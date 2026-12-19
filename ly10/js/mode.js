/* LY10 — Mode : vraies chaussures modélisées et marques inventées (logos 100 % originaux).
   - chaussures(geo, meta, v) : ajoute au maillage humain 6 modèles de chaussures par pied (basket, montante, running,
     mocassin, talons, bottine chelsea), skinnés sur les os du pied ; le shader n'affiche que le modèle choisi par passant.
   - logoTex() : atlas des 8 marques (symbole + nom), dessiné ici, sans aucune ressource extérieure.
   - tirage(rnd, femme) / pack(...) : style complet d'un passant (chaussures, marque, coupe du haut et du bas).
   Repère du maillage : x avant, y haut, z droite (pied gauche en z < 0), mètres. */
(function () {
  const LY = window.LY = window.LY || {};
  const M = LY.Mode = {};
  M.MARQUES = ['LIKE', 'YAKIDAS', 'DUCCI', 'TOUI LUITTON', 'VANTOR', 'ORSA', 'KAÏLO', 'MAVRÉ'];
  // toe : allongement devant l'ancien pied ; sh/st : dessus de semelle talon/pointe ; rim : hauteur d'ouverture (0 = fermée jusqu'en haut)
  const T = [
    { toe: 0.015, sh: 0.022, st: 0.020, rim: 0, shaft: 0 },                    // 0 basket basse
    { toe: 0.015, sh: 0.024, st: 0.021, rim: 0, shaft: 1 },                    // 1 basket montante
    { toe: 0.017, sh: 0.034, st: 0.021, rim: 0, shaft: 0, spring: 1 },         // 2 running
    { toe: 0.025, sh: 0.010, st: 0.008, rim: 0.064, open: 0.6, shaft: 0 },     // 3 mocassin
    { toe: 0.04, sh: 0.006, st: 0.006, rim: 0.05, open: 0.64, shaft: 0, pointe: 1, talon: 1 }, // 4 escarpin à talon
    { toe: 0.02, sh: 0.020, st: 0.018, rim: 0, shaft: 1 },                     // 5 bottine chelsea
  ];
  M.TYPES = T.length;
  M.LEVE = 0.03; // talons : le passant est surélevé d'autant
  
  const SOLE = [[-0.8, 0], [-0.3, 0], [0.3, 0], [0.8, 0], [1, 0.35], [1, 1], [0.35, 1], [-0.35, 1], [-1, 1], [-1, 0.35]];
  const sse = (c) => Math.sign(c) * Math.pow(Math.abs(c), 0.6);

  M.chaussures = function (geo, meta, v) {
    const A = geo.attributes, P = A.position, R = A.aReg, n0 = P.count;
    const pos = [], nor = [], col = [], reg = [], jw = [], idx = [];
    const ancien = [];
    for (let k = 0; k < n0; k++) if (Math.round(R.getX(k)) === 0 && P.getY(k) < 0.5) ancien.push(k);
    if (!ancien.length) return;
    // finesse selon le LOD (nb de sommets du corps) : L0 fin, L1 moyen, L2 très simple — sinon les 6 modèles × 2 pieds pèsent plus que le corps
    const q = n0 > 9000 ? 0 : n0 > 2500 ? 1 : 2, NR = [11, 7, 5][q], NSH = [14, 10, 6][q];
    const SO = q < 2 ? SOLE : [[-1, 0], [1, 0], [1, 1], [-1, 1]];
    for (const k of ancien) R.setX(k, 7); // ancien pied : chaussette ou peau selon le modèle
    for (const cote of [-1, 1]) {
      const pied = ancien.filter((k) => Math.sign(P.getZ(k)) === cote);
      const jambe = []; for (let k = 0; k < n0; k++) if (Math.sign(P.getZ(k)) === cote && P.getY(k) < 0.3 && Math.abs(P.getZ(k)) > 0.02) jambe.push(k);
      if (pied.length < 20) continue;
      let x0 = 9, x1 = -9; for (const k of pied) { x0 = Math.min(x0, P.getX(k)); x1 = Math.max(x1, P.getX(k)); }
      const NB = 24, zmin = new Array(NB).fill(9), zmax = new Array(NB).fill(-9), ymax = new Array(NB).fill(-9);
      const bin = (x) => Math.max(0, Math.min(NB - 1, Math.floor((x - x0) / (x1 - x0) * NB)));
      for (const k of pied) { const b = bin(P.getX(k)); zmin[b] = Math.min(zmin[b], P.getZ(k)); zmax[b] = Math.max(zmax[b], P.getZ(k)); ymax[b] = Math.max(ymax[b], P.getY(k)); }
      for (let b = 0; b < NB; b++) if (zmin[b] > 8) { const o = b > 0 ? b - 1 : b + 1; zmin[b] = zmin[o]; zmax[b] = zmax[o]; ymax[b] = ymax[o]; }
      const env = (x) => { // enveloppe dilatée d'une case
        if (x < x0 - 1e-4 || x > x1 + 1e-4) return null;
        const b = bin(x); let a = 9, c = -9, y = -9;
        for (let d = -1; d <= 1; d++) { const q = Math.max(0, Math.min(NB - 1, b + d)); a = Math.min(a, zmin[q]); c = Math.max(c, zmax[q]); y = Math.max(y, ymax[q]); }
        return { zc: (a + c) / 2, hw: (c - a) / 2, y };
      };
      let Wm = 0, zcH = 0, zcT = 0; for (let b = 0; b < NB; b++) Wm = Math.max(Wm, (zmax[b] - zmin[b]) / 2);
      zcH = (zmin[0] + zmax[0]) / 2; zcT = (zmin[NB - 1] + zmax[NB - 1]) / 2; Wm += 0.005;
      // os par sommet : copiés du plus proche sommet de l'ancien pied (ou de la jambe pour la tige)
      const proche = (liste, x, y, z) => { let bk = liste[0], bd = 1e9; for (const k of liste) { const d = (P.getX(k) - x) ** 2 + (P.getY(k) - y) ** 2 + (P.getZ(k) - z) ** 2; if (d < bd) { bd = d; bk = k; } } return bk; };
      for (let ty = 0; ty < T.length; ty++) {
        const t = T[ty], xh = x0 - 0.012, xt = x1 + t.toe;
        const us = q === 0 ? (t.talon ? [0, 0.06, 0.12, 0.18, 0.205, 0.3, 0.4, 0.5, 0.6, 0.625, 0.72, 0.82, 0.91, 1] : [0, 0.05, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.95, 1])
          : q === 1 ? (t.talon ? [0, 0.1, 0.18, 0.205, 0.4, 0.6, 0.625, 0.82, 1] : [0, 0.1, 0.25, 0.45, 0.65, 0.82, 0.94, 1])
          : (t.talon ? [0, 0.18, 0.205, 0.6, 0.625, 1] : [0, 0.2, 0.5, 0.8, 1]);
        const plan = (u) => {
          let p = u < 0.18 ? Math.sqrt(Math.max(0, 1 - ((0.18 - u) / 0.18) ** 2)) : 1;
          if (t.pointe) { if (u > 0.62) p *= Math.pow(Math.max(0, (1 - u) / 0.38), 0.75); }
          else if (u > 0.72) p *= Math.sqrt(Math.max(0, 1 - ((u - 0.72) / 0.28) ** 2));
          return Math.max(0.0015, p * (1 - 0.09 * Math.exp(-(((u - 0.42) / 0.1) ** 2))));
        };
        const S = us.map((u) => {
          const x = xh + u * (xt - xh), e = env(x);
          const zc = e ? e.zc : (x < x0 ? zcH : zcT);
          const ys = t.spring ? t.sh + (t.st - t.sh) * Math.min(1, u / 0.7) : t.sh + (t.st - t.sh) * u;
          let hw = plan(u) * Wm; if (e && u > 0.02 && u < 0.98) hw = Math.max(hw, e.hw + 0.005);
          const base = ys - 0.003, toeTop = base + 0.012 + 0.036 * Math.sqrt(Math.max(0, Math.min(1, (1 - u) / 0.28)));
          let top = Math.max(e ? e.y + 0.006 : 0, Math.min(toeTop, base + 0.05), base + 0.012);
          if (u > 0.7) top = Math.min(top, Math.max(toeTop, e ? e.y + 0.006 : 0));
          let yb = -0.012, hs = hw + 0.004, ytop = ys;
          if (t.spring && u > 0.85) yb += (u - 0.85) * 0.06; // pointe relevée
          if (t.talon) {
            if (u <= 0.205) { yb = -0.042; hs = Math.max(0.006, hw * (u < 0.19 ? 0.42 : 0.6)); }
            else if (u < 0.6) { yb = ys - 0.007; }
            else yb = -0.042;
          }
          return { u, x, zc, hw, base, top, yb, hs, ytop };
        });
        const reg0 = 10 + ty * 4;
        const add = (x, y, z, c, r, src) => { pos.push(x, y, z); col.push(c[0], c[1], c[2]); reg.push(r); jw.push(src); return pos.length / 3 - 1; };
        const quad = (a, b, c, d, flip) => { if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
        const sens = (a, b, c, ox, oy, oz) => { // vrai si le triangle (a,b,c) regarde vers (ox,oy,oz) depuis son centre
          const p = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], A0 = p(a), B0 = p(b), C0 = p(c);
          const u1 = [B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]], u2 = [C0[0] - A0[0], C0[1] - A0[1], C0[2] - A0[2]];
          const nx = u1[1] * u2[2] - u1[2] * u2[1], ny = u1[2] * u2[0] - u1[0] * u2[2], nz = u1[0] * u2[1] - u1[1] * u2[0];
          return nx * ox + ny * oy + nz * oz > 0;
        };
        // --- dessus (bande ouverte du bord de semelle intérieur au bord extérieur) ---
        const ids = [], ouvert = [];
        for (const s of S) {
          const row = [], ov = [];
          for (let k = 0; k < NR; k++) {
            const th = Math.PI * k / (NR - 1); let lz = sse(Math.cos(th)), ly = Math.pow(Math.sin(th), 0.6), cl = 0;
            const H = s.top - s.base; let y = s.base + H * ly;
            if (t.rim && s.u < t.open && y > t.rim) {
              const lr = Math.max(0, Math.min(1, (t.rim - s.base) / H)), thr = Math.asin(Math.pow(lr, 1 / 0.6));
              cl = k * 2 < NR - 1 ? 1 : -1; lz = cl * Math.pow(Math.cos(thr), 0.6); ly = lr; y = t.rim;
            }
            const z = s.zc + s.hw * lz;
            row.push(add(s.x, y, z, [s.u, ly, (lz * cote + 1) / 2], reg0, proche(pied, s.x, Math.max(y, 0.01), z))); ov.push(cl);
          }
          ids.push(row); ouvert.push(ov);
        }
        const m = Math.floor(S.length / 2), kk = NR >> 1, fU = !sens(ids[m][kk], ids[m + 1][kk], ids[m + 1][kk + 1], 0, 1, 0);
        for (let i = 0; i + 1 < S.length; i++) for (let k = 0; k + 1 < NR; k++) {
          if (ouvert[i][k] * ouvert[i][k + 1] < 0 || ouvert[i + 1][k] * ouvert[i + 1][k + 1] < 0) continue; // ouverture du mocassin / de l'escarpin
          quad(ids[i][k], ids[i + 1][k], ids[i + 1][k + 1], ids[i][k + 1], fU);
        }
        // --- semelle (anneau fermé + bouchons) ---
        const so = [];
        for (const s of S) so.push(SO.map(([lz, ly]) => {
          const y = s.yb + (s.ytop - s.yb) * ly, z = s.zc + s.hs * lz;
          return add(s.x, y, z, [s.u, ly, (lz * cote + 1) / 2], reg0 + 1, proche(pied, s.x, 0.0, z));
        }));
        const b0 = q < 2 ? 1 : 0, fS = !sens(so[m][b0], so[m + 1][b0], so[m + 1][b0 + 1], 0, -1, 0);
        for (let i = 0; i + 1 < S.length; i++) for (let k = 0; k < SO.length; k++) { const k2 = (k + 1) % SO.length; quad(so[i][k], so[i + 1][k], so[i + 1][k2], so[i][k2], fS); }
        for (const [i, dir] of [[0, -1], [S.length - 1, 1]]) {
          const s = S[i], c = add(s.x + dir * 0.001, (s.yb + s.ytop) / 2, s.zc, [s.u, 0.5, 0.5], reg0 + 1, proche(pied, s.x, 0.0, s.zc));
          for (let k = 0; k < SO.length; k++) { const a = so[i][k], b = so[i][(k + 1) % SO.length]; if (sens(c, a, b, dir, 0, 0)) idx.push(c, a, b); else idx.push(c, b, a); }
        }
        // --- tige (montante, chelsea) autour de la cheville ---
        if (t.shaft && jambe.length) {
          let ax = 9, bx = -9, az = 9, bz = -9;
          for (const k of jambe) { const y = P.getY(k); if (y < 0.12 || y > 0.19) continue; ax = Math.min(ax, P.getX(k)); bx = Math.max(bx, P.getX(k)); az = Math.min(az, P.getZ(k)); bz = Math.max(bz, P.getZ(k)); }
          if (bx > ax) {
            const cx = (ax + bx) / 2, cz = (az + bz) / 2, rx = (bx - ax) / 2 + 0.007, rz = (bz - az) / 2 + 0.007, ys = q === 0 ? [0.075, 0.095, 0.115, 0.135, 0.15, 0.163, 0.172] : [0.075, 0.115, 0.15, 0.172];
            const sh = ys.map((y, j) => { const g = j === 0 ? 1.12 : 1; const row = [];
              for (let k = 0; k < NSH; k++) { const a = 2 * Math.PI * k / NSH, x = cx + rx * g * Math.cos(a), z = cz + rz * g * Math.sin(a);
                row.push(add(x, y, z, [k / NSH, (y - ys[0]) / (ys[ys.length - 1] - ys[0]), cote < 0 ? 0 : 1], reg0 + 2, proche(jambe, x, y, z))); }
              return row; });
            const fT = !sens(sh[1][0], sh[1][1], sh[2][1], 1, 0, 0);
            for (let j = 0; j + 1 < ys.length; j++) for (let k = 0; k < NSH; k++) { const k2 = (k + 1) % NSH; quad(sh[j][k], sh[j][k2], sh[j + 1][k2], sh[j + 1][k], fT); }
          }
        }
      }
    }
    // normales lissées par pièce
    const nn = pos.length / 3; for (let i = 0; i < nn * 3; i++) nor.push(0);
    for (let f = 0; f < idx.length; f += 3) {
      const a = idx[f], b = idx[f + 1], c = idx[f + 2];
      const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
      const vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const i of [a, b, c]) { nor[i * 3] += nx; nor[i * 3 + 1] += ny; nor[i * 3 + 2] += nz; }
    }
    for (let i = 0; i < nn; i++) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); if (l < 1e-12) { nor[i * 3 + 1] = 1; continue; } for (let d = 0; d < 3; d++) nor[i * 3 + d] /= l; }
    // fusion dans la géométrie (toutes les autres données recopiées de l'ancien pied le plus proche)
    const N = n0 + nn;
    for (const name in A) {
      const a = A[name], s = a.itemSize, C = a.array.constructor, out = new C(N * s); out.set(a.array.subarray(0, n0 * s));
      const sc = a.normalized ? (C === Uint8Array ? 255 : C === Uint16Array ? 65535 : 1) : 1;
      for (let i = 0; i < nn; i++) {
        const o = (n0 + i) * s, src = jw[i];
        let val = null;
        if (name === 'position') val = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
        else if (name === 'normal') val = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]];
        else if (name === 'color') val = [col[i * 3], col[i * 3 + 1], col[i * 3 + 2], 1];
        else if (name === 'aReg') val = [reg[i], s > 1 ? a.array[src * s + 1] : 0, s > 2 ? a.array[src * s + 2] : 0];  // (région, u, v atlas)
        if (val) for (let d = 0; d < s; d++) out[o + d] = val[d] * sc;
        else for (let d = 0; d < s; d++) out[o + d] = a.array[src * s + d];
      }
      const na = new THREE.BufferAttribute(out, s, a.normalized); geo.setAttribute(name, na);
    }
    const old = geo.index.array, I = new (N > 65535 ? Uint32Array : Uint16Array)(old.length + idx.length);
    I.set(old); for (let i = 0; i < idx.length; i++) I[old.length + i] = idx[i] + n0;
    geo.setIndex(new THREE.BufferAttribute(I, 1));
    geo.computeBoundingSphere(); geo.computeBoundingBox();
  };

  // ---------- atlas des logos : 8 lignes de 64 px, symbole (64×64) puis nom ----------
  let TEX = null;
  M.logoTex = function () {
    if (TEX) return TEX;
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const g = cv.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = g.lineCap = 'round';
    const POL = ['italic 900 40px sans-serif', '800 38px sans-serif', '700 40px serif', '600 30px serif', '800 40px sans-serif', '700 42px sans-serif', '700 40px sans-serif', '500 40px serif'];
    const sym = [
      (x, y) => { g.beginPath(); g.moveTo(x, y + 22); g.bezierCurveTo(x - 4, y + 10, x - 24, y + 8, x - 22, y - 6); g.bezierCurveTo(x - 20, y - 20, x - 4, y - 20, x, y - 8); g.bezierCurveTo(x + 4, y - 20, x + 20, y - 20, x + 22, y - 6); g.bezierCurveTo(x + 24, y + 8, x + 4, y + 10, x, y + 22); g.fill(); }, // cœur
      (x, y) => { g.lineWidth = 7; g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(x + 22 * Math.cos(a), y + 22 * Math.sin(a)); } g.closePath(); g.stroke(); },     // anneau hexagonal
      (x, y) => { g.lineWidth = 5; g.beginPath(); g.moveTo(x, y - 25); g.lineTo(x + 18, y); g.lineTo(x, y + 25); g.lineTo(x - 18, y); g.closePath(); g.stroke(); g.fillRect(x - 13, y - 2.5, 26, 5); }, // losange barré
      (x, y) => { g.beginPath(); g.arc(x - 2, y, 22, 0, Math.PI * 2); g.arc(x + 8, y - 4, 18, 0, Math.PI * 2, true); g.fill('evenodd'); g.beginPath(); g.arc(x + 14, y + 12, 5, 0, Math.PI * 2); g.fill(); }, // croissant + point
      (x, y) => { g.beginPath(); g.moveTo(x - 26, y + 20); g.lineTo(x - 10, y - 18); g.lineTo(x, y + 2); g.lineTo(x + 10, y - 18); g.lineTo(x + 26, y + 20); g.lineTo(x + 16, y + 20); g.lineTo(x + 10, y + 4); g.lineTo(x, y + 20); g.lineTo(x - 10, y + 4); g.lineTo(x - 16, y + 20); g.closePath(); g.fill(); }, // deux sommets
      (x, y) => { g.lineWidth = 6; g.beginPath(); g.arc(x, y, 20, 0, Math.PI * 2); g.stroke(); g.fillRect(x - 6, y - 6, 12, 12); }, // anneau + carré
      (x, y) => { g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fill(); g.lineWidth = 5; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(x + 16 * Math.cos(a), y + 16 * Math.sin(a)); g.lineTo(x + 26 * Math.cos(a), y + 26 * Math.sin(a)); g.stroke(); } }, // soleil
      (x, y) => { g.lineWidth = 7; for (const d of [-9, 9]) { g.beginPath(); g.moveTo(x - 20, y + d + 9); g.lineTo(x, y + d - 9); g.lineTo(x + 20, y + d + 9); g.stroke(); } }, // double chevron
    ];
    for (let b = 0; b < 8; b++) {
      const y0 = (7 - b) * 64; sym[b](32, y0 + 32);
      g.font = POL[b]; g.textBaseline = 'middle'; g.textAlign = 'left';
      const w = g.measureText(M.MARQUES[b]).width, k = Math.min(1, 430 / w);
      g.save(); g.translate(72, y0 + 34); g.scale(k, 1); g.fillText(M.MARQUES[b], 0, 0); g.restore();
    }
    TEX = new THREE.CanvasTexture(cv); TEX.anisotropy = 4; TEX.name = 'ly-logos';
    return TEX;
  };

  // ---------- garde-robe ----------
  const pick = (r, w) => { let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; } return w.length - 1; };
  const one = (r, l) => l[Math.floor(r() * l.length) % l.length];
  const PAL = [
    () => [[0xf2f0ea, 0x1a1a1c], [0xf4f1ea, 0x1e3a6e], [0xf1eee8, 0xb0262c], [0x141416, 0xf2f0ea], [0xe9dfcf, 0x7a5a3a], [0x2c3a2e, 0xece6da]], // basket : blanche/noire + accent
    () => [[0xf2f0ea, 0x141416], [0x141416, 0xf2f0ea], [0x7a1e24, 0xf2efe8], [0x1e2e52, 0xf2efe8], [0xe9e4d8, 0x2a6a4a]],
    () => [[0x2a62d8, 0xf2f2f2], [0xe8402a, 0x1a1a1a], [0x1a1a1c, 0xd8ff3a], [0xeeeeee, 0xff5a2a], [0x6a3ad8, 0xf2f2f2], [0x18a088, 0x1a1a1a]],
    () => [[0x4a2a18, 0x1e120c], [0x141012, 0x0e0a0a], [0x5a1a22, 0x1e100c], [0x9a6a3a, 0x3a2414], [0x2a1a10, 0x140c08]],
    () => [[0x0c0c0e, 0x0c0c0e], [0xa8141e, 0x101012], [0xd8b49a, 0xd8b49a], [0x1a2e6a, 0x101012], [0xc8a050, 0x141414], [0xf0ece4, 0xf0ece4]], // jamais de semelle rouge
    () => [[0x5a3a22, 0x1e1410], [0x141214, 0x0e0c0c], [0x8a6a4a, 0x9a7a52], [0x3a2a20, 0x9a7a52]],
  ];
  /** Style complet d'un passant (rnd : générateur 0..1 propre au passant). */
  M.tirage = function (r, femme) {
    const ty = femme ? pick(r, [0.24, 0.08, 0.16, 0.12, 0.22, 0.18]) : pick(r, [0.34, 0.14, 0.22, 0.18, 0, 0.12]);
    const [c, a] = one(r, PAL[ty]());
    return { type: ty, col: c, acc: a, bs: Math.floor(r() * 8), bt: Math.floor(r() * 8),
      ts: pick(r, [0.3, 0.18, 0.12, 0.1, 0.1, 0.06, 0.08, 0.06]), bst: pick(r, [0.45, 0.2, 0.15, 0.2]), sock: r() < 0.5 ? 1 : 0 };
  };
  /** aSh : x = type + 8·marque chaussure + 64·marque haut + 512·chaussette foncée ; y = couleur ; z = accent/semelle ; w = haut + 8·bas + 64·poitrine(cm). */
  M.pack = function (s, chestCm, out) {
    out[0] = s.type + 8 * s.bs + 64 * s.bt + 512 * s.sock + 1024 * (s.bain || 0); out[1] = s.col; out[2] = s.acc; out[3] = s.ts + 8 * s.bst + 64 * chestCm;
    return out;
  };
})();
