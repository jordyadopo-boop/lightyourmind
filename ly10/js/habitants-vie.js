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
    const idS = new Int16Array(R.max); let n = 0, base = 0, dernier = -1e9, img = 0, tour = 0, scan = 0, pret = false, montreM = -2, cache = false, meteoPl = 0, mur = 0, coutE = 0, nE = 0;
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
        const q = H.etape(i, T, true); if (!dedans(q, T)) { nx[i] = T + 3; return; } garde[i] = 0; aPl[i] = 1; retard[i] = 0; Te = T; e = q; }
      if (!e || Te >= e.t1 || Te < e.t0) { const a = performance.now(); e = H.etape(i, Te, !!aPl[i]); coutE += performance.now() - a; nE++; }
      ET[i] = e; const s = e.s; let g, st = -1; mouil[i] = 0;
      if (!s || Te < s[0] || Te >= RANG_FIN(s)) { const av = s && Te < s[0], it = av && e.de ? e.de : e.it; nx[i] = av ? s[0] : e.t1;
        if (it.l < NP) { gen[i] = -1; voit[i] = 0; if (retard[i] < 0) { garde[i] = 1; nx[i] = T; } if (retard[i] > 0 || ox[i] || oz[i]) { ox[i] = oz[i] = 0; if (nx[i] > T) retard[i] = 0; } actifs.delete(i); lacher(i); return; }
        const p = H.point(it.l, it.r, it.n); g = 20; X0[i] = X1[i] = p[0]; Z0[i] = Z1[i] = p[1]; lac[i] = p[2]; t0[i] = Te; t1[i] = nx[i]; }
      else { let a = 0, b = s.length / COL - 1; while (a < b) { const m = (a + b + 1) >> 1; if (s[m * COL] <= Te) a = m; else b = m - 1; } const q = a * COL; g = s[q + 6];
        t0[i] = s[q]; X0[i] = s[q + 1]; Z0[i] = s[q + 2]; t1[i] = nx[i] = s[q + 3]; X1[i] = s[q + 4]; Z1[i] = s[q + 5]; const f = s[q + 7]; if (g === 4 && f === 1) mouil[i] = 1;
        if (nx[i] <= Te) nx[i] = Te + 1e-4;
        if (X0[i] > 500) st = g === 8 ? f : g >= 20 ? Math.round((f - Math.PI) / 100) : -1;
        lac[i] = g >= 20 ? (st >= 0 ? f - st * 100 : f) : Math.atan2(X1[i] - X0[i], Z1[i] - Z0[i]);
        if (g === 19 && retard[i] > 0) { const m = Math.min(retard[i], Math.max(0, nx[i] - Te - 0.5)); retard[i] -= m; } }
      gen[i] = g; stat[i] = st; cum[i] = (cum[i] + L0) % 512; Y0[i] = hauteur(g, X0[i], Z0[i]); Y1[i] = hauteur(g, X1[i], Z1[i]);
      if (g === 1 && pg !== 1) Y0[i] = 0.16; if (g === 3) { const bas = -2.1; if (Math.hypot(X1[i] - X0[i], Z1[i] - Z0[i]) > 0) { const M = H.V.M[infoM(s, Te)]; if (M && Math.hypot(X1[i] - M[1], Z1[i] - M[2]) < 0.1) Y1[i] = bas; else Y0[i] = bas; } }
      if (g === H.ACT.nage) Y0[i] = Y1[i] = NIV - 1.25;
      voit[i] = g !== 9 && g !== 19 && (X0[i] < 500 || (st >= 0 && st === montreM)) ? 1 : 0;
      montrer(i, T); if (dehorsAvant && !voit[i]) { ox[i] = oz[i] = 0; }
    };
    const infoM = (s, Te) => { let a = 0, b = s.length / COL - 1; while (a < b) { const m = (a + b + 1) >> 1; if (s[m * COL] <= Te) a = m; else b = m - 1; } return s[a * COL + 7]; };
    const dedans = (e, T) => { const s = e.s; if (!s) return e.it.l < NP; if (T < s[0]) return (e.de || e.it).l < NP; return T >= RANG_FIN(s) && e.it.l < NP; };
    /* ---------- les 10 à 44 passants avec qui le joueur a affaire (bulles, parapluie, esquive, fuite, coups) : js/vie.js, rue.js, ar.js, amours.js lisent life.peds ---------- */
    const peds = o.L.peds; for (let k = 0; k < LY.gfx.peds; k++) { const root = new T3.Object3D(); root.name = 'habitant:' + k; root.visible = false; o.scene.add(root); peds.push({ c: { root }, pos: root.position, id: -1, wait: 0, dodge: 0, dx: 0, dz: 0, flee: 0, fx: 0, fz: 1, down: 0, mul: 1, q: [], cr: null, onRoad: false, yaw: 0, speed: 1.3, talk: 0 }); }
    const parId = new Map();
    const libere = (p) => { parId.delete(p.id); p.id = -1; p.c.root.visible = false; p.wait = p.dodge = p.flee = p.down = 0; p.c.root.rotation.x = 0; };
    const occupe = (p) => p.flee > 0 || p.dodge > 0 || p.down > 0 || Math.abs(retard[p.id]) > 0.02 || Math.abs(ox[p.id]) + Math.abs(oz[p.id]) > 0.05;
    const choisir = (L) => { let k = 0; const but = new Set(); for (const e of L) { if (but.size >= peds.length) break; if (e.x < 500 || P.room) but.add(e.id); }
      for (const p of peds) if (p.id >= 0 && !but.has(p.id) && !occupe(p)) libere(p);
      for (const id of but) { if (parId.has(id)) continue; while (k < peds.length && peds[k].id >= 0) k++; if (k >= peds.length) break; const p = peds[k]; p.id = id; p.talk = 2; p.speed = 1.3; p.c.root.rotation.y = p.yaw = yaw[id]; parId.set(id, p); } };
    const mursPres = (x, z) => { const C = o.W.near ? o.W.near(x, z, 1) : null; if (C) for (const b of C) if (b.on !== false && (b.y1 === undefined || b.y1 > 0.5) && (b.y0 === undefined || b.y0 < 1.5) && x > b.x0 - 0.25 && x < b.x1 + 0.25 && z > b.z0 - 0.25 && z < b.z1 + 0.25) return true; return false; };
    const bouge = (i, dx, dz) => { const x = pos.x + ox[i] + dx, z = pos.z + oz[i] + dz; if (mursPres(x, z)) return false; ox[i] += dx; oz[i] += dz; return true; };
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
          else if (!drv && pos.m && d < 1.5 && (-dx * sx - dz * sz) > 0.2) perd();
          else if (gen[i] === 1 && pos.u < 0.35 && pos.y > 0.1 && o.carNear(x + sx * 2, z + sz * 2, 13, 0.8)) perd();
          else if (e > 0.05) { const k = Math.min(1, 1.4 * dt / e), bx = -ox[i] * k, bz = -oz[i] * k; ox[i] += bx; oz[i] += bz; perd(); bond = [bx, bz, 1.4]; }
          else if (e) { ox[i] = oz[i] = 0; } else if (retard[i] > 0 && pos.m) retard[i] = Math.max(0, retard[i] - 0.25 * dt); }
        if (retard[i] !== l0 || arret || bond) { actifs.add(i); p.arret = arret && !bond; p.bond = bond; } else { p.arret = false; p.bond = null; actifs.delete(i); if (slot[i] >= 0 && p.ecrit) { p.ecrit = false; ecrire(i, T); } }
        if (actifs.has(i) && slot[i] >= 0) { p.ecrit = true; if (arret) { ici(i, T); R.debout(slot[i], pos.x + ox[i], pos.y, pos.z + oz[i], Math.sin(yaw[i]), Math.cos(yaw[i]), cel[i]); } else ecrire(i, T); }
      } };
    /* ---------- la pluie : ceux qui sont dehors rentrent, ceux qui sont dedans changent de programme sans qu'on le voie ---------- */
    const FEU = 24;
    const pluie = (T, dt) => { const r = (o.L.rain || 0); meteoPl = r > 0.35 ? 1 : r < 0.15 ? 0 : meteoPl; const K = LY.gfx.touch ? 6 : 20;
      for (let k = 0; k < K; k++) { const i = scan = (scan + 1) % NB; if (aPl[i] === meteoPl || garde[i]) continue;
        if (!voit[i] && ET[i] && dedans(ET[i], T - retard[i])) { const e = H.etape(i, T, !!meteoPl); if (dedans(e, T)) { aPl[i] = meteoPl; retard[i] = 0; ET[i] = e; nx[i] = -1; } }
        else if (meteoPl && voit[i] && gen[i] >= 20 && ET[i] && ET[i].l >= NP && retard[i] === 0 && X0[i] < 500) { // à la plage, au parc, en terrasse : on part maintenant, au lieu de l'heure prévue
          const fin = ET[i].t1, q = H.etape(i, fin + 0.01, !!aPl[i]); if (!q.s || q.l >= 0) continue; const k2 = Math.ceil((q.s[0] - T) / FEU); if (k2 < 1) continue; ici(i, T); const ax = pos.x + ox[i], az = pos.z + oz[i];
          retard[i] = -FEU * k2; ET[i] = null; avance(i, T); if (voit[i]) { ici(i, T); ox[i] = ax - pos.x; oz[i] = az - pos.z; if (Math.hypot(ox[i], oz[i]) > 0.3) rentrent.set(i, 1); ecrire(i, T); } } }
      for (const i of rentrent.keys()) { const e = Math.hypot(ox[i], oz[i]); if (e < 0.05 || !voit[i]) { ox[i] = oz[i] = 0; rentrent.delete(i); if (voit[i]) ecrire(i, T); continue; } const k = Math.min(1, 1.4 * dt / e); ox[i] -= ox[i] * k; oz[i] -= oz[i] * k; ecrire(i, T); } };
    const rentrent = new Map();
    /* ---------- boucle ---------- */
    const rebase = (T) => { base = T; for (let s = 0; s < n; s++) ecrire(idS[s], T); };
    const L = [], LA = [], LB = [], SE = [], reserve = []; let serT = 0; let choix = 0;
    const revoir = new Uint32Array(NB); let sx = 1e6, sz = 0; const sautX = (c) => { const a = c.x - sx, b = c.z - sz; sx = c.x; sz = c.z; return a * a + b * b > 100; };   // trop loin pour compter : revu quelques images plus tard
    const api = { H, pret: () => pret, peds, traversants: () => trav, suivre: null };
    const hors = () => { if (!cache) { cache = true; R.cacher(); for (const p of peds) if (p.id >= 0) libere(p); } trav.length = 0; };
    api.update = (dt) => {
      const T = LY.minutesJeu; if (T == null || !R.preparer()) return; const a0 = performance.now(); img++;
      const D = LY.rueDense; if (D && !D.habitants && D.update) { const u = D.update; D.habitants = true; D.update = (d, t, x, z) => { if (D.walkers) D.walkers.length = 0; u(d, LY.minutesJeu, x, z); }; } // les feux battent à l'heure du jeu ; plus un seul passant sans nom
      if (Math.abs(T - dernier) > 3) { dernier = T; for (let i = 0; i < NB; i++) { nx[i] = -1; ET[i] = null; retard[i] = ox[i] = oz[i] = 0; garde[i] = 0; slot[i] = -1; voit[i] = 0; gen[i] = -1; aPl[i] = (o.L.rain || 0) > 0.35 ? 1 : 0; } n = 0; actifs.clear(); rentrent.clear(); for (const p of peds) if (p.id >= 0) libere(p); base = T; pret = false; tour = 0; }
      dernier = T; const m = LY.metro, sta = m && m.inside ? m.cur : -2; if (sta !== montreM) { montreM = sta; for (let i = 0; i < NB; i++) if (X0[i] > 500 && gen[i] >= 0) nx[i] = -1; }
      if (T - base > 1500) rebase(T);
      const max = pret ? (LY.gfx.touch ? 1.5 : 3) : 22, lot = pret ? NB >> 2 : NB; let k = 0, i = tour; for (; k < lot; k++) { if (T - retard[i] >= nx[i]) { let g = 0; do avance(i, T); while (T - retard[i] >= nx[i] && ++g < 4); revoir[i] = 0; if (performance.now() - a0 > max) { i = (i + 1) % NB; k++; break; } } if (++i === NB) i = 0; } tour = i; if (k >= NB) pret = true;
      if (P.ly10 || P.ship) { hors(); mur = performance.now() - a0; return; } cache = false;
      if (pret) pluie(T, dt); conduite(dt, T);
      /* les proches de la caméra (personnages complets) et ceux qui traversent près du joueur */
      const cam = LY.camera, cw = cam.position, rr = 26 * 26, tel = LY.gfx.touch, rB = tel ? 70 * 70 : 115 * 115, rA = 115 * 115; let nl = 0, nt = 0; L.length = LA.length = LB.length = 0;
      if (Gs && pret) { const a = Gs.preparer(), b = a && Gs.preparerBain(o.scene, cw.z > -60 && cw.x < 80); if (a !== cacheG || b !== cacheB) { cacheG = a; cacheB = b; rebase(T); } }
      if (sautX(cw)) revoir.fill(0); for (let s = 0; s < n; s++) { const i = idS[s]; if (revoir[i] > img) continue; if (T - retard[i] >= nx[i]) { avance(i, T); if (idS[s] !== i) { s--; continue; } } let u = 0; if (gen[i] < 9) { const d = t1[i] - t0[i]; u = d > 1e-6 ? (T - retard[i] - t0[i]) / d : 0; u = u < 0 ? 0 : u > 1 ? 1 : u; } const gi = gen[i], bn = cacheB && (Gs.bain(gi) || mouil[i]); let x = X0[i] + (X1[i] - X0[i]) * u + ox[i], z = Z0[i] + (Z1[i] - Z0[i]) * u + oz[i], cap = 0; if (gi === 29 && cacheB) { const w = T * (0.24 + 0.05 * (i % 5) / 5) * (i & 1 ? 1 : -1) + i; x += 3.2 * Math.cos(w) - 3.2 * Math.cos(i); z += 1.4 * Math.sin(w) - 1.4 * Math.sin(i); cap = (i & 1 ? Math.atan2(-3.2 * Math.sin(w), 1.4 * Math.cos(w)) : Math.atan2(3.2 * Math.sin(w), -1.4 * Math.cos(w))); } const dx = x - cw.x, dz = z - cw.z, d2 = dx * dx + dz * dz; if (d2 > 2500 && gi !== 1 && !(d2 < 19600 && Gs && (Gs.bain(gi) || mouil[i] || Gs.bas(gi)))) { revoir[i] = img + 6 + (i & 3); continue; } if (d2 > 19600) { revoir[i] = img + 6 + (i & 3); continue; }
        if (gen[i] === 1 && d2 < 8100) { const q = travO[nt] || (travO[nt] = { x: 0, z: 0 }); q.x = x; q.z = z; trav[nt++] = q; }
        if (!cacheB && Gs && (Gs.bain(gi) || mouil[i])) continue; /* maillots pas encore prêts : jamais debout en veste sur le sable */ if (d2 > rr && !(bn && d2 < rB) && !(cacheG && d2 < rA && Gs.bas(gi))) continue; const e = reserve[nl] || (reserve[nl] = {}); nl++; const p = parId.get(i); let y = Y0[i] + (Y1[i] - Y0[i]) * u, but = gi === 29 && cacheB ? cap : lac[i], marche = gen[i] < 9 && u < 1 && (X1[i] !== X0[i] || Z1[i] !== Z0[i]);
        if (p) { if (p.bond) { but = Math.atan2(p.bond[0], p.bond[1]); marche = true; p.dist = (p.dist || 0) + p.bond[2] * dt; } else if (p.arret) { marche = false; if (p.tourne != null) but = p.tourne; } }
        const nouveau = vuA[i] !== img - 1; vuA[i] = img; if (nouveau) { yaw[i] = but; yv[i] = y; } else { yaw[i] += lisse(but - yaw[i]) * Math.min(1, dt * 9); yv[i] += (y - yv[i]) * Math.min(1, dt * 12); }
        e.id = i; e.p = cel[i]; e.x = x; e.y = yv[i]; e.z = z; e.yaw = yaw[i]; e.g = gen[i]; e.d = Math.hypot(dx, yv[i] + 1 - cw.y, dz); e.ex = null; e.s = marche ? cum[i] + Math.hypot(X1[i] - X0[i], Z1[i] - Z0[i]) * u + (p && p.dist || 0) : null; if (bn) { e.nom = mouil[i] ? null : Gs.nom(gi, i, T); if (gi === 29) e.y = NIV - 0.93; LB.push(e); continue; }
        const nom = cacheG && !marche && !(p && p.arret) ? Gs.nom(gi, i, T) : null; e.ex = nom ? Gs.fiche(i, nom) : null; e.assis = nom && Gs.bas(gi); if (api.geste) api.geste(e, i, T); (d2 > rr ? LA : L).push(e); }
      trav.length = nt; L.sort((a, b) => a.d - b.d); if ((choix -= dt) <= 0) { choix = 0.3; choisir(L); }
      for (const e of L) { const p = parId.get(e.id); if (!p) continue; p.pos.set(e.x, e.y, e.z); p.yaw = e.yaw; p.c.root.rotation.y = e.yaw; p.c.root.visible = true; p.onRoad = e.g === 1; p.q.length = e.g === 1 ? 1 : 0; p.genre = e.g; }
      for (const p of peds) if (p.id >= 0 && vuA[p.id] !== img) p.c.root.visible = false;
      LA.sort((a, b) => a.d - b.d); LB.sort((a, b) => a.d - b.d); R.image(dt, T - base, n, L, LA); if (cacheB) api.bain = Gs.baigneurs(LB, R.apparence); if (cacheG) { Gs.cannes(o.scene, L, R.apparence); if ((serT -= dt) <= 0) { serT = 0.5; SE.length = 0; for (let s = 0; s < n && SE.length < 60; s++) { const i = idS[s], e = ET[i]; if (!e || !e.s || e.s[6] !== 26 || !plageL.has(e.it.l)) continue; const Te = T - retard[i]; if (Te < e.s[0] + 1 || Te > RANG_FIN(e.s) - 0.7) continue; const q = H.point(e.it.l, e.it.r, e.it.n); SE.push([q[0], hauteur(26, q[0], q[1]), q[1], q[2], i]); } Gs.serviettes(o.scene, SE); } } if (api.apres) api.apres(dt, T, L); mur = mur * 0.95 + (performance.now() - a0) * 0.05;
    };
    /* où est-elle vraiment, à l'écran ? (retards compris) */
    api.position = (i) => { ici(i, LY.minutesJeu); return { visible: !!voit[i], x: pos.x + ox[i], y: pos.y, z: pos.z + oz[i], genre: gen[i], lacet: lac[i], station: stat[i], retard: retard[i] }; };
    api.stats = () => { const c = LY.camera, f = new T3.Frustum().setFromProjectionMatrix(new T3.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)), v = new T3.Vector3(), S = { pret, dehors: 0, metro: 0, cadre: 0, r60: 0, proches: R.proches, ms: +mur.toFixed(2), usEtape: nE ? Math.round(coutE / nE * 1000) : 0 }; const T = LY.minutesJeu;
      for (let i = 0; i < NB; i++) { if (gen[i] < 0 || gen[i] === 19) continue; if (X0[i] > 500) { S.metro++; continue; } S.dehors++; ici(i, T); const d = Math.hypot(pos.x - c.position.x, pos.z - c.position.z); if (d < 60) S.r60++; v.set(pos.x, 1, pos.z); if (d < LY.Foule.portee() && f.containsPoint(v)) S.cadre++; } return S; };
    return (LY.vraieVie = api);
  };
})();
