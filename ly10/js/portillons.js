/* LY10 — mobilier de la station de métro : piliers, bancs et ligne de portillons (modèles Sculta).
   Une borne entre chaque passage ; les vantaux de verre s'ouvrent dans le sens de la marche devant un habitant qui a validé, un habitant qui sort, ou le joueur. */
(function () {
  const LY = (window.LY = window.LY || {}), T3 = THREE, HX = 800, HZ = -900, Y = 0.19, PI = Math.PI;
  LY.makePortillons = function (o) {
    const { scene, W, P } = o, U = LY.Habitants.GUICHET, X = HX + U.x, voies = U.sortie.map((z) => [z, -1]).concat(U.entree.map((z) => [z, 1])).sort((a, b) => a[0] - b[0]);
    const api = { pret: false, ouverts: 0 }, V = voies.map((v) => ({ z: HZ + v[0], s: v[1], a: 0, sens: v[1], tient: 0 })), pas = V[1].z - V[0].z, bornes = V.map((v) => v.z - pas / 2).concat(V[V.length - 1].z + pas / 2);
    const mur = (x0, x1, z0, z1, h) => W.addCollider({ x0, x1, y0: 0, y1: h, z0, z1, on: true, tag: 'metro' });
    const piliers = [6, 15, 24, 33, 42].map((k) => HX + k), bancs = [19.5, 28.5, 37.5].map((k) => HX + k);
    for (const x of piliers) mur(x - 0.36, x + 0.36, HZ + 10.99, HZ + 11.71, 4.6);
    for (const x of bancs) mur(x - 0.95, x + 0.95, HZ + 13.45, HZ + 14.05, 0.7);
    for (const z of bornes) mur(X - 0.65, X + 0.65, z - 0.1, z + 0.1, 1.2);
    const grilles = []; for (const [a, b] of [[HZ + 8.36, bornes[0] - 0.1], [bornes[bornes.length - 1] + 0.1, HZ + 15.8]]) { const n = Math.max(1, Math.round((b - a) / 0.7)); for (let k = 0; k < n; k++) grilles.push([a + (k + 0.5) * (b - a) / n, (b - a) / n / 0.7]); mur(X - 0.05, X + 0.05, a, b, 1.2); }
    let demande = false, van = null, tout = null;
    function charger() {
      demande = true; const G = LY.Glb; if (!G || !G.promise) return; const suf = LY.gfx.touch ? '_l' : LY.gfx.lod < 2 ? '_m' : '', N = ['portillon', 'portillon_vantail', 'portillon_grille', 'metro_pilier', 'banc'];
      G.promise.then(() => Promise.all(N.map((n) => G.loadOne('p:' + n + '_st', G.propsDir + n + suf + '.glb')))).then(() => {
        const D = {}, nb = { portillon: bornes.length, portillon_vantail: V.length * 2, portillon_grille: grilles.length, metro_pilier: piliers.length, banc: bancs.length }; tout = new T3.Group(); tout.visible = false;
        for (const n of N) { D[n] = G.dynamic('p:' + n + '_st', nb[n], { shadow: false }); tout.add(D[n].group); }
        bornes.forEach((z, i) => D.portillon.set(i, X, Y, z, 0, 1, 0xffffff)); grilles.forEach(([z, k], i) => D.portillon_grille.set(i, X, Y, z, PI / 2, k, 0xffffff, 0, 1, 1));
        piliers.forEach((x, i) => D.metro_pilier.set(i, x, Y - 0.03, HZ + 11.35, 0, 1, 0xffffff)); bancs.forEach((x, i) => D.banc.set(i, x, Y, HZ + 13.75, PI, 1, 0xffffff));
        for (const n of N) { D[n].count(nb[n]); D[n].flush(); } van = D.portillon_vantail; scene.add(tout); api.pret = true; poser();
      }).catch((e) => console.warn('portillons', e));
    }
    function poser() { V.forEach((v, i) => { const t = v.sens > 0 ? -PI / 2 * (1 - v.a) : -PI / 2 * (1 + v.a); van.set(2 * i, X, Y, v.z - pas / 2 + 0.1, t, 1, 0xffffff); van.set(2 * i + 1, X, Y, v.z + pas / 2 - 0.1, -t, 1, 0xffffff); }); van.flush(); }
    api.update = (dt, L) => {
      const la = !!(LY.metro && LY.metro.inside); if (la && !demande) charger(); if (!api.pret) return; if (tout.visible !== la) tout.visible = la; if (!la) return;
      let n = 0, bouge = false;
      for (const v of V) {
        let but = 0; const vu = (x, z, s, g) => { if (Math.abs(z - v.z) > 0.42) return; const d = (x - X) * s; if (g === 8 && d > -0.8 && d < 0.75) { but = 1; if (v.a < 0.05) v.sens = s; } };
        for (const e of L) if (e.x > 500) vu(e.x, e.z, Math.sin(e.yaw) > 0 ? 1 : -1, e.g);
        const J = P.pos; if (Math.abs(J.z - v.z) < 0.6 && Math.abs(J.x - X) < 1.15) { but = 1; if (v.a < 0.05) v.sens = J.x < X ? 1 : -1; }
        if (but) v.tient = 0.35; else v.tient -= dt; const c = v.tient > 0 ? 1 : 0, a = v.a; v.a += (c - v.a) * (1 - Math.exp(-dt * (c ? 11 : 6))); if (Math.abs(c - v.a) < 0.004) v.a = c; if (v.a !== a) bouge = true; if (v.a > 0.5) n++;
      }
      api.ouverts = n; if (bouge) poser();
    };
    return api;
  };
})();
