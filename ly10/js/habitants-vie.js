/* LY10 — Les habitants de Solène à l'écran (moteur ; le programme de chacun est dans js/habitants.js).
   Trois niveaux : près = personnage animé complet ; plus loin = image de l'atlas de js/foule.js sur un tronçon de chemin calculé par la carte graphique ;
   hors de vue = rien qu'une position calculée. Une personne n'est recalculée que lorsqu'elle change de tronçon (2 à 5 personnes par image, jamais 10 000).
   T = minutes de jeu depuis le jour 1 à minuit (1 seconde réelle = 1 minute de jeu). retard : ce que la vraie vie (le joueur, une voiture, une esquive) fait perdre ou gagner sur le programme. */
(function () {
  'use strict';
  const T3 = window.THREE, LY = window.LY, lisse = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  LY.makeHabitantsVie = function (o) { // o : { scene, W, P, VS, L (life), getDrive, onWalk, carNear }
    if (!LY.Habitants || !LY.HabVille || !LY.Foule || !LY.Foule.habitants) return null;
    const H = LY.Habitants.creer(LY.HabVille), NB = H.NB, NP = H.NP, COL = H.COL || 8, R = LY.Foule.habitants({ scene: o.scene, max: 4000 }), P = o.P;
    const RANG_FIN = (s) => s[s.length - 5];
    const ET = new Array(NB).fill(null), nx = new Float64Array(NB).fill(-1), slot = new Int16Array(NB).fill(-1), aPl = new Uint8Array(NB), retard = new Float32Array(NB), ox = new Float32Array(NB), oz = new Float32Array(NB), garde = new Uint8Array(NB);
    /* tronçon en cours */
    const t0 = new Float64Array(NB), t1 = new Float64Array(NB), X0 = new Float32Array(NB), Z0 = new Float32Array(NB), X1 = new Float32Array(NB), Z1 = new Float32Array(NB), Y0 = new Float32Array(NB), Y1 = new Float32Array(NB), cum = new Float32Array(NB), lac = new Float32Array(NB), gen = new Int8Array(NB).fill(-1), stat = new Int8Array(NB).fill(-1), voit = new Uint8Array(NB);
    const yaw = new Float32Array(NB), yv = new Float32Array(NB), vuA = new Int32Array(NB).fill(-9), cel = new Uint8Array(NB);
    const idS = new Int16Array(R.max); let n = 0, base = 0, dernier = -1e9, img = 0, tour = 0, scan = 0, pret = false, montreM = -2, cache = false, mode = 0, meteoPl = 0, mur = 0, coutE = 0, nE = 0;
    const actifs = new Set(), trav = [], travO = []; let nTrav = 0;
    const plage = (x) => x < -75;
    const eau = 74.5, NIV = 0.01 - (eau - 62.6) * 0.11; // niveau de la mer sur la plage
    const hauteur = (g, x, z) => g === 1 ? 0.01 : g === 3 ? 0.16 : g === 4 || g >= 24 && z > 62.6 ? (plage(x) && z > 61.3 ? Math.max(NIV - 1.25, 0.01 - (z - 62.6) * 0.11) : 0.16) : 0.16;
    const variante = (i) => { const c = H.corps(i, Math.floor((dernier - 270) / 1440) + 1), P0 = R.cellules || 36; let k = Math.floor(H.mel(i, 191) * Math.ceil((P0 - c) / 12)); while (c + 12 * k >= P0) k--; return c + 12 * Math.max(0, k); };
    /* ---------- gestes (js/gestes.js) : assis et baigneurs ne sont jamais montrés par la silhouette debout du lointain ---------- */
    const Gs = LY.Gestes, mouil = new Uint8Array(NB), plageL = new Set(); let cacheG = false, cacheB = false; H.V.S.forEach((s, k) => { if (s[0] === 'plage') plageL.add(NP + k); });
    /* ---------- une place par personne dehors ---------- */
    const lacher = (i) => { const s = slot[i]; if (s < 0) return; n--; if (s !== n) { const j = idS[n]; idS[s] = j; slot[j] = s; R.copier(n, s); } slot[i] = -1; };
    const ecrire = (i, T) => { const s = slot[i]; if (s < 0) return; if (cacheG && Gs.bas(gen[i]) || Gs && (Gs.bain(gen[i]) || mouil[i])) { R.debout(s, X0[i], -80, Z0[i], 0, 1, cel[i]); return; } const L = Math.hypot(X1[i] - X0[i], Z1[i] - Z0[i]), d = t1[i] - t0[i];
      if (gen[i] >= 9 || L < 0.02 || d < 1e-5 || !isFinite(d)) { R.debout(s, X0[i] + ox[i], Y0[i], Z0[i] + oz[i], Math.sin(lac[i]), Math.cos(lac[i]), cel[i]); return; }
      const v = L / d; R.marche(s, X0[i] + ox[i], Y0[i], Z0[i] + oz[i], X1[i] + ox[i], Y1[i], Z1[i] + oz[i], cum[i] - v * (t0[i] + retard[i] - base), v, cum[i], L, cel[i]); };
    const montrer = (i, T) => { if (!voit[i]) { lacher(i); return; } if (slot[i] < 0) { if (n >= R.max) return; slot[i] = n; idS[n++] = i; cel[i] = variante(i); } ecrire(i, T); };
    /* ---------- passer au tronçon qui contient l'heure de cette personne ---------- */
    const avance = (i, T) => {
      let e = ET[i], Te = T - retard[i]; const L0 = gen[i] >= 0 && gen[i] < 9 ? Math.hypot(X1[i] - X0[i], Z1[i] - Z0[i]) : 0, px = X1[i], pz = Z1[i], pg = gen[i], dehorsAvant = voit[i];
      if (garde[i]) { // rentré à l'abri plus tôt que prévu : on reste à l'intérieur jusqu'à ce que le programme de pluie soit lui aussi à l'intérieur
        if (alerte) { nx[i] = T + 1 + (i % 7) * 0.3; return; } const q = H.etape(i, T, true); if (!dedans(q, T)) { nx[i] = T + 3; return; } garde[i] = 0; aPl[i] = 1; retard[i] = 0; Te = T; e = q; }
      if (!e || Te >= e.t1 || Te < e.t0) { const a = performance.now(); e = H.etape(i, Te, !!aPl[i]); coutE += performance.now() - a; nE++; }
      ET[i] = e; const s = e.s; let g, st = -1; mouil[i] = 0;
      if (!s || Te < s[0] || Te >= RANG_FIN(s)) { const av = s && Te < s[0], it = av && e.de ? e.de : e.it; nx[i] = av ? s[0] : e.t1;
        if (it.l < NP) { gen[i] = -1; voit[i] = 0; if (e.abri) { garde[i] = 1; nx[i] = T; } if (retard[i] > 0 || ox[i] || oz[i]) { ox[i] = oz[i] = 0; if (nx[i] > T) retard[i] = 0; } actifs.delete(i); lacher(i); return; }
        const p = H.point(it.l, it.r, it.n); g = 20; X0[i] = X1[i] = p[0]; Z0[i] = Z1[i] = p[1]; lac[i] = p[2]; t0[i] = Te; t1[i] = nx[i]; }
      else { let a = 0, b = s.length / COL - 1; while (a < b) { const m = (a + b + 1) >> 1; if (s[m * COL] <= Te) a = m; else b = m - 1; } const q = a * COL; g = s[q + 6];
        t0[i] = s[q]; X0[i] = s[q + 1]; Z0[i] = s[q + 2]; t1[i] = nx[i] = s[q + 3]; X1[i] = s[q + 4]; Z1[i] = s[q + 5]; const f = s[q + 7]; if (g === 4 && f === 1) mouil[i] = 1;
        if (nx[i] <= Te) nx[i] = Te + 1e-4;
        if (X0[i] > 500) st = g === 8 ? f : g >= 20 ? Math.round((f - Math.PI) / 100) : -1;
        lac[i] = g >= 20 ? (st >= 0 ? f - st * 100 : f) : Math.atan2(X1[i] - X0[i], Z1[i] - Z0[i]);
        if (g === 19 && retard[i] > 0) { const m = Math.ceil(Math.max(0, retard[i] - Math.max(0, nx[i] - Te - 0.5)) / 72) * 72; if (m < retard[i]) retard[i] = m; } }
      gen[i] = g; stat[i] = st; cum[i] = (cum[i] + L0) % 512; Y0[i] = hauteur(g, X0[i], Z0[i]); Y1[i] = hauteur(g, X1[i], Z1[i]);
      if (g === 1 && pg !== 1) Y0[i] = 0.16; if (g === 3) { const bas = -2.3; if (Math.hypot(X1[i] - X0[i], Z1[i] - Z0[i]) > 0) { const M = H.V.M[infoM(s, Te)]; if (M && Math.hypot(X1[i] - M[1], Z1[i] - M[2]) < 0.1) Y1[i] = bas; else Y0[i] = bas; } }
      if (g === H.ACT.nage) Y0[i] = Y1[i] = NIV - 1.25;
      voit[i] = g !== 9 && g !== 19 && (X0[i] < 500 || (st >= 0 && st === montreM)) ? 1 : 0;
      if (colle[i] && revoir[i] > img) { ox[i] *= 0.5; oz[i] *= 0.5; } montrer(i, T); if (dehorsAvant && !voit[i]) { ox[i] = oz[i] = 0; colle[i] = 0; }
    };
    const infoM = (s, Te) => { let a = 0, b = s.length / COL - 1; while (a < b) { const m = (a + b + 1) >> 1; if (s[m * COL] <= Te) a = m; else b = m - 1; } return s[a * COL + 7]; };
    const dedans = (e, T) => { const s = e.s; if (!s) return e.it.l < NP; if (T < s[0]) return (e.de || e.it).l < NP; return T >= RANG_FIN(s) && e.it.l < NP; };
    /* ---------- les 10 à 44 passants avec qui le joueur a affaire (bulles, parapluie, esquive, fuite, coups) : js/vie.js, rue.js, ar.js, amours.js lisent life.peds ---------- */
    const peds = o.L.peds; for (let k = 0; k < LY.gfx.peds; k++) { const root = new T3.Object3D(); root.name = 'habitant:' + k; root.visible = false; o.scene.add(root); peds.push({ c: { root }, pos: root.position, id: -1, wait: 0, dodge: 0, dx: 0, dz: 0, flee: 0, fx: 0, fz: 1, down: 0, mul: 1, q: [], cr: null, onRoad: false, yaw: 0, speed: 1.3, talk: 0 }); }
    const parId = new Map();
    const libere = (p) => { parId.delete(p.id); p.id = -1; p.c.root.visible = false; p.wait = p.dodge = p.flee = p.down = 0; p.c.root.rotation.x = 0; };
    const occupe = (p) => p.flee > 0 || p.dodge > 0 || p.down > 0 || Math.abs(retard[p.id]) > 0.02 || !colle[p.id] && Math.abs(ox[p.id]) + Math.abs(oz[p.id]) > 0.05;
    const choisir = (L) => { let k = 0; const but = new Set(); for (const e of L) { if (but.size >= peds.length) break; if (e.x < 500 || P.room) but.add(e.id); }
      for (const p of peds) if (p.id >= 0 && !but.has(p.id) && !occupe(p)) libere(p);
      for (const id of but) { if (parId.has(id)) continue; while (k < peds.length && peds[k].id >= 0) k++; if (k >= peds.length) break; const p = peds[k]; p.id = id; p.talk = 2; p.speed = 1.3; p.c.root.rotation.y = p.yaw = yaw[id]; parId.set(id, p); } };
    const mursPres = (x, z) => { const C = o.W.near ? o.W.near(x, z, 1) : null; if (C) for (const b of C) if (b.on !== false && (b.y1 === undefined || b.y1 > 0.5) && (b.y0 === undefined || b.y0 < 1.5) && x > b.x0 - 0.25 && x < b.x1 + 0.25 && z > b.z0 - 0.25 && z < b.z1 + 0.25) return true; return false; };
    const bouge = (i, dx, dz) => { const x = pos.x + ox[i] + dx, z = pos.z + oz[i] + dz; if (mursPres(x, z)) return false; ox[i] += dx; oz[i] += dz; return true; };
    /* deux personnes n'occupent jamais la même place : près du joueur, chacun s'écarte de ses voisins sans entrer dans un mur ni descendre du trottoir, puis revient sur son chemin */
    const colle = new Uint8Array(NB), GR = new Map(), PLACE = 0.46; const RX = [-135, -90, -45, 0, 45, 90, 135], RZ = [-135, -90, -45, 0, 40];
    const chaussee = (x, z) => { if (z > 45) return false; for (const a of RX) if (Math.abs(x - a) < 5.1) return true; for (const a of RZ) if (Math.abs(z - a) < 5.1) return true; return false; };
    const ecarter = (l, m, dt) => { GR.clear(); for (let k = 0; k < m; k++) { const e = l[k], c = Math.floor(e.x) * 4096 + Math.floor(e.z); e.v = null; e.px = e.pz = 0; e.suit = GR.get(c) || null; GR.set(c, e); }
      const pas = 0.9 * dt; for (let k = 0; k < m; k++) { const e = l[k], i = e.id, g = e.g; if (g === 2 || g === 3 || g > 20 || e.y < -0.5) continue; const p = parId.get(i); if (p && (p.flee > 0 || p.dodge > 0 || p.down > 0)) { colle[i] = 0; continue; } let px = 0, pz = 0, pres = false;
        const cx = Math.floor(e.x), cz = Math.floor(e.z); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let f = GR.get((cx + a) * 4096 + cz + b); f; f = f.suit) { if (f === e) continue; let dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz); if (d < PLACE + 0.12) pres = true; if (d > PLACE) continue; if (d < 0.03) { const w = (i * 2.4) % 6.283; dx = Math.cos(w); dz = Math.sin(w); d = 1; px += dx * PLACE; pz += dz * PLACE; continue; } const q = (PLACE - d) / d; px += dx * q; pz += dz * q; }
        let dx = 0, dz = 0; const o0 = Math.hypot(ox[i], oz[i]); if (!pres) { if (!colle[i]) continue; if (o0 < 0.02) { ox[i] = oz[i] = 0; colle[i] = 0; continue; } const q = Math.min(1, 0.35 * dt / o0); dx = -ox[i] * q; dz = -oz[i] * q; }
        else { const n = Math.hypot(px, pz); if (n < 1e-3) continue; const q = Math.min(1, pas / n); dx = px * q; dz = pz * q; if (Math.hypot(ox[i] + dx, oz[i] + dz) > 1.5) continue; }
        const X = e.x + dx, Z = e.z + dz; if (g !== 1 && X < 500 && chaussee(X, Z) && !chaussee(e.x, e.z)) continue; if (X < 500 && mursPres(X, Z) && !mursPres(e.x, e.z)) continue;
        ox[i] += dx; oz[i] += dz; colle[i] = 1; e.x = X; e.z = Z; if (e.d > 20 || ((img + i) & 7) === 0) ecrire(i, LY.minutesJeu); } };
    const pos = { x: 0, z: 0, y: 0, u: 0, m: false };
    const ici = (i, T) => { const Te = T - retard[i], d = t1[i] - t0[i], u = d > 1e-6 && gen[i] < 9 ? Math.min(1, Math.max(0, (Te - t0[i]) / d)) : 0; pos.u = u; pos.x = X0[i] + (X1[i] - X0[i]) * u; pos.z = Z0[i] + (Z1[i] - Z0[i]) * u; pos.y = Y0[i] + (Y1[i] - Y0[i]) * u; pos.m = gen[i] < 9 && (X1[i] !== X0[i] || Z1[i] !== Z0[i]); return pos; };
    const conduite = (dt, T) => { const drv = o.getDrive && o.getDrive(), ref = drv ? drv.pos : P.pos;
      for (const p of peds) { if (p.id < 0) continue; const i = p.id; if (!voit[i]) { libere(p); continue; }
        ici(i, T); const x = pos.x + ox[i], z = pos.z + oz[i], dx = x - ref.x, dz = z - ref.z, d = Math.hypot(dx, dz) || 1e-3; let arret = false, l0 = retard[i], bond = null;
        const sx = Math.sin(lac[i]), sz = Math.cos(lac[i]), perd = () => { retard[i] += dt; arret = true; };
        if (drv && !(p.dodge > 0) && Math.abs(drv.speed) > 3 && d < 4.5) { p.dodge = 0.55; p.dx = dx / d; p.dz = dz / d; }
        if (p.down > 0) perd();   // rue.js décompte
        else if (p.flee > 0) { p.flee -= dt; perd(); if (!bouge(i, p.fx * 4.6 * dt, p.fz * 4.6 * dt)) { const q = p.fx; p.fx = -p.fz; p.fz = q; } bond = [p.fx, p.fz, 4.6]; }
        else if (p.dodge > 0) { p.dodge -= dt; perd(); bouge(i, p.dx * 5 * dt, p.dz * 5 * dt); bond = [p.dx, p.dz, 5]; }
        else if (p.wait > 0) { p.wait -= dt; perd(); }
        else { const e = Math.hypot(ox[i], oz[i]);
          if (!drv && d < 0.55 && gen[i] < 24 && !P.room) { const v = P.speed || 0; bouge(i, dx / d * (0.6 - d), dz / d * (0.6 - d)); perd(); if (v > 3 && !(p.talk > 5)) { p.choc = 0.6; if (o.dire) o.dire(p); p.talk = 7; } }
          else if (!drv && pos.m && d < 1.9 && (-dx * sx - dz * sz) > 0.15 && Math.abs(dx * sz - dz * sx) < 0.75) {   // quelqu'un devant : un pas de côté, puis on le dépasse
            const s = dx * sz - dz * sx; if (!(p.cote && p.coteT > T)) p.cote = Math.abs(s) > 0.08 ? Math.sign(s) : -1; p.coteT = T + 2; const pas = p.cote * 1.0 * dt;
            if (gen[i] < 2 || gen[i] === 4 || gen[i] === 5) { if (bouge(i, sz * pas, -sx * pas)) colle[i] = 1; else p.cote = -p.cote; } if (d < 0.85 || Math.hypot(ox[i], oz[i]) > 1.6) perd(); }
          else if (gen[i] === 1 && pos.u < 0.35 && pos.y > 0.1 && o.carNear(x + sx * 2, z + sz * 2, 13, 0.8)) perd();
          else if (colle[i]) { if (retard[i] > 0 && pos.m) retard[i] -= Math.min(retard[i] % 24, 0.25 * dt); } else if (e > 0.05) { const k = Math.min(1, 1.4 * dt / e), bx = -ox[i] * k, bz = -oz[i] * k; ox[i] += bx; oz[i] += bz; perd(); bond = [bx, bz, 1.4]; }
          else if (e) { ox[i] = oz[i] = 0; } else if (retard[i] > 0 && pos.m) retard[i] -= Math.min(retard[i] % 24, 0.25 * dt); }
        if (retard[i] !== l0 || arret || bond) { actifs.add(i); p.arret = arret && !bond; p.bond = bond; } else { p.arret = false; p.bond = null; actifs.delete(i); if (slot[i] >= 0 && p.ecrit) { p.ecrit = false; ecrire(i, T); } }
        if (actifs.has(i) && slot[i] >= 0) { p.ecrit = true; if (arret) { ici(i, T); R.debout(slot[i], pos.x + ox[i], pos.y, pos.z + oz[i], Math.sin(yaw[i]), Math.cos(yaw[i]), cel[i]); } else ecrire(i, T); }
      } };
    /* ---------- la pluie : ceux qui sont dehors rentrent, ceux qui sont dedans changent de programme sans qu'on le voie ---------- */
    /* Dehors, à l'averse : ceux qui flânent, bronzent ou attendent sur un banc finissent le tronçon en cours puis rentrent chez eux ; ceux qui vont déjà vers une porte continuent. */
    const essai = new Float32Array(NB), Np = H.V.N;
    const noeud = (x, z) => { let k = -1, m = 1.9 * 1.9; for (let j = 0; j < Np.length; j++) { if (!Np[j][2]) continue; const a = Np[j][0] - x, b = Np[j][1] - z, d = a * a + b * b; if (d < m) { m = d; k = j; } } return k; };
    /* La mer se lève (LY.mer) ou une alerte : le baigneur revient à sa serviette par où il est entré, ramasse, puis part. */
    let mer = 0, alerte = false; const REF = []; for (let l = 0; l < NP; l++) if (H.LZ[l] < -62 && !/ascenseur|gare/.test(H.LG[l] || '')) REF.push(l);
    const refuge = (i, x, z) => { const m = [], c = z < -62 ? 1 : 5; for (const l of REF) { const d = Math.hypot(H.LX[l] - x, H.LZ[l] - z); let k = m.length; while (k && m[k - 1][1] > d) k--; if (k < c) { m.splice(k, 0, [l, d]); if (m.length > c) m.pop(); } } return m[(H.mel(i, 175) * m.length) | 0][0]; };
    const sortirEau = (i, T) => { const e = ET[i], s = e.s, l = e.it.l, Te = T - retard[i]; if (!s || l < NP || e.l < NP) return; let q = 0; while (q + COL < s.length && s[q + COL] <= Te) q += COL; let b = -1; for (let j = 0; j < s.length; j += COL) if (s[j + 6] === 29) b = j; if (b < 0) return;
      ici(i, T); let x = pos.x, z = pos.z, t = T; const av = [], va = (X, Z) => { const d = Math.hypot(X - x, Z - z); if (d < 0.02) return; const v = z > 76.5 ? 1.0 : 1.9; av.push(t, x, z, t + d / v, X, Z, 4, 1); t += d / v; x = X; z = Z; };
      if (q <= b) for (let j = q < b ? q : b - COL; j >= 0 && s[j + 6] === 4; j -= COL) va(s[j + 1], s[j + 2]); else for (let j = q; j < s.length && s[j + 6] === 4; j += COL) va(s[j + 4], s[j + 5]);
      const p = H.point(l, e.it.r, e.it.n); va(p[0], p[1]); const d = 1.2 + 1.5 * H.mel(i, 176); av.push(t, x, z, t + d, x, z, 26, p[2]); av[0] = T - 0.01; t += d;
      ET[i] = H.retour(i, new Float64Array(av), t, [H.LN[l], x, z, 4], null, alerte ? { l: refuge(i, x, z), v: allureF(i) } : undefined); retard[i] = 0; aPl[i] = alerte ? 2 : 1; nx[i] = -1; avance(i, T); };
    const allureF = (i) => 2.6 + 1.5 * H.mel(i, 177);
    /* Alerte : tout de suite, en courant, vers une porte loin du rivage ; on y reste jusqu'à la fin. */
    const fuir = (i, T) => { const e = ET[i], g = gen[i]; if (X0[i] > 500 || g === 3 || g === 9 || g === 19) { essai[i] = T + 1; return; } if (mouil[i] || g === 29) { sortirEau(i, T); if (aPl[i] !== 2) essai[i] = T + 1; return; }
      ici(i, T); const x = pos.x, z = pos.z, l = e.it.l, lieu = g >= 20 && e.l >= NP; let k = noeud(X1[i], Z1[i]), d = 0; if (k < 0 && l >= NP) k = H.LN[l]; if (k < 0) { essai[i] = T + 1; return; }
      if (g >= 20) d = 0.2 + 1.2 * H.mel(i, 178); const av = d ? new Float64Array([T - 0.01, x, z, T + d, x, z, g === 26 || g > 26 && g < 31 ? 26 : g, lac[i]]) : new Float64Array(0);
      const R0 = H.retour(i, av, T + d, [k, x, z, lieu ? (plageL.has(l) ? 4 : 6) : g < 8 ? g : 0], null, { l: refuge(i, x, z), v: allureF(i) }); R0.t0 = T - 0.01; if (!d) R0.s[0] = T - 0.01; ET[i] = R0; retard[i] = 0; aPl[i] = 2; nx[i] = -1; avance(i, T); };
    const rentrer = (i, T) => { const e = ET[i], g = gen[i], r = retard[i]; if ((mouil[i] || g === 29) && mer > 0) { sortirEau(i, T); return; } if (e.abri || mouil[i] || X0[i] > 500 || g === 29) return;
      if (e.l === -1 ? e.it.l < NP : e.tour ? e.it.tour !== 'flane' && e.it.tour !== 'parc' : e.l < NP) return;   // en route vers une porte, ou au travail
      const l = e.it.l, fixe = g >= 20 && e.l >= NP, t1T = t1[i] + r; let av, t, dep, grp = e.grp;
      if (fixe) { if (e.it.act === 'travail') return; const d = 0.2 + 3.2 * H.mel(H.foyer[i], 171); grp = H.cote(e.it); t = T + d + (grp === 0.22 ? 0.3 : 0); av = new Float64Array([T - 0.01, X0[i], Z0[i], t, X0[i], Z0[i], g >= 26 && g <= 30 ? 26 : g, lac[i]]); dep = [H.LN[l], X0[i], Z0[i], plageL.has(l) ? 4 : g === 22 ? 7 : 6]; }
      else { if (g !== 0 && (g < 4 || g > 7)) return; const k = noeud(X1[i], Z1[i]); if (k < 0 && (g === 0 || l < NP)) return; t = t1T; if (!(t > T)) return; av = new Float64Array([t0[i] + r, X0[i], Z0[i], t, X1[i], Z1[i], g, 0]); dep = [k < 0 ? H.LN[l] : k, X1[i], Z1[i], g]; }
      ET[i] = H.retour(i, av, t, dep, grp); retard[i] = 0; aPl[i] = 1; if (fixe) { nx[i] = -1; avance(i, T); } else { t0[i] += r; t1[i] = nx[i] = t; } };
    /* Le beau temps revient : on ressort par la porte où l'on est et on reprend sa sortie, en retard d'un nombre entier de cycles (feux 24, métro 36). */
    const ressortir = (i, T, e) => { const a = ET[i], ici = a.s && T - retard[i] < a.s[0] ? (a.de || a.it).l : a.it.l; let q = e; for (let k = 0; k < 7 && q; k++) { const d = (q.de || q.it).l; if (q.s && q.l === -1 && d === ici) break; if (T - q.t0 > 216) { q = null; break; } q = H.etape(i, q.t0 - 0.01, false); }
      if (!q || !q.s || q.l !== -1 || (q.de || q.it).l !== ici) { essai[i] = T + 6 + (i % 5); return; }
      let c = 24; for (let j = 6; j < q.s.length; j += COL) if (q.s[j] === 3) { c = 72; break; } const r = T - q.t0, max = q.it.l >= NP ? 216 : 144; if (r > max || r < 0) { essai[i] = T + 6 + (i % 5); return; } const f = r % c; if (f > 0.6) { essai[i] = T + c - f + 0.05; return; }
      aPl[i] = 0; retard[i] = r; ET[i] = q; nx[i] = -1; };
    const pluie = (T) => { const r = (o.L.rain || 0), v = LY.mer || 0; mer = v > 0.35 ? 1 : v < 0.25 ? 0 : mer; const m0 = mode; meteoPl = r > 0.35 || mer ? 1 : r < 0.15 ? 0 : meteoPl; mode = alerte ? 2 : meteoPl; if (mode !== m0) essai.fill(0); const a = performance.now(), max = LY.gfx.touch ? 0.6 : 2;
      for (let k = 0; k < 2500; k++) { const i = scan = (scan + 1) % NB; if (aPl[i] === mode || !ET[i] || essai[i] > T) continue; if (mode === 2) { if (voit[i]) fuir(i, T); else { garde[i] = 1; aPl[i] = 2; nx[i] = T; } if (performance.now() - a > max) break; continue; } if (garde[i]) continue;
        if (!voit[i] && dedans(ET[i], T - retard[i])) { const e = H.etape(i, T, !!meteoPl); if (dedans(e, T)) { aPl[i] = meteoPl; retard[i] = 0; ET[i] = e; nx[i] = -1; } else if (meteoPl) essai[i] = T + 2; else ressortir(i, T, e); }
        else if (meteoPl && voit[i]) rentrer(i, T); else continue;
        if (performance.now() - a > max) break; } };
    /* ---------- parapluies (tools/sculta/parapluie.sculta) : trois personnes sur cinq en ont un, tenu dans la main droite, ouvert dès qu'il pleut ---------- */
    const TOILE = [0x15161a, 0x1c2436, 0x23262b, 0x3a1218, 0x17301f, 0x4a4d52, 0x15161a, 0x7a1f1c, 0x24385c, 0xa8792a, 0x54646c, 0x2a1a2c], ouv = new Float32Array(NB), vuP = new Int32Array(NB).fill(-9), CP = []; let PP = null, chargeP = false, rP = 0, finP = 0;
    const parapluie = (i, g) => i % 5 < 3 && (g === 0 || g === 1 || g >= 4 && g <= 6 || g === 20 || g === 21 || g === 23);
    const parapluies = (dt, T, L) => { rP = o.L.rain || 0; if (rP > 0.05 && !chargeP && LY.Glb && LY.Glb.loadOne) { chargeP = true; const G = LY.Glb, t = LY.gfx.touch; Promise.all(['parapluie', 'parapluie_loin'].map((k) => G.loadOne('p:' + k, G.propsDir + k + '.glb'))).then(() => { const a = G.dynamic('p:parapluie', t ? 24 : 90, { shadow: !t }), b = G.dynamic('p:parapluie_loin', t ? 90 : 420, { shadow: false }); if (!a || !b) return; o.scene.add(a.group, b.group); PP = { a, b, na: t ? 24 : 90, nb: t ? 90 : 420, va: t ? 13 : 28, d: t ? 44 : 95 }; }).catch(() => {}); }
      if (!PP) return; if (rP > 0.05) finP = 2; else if ((finP -= dt) <= 0) { if (PP.on) { PP.on = false; for (const q of [PP.a, PP.b]) { q.count(0); q.flush(); } CP.length = 0; } return; } PP.on = true;
      const c = LY.camera.position, D = PP.d, Mn = Gs && Gs.clips() ? Gs.clips().main : null; if (img % 8 === 0 || !CP.length) { CP.length = 0; for (let s = 0; s < n; s++) { const i = idS[s]; if (i % 5 > 2 || X0[i] > 500) continue; ici(i, T); const a = pos.x - c.x, b = pos.z - c.z; if (a * a + b * b < (D + 6) * (D + 6)) CP.push(i); } }
      const pr = new Map(); for (const e of L) if (e.id % 5 < 3) pr.set(e.id, e); let na = 0, nb = 0;
      for (const i of CP) { if (!voit[i]) { ouv[i] = 0; continue; } const p = parId.get(i), v = parapluie(i, gen[i]) && !(p && (p.flee > 0 || p.down > 0)) && rP > 0.12 + 0.25 * H.mel(i, 172) ? 1 : 0; ouv[i] = vuP[i] < img - 9 ? v : ouv[i] + Math.max(-dt * 2.6, Math.min(dt * 1.8, v - ouv[i])); vuP[i] = img; if (ouv[i] < 0.02) continue;
        const e = pr.get(i); let x, y, z, w, m = null, f = 0; if (e) { x = e.x; y = e.y; z = e.z; w = e.yaw; } else { ici(i, T); x = pos.x + ox[i]; y = pos.y; z = pos.z + oz[i]; w = lac[i]; } const d = Math.hypot(x - c.x, z - c.z), k = ouv[i] * Math.max(0, Math.min(1, (D - d) / 7)); if (k < 0.02) continue;
        if (Mn) { const M = Mn[R.apparence(cel[i])[0] % 12]; if (e && e.ex && M[e.ex.clip]) { m = M[e.ex.clip]; f = ((performance.now() / 1000 * 10 * e.ex.vit + e.ex.t * 40) % 40 + 40) % 40; } else m = M.abri; }
        const j = Math.floor(f), t = f - j, a0 = j * 3, a1 = (j + 1) % 40 * 3, mx = m ? m[a0] + (m[a1] - m[a0]) * t : 0.28, my = m ? m[a0 + 1] + (m[a1 + 1] - m[a0 + 1]) * t : 1.24, mz = m ? m[a0 + 2] + (m[a1 + 2] - m[a0 + 2]) * t : 0.18, r = w - Math.PI / 2, cs = Math.cos(r), sn = Math.sin(r), q = 0.12 + 0.88 * k;
        const loin = d > PP.va || na >= PP.na; if (loin && nb >= PP.nb) continue; (loin ? PP.b : PP.a).set(loin ? nb++ : na++, x + mx * cs + mz * sn, y + my, z - mx * sn + mz * cs, r, 0.94 * q, TOILE[(i * 7 + (i >> 4)) % TOILE.length], 0.1, 0.94 * (1.08 - 0.08 * k), 0.94 * q); }
      PP.a.count(na); PP.b.count(nb); PP.a.flush(); PP.b.flush(); api.parapluies = na + nb; };
    const poseP = (e, i, p, marche) => { if (!PP || !PP.on || ouv[i] < 0.35 || vuP[i] < img - 2 || p && (p.flee > 0 || p.down > 0)) return false; const C = Gs.clips(), v = R.apparence(cel[i])[0] % 12; if (!C || !C.de[v].abrite) return false; if (!marche) e.ex = Gs.fiche(i, 'abri'); else { const q = e.exP || (e.exP = {}), s = LY.Glb.anim.meta.variants[v].clips.neutre.stride || 1.4; q.clip = 'abrite'; q.vit = 1e-9; q.t = (e.s / s) % 1; e.ex = q; } e.assis = false; return true; };
    /* ---------- boucle ---------- */
    const rebase = (T) => { base = T; for (let s = 0; s < n; s++) ecrire(idS[s], T); };
    const L = [], LA = [], LB = [], SE = [], reserve = []; let serT = 0; let choix = 0;
    const revoir = new Uint32Array(NB); let sx = 1e6, sz = 0; const sautX = (c) => { const a = c.x - sx, b = c.z - sz; sx = c.x; sz = c.z; return a * a + b * b > 100; };   // trop loin pour compter : revu quelques images plus tard
    const api = { H, etape: (i) => ET[i], pret: () => pret, peds, traversants: () => trav, suivre: null, alerte: (v) => (v === undefined ? alerte : (alerte = !!v)) };   // alerte(true) : tout le monde quitte le rivage en courant ; alerte(false) : la vie reprend
    const hors = () => { if (!cache) { cache = true; R.cacher(); for (const p of peds) if (p.id >= 0) libere(p); } trav.length = 0; };
    api.update = (dt) => {
      const T = LY.minutesJeu; if (T == null || !R.preparer()) return; const a0 = performance.now(); img++;
      const D = LY.rueDense; if (D && !D.habitants && D.update) { const u = D.update; D.habitants = true; D.update = (d, t, x, z) => { if (D.walkers) D.walkers.length = 0; u(d, LY.minutesJeu, x, z); }; } // les feux battent à l'heure du jeu ; plus un seul passant sans nom
      if (Math.abs(T - dernier) > 3) { dernier = T; for (let i = 0; i < NB; i++) { nx[i] = -1; ET[i] = null; retard[i] = ox[i] = oz[i] = 0; garde[i] = 0; slot[i] = -1; voit[i] = 0; gen[i] = -1; aPl[i] = (o.L.rain || 0) > 0.35 || (LY.mer || 0) > 0.35 ? 1 : 0; } n = 0; actifs.clear(); essai.fill(0); for (const p of peds) if (p.id >= 0) libere(p); base = T; pret = false; tour = 0; }
      dernier = T; const m = LY.metro, sta = m && m.inside ? m.cur : -2; if (sta !== montreM) { montreM = sta; for (let i = 0; i < NB; i++) if (X0[i] > 500 && gen[i] >= 0) nx[i] = -1; }
      if (T - base > 1500) rebase(T);
      const max = pret ? (LY.gfx.touch ? 1.5 : 3) : 22, lot = pret ? NB >> 2 : NB; let k = 0, i = tour; for (; k < lot; k++) { if (T - retard[i] >= nx[i]) { let g = 0; do avance(i, T); while (T - retard[i] >= nx[i] && ++g < 4); revoir[i] = 0; if (performance.now() - a0 > max) { i = (i + 1) % NB; k++; break; } } if (++i === NB) i = 0; } tour = i; if (k >= NB) pret = true;
      if (P.ly10 || P.ship) { hors(); mur = performance.now() - a0; return; } cache = false;
      if (pret) pluie(T); conduite(dt, T);
      /* les proches de la caméra (personnages complets) et ceux qui traversent près du joueur */
      const cam = LY.camera, cw = cam.position, rr = 26 * 26, tel = LY.gfx.touch, rB = tel ? 70 * 70 : 115 * 115, rA = 115 * 115; let nl = 0, nt = 0; L.length = LA.length = LB.length = 0;
      if (Gs && pret) { const a = Gs.preparer(), b = a && Gs.preparerBain(o.scene, cw.z > -60 && cw.x < 80); if (a !== cacheG || b !== cacheB) { cacheG = a; cacheB = b; rebase(T); } }
      if (sautX(cw)) revoir.fill(0); for (let s = 0; s < n; s++) { const i = idS[s]; if (revoir[i] > img) continue; if (T - retard[i] >= nx[i]) { avance(i, T); if (idS[s] !== i) { s--; continue; } } let u = 0; if (gen[i] < 9) { const d = t1[i] - t0[i]; u = d > 1e-6 ? (T - retard[i] - t0[i]) / d : 0; u = u < 0 ? 0 : u > 1 ? 1 : u; } const gi = gen[i], bn = cacheB && (Gs.bain(gi) || mouil[i]); let x = X0[i] + (X1[i] - X0[i]) * u + ox[i], z = Z0[i] + (Z1[i] - Z0[i]) * u + oz[i], cap = 0; if (gi === 29 && cacheB) { const w = T * (0.24 + 0.05 * (i % 5) / 5) * (i & 1 ? 1 : -1) + i; x += 3.2 * Math.cos(w) - 3.2 * Math.cos(i); z += 1.4 * Math.sin(w) - 1.4 * Math.sin(i); cap = (i & 1 ? Math.atan2(-3.2 * Math.sin(w), 1.4 * Math.cos(w)) : Math.atan2(3.2 * Math.sin(w), -1.4 * Math.cos(w))); } const dx = x - cw.x, dz = z - cw.z, d2 = dx * dx + dz * dz; if (d2 > 2500 && gi !== 1 && !(d2 < 19600 && Gs && (Gs.bain(gi) || mouil[i] || Gs.bas(gi)))) { revoir[i] = img + 6 + (i & 3); continue; } if (d2 > 19600) { revoir[i] = img + 6 + (i & 3); continue; }
        if (gen[i] === 1 && d2 < 8100) { const q = travO[nt] || (travO[nt] = { x: 0, z: 0 }); q.x = x; q.z = z; trav[nt++] = q; }
        if (!cacheB && Gs && (Gs.bain(gi) || mouil[i])) continue; /* maillots pas encore prêts : jamais debout en veste sur le sable */ if (d2 > rr && !(bn && d2 < rB) && !(cacheG && d2 < rA && Gs.bas(gi))) continue; const e = reserve[nl] || (reserve[nl] = {}); nl++; const p = parId.get(i); let y = Y0[i] + (Y1[i] - Y0[i]) * u, but = gi === 29 && cacheB ? cap : lac[i], marche = gen[i] < 9 && u < 1 && (X1[i] !== X0[i] || Z1[i] !== Z0[i]);
        if (p) { if (p.bond) { but = Math.atan2(p.bond[0], p.bond[1]); marche = true; p.dist = (p.dist || 0) + p.bond[2] * dt; } else if (p.arret) { marche = false; if (p.tourne != null) but = p.tourne; } }
        const nouveau = vuA[i] !== img - 1; vuA[i] = img; if (nouveau) { yaw[i] = but; yv[i] = y; } else { yaw[i] += lisse(but - yaw[i]) * Math.min(1, dt * 9); yv[i] += (y - yv[i]) * Math.min(1, dt * 12); }
        e.id = i; e.p = cel[i]; e.x = x; e.y = yv[i]; e.z = z; e.yaw = yaw[i]; e.g = gen[i]; e.d = Math.hypot(dx, yv[i] + 1 - cw.y, dz); e.ex = null; e.s = marche ? cum[i] + Math.hypot(X1[i] - X0[i], Z1[i] - Z0[i]) * u + (p && p.dist || 0) : null; if (bn) { e.nom = mouil[i] ? null : Gs.nom(gi, i, T); if (gi === 29) e.y = NIV - 0.93; LB.push(e); continue; }
        const nom = cacheG && !marche && !(p && p.arret) ? Gs.nom(gi, i, T) : null; e.ex = nom ? Gs.fiche(i, nom) : null; e.assis = nom && Gs.bas(gi); if (cacheG && rP > 0.05 && parapluie(i, gi)) poseP(e, i, p, marche); (d2 > rr ? LA : L).push(e); }
      ecarter(L, L.length, dt); trav.length = nt; L.sort((a, b) => a.d - b.d); if ((choix -= dt) <= 0) { choix = 0.3; choisir(L); }
      for (const e of L) { const p = parId.get(e.id); if (!p) continue; p.pos.set(e.x, e.y, e.z); p.yaw = e.yaw; p.c.root.rotation.y = e.yaw; p.c.root.visible = true; p.onRoad = e.g === 1; p.q.length = e.g === 1 ? 1 : 0; p.genre = e.g; }
      for (const p of peds) if (p.id >= 0 && vuA[p.id] !== img) p.c.root.visible = false;
      LA.sort((a, b) => a.d - b.d); LB.sort((a, b) => a.d - b.d); R.image(dt, T - base, n, L, LA); if (cacheB) api.bain = Gs.baigneurs(LB, R.apparence); if (cacheG) { Gs.cannes(o.scene, L, R.apparence); if ((serT -= dt) <= 0) { serT = 0.5; SE.length = 0; for (let s = 0; s < n && SE.length < 60; s++) { const i = idS[s], e = ET[i]; if (!e || !e.s || e.s[6] !== 26 || !plageL.has(e.it.l)) continue; const Te = T - retard[i]; if (Te < e.s[0] + 1 || Te > RANG_FIN(e.s) - 0.7) continue; const q = H.point(e.it.l, e.it.r, e.it.n); SE.push([q[0], hauteur(26, q[0], q[1]), q[1], q[2], i]); } Gs.serviettes(o.scene, SE); } } parapluies(dt, T, L); if (api.apres) api.apres(dt, T, L); mur = mur * 0.95 + (performance.now() - a0) * 0.05;
    };
    /* où est-elle vraiment, à l'écran ? (retards compris) */
    api.position = (i) => { ici(i, LY.minutesJeu); return { visible: !!voit[i], x: pos.x + ox[i], y: pos.y, z: pos.z + oz[i], genre: gen[i], lacet: lac[i], station: stat[i], retard: retard[i] }; };
    api.stats = () => { const c = LY.camera, f = new T3.Frustum().setFromProjectionMatrix(new T3.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)), v = new T3.Vector3(), S = { pret, dehors: 0, metro: 0, cadre: 0, r60: 0, proches: R.proches, ms: +mur.toFixed(2), usEtape: nE ? Math.round(coutE / nE * 1000) : 0 }; const T = LY.minutesJeu;
      for (let i = 0; i < NB; i++) { if (gen[i] < 0 || gen[i] === 19) continue; if (X0[i] > 500) { S.metro++; continue; } S.dehors++; ici(i, T); const d = Math.hypot(pos.x - c.position.x, pos.z - c.position.z); if (d < 60) S.r60++; v.set(pos.x, 1, pos.z); if (d < LY.Foule.portee() && f.containsPoint(v)) S.cadre++; } return S; };
    return (LY.vraieVie = api);
  };
})();
