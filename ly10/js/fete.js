/* LY10 : gens qui font la fête (toit, bars, rue de nuit…). Outil commun à toutes les scènes du lot 1 bis.
   1. Poses « cuites » : au premier usage, on calcule pour chaque morphologie une boucle de 4 s par geste (trinquer, rire, danser, filmer…)
      à partir de la respiration captée (clip « attente ») ; bras orientés, bassin déplacé, jambes résolues pour garder les pieds au sol.
      Ces poses vont dans une texture lue par le même shader que la foule : une personne qui danse coûte autant qu'un passant.
   2. Groupes : choix des gestes, jamais deux voisins dans la même pose, ceux qui trinquent le font ensemble.
   3. Objets en main (verres, téléphone) : suivent la main, seulement de près.
   Repère du corps : x avant, y haut, z vers sa droite. */
(function () {
  const LY = window.LY = window.LY || {};
  const F = LY.Fete = {}, N = 40, FPS = 10, V3 = THREE.Vector3, lerp = (a, b, t) => a + (b - a) * t;
  const mixD = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const cloche = (u, a, b, c, d) => { const s = (x) => x * x * (3 - 2 * x); return u < a || u > d ? 0 : u < b ? s((u - a) / (b - a)) : u > c ? s((d - u) / (d - c)) : 1; };
  /* Directions des bras : [avant, haut, vers l'extérieur]. S = outils de pose (voir cuit). u : 0 → 1 sur la boucle, p = 2πu ; huit temps par boucle. */
  const VERRE = [[0.18, -0.95, 0.24], [0.80, 0.42, -0.30]], BAS = [[0.05, -0.98, 0.20], [0.72, -0.30, -0.10]], HANCHE = [[-0.30, -0.78, 0.55], [0.42, -0.42, -0.80]];
  const s1 = Math.sin, TAU = Math.PI * 2;
  const POSES = {
    verre: { m: 'R', f(S, u, p) { const b = cloche(u, 0.30, 0.42, 0.55, 0.68); S.racine(0, 0, 0.025 * s1(p), 0, 0.03 * s1(p)); S.bras('R', mixD(VERRE[0], [0.52, -0.80, 0.30], b), mixD(VERRE[1], [0.42, 0.80, -0.42], b)); S.tete(0.10 * b, 0.22 * s1(p + 1) * (1 - b), 0.04 * s1(2 * p)); } },
    trinque: { m: 'R', f(S, u, p) { const b = cloche(u, 0.12, 0.28, 0.56, 0.74), k = b * 0.05 * Math.max(0, s1(TAU * 5 * u)); S.racine(0.03 * b, 0, 0.012 * s1(p), 0, 0); S.bras('R', mixD(VERRE[0], [0.78, -0.46 + k, 0.08], b), mixD(VERRE[1], [0.84, 0.52 + k, -0.06], b)); S.buste(-0.05 * b, 0.12 * b, 0); S.tete(0.10 * b, -0.06 * b, 0.03 * s1(2 * p)); } },
    rit: { m: 'R', f(S, u, p) { const b = cloche(u, 0.05, 0.20, 0.72, 0.95), h = b * s1(TAU * 9 * u); S.racine(0, 0, 0.02 * s1(p), 0, 0); S.bras('R', BAS[0], [0.78, 0.05, -0.15]); S.bras('L', mixD([0.1, -0.97, 0.18], [0.34, -0.86, 0.36], b), mixD([0.35, -0.90, 0.0], [0.42, 0.32, -0.84], b)); S.buste(0.16 * b * (0.7 + 0.3 * s1(2 * p)) + 0.018 * h, 0.10 * s1(p), 0.03 * h); S.tete(0.26 * b + 0.03 * h, 0.18 * s1(p + 2), 0.10 * b); } },
    filme: { m: 'R', o: 't', f(S, u, p) { S.racine(0, 0, 0.018 * s1(p), 0.16 * s1(p), 0); S.bras('R', [0.62, -0.70, 0.14], [0.52, 0.82, -0.22]); S.bras('L', [0.60, -0.72, 0.16], [0.50, 0.78, -0.40]); S.tete(-0.04, 0, 0.03 * s1(p)); } },
    selfie: { m: 'R', o: 't', f(S, u, p) { S.racine(0, 0, 0.012 * s1(p), 0, 0.03); S.bras('R', [0.86, 0.02 + 0.03 * s1(p), 0.36], [0.90, 0.40, 0.10]); S.bras('L', HANCHE[0], HANCHE[1]); S.buste(0.03, 0.10, 0.05); S.tete(0.05, 0.12 * s1(p) + 0.1, 0.13); } },
    pose: { f(S, u, p) { S.racine(0, 0, 0.03 + 0.012 * s1(p), 0, 0.05); S.bras('L', HANCHE[0], HANCHE[1]); S.bras('R', [0.28, -0.80, 0.46], [0.36, 0.90, 0.10]); S.buste(0.04, -0.16, -0.05); S.tete(0.04, 0.14 + 0.08 * s1(p), -0.12 + 0.03 * s1(2 * p)); } },
    parle: { m: 'R', f(S, u, p) { S.racine(0, 0, 0.022 * s1(p), 0, 0.02 * s1(p)); S.bras('R', BAS[0], [0.82, 0.12, -0.22]); S.bras('L', [0.32, -0.88, 0.28 + 0.08 * s1(2 * p)], [0.80, 0.18 + 0.30 * s1(3 * p), 0.10 + 0.32 * s1(2 * p + 1)]); S.buste(-0.03, 0.08 * s1(p), 0); S.tete(0.05 * s1(3 * p), 0.20 * s1(p + 0.6), 0.05 * s1(2 * p)); } },
    ecoute: { m: 'R', f(S, u, p) { S.racine(0, 0, -0.035 + 0.01 * s1(p), 0, -0.04); S.bras('R', [0.12, -0.96, 0.22], [0.70, 0.52, -0.42]); S.bras('L', HANCHE[0], HANCHE[1]); S.buste(0.02, -0.06, 0.03); S.tete(0.09 * s1(4 * p) * cloche(u, 0.1, 0.2, 0.5, 0.6), -0.16 + 0.10 * s1(p), 0.07); } },
    danse1: { f(S, u, p) { const t = 8 * p, k = s1(t / 2); S.racine(0.02 * s1(t), -0.045 - 0.035 * Math.cos(t), 0.055 * k, 0.12 * k, 0.07 * k); S.bras('R', [0.45, -0.62 + 0.10 * s1(t), 0.55], [0.35, 0.92, 0.10 + 0.2 * k]); S.bras('L', [0.45, -0.62 - 0.10 * s1(t), 0.55], [0.35, 0.92, 0.10 - 0.2 * k]); S.buste(0.03, -0.20 * k, -0.10 * k); S.tete(0.06 * Math.cos(t), 0.12 * s1(p), 0.06 * k); } },
    danse2: { f(S, u, p) { const t = 8 * p, k = s1(t / 2), q = s1(t / 4); S.racine(0, -0.05 - 0.03 * Math.cos(t), 0.09 * q, 0.22 * k, 0.05 * k); S.pas('L', 0, Math.max(0, -Math.cos(t / 4)) * 0.05, 0.05); S.pas('R', 0, Math.max(0, Math.cos(t / 4)) * 0.05, 0.05); S.bras('R', [0.45 * k, -0.86, 0.36], [0.72, 0.10 + 0.35 * k, -0.30]); S.bras('L', [-0.45 * k, -0.86, 0.36], [0.72, 0.10 - 0.35 * k, -0.30]); S.buste(-0.05, -0.30 * k, 0.05 * k); S.tete(0.08 * Math.cos(t), -0.10 * k, 0.05 * q); } },
    danse3: { f(S, u, p) { const t = 8 * p, k = s1(t / 2); S.racine(0, -0.03 - 0.025 * Math.cos(t), -0.05 * k, -0.10 * k, -0.08 * k); S.bras('R', [0.28 + 0.12 * k, 0.72, 0.42], [0.20, 0.95, -0.25 + 0.30 * k]); S.bras('L', HANCHE[0], HANCHE[1]); S.buste(0.06, 0.12 * k, 0.12 * k); S.tete(0.12, 0.10 * k, -0.08 * k); } },
    danse4: { m: 'R', f(S, u, p) { const t = 8 * p, k = s1(t / 2); S.racine(0.015 * s1(t), -0.03 - 0.03 * Math.cos(t), 0.05 * k, 0.08 * k, 0.06 * k); S.bras('R', [0.50, -0.70, 0.40], [0.62, 0.74, -0.10]); S.bras('L', [0.20, 0.05 + 0.12 * k, 0.92], [0.40, 0.88, 0.15 + 0.2 * k]); S.buste(0.02, -0.12 * k, -0.08 * k); S.tete(0.10 * Math.cos(t), 0.15 * s1(p + 1), 0.07 * k); } },
    assis: { m: 'R', h: 0.47, f(S, u, p) { S.assis(0.47, 0.42, 0.10); S.bras('R', [0.35, -0.88, 0.20], [0.80, 0.42 + 0.04 * s1(p), -0.35]); S.bras('L', [0.42, -0.86, 0.14], [0.86, -0.40, -0.25]); S.buste(0.06, 0.10 * s1(p), 0); S.tete(0.03 * s1(3 * p), 0.30 * s1(p + 1), 0.04 * s1(2 * p)); } },
    assis2: { h: 0.47, f(S, u, p) { const b = cloche(u, 0.2, 0.32, 0.6, 0.75); S.assis(0.47, 0.36, 0.05); S.bras('R', mixD([0.42, -0.86, 0.14], [0.40, -0.76, 0.40], b), mixD([0.86, -0.40, -0.25], [0.76, 0.42 + 0.2 * s1(4 * p), 0.20], b)); S.bras('L', [0.42, -0.86, 0.14], [0.84, -0.42, -0.32]); S.buste(-0.10, 0.16 * s1(p), 0.03); S.tete(0.06 + 0.08 * b, 0.26 * s1(p + 2), -0.08); } },
    accoude: { m: 'R', f(S, u, p) { S.racine(0, -0.02, 0.03 + 0.01 * s1(p), 0, 0.05); S.bras('R', [0.55, -0.74, 0.40], [0.90, 0.16, -0.40]); S.bras('L', [0.50, -0.78, 0.36], [0.80, 0.02, -0.58]); S.buste(-0.12, 0.10, 0); S.tete(0.10, 0.30 * s1(p) + 0.1, 0.05 * s1(2 * p)); } },
    barman: { m: 'R', o: 's', f(S, u, p) { const b = cloche(u, 0.05, 0.15, 0.60, 0.72), k = b * 0.10 * s1(TAU * 10 * u); S.racine(0, 0, 0.015 * s1(p), 0.05 * s1(p), 0); S.bras('R', mixD([0.40, -0.86, 0.26], [0.62, -0.42 + k, 0.44], b), mixD([0.86, 0.10, -0.42], [0.52, 0.66 + k, -0.62], b)); S.bras('L', mixD([0.40, -0.86, 0.26], [0.64, -0.46 + k, 0.30], b), mixD([0.86, 0.06, -0.48], [0.44, 0.70 + k, -0.28], b)); S.buste(-0.04, 0.10 * b, 0); S.tete(-0.10 * (1 - b), 0.14 * s1(p), 0.04); } },
    platines: { f(S, u, p) { const t = 8 * p, k = s1(t / 2), b = cloche(u, 0.35, 0.45, 0.80, 0.92); S.racine(0, -0.02 - 0.012 * Math.cos(t), 0.02 * k, 0, 0.02 * k); S.bras('R', [0.42, -0.84, 0.30], [0.90, -0.06 + 0.04 * k, -0.12 + 0.1 * s1(2 * p)]); S.bras('L', mixD([0.42, -0.84, 0.30], [0.20, -0.30, 0.92], b), mixD([0.90, -0.06 - 0.04 * k, -0.10], [0.05, 0.86, -0.50], b)); S.buste(-0.10, 0.06 * s1(p), 0); S.tete(-0.08 + 0.09 * Math.cos(t), 0.12 * b, 0.10 * b); } }
  };
  F.POSES = POSES;
  /** Cuit les poses des variantes demandées → { tex, de: [clips par variante], main: positions des objets }. Une seule fois par liste de variantes. */
  const cuits = {};
  F.poses = function (vars) {
    const cle = vars.join(); if (cuits[cle]) return cuits[cle];
    const G = LY.Glb, M = G.anim.meta, noms = Object.keys(POSES), OS = M.os, NB = OS.length, ix = (n) => OS.indexOf(n), src = G.anim.tex.image.data, W = M.width;
    const L = vars.length * noms.length * N, Hm = 2040, bl = Math.ceil(L / Hm), out = new Uint16Array(W * bl * Hm * 4), hf = THREE.DataUtils.toHalfFloat, de = [], main = [];
    const DESC = OS.map((_, b) => { const r = []; for (let j = 0; j < NB; j++) { let q = j; while (q > b) q = M.parent[q]; if (q === b) r.push(j); } return r; });
    const m = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q = new THREE.Quaternion(), a = new V3(), b = new V3(), c = new V3(), d = new V3(), X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
    let ligne = 0;
    for (const v of vars) {
      const mv = M.variants[v], h = mv.h.map((p) => new V3(p[0], p[1], p[2])), t = mv.t.map((p) => new V3(p[0], p[1], p[2])), S = h.map(() => new THREE.Matrix4()), S0 = h.map(() => new THREE.Matrix4()), at = mv.clips.attente;
      const app = (o, mat) => { for (const j of DESC[o]) S[j].premultiply(mat); };
      const P = (o, r) => r.copy(h[o]).applyMatrix4(S[o]), E = (o, r) => r.copy(t[o]).applyMatrix4(S[o]);
      const pivot = (o, quat) => { P(o, c); m.makeRotationFromQuaternion(quat); d.copy(c).applyQuaternion(quat); m.setPosition(c.x - d.x, c.y - d.y, c.z - d.z); app(o, m); };
      const vise = (o, D) => { P(o, a); E(o, b); b.sub(a).normalize(); a.copy(D).normalize(); pivot(o, q.setFromUnitVectors(b, a)); };
      const tour = (o, x, y, z) => { if (z) pivot(o, q.setFromAxisAngle(Z, z)); if (y) pivot(o, q.setFromAxisAngle(Y, y)); if (x) pivot(o, q.setFromAxisAngle(X, x)); };
      const D = new V3(), pieds = {}, dec = {};
      const O = {
        racine(dx, dy, dz, lacet, roulis) { P(0, c); m.makeRotationFromQuaternion(q.setFromEuler(new THREE.Euler(roulis, lacet, 0))); d.copy(c).applyMatrix4(m); m.setPosition(c.x - d.x + dx, c.y - d.y + dy, c.z - d.z + dz); app(0, m); O.redresse(roulis); },
        redresse(r) { if (r) tour(ix('spine03'), -r, 0, 0); },   // les épaules restent à niveau quand la hanche tombe
        assis(hs, av, ec) { const ha = P(ix('upperleg_L'), a).y; O.racine(0, hs + 0.085 - ha, 0, 0, 0); O.siege = [av, ec]; },
        pas(c1, x, y, z) { dec[c1] = [x, y, z]; },
        bras(c1, haut, bas) { const s = c1 === 'R' ? 1 : -1; O.apres.push([c1, s, haut, bas]); },
        buste(av, lacet, cote) { tour(ix('spine05'), cote * 0.4, lacet * 0.4, av * 0.4); tour(ix('spine03'), cote * 0.6, lacet * 0.6, av * 0.6); O.by = lacet; },  // av > 0 : vers l'arrière
        tete(av, lacet, cote) { tour(ix('neck'), cote * 0.4, lacet * 0.4, av * 0.4); tour(ix('head'), cote * 0.6, lacet * 0.6, av * 0.6); }
      };
      const cl = {}, mn = {}; de[v] = cl; main[v] = mn;
      for (const nom of noms) { const po = POSES[nom], row = ligne, mains = po.m ? new Float32Array(N * 3) : null;
        for (let i = 0; i < N; i++, ligne++) {
          const u = i / N, fr = u * at.n, i0 = Math.floor(fr), k = fr - i0, r0 = at.row + i0 % at.n, r1 = at.row + (i0 + 1) % at.n;
          for (let o = 0; o < NB; o++) { const A = (r0 * W + o * 3) * 4, B = (r1 * W + o * 3) * 4, e = []; for (let j = 0; j < 12; j++) e.push(lerp(src[A + j], src[B + j], k)); S[o].set(...e, 0, 0, 0, 1); S0[o].copy(S[o]); }
          for (const c1 of 'LR') pieds[c1] = P(ix('foot_' + c1), new V3()); dec.L = dec.R = null; O.siege = null; O.apres = []; O.by = 0;
          po.f(O, u, u * TAU);
          for (const [c1, s, haut, bas] of O.apres) { // bras dans le repère du buste
            for (const [os, w] of [['upperarm_', haut], ['lowerarm_', bas], ['hand_', bas]]) { D.set(w[0], w[1], w[2] * s).applyAxisAngle(Y, O.by); vise(ix(os + c1), D); } }
          for (const c1 of 'LR') { const s = c1 === 'R' ? 1 : -1, iu = ix('upperleg_' + c1), il = ix('lowerleg_' + c1), ip = ix('foot_' + c1), ha = P(iu, new V3()), ge = P(il, new V3()), ch = P(ip, new V3()), l1 = ha.distanceTo(ge), l2 = ge.distanceTo(ch), ci = pieds[c1].clone();
            if (O.siege) { ci.x = ha.x + O.siege[0] + (c1 === 'R' ? 0.05 : -0.03); ci.z = ha.z + s * O.siege[1] * 0.4; } if (dec[c1]) ci.add(d.set(dec[c1][0], dec[c1][1], dec[c1][2] * s));
            const w = ci.clone().sub(ha), l = Math.min(w.length(), (l1 + l2) * 0.9995); w.normalize(); const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
            const pole = new V3(1, 0.2, s * 0.12); pole.addScaledVector(w, -pole.dot(w)).normalize(); const gn = ha.clone().addScaledVector(w, x).addScaledVector(pole, y);
            vise(iu, D.copy(gn).sub(ha)); P(il, ge); vise(il, D.copy(ci).sub(ge));
            m2.copy(S[ip]).setPosition(0, 0, 0).transpose(); m.copy(S0[ip]).setPosition(0, 0, 0).multiply(m2); pivot(ip, q.setFromRotationMatrix(m)); }
          if (mains) { const o = ix('hand_' + po.m); P(o, a); E(o, b); mains.set([lerp(a.x, b.x, 0.95) + 0.012, lerp(a.y, b.y, 0.95), lerp(a.z, b.z, 0.95) - 0.028], i * 3); }
          const bx = Math.floor(ligne / Hm) * W, y0 = ligne % Hm;
          for (let o = 0; o < NB; o++) { const e = S[o].elements, w = (y0 * W * bl + bx + o * 3) * 4; for (let j = 0; j < 3; j++) { out[w + j * 4] = hf(e[j]); out[w + j * 4 + 1] = hf(e[4 + j]); out[w + j * 4 + 2] = hf(e[8 + j]); out[w + j * 4 + 3] = hf(e[12 + j]); } }
        }
        cl[nom] = { row, n: N, fps: FPS }; mn[nom] = mains; }
    }
    const tex = new THREE.DataTexture(out, W * bl, Hm, THREE.RGBAFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    return (cuits[cle] = { tex, de, main });
  };

  /** Courbe de monde selon l'heure : F.taux([[heure, part], …]) avec des heures croissantes, au-delà de 24 pour la nuit (25 = 1 h du matin). */
  F.taux = function (C, h) { h = h == null ? LY.heure || 0 : h; if (h < C[0][0]) h += 24; if (h >= C[C.length - 1][0]) return C[C.length - 1][1]; let i = 0; while (h >= C[i + 1][0]) i++; const a = C[i], b = C[i + 1]; return lerp(a[1], b[1], (h - a[0]) / (b[0] - a[0])); };

  /* ---------- Groupes ---------- */
  const JEUX = { // gestes possibles autour d'un centre ; le premier mène
    toast: ['trinque', 'trinque', 'trinque', 'rit'], rire: ['parle', 'rit', 'ecoute', 'verre'], danse: ['danse1', 'danse3', 'danse2', 'danse4'], film: ['filme', 'danse3', 'danse1', 'pose'], cause: ['verre', 'parle', 'rit', 'ecoute']
  };
  const TENUE = { f: [0x7a1230, 0x14523f, 0x1a1a22, 0x24407a, 0xb08a3c, 0x5a2a6e, 0xc8bfb0, 0x8a3a1e, 0x2a6a72, 0x9a2a5a], h: [0x1a1c24, 0x232a3c, 0x2e2a28, 0x3a3f48, 0x4a2430, 0x15151a, 0x5a5348] };
  let numero = 0, nF = 0, nH = 0;   // tirages en suite : deux voisins n'ont ni la même personne ni la même couleur
  /** Un groupe de n personnes autour de (x, z). jeu : voir JEUX. r : tirage 0..1. Rend des fiches pour F.scene. */
  F.groupe = function (x, z, n, jeu, r, o) {
    const L = [], a = o && o.a != null ? o.a : r() * TAU, R = (jeu === 'danse' ? 0.55 : 0.40) + n * 0.09, t = r(), J = JEUX[jeu], c0 = Math.floor(r() * 10); let f = r() < 0.5;
    for (let i = 0; i < n; i++, f = !f) { const w = a + i / n * TAU + (r() - 0.5) * 0.3, g = jeu === 'film' && i > 0; let px = x + R * Math.cos(w), pz = z + R * Math.sin(w), yaw = Math.atan2(pz - z, x - px);
      if (g) { const e = a + Math.PI + (i - n / 2) * 0.8; px = x + R * Math.cos(e); pz = z + R * Math.sin(e); yaw = Math.atan2(-(z + R * Math.sin(a) - pz), x + R * Math.cos(a) - px); }
      L.push(F.gens({ x: px, z: pz, yaw: yaw + (jeu === 'danse' ? (r() - 0.5) * 0.9 : 0), femme: f, clip: J[i % J.length], t: jeu === 'toast' ? t : r(), c: c0 + i * 3, r })); }
    return L;
  };
  F.gens = function (q) { const S = LY.Glb.SOIREE || { f: [4, 5, 10, 11], h: [0, 1, 2] }, T = q.femme ? S.f : S.h, C = q.femme ? TENUE.f : TENUE.h, id = numero++, n = q.femme ? nF++ : nH++, k = q.c != null ? q.c + n : n * 3;
    return Object.assign({ id, v: T[n % T.length], haut: C[k % C.length], bas: q.femme ? C[k % C.length] : C[k % C.length], s: 0.95 + ((id * 37) % 11) / 100, vit: 0.94 + ((id * 53) % 13) / 100, t: ((id * 61) % 97) / 97 }, q); };

  /** Une scène de gens : { group, anime(n), vider() }. liste : fiches ; o.soir : tenues de soirée ; o.y : sol ; o.objets : { v: [[géo, mat]…], t: […], s: […] }. */
  F.scene = function (liste, o) {
    const G = LY.Glb, grp = new THREE.Group(); grp.name = o.nom || 'fete'; let FD = null, etat = 0, C = null, OB = null; const vars = [...new Set(liste.map((p) => p.v))].sort((a, b) => a - b);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new V3(), un = new V3(1, 1, 1), ey = new THREE.Euler(0, 0, 0, 'YXZ'), cw = new V3(), HUM = { rit: 3.2, trinque: 1.4, pose: 1.45, selfie: 1.45, danse1: 1.35, danse3: 1.4, danse2: 1.2, danse4: 1.3, parle: 1.2, ecoute: 1.12 };
    function charge() { etat = 1; const suite = () => { C = F.poses(vars); FD = G.foule(liste.length, { soir: !!o.soir, clips: C, variantes: vars, shadow: false }); grp.add(FD.group); etat = 2; };
      if (o.soir) G.chargeSoiree(vars).then((ok) => { if (ok && etat === 1) suite(); else if (!ok) etat = -1; }); else suite(); }
    function objets() { OB = {}; for (const k in o.objets) OB[k] = o.objets[k].map(([g, mt, ordre]) => { const im = new THREE.InstancedMesh(g, mt, liste.length); im.count = 0; im.frustumCulled = false; if (ordre) im.renderOrder = ordre; grp.add(im); return im; }); }
    /* Arrivées et départs : la présence de chacun ne change que hors du champ de la caméra (ou au premier passage, ou si l'heure a sauté). */
    let la = null, h0 = -1; const fr = new THREE.Frustum(), bo = new THREE.Sphere(new V3(), 1.2);
    function presence(n) {
      const h = LY.heure || 0, saut = !la || Math.abs(((h - h0 + 36) % 24) - 12) > 0.15; h0 = h; if (!la) la = new Uint8Array(liste.length);
      let c = 0, change = saut; if (!saut) for (let i = 0; i < la.length; i++) if (la[i] !== (i < n ? 1 : 0)) { change = true; break; }
      if (change) { if (!saut) { const k = LY.camera; fr.setFromProjectionMatrix(m.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse)); }
        for (let i = 0; i < la.length; i++) { const v = i < n ? 1 : 0, p = liste[i]; if (la[i] === v) continue;
          if (!saut) { bo.center.set(p.x, (o.y || 0) + 0.9, p.z).applyMatrix4(grp.matrixWorld); if (fr.intersectsSphere(bo)) continue; } if (v && o.libre && !o.libre(p)) continue; la[i] = v; } }
      for (let i = 0; i < la.length; i++) c += la[i]; return c; }
    const api = { group: grp, liste, get etat() { return etat; }, n: 0, present: (i) => !!la && la[i] === 1,
      pris: (p) => !!la && liste.some((q, i) => la[i] && Math.hypot(q.x - p.x, q.z - p.z) < 0.6),
      anime(n) { if (!etat) { if (G && G.ready && !G.failed && G.anim && G.humains.length && LY.Glb.chargeSoiree) charge(); return; } if (etat !== 2) return; if (!OB && o.objets) objets();
        n = api.n = presence(Math.round(Math.min(n, liste.length))); grp.visible = n > 0; if (!n) return; const now = performance.now() / 1000, nb = {}; FD.begin(); LY.camera.getWorldPosition(cw); grp.worldToLocal(cw); const pres = LY.gfx.lod < 2 ? 7 : 16;
        for (let i = 0; i < liste.length; i++) { if (!la[i]) continue; const p = liste[i], P = POSES[p.clip], dh = (p.h || P.h || 0) - (P.h || 0), y = o.y + dh; FD.add(p.v, p.x, y, p.z, p.yaw, p.s, p.haut, p.bas, 0, 0, 0, null, { id: p.id, clip: p.clip, t: p.t, vit: p.clip === 'trinque' ? 1 : p.vit, hum: HUM[p.clip], uni: !!o.soir });
          const k = P.m && !p.vide ? P.o || 'v' : null; if (!k || !OB || !OB[k] || Math.hypot(p.x - cw.x, p.z - cw.z) > pres) continue;
          const mn = C.main[p.v][p.clip], f = (((now * FPS * (p.clip === 'trinque' ? 1 : p.vit) + p.t * N) % N) + N) % N, i0 = Math.floor(f) * 3, i1 = (Math.floor(f) + 1) % N * 3, e = f - Math.floor(f), s = 0.97 + (p.s - 1) * 0.5, lv = o.soir && G.SOIREE.f.includes(p.v) ? LY.Mode.LEVE : 0;
          p3.set(lerp(mn[i0], mn[i1], e) * s, lerp(mn[i0 + 1], mn[i1 + 1], e) * s + lv, lerp(mn[i0 + 2], mn[i1 + 2], e) * s).applyAxisAngle(Y1, p.yaw); p3.x += p.x; p3.y += y; p3.z += p.z;
          if (k === 't') ey.set(-0.12, p.yaw - Math.PI / 2, 0); else { ey.set(0, p.yaw, 0); p3.y -= 0.055; } q.setFromEuler(ey); m.compose(p3, q, un); const c = nb[k] = (nb[k] || 0) + 1; for (const im of OB[k]) im.setMatrixAt(c - 1, m); }
        FD.end(); for (const k in OB || {}) for (const im of OB[k]) { im.count = nb[k] || 0; im.instanceMatrix.needsUpdate = true; } },
      vider() { etat = 0; la = null; api.n = 0; if (OB) for (const k in OB) OB[k].forEach((im) => im.dispose()); OB = null; grp.traverse((x) => { if (x.isInstancedMesh) { if (x.name !== 'obj' && x.parent !== grp) x.geometry.dispose(); x.dispose(); } }); grp.clear(); FD = null; } };
    return api;
  };
  const Y1 = new V3(0, 1, 0);
})();
