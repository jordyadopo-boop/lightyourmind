/* LY10 — Région : monde de 100 km de rayon, généré (graine fixe), chargé par morceaux de 400 m.
   Solène (la zone faite main) reste la capitale, au centre. Tous les noms sont inventés.
   LY.makeCountry(scene, W, cfg) → R (un pays ; planete.js les crée à la demande) */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  const CH = 400;                                    // taille d'un morceau
  const ZS = { x0: -1200, x1: 1200, z0: -1200, z1: 800 };      // zone capitale (sol plat, géré par world.js)
  const OLD = { x0: -1200, x1: 1200, z0: -1200, z1: 240 };     // où la physique « ancienne » s'applique
  const EXC = [{ x0: -1100, x1: 1100, z0: -3500, z1: -2200 }, { x0: -700, x1: 700, z0: -2000, z1: -600 }]; // ly10, arche
  const SEA_Y = -1.45;
  const PITCH = 56;                                  // pas de la grille des rues

  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

  /* ---------------- Noms inventés ---------------- */
  const STY = [
    { pre: ['Al', 'Av', 'Cél', 'Éli', 'Ily', 'Lor', 'Mir', 'Sol', 'Vér', 'Ysé', 'Orn', 'Ély', 'Ama', 'Séra'], suf: ['ène', 'anne', 'ora', 'ys', 'ielle', 'essa', 'ane', 'ine', 'aë', 'ire', 'ance', 'onde'] },
    { pre: ['Brun', 'Cald', 'Dor', 'Fer', 'Gran', 'Haut', 'Mont', 'Roc', 'Tour', 'Val', 'Var', 'Cast', 'Bel', 'Harm'], suf: ['mer', 'vaux', 'ac', 'ens', 'ois', 'ay', 'ange', 'ières', 'ond', 'eil', 'èze', 'ault'] },
    { pre: ['Aur', 'Ber', 'Cam', 'Dal', 'Esc', 'Fal', 'Mal', 'Nér', 'Or', 'Pal', 'Sab', 'Tar', 'Zel', 'Ond'], suf: ['ia', 'ora', 'aya', 'ado', 'elia', 'ona', 'ines', 'ula', 'ara', 'etta', 'ève', 'illa'] },
    { pre: ['Kor', 'Vash', 'Tem', 'Zan', 'Ruk', 'Sem', 'Dhar', 'Ish', 'Nar', 'Oun', 'Tal', 'Ur'], suf: ['ath', 'ûn', 'esh', 'ari', 'oum', 'ekar', 'ishan', 'ota', 'ûr', 'ahl', 'eni'] },
    { pre: ['Ska', 'Ves', 'Lund', 'Hald', 'Ryn', 'Eir', 'Fjor', 'Syl', 'Brenn', 'Tor', 'Aun', 'Hel'], suf: ['vik', 'holm', 'stad', 'dal', 'fors', 'heim', 'næs', 'gard', 'sund', 'mark'] },
    { pre: ['Ma', 'Ta', 'Ko', 'Hae', 'Ra', 'Ne', 'Yu', 'Sae', 'Mo', 'Kiu', 'Fu', 'Lu'], suf: ['kari', 'mura', 'tane', 'shima', 'kawa', 'mori', 'nami', 'yori', 'raku', 'tomi'] },
    { pre: ['Ay', 'Quel', 'Zul', 'Marr', 'Tez', 'Ocu', 'Pach', 'Hua', 'Ixt', 'Cho', 'Nah', 'Yax'], suf: ['atl', 'tlan', 'mayo', 'ucan', 'ixa', 'oqui', 'alco', 'iztl', 'ula', 'epec'] },
    { pre: ['Bel', 'Cor', 'Dun', 'Glen', 'Kil', 'Lang', 'Ros', 'Strath', 'Tre', 'Wyn', 'Ard', 'Ban'], suf: ['more', 'ford', 'wick', 'ness', 'combe', 'bury', 'rigg', 'lyn', 'den', 'garth'] },
  ];
  const BAN = /^(paris|lyon|nice|rome|milan|berlin|london|londres|madrid|tokyo|lima|oslo|nancy|dijon|metz|tours|lille|nantes|brest|rouen|reims|caen|cannes|vienne|bern|kiev|riga|doha|cali|dakar|abidjan|lagos|accra|alger|tunis|mali|togo|benin|perou|chine|inde|cuba|tarbes|aurillac|new ?york|newyork|nyc|rio|roma|tokio|londra|parigi|janeiro|manhattan|brooklyn|kyoto|osaka|namur|jambes)$/i;
  const VOW = /^[aeiouyéèêàâîïôûAEIOUYÉÈÊÀÂÎÏÔÛHh]/;
  const de = (x) => (VOW.test(x) ? 'd’' : 'de ') + x;
  const KINDS = {
    fin: { fr: 'Quartier d’affaires', en: 'Business district', col: ['#b9a89a', '#c7b8a0', '#a99888', '#cdbba2'], hMin: 30, hMax: 120, lots: 1, tpl: ['Les Cimes {de}', 'Le Cercle {X}', 'Quartier {X}-Haut'] },
    old: { fr: 'Vieille ville', en: 'Old town', col: ['#d8b890', '#c9a27a', '#e0c9a5', '#caa07c'], hMin: 11, hMax: 22, lots: 4, tpl: ['Le Vieux {X}', 'Les Ruelles {de}', 'Vieille-Ville {de}'] },
    res: { fr: 'Quartier résidentiel', en: 'Residential', col: ['#e4c4a0', '#d9ab84', '#cf9a78', '#e8d2b0'], hMin: 7, hMax: 18, lots: 2, tpl: ['Les Terrasses {de}', 'Faubourg {X}', 'Les Closeraies {de}'] },
    ind: { fr: 'Quartier industriel', en: 'Industrial', col: ['#9c8570', '#a8927c', '#8d7762'], hMin: 7, hMax: 14, lots: 1, tpl: ['Les Forges {de}', 'Les Ateliers {X}', 'Les Fonderies {X}'] },
    gar: { fr: 'Quartier des jardins', en: 'Gardens', col: ['#6f7a3d'], hMin: 0, hMax: 0, lots: 0, tpl: ['Les Jardins {de}', 'Le Parc {X}', 'Les Orangeraies {X}'] },
    por: { fr: 'Quartier du port', en: 'Harbour', col: ['#b8906a', '#a98562', '#c49a74'], hMin: 8, hMax: 16, lots: 2, tpl: ['Les Docks {de}', 'Le Quai {X}', 'L’Anse {X}'] },
  };
  const NOUNS = [['la', 'Lanterne'], ['l’', 'Ambre'], ['les', 'Cendres'], ['le', 'Vermeil'], ['le', 'Safran'], ['l’', 'Opale'], ['les', 'Orangers'], ['les', 'Cyprès'], ['les', 'Hirondelles'], ['l’', 'Aurore'], ['les', 'Marées'], ['les', 'Embruns'],
    ['la', 'Brume'], ['le', 'Cèdre'], ['la', 'Chênaie'], ['les', 'Lilas'], ['la', 'Source'], ['le', 'Zénith'], ['les', 'Roseaux'], ['la', 'Cigale'], ['l’', 'Oranger'], ['le', 'Mistral'], ['la', 'Pivoine'], ['les', 'Tilleuls'],
    ['la', 'Fontaine'], ['le', 'Corail'], ['l’', 'Étoile'], ['les', 'Mimosas'], ['la', 'Colline'], ['le', 'Cormoran'], ['la', 'Garance'], ['le', 'Sirocco'], ['les', 'Figuiers'], ['l’', 'Embellie'], ['la', 'Rosée'], ['le', 'Jasmin'],
    ['les', 'Galets'], ['la', 'Lavande'], ['l’', 'Horizon'], ['le', 'Topaze'], ['la', 'Cannelle'], ['les', 'Mouettes'], ['le', 'Muscat'], ['la', 'Sauge'], ['l’', 'Olivier'], ['les', 'Vignes'], ['le', 'Printemps'], ['la', 'Clairière'],
    ['les', 'Coquelicots'], ['l’', 'Aube'], ['le', 'Bosquet'], ['la', 'Venelle'], ['les', 'Citronniers'], ['le', 'Soleil'], ['la', 'Marne Rousse'], ['les', 'Pins'], ['le', 'Cristal'], ['l’', 'Orient'], ['la', 'Dune'], ['le', 'Phare'], ['la', 'Cascade']];
  const TYPES = ['Rue', 'Rue', 'Allée', 'Rue', 'Passage', 'Rue', 'Impasse'];
  const ART = { la: 'de la ', le: 'du ', les: 'des ', 'l’': 'de l’' };
  LY.nomRue = (k, type) => { const n = NOUNS[k % NOUNS.length]; return type + ' ' + ART[n[0]] + n[1]; };
  LY.nameKit = { STY, BAN, rng, pick, de };
  /* ---------------- Fabrique (un pays) ---------------- */
  LY.makeCountry = function (scene, W, CC) {
    const K = CC || {};
    const SEED = K.seed || 20241013, CX0 = K.cx === undefined ? -160 : K.cx, CZ0 = K.cz === undefined ? -20 : K.cz, RADIUS = K.radius || 100000;
    const HOME = K.home !== false, CNAME = K.name || 'Solène';
    const R = { on: false, active: false, ready: false, home: HOME, country: K };
    const THREE_ = THREE;
  function hash(a, b, c) {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c || 0) + SEED, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
  }
  function vnoise(x, z, s) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    return lerp(lerp(hash(ix, iz, s), hash(ix + 1, iz, s), u), lerp(hash(ix, iz + 1, s), hash(ix + 1, iz + 1, s), u), v);
  }
  function fbm(x, z, o, s) { let a = 0.5, f = 1, r = 0, n = 0; for (let i = 0; i < o; i++) { r += a * vnoise(x * f, z * f, (s || 0) + i * 17); n += a; a *= 0.5; f *= 2; } return r / n; }
  const used = new Set();
  function invent(r, sty) {
    for (let k = 0; k < 40; k++) {
      const S = STY[sty % STY.length], n = pick(r, S.pre) + pick(r, S.suf);
      const key = n.toLowerCase();
      if (used.has(key) || BAN.test(n) || n.length < 4) continue;
      used.add(key); return n;
    }
    const n = pick(r, STY[0].pre) + pick(r, STY[1].suf) + 'e'; used.add(n.toLowerCase()); return n;
  }
  function streetName(city, axis, i, big) {
    const off = Math.floor(hash(city.id, axis, 91) * NOUNS.length);
    const n = NOUNS[(off + Math.abs(i) * 7 + (i < 0 ? 3 : 0)) % NOUNS.length];
    const T = big ? (Math.abs(i) % 8 === 0 ? 'Boulevard' : 'Avenue') : (big === false && Math.abs(i) % 5 === 0 ? 'Quai' : TYPES[(Math.abs(i) + axis) % TYPES.length]);
    return T + ' ' + ART[n[0]] + n[1];
  }



    /* ----- relief ----- */
    function coastZ(x) {
      const d = Math.abs(x - CX0);
      const k = sm(2500, 11000, d);
      return 62 + k * (26000 * (fbm(x / 26000, 7, 3, 5) - 0.42) + 3500 * (fbm(x / 4000, 3, 2, 6) - 0.5) + 4000);
    }
    function rel(x, z) {
      const base = fbm(x / 9000, z / 9000, 3, 1), hills = fbm(x / 2200 + 11, z / 2200 + 7, 3, 2);
      const rid = Math.max(0, (fbm(x / 16000 + 3, z / 16000 + 9, 2, 3) - 0.52) * 2.1);
      let r = 5 + hills * 40 + base * 36 + Math.pow(Math.min(1, rid), 1.4) * 330 * fbm(x / 3000, z / 3000, 2, 4) + (vnoise(x / 130, z / 130, 8) - 0.5) * 5;
      const ln = fbm(x / 3000 + 50, z / 3000 + 80, 2, 9);
      if (ln > 0.66) { const k = sm(0, 1, (ln - 0.66) / 0.07); r = r * (1 - k) - 5 * k; }
      return r;
    }
    const rectDist = (x, z, B) => Math.hypot(Math.max(0, B.x0 - x, x - B.x1), Math.max(0, B.z0 - z, z - B.z1));
    let cities = [], villages = [];
    function h0(x, z) {
      const s = coastZ(x) - z;
      if (s < 0) return Math.max(-60, s * 0.04);
      const t = sm(0, 3000, rectDist(x, z, ZS));
      return t * (rel(x, z) * sm(0, 700, s) + Math.min(1, s / 25));
    }
    function hAt(x, z) {
      let h = h0(x, z);
      for (const c of cities) {
        const dx = x - c.x, dz = z - c.z;
        if (Math.abs(dx) > c.r * 1.5 || Math.abs(dz) > c.r * 1.5) continue;
        const w = 1 - sm(c.r * 0.9, c.r * 1.4, Math.hypot(dx, dz)); if (w > 0) h = lerp(h, c.base, w);
      }
      for (const v of villages) {
        const dx = x - v.x, dz = z - v.z; if (Math.abs(dx) > 420 || Math.abs(dz) > 420) continue;
        const w = 1 - sm(180, 400, Math.hypot(dx, dz)); if (w > 0) h = lerp(h, v.base, w);
      }
      if (R.flatH) h = R.flatH(x, z, h);
      return h;
    }
    R.h = hAt;
    const inRect = (x, z, B) => x > B.x0 && x < B.x1 && z > B.z0 && z < B.z1;
    R.inOld = (x, z) => inRect(x, z, OLD);
    R.inCapital = (x, z) => inRect(x, z, ZS);
    R.excluded = (x, z) => EXC.some((B) => inRect(x, z, B));
    R.inBounds = (x, z) => Math.hypot(x - CX0, z - CZ0) < RADIUS;
    R.clamp = (p) => { const d = Math.hypot(p.x - CX0, p.z - CZ0); if (d > RADIUS - 5) { const k = (RADIUS - 5) / d; p.x = CX0 + (p.x - CX0) * k; p.z = CZ0 + (p.z - CZ0) * k; } };
    R.water = (x, z) => hAt(x, z) < -0.9;

    /* ----- villes & villages ----- */
    const pst = (r) => (K.sty ? K.sty[Math.floor(r() * K.sty.length)] : Math.floor(r() * 3));
    function place() {
      const r = rng(SEED), all = [];
      const cap = HOME ? { id: 0, cap: true, x: 0, z: -60, r: 700, name: 'Solène', size: 3, base: 0, sty: 0 } : { x: 1e9, z: 1e9 };
      cities = [];
      const sizes = HOME ? [3, 3, 2, 2, 2, 1, 1, 1, 1, 1] : [3, 3, 2, 2, 1, 1, 1, 1, 1, 1], RR = { 1: 1000, 2: 1600, 3: 2300 };
      let guard = 0;
      while (all.length < sizes.length && guard++ < 6000) {
        const ang = r() * 6.2832, dist = 9000 + Math.sqrt(r()) * 82000;
        const x = Math.round(CX0 + Math.cos(ang) * dist), z = Math.round(CZ0 + Math.sin(ang) * dist);
        const sz = sizes[all.length], rad = RR[sz];
        const s = coastZ(x) - z; if (s < 700 && s > -rad) continue;
        const hh = h0(x, z); if (hh < 4 || hh > 85) continue;
        let ok = true;
        for (let a = 0; a < 8 && ok; a++) { const px = x + Math.cos(a * 0.785) * rad * 1.1, pz = z + Math.sin(a * 0.785) * rad * 1.1; const q = h0(px, pz); if (q < 1 || Math.abs(q - hh) > 45) ok = false; }
        if (!ok) continue;
        if (all.some((c) => Math.hypot(c.x - x, c.z - z) < 15000) || Math.hypot(x - cap.x, z - cap.z) < 9000) continue;
        const x2 = Math.round(x / PITCH) * PITCH, z2 = Math.round(z / PITCH) * PITCH;
        all.push({ id: all.length + 1, x: x2, z: z2, r: rad, size: sz, base: Math.max(3, hh), sty: pst(r), coast: s < 3500 });
      }
      for (const c of all) { c.name = invent(rng(SEED + c.id * 31), c.sty); }
      cities = all;
      cities.forEach((c) => { c.base = Math.max(3, h0(c.x, c.z)); });
      // quartiers (Voronoi)
      for (const c of cities) {
        const q = rng(SEED + c.id * 77), n = 5 + c.size * 3, sites = [];
        const kinds = ['fin', 'old', 'res', 'res', 'gar', 'ind', 'res', 'old', 'gar', 'res', 'ind', 'res', 'fin', 'res'];
        for (let i = 0; i < n; i++) {
          let kind = i === 0 ? 'fin' : i === 1 ? 'old' : kinds[i % kinds.length];
          const a = q() * 6.2832, d = i === 0 ? 0.04 * c.r : (0.15 + 0.6 * Math.sqrt(q())) * c.r;
          let sx = c.x + Math.cos(a) * d, sz2 = c.z + Math.sin(a) * d;
          if (c.coast && i === n - 1) { kind = 'por'; sz2 = c.z + 0.55 * c.r; sx = c.x + (q() - 0.5) * c.r; }
          const X = invent(q, c.sty), tpl = pick(q, KINDS[kind].tpl);
          sites.push({ x: sx, z: sz2, kind, name: tpl.replace('{de}', de(X)).replace('{X}', X) });
        }
        c.sites = sites;
        c.ax = 0; // inutilisé
      }
      // village : petits hameaux
      const vs = [];
      guard = 0;
      while (vs.length < 30 && guard++ < 8000) {
        const ang = r() * 6.2832, dist = 3500 + Math.sqrt(r()) * 90000;
        const x = Math.round(CX0 + Math.cos(ang) * dist), z = Math.round(CZ0 + Math.sin(ang) * dist);
        const s = coastZ(x) - z; if (s < 300) continue;
        const hh = h0(x, z); if (hh < 3 || hh > 120) continue;
        if (R.excluded(x, z) || rectDist(x, z, { x0: -3500, x1: 3500, z0: -4500, z1: 1200 }) < 600) continue;
        if (cities.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1500) || vs.some((v) => Math.hypot(v.x - x, v.z - z) < 3500)) continue;
        vs.push({ id: 100 + vs.length, x, z, r: 200 + Math.floor(r() * 120), base: Math.max(3, hh), sty: pst(r) });
      }
      vs.forEach((v) => { v.name = invent(rng(SEED + v.id * 13), v.sty); });
      villages = vs;
      if (HOME) { cities.unshift(cap); cap.sites = []; cap.cap = true; } else if (cities[0]) cities[0].capitalOf = true;
    }
    place();
    const capital = HOME ? cities[0] : { r: 0 }; R.cities = cities; R.villages = villages;
    // la capitale ne participe pas au calcul du relief
    const reliefCities = () => cities.filter((c) => !c.cap);
    { const all = cities; cities = reliefCities(); R._rc = cities; cities = all; }
    // hAt utilise « cities » : on y exclut la capitale via r=0
    capital.r = 0; capital.base = 0;
    capital.rr = 700;
    // régions (noms de territoire)
    R.regionName = (x, z) => {
      let best = null, bd = 1e12;
      for (const c of cities) { const d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d < bd) { bd = d; best = c; } }
      const s = coastZ(x) - z;
      if (s < 0) return 'Mer de ' + (best ? best.name : CNAME);
      return (best.cap ? 'Marches' : 'Terres') + ' ' + de(best.name);
    };

    /* ----- grille de rues ----- */
    function cityBlock(c, i, j) { // bloc (i,j) : centre = c + (i+.5, j+.5) * PITCH
      const x0 = c.x + i * PITCH, z0 = c.z + j * PITCH, mx = x0 + PITCH / 2, mz = z0 + PITCH / 2;
      const d = Math.hypot(mx - c.x, mz - c.z);
      if (d > c.r * (0.7 + 0.15 * vnoise(i / 3, j / 3, c.id))) return null;
      return { x0, z0, x1: x0 + PITCH, z1: z0 + PITCH, d };
    }
    function siteAt(c, x, z) {
      let b = null, bd = 1e12;
      for (const s of c.sites) { const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < bd) { bd = d; b = s; } }
      return b;
    }
    R.cityAt = (x, z, k) => { for (const c of cities) if (!c.cap && Math.hypot(x - c.x, z - c.z) < c.r * (k || 0.85)) return c; return null; };
    if (LY.villes) LY.villes.attach(R, { hAt, cityBlock, PITCH, coastZ, de, h0 });
    R.villageAt = (x, z) => { for (const v of villages) if (Math.hypot(x - v.x, z - v.z) < v.r + 60) return v; return null; };
    R.zoneName = (x, z) => {
      if (R.inCapital(x, z)) return null;
      const c = R.cityAt(x, z, 1.0);
      if (c) { const s = siteAt(c, x, z); return c.name + ' · ' + s.name; }
      const v = R.villageAt(x, z); if (v) return v.name + ' · village';
      return R.regionName(x, z);
    };
    R.streetAt = (x, z) => {
      const c = R.cityAt(x, z, 0.85); if (!c) return null;
      if (c.osm && LY.osm && LY.osm[c.parody] && LY.rueOSM) return LY.rueOSM(LY.osm[c.parody], x, z);   // plan réel : la vraie rue sous les pieds
      const fx = (x - c.x) / PITCH, fz = (z - c.z) / PITCH, i = Math.round(fx), j = Math.round(fz);
      const hw = (n) => (n % 4 === 0 ? 10 : 7);
      const dx = Math.abs(x - (c.x + i * PITCH)), dz = Math.abs(z - (c.z + j * PITCH));
      if (dx < hw(i) && dx <= dz) return streetName(c, 0, i, i % 4 === 0 ? true : undefined);
      if (dz < hw(j)) return streetName(c, 1, j, j % 4 === 0 ? true : undefined);
      return null;
    };

    /* ----- routes (A* grossier) ----- */
    const G = 1000, GN = 205, GX0 = CX0 - GN * G / 2, GZ0 = CZ0 - GN * G / 2;
    const gh = new Float32Array(GN * GN);
    function buildGrid() { for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) gh[j * GN + i] = h0(GX0 + (i + 0.5) * G, GZ0 + (j + 0.5) * G); }
    const gi = (x) => Math.max(0, Math.min(GN - 1, Math.floor((x - GX0) / G))), gj = (z) => Math.max(0, Math.min(GN - 1, Math.floor((z - GZ0) / G)));
    function blockedCell(i, j) {
      const x = GX0 + (i + 0.5) * G, z = GZ0 + (j + 0.5) * G;
      if (Math.hypot(x - CX0, z - CZ0) > RADIUS - 600) return true;
      if (gh[j * GN + i] < 0.4) return true;
      return EXC.some((B) => x > B.x0 - 700 && x < B.x1 + 700 && z > B.z0 - 700 && z < B.z1 + 700);
    }
    function astar(ax, az, bx, bz, maxN) {
      const s = gj(az) * GN + gi(ax), e = gj(bz) * GN + gi(bx);
      const g = new Float32Array(GN * GN).fill(1e9), from = new Int32Array(GN * GN).fill(-1), closed = new Uint8Array(GN * GN);
      const heap = [[0, s]]; g[s] = 0;
      const push = (it) => { heap.push(it); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let l = 2 * k + 1, r2 = l + 1, m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r2 < heap.length && heap[r2][0] < heap[m][0]) m = r2; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
      const ex = e % GN, ey = (e / GN) | 0; let n = 0;
      while (heap.length && n++ < (maxN || 60000)) {
        const [, c] = pop(); if (closed[c]) continue; closed[c] = 1; if (c === e) break;
        const cx = c % GN, cy = (c / GN) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= GN || ny >= GN) continue;
          const k = ny * GN + nx; if (closed[k]) continue;
          if (k !== e && k !== s && blockedCell(nx, ny)) continue;
          const dh = Math.abs(gh[k] - gh[c]) / G, step = Math.hypot(dx, dy);
          const ng = g[c] + step * (1 + dh * 40 + (gh[k] > 140 ? 4 : 0));
          if (ng < g[k]) { g[k] = ng; from[k] = c; push([ng + Math.hypot(ex - nx, ey - ny), k]); }
        }
      }
      if (!closed[e]) return null;
      const pts = []; for (let k = e; k !== -1; k = from[k]) pts.push([GX0 + (k % GN + 0.5) * G, GZ0 + ((k / GN) | 0) * G + G / 2]);
      pts.reverse(); pts[0] = [ax, az]; pts[pts.length - 1] = [bx, bz];
      return pts;
    }
    function chaikin(p, n) {
      for (let it = 0; it < n; it++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(p[p.length - 1]); p = q; }
      return p;
    }
    function resample(p, step) {
      const out = [p[0]]; let acc = 0;
      for (let i = 1; i < p.length; i++) {
        let a = out[out.length - 1]; const b = p[i]; let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        while (d + acc >= step) { const t = (step - acc) / d; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; out.push(a); d = Math.hypot(b[0] - a[0], b[1] - a[1]); acc = 0; }
        acc += d;
      }
      const l = out[out.length - 1], f = p[p.length - 1]; if (Math.hypot(l[0] - f[0], l[1] - f[1]) > 1) out.push(f);
      return out;
    }
    const hubs = [], edges = [], segIdx = new Map();
    let bounds_ = null;
    function hubOf(o) { return hubs.find((h) => h.o === o); }
    function addEdge(a, b, kind, name) {
      let p = astar(a.x, a.z, b.x, b.z, kind === 'mot' ? 80000 : 30000);
      if (!p) return null;
      p = resample(chaikin(p, 2), 30);
      const clipC = (pt) => { const c = R.cityAt(pt[0], pt[1], 0.82); return c; };
      let len = 0; for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      const e = { a: a.id, b: b.id, kind, name, pts: p, len, t: len / (kind === 'mot' ? 33 : 20) };
      edges.push(e);
      const w = kind === 'mot' ? 13 : 7;
      for (let i = 1; i < p.length; i++) {
        const mx = (p[i][0] + p[i - 1][0]) / 2, mz = (p[i][1] + p[i - 1][1]) / 2;
        if (clipC([mx, mz])) continue;
        const s = { x0: p[i - 1][0], z0: p[i - 1][1], x1: p[i][0], z1: p[i][1], w, kind };
        const k = Math.floor(mx / CH) + ',' + Math.floor(mz / CH);
        if (!segIdx.has(k)) segIdx.set(k, []); segIdx.get(k).push(s);
      }
      return e;
    }
    function buildRoads() {
      buildGrid();
      cities.forEach((c) => hubs.push({ id: c.id, x: c.cap ? 1300 : c.x, z: c.cap ? -45 : c.z, o: c }));
      villages.forEach((v) => hubs.push({ id: v.id, x: v.x, z: v.z, o: v }));
      // autoroutes : arbre couvrant minimal entre villes + quelques liaisons
      const cs = hubs.filter((h) => h.id < 100), inT = [cs[0]], links = [];
      while (inT.length < cs.length) {
        let best = null;
        for (const a of inT) for (const b of cs) { if (inT.includes(b)) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (!best || d < best.d) best = { a, b, d }; }
        links.push(best); inT.push(best.b);
      }
      const extra = []; for (const a of cs) for (const b of cs) if (a.id < b.id && Math.hypot(a.x - b.x, a.z - b.z) < 38000 && !links.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))) extra.push({ a, b, d: Math.hypot(a.x - b.x, a.z - b.z) });
      extra.sort((p, q) => p.d - q.d); links.push(...extra.slice(0, 5));
      let n = 1;
      for (const l of links) addEdge(l.a, l.b, 'mot', 'Autoroute A' + (n++) + ' · ' + l.a.o.name + ' – ' + l.b.o.name);
      // routes secondaires : chaque village vers le hub le plus proche déjà relié
      const done = hubs.filter((h) => h.id < 100).slice();
      for (const v of hubs.filter((h) => h.id >= 100)) {
        let best = null; for (const o of done) { const d = Math.hypot(o.x - v.x, o.z - v.z); if (!best || d < best.d) best = { o, d }; }
        if (best && best.d < 30000 && addEdge(v, best.o, 'sec', 'Route de ' + v.o.name)) done.push(v);
      }
      // sortie est de la capitale : voie droite dans la zone plate
      if (HOME) {
      const g = { x0: 1300, z0: -45, x1: 150, z1: -45 };
      const k = (cx, cz) => cx + ',' + cz;
      for (let x = 1300; x > 150; x -= 30) {
        const key = k(Math.floor((x - 15) / CH), Math.floor(-45 / CH)); if (!segIdx.has(key)) segIdx.set(key, []);
        segIdx.get(key).push({ x0: x, z0: -45, x1: x - 30, z1: -45, w: 11, kind: 'mot' });
      }
      void g; }
      bounds_ = true;
    }

    /* ----- itinéraire ----- */
    R.route = function (a, b, capRoute) {
      // hub le plus proche d'un point
      const near = (p) => { let best = null, bd = 1e18; for (const h of hubs) { const c = h.o; const d = Math.hypot(h.x - p.x, h.z - p.z); if (d < bd) { bd = d; best = h; } } return best; };
      const HA = R.inCapital(a.x, a.z) ? hubs[0] : near(a), HB = R.inCapital(b.x, b.z) ? hubs[0] : near(b);
      const adj = new Map(); hubs.forEach((h) => adj.set(h.id, []));
      edges.forEach((e) => { adj.get(e.a).push({ to: e.b, e, rev: false }); adj.get(e.b).push({ to: e.a, e, rev: true }); });
      const dist = new Map([[HA.id, 0]]), prev = new Map(), q = [HA.id], seen = new Set();
      while (q.length) {
        q.sort((x, y) => (dist.get(x) ?? 1e18) - (dist.get(y) ?? 1e18)); const u = q.shift(); if (seen.has(u)) continue; seen.add(u); if (u === HB.id) break;
        for (const n of adj.get(u)) { const nd = dist.get(u) + n.e.t; if (nd < (dist.get(n.to) ?? 1e18)) { dist.set(n.to, nd); prev.set(n.to, { from: u, n }); q.push(n.to); } }
      }
      const mid = []; let time = 0, len = 0;
      if (HA === HB) { /* même hub */ } else if (prev.has(HB.id)) {
        const chain = []; for (let u = HB.id; u !== HA.id; u = prev.get(u).from) chain.push(prev.get(u).n); chain.reverse();
        for (const n of chain) { const p = n.rev ? n.e.pts.slice().reverse() : n.e.pts; for (const pt of p) mid.push({ x: pt[0], z: pt[1] }); time += n.e.t; len += n.e.len; }
      } else { mid.push({ x: HA.x, z: HA.z }, { x: HB.x, z: HB.z }); const d = Math.hypot(HA.x - HB.x, HA.z - HB.z); len += d; time += d / 12; }
      const path = [];
      let first = { x: a.x, z: a.z }, last = { x: b.x, z: b.z };
      if (R.inCapital(a.x, a.z) && capRoute) { const r = capRoute(a, { x: 150, z: -45 }); if (r && r.path) { r.path.forEach((p) => path.push({ x: p.x, z: p.z })); len += r.len; time += r.len / 11; } else path.push(first); path.push({ x: 150, z: -45 }); }
      else path.push(first);
      mid.forEach((p) => path.push(p));
      if (R.inCapital(b.x, b.z) && capRoute) { path.push({ x: 150, z: -45 }); const r = capRoute({ x: 150, z: -45 }, b); if (r && r.path) { r.path.forEach((p) => path.push({ x: p.x, z: p.z })); len += r.len; time += r.len / 11; } else path.push(last); }
      else path.push(last);
      for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z); if (!mid.length) { len += d; time += d / 11; } else if (i === 1 || i === path.length - 1) { len += d; time += d / 11; } }
      return { path, len, time };
    };

    /* ----- état pratique ----- */
    R.nearestRoad = (x, z) => {
      const kx = Math.floor(x / CH), kz = Math.floor(z / CH); let best = null, bd = 1e9;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const a = segIdx.get((kx + dx) + ',' + (kz + dz)); if (!a) continue;
        for (const s of a) { const vx = s.x1 - s.x0, vz = s.z1 - s.z0, l2 = vx * vx + vz * vz || 1; let t = ((x - s.x0) * vx + (z - s.z0) * vz) / l2; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(x - (s.x0 + vx * t), z - (s.z0 + vz * t)); if (d < bd) { bd = d; best = s; } }
      }
      return best ? { d: bd, seg: best } : null;
    };
    R.speedMul = (x, z) => { if (!R.on) return 1; const n = R.nearestRoad(x, z); return n && n.seg.kind === 'mot' && n.d < n.seg.w * 0.5 ? 1.9 : 1; };
    // point sûr : intersection de rue d'une ville, centre de village, sinon terre ferme
    R.snap = (x, z) => {
      if (R.inCapital(x, z)) return null;
      const c = R.cityAt(x, z, 0.8);
      if (c) { const i = Math.round((x - c.x) / PITCH), j = Math.round((z - c.z) / PITCH); return { x: c.x + i * PITCH, z: c.z + j * PITCH }; }
      for (let r = 0; r < 4000; r += 40) for (let a = 0; a < (r ? 12 : 1); a++) {
        const px = x + Math.cos(a * 0.5236) * r, pz = z + Math.sin(a * 0.5236) * r;
        if (!R.inBounds(px, pz) || R.excluded(px, pz) || R.inCapital(px, pz)) continue;
        if (hAt(px, pz) > 0.4) return { x: px, z: pz };
      }
      return null;
    };
    R.free = (x, z) => R.inBounds(x, z) && !R.excluded(x, z) && hAt(x, z) > -0.6;

    /* ----- matières ----- */
    const terrMat = new THREE_.MeshLambertMaterial({ vertexColors: true }); if (LY.Mat) LY.Mat.tard.push([terrMat, 'terrain']);
    const roadMat = new THREE_.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); if (LY.Mat) LY.Mat.apply(roadMat, 'sol'); if (LY.lueurVille) { LY.lueurVille(roadMat); LY.lueurVille(terrMat); }   // asphalte, pavés, béton
    const seaMat = new THREE_.MeshLambertMaterial({ color: 0x1f6f9a, transparent: true, opacity: 0.94 });
    const group = new THREE_.Group(); group.visible = false; scene.add(group);
    const sea = new THREE_.Mesh(new THREE_.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2), seaMat); sea.position.y = SEA_Y; sea.frustumCulled = false; sea.receiveShadow = false; group.add(sea);
    // forêts : trois essences en cartes de feuillage découpées (js/feuillage.js), vent compris
    const arbres = { geos: LY.Feuillage.foret(), mat: LY.Glb.windMat('feuille') };
    // le tri hors champ (r128) lit la sphère de la géométrie, pas celle des instances : elle couvre ici tout un quartier de forêt
    arbres.geos.forEach((g) => { g.boundingSphere = new THREE_.Sphere(new THREE_.Vector3(0, 0, 0), CH * 0.72 + 90); });

    /* ----- construction d'un morceau ----- */
    const chunks = new Map(), tmpC = new THREE_.Color();
    const C = (hex) => tmpC.set(hex).clone();
    const TC = { sand: C(0xc9a36a), dry: C(0x7c8046), grass: C(0x54702f), forest: C(0x3f5a28), rock: C(0x8a6a52), peak: C(0xd9c7b0), city: C(0x3b3029), cap: C(0x3b2a20), mud: C(0x6f5a3c) };
    function terrColor(x, z, h, slope, out) {
      const t = sm(0, 3000, rectDist(x, z, ZS));
      const f = fbm(x / 700, z / 700, 2, 12);
      if (h < 0.6) out.copy(TC.sand); else if (h < 3) out.copy(TC.sand).lerp(TC.dry, (h - 0.6) / 2.4);
      else if (f > 0.52 && h < 130 && slope < 0.6) out.copy(TC.forest).lerp(TC.grass, vnoise(x / 40, z / 40, 3) * 0.5);
      else out.copy(TC.grass).lerp(TC.dry, f * 0.55).multiplyScalar(0.84 + 0.32 * vnoise(x / 90, z / 90, 5));   // prairies : verts variés, plages plus sèches
      if (h > 120) out.lerp(TC.rock, sm(120, 220, h)); if (h > 260) out.lerp(TC.peak, sm(260, 340, h));
      if (slope > 0.55) out.lerp(TC.rock, Math.min(1, (slope - 0.55) * 2.5));
      if (h < -0.4) out.set(0x7d6a4a).lerp(TC.sand, 0.2);
      out.lerp(TC.cap, 1 - sm(0.05, 0.3, t));
      for (const c of cities) { if (c.cap) continue; const d = Math.hypot(x - c.x, z - c.z); if (d < c.r * 1.3) out.lerp(TC.city, 1 - sm(c.r * 0.85, c.r * 1.3, d)); }
      for (const v of villages) { const d = Math.hypot(x - v.x, z - v.z); if (d < 300) out.lerp(TC.mud, 0.7 * (1 - sm(120, 300, d))); }
      if (R.groundCol) R.groundCol(x, z, h, slope, out); // sol des villes au plan réel (villes-osm.js)
      return out;
    }
    function terrain(x0, z0, n, cell, skirt, grp) {
      const N = n + 3, pos = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), tc = new THREE_.Color();
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const ci = Math.max(0, Math.min(n, i - 1)), cj = Math.max(0, Math.min(n, j - 1));
        const x = x0 + ci * cell, z = z0 + cj * cell, h = hAt(x, z), e = 4 * Math.max(1, cell / 12);
        const hx = hAt(x + e, z) - hAt(x - e, z), hz = hAt(x, z + e) - hAt(x, z - e);
        const k = (j * N + i) * 3, drop = (i === 0 || j === 0 || i === N - 1 || j === N - 1) ? skirt : 0;
        pos[k] = x; pos[k + 1] = h - drop; pos[k + 2] = z;
        const nl = Math.hypot(hx, 2 * e, hz); nor[k] = -hx / nl; nor[k + 1] = 2 * e / nl; nor[k + 2] = -hz / nl;
        terrColor(x, z, h, Math.hypot(hx, hz) / (2 * e), tc); col[k] = tc.r; col[k + 1] = tc.g; col[k + 2] = tc.b;
      }
      const idx = [];
      for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
        const inner = i >= 1 && i < N - 2 && j >= 1 && j < N - 2;
        if (inner) { const mx = x0 + (i - 0.5) * cell, mz = z0 + (j - 0.5) * cell; if (mx > ZS.x0 && mx < ZS.x1 && mz > ZS.z0 && mz < ZS.z1) continue; }
        else { const mx = x0 + (Math.max(0, Math.min(n, i)) ) * cell, mz = z0 + Math.max(0, Math.min(n, j)) * cell; if (mx > ZS.x0 + 2 && mx < ZS.x1 - 2 && mz > ZS.z0 + 2 && mz < ZS.z1 - 2) continue; }
        const a = j * N + i, b = a + 1, c = a + N, d = c + 1; idx.push(a, c, b, b, c, d);
      }
      if (!idx.length) return null;
      const g = new THREE_.BufferGeometry();
      g.setAttribute('position', new THREE_.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE_.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE_.BufferAttribute(col, 3));
      g.setIndex(idx); g.computeBoundingSphere();
      const m = new THREE_.Mesh(g, terrMat); m.receiveShadow = true; m.castShadow = false; grp.add(m); return m;
    }
    function ribbon(B, s, y0, lift, col) {
      const dx = s.x1 - s.x0, dz = s.z1 - s.z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * s.w / 2, nz = dx / l * s.w / 2;
      const y1 = hAt(s.x0, s.z0), y2 = hAt(s.x1, s.z1);
      const a = [s.x0 - nx, Math.max(y1, 0.15) + lift, s.z0 - nz], b = [s.x0 + nx, Math.max(y1, 0.15) + lift, s.z0 + nz], c = [s.x1 + nx, Math.max(y2, 0.15) + lift, s.z1 + nz], d = [s.x1 - nx, Math.max(y2, 0.15) + lift, s.z1 - nz];
      B.quad(a, b, c, d, col);
    }
    function flatQuad(B, x0, z0, x1, z1, y, col) { B.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], col); }
    const ROADC = { mot: new THREE_.Color(0x2d2d2e), sec: new THREE_.Color(0x373736), st: new THREE_.Color(0x2b2b2b), av: new THREE_.Color(0x2e2e2f), side: new THREE_.Color(0x7a6650), park: new THREE_.Color(0x5f6b33) };

    /* chaussée d'un bloc : asphalte (matière « sol »), tirets d'axe et passages piétons ; les rues suivent la grille, sauf le bord extérieur ajouté si le voisin manque */
    const TIRET = C(0xd8d4c8);
    function rues(c, i, j, bl, base, lod, B) {
      const hw = (n) => (n % 4 === 0 ? 10 : 7), v = (a, b) => cityBlock(c, a, b), y = base + 0.035, ym = base + 0.05;
      const o = !v(i - 1, j), e = !v(i + 1, j), n = !v(i, j - 1), s = !v(i, j + 1);
      flatQuad(B, bl.x0 - (o ? hw(i) : 0), bl.z0 - (n ? hw(j) : 0), bl.x1 + (e ? hw(i + 1) : 0), bl.z1 + (s ? hw(j + 1) : 0), y, ROADC.st);
      if (lod) return;
      const axe = (k, a0, a1, w, vert) => { // axe k, le long de [a0, a1], demi-largeur w
        const q = (u0, v0, u1, v1) => (vert ? flatQuad(B, u0, v0, u1, v1, ym, TIRET) : flatQuad(B, v0, u0, v1, u1, ym, TIRET));
        for (let t = a0 + 6; t + 3 < a1 - 5; t += 7) q(k - 0.08, t, k + 0.08, t + 3);
        for (const p of [a0 + 1.2, a1 - 3.8]) for (let u = -w + 0.9; u < w - 0.8; u += 1.15) q(k + u, p, k + u + 0.55, p + 2.6);
      };
      axe(bl.x0, bl.z0 + hw(j), bl.z1 - hw(j + 1), hw(i), true); axe(bl.z0, bl.x0 + hw(i), bl.x1 - hw(i + 1), hw(j), false);
      if (e) axe(bl.x1, bl.z0 + hw(j), bl.z1 - hw(j + 1), hw(i + 1), true); if (s) axe(bl.z1, bl.x0 + hw(i), bl.x1 - hw(i + 1), hw(j + 1), false);
    }
    function buildCity(c, cx0, cz0, lod, B, FB, cols) {
      const pad = c.r * 1.0, x0 = Math.max(cx0, c.x - pad), x1 = Math.min(cx0 + CH, c.x + pad), z0 = Math.max(cz0, c.z - pad), z1 = Math.min(cz0 + CH, c.z + pad);
      if (x0 >= x1 || z0 >= z1) return;
      const iA = Math.floor((x0 - c.x) / PITCH) - 1, iB = Math.floor((x1 - c.x) / PITCH) + 1, jA = Math.floor((z0 - c.z) / PITCH) - 1, jB = Math.floor((z1 - c.z) / PITCH) + 1;
      const base = c.base;
      const hw = (n) => (n % 4 === 0 ? 10 : 7);
      for (let i = iA; i <= iB; i++) for (let j = jA; j <= jB; j++) {
        const bl = cityBlock(c, i, j); if (!bl) continue;
        const mx = (bl.x0 + bl.x1) / 2, mz = (bl.z0 + bl.z1) / 2; if (mx < cx0 || mx >= cx0 + CH || mz < cz0 || mz >= cz0 + CH) continue;
        const L = bl.x0 + hw(i), Rr = bl.x1 - hw(i + 1), T = bl.z0 + hw(j), Bt = bl.z1 - hw(j + 1);
        const site = siteAt(c, mx, mz), K = KINDS[site.kind];
        const hr = hash(i, j, c.id);
        const rv = LY.villes && LY.villes.reserved(c, i, j); if (rv === 'osm') continue; rues(c, i, j, bl, base, lod, B); if (rv) { flatQuad(B, L, T, Rr, Bt, base + 0.12, ROADC.side); continue; }
        if (site.kind === 'gar') { flatQuad(B, L, T, Rr, Bt, base + 0.12, ROADC.park); if (lod === 0 && cols.trees.length < 400) for (let t = 0; t < 4; t++) cols.trees.push(L + 4 + hash(i, j, t) * (Rr - L - 8), base, T + 4 + hash(j, i, t + 9) * (Bt - T - 8), 0.9 + hash(i, j, t + 4) * 0.5); continue; }
        flatQuad(B, L, T, Rr, Bt, base + 0.12, ROADC.side);
        if (lod === 1) {
          const dist = bl.d / c.r, hh = K.hMin + (K.hMax - K.hMin) * (site.kind === 'fin' ? Math.pow(1 - dist, 1.2) : hr) * (0.5 + 0.5 * hr);
          const colr = pick(rng(i * 977 + j), K.col);
          FB.box(L + 2, base, T + 2, Rr - 2, base + Math.max(4, hh), Bt - 2, colr, { top: true, topColor: 0x6c5a4a });
          continue;
        }
        const nl = site.kind === 'fin' ? 1 : K.lots === 4 ? 2 : K.lots === 2 ? 2 : 1, w = (Rr - L), d = (Bt - T);
        const nx = site.kind === 'old' ? 2 : nl, nz = site.kind === 'res' ? 1 : site.kind === 'old' ? 2 : 1;
        for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
          const lx0 = L + a * w / nx + 1.2, lx1 = L + (a + 1) * w / nx - 1.2, lz0 = T + b * d / nz + 1.2, lz1 = T + (b + 1) * d / nz - 1.2;
          const rr = hash(i * 13 + a, j * 7 + b, c.id + 5), dist = bl.d / c.r;
          let hh = K.hMin + (K.hMax - K.hMin) * (site.kind === 'fin' ? Math.max(0.1, 1 - dist * 1.1) * (0.4 + 0.6 * rr) : rr);
          if (site.kind === 'fin') hh = Math.max(hh, 18);
          hh = Math.round(hh / 3) * 3 + 2;
          const colr = new THREE_.Color(pick(rng(i * 331 + j * 17 + a), K.col)).multiplyScalar(0.9 + rr * 0.2); if (LY.villes) colr.multiply(LY.villes.tint(c, site.kind));
          FB.box(lx0, base + 0.12, lz0, lx1, base + hh, lz1, colr, { facade: true, cell: 24, ou: rr, ov: rr * 3, topColor: 0x5e4c3e });
          cols.list.push({ x0: lx0, x1: lx1, y0: base, y1: base + hh, z0: lz0, z1: lz1, on: true, tag: 'region' });
          if (LY.villes) LY.villes.lot(c, site.kind, lx0, lx1, lz0, lz1, base + hh, rr, FB);
        }
      }
    }
    function buildVillage(v, cx0, cz0, lod, FB, cols) {
      if (lod !== 0) { const r = rng(v.id); if (v.x >= cx0 && v.x < cx0 + CH && v.z >= cz0 && v.z < cz0 + CH) FB.box(v.x - v.r * 0.4, v.base, v.z - v.r * 0.3, v.x + v.r * 0.4, v.base + 5, v.z + v.r * 0.3, 0xcaa27a, {}); void r; return; }
      const r = rng(v.id * 5 + 1), n = 12 + Math.floor(r() * 10);
      for (let k = 0; k < n; k++) {
        const gx = Math.round((r() - 0.5) * 2 * v.r / 26) * 26, gz = Math.round((r() - 0.5) * 2 * v.r / 26) * 26;
        if (Math.hypot(gx, gz) > v.r) continue; if (Math.abs(gx) < 6 && Math.abs(gz) < 6 && k) continue;
        const x = v.x + gx, z = v.z + gz; if (x < cx0 || x >= cx0 + CH || z < cz0 || z >= cz0 + CH) continue;
        const w = 7 + r() * 5, d = 6 + r() * 5, hh = 3.4 + r() * 2.2, col = pick(r, ['#e0c9a5', '#d8b890', '#cfa57f', '#e8d2b0']);
        FB.box(x - w / 2, v.base, z - d / 2, x + w / 2, v.base + hh, z + d / 2, col, { facade: true, cell: 12, ou: r(), ov: 0.1 });
        FB.gable(x - w / 2, z - d / 2, x + w / 2, z + d / 2, v.base + hh, 2.4, pick(r, ['#9c4a30', '#a85a38', '#8a4630']));
        cols.list.push({ x0: x - w / 2, x1: x + w / 2, y0: v.base, y1: v.base + hh, z0: z - d / 2, z1: z + d / 2, on: true, tag: 'region' });
      }
    }
    function buildChunk(cx, cz, lod) {
      const key = cx + ',' + cz, x0 = cx * CH, z0 = cz * CH, grp = new THREE_.Group();
      const B = new LY.Builder(), FB = new LY.Builder(), cols = { list: [], trees: [] };
      const exc = EXC.some((E) => x0 < E.x1 && x0 + CH > E.x0 && z0 < E.z1 && z0 + CH > E.z0);
      const inZs = x0 >= ZS.x0 && x0 + CH <= ZS.x1 && z0 >= ZS.z0 && z0 + CH <= ZS.z1;
      if (!exc) {
        if (!inZs) terrain(x0, z0, lod === 0 ? 32 : 8, lod === 0 ? CH / 32 : CH / 8, lod === 0 ? 2 : 10, grp);
        // routes
        const segs = segIdx.get(key);
        if (segs) for (const s of segs) ribbon(B, s, 0, lod === 0 ? 0.28 : 1.1, ROADC[s.kind]);
        if (!inZs) {
          for (const c of cities) { if (c.cap) continue; if (Math.abs(c.x - (x0 + CH / 2)) < c.r + CH && Math.abs(c.z - (z0 + CH / 2)) < c.r + CH) buildCity(c, x0, z0, lod, B, FB, cols); }
          if (LY.villes) LY.villes.chunk(R, x0, z0, CH, lod, B, FB, cols);
          for (const v of villages) if (Math.abs(v.x - (x0 + CH / 2)) < v.r + CH && Math.abs(v.z - (z0 + CH / 2)) < v.r + CH) buildVillage(v, x0, z0, lod, FB, cols);
          if (lod === 0) {
            // arbres : forêts hors villes, routes et rivages
            const tr = cols.trees, step = LY.gfx && LY.gfx.level === 'bas' ? 26 : 18;
            for (let gx = 0; gx < CH && tr.length < 1000; gx += step) for (let gz = 0; gz < CH; gz += step) {
              const x = x0 + gx + hash(gx, gz, cx * 31 + cz) * step, z = z0 + gz + hash(gz, gx, cz * 17 + cx) * step;
              if (fbm(x / 700, z / 700, 2, 12) < 0.5) continue;
              const h = hAt(x, z); if (h < 1.2 || h > 140) continue;
              if (R.cityAt(x, z, 1.15) || R.villageAt(x, z) || (R.inFlat && R.inFlat(x, z))) continue;
              const nr = R.nearestRoad(x, z); if (nr && nr.d < 14) continue;
              tr.push(x, h, z, 0.8 + hash(gx, gz, 4) * 0.7);
            }
          }
        }
      }
      if (B.p.length) { const m = B.mesh(roadMat); m.receiveShadow = true; grp.add(m); }
      if (FB.p.length) { const m = FB.mesh(W.facadeMat); m.receiveShadow = true; m.castShadow = false; grp.add(m); }
      const ch = { key, cx, cz, lod, grp, cols: [] };
      if (cols.trees.length) {
        const nt = cols.trees.length / 4, M = new THREE_.Matrix4(), T = cols.trees, E = arbres.geos.map(() => []);
        // essence par bosquet (bruit large) et altitude : conifères en hauteur, feuillus en plaine, pins près de la mer
        for (let k = 0; k < nt; k++) { const x = T[k * 4], h = T[k * 4 + 1], z = T[k * 4 + 2], u = fbm(x / 160, z / 160, 2, 31) + (hash(k, cx, cz) - 0.5) * 0.3 + (h - 30) / 260; E[u > 0.58 ? 0 : h < 14 && u < 0.4 ? 2 : 1].push(k); }
        E.forEach((L, e) => { if (!L.length) return; const n = L.length, im = new THREE_.InstancedMesh(arbres.geos[e], arbres.mat, n), X = x0 + CH / 2, Y = T[L[0] * 4 + 1], Z = z0 + CH / 2; im.position.set(X, Y, Z);
        for (let i = 0; i < n; i++) { const k = L[i], s = T[k * 4 + 3], sy = s * (0.85 + hash(k, cz, cx) * 0.35), a = hash(k, 7, cx) * 6.28, c = Math.cos(a) * s, d = Math.sin(a) * s; M.set(c, 0, d, T[k * 4] - X, 0, sy, 0, T[k * 4 + 1] - Y, -d, 0, c, T[k * 4 + 2] - Z, 0, 0, 0, 1); im.setMatrixAt(i, M); }
        im.instanceMatrix.needsUpdate = true; im.frustumCulled = true; grp.add(im); });
      }
      grp.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.matrixAutoUpdate = false; o.updateMatrix(); } });
      group.add(grp);
      for (const b of cols.list) { ch.cols.push(W.addCollider(b)); }
      chunks.set(key, ch); return ch;
    }
    function dropChunk(ch) {
      group.remove(ch.grp);
      ch.grp.traverse((o) => { if (o.geometry && !arbres.geos.includes(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose && o.dispose(); });
      for (const b of ch.cols) W.removeCollider(b);
      chunks.delete(ch.key);
    }

    /* ----- gestion de la zone chargée ----- */
    let lastKey = '', frame = 0;
    const ringL0 = () => (LY.gfx && (LY.gfx.level === 'haut' || LY.gfx.level === 'ultra') ? 2 : 1);
    const ringL1 = () => Math.max(2, Math.min(4, Math.ceil(((LY.gfx && LY.gfx.far) || 650) / CH)));
    function want(px, pz) {
      const kx = Math.floor(px / CH), kz = Math.floor(pz / CH), A = ringL0(), Bn = ringL1(), out = [];
      for (let dz = -Bn; dz <= Bn; dz++) for (let dx = -Bn; dx <= Bn; dx++) {
        const r = Math.max(Math.abs(dx), Math.abs(dz)); out.push({ cx: kx + dx, cz: kz + dz, lod: r <= A ? 0 : 1, r });
      }
      return out.sort((p, q) => p.r - q.r);
    }
    R.update = function (px, pz, dt, run) {
      const vis = !!run; if (group.visible !== vis) group.visible = vis;
      R.on = vis; if (!vis) return;
      sea.position.x = Math.round(px / 400) * 400; sea.position.z = Math.round(pz / 400) * 400;
      const w = want(px, pz), Bn = ringL1() + 1, kx = Math.floor(px / CH), kz = Math.floor(pz / CH);
      let built = 0;
      for (const t of w) {
        const key = t.cx + ',' + t.cz, ch = chunks.get(key);
        if (ch && ch.lod === t.lod) continue;
        if (built >= 1) continue;
        if (ch) dropChunk(ch);
        if (!R.inBounds(t.cx * CH, t.cz * CH)) continue;
        buildChunk(t.cx, t.cz, t.lod); built++;
      }
      if (++frame % 30 === 0) for (const ch of [...chunks.values()]) if (Math.max(Math.abs(ch.cx - kx), Math.abs(ch.cz - kz)) > Bn) dropChunk(ch);
    };
    R.ensure = function (x, z) { // charge tout de suite les environs (téléportation)
      group.visible = true; R.on = true;
      for (const t of want(x, z)) { if (t.r > ringL0() + 1) break; const ch = chunks.get(t.cx + ',' + t.cz); if (ch && ch.lod === t.lod) continue; if (ch) dropChunk(ch); if (R.inBounds(t.cx * CH, t.cz * CH)) buildChunk(t.cx, t.cz, t.lod); }
      for (const ch of [...chunks.values()]) if (Math.max(Math.abs(ch.cx - Math.floor(x / CH)), Math.abs(ch.cz - Math.floor(z / CH))) > ringL1() + 1) dropChunk(ch);
    };
    R.chunkCount = () => chunks.size;
    R.rebuild = () => { for (const ch of [...chunks.values()]) dropChunk(ch); }; // plan d'une ville remplacé (villes-osm.js)

    /* ----- minimap locale ----- */
    const lm = document.createElement('canvas'); lm.width = lm.height = 768; const lg = lm.getContext('2d');
    let lcx = 1e9, lcz = 1e9, lmN = -1;
    const hex = (c) => '#' + c.getHexString();
    // plan de ville façon carte réelle : sol urbain irrégulier, parcs verts, rues blanches bordées (grille réelle des rues)
    function cityPaint(g, c, X, Z, s, vx0, vz0, vx1, vz1) {
      if (c.osm && LY.osm && LY.osm[c.parody] && LY.paintOSM) return;   // plan réel : carte-ville.js
      const MC = LY.mapCol, path = () => { g.beginPath(); for (let k = 0; k <= 48; k++) { const a = k / 48 * 6.2832, rr = c.r * (0.72 + 0.15 * vnoise(Math.cos(a) * 2 + c.x * 0.01, Math.sin(a) * 2, 3)); g.lineTo(X(c.x + Math.cos(a) * rr), Z(c.z + Math.sin(a) * rr)); } };
      g.fillStyle = MC.urban; path(); g.fill();
      for (const q of c.sites) if (q.kind === 'gar') { g.fillStyle = MC.park; g.beginPath(); g.arc(X(q.x), Z(q.z), PITCH * 1.6 * s, 0, 6.2832); g.fill(); }
      if (PITCH * s < 3) return;
      g.save(); path(); g.clip(); g.lineCap = 'butt';
      const iA = Math.ceil((Math.max(vx0, c.x - c.r) - c.x) / PITCH), iB = Math.floor((Math.min(vx1, c.x + c.r) - c.x) / PITCH), jA = Math.ceil((Math.max(vz0, c.z - c.r) - c.z) / PITCH), jB = Math.floor((Math.min(vz1, c.z + c.r) - c.z) / PITCH);
      const zA = Z(Math.max(vz0, c.z - c.r)), zB = Z(Math.min(vz1, c.z + c.r)), xA = X(Math.max(vx0, c.x - c.r)), xB = X(Math.min(vx1, c.x + c.r));
      for (const pass of [0, 1]) {
        for (let i = iA; i <= iB; i++) { const w = (i % 4 === 0 ? 20 : 14) * s; g.strokeStyle = pass ? MC.road : MC.roadEdge; g.lineWidth = Math.max(1, w + (pass ? 0 : 2)); const x = X(c.x + i * PITCH); g.beginPath(); g.moveTo(x, zA); g.lineTo(x, zB); g.stroke(); }
        for (let j = jA; j <= jB; j++) { const w = (j % 4 === 0 ? 20 : 14) * s; g.strokeStyle = pass ? MC.road : MC.roadEdge; g.lineWidth = Math.max(1, w + (pass ? 0 : 2)); const z = Z(c.z + j * PITCH); g.beginPath(); g.moveTo(xA, z); g.lineTo(xB, z); g.stroke(); }
      }
      g.restore();
    }
    R.localMap = function (px, pz) {
      if (Math.hypot(px - lcx, pz - lcz) > 50 || R.chunkCount() !== lmN) {
        lcx = px; lcz = pz; const S = 768, half = S / 4; // 2 px par mètre → 192 m de demi-côté
        const MC = LY.mapCol; lg.fillStyle = MC.land; lg.fillRect(0, 0, S, S);
        const tc = new THREE_.Color(); const cs = 4;
        for (let j = -half; j < half; j += cs) for (let i = -half; i < half; i += cs) {
          const x = px + i, z = pz + j; if (R.inCapital(x, z)) continue; const h = hAt(x, z);
          if (h < -0.6) lg.fillStyle = h < -6 ? MC.deep : MC.water; else { terrColor(x, z, h, 0.1, tc); tc.lerp(MC.landC, 0.6); lg.fillStyle = hex(tc); }
          lg.fillRect((i + half) * 2, (j + half) * 2, cs * 2 + 1, cs * 2 + 1);
        }
        const X = (x) => (x - px + half) * 2, Z = (z) => (z - pz + half) * 2;
        for (const c of cities) { // sol urbain (disque irrégulier, pas de pâtés carrés) puis parcs réels du site
          if (c.cap || Math.hypot(c.x - px, c.z - pz) > c.r + 400) continue;
          cityPaint(lg, c, X, Z, 2, px - half, pz - half, px + half, pz + half);
        }
        for (const v of villages) if (Math.hypot(v.x - px, v.z - pz) < v.r + 300) { lg.fillStyle = MC.urban; lg.beginPath(); lg.arc(X(v.x), Z(v.z), v.r * 0.8 * 2, 0, 6.2832); lg.fill(); }
        if (LY.paintOSM) LY.paintOSM(lg, X, Z, 2, px - half, pz - half, px + half, pz + half);
        const segsNear = (cb) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = segIdx.get((Math.floor(px / CH) + a) + ',' + (Math.floor(pz / CH) + b)); if (l) l.forEach(cb); } };
        lg.lineCap = 'round';
        for (const pass of [0, 1]) segsNear((s) => { const mot = s.kind === 'mot'; lg.strokeStyle = pass ? (mot ? MC.mot : MC.road) : MC.roadEdge; lg.lineWidth = s.w * 2 + (pass ? 0 : 2); lg.beginPath(); lg.moveTo(X(s.x0), Z(s.z0)); lg.lineTo(X(s.x1), Z(s.z1)); lg.stroke(); });
        LY.paintBuilt(lg, X, Z, 2, px - half, pz - half, px + half, pz + half); // bâti réellement chargé (emprises des colliders)
        lmN = R.chunkCount();
      }
      return { c: lm, X: (x) => (x - lcx + 192) * 2, Z: (z) => (z - lcz + 192) * 2 };
    };

    /* ----- grande carte : dessin ----- */
    let rast = null, det = null;
    function rasterGlobal() {
      const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), tc = new THREE_.Color(), span = 2 * RADIUS * 1.02 / N;
      const x0 = CX0 - RADIUS * 1.02, z0 = CZ0 - RADIUS * 1.02;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = x0 + (i + 0.5) * span, z = z0 + (j + 0.5) * span, h = h0(x, z); let r, gg, b;
        if (Math.hypot(x - CX0, z - CZ0) > RADIUS || h < -0.6) { const k = Math.max(0.55, 1 + Math.min(0, h) / 80); r = 93 * k; gg = 156 * k; b = 207 * k; }
        else { terrColor(x, z, h, 0.1, tc); tc.lerp(LY.mapCol.landC, 0.6); const sh = 0.85 + (h0(x - span, z - span) - h) * 0.004 * -1; r = tc.r * 255 * sh; gg = tc.g * 255 * sh; b = tc.b * 255 * sh; }
        const k = (j * N + i) * 4; im.data[k] = r; im.data[k + 1] = gg; im.data[k + 2] = b; im.data[k + 3] = 255;
      }
      g.putImageData(im, 0, 0); return { c, x0, z0, span: span * N };
    }
    function rasterDetail(cx, cz, ext) {
      const N = 160, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), tc = new THREE_.Color(), span = ext / N, x0 = cx - ext / 2, z0 = cz - ext / 2;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = x0 + (i + 0.5) * span, z = z0 + (j + 0.5) * span; let r, gg, b;
        if (R.inCapital(x, z)) { const hh = LY.capMapPx ? LY.capMapPx(x, z) : null; if (hh) { r = hh[0]; gg = hh[1]; b = hh[2]; } else if (z > 62) { const k = Math.max(0.55, 1 + Math.min(0, h0(x, z)) / 80); r = 93 * k; gg = 156 * k; b = 207 * k; } else { terrColor(x, z, Math.max(1, h0(x, z)), 0.1, tc); tc.lerp(LY.mapCol.landC, 0.6); r = tc.r * 255; gg = tc.g * 255; b = tc.b * 255; } }
        else { const h = hAt(x, z); if (h < -0.6) { const k = Math.max(0.55, 1 + h / 80); r = 93 * k; gg = 156 * k; b = 207 * k; } else { terrColor(x, z, h, 0.1, tc); tc.lerp(LY.mapCol.landC, 0.6); r = tc.r * 255; gg = tc.g * 255; b = tc.b * 255; } }
        const k = (j * N + i) * 4; im.data[k] = r; im.data[k + 1] = gg; im.data[k + 2] = b; im.data[k + 3] = 255;
      }
      g.putImageData(im, 0, 0); return { c, x0, z0, span: ext, cx, cz, ext };
    }
    R.drawMap = function (g, cx, cz, sc, Wd, Ht, dpr, hooks) {
      // g : contexte déjà en pixels CSS ; hooks.toS(x,z) → [sx,sy]
      if (!rast) rast = rasterGlobal();
      const toS = (x, z) => [(x - cx) * sc + Wd / 2, (z - cz) * sc + Ht / 2];
      g.fillStyle = '#5d9ccf'; g.fillRect(0, 0, Wd, Ht);
      const vx0 = cx - Wd / 2 / sc, vx1 = cx + Wd / 2 / sc, vz0 = cz - Ht / 2 / sc, vz1 = cz + Ht / 2 / sc;
      g.imageSmoothingEnabled = true;
      if (sc < 0.02) { const [sx, sy] = toS(rast.x0, rast.z0); g.drawImage(rast.c, sx, sy, rast.span * sc, rast.span * sc); }
      else {
        const ext = Math.max(vx1 - vx0, vz1 - vz0) * 1.4;
        if (!det || ext > det.ext * 1.2 || ext < det.ext * 0.55 || Math.abs(det.cx - cx) > det.ext * 0.18 || Math.abs(det.cz - cz) > det.ext * 0.18) det = rasterDetail(cx, cz, ext);
        const [sx, sy] = toS(det.x0, det.z0); g.drawImage(det.c, sx, sy, det.span * sc, det.span * sc);
      }
      // routes
      const roadsVis = sc > 0.004;
      if (roadsVis) {
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (const e of edges) {
          g.strokeStyle = e.kind === 'mot' ? '#f7c873' : '#f2efe9'; g.lineWidth = Math.max(e.kind === 'mot' ? 1.6 : 1, (e.kind === 'mot' ? 13 : 7) * sc);
          g.beginPath(); let started = false;
          for (const p of e.pts) { if (p[0] < vx0 - 3000 || p[0] > vx1 + 3000 || p[1] < vz0 - 3000 || p[1] > vz1 + 3000) { started = false; continue; } const [x, y] = toS(p[0], p[1]); if (!started) { g.moveTo(x, y); started = true; } else g.lineTo(x, y); }
          g.stroke();
        }
        // sortie est de la capitale
        if (HOME) { g.strokeStyle = '#f7c873'; g.lineWidth = Math.max(1.6, 11 * sc); g.beginPath(); { const a = toS(150, -45), b = toS(1300, -45); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke(); }
      }
      // villes : quartiers (zoom moyen) puis rues (zoom fort)
      for (const c of cities) {
        if (c.cap) continue;
        if (c.x + c.r < vx0 || c.x - c.r > vx1 || c.z + c.r < vz0 || c.z - c.r > vz1) continue;
        const [sx, sy] = toS(c.x, c.z), rr = c.r * sc;
        if (sc > 0.02) {
          // fond de ville
          cityPaint(g, c, (x) => toS(x, 0)[0], (z) => toS(0, z)[1], sc, vx0, vz0, vx1, vz1);
        }
      }
      if (LY.paintOSM && sc > 0.02) LY.paintOSM(g, (x) => toS(x, 0)[0], (z) => toS(0, z)[1], sc, vx0, vz0, vx1, vz1);
      if (sc > 0.25) LY.paintBuilt(g, (x) => toS(x, 0)[0], (z) => toS(0, z)[1], sc, vx0, vz0, vx1, vz1); // bâti réel chargé, pas de pâtés carrés
      for (const v of villages) {
        if (v.x < vx0 - 500 || v.x > vx1 + 500 || v.z < vz0 - 500 || v.z > vz1 + 500) continue;
        const [sx, sy] = toS(v.x, v.z); if (sc > 0.015) { g.fillStyle = 'rgba(228,221,210,.9)'; g.beginPath(); g.arc(sx, sy, Math.max(3, v.r * sc * 0.8), 0, 6.2832); g.fill(); }
        else { g.fillStyle = '#cfc3b4'; g.beginPath(); g.arc(sx, sy, 1.8, 0, 6.2832); g.fill(); }
      }
      // libellés
      const lab = (t, x, y, size, col) => { g.font = '600 ' + size + 'px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(26,15,10,.85)'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
      for (const c of cities) {
        const [sx, sy] = toS(c.x, c.cap ? -60 : c.z);
        if (sx < -80 || sx > Wd + 80 || sy < -40 || sy > Ht + 40) continue;
        if (c.cap) { if (sc < 0.35) { g.fillStyle = '#ffc86b'; g.beginPath(); g.arc(sx, sy, 5, 0, 6.2832); g.fill(); lab('Solène', sx, sy - 14, 14, '#fff3dd'); } continue; }
        if (sc < 0.4) { g.fillStyle = '#ffc86b'; g.strokeStyle = '#1a0f0a'; g.lineWidth = 1.5; g.beginPath(); g.arc(sx, sy, c.size + 3, 0, 6.2832); g.fill(); g.stroke(); lab(c.name, sx, sy - 12 - c.size, c.size > 2 ? 15 : 13, '#fff3dd'); }
        if (sc > 0.02) for (const s of c.sites) { const [qx, qy] = toS(s.x, s.z); if (qx > -100 && qx < Wd + 100 && qy > -20 && qy < Ht + 20 && sc > (c.size > 2 ? 0.03 : 0.045)) lab(s.name, qx, qy, 11, '#f6dcb4'); }
      }
      if (sc > 0.02 && sc < 0.4) for (const v of villages) { const [sx, sy] = toS(v.x, v.z); if (sx > -60 && sx < Wd + 60 && sy > -20 && sy < Ht + 20) lab(v.name, sx, sy - 9, 10, '#e8d2b0'); }
      // noms de rues aux forts zooms
      if (sc > 0.9) {
        for (const c of cities) {
          if (c.cap || Math.hypot(c.x - cx, c.z - cz) > c.r * 1.1) continue;
          if (c.osm && LY.osm && LY.osm[c.parody] && LY.nomsOSM) { LY.nomsOSM(g, LY.osm[c.parody], toS, sc, Wd, Ht); continue; }
          const iA = Math.floor((vx0 - c.x) / PITCH), iB = Math.floor((vx1 - c.x) / PITCH) + 1, jA = Math.floor((vz0 - c.z) / PITCH), jB = Math.floor((vz1 - c.z) / PITCH) + 1;
          for (let i = iA; i <= iB; i++) { const [x] = toS(c.x + i * PITCH, 0); if (x < 0 || x > Wd) continue; g.save(); g.translate(x, Ht / 2); g.rotate(-Math.PI / 2); lab(streetName(c, 0, i, i % 4 === 0 ? true : undefined), 0, 0, 10, '#e8d2b0'); g.restore(); }
          for (let j = jA; j <= jB; j++) { const [, y] = toS(0, c.z + j * PITCH); if (y < 0 || y > Ht) continue; lab(streetName(c, 1, j, j % 4 === 0 ? true : undefined), Wd / 2, y, 10, '#e8d2b0'); }
        }
      }
      // limite de la région
      g.strokeStyle = 'rgba(255,200,107,.35)'; g.lineWidth = 1.5; g.setLineDash([8, 8]); { const [sx, sy] = toS(CX0, CZ0); g.beginPath(); g.arc(sx, sy, RADIUS * sc, 0, 6.2832); g.stroke(); } g.setLineDash([]);
      void hooks;
    };

    R.unload = () => { for (const ch of [...chunks.values()]) dropChunk(ch); group.visible = false; R.on = false; R.active = false; };
    R.setActive = (a) => { R.active = !!a; if (!a) { group.visible = false; R.on = false; } };
    R.init = () => { if (R.ready) return; R.ready = true; const t0 = performance.now(); buildRoads(); R.initMs = performance.now() - t0; };
    R.names = { cities: () => cities.map((c) => c.name), districts: (c) => c.sites.map((s) => s.name) };
    R.sea = sea; R.terrMat = terrMat; R.PITCH = PITCH; R.RADIUS = RADIUS; R.CENTER = { x: CX0, z: CZ0 }; R.SEA_Y = SEA_Y; R.edges = edges; R.hubs = hubs; R.segIdx = segIdx; R.chunks = chunks;
    return R;
  };
})();
