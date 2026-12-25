/* LY10 — Solène, premier quartier : le port au coucher du soleil. */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  const C = LY.C, rr = LY.rr, pick = LY.pick, rand = LY.rand;

  const XS = [-135, -90, -45, 0, 45, 90, 135];
  const ZS = [-135, -90, -45, 0, 40];
  const RW = 5, WALK = 3, QUAY_Z = 62, WATER_Y = -1.3;
  LY.SUN_DIR = new THREE.Vector3(-0.5, 0.13, 0.86).normalize();
  LY.FOG = new THREE.Color(0xc9c6c0);

  LY.buildWorld = function (scene, quality) {
    const ico = new THREE.IcosahedronGeometry(1, 0), icoL = (() => {   // massif feuillu : sphère fine bosselée (bruit radial cohérent), pas une boule à facettes
      const g = new THREE.IcosahedronGeometry(1, LY.gfx && LY.gfx.lod >= 2 ? 3 : 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.09 * Math.sin(x * 7.1 + y * 3.3) * Math.cos(z * 6.3 - x * 2.1) + 0.05 * Math.sin(y * 13 + z * 11); p.setXYZ(i, x * k, y * k, z * k); }
      g.computeVertexNormals(); const n = g.attributes.normal;   // normales lissées (sphère) : éclairage doux
      for (let i = 0; i < n.count; i++) { const v3 = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).normalize(); n.setXYZ(i, v3.x, v3.y, v3.z); }
      { const o = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)), y = p.getY(i) / l; o[i] = (0.62 + (l - 0.86) * 1.9) * (0.82 + 0.25 * y) * (0.9 + 0.1 * Math.sin(p.getX(i) * 23 + p.getZ(i) * 17)); } g.setAttribute('ombre', new THREE.BufferAttribute(o, 1)); } g.userData.lisse = true; return g; })(), cyl = new THREE.CylinderGeometry(0.12, 0.16, 1, 6);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
    const W = {
      colliders: [], interactions: [], rooms: [], doors: [], footprints: [], updaters: [], residents: [],
      bounds: { x0: -150, x1: 150, z0: -150, z1: 115 }, waterY: WATER_Y, quayZ: QUAY_Z
    };
    const inZone = (z, x, y) => x > z[0] && x < z[2] && y > z[1] && y < z[3];
    const HANG = [0xc94f2c, 0xe8a25a, 0xf4e2c8, 0x7a2a4a, 0xb8473a, 0x5a3a26, 0x8a5a2a, 0x5a6a2a, 0xffc86b, 0x2a1a16];
    const plain = new LY.Builder(), facade = new LY.Builder(), glow = new LY.Builder();
    const lampPos = [];
    // Repli : formes simples (arbres, bancs, voitures, lampadaires) dans leurs propres maillages, masqués si les modèles GLB sont chargés.
    const fbP = new LY.Builder(), fbG = new LY.Builder(), fbF = new LY.Builder(), fbFG = new LY.Builder(), GL = { trees: [], palms: [], benches: [], cars: [], fountains: [] };

    function collider(x0, y0, z0, x1, y1, z1, tag) {
      const b = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0, y1, z0: Math.min(z0, z1), z1: Math.max(z0, z1), on: true, tag };
      W.colliders.push(b); return b;
    }
    function solidBox(x0, y0, z0, x1, y1, z1, col, opts) { plain.box(x0, y0, z0, x1, y1, z1, col, opts); return collider(x0, y0, z0, x1, y1, z1); }

    /* ---------- Ciel ---------- */
    // Ciel volumétrique (générique : Solène, toutes les villes, Ylmara) : cumulus fbm projetés sur une
    // couche plane, ombrés par échantillonnage décalé vers le soleil (auto-ombre), liseré argenté,
    // halo solaire et rayons dans les trouées. Octaves selon LY.gfx (uOct), orage = uDark, éclair = uFlash.
    const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uSun: { value: LY.SUN_DIR }, uT: { value: 0 },
        uZen: { value: new THREE.Vector3(0.20, 0.07, 0.16) }, uMid: { value: new THREE.Vector3(0.78, 0.33, 0.36) },
        uHor: { value: new THREE.Vector3(0.96, 0.62, 0.36) }, uLow: { value: new THREE.Vector3(0.85, 0.54, 0.35) },
        uGlow: { value: new THREE.Vector3(1, 0.62, 0.3) }, uDisc: { value: new THREE.Vector3(1, 0.93, 0.75) },
        uCloud: { value: new THREE.Vector3(1, 0.55, 0.42) }, uCov: { value: 0 }, uStars: { value: 0 }, uSunK: { value: 1 },
        uDark: { value: 0 }, uFlash: { value: 0 }, uFlashP: { value: new THREE.Vector2(0.3, 0.2) }, uOct: { value: 4 }, uNight: { value: 0 }
      },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: [
        'uniform vec3 uSun, uZen, uMid, uHor, uLow, uGlow, uDisc, uCloud; uniform float uT, uCov, uStars, uSunK, uDark, uFlash, uOct, uNight; uniform vec2 uFlashP; varying vec3 vD;',
        'float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
        'float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x), mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x), f.y); }',
        'float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<6;i++){ if(float(i)>=uOct) break; v+=a*ns(p); p=p*2.07+vec2(1.7,9.2); a*=.5; } return v; }',
        'float dens(vec2 p, float thr){ float b = fbm(p*0.35); float d = fbm(p + vec2(b*1.6, b)); return smoothstep(thr, thr+0.17, d*0.75 + b*0.45); }',
        'void main(){ vec3 d = normalize(vD); float h = d.y;',
        ' vec3 c = h > 0. ? mix(uHor, uMid, smoothstep(0.0,0.13,h)) : mix(uLow, uHor, smoothstep(-0.16,-0.035,h));',
        ' c = mix(c, uZen, smoothstep(0.1,0.6,h));',
        ' float st = fract(sin(dot(floor(d*180.), vec3(12.9898,78.233,37.719)))*43758.5453);',
        ' c += vec3(1.,0.88,0.7)*step(0.9975,st)*uStars*smoothstep(0.08,0.35,h)*(0.6+0.4*sin(uT*3.+st*90.));',
        ' float s = max(dot(d,uSun),0.);',
        ' float cov = clamp(uCov,0.,1.);',
        ' c += (uGlow*(pow(s,4.)*0.2 + pow(s,12.)*0.35) + vec3(1.,0.8,0.5)*pow(s,80.)*0.7)*uSunK*(1.-cov*0.85);',
        ' c *= mix(1., 0.8, smoothstep(0.72, 1.05, dot(c, vec3(0.3,0.5,0.2))));',
' c = mix(c, uDisc, smoothstep(0.9993,0.9997,s)*(1.-cov*0.95));',
        // couche de cumulus : projection plane (horizon = loin), vent lent
        ' float hc = max(h, 0.0); vec2 uv = d.xz/(hc+0.18)*3.0 + vec2(uT*0.012, uT*0.005);',
        ' float thr = mix(0.5, 0.14, cov);',
        ' float cd = dens(uv, thr);',
        ' vec2 sd = normalize(uSun.xz+1e-4)*0.22; float sh = dens(uv + sd, thr) * 0.6 + dens(uv + sd*2.2, thr) * 0.4;',
        ' float lit = clamp(1. - sh*1.1, 0., 1.);',
        ' vec3 cTop = uCloud*mix(1.4, 0.55, uDark) + uGlow*0.25*uSunK*(1.-uDark);',
        ' vec3 cSh = mix(uCloud*0.8, uLow*0.95, 0.3)*mix(1., 0.32, uDark);',
        ' vec3 cc = mix(cSh, cTop, lit);',
        ' cc += uDisc*pow(s,10.)*(1.-cd)*2.2*uSunK*(1.-uDark);',  // liseré argenté autour du soleil
        ' float base = smoothstep(0.55, 1., cd); cc *= mix(1., 0.72, base*(0.2+uDark*0.8));',  // ventres sombres
        ' float far = smoothstep(0.0, 0.16, h); cd *= far; cc = mix(uHor*0.9, cc, smoothstep(0.0,0.3,h));',
        ' float fl = uFlash * (0.35 + 0.65*exp(-6.*length(d.xz/(hc+0.3) - uFlashP)));',
        ' cc += vec3(1.,0.86,0.7)*fl*(0.5+cd)*0.7;',
        ' c = mix(c, cc, clamp(cd*(0.92+cov*0.08),0.,1.));',
        // voile d'orage / pluie (nuages bas uniformes, sombres)
        ' float veil = clamp(uDark*1.1, 0., 1.) * smoothstep(-0.05, 0.12, h); float vn = fbm(uv*0.6+uT*0.01), vn2 = fbm(uv*1.9-vec2(uT*0.025,uT*0.008));',
        ' float vm = smoothstep(0.2, 0.8, vn*0.75 + vn2*0.45 - h*0.55 + 0.05);',  // masses sombres et déchirures plus claires
        ' vec3 vc = mix(uCloud*0.2, uHor*0.8, vm) * (0.85 + 0.3*vn2) + vec3(1.,0.86,0.7)*fl*(0.25+0.5*vm);',
        ' c = mix(c, vc, veil*0.9);',
        // rayons de lumière dans les trouées (jour)
        ' float ang = atan(d.x - uSun.x, d.z - uSun.z); float rays = ns(vec2(ang*14., uT*0.03))*ns(vec2(ang*31., 3.));',
        ' c += uGlow*rays*pow(s,3.)*0.28*(1.-cd)*uSunK*(1.-cov)*(1.-uNight)*smoothstep(-0.02,0.1,h);',
        ' gl_FragColor = vec4(c,1.); }'
      ].join('\n')
    }));
    sky.renderOrder = -1; sky.frustumCulled = false;
    scene.add(sky); W.sky = sky;

    /* ---------- Sol, routes ---------- */
    plain.quad([-1200, 0, QUAY_Z], [1200, 0, QUAY_Z], [1200, 0, -1200], [-1200, 0, -1200], new THREE.Color(0x35342f));
    // Bande d'asphalte (zone urbaine)
    plain.quad([-150, 0.01, 42], [150, 0.01, 42], [150, 0.01, -150], [-150, 0.01, -150], new THREE.Color(C.road));
    const mark = new THREE.Color(0xe9cf9e);
    for (const x of XS) for (let z = -148; z < 40; z += 6) {
      if (ZS.some((zz) => Math.abs(z + 1.5 - zz) < RW + 1)) continue;
      plain.box(x - 0.08, 0.01, z, x + 0.08, 0.025, z + 3, mark, {});
    }
    for (const z of ZS) for (let x = -148; x < 148; x += 6) {
      if (XS.some((xx) => Math.abs(x + 1.5 - xx) < RW + 1)) continue;
      plain.box(x, 0.01, z - 0.08, x + 3, 0.025, z + 0.08, mark, {});
    }
    // Passages piétons
    for (const x of XS) for (const z of ZS) {
      for (let i = -4; i <= 4; i += 1.2) {
        plain.box(x + i - 0.3, 0.01, z - RW - 1.6, x + i + 0.3, 0.025, z - RW - 0.2, mark, {});
        plain.box(x - RW - 1.6, 0.01, z + i - 0.3, x - RW - 0.2, 0.025, z + i + 0.3, mark, {});
      }
    }

    /* ---------- Îlots, bâtiments ---------- */
    // portes décoratives fermées (déclarées tôt : les façades les contournent)
    const closedDoors = [
      [-45 + RW + WALK, -20, 'x', 'Superette Ambre — fermée pour l’instant'],
      [45 - RW - WALK, -62, 'x', 'Garage Morel — revenez demain'],
      [62, -45 + RW + WALK, 'z', 'Bureau Exode — accès réservé'],
      [-70, 0 + RW + WALK, 'z', 'Appartements — interphone muet']
    ];
    LY.Bat.init({ plain, glow });
    for (const [x, z, ax] of closedDoors) LY.Bat.avoid.push({ x, z, ax: ax === 'x' ? 'x' : 'z', w: 0.95, kind: 'door' });
    let curBlk = null;
    const SPECIAL = { apt: [3, 3], bar: [2, 3], shop: [1, 3], houses: [0, 3], hotel: [4, 2] }; // indices d'îlot [ix, iz]
    for (let ix = 0; ix < XS.length - 1; ix++) for (let iz = 0; iz < ZS.length - 1; iz++) {
      const bx0 = XS[ix] + RW, bx1 = XS[ix + 1] - RW, bz0 = ZS[iz] + RW, bz1 = ZS[iz + 1] - RW;
      solidBox(bx0, 0, bz0, bx1, 0.16, bz1, C.walk, { topColor: 0x86664e });
      // bordure
      // bordure continue sur les 4 côtés, arase au niveau du trottoir (plus de marche), chanfrein côté chaussée
      plain.box(bx0 - 0.15, 0, bz0 - 0.15, bx1 + 0.15, 0.165, bz0, C.curb, {});
      plain.box(bx0 - 0.15, 0, bz1, bx1 + 0.15, 0.165, bz1 + 0.15, C.curb, {});
      plain.box(bx0 - 0.15, 0, bz0, bx0, 0.165, bz1, C.curb, {});
      plain.box(bx1, 0, bz0, bx1 + 0.15, 0.165, bz1, C.curb, {});
      plain.box(bx0 - 0.19, 0, bz0 - 0.19, bx1 + 0.19, 0.12, bz0 - 0.15, C.curb, {});
      plain.box(bx0 - 0.19, 0, bz1 + 0.15, bx1 + 0.19, 0.12, bz1 + 0.19, C.curb, {});
      plain.box(bx0 - 0.19, 0, bz0 - 0.15, bx0 - 0.15, 0.12, bz1 + 0.15, C.curb, {});
      plain.box(bx1 + 0.15, 0, bz0 - 0.15, bx1 + 0.19, 0.12, bz1 + 0.15, C.curb, {});
      // lampadaires sur le pourtour
      for (let x = bx0 + 4; x < bx1 - 2; x += 14) { lampPos.push([x, bz0 + 0.6, 0]); if (x + 7 < bx1 - 1) lampPos.push([x + 7, bz1 - 0.6, Math.PI]); }   // le dernier tombait au milieu du passage piéton
      for (let z = bz0 + 9; z < bz1 - 4; z += 14) { lampPos.push([bx0 + 0.6, z, Math.PI / 2]); lampPos.push([bx1 - 0.6, z + 5, -Math.PI / 2]); }
      const ix0 = bx0 + WALK, ix1 = bx1 - WALK, iz0 = bz0 + WALK, iz1 = bz1 - WALK;
      curBlk = { ix0, iz0, ix1, iz1 };
      const far = Math.max(0, -ZS[iz + 1]) / 135; // 0 près du port, 1 au nord
      const center = Math.abs((XS[ix] + XS[ix + 1]) / 2) < 70;
      if (ix === SPECIAL.apt[0] && iz === SPECIAL.apt[1]) { lotsSpecial(ix0, iz0, ix1, iz1, 'apt'); continue; }
      if (ix === SPECIAL.bar[0] && iz === SPECIAL.bar[1]) { lotsSpecial(ix0, iz0, ix1, iz1, 'bar'); continue; }
      if (ix === SPECIAL.shop[0] && iz === SPECIAL.shop[1]) { lotsSpecial(ix0, iz0, ix1, iz1, 'shop'); continue; }
      if (ix === SPECIAL.houses[0] && iz === SPECIAL.houses[1]) { lotsSpecial(ix0, iz0, ix1, iz1, 'houses'); continue; }
      if (ix === SPECIAL.hotel[0] && iz === SPECIAL.hotel[1]) { lotsSpecial(ix0, iz0, ix1, iz1, 'hotel'); continue; }
      if (ix === 4 && iz === 3) { plaza(ix0, iz0, ix1, iz1); continue; }
      if (LY.Monu && LY.Monu.has(ix, iz)) { LY.Monu.build(ix, iz, { plain, glow, solidBox, collider, tree, bench, W }, { x0: ix0, z0: iz0, x1: ix1, z1: iz1 }); continue; }
      const r = rand();
      if (r < 0.25) building(ix0, iz0, ix1, iz1, far, center);
      else if (r < 0.6) {
        if (rand() < 0.5) { const m = rr(0.4, 0.6) * (ix1 - ix0) + ix0; building(ix0, iz0, m - 1, iz1, far, center); building(m + 1, iz0, ix1, iz1, far, center); }
        else { const m = rr(0.4, 0.6) * (iz1 - iz0) + iz0; building(ix0, iz0, ix1, m - 1, far, center); building(ix0, m + 1, ix1, iz1, far, center); }
      } else {
        const mx = rr(0.4, 0.6) * (ix1 - ix0) + ix0, mz = rr(0.4, 0.6) * (iz1 - iz0) + iz0;
        building(ix0, iz0, mx - 1, mz - 1, far, center); building(mx + 1, iz0, ix1, mz - 1, far, center);
        building(ix0, mz + 1, mx - 1, iz1, far, center); building(mx + 1, mz + 1, ix1, iz1, far, center);
      }
    }

    function building(x0, z0, x1, z1, far, center, forceFloors) {
      const floors = forceFloors || Math.max(2, Math.round(rr(2, 4) + far * rr(3, 9) + (center ? rr(0, 3) : 0)));
      const H = floors * 3 + 0.16;
      const col = new THREE.Color(pick(LY.FACADES));
      const ou = Math.floor(rand() * 8) / 8, ov = Math.floor(rand() * 8) / 8;
      facade.box(x0, 0.16, z0, x1, H, z1, col, { facade: true, ou, ov });
      collider(x0, 0, z0, x1, H, z1, 'bld');
      W.footprints.push([x0, z0, x1, z1, H]);
      const B = curBlk, e = 0.02;
      const street = [!!B && Math.abs(z1 - B.iz1) < e, !!B && Math.abs(z0 - B.iz0) < e, !!B && Math.abs(x1 - B.ix1) < e, !!B && Math.abs(x0 - B.ix0) < e];
      const rec = LY.Bat.add({ x0, z0, x1, z1, yf: 0.16, H, col, floors, street, kind: 'bld', roof: 'flat', shop: -1, awn: -1 });
      // rez-de-chaussée commercial : vitrine + enseigne + store (seulement côté rue)
      if (rand() < 0.55) {
        const aw = new THREE.Color(pick([0xc94f2c, 0x8a3a2a, 0xe8a25a, 0x5a6a2a, 0x7a2a4a]));
        const side = Math.floor(rand() * 4);
        if (street[side]) { awning(x0, z0, x1, z1, side, aw); rec.awn = side; rec.shop = side; }
      }
      const top = H;
      if (floors <= 4 && rand() < 0.75) {
        rec.roof = 'pitched'; rec.rh = Math.min(3.2, Math.min(x1 - x0, z1 - z0) * 0.35);
      } else {
        // toit plat : acrotère + édicules (dessinés par LY.Bat ; les tirages restent identiques)
        rec.housings = [];
        for (let i = 0; i < 2; i++) {
          const cx = rr(x0 + 2, x1 - 3), cz = rr(z0 + 2, z1 - 3);
          const w = rr(1, 2.4), h = rr(0.8, 2), d = rr(1, 2.4);
          rec.housings.push([cx, cz, cx + w, cz + d, h]);
        }
        if (floors > 9 && rand() < 0.6) { // antenne avec feu
          const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
          rec.ant = true;
          plain.box(cx - 0.08, top, cz - 0.08, cx + 0.08, top + 6, cz + 0.08, 0x3a2a22, {});
          glow.box(cx - 0.2, top + 6, cz - 0.2, cx + 0.2, top + 6.4, cz + 0.2, new THREE.Color(0xff5a3a), {});
        }
      }
    }
    function awning(x0, z0, x1, z1, side, col) {
      const d = 1.4, y = 3.0;
      if (side === 0) plain.box(x0 + 1, y, z1, x1 - 1, y + 0.15, z1 + d, col, { bottom: true });
      else if (side === 1) plain.box(x0 + 1, y, z0 - d, x1 - 1, y + 0.15, z0, col, { bottom: true });
      else if (side === 2) plain.box(x1, y, z0 + 1, x1 + d, y + 0.15, z1 - 1, col, { bottom: true });
      else plain.box(x0 - d, y, z0 + 1, x0, y + 0.15, z1 - 1, col, { bottom: true });
    }
    function plaza(x0, z0, x1, z1) {
      // petite place : fontaine, arbres, bancs
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      plain.box(x0, 0.16, z0, x1, 0.175, z1, 0x9a7658, {}); // dallage mince : les pieds (sol 0.16) restent à fleur
      // fontaine : modèle Sculta (vasque ronde r 3 m) si chargé, sinon formes simples ; collisions identiques
      GL.fountains.push({ x: cx, z: cz });
      fbF.box(cx - 3, 0.16, cz - 3, cx + 3, 0.7, cz + 3, 0xd9b48a, {}); collider(cx - 3, 0.16, cz - 3, cx + 3, 0.7, cz + 3);
      fbF.box(cx - 2.6, 0.7, cz - 2.6, cx + 2.6, 0.72, cz + 2.6, new THREE.Color(0x6a3a26), {});
      fbF.box(cx - 0.4, 0.7, cz - 0.4, cx + 0.4, 2.4, cz + 0.4, 0xe8c9a0, {}); collider(cx - 0.4, 0.7, cz - 0.4, cx + 0.4, 2.4, cz + 0.4);
      fbFG.box(cx - 0.6, 2.4, cz - 0.6, cx + 0.6, 2.55, cz + 0.6, new THREE.Color(0xffc27a), {});
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; tree(cx + Math.cos(a) * 9, cz + Math.sin(a) * 9); }
      bench(cx - 6, cz, Math.PI / 2); bench(cx + 6, cz, -Math.PI / 2);
    }

    /* ---------- Arbres, bancs, voitures garées ---------- */
    function tree(x, z, palm) {
      const h = palm ? rr(5, 7) : rr(3, 4.5);
      (palm ? GL.palms : GL.trees).push({ x, z, h });
      m4.compose(v.set(x, 0.16 + h / 2, z), q.identity(), s.set(1, h, 1)); fbP.geom(cyl, m4, 0x5a3a26);
      collider(x - 0.2, 0, z - 0.2, x + 0.2, h, z + 0.2);
      if (palm) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + rand();
          q.setFromEuler(new THREE.Euler(0.9, a, 0, 'YXZ'));
          m4.compose(v.set(x + Math.sin(a) * 1.1, 0.16 + h - 0.2, z + Math.cos(a) * 1.1), q, s.set(0.5, 0.08, 2.2));
          fbP.geom(new THREE.BoxGeometry(1, 1, 1), m4, i % 2 ? 0x4a5a22 : 0x5e6a2a);
        }
        // 16 sexies : régime de noix de coco et frondes retombantes (variation par hachage de position, sans toucher au flux aléatoire)
        const hs = Math.abs(Math.sin(x * 12.9898 + z * 78.233)) ;
        for (let i = 0; i < 3; i++) { const a = hs * 6 + i * 2.1; m4.compose(v.set(x + Math.sin(a) * 0.22, 0.16 + h - 0.35, z + Math.cos(a) * 0.22), q.identity(), s.set(0.2, 0.2, 0.2)); fbP.geom(ico, m4, 0x6b4a22); }
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + hs * 3;
          q.setFromEuler(new THREE.Euler(1.5, a, 0, 'YXZ'));
          m4.compose(v.set(x + Math.sin(a) * 1.9, 0.16 + h - 0.9, z + Math.cos(a) * 1.9), q, s.set(0.4, 0.06, 1.4));
          fbP.geom(new THREE.BoxGeometry(1, 1, 1), m4, i % 2 ? 0x3e4e1c : 0x566326);
        }
      } else {
        const r = rr(1.3, 1.9);
        q.setFromEuler(new THREE.Euler(rand(), rand(), 0));
        m4.compose(v.set(x, 0.16 + h + r * 0.4, z), q, s.set(r, r * 1.1, r)); fbP.geom(icoL, m4, pick([0x4a5a22, 0x5a6626, 0x6a6a2a]));
        // masses secondaires : feuillage plus épais, tons variés (hachage de position)
        const hs = Math.abs(Math.sin(x * 12.9898 + z * 78.233)), a2 = hs * 6.28;
        m4.compose(v.set(x + Math.sin(a2) * r * 0.6, 0.16 + h + r * 0.15, z + Math.cos(a2) * r * 0.6), q.identity(), s.set(r * 0.65, r * 0.65, r * 0.65)); fbP.geom(icoL, m4, hs > 0.5 ? 0x6e6a2c : 0x52642a);
        m4.compose(v.set(x - Math.sin(a2) * r * 0.5, 0.16 + h + r * 0.75, z - Math.cos(a2) * r * 0.5), q, s.set(r * 0.55, r * 0.55, r * 0.55)); fbP.geom(icoL, m4, 0x5f6e2e);
      }
    }
    function bench(x, z, rot) {
      GL.benches.push({ x, z, rot });
      const g = new THREE.BoxGeometry(1.8, 0.1, 0.5), back = new THREE.BoxGeometry(1.8, 0.45, 0.08);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      m4.compose(v.set(x, 0.62, z), q, s.set(1, 1, 1)); fbP.geom(g, m4, 0x7a4a2a);
      const off = new THREE.Vector3(0, 0, -0.22).applyQuaternion(q);
      m4.compose(v.set(x + off.x, 0.9, z + off.z), q, s.set(1, 1, 1)); fbP.geom(back, m4, 0x7a4a2a);
      m4.compose(v.set(x, 0.38, z), q, s.set(1.6, 0.45, 0.35)); fbP.geom(new THREE.BoxGeometry(1, 1, 1), m4, 0x2a1e18);
      const hw = Math.abs(Math.cos(rot)) * 0.9 + Math.abs(Math.sin(rot)) * 0.25, hd = Math.abs(Math.sin(rot)) * 0.9 + Math.abs(Math.cos(rot)) * 0.25;
      collider(x - hw, 0, z - hd, x + hw, 0.68, z + hd);
    }
    function car(x, z, alongX, col) {
      const L = 4.2, Wd = 1.8;
      GL.cars.push({ x, z, alongX, col });
      const hx = alongX ? L / 2 : Wd / 2, hz = alongX ? Wd / 2 : L / 2;
      const c = new THREE.Color(col);
      fbP.box(x - hx, 0.35, z - hz, x + hx, 1.0, z + hz, c, {});
      const cx = alongX ? 1.25 : Wd / 2 - 0.08, cz = alongX ? Wd / 2 - 0.08 : 1.25;
      fbP.box(x - cx, 1.0, z - cz, x + cx, 1.55, z + cz, new THREE.Color(0x2a1a16), {});
      fbP.box(x - cx + 0.05, 1.55, z - cz + 0.05, x + cx - 0.05, 1.6, z + cz - 0.05, c, {});
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const wx = alongX ? sx * 1.35 : sx * (Wd / 2), wz = alongX ? sz * (Wd / 2) : sz * 1.35;
        fbP.box(x + wx - 0.33, 0, z + wz - 0.33, x + wx + 0.33, 0.66, z + wz + 0.33, 0x141010, {});
      }
      const fx = alongX ? hx : 0, fz = alongX ? 0 : hz;
      fbG.box(x + (alongX ? hx : -0.7), 0.65, z + (alongX ? -0.7 : hz), x + (alongX ? hx + 0.02 : -0.4), 0.85, z + (alongX ? -0.4 : hz + 0.02), new THREE.Color(0xfff0c8), {});
      void fx; void fz;
      collider(x - hx, 0, z - hz, x + hx, 1.6, z + hz);
    }
    const carCols = [0xf2efe8, 0xb8b4ae, 0x4a4846, 0x1e1c1c, 0x8a1a1c, 0x6a5440, 0xc8b090, 0x3a4436];   // métallisés réalistes
    for (let i = 0; i < 26; i++) {
      const vertical = rand() < 0.5;
      if (vertical) {
        const x = pick(XS) + (rand() < 0.5 ? -1 : 1) * (RW - 1.3);
        let z = rr(-130, 35); if (ZS.some((zz) => Math.abs(z - zz) < 9)) z += 12;
        if (z > 34) continue;
        car(x, z, false, pick(carCols));
      } else {
        const z = pick(ZS.slice(0, 4)) + (rand() < 0.5 ? -1 : 1) * (RW - 1.3);
        let x = rr(-130, 130); if (XS.some((xx) => Math.abs(x - xx) < 9)) x += 12;
        car(x, z, true, pick(carCols));
      }
    }

    /* ---------- Le port ---------- */
    // promenade
    solidBox(-150, 0, 45, 150, 0.16, QUAY_Z, 0x9a7a5e, { topColor: 0xa08062 });
    plain.box(-150, 0, 44.85, 150, 0.17, 45, C.curb, {});
    // mur de quai
    plain.box(-150, WATER_Y - 2, QUAY_Z - 0.01, 150, 0.16, QUAY_Z + 0.6, 0x6a5040, {});
    plain.box(-150, 0.16, QUAY_Z, 150, 0.32, QUAY_Z + 0.6, 0xb89878, {});
    { // bittes d'amarrage : pied évasé, fût cintré et tête en champignon, en fonte
      const bitte = new THREE.LatheGeometry([[0.21, 0], [0.2, 0.05], [0.125, 0.1], [0.1, 0.24], [0.115, 0.34], [0.19, 0.39], [0.195, 0.44], [0.13, 0.49], [0, 0.505]].map((p) => new THREE.Vector2(p[0], p[1])), 10), bm = new THREE.Matrix4();
      for (let x = -146; x < 146; x += 6) plain.geom(bitte, bm.makeTranslation(x, 0.32, QUAY_Z + 0.3), 0x2a1c16);
    }
    for (let x = -140; x < 140; x += 16) { tree(x, 48.5, true); lampPos.push([x + 8, 48, Math.PI]); }
    for (let x = -132; x < 130; x += 32) bench(x, 58, Math.PI);
    // pontons
    function pier(x0, x1, z1) {
      solidBox(x0, -0.2, QUAY_Z, x1, 0.16, z1, 0x7a5a3e, { topColor: 0x8a6646 });
      for (let z = QUAY_Z + 2; z < z1; z += 4) {
        plain.box(x0 - 0.15, WATER_Y - 1, z, x0 + 0.15, 0.16, z + 0.3, 0x3a2a20, {});
        plain.box(x1 - 0.15, WATER_Y - 1, z, x1 + 0.15, 0.16, z + 0.3, 0x3a2a20, {});
      }
      for (let z = QUAY_Z + 6; z < z1; z += 12) lampPos.push([x0 + 0.4, z, Math.PI / 2]);
    }
    pier(20, 26, 104); pier(-62, -57, 90);
    // phare au bout du ponton
    const lh = new THREE.CylinderGeometry(1.2, 1.6, 1, 10);
    for (let i = 0; i < 4; i++) {
      m4.compose(v.set(23, 0.16 + i * 2.5 + 1.25, 107), q.identity(), s.set(1 - i * 0.08, 2.5, 1 - i * 0.08));
      plain.geom(lh, m4, i % 2 ? 0xc94f2c : 0xf4e2c8);
    }
    solidBox(20, -0.2, 104, 26, 0.16, 110, 0x7a5a3e, {});
    collider(21.4, 0, 105.4, 24.6, 10.5, 108.6);
    m4.compose(v.set(23, 11.2, 107), q.identity(), s.set(0.7, 1.4, 0.7)); glow.geom(lh, m4, new THREE.Color(0xffd08a));
    m4.compose(v.set(23, 12.4, 107), q.identity(), s.set(1, 0.6, 1)); plain.geom(new THREE.ConeGeometry(1.3, 1, 10), m4, 0x3a2a22);
    // bateaux
    function boat(x, z, len, col, rot) {
      const g = new THREE.Group();
      const hull = new THREE.Shape();
      hull.moveTo(-len / 2, 0); hull.lineTo(len / 2 - 1.2, 0); hull.lineTo(len / 2, 0.9); hull.lineTo(-len / 2, 1.1); hull.lineTo(-len / 2, 0);
      const hg = new THREE.ExtrudeGeometry(hull, { depth: len * 0.32, bevelEnabled: false });
      hg.translate(0, -0.6, -len * 0.16);
      const hm = new THREE.Mesh(hg, new THREE.MeshLambertMaterial({ color: col }));
      hm.castShadow = true; g.add(hm);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(len * 0.3, 1.2, len * 0.22), new THREE.MeshLambertMaterial({ color: 0x2a2c2e }));
      cab.position.set(-len * 0.12, 1.0, 0); cab.castShadow = true; g.add(cab);
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.1, len * 0.6, 0.1), new THREE.MeshLambertMaterial({ color: 0xd8d8d6 }));
      mast.position.set(len * 0.05, len * 0.3 + 0.4, 0); if (len <= 8) g.add(mast);
      g.position.set(x, WATER_Y + 0.4, z); g.rotation.y = rot;
      scene.add(g);
      const ph = rand() * 6;
      // lot 7c : coque Sculta 2026 (yacht ou voilier, models/city/bateau_*) à la place de la silhouette codée, dès que les GLB sont prêts
      if (LY.Glb) LY.Glb.promise.then(() => { const Gb = LY.Glb, id = len <= 8 ? 'voilier' : 'yacht', nm = 'bateau_' + id + '_l1'; if (!Gb.ready || !Gb.models[nm]) return;
        const k = len / (id === 'yacht' ? 14 : 7), m = Gb.place(nm, [{ x: 0, z: 0, col: col }], { shiny: true }); m.scale.setScalar(k); m.position.y = -0.4 - 0.25 * k;
        g.children.forEach((c) => { if (c !== m) c.visible = false; }); g.add(m); sk = m; });
      let sk = null, far = false;   // au-delà de 90 m (30 m en bas/moyen) : silhouette codée (quelques dizaines de triangles) à la place du GLB, pour le budget téléphone
      W.updaters.push((t) => { g.position.y = WATER_Y + 0.4 + Math.sin(t * 0.8 + ph) * 0.12; g.rotation.z = Math.sin(t * 0.6 + ph) * 0.03;
        const cam = sk && LY.debug && LY.debug.camera; if (!cam) return;
        const f = cam.position.distanceToSquared(g.position) > ((LY.gfx && LY.gfx.lod >= 2) ? 8100 : 900); if (f !== far) { far = f; g.children.forEach((c) => { c.visible = c === sk ? !f : f; }); } });
      return g;
    }
    // navette qui traverse la baie : son sillage est dessiné par le shader de l'eau
    const ferry = boat(0, 250, 18, 0xf6f6f4, 0);
    const ferryLamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), new THREE.MeshBasicMaterial({ color: 0xffc070 }));
    ferryLamp.position.set(5, 2.2, 0); ferry.add(ferryLamp);
    W.boatState = new THREE.Vector4(0, 250, 1, 0);
    W.updaters.push((t) => {
      const w = 0.018, a = t * w, x = Math.cos(a) * 240, z = 250 + Math.sin(a) * 110;
      const vx = -Math.sin(a) * 240, vz = Math.cos(a) * 110, l = Math.hypot(vx, vz);
      ferry.position.x = x; ferry.position.z = z; ferry.rotation.y = Math.atan2(-vz, vx);
      W.boatState.set(x, z, vx / l, vz / l);
    });
    boat(30, 76, 9, 0xf4f4f2, Math.PI / 2); boat(30.5, 92, 7, 0xf2f0ec, Math.PI / 2); boat(15, 84, 8, 0x3a3a3c, -Math.PI / 2);
    boat(-52, 74, 7, 0xf4f4f2, Math.PI / 2); boat(-67, 80, 10, 0x6a5440, -Math.PI / 2); boat(60, 140, 22, 0xf8f8f6, 0.3);
    // grues + conteneurs (zone est)
    function crane(x) {
      const cc = 0xc94f2c;
      for (const dx of [-3, 3]) for (const dz of [-2.5, 2.5]) solidBox(x + dx - 0.35, 0.16, 52 + dz - 0.35, x + dx + 0.35, 22, 52 + dz + 0.35, cc, {});
      plain.box(x - 3.4, 20, 49, x + 3.4, 22.5, 55, cc, {});
      plain.box(x - 1, 22, 40, x + 1, 23.4, 80, cc, {});
      plain.box(x - 1.6, 22.5, 50.5, x + 1.6, 25.5, 53.5, 0xe8a25a, {});
      glow.box(x - 0.3, 25.5, 52 - 0.3, x + 0.3, 26, 52 + 0.3, new THREE.Color(0xff5a3a), {});
      plain.box(x - 0.05, 8, 72, x + 0.05, 22, 72.1, 0x1a1210, {});
    }
    crane(105); crane(128);
    const contCols = [0xb8473a, 0xc8782a, 0x8a3a2a, 0xe8a25a, 0x5a6a2a, 0x7a2a4a, 0xd9a77a];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) {
      const stack = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < stack; k++) {
        const x = 62 + i * 6.6, z = 47.5 + j * 3;
        if (x > 99 && x < 111) continue;
        solidBox(x, 0.16 + k * 2.6, z, x + 6.1, 0.16 + (k + 1) * 2.6, z + 2.5, pick(contCols), {});
      }
    }

    /* ---------- Collines douces et ville jusqu'à l'horizon ---------- */
    const LOD = (LY.gfx && LY.gfx.lod) || 0, FAR = (LY.gfx && LY.gfx.far) || 650;
    const dome = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
    for (let i = 0; i < 18; i++) { // collines basses et larges, au nord, derrière la ville
      const x = -700 + i * 80 + rr(-25, 25), z = rr(-720, -560), r = rr(110, 190), h = rr(28, 70);
      m4.compose(v.set(x, -3, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 3), s.set(r, h, r * rr(0.6, 0.9)));
      plain.geom(dome, m4, pick([0x5a3426, 0x6a3e2a, 0x4e2e22]));
    }
    // couronnement des tours (sans tirage aléatoire : la graine reste identique)
    function towerTop(x0, z0, x1, z1, h) {
      const pc = 0x5a3e30, t = 0.3;
      plain.box(x0, h, z0, x1, h + 0.8, z0 + t, pc, {}); plain.box(x0, h, z1 - t, x1, h + 0.8, z1, pc, {});
      plain.box(x0, h, z0 + t, x0 + t, h + 0.8, z1 - t, pc, {}); plain.box(x1 - t, h, z0 + t, x1, h + 0.8, z1 - t, pc, {});
      if (LOD >= 1) { const w = x1 - x0, d = z1 - z0; plain.box(x0 + w * 0.12, h, z0 + d * 0.12, x0 + w * 0.38, h + 2.6, z0 + d * 0.38, 0x6e5446, {}); }
      LY.Bat.stats.towers++;
    }
    const towerCols = [0xb9b6af, 0xd8d3c8, 0x9aa0a4, 0xe6e4de, 0x9c5a44, 0x7f878d];   // béton, pierre claire, gris bleuté, enduit blanc, brique, aluminium
    function farTower(x, z, hmax) {
      const w = rr(10, 22), d = rr(10, 22), h = rr(14, hmax);
      facade.box(x, 0, z, x + w, h, z + d, new THREE.Color(pick(towerCols)), { facade: true, cell: rr(7, 12), ou: rand(), ov: rand() });
      towerTop(x, z, x + w, z + d, h);
      if (h > 45 && rand() < 0.5) { // couronne lumineuse (ambre / rose)
        const gc = new THREE.Color(pick([0xffa040, 0xff6a50, 0xff4a80])).multiplyScalar(0.7);
        glow.box(x - 0.1, h - 1.4, z - 0.1, x + w + 0.1, h - 0.8, z + 0.05, gc, {}); glow.box(x - 0.1, h - 1.4, z + d - 0.05, x + w + 0.1, h - 0.8, z + d + 0.1, gc, {});
        glow.box(x - 0.1, h - 1.4, z, x + 0.05, h - 0.8, z + d, gc, {}); glow.box(x + w - 0.05, h - 1.4, z, x + w + 0.1, h - 0.8, z + d, gc, {});
      }
      if (h > 55 && rand() < 0.6) glow.box(x + w / 2 - 0.3, h, z + d / 2 - 0.3, x + w / 2 + 0.3, h + 0.6, z + d / 2 + 0.3, new THREE.Color(0xff4a2a), {});
    }
    const NFAR = [140, 320, 520, 760][LOD];
    for (let i = 0, n = 0; n < NFAR && i < NFAR * 6; i++) { // anneau de ville autour du centre (sauf le port)
      const ang = rand() * Math.PI * 2, rad = rr(210, Math.min(FAR * 0.62, 820));
      const x = Math.cos(ang) * rad, z = -60 + Math.sin(ang) * rad;
      if (z > 30) continue;                           // pas dans l'eau
      if (z > -190 && z < -140) continue;             // couloir de la voie rapide
      if (x > 140 && x < 270 && z > -240 && z < -140) continue; // quartier tech existant
      if (x < -150 && x > -620 && z > -150 && z < 45) continue; // aéroport de Solène
      // près de la ville : immeubles moyens ; au loin, deux pôles de tours (nord-ouest et nord-est)
      const dc = Math.min(Math.hypot(x + 380, z + 470), Math.hypot(x - 420, z + 420));
      farTower(x, z, rad < 330 ? 26 : 30 + 120 * Math.exp(-dc * dc / 40000)); n++;
    }
    for (let i = 0; i < 10; i++) { // quartier tech : tours de verre (cuivre)
      const x = rr(150, 260), z = rr(-230, -150), w = rr(10, 18), h = rr(45, 95);
      facade.box(x, 0, z, x + w, h, z + w, new THREE.Color(pick([0xc9c5bc, 0xe2ded5, 0xa9aeb2])), { facade: true, cell: 12, ou: rand(), ov: rand() });
      towerTop(x, z, x + w, z + w, h);
      glow.box(x + w / 2 - 0.3, h, z + w / 2 - 0.3, x + w / 2 + 0.3, h + 0.6, z + w / 2 + 0.3, new THREE.Color(0xff5a3a), {});
    }
    // rive d'en face : skyline éclairée de l'autre côté de la baie
    const NSHORE = [40, 90, 150, 220][LOD];
    for (let i = 0; i < NSHORE; i++) farTower(rr(-650, 650), rr(430, 560), 30 + 120 * Math.exp(-Math.pow(rr(-2, 2), 2)));
    // socle en dalles de 50 × 60 m : masqué par la distance avec ses tours (d'un seul tenant, il restait seul en mer, vu de haut)
    for (let x = -700; x < 700; x += 50) for (let z = 420; z < 600; z += 60) plain.box(x, WATER_Y - 1, z, x + 50, 0.6, z + 60, 0x4a3f38, {});

    /* ---------- Voie rapide surélevée (nord) : glissières, portiques, lumières ---------- */
    const HY = 10, HZ0 = -170, HZ1 = -154, HX = 600;
    plain.box(-HX, HY - 1.2, HZ0, HX, HY, HZ1, 0x6a5444, {});                       // tablier
    plain.box(-HX, HY, HZ0 + 0.4, HX, HY + 0.03, HZ1 - 0.4, 0x2c2420, {});           // enrobé sombre
    plain.box(-HX, HY - 1.6, HZ0 + 2, HX, HY - 1.2, HZ1 - 2, 0x4e3e32, {});          // poutre
    for (const z of [HZ0, HZ1 - 0.5]) plain.box(-HX, HY, z, HX, HY + 0.9, z + 0.5, 0x8a7460, {}); // murets
    plain.box(-HX, HY, (HZ0 + HZ1) / 2 - 0.3, HX, HY + 0.8, (HZ0 + HZ1) / 2 + 0.3, 0x8a7460, {}); // séparateur central
    for (const z of [HZ0 + 3.6, HZ0 + 6.8, HZ1 - 6.8, HZ1 - 3.6]) // marquages lumineux (tirets)
      for (let x = -HX; x < HX; x += 9) glow.box(x, HY + 0.035, z - 0.08, x + 3.5, HY + 0.05, z + 0.08, new THREE.Color(0xffc070), {});
    for (const z of [HZ0 + 1, HZ1 - 1]) glow.box(-HX, HY + 0.035, z - 0.07, HX, HY + 0.05, z + 0.07, new THREE.Color(0xffe0b0), {});
    for (let x = -HX + 15; x < HX; x += 30) { // piliers en T
      plain.box(x - 1.1, 0, (HZ0 + HZ1) / 2 - 1.6, x + 1.1, HY - 1.6, (HZ0 + HZ1) / 2 + 1.6, 0x5a4638, {});
      plain.box(x - 1.3, HY - 2.6, HZ0 + 1, x + 1.3, HY - 1.6, HZ1 - 1, 0x5a4638, {});
    }
    for (let x = -HX + 6; x < HX; x += 24) { // mâts d'éclairage sur le séparateur
      const zc = (HZ0 + HZ1) / 2;
      plain.box(x - 0.1, HY + 0.8, zc - 0.1, x + 0.1, HY + 8, zc + 0.1, 0x3a2e26, {});
      plain.box(x - 0.08, HY + 7.9, zc - 3, x + 0.08, HY + 8.05, zc + 3, 0x3a2e26, {});
      for (const dz of [-2.9, 2.9]) glow.box(x - 0.35, HY + 7.75, zc + dz - 0.18, x + 0.35, HY + 7.9, zc + dz + 0.18, new THREE.Color(0xffb060), {});
    }
    const signCols = [0xff7a2a, 0xffa030, 0xe0482a];
    for (let x = -HX + 60; x < HX; x += 120) { // portiques avec panneaux éclairés
      for (const z of [HZ0 - 0.2, HZ1 - 0.4]) plain.box(x - 0.3, HY, z, x + 0.3, HY + 7.5, z + 0.6, 0x4a3c32, {});
      plain.box(x - 0.4, HY + 6.8, HZ0, x + 0.4, HY + 7.6, HZ1, 0x4a3c32, {});
      for (let k = 0; k < 2; k++) {
        const z0 = HZ0 + 1.5 + k * 7.2;
        plain.box(x + 0.4, HY + 5.2, z0, x + 0.6, HY + 7.2, z0 + 5.5, 0x2a201a, {});
        glow.box(x + 0.6, HY + 5.4, z0 + 0.2, x + 0.65, HY + 7.0, z0 + 5.3, new THREE.Color(signCols[(x / 120 + k + 99) % 3 | 0]).multiplyScalar(0.8), {});
      }
    }
    // rampe d'accès descendant vers la ville (côté est)
    for (let k = 0; k < 20; k++) {
      const x = 150 + k * 4, y = HY * (1 - k / 20);
      plain.box(x, Math.max(0, y - 1), HZ1, x + 4.2, y, HZ1 + 7, 0x6a5444, {});
      if (k % 3 === 0) glow.box(x, y + 0.02, HZ1 + 3.4, x + 2, y + 0.04, HZ1 + 3.6, new THREE.Color(0xffc070), {});
    }

    /* ---------- Lampadaires (instanciés) ---------- */
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 5, 6);
    const armGeo = new THREE.BoxGeometry(0.08, 0.08, 1.2);
    const lampLod = (LY.gfx && LY.gfx.lod) || 0, q0 = new THREE.Quaternion();
    const lampBase = new THREE.CylinderGeometry(0.1, 0.118, 0.4, lampLod > 1 ? 10 : 8);
    const lampRing = new THREE.CylinderGeometry(0.095, 0.095, 0.06, 8);
    const lampCap = new THREE.CylinderGeometry(0.05, 0.25, 0.24, lampLod > 1 ? 12 : 8);
    const lampFinial = new THREE.SphereGeometry(0.05, 6, 4);
    const lampBrace = new THREE.BoxGeometry(0.04, 0.04, 0.62).rotateX(-0.72).translate(0, 0, 0.3);
    const glowPts = [];
    for (const [x, z, rot] of lampPos) {
      m4.compose(v.set(x, 0.16 + 2.5, z), q.identity(), s.set(1, 1, 1)); fbP.geom(poleGeo, m4, 0x2a1e18);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      const off = new THREE.Vector3(0, 0, 0.55).applyQuaternion(q);
      m4.compose(v.set(x + off.x, 5.1, z + off.z), q, s.set(1, 1, 1)); fbP.geom(armGeo, m4, 0x2a1e18);
      const hx = x + off.x * 2, hz = z + off.z * 2;
      fbG.box(hx - 0.18, 4.95, hz - 0.18, hx + 0.18, 5.12, hz + 0.18, new THREE.Color(0xffd9a0), {});
      glowPts.push(hx, 4.85, hz);
      if (lampLod > 0) { // socle, bagues, crosse et chapeau de lanterne (détail moyen et plus)
        m4.compose(v.set(x, 0.16 + 0.2, z), q0, s.set(1, 1, 1)); fbP.geom(lampBase, m4, 0x2a1e18);
        m4.compose(v.set(x, 0.62, z), q0, s.set(1, 1, 1)); fbP.geom(lampRing, m4, 0x7a5a36);
        m4.compose(v.set(x, 3.2, z), q0, s.set(1, 1, 1)); fbP.geom(lampRing, m4, 0x7a5a36);
        m4.compose(v.set(x, 4.87, z), q, s.set(1, 1, 1)); fbP.geom(lampBrace, m4, 0x2a1e18);
        m4.compose(v.set(hx, 5.24, hz), q0, s.set(1, 1, 1)); fbP.geom(lampCap, m4, 0x3a2a20);
        if (lampLod > 1) { m4.compose(v.set(hx, 5.39, hz), q0, s.set(1, 1, 1)); fbP.geom(lampFinial, m4, 0x7a5a36); }
      }
      collider(x - 0.12, 0, z - 0.12, x + 0.12, 5, z + 0.12);
    }
    W.lampPos = lampPos;

    /* ---------- Garage de départ (ouvert au sud) ---------- */
    function garage(x0, z0, x1, z1) {
      const t = 0.3, y0 = 0.16, h = 4.4, wc = new THREE.Color(0x8a5a44), dark = new THREE.Color(0x3a2a22);
      solidBox(x0, y0, z0, x1, y0 + h, z0 + t, wc, {});
      solidBox(x0, y0, z0, x0 + t, y0 + h, z1, wc, {});
      solidBox(x1 - t, y0, z0, x1, y0 + h, z1, wc, {});
      solidBox(x0, y0 + h - 0.9, z1 - t, x1, y0 + h, z1, dark, {});                 // linteau
      solidBox(x0, y0 + h, z0, x1, y0 + h + 0.3, z1, wc.clone().multiplyScalar(0.85), { bottom: true });
      const H = y0 + h + 0.3 + 6;
      facade.box(x0, y0 + h + 0.3, z0, x1, H, z1, new THREE.Color(0xd99a6a), { facade: true, ou: 0.5, ov: 0.25 });
      LY.Bat.add({ x0, z0, x1, z1, yf: y0 + h + 0.3, H, col: 0xd99a6a, floors: 2, street: [true, false, false, false], kind: 'garage', roof: 'pitched', rh: 2.4, forceGable: true, shop: -1, awn: -1 });
      collider(x0, y0 + h, z0, x1, H, z1, 'bld');
      W.footprints.push([x0, z0, x1, z1, H]);
      plain.box(x0 + t, y0, z0 + t, x1 - t, y0 + 0.02, z1, new THREE.Color(0x4a3a32), {}); // dalle
      const n = 3, sw = (x1 - x0 - 2 * t) / n, spots = [];
      for (let i = 0; i <= n; i++) {                                                    // marquages
        const lx = x0 + t + i * sw;
        if (i > 0 && i < n) plain.box(lx - 0.06, y0 + 0.02, z0 + 1.5, lx + 0.06, y0 + 0.03, z1 - 2.5, new THREE.Color(0xe8b85a), {});
        if (i < n) spots.push({ x: lx + sw / 2, z: (z0 + z1) / 2 + 0.6, yaw: 0 });
      }
      const amber = new THREE.Color(0xffb347);
      for (let i = 0; i < n; i++) glow.box(x0 + t + i * sw + 0.6, y0 + h - 0.06, z0 + 2, x0 + t + (i + 1) * sw - 0.6, y0 + h - 0.01, z0 + 2.2, new THREE.Color(0xffe0b0), {});
      glow.box(x0 + 0.1, y0 + h - 0.85, z1 + 0.01, x1 - 0.1, y0 + h - 0.78, z1 + 0.06, amber, {});   // bandeau
      for (const sx of [x0 + t, x1 - t - 0.06]) glow.box(sx, y0 + 0.4, z0 + 1, sx + 0.06, y0 + 0.5, z1 - 0.5, amber, {});
      plain.box(x0 + 1, y0, z0 + t, x0 + 3.2, y0 + 1.1, z0 + 0.9, dark, {});           // établi
      const tex = LY.textTexture('GARAGE · SOLÈNE', { color: '#ffc86b', size: 60, w: 1024, h: 128, blur: 12 });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.875), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      sign.position.set((x0 + x1) / 2, y0 + h - 0.42, z1 + 0.04); scene.add(sign);
      W.garage = { x0, z0, x1, z1, spots, exit: { x: (x0 + x1) / 2, z: z1 + 4.5, yaw: 0 } };
    }

    /* ---------- Intérieurs ---------- */
    function lotsSpecial(x0, z0, x1, z1, kind) {
      // moitié nord : bâtiments classiques ; moitié sud : l'intérieur visitable
      const mz = z0 + (z1 - z0) * 0.42;
      building(x0, z0, (x0 + x1) / 2 - 1, mz - 1, 0.3, true);
      building((x0 + x1) / 2 + 1, z0, x1, mz - 1, 0.3, true);
      if (kind === 'apt') {
        const r = room('apt', x0 + 4, mz + 1, x0 + 16, z1, 4, 0xe9d3b4, 0x8a5a3a);
        furnishApartment(r);
        garage(x0 + 18, mz + 1, x1, z1);
        tree(x0 + 2, z1 - 1.5); tree(x0 + 17, z1 - 1);
      } else if (kind === 'shop') {
        const r = room('shop', x0 + 1, mz + 1, x0 + 18, z1, 4.4, 0xf0d9bc, 0x9a6a46,
          { label: 'l’Atelier Braise', facade: 0xe0a070, door: 0x8a3a1a, sign: 'ATELIER BRAISE', signCol: '#ff9a3c', floors: 2 });
        furnishShop(r);
        const h = room('house3', x0 + 20, mz + 1, x1 - 0.5, z1, 3.6, 0xead2b0, 0x7a5236, { label: 'chez Lina', facade: 0xd9b48a, door: 0x5a3a26, num: '7', floors: 2 });
        furnishHouse(h, 'Lina', { top: 0x8a5a2a, pants: 0x3a2a24, hair: 0x2a1a12, skin: 0xb07a50, female: true }, ['t_shirt', 'a_chain', 'h_beanie']);
      } else if (kind === 'houses') {
        const a = room('house1', x0 + 1, mz + 1, x0 + 13, z1, 3.6, 0xefd5b0, 0x8a5a3a, { label: 'chez Malik', facade: 0xe8c49a, door: 0x6a2a1a, num: '3' });
        furnishHouse(a, 'Malik', { top: 0x5a6a2a, pants: 0x2a201a, hair: 0x120a06, skin: 0x6a4028 }, ['j_leather', 'w_watch', 'b_cargo']);
        const b = room('house2', x0 + 16, mz + 1, x1 - 1, z1, 3.6, 0xf2dcc0, 0x7a4a2a, { label: 'chez Rose', facade: 0xd9a77a, door: 0x7a2a4a, num: '5' });
        furnishHouse(b, 'Rose', { top: 0xf4e2c8, pants: 0x7a2a4a, hair: 0x8a3a1a, skin: 0xd9a07a, female: true }, ['h_fedora', 'g_round', 't_long']);
        tree(x0 + 14.5, z1 - 1.2); tree(x1 - 0.2, mz + 2);
      } else if (kind === 'hotel') {
        const r = room('hotel', x0 + 1, mz + 1, x1 - 1, z1, 4.2, 0xf2dcc0, 0x6a3a2a,
          { label: 'l’Hôtel Solène', facade: 0xe8b98a, door: 0x6a2a3a, sign: 'HÔTEL SOLÈNE', signCol: '#ffc86b', floors: 4 });
        furnishHotel(r);
      } else {
        const r = room('bar', x0 + 1, mz + 1, x0 + 17, z1, 4.5, 0x4a2422, 0x2a1a14);
        furnishBar(r);
        building(x0 + 19, mz + 1, x1, z1, 0.2, true, 2);
        tree(x0 + 18, z1 - 1);
      }
    }

    function room(id, x0, z0, x1, z1, h, wallCol, floorCol, o) {
      o = o || {};
      const t = 0.3, y0 = 0.16, dw = 1.6, dh = 2.6, dx = (x0 + x1) / 2;
      const wc = new THREE.Color(wallCol);
      const R = { id, x0: x0 + t, z0: z0 + t, x1: x1 - t, z1: z1 - t, h, y0, doorX: dx };
      // murs : nord, ouest, est, sud (avec porte)
      solidBox(x0, y0, z0, x1, y0 + h, z0 + t, wc, {});
      solidBox(x0, y0, z0, x0 + t, y0 + h, z1, wc, {});
      solidBox(x1 - t, y0, z0, x1, y0 + h, z1, wc, {});
      solidBox(x0, y0, z1 - t, dx - dw / 2, y0 + h, z1, wc, {});
      solidBox(dx + dw / 2, y0, z1 - t, x1, y0 + h, z1, wc, {});
      solidBox(dx - dw / 2, y0 + dh, z1 - t, dx + dw / 2, y0 + h, z1, wc, {});
      // encadrement de porte
      plain.box(dx - dw / 2 - 0.15, y0, z1, dx - dw / 2, y0 + dh + 0.15, z1 + 0.06, 0x3a2a22, {});
      plain.box(dx + dw / 2, y0, z1, dx + dw / 2 + 0.15, y0 + dh + 0.15, z1 + 0.06, 0x3a2a22, {});
      plain.box(dx - dw / 2 - 0.15, y0 + dh, z1, dx + dw / 2 + 0.15, y0 + dh + 0.15, z1 + 0.06, 0x3a2a22, {});
      // sol + plafond
      solidBox(x0 + t, y0, z0 + t, x1 - t, y0 + 0.03, z1 - t, new THREE.Color(floorCol), {}); // parquet porteur : les pieds se posent dessus, pas 3 cm dedans
      solidBox(x0, y0 + h, z0, x1, y0 + h + 0.3, z1, wc.clone().multiplyScalar(0.9), { bottom: true });
      // étages au-dessus
      const floors = o.floors || 3, H = y0 + h + 0.3 + floors * 3;
      facade.box(x0, y0 + h + 0.3, z0, x1, H, z1, new THREE.Color(o.facade || (id === 'bar' ? 0xd9a77a : 0xefd5b0)), { facade: true, ou: 0.25, ov: 0.5 });
      LY.Bat.add({ x0, z0, x1, z1, yf: y0 + h + 0.3, H, col: o.facade || (id === 'bar' ? 0xd9a77a : 0xefd5b0), floors, street: [true, false, false, false], kind: 'room', roof: 'pitched', rh: 2.6, shop: -1, awn: -1 });
      LY.Bat.avoid.push({ x: dx, z: z1, ax: 'z', w: 1.0, kind: 'door' });
      collider(x0, y0 + h, z0, x1, H, z1, 'bld');
      W.footprints.push([x0, z0, x1, z1, H]);
      // porte pivotante
      const pivotG = new THREE.Group();
      pivotG.position.set(dx - dw / 2 + 0.02, y0, z1 - t / 2);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(dw - 0.04, dh - 0.02, 0.08),
        new THREE.MeshPhongMaterial({ shininess: 0, specular: 0,  color: o.door || (id === 'bar' ? 0x6a2a3a : 0x7a4a2a) }));
      panel.position.set((dw - 0.04) / 2, dh / 2, 0); panel.castShadow = true; panel.receiveShadow = true;
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.22), new THREE.MeshLambertMaterial({ color: 0xffc86b, emissive: 0x3a2a10 }));
      knob.position.set(dw - 0.22, dh / 2 - 0.1, 0);
      pivotG.add(panel, knob); scene.add(pivotG);
      const col = collider(dx - dw / 2, y0, z1 - t, dx + dw / 2, y0 + dh, z1, 'door');
      const door = { pivot: pivotG, open: false, angle: 0, col, room: R };
      W.doors.push(door);
      const label = o.label || (id === 'bar' ? 'le bar' : 'chez toi');
      W.interactions.push({ x: dx, z: z1 + 0.6, r: 1.8, y: y0, get label() { return (door.open ? 'Fermer la porte' : 'Ouvrir la porte') + ' — ' + label; }, act: () => toggleDoor(door) });
      W.interactions.push({ x: dx, z: z1 - 1.0, r: 1.5, y: y0, inside: true, get label() { return door.open ? 'Fermer la porte' : 'Ouvrir la porte'; }, act: () => toggleDoor(door) });
      // enseigne
      if (id === 'bar') {
        const tex = LY.textTexture('LUMEN', { color: '#ff4fd8', size: 96, font: '"Unbounded", Jost, sans-serif' });
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.25), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: true }));
        sign.position.set(dx, y0 + h - 0.9, z1 + 0.08); scene.add(sign);
        W.updaters.push((tt) => { sign.material.opacity = (Math.sin(tt * 23) > 0.96 && Math.sin(tt * 1.3) > 0.7) ? 0.35 : 1; });
        const bt = LY.textTexture('BAR · CLUB', { color: '#ffc86b', size: 44, w: 512, h: 64, blur: 10 });
        const b2 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.33), new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false }));
        b2.position.set(dx, y0 + dh + 0.45, z1 + 0.08); scene.add(b2);
      } else if (o.sign) {
        const tex = LY.textTexture(o.sign, { color: o.signCol, size: 64, w: 1024, h: 128, blur: 12, font: '"Unbounded", Jost, sans-serif' });
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.75), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: true }));
        sign.position.set(dx, y0 + h - 0.7, z1 + 0.08); scene.add(sign);
      } else {
        const tex = LY.textTexture(o.num || '12', { color: '#ffc86b', size: 90, w: 128, h: 128, blur: 8 });
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
        sign.position.set(dx + dw / 2 + 0.6, y0 + 2.1, z1 + 0.08); scene.add(sign);
      }
      glow.box(dx - 0.25, y0 + dh + 0.18, z1 + 0.05, dx + 0.25, y0 + dh + 0.3, z1 + 0.25, new THREE.Color(0xffd9a0), {});
      W.rooms.push(R);
      return R;
    }
    function toggleDoor(d) {
      d.open = !d.open; d.col.on = !d.open;
      LY.sfx && LY.sfx('door');
    }
    W.updaters.push((t, dt) => {
      for (const d of W.doors) {
        const target = d.open ? -1.75 : 0;
        d.angle += (target - d.angle) * (1 - Math.exp(-dt * 7));
        d.pivot.rotation.y = d.angle;
      }
    });

    function furnishApartment(R) {
      const y = R.y0 + 0.03, { x0, z0, x1, z1 } = R;
      // tapis, lit, garde-robe, canapé, télé, cuisine, table
      plain.box(x0 + 3.2, y, z0 + 3.2, x0 + 7.4, y + 0.02, z0 + 6.4, new THREE.Color(0xb8473a), {});
      plain.box(x0 + 3.5, y + 0.02, z0 + 3.5, x0 + 7.1, y + 0.025, z0 + 6.1, new THREE.Color(0xe8a25a), {});
      // lit (angle nord-ouest)
      solidBox(x0 + 0.1, y, z0 + 0.1, x0 + 2.1, y + 0.45, z0 + 2.7, 0x5a3a26, {});
      plain.box(x0 + 0.15, y + 0.45, z0 + 0.15, x0 + 2.05, y + 0.62, z0 + 2.65, 0xf4e2c8, {});
      plain.box(x0 + 0.15, y + 0.62, z0 + 1.1, x0 + 2.05, y + 0.66, z0 + 2.65, new THREE.Color(0xc94f2c), {});
      plain.box(x0 + 0.3, y + 0.62, z0 + 0.25, x0 + 1.9, y + 0.78, z0 + 0.8, 0xffffff, {});
      plain.box(x0 + 0.1, y, z0 + 0.0, x0 + 2.1, y + 1.2, z0 + 0.12, 0x5a3a26, {});
      // table de chevet + lampe
      solidBox(x0 + 2.25, y, z0 + 0.15, x0 + 2.85, y + 0.55, z0 + 0.7, 0x7a4a2a, {});
      glow.box(x0 + 2.4, y + 0.55, z0 + 0.3, x0 + 2.7, y + 0.95, z0 + 0.6, new THREE.Color(0xffc27a), {});
      W.interactions.push({ x: x0 + 1.1, z: z0 + 3.2, r: 1.6, y, inside: true, label: 'Dormir', act: () => LY.game.sleep() });
      // garde-robe (nord-est)
      solidBox(x1 - 1.8, y, z0 + 0.05, x1 - 0.05, y + 2.3, z0 + 0.7, 0x6a3e26, {});
      plain.box(x1 - 0.94, y + 0.2, z0 + 0.7, x1 - 0.9, y + 2.1, z0 + 0.72, 0x2a1a12, {});
      plain.box(x1 - 1.1, y + 1.1, z0 + 0.7, x1 - 1.0, y + 1.3, z0 + 0.76, 0xffc86b, {});
      plain.box(x1 - 0.85, y + 1.1, z0 + 0.7, x1 - 0.75, y + 1.3, z0 + 0.76, 0xffc86b, {});
      W.interactions.push({ x: x1 - 0.95, z: z0 + 1.6, r: 1.4, y, inside: true, label: 'Garde-robe', act: () => LY.game.wardrobe() });
      // canapé face à la télé (ouest)
      solidBox(x0 + 4.0, y, z0 + 6.6, x0 + 6.8, y + 0.45, z0 + 7.5, 0x8a3a2a, {});
      solidBox(x0 + 4.0, y, z0 + 7.3, x0 + 6.8, y + 0.95, z0 + 7.6, 0x8a3a2a, {});
      // télé sur meuble
      solidBox(x0 + 4.2, y, z0 + 2.3, x0 + 6.6, y + 0.5, z0 + 2.75, 0x3a2a22, {});
      plain.box(x0 + 4.4, y + 0.5, z0 + 2.45, x0 + 6.4, y + 1.6, z0 + 2.55, 0x120c0a, {});
      const tvTex = LY.textTexture('SOLÈNE INFO', { color: '#ffc86b', size: 44, w: 512, h: 256, bg: '#3a1626', blur: 6 });
      const tv = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.0), new THREE.MeshBasicMaterial({ map: tvTex }));
      tv.position.set(x0 + 5.4, y + 1.05, z0 + 2.56); scene.add(tv);
      W.updaters.push((t) => { tv.material.color.setScalar(0.85 + Math.sin(t * 7) * 0.05 + Math.sin(t * 13) * 0.05); });
      W.interactions.push({ x: x0 + 5.4, z: z0 + 4.2, r: 1.4, y, inside: true, label: 'Regarder les infos', act: () => LY.game.news() });
      // cuisine (mur est)
      solidBox(x1 - 0.7, y, z0 + 3.0, x1 - 0.05, y + 0.95, z0 + 7.0, 0xd9b48a, { topColor: 0x3a2a22 });
      plain.box(x1 - 0.4, y + 1.5, z0 + 3.0, x1 - 0.05, y + 2.3, z0 + 7.0, 0xc98a5e, {});
      plain.box(x1 - 0.65, y + 0.96, z0 + 5.4, x1 - 0.2, y + 0.98, z0 + 5.9, 0x1a1210, {});
      // table + chaises
      solidBox(x1 - 3.4, y, z0 + 4.5, x1 - 2.0, y + 0.78, z0 + 5.7, 0x7a4a2a, {});
      plain.box(x1 - 3.0, y + 0.78, z0 + 4.9, x1 - 2.8, y + 1.0, z0 + 5.1, 0x5a6a2a, {});
      for (const zz of [4.1, 6.1]) solidBox(x1 - 3.0, y, z0 + zz - 0.25, x1 - 2.45, y + 0.48, z0 + zz + 0.25, 0x5a3a26, {});
      // fenêtre « coucher de soleil » + plantes + poster
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.4), new THREE.MeshBasicMaterial({ color: 0xffb36a }));
      win.position.set(x0 + 0.01, y + 1.7, z0 + 5.2); win.rotation.y = Math.PI / 2; scene.add(win);
      plain.box(x0, y + 0.95, z0 + 4.2, x0 + 0.12, y + 1.0, z0 + 6.2, 0xf4e2c8, {});
      plain.box(x0, y + 1.66, z0 + 4.2, x0 + 0.06, y + 1.72, z0 + 6.2, 0x3a2a22, {});
      solidBox(x0 + 0.2, y, z1 - 1.0, x0 + 0.8, y + 0.5, z1 - 0.4, 0xb8473a, {});
      m4.compose(v.set(x0 + 0.5, y + 1.0, z1 - 0.7), q.identity(), s.set(0.45, 0.55, 0.45)); plain.geom(ico, m4, 0x5a6a2a);
      const pTex = LY.textTexture('EXODE', { color: '#ffb347', size: 64, w: 256, h: 360, bg: '#2a1420', blur: 14 });
      const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.25), new THREE.MeshBasicMaterial({ map: pTex }));
      poster.position.set(x1 - 0.06, y + 1.9, z0 + 8.4); poster.rotation.y = -Math.PI / 2; scene.add(poster);
      // lumière chaude
      const pl = new THREE.PointLight(0xffb36a, 1.3, 11, 1.6); pl.position.set((x0 + x1) / 2, R.y0 + R.h - 0.5, (z0 + z1) / 2); scene.add(pl);
      plain.box((x0 + x1) / 2 - 0.3, R.y0 + R.h - 0.12, (z0 + z1) / 2 - 0.3, (x0 + x1) / 2 + 0.3, R.y0 + R.h, (z0 + z1) / 2 + 0.3, 0x3a2a22, {});
      glow.box((x0 + x1) / 2 - 0.22, R.y0 + R.h - 0.16, (z0 + z1) / 2 - 0.22, (x0 + x1) / 2 + 0.22, R.y0 + R.h - 0.12, (z0 + z1) / 2 + 0.22, new THREE.Color(0xffe0b0), {});
      R.name = 'Chez toi · Appartement 12';
      R.spawn = new THREE.Vector3(x0 + 2.8, y, z0 + 3.4);
    }

    /* ---------- Habitants, boutique, maisons, hôtel (étape 6 quater) ---------- */
    // W.residents est créé avec W (les pièces sont meublées plus haut)
    // inZone, HANG : déclarés en tête (utilisés pendant la construction)
    // o : { x, z, yaw, zone:[x0,z0,x1,z1], bed:{x,y,z,yaw}, awake(h), present(h), lines, role }
    function resident(name, look, o) {
      const c = LY.makeCharacter(Object.assign({ shadow: false }, look));
      c.root.rotation.order = 'YXZ';
      c.root.position.set(o.x, o.y, o.z); c.root.rotation.y = o.yaw || 0;
      scene.add(c.root);
      const r = Object.assign({ name, c, on: true, up: true, awake: () => true, present: () => true }, o);
      r.col = collider(o.x - 0.3, o.y, o.z - 0.3, o.x + 0.3, o.y + 1.8, o.z + 0.3, 'npc');
      W.residents.push(r);
      if (o.lines) W.interactions.push({ x: o.x + Math.sin(o.yaw || 0) * 1.0, z: o.z + Math.cos(o.yaw || 0) * 1.0, r: 1.5, y: o.y, inside: true,
        when: () => r.on && r.up, label: 'Parler à ' + name, act: () => LY.game.say(name, pick(o.lines)) });
      return r;
    }
    W.seen = function (x, z) {
      for (const r of W.residents) if (r.on && r.up && inZone(r.zone, x, z)) return r.name;
      return null;
    };
    W.updaters.push((t, dt) => {
      const h = LY.game && LY.game.hour ? LY.game.hour() : 19, f = W.focus;
      for (const r of W.residents) {
        const pres = r.present(h), up = pres && r.awake(h);
        r.on = pres; r.up = up; r.col.on = up;
        const near = !f || Math.hypot(f.x - r.x, f.z - r.z) < 32;
        r.c.root.visible = pres && near;
        if (!pres || !near) continue;
        if (up) { r.c.root.position.set(r.x, r.y, r.z); r.c.root.rotation.set(0, r.yaw || 0, 0); }
        else if (r.bed) { r.c.root.position.set(r.bed.x, r.bed.y, r.bed.z); r.c.root.rotation.set(-Math.PI / 2, r.bed.yaw || 0, 0); }
        LY.animate(r.c, dt, r.role === 'wipe' ? 'wipe' : 'idle', 0, t);
      }
    });

    function rail(xa, xb, z, y, double) {
      for (const x of [xa, xb]) plain.box(x - 0.03, y, z - 0.03, x + 0.03, y + 1.65, z + 0.03, 0x3a2a22, {});
      plain.box(xa, y + 1.6, z - 0.02, xb, y + 1.64, z + 0.02, 0xc9a050, {});
      collider(xa - 0.05, y, z - (double ? 0.35 : 0.3), xb + 0.05, y + 1.7, z + 0.35);
      let i = 0;
      for (let x = xa + 0.18; x < xb - 0.1; x += 0.16 + (i % 3) * 0.02, i++) {
        const c = new THREE.Color(HANG[(i * 7 + Math.floor(xa * 3)) % HANG.length]), len = 0.75 + (i % 4) * 0.12;
        plain.box(x - 0.03, y + 1.58 - len, z - 0.27, x + 0.03, y + 1.58, z + 0.27, c, {});
      }
    }
    function armoire(xa, za, xb, zb, y, col) {
      solidBox(xa, y, za, xb, y + 2.2, zb, col || 0x6a3e26, {});
      const mx = (xa + xb) / 2, fz = Math.max(za, zb);
      plain.box(mx - 0.02, y + 0.2, fz, mx + 0.02, y + 2.0, fz + 0.02, 0x2a1a12, {});
      plain.box(mx - 0.16, y + 1.0, fz, mx - 0.08, y + 1.2, fz + 0.06, 0xffc86b, {});
      plain.box(mx + 0.08, y + 1.0, fz, mx + 0.16, y + 1.2, fz + 0.06, 0xffc86b, {});
    }
    function bed(xa, za, y, sheet) { // lit 2 x 2.5, oreiller au nord
      solidBox(xa, y, za, xa + 2, y + 0.45, za + 2.5, 0x5a3a26, {});
      plain.box(xa + 0.05, y + 0.45, za + 0.05, xa + 1.95, y + 0.62, za + 2.45, 0xf4e2c8, {});
      plain.box(xa + 0.05, y + 0.62, za + 1.0, xa + 1.95, y + 0.66, za + 2.45, new THREE.Color(sheet || 0xc94f2c), {});
      plain.box(xa + 0.2, y + 0.62, za + 0.15, xa + 1.8, y + 0.78, za + 0.7, 0xffffff, {});
      plain.box(xa, y, za - 0.1, xa + 2, y + 1.15, za + 0.02, 0x5a3a26, {});
      return { x: xa + 1, y: y + 0.64, z: za + 2.15, yaw: 0 };
    }
    function plant(x, z, y) {
      solidBox(x - 0.22, y, z - 0.22, x + 0.22, y + 0.45, z + 0.22, 0x8a4a2a, {});
      plain.box(x - 0.32, y + 0.45, z - 0.32, x + 0.32, y + 1.15, z + 0.32, 0x5a6a2a, {});
    }

    function furnishShop(R) {
      const y = R.y0 + 0.03, { x0, z0, x1, z1 } = R, dx = R.doorX;
      const zone = [R.x0, R.z0, R.x1, R.z1];
      plain.box(x0 + 3, y, z0 + 3, x1 - 3, y + 0.02, z1 - 3, new THREE.Color(0xb8473a), {});
      // cabine d'essayage (angle nord-ouest) + miroir
      solidBox(x0 + 2.5, y, z0, x0 + 2.62, y + 2.4, z0 + 2.6, 0x7a4a2a, {});
      solidBox(x0, y, z0 + 2.5, x0 + 0.9, y + 2.4, z0 + 2.62, 0x7a4a2a, {});
      plain.box(x0 + 0.9, y + 2.3, z0 + 2.52, x0 + 2.5, y + 2.36, z0 + 2.6, 0xc9a050, {});
      plain.box(x0 + 0.9, y + 0.25, z0 + 2.53, x0 + 1.25, y + 2.3, z0 + 2.59, 0x7a2a4a, {});
      plain.box(x0, y + 0.22, z0 + 0.68, x0 + 0.06, y + 2.28, z0 + 1.92, 0xc9a050, {});
      solidBox(x0 + 2.0, y, z0 + 0.1, x0 + 2.45, y + 0.45, z0 + 0.6, 0x5a3a26, {});
      W.mirror = { x: x0 + 0.075, y: y + 1.25, z: z0 + 1.3, w: 1.1, h: 1.95, nx: 1, nz: 0, spot: { x: x0 + 1.45, z: z0 + 1.3 }, yaw: -Math.PI / 2, room: R };
      W.interactions.push({ x: x0 + 1.5, z: z0 + 1.6, r: 1.3, y, inside: true, label: 'Cabine d’essayage', act: () => LY.outfit.open('cabin') });
      // portants et rayons
      rail(x0 + 4, x0 + 8, z0 + 0.4, y);
      W.interactions.push({ x: x0 + 6, z: z0 + 1.6, r: 1.6, y, inside: true, label: 'Rayon — Hauts', act: () => LY.outfit.open('shop', { cat: 'top' }) });
      rail(x0 + 9.5, x0 + 13.5, z0 + 0.4, y);
      W.interactions.push({ x: x0 + 11.5, z: z0 + 1.6, r: 1.6, y, inside: true, label: 'Rayon — Vestes', act: () => LY.outfit.open('shop', { cat: 'jacket' }) });
      rail(x0 + 4, x0 + 7.5, z0 + 5.2, y, true);
      W.interactions.push({ x: x0 + 5.75, z: z0 + 6.5, r: 1.5, y, inside: true, label: 'Rayon — Bas', act: () => LY.outfit.open('shop', { cat: 'bottom' }) });
      solidBox(x1 - 0.6, y, z0 + 3, x1, y + 1.8, z0 + 7, 0x7a4a2a, {});
      for (let k = 0; k < 3; k++) for (let j = 0; j < 5; j++) {
        const sy = y + 0.35 + k * 0.55, sz = z0 + 3.3 + j * 0.75;
        plain.box(x1 - 0.66, sy - 0.03, z0 + 3, x1 - 0.6, sy, z0 + 7, 0x3a2a22, {});
        plain.box(x1 - 0.58, sy, sz, x1 - 0.32, sy + 0.12, sz + 0.34, new THREE.Color(HANG[(k * 5 + j * 3) % HANG.length]), {});
      }
      W.interactions.push({ x: x1 - 1.5, z: z0 + 5, r: 1.6, y, inside: true, label: 'Rayon — Chaussures', act: () => LY.outfit.open('shop', { cat: 'shoes' }) });
      solidBox(x0 + 9.5, y, z0 + 4.8, x0 + 12, y + 0.85, z0 + 6, 0x5a3a26, { topColor: 0x3a2a22 });
      for (let j = 0; j < 5; j++) plain.box(x0 + 9.75 + j * 0.45, y + 0.85, z0 + 5.2, x0 + 10.0 + j * 0.45, y + 0.97, z0 + 5.5, new THREE.Color(HANG[(j * 4 + 2) % HANG.length]), {});
      W.interactions.push({ x: x0 + 10.75, z: z0 + 6.9, r: 1.5, y, inside: true, label: 'Rayon — Accessoires', act: () => LY.outfit.open('shop', { cat: 'acc' }) });
      // caisse
      solidBox(x1 - 4.2, y, z0 + 8.6, x1 - 1.0, y + 1.05, z0 + 9.3, 0x8a3a1a, { topColor: 0x3a2a22 });
      glow.box(x1 - 2.0, y + 1.05, z0 + 8.75, x1 - 1.5, y + 1.3, z0 + 9.0, new THREE.Color(0xffc86b), {});
      W.interactions.push({ x: x1 - 2.6, z: z0 + 10.2, r: 1.5, y, inside: true, get label() { return LY.outfit ? LY.outfit.cashLabel() : 'Caisse'; }, act: () => LY.outfit.checkout() });
      resident('Noé, caissier', { top: 0x2a1a16, pants: 0x3a2a24, hair: 0x3a1a0a, skin: 0xc08a5a }, { x: x1 - 2.6, y, z: z0 + 7.95, yaw: 0, zone });
      resident('Bastien, vigile', { top: 0x2a1a16, pants: 0x1e1612, hair: 0x120a06, skin: 0x6a4028, shoes: 0x1a1412 },
        { x: dx - 1.9, y, z: z1 - 0.9, yaw: Math.PI / 2, zone, role: 'guard',
          lines: ['Bonne journée. Les articles se paient en caisse, hein.', 'L’alarme est sensible. Je dis ça, je dis rien.', 'Belle veste. Elle vient d’ici ?'] });
      // portiques antivol
      const am = new THREE.MeshBasicMaterial({ color: 0xffc86b });
      for (const sx of [-1.15, 1.15]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.4), am);
        m.position.set(dx + sx, y + 0.75, z1 - 0.45); scene.add(m);
      }
      W.shopAlarm = { mat: am, t: 0 };
      W.updaters.push((t, dt) => {
        const a = W.shopAlarm; a.t = Math.max(0, a.t - dt);
        a.mat.color.setHex(a.t > 0 && Math.sin(t * 18) > 0 ? 0xff3a1a : 0xffc86b);
      });
      plant(x0 + 0.5, z1 - 0.5, y); plant(x1 - 0.5, z1 - 0.5, y);
    }

    function furnishHouse(R, name, look, items) {
      const y = R.y0 + 0.03, { x0, z0, x1, z1 } = R, w = x1 - x0, mx = (x0 + x1) / 2;
      plain.box(mx - 1.6, y, z0 + 4.4, mx + 1.6, y + 0.02, z0 + 7.4, new THREE.Color(0xe8a25a), {});
      const b = bed(x0 + 0.2, z0 + 0.2, y, 0x7a2a4a);
      solidBox(x0 + 2.35, y, z0 + 0.15, x0 + 2.9, y + 0.55, z0 + 0.7, 0x7a4a2a, {});
      glow.box(x0 + 2.47, y + 0.55, z0 + 0.3, x0 + 2.77, y + 0.9, z0 + 0.6, new THREE.Color(0xffc27a), {});
      armoire(x1 - 1.8, z0 + 0.05, x1 - 0.05, z0 + 0.7, y);
      W.interactions.push({ x: x1 - 0.95, z: z0 + 1.6, r: 1.4, y, inside: true, label: 'Fouiller l’armoire', act: () => LY.outfit.open('chest', { id: R.id, items, owner: name }) });
      solidBox(mx - 0.7, y, z0 + 5.3, mx + 0.7, y + 0.78, z0 + 6.3, 0x7a4a2a, {});
      for (const zz of [4.9, 6.7]) solidBox(mx - 0.3, y, z0 + zz - 0.22, mx + 0.3, y + 0.46, z0 + zz + 0.22, 0x5a3a26, {});
      solidBox(x0 + 0.1, y, z0 + 7.2, x0 + 1.0, y + 0.45, z0 + 9.8, 0x8a3a2a, {});
      solidBox(x0 + 0.1, y, z0 + 7.2, x0 + 0.35, y + 0.95, z0 + 9.8, 0x8a3a2a, {});
      if (w > 9) solidBox(x1 - 0.7, y, z0 + 3.0, x1 - 0.05, y + 0.95, z0 + 6.0, 0xd9b48a, { topColor: 0x3a2a22 });
      plant(x1 - 0.5, z1 - 0.6, y);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ color: 0xffb36a }));
      win.position.set(x0 + 0.01, y + 1.7, z0 + 4.6); win.rotation.y = Math.PI / 2; scene.add(win);
      resident(name, look, { x: mx + 1.25, y, z: z0 + 5.8, yaw: -Math.PI / 2, zone: [R.x0, R.z0, R.x1, R.z1], bed: b,
        awake: (h) => h >= 8 && h < 22,
        lines: ['Euh… tu cherches quelqu’un ? Ici c’est chez moi.', 'Tu t’es trompé de porte, je crois.', 'Le coucher de soleil est beau ce soir, hein. Mais dehors.'] });
    }

    function furnishHotel(R) {
      const y = R.y0 + 0.03, { x0, z0, x1, z1 } = R, top = R.y0 + R.h, pz = z0 + 9;
      const cs = [x0 + 4.4, x0 + 13.2, x0 + 22.0], ow = 1.3;
      // cloison des chambres (ouvertures au centre de chaque chambre)
      let xa = x0;
      for (const c of cs) { solidBox(xa, y, pz - 0.1, c - ow / 2, top, pz + 0.1, 0xe8cfa8, {}); xa = c + ow / 2; }
      solidBox(xa, y, pz - 0.1, x1, top, pz + 0.1, 0xe8cfa8, {});
      for (const c of cs) solidBox(c - ow / 2, y + 2.4, pz - 0.1, c + ow / 2, top, pz + 0.1, 0xe8cfa8, {});
      for (const sx of [x0 + 8.8, x0 + 17.6]) solidBox(sx - 0.1, y, z0, sx + 0.1, top, pz, 0xe8cfa8, {});
      cs.forEach((c, i) => {
        const t = LY.textTexture(String(i + 1), { color: '#ffc86b', size: 90, w: 128, h: 128, blur: 8 });
        const s = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
        s.position.set(c, y + 2.65, pz + 0.12); scene.add(s);
      });
      // chambre 1 : verrouillée tant qu'elle n'est pas louée
      const rented = () => !!(LY.outfit && LY.outfit.flag('hotel'));
      const lockM = new THREE.Mesh(new THREE.BoxGeometry(ow, 2.38, 0.08), new THREE.MeshPhongMaterial({ color: 0x6a2a3a, shininess: 0, specular: 0 }));
      lockM.position.set(cs[0], y + 1.19, pz); scene.add(lockM);
      const lockC = collider(cs[0] - ow / 2, y, pz - 0.1, cs[0] + ow / 2, y + 2.4, pz + 0.1, 'door');
      W.hotelUnlock = () => { lockM.visible = false; lockC.on = false; };
      if (rented()) W.hotelUnlock();
      W.interactions.push({ x: cs[0], z: pz + 0.9, r: 1.3, y, inside: true, when: () => !rented(), label: 'Chambre 1 — réservée aux clients', act: () => LY.game.toast('Loue la chambre à la réception (60 ₡).') });
      const sheets = [0xc94f2c, 0x7a2a4a, 0xe8a25a];
      const loot = [null, ['j_blazer', 'g_sun', 's_mocas'], ['b_short', 't_print', 's_boot']];
      const beds = cs.map((c, i) => {
        const b = bed(c - 1, z0 + 0.2, y, sheets[i]);
        solidBox(c + 1.15, y, z0 + 0.15, c + 1.7, y + 0.55, z0 + 0.7, 0x7a4a2a, {});
        glow.box(c + 1.27, y + 0.55, z0 + 0.3, c + 1.57, y + 0.9, z0 + 0.6, new THREE.Color(0xffc27a), {});
        armoire(c + 2.6, z0 + 0.05, c + 4.2, z0 + 0.7, y, 0x5a3a26);
        plain.box(c - 1.6, y, z0 + 3.2, c + 1.6, y + 0.02, z0 + 5.6, new THREE.Color(i === 1 ? 0xb8473a : 0xe8a25a), {});
        solidBox(c - 4.2, y, z0 + 6.5, c - 3.2, y + 0.75, z0 + 7.5, 0x7a4a2a, {});
        const id = 'hotel' + (i + 1);
        if (i === 0) {
          W.interactions.push({ x: c + 3.4, z: z0 + 1.6, r: 1.3, y, inside: true, label: 'Armoire de ta chambre', act: () => LY.outfit.open('wardrobe') });
          W.interactions.push({ x: c, z: z0 + 3.3, r: 1.5, y, inside: true, label: 'Dormir', act: () => LY.game.sleep() });
        } else W.interactions.push({ x: c + 3.4, z: z0 + 1.6, r: 1.3, y, inside: true, label: 'Fouiller l’armoire', act: () => LY.outfit.open('chest', { id, items: loot[i], owner: i === 1 ? 'Yanis' : 'Clara' }) });
        return b;
      });
      const room = (i) => [cs[i] - 4.4, z0, cs[i] + 4.4, pz];
      resident('Yanis', { top: 0xe8a25a, pants: 0x2a201a, hair: 0x1a1210, skin: 0x8a5a3a },
        { x: cs[1] - 2.2, y, z: z0 + 5.2, yaw: Math.PI / 2, zone: room(1), bed: beds[1], awake: (h) => h >= 7 && h < 23,
          lines: ['Hé ! C’est ma chambre, ici.', 'Je suis en ville pour le lancement d’Exode. Et toi ?'] });
      resident('Clara', { top: 0xb8473a, pants: 0x3a2a24, hair: 0x5a2a14, skin: 0xd9a07a, female: true },
        { x: cs[2] + 1.8, y, z: z0 + 5.0, yaw: -Math.PI / 2, zone: room(2), bed: beds[2], present: (h) => h >= 19 || h < 9, awake: (h) => h >= 19 && h < 23,
          lines: ['Tu as frappé avant d’entrer ? Non ? Dehors.', 'Je rentre tard, je pars tôt. L’hôtel, quoi.'] });
      // réception
      solidBox(x1 - 7, y, z1 - 3.6, x1 - 3, y + 1.1, z1 - 2.9, 0x6a2a3a, { topColor: 0x3a2a22 });
      glow.box(x1 - 4.2, y + 1.1, z1 - 3.5, x1 - 3.8, y + 1.5, z1 - 3.1, new THREE.Color(0xffc27a), {});
      resident('Sacha, réception', { top: 0x7a2a4a, pants: 0x2a1a16, hair: 0x3a1a0a, skin: 0xb07a50, female: true },
        { x: x1 - 5, y, z: z1 - 4.25, yaw: 0, zone: [x0, pz, x1, z1] });
      W.interactions.push({ x: x1 - 5, z: z1 - 1.9, r: 1.6, y, inside: true,
        get label() { return rented() ? 'Parler à la réception' : 'Louer la chambre 1 — 60 ₡'; },
        act: () => {
          if (rented()) { LY.game.say('Sacha, réception', 'Votre chambre est la 1, au fond à gauche. Bon séjour !'); return; }
          if (!LY.game.pay(-60)) { LY.game.say('Sacha, réception', 'Il manque des crédits… La chambre est à 60 ₡ la nuit.'); return; }
          LY.outfit.flag('hotel', true); W.hotelUnlock(); LY.sfx('ui');
          LY.game.say('Sacha, réception', 'Chambre 1, la clé est à vous. Le lit est fait, l’armoire est libre.');
        } });
      // salon du hall
      solidBox(x0 + 0.2, y, z1 - 5.2, x0 + 1.1, y + 0.45, z1 - 1.8, 0x8a3a2a, {});
      solidBox(x0 + 0.2, y, z1 - 5.2, x0 + 0.45, y + 0.95, z1 - 1.8, 0x8a3a2a, {});
      solidBox(x0 + 1.6, y, z1 - 4.2, x0 + 2.6, y + 0.42, z1 - 2.8, 0x5a3a26, {});
      plain.box(x0 + 3, y, pz + 1.2, x1 - 9, y + 0.02, z1 - 1.2, new THREE.Color(0xb8473a), {});
      plant(x0 + 0.5, pz + 0.6, y); plant(x1 - 0.5, pz + 0.6, y); plant(x1 - 0.5, z1 - 0.6, y);
    }

    function furnishBar(R) {
      const y = R.y0 + 0.03, { x0, z0, x1, z1 } = R;
      // comptoir (nord) + étagères à bouteilles
      solidBox(x0 + 1.2, y, z0 + 1.3, x0 + 9.5, y + 1.1, z0 + 2.0, 0x5a2a1e, { topColor: 0xc8782a });
      glow.box(x0 + 1.2, y + 0.05, z0 + 2.0, x0 + 9.5, y + 0.1, z0 + 2.03, new THREE.Color(0xff4fd8), {});
      plain.box(x0 + 1.0, y + 1.3, z0 + 0.0, x0 + 9.7, y + 1.36, z0 + 0.45, 0x3a1a14, {});
      plain.box(x0 + 1.0, y + 1.9, z0 + 0.0, x0 + 9.7, y + 1.96, z0 + 0.45, 0x3a1a14, {});
      const bc = [0xffb347, 0xc8ff6a, 0xff4fd8, 0xff7a3c, 0xffe08a];
      for (let i = 0; i < 26; i++) {
        const bx = x0 + 1.2 + (i % 13) * 0.65 + rr(0, 0.2), by = y + (i < 13 ? 1.36 : 1.96), hh = rr(0.25, 0.4);
        glow.box(bx, by, z0 + 0.12, bx + 0.12, by + hh, z0 + 0.26, new THREE.Color(pick(bc)).multiplyScalar(0.8), {});
      }
      for (let i = 0; i < 6; i++) { // tabourets
        const sx = x0 + 2 + i * 1.3;
        solidBox(sx - 0.22, y, z0 + 2.45, sx + 0.22, y + 0.75, z0 + 2.89, 0x2a1a16, { topColor: 0xc94f2c });
      }
      // piste de danse (dalles lumineuses animées)
      const T = 5, ts = 1.1, fx0 = x0 + 4.2, fz0 = z0 + 4.4;
      const tileMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(ts - 0.06, 0.01, ts - 0.06), tileMat, T * T); // 1 cm : les pieds (sol y) restent à fleur
      const tm = new THREE.Matrix4(), tc = new THREE.Color();
      for (let i = 0; i < T; i++) for (let j = 0; j < T; j++) {
        tm.makeTranslation(fx0 + i * ts + ts / 2, y + 0.005, fz0 + j * ts + ts / 2);
        tiles.setMatrixAt(i * T + j, tm); tiles.setColorAt(i * T + j, tc.set(0x331122));
      }
      scene.add(tiles);
      const tilePal = [0xff4fd8, 0xffb347, 0xc8ff6a, 0xff7a3c, 0xffe08a];
      R.floor = { x0: fx0, z0: fz0, x1: fx0 + T * ts, z1: fz0 + T * ts };
      let lastBeat = -1;
      W.updaters.push((t) => {
        const beat = Math.floor(t * 124 / 60);
        if (beat === lastBeat) return; lastBeat = beat;
        for (let i = 0; i < T; i++) for (let j = 0; j < T; j++) {
          const on = ((i + j + beat) % 3 === 0) || ((i * 7 + j * 3 + beat * 5) % 11 === 0);
          tc.set(on ? tilePal[(i + beat) % tilePal.length] : 0x2a0e1c);
          tiles.setColorAt(i * T + j, tc);
        }
        tiles.instanceColor.needsUpdate = true;
      });
      W.interactions.push({ x: fx0 + T * ts / 2, z: fz0 + T * ts / 2, r: 2.4, y, inside: true, label: 'Danser', act: () => LY.game.dance() });
      // DJ (ouest)
      solidBox(x0 + 0.2, y, z0 + 5.0, x0 + 1.6, y + 1.1, z0 + 8.0, 0x2a1420, { topColor: 0x1a0e14 });
      glow.box(x0 + 1.6, y + 0.3, z0 + 5.1, x0 + 1.63, y + 0.4, z0 + 7.9, new THREE.Color(0xc8ff6a), {});
      // banquettes (est)
      solidBox(x1 - 1.0, y, z0 + 3.5, x1 - 0.05, y + 0.5, z0 + 9.5, 0x7a2a4a, {});
      solidBox(x1 - 0.35, y, z0 + 3.5, x1 - 0.05, y + 1.1, z0 + 9.5, 0x7a2a4a, {});
      for (const tz of [4.8, 8.0]) solidBox(x1 - 2.2, y, z0 + tz - 0.4, x1 - 1.4, y + 0.7, z0 + tz + 0.4, 0x3a1a14, { topColor: 0xc8782a });
      // néons au plafond le long des murs
      const nc = [0xff4fd8, 0xffb347, 0xc8ff6a];
      glow.box(x0 + 0.05, R.y0 + R.h - 0.35, z0 + 0.5, x0 + 0.12, R.y0 + R.h - 0.28, z1 - 0.5, new THREE.Color(nc[0]), {});
      glow.box(x1 - 0.12, R.y0 + R.h - 0.35, z0 + 0.5, x1 - 0.05, R.y0 + R.h - 0.28, z1 - 0.5, new THREE.Color(nc[0]), {});
      glow.box(x0 + 0.5, R.y0 + R.h - 0.35, z0 + 0.05, x1 - 0.5, R.y0 + R.h - 0.28, z0 + 0.12, new THREE.Color(nc[1]), {});
      glow.box(x0 + 0.5, R.y0 + R.h - 0.35, z1 - 0.12, x1 - 0.5, R.y0 + R.h - 0.28, z1 - 0.05, new THREE.Color(nc[2]), {});
      // boule à facettes
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), new THREE.MeshLambertMaterial({ color: 0xf4e2c8, emissive: 0x3a2a1a }));
      ball.position.set(fx0 + T * ts / 2, R.y0 + R.h - 0.8, fz0 + T * ts / 2); scene.add(ball);
      // lumières d'ambiance
      const L1 = new THREE.PointLight(0xff4fd8, 1.6, 12, 1.5), L2 = new THREE.PointLight(0xffb347, 1.2, 12, 1.5);
      scene.add(L1, L2);
      W.updaters.push((t) => {
        ball.rotation.y = t * 0.8;
        const cx = fx0 + T * ts / 2, cz = fz0 + T * ts / 2, b = t * 124 / 60 * Math.PI;
        L1.position.set(cx + Math.cos(t * 1.1) * 3, R.y0 + 3.2, cz + Math.sin(t * 1.1) * 3);
        L2.position.set(cx - Math.cos(t * 0.7) * 3, R.y0 + 3.2, cz - Math.sin(t * 0.7) * 3);
        L1.intensity = 1.1 + Math.max(0, Math.sin(b)) * 0.9;
      });
      // PNJ : danseurs + barman
      const looks = [
        { top: 0xff4fd8, pants: 0x2a1a24, hair: 0x1a0e0a, skin: 0x8a5a3a, female: true },
        { top: 0xffb347, pants: 0x3a2a1a, hair: 0x5a2a12, skin: 0xe0b08a },
        { top: 0xc8ff6a, pants: 0x2a2a1a, hair: 0x2a1a12, skin: 0xc08a5a, female: true },
        { top: 0xb8473a, pants: 0x1e1612, hair: 0xe8c9a0, skin: 0xf0c8a0 },
        { top: 0xf4e2c8, pants: 0x5a2a3a, hair: 0x3a1a0a, skin: 0x6a4028, female: true },
        { top: 0x7a2a4a, pants: 0x2a201a, hair: 0x1a1210, skin: 0xd9a07a },
        { top: 0xe8a25a, pants: 0x3a1a24, hair: 0x8a3a1a, skin: 0xb07a50, female: true }
      ];
      R.npcs = [];
      looks.forEach((lk, i) => {
        const c = LY.makeCharacter(Object.assign({ shadow: false }, lk));
        const a = (i / looks.length) * Math.PI * 2;
        const px = fx0 + T * ts / 2 + Math.cos(a) * 1.5 + rr(-0.2, 0.2), pz = fz0 + T * ts / 2 + Math.sin(a) * 1.4;
        c.root.position.set(px, y, pz);
        c.root.rotation.y = Math.atan2(fx0 + T * ts / 2 - px, fz0 + T * ts / 2 - pz) + rr(-0.6, 0.6);
        c.style = i % 4; c.home = { x: px, z: pz, a: c.root.rotation.y };
        scene.add(c.root); R.npcs.push(c);
        collider(px - 0.3, y, pz - 0.3, px + 0.3, y + 1.8, pz + 0.3, 'npc');
      });
      const barman = LY.makeCharacter({ top: 0x2a1a16, pants: 0x1e1612, hair: 0x2a1a12, skin: 0xc08a5a, shadow: false });
      barman.root.position.set(x0 + 5, y, z0 + 0.85); barman.style = 'wipe';
      scene.add(barman.root); R.npcs.push(barman);
      W.interactions.push({ x: x0 + 5, z: z0 + 2.9, r: 1.6, y, inside: true, label: 'Parler au barman', act: () => LY.game.say('Mika, barman', pick([
        'Ce soir le DJ joue jusqu’à l’aube. Monte sur la piste !',
        'T’as vu les taxis volants au-dessus du port ? Ça fait un boucan…',
        'On dit qu’Exode recrute des pilotes. Ça te ressemblerait.',
        'Un jus de mangue pour la route ? C’est la maison qui offre.'])) });
      R.name = 'Lumen · Bar & club';
      R.dance = true;
    }

    // portes décoratives fermées (liste déclarée avant les îlots)
    for (const [x, z, ax, txt] of closedDoors) {
      if (ax === 'x') plain.box(x - 0.08, 0.16, z - 0.8, x + 0.08, 2.8, z + 0.8, 0x5a2a1e, {});
      else plain.box(x - 0.8, 0.16, z - 0.08, x + 0.8, 2.8, z + 0.08, 0x5a2a1e, {});
      glow.box(x - 0.15, 2.88, z - 0.15, x + 0.15, 2.96, z + 0.15, new THREE.Color(0xffd9a0), {});
      W.interactions.push({ x, z, r: 2.2, y: 0.16, label: 'Frapper', act: () => LY.game.toast(txt) });
    }

    /* ---------- Toit accessible : immeuble haut proche du départ (vue vertigineuse) ---------- */
    let best = null;
    {
      let bd = 1e9;
      const inFp = (x, z) => W.footprints.some(f => x > f[0] && x < f[2] && z > f[1] && z < f[3]);
      for (const f of W.footprints) {
        if (f[4] < 14 || f[2] - f[0] < 8 || f[3] - f[1] < 8) continue;
        const mx = (f[0] + f[2]) / 2, d = Math.hypot(mx - 18, f[3] - 34);
        if (d < bd && !inFp(mx, f[3] + 1.5)) { bd = d; best = f; }
      }
      if (best) {
        const [x0, z0, x1, z1, H] = best, mx = (x0 + x1) / 2;
        // garde-corps solides (on ne tombe pas du toit)
        collider(x0, H, z0, x1, H + 1.1, z0 + 0.25); collider(x0, H, z1 - 0.25, x1, H + 1.1, z1);
        collider(x0, H, z0, x0 + 0.25, H + 1.1, z1); collider(x1 - 0.25, H, z0, x1, H + 1.1, z1);
        plain.box(x0, H + 0.66, z0, x1, H + 1.1, z0 + 0.06, 0x3a2a22, {}); plain.box(x0, H + 0.66, z1 - 0.06, x1, H + 1.1, z1, 0x3a2a22, {});
        plain.box(x0, H + 0.66, z0 + 0.06, x0 + 0.06, H + 1.1, z1 - 0.06, 0x3a2a22, {}); plain.box(x1 - 0.06, H + 0.66, z0 + 0.06, x1, H + 1.1, z1 - 0.06, 0x3a2a22, {});
        // cage d'escalier + porte éclairée sur le toit
        const sz = z1 - 3.4;
        plain.box(mx - 1.4, H, sz - 2.4, mx + 1.4, H + 2.6, sz, 0x6a5246, {}); collider(mx - 1.4, H, sz - 2.4, mx + 1.4, H + 2.6, sz);
        glow.box(mx - 0.5, H + 0.02, sz, mx + 0.5, H + 2.1, sz + 0.04, new THREE.Color(0xffc070).multiplyScalar(0.8), {});
        // porte d'immeuble au sol + guirlande de toit
        glow.box(mx - 0.6, 0.16, z1, mx + 0.6, 2.3, z1 + 0.05, new THREE.Color(0xffb060).multiplyScalar(0.55), {});
        // guirlande : poteaux sur le garde-corps, fil tendu, ampoules accrochées au fil
        const gx1 = x1 - 0.8;
        for (let x = x0 + 0.4; x <= x1 - 0.3; x += 3.2) plain.box(x - 0.03, H + 1.1, z1 - 0.05, x + 0.03, H + 1.56, z1 - 0.01, 0x3a2a22, {});
        plain.box(x0 + 0.4, H + 1.5, z1 - 0.04, gx1, H + 1.53, z1 - 0.02, 0x2a1e18, { bottom: true });
        for (let x = x0 + 1.2; x < gx1 - 0.1; x += 1.6) glow.box(x - 0.06, H + 1.38, z1 - 0.06, x + 0.06, H + 1.5, z1, new THREE.Color(0xffa040), {});
        W.roofAccess = { ground: { x: mx, z: z1 + 1.2, y: 0.16 }, roof: { x: mx, z: sz + 1.3, y: H } };
      }
    }
    LY.Bat.fpCount = W.footprints.length;
    LY.Bat.finish(best);

    /* ---------- Matériaux + ajout à la scène ---------- */
    const ftx = LY.facadeTextures();
    const facadeMesh = facade.meshCells(new THREE.MeshPhongMaterial({ shininess: 26, specular: 0x3a2a1e,  map: ftx.map, emissiveMap: ftx.emissive, emissive: 0xffffff, vertexColors: true }), 32, 'facades');
    const plainMesh = plain.meshCells(new THREE.MeshPhongMaterial({ shininess: 0, specular: 0,  vertexColors: true }), 32, 'ville');
    const glowMesh = LY.decoupe(glow.mesh(LY.matLueur(0.5, 0.66)), 64);
    for (const g of [facadeMesh, plainMesh]) { for (const m of g.children) { m.castShadow = true; m.receiveShadow = true; } scene.add(g); }
    scene.add(glowMesh); LY.lueurs = glowMesh.children.slice();
    // Modules de façade Sculta (lot 7) : formes simples de repli par module, cachées dès que le module GLB est posé
    const facFb = {}, fbMat = new THREE.MeshPhongMaterial({ shininess: 0, specular: 0, vertexColors: true });
    for (const n in LY.Bat.fb) { const g = facFb[n] = LY.Bat.fb[n].meshCells(fbMat, 32, 'ville'); for (const m of g.children) { m.castShadow = m.receiveShadow = true; } scene.add(g); }
    // Repli (formes simples) : visible seulement si les GLB ne se chargent pas.
    const fbPM = fbP.mesh(new THREE.MeshPhongMaterial({ shininess: 0, specular: 0, vertexColors: true })), fbGM = fbG.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }));
    fbPM.castShadow = true; fbPM.receiveShadow = true; fbPM.frustumCulled = false; fbGM.frustumCulled = false; scene.add(fbPM); scene.add(fbGM);
    const fbFM = fbF.mesh(W.plainMat || new THREE.MeshPhongMaterial({ vertexColors: true })), fbFGM = fbFG.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }));
    fbFM.castShadow = fbFM.receiveShadow = true; scene.add(fbFM, fbFGM);  // fontaine simple : visible tant que le modèle Sculta n'est pas posé
    W.fallbackMeshes = [fbPM, fbGM]; W.glbGroup = new THREE.Group(); W.glbGroup.name = 'glb-ville'; scene.add(W.glbGroup);
    function useGlb(ok) {
      fbPM.visible = fbGM.visible = !ok; W.glbGroup.visible = ok; W.glbOk = ok;
    }
    useGlb(false); W.glbGroup.visible = false;
    if (LY.Glb) LY.Glb.promise.then(() => {
      if (!LY.Glb.ready) return useGlb(false);
      try {
        const Gb = LY.Glb, up = Math.PI;
        const hash = (x, z) => Math.abs(Math.sin(x * 12.9898 + z * 78.233)) % 1;
        const carTint = [0xf2efe8, 0xb8b4ae, 0x4a4846, 0x1e1c1c, 0x8a1a1c, 0x6a5440, 0xc8b090];
        const add = (g) => W.glbGroup.add(g);
        // Mobilier Sculta (assets/props) quand il est chargé, sinon anciens modèles : P(nom) → [modèle, options niveau lointain]
        const P = (n) => Gb.prop(n) ? [Gb.prop(n), { lo: Gb.prop(n + '_l'), cell: 20 }] : [n, {}];
        for (const n in LY.Bat.inst) if (Gb.prop(n)) { add(Gb.place(Gb.prop(n), LY.Bat.inst[n], { lo: Gb.prop(n + '_l'), cell: 20, far: LY.gfx && LY.gfx.lod < 2 ? 60 : 0 })); if (facFb[n]) facFb[n].visible = false; }
        const [lpN, lpO] = P('lampadaire'), lpS = Gb.prop('lampadaire') ? 1.2 : 1;  // lanterne Sculta à 1,1 m du fût, 4,6–5 m de haut (comme les halos)
        add(Gb.place(lpN, lampPos.map(([x, z, rot]) => ({ x, y: 0.16, z, rot: rot - Math.PI / 2, s: lpS })), lpO));
        add(Gb.placeTrees(GL.trees.map((o) => ({ x: o.x, y: 0.16, z: o.z, rot: hash(o.x, o.z) * 6.28, s: o.h / 5.2 })), { wind: true }));
        add(Gb.place(Gb.prop && Gb.prop('palmier') || 'palmier', GL.palms.map((o) => ({ x: o.x, y: 0.16, z: o.z, rot: hash(o.x, o.z) * 6.28, s: o.h / 6 })), { wind: true, lo: Gb.prop && Gb.prop('palmier_l') }));
        add(Gb.place(P('banc')[0], GL.benches.map((o) => ({ x: o.x, y: 0.16, z: o.z, rot: o.rot })), P('banc')[1]));
        if (Gb.prop('fontaine') && GL.fountains.length) { add(Gb.place(Gb.prop('fontaine'), GL.fountains.map((o) => ({ x: o.x, y: 0.16, z: o.z, rot: 0 })))); fbFM.visible = fbFGM.visible = false; }
        // voitures garées : 16 modèles tirés selon leur fréquence (taxi en livrée), niveau lointain L2 pour les cellules éloignées
        const cars = Gb.CARS.map(() => []);
        GL.cars.forEach((o, i) => { const u = (i * 0.618034 + hash(o.z, o.x)) % 1, t = Gb.pickCar ? Gb.pickCar(u) : (i * 7) % Gb.CARS.length, hl = (Gb.CAR_HL && Gb.CAR_HL[t]) || 2.1;
          if (hl > 2.1) { const hx = o.alongX ? hl : 0.95, hz = o.alongX ? 0.95 : hl; collider(o.x - hx, 0, o.z - hz, o.x + hx, 1.5, o.z + hz); }   // modèles longs (berline de luxe, pick-up…) : boîte à leur vraie longueur
          o.id = Gb.CARS[t]; o.rotG = (o.alongX ? 0 : Math.PI / 2) + (hash(o.x, o.z) < 0.5 ? 0 : up); o.colV = t === Gb.TAXI ? 0xd8a030 : o.col;   // relus par rue.js quand le joueur prend la voiture
          cars[t].push({ x: o.x, y: 0, z: o.z, rot: o.rotG, col: o.colV }); });
        cars.forEach((l, t) => { if (l.length) add(Gb.place(Gb.car(t, 1), l, { shiny: true, lo: Gb.car(t, 2), cell: 20 })); });
        // Nouveau mobilier urbain (avec collisions) : poubelles, panneaux, feux tricolores aux carrefours
        const bins = [], signs = [], lights = [];
        for (const o of GL.benches) { const dx = Math.abs(Math.sin(o.rot)) > 0.5 ? 0 : 1.5, dz = dx ? 0 : 1.5; bins.push({ x: o.x + dx, y: 0.16, z: o.z + dz, rot: 0 }); collider(o.x + dx - 0.25, 0, o.z + dz - 0.25, o.x + dx + 0.25, 0.9, o.z + dz + 0.25); }
        for (const xs of XS.slice(1, 6)) for (const zs of ZS.slice(1, 4)) {
          const cx = xs + RW + 0.9, cz = zs + RW + 0.9, ox = xs - RW - 0.9, oz = zs - RW - 0.9;
          lights.push({ x: cx, y: 0.16, z: cz, rot: Math.PI }, { x: ox, y: 0.16, z: oz, rot: 0 });
          signs.push({ x: ox, y: 0.16, z: cz, rot: Math.PI / 2 });
          for (const l of [[cx, cz], [ox, oz]]) collider(l[0] - 0.15, 0, l[1] - 0.15, l[0] + 0.15, 4.2, l[1] + 0.15);
          collider(ox - 0.12, 0, cz - 0.12, ox + 0.12, 2.5, cz + 0.12);
        }
        add(Gb.place(P('poubelle')[0], bins, P('poubelle')[1])); add(Gb.place(P('panneau')[0], signs, P('panneau')[1])); add(Gb.place('feux', lights)); W.glbFeux = lights;
        // AO de contact au sol (réglée par LY.gfx.ao)
        const ao = [];
        for (const o of GL.cars) ao.push({ x: o.x, z: o.z, y: 0.01, rx: o.alongX ? 3.0 : 1.5, rz: o.alongX ? 1.5 : 3.0 });
        for (const o of GL.trees.concat(GL.palms)) ao.push({ x: o.x, z: o.z, rx: 1.4, rz: 1.4 });
        for (const o of GL.benches) ao.push({ x: o.x, z: o.z, rx: Math.abs(Math.sin(o.rot)) > 0.5 ? 0.8 : 1.4, rz: Math.abs(Math.sin(o.rot)) > 0.5 ? 1.4 : 0.8 });
        for (const o of lampPos) ao.push({ x: o[0], z: o[1], rx: 0.6, rz: 0.6 });
        for (const o of bins.concat(signs, lights)) ao.push({ x: o.x, z: o.z, rx: 0.6, rz: 0.6 });
        W.glbGroup.add(Gb.contactAO(ao));
        useGlb(true);
      } catch (e) { console.warn('LY10 : placement des modèles GLB impossible, repli.', e && e.message); W.glbGroup.clear(); fbFM.visible = fbFGM.visible = true; useGlb(false); }
    }).catch(() => useGlb(false));
    else useGlb(false);
    W.useGlb = useGlb;

    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(glowPts, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 3.2, map: LY.glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffc27a }));
    scene.add(pts);
    const signMesh = LY.decoupe(LY.Bat.sign.mesh(LY.Bat.signMaterial()), 64); scene.add(signMesh);
    W.signMat = signMesh.material;
    W.lampPts = pts; W.lampHeads = glowPts; W.facadeMat = facadeMesh.material; W.plainMat = plainMesh.material;
    if (LY.Mat) { LY.Mat.apply(W.facadeMat, 'facade'); }
    // Sol : reflet de Fresnel (ciel/brume) + flaques procédurales quand c'est mouillé
    W.wetU = { uWet: { value: 0 }, uSky: { value: new THREE.Color(0xd8895a) }, uGlow: { value: new THREE.Color(0) }, uNeon: { value: 0 }, uWind: { value: 0 }, uWT: { value: 0 }, uHero: { value: new THREE.Vector3(0, -999, 0) } };
    plainMesh.material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, W.wetU);
      sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN; uniform float uWind, uWT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        // vent : seules les cimes d'arbres (vert olive, bas) plient et ondulent ; au-delà de 0.7 elles se couchent
        '#include <begin_vertex>\n if (uWind > 0.12 && color.g > color.b * 1.6 && color.g >= color.r * 0.9 && transformed.y > 2.2 && transformed.y < 9.0) { float ph = transformed.x * 0.7 + transformed.z * 0.5; float k = uWind * (0.18 + 0.12 * sin(uWT * (2.0 + uWind * 4.0) + ph)) + max(uWind - 0.7, 0.0) * 1.6; transformed.x += k * (transformed.y - 2.0) * 0.12; transformed.z += k * (transformed.y - 2.0) * 0.06; transformed.y -= k * 0.35; }').replace('#include <project_vertex>',
        '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = 'uniform float uWet, uNeon; uniform vec3 uSky, uGlow, uHero; varying vec3 vWP; varying vec3 vWN;\n' +
        'float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); float a = fract(sin(dot(i, vec2(127.1,311.7)))*43758.5);' +
        ' float b = fract(sin(dot(i+vec2(1,0), vec2(127.1,311.7)))*43758.5); float c = fract(sin(dot(i+vec2(0,1), vec2(127.1,311.7)))*43758.5);' +
        ' float d = fract(sin(dot(i+vec2(1,1), vec2(127.1,311.7)))*43758.5); return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }\n' +
        sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
         // objet collé à la caméra (haie, poteau, mur quand la caméra recule) : fondu tramé au lieu d'une masse qui remplit le cadre ; le sol sous la caméra reste
         { float dc = distance(vWP, cameraPosition); vec3 hc = uHero - cameraPosition; float lh = length(hc);  // seulement entre la caméra et le héros (un mur devant lui reste plein)
           if (dc < 2.4 && !(vWN.y > 0.7 && vWP.y < cameraPosition.y - 0.9) && (uHero.y < -900.0 || dot(vWP - cameraPosition, hc) < lh * max(lh - 0.35, 0.0))) { float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (smoothstep(1.9, 2.4, dc) < ign) discard; } }`).replace('#include <fog_fragment>',
        `float up = smoothstep(0.7, 0.95, vWN.y);
         vec3 V = normalize(cameraPosition - vWP);
         float fr = pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
         float pud = smoothstep(0.45, 0.7, wn(vWP.xz * 0.11) * 0.7 + wn(vWP.xz * 0.5) * 0.3);
         float k = up * (0.16 + uWet * (0.45 + 0.5 * pud));
         // sol mouillé : l'eau assombrit le matériau (albédo ×0.55) puis reflète le ciel surtout en incidence rasante et dans les flaques
         gl_FragColor.rgb *= 1.0 - up * uWet * (0.38 + 0.12 * pud);
         gl_FragColor.rgb = mix(gl_FragColor.rgb, uSky * (0.55 + 0.3 * pud), clamp(fr * k * (1.0 + 0.6 * pud), 0.0, 0.25 + 0.45 * pud));
         gl_FragColor.rgb += uGlow * up * uWet * pud * (0.4 + fr);
         // lueur des néons sur le sol mouillé : grandes nappes douces ancrées au sol (les vraies traînées sont posées devant chaque enseigne)
         float nap = wn(vWP.xz * 0.07 + 11.0), band = smoothstep(0.5, 0.85, nap), rip = 0.75 + 0.25 * wn(vWP.xz * 1.7);
         vec3 nc = mix(vec3(1.0, 0.62, 0.30), vec3(0.95, 0.42, 0.40), wn(vWP.xz * 0.05 + 40.0));
         float wetK = uNeon * up * (0.18 + 0.82 * uWet) * (0.35 + 0.65 * pud) * (0.3 + fr);
         gl_FragColor.rgb += nc * band * rip * wetK * 0.3 * smoothstep(90.0, 8.0, length(cameraPosition.xz - vWP.xz));
         #include <fog_fragment>`);
    };
    if (LY.Mat) LY.Mat.apply(plainMesh.material, 'sol');

    /* ---------- Eau ---------- */
    LY.RIDES = `
      float rh(vec2 p) { p = mod(p, 289.0); return fract(sin(dot(p, vec2(12.71, 31.17))) * 4375.85); }
      vec3 rn(vec2 p) { vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), d = 30.0 * f * f * (f * (f - 2.0) + 1.0);
        float a = rh(i), b = rh(i + vec2(1.0, 0.0)), c = rh(i + vec2(0.0, 1.0)), e = rh(i + vec2(1.0, 1.0)), k = a - b - c + e;
        return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y - 0.5, d * (vec2(b - a, c - a) + k * u.yx)); }
      vec3 rides(vec2 p, float t, float D) { // pentes xy ; z : hauteur relative
        const mat2 M1 = mat2(0.80, -0.60, 0.60, 0.80), M2 = mat2(0.35, 0.94, -0.94, 0.35); vec3 r = vec3(0.0); float k1 = exp(-D * 0.007), k2 = exp(-D * 0.020), k3 = exp(-D * 0.055), k4 = exp(-D * 0.16);
        vec2 S = vec2(1.0, 1.7); vec3 n;
        n = rn((p + vec2(t * 0.9, t * 0.5)) * 0.31 * S); r += vec3(n.yz * S * 0.085, n.x * 0.55) * k1;
        n = rn(M1 * (p - vec2(t * 0.5, -t * 0.7)) * 0.83 * S); r += vec3((n.yz * S) * M1 * 0.080, n.x * 0.45) * k2;
        n = rn(M2 * (p + vec2(-t * 0.45, t * 0.35)) * 2.3 * S); r += vec3((n.yz * S) * M2 * 0.062, n.x * 0.30) * k3;
        if (D < 30.0) { n = rn(M1 * (p + vec2(t * 0.3, t * 0.4)) * 6.1 * S); r += vec3((n.yz * S) * M1 * 0.045, n.x * 0.15) * k4; }
        return r; }
`;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700, 1, 1), new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uSun: { value: LY.SUN_DIR }, uFog: { value: LY.FOG }, uDen: { value: 0.0068 }, uSunK: { value: 1 }, uNight: { value: 0 }, uBoat: { value: W.boatState },
        uSwell: { value: 0 }, uBanc: { value: new THREE.Vector4(-118, 150, 30, 1) }, uDeep: { value: new THREE.Vector3(0.17, 0.08, 0.07) }, uSkyA: { value: new THREE.Vector3(0.95, 0.6, 0.36) }, uSkyB: { value: new THREE.Vector3(0.55, 0.22, 0.26) } },
      side: THREE.DoubleSide, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: [
        'uniform float uT, uDen, uSunK, uNight, uSwell; uniform vec4 uBoat, uBanc; uniform vec3 uSun, uFog, uDeep, uSkyA, uSkyB; varying vec3 vW;',
        'float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        // vaguelettes : pentes d’un bruit lisse à quatre échelles, qui défilent dans deux sens et s’effacent avec la distance (LY.RIDES, partagé avec js/eau.js)
        LY.RIDES,
        'void main(){ vec3 V = normalize(cameraPosition - vW);',
        // vu d'en dessous : plafond bleu-vert lumineux (fenêtre de Snell), la surface ondule
        ' if (cameraPosition.y < vW.y) { float up = clamp(-V.y, 0., 1.), rid = sin(vW.x*0.7+uT)*sin(vW.z*0.6-uT*0.8), fil = pow(1.-abs(sin(vW.x*0.9+sin(vW.z*0.7+uT)*1.4+uT*0.6)), 6.);',
        '   vec3 uc = mix(vec3(0.05,0.30,0.38), vec3(0.50,0.86,0.90), smoothstep(0.35, 0.95, up)) + vec3(0.05,0.09,0.09)*rid + vec3(0.20,0.26,0.24)*fil*up;',
        '   float dv2 = length(cameraPosition - vW), fv = 1.-exp(-uDen*uDen*dv2*dv2*9.); gl_FragColor = vec4(mix(uc*(1.-uNight*0.78), uFog, clamp(fv, 0., 1.)), 0.97); return; }',
        // vagues : les hautes fréquences s'effacent avec la distance (pas de moiré au loin)
        ' float dd = length(cameraPosition - vW), e1 = exp(-dd*0.012), e2 = exp(-dd*0.03), e3 = exp(-dd*0.05);',
        ' float a = sin(vW.x*0.35+uT*1.3)*(0.3+0.7*e1)+sin(vW.z*0.52-uT*1.1+vW.x*0.2)*0.8*e1+sin((vW.x+vW.z)*1.7+uT*2.3)*0.35*e2+sin(vW.x*3.1-vW.z*2.3+uT*3.)*0.2*e3;',
        ' float b = cos(vW.x*0.9-uT*1.7+vW.z*0.6)*(0.2+0.8*e1)+cos(vW.z*2.4+uT*2.1)*0.4*e2;',
        // houle (météo) : longues vagues + crêtes plus raides
        ' float sw = sin(vW.x*0.11+uT*0.9)*1.5+sin(vW.z*0.08-uT*0.7+vW.x*0.04)*1.2+sin((vW.x-vW.z)*0.23+uT*1.4)*0.7; a += uSwell*sw*(0.6+0.4*e1); b += uSwell*cos(vW.z*0.1+uT*0.8)*1.3*e1; a *= 1.+uSwell*1.6; b *= 1.+uSwell*1.6;',
        // sillage de la navette : V de Kelvin (~19°) + traînée turbulente
        ' vec2 bd = uBoat.zw, rel = vW.xz - uBoat.xy; float back = -dot(rel, bd), lat = dot(rel, vec2(-bd.y, bd.x));',
        ' float wk = 0.;',
        ' if (back > -2. && back < 160.) { float fade = exp(-back*0.022) * smoothstep(-2., 4., back);',
        '   float arm = abs(abs(lat) - back*0.36 - 2.); wk += smoothstep(1.6+back*0.02, 0., arm) * fade * (0.6+0.4*sin(back*1.3-uT*4.));',
        '   wk += smoothstep(3.+back*0.05, 0., abs(lat)) * fade * 1.2 * (0.5+0.5*hh(floor(vW.xz*1.5)+floor(uT*6.))); }',
        ' vec3 rd = rides(vW.xz, uT, dd) * (1. + uSwell*0.8); vec3 N = normalize(vec3(a*0.014 + rd.x + wk*0.12*sin(back*2.), 1., b*0.014 + rd.y));',
        ' vec3 R = reflect(-V, N); float fr = pow(1.-max(dot(V,N),0.),4.);',
        ' vec3 deep = uDeep, skyc = mix(uSkyA, uSkyB, clamp(R.y*3.,0.,1.));',
        ' vec3 c = mix(deep, skyc, 0.25+fr*0.7);',
        ' float s = max(dot(R,uSun),0.);',
        ' c += vec3(1.,0.8,0.5)*(pow(s,420.)*2.6+pow(s,60.)*0.10)*uSunK;',
        // reflets des lumières de la rive d'en face (fenêtres) et du quai, déformés par les vagues
        ' vec3 Lr = vec3(0.);',
        ' if (R.z > 0.02 && vW.z < 425.) { float tt = (430. - vW.z)/R.z; vec2 hp = vW.xy + R.xy*tt;',
        '   float col = floor(hp.x/16.); float H = 25. + 110.*hh(vec2(col, 7.))*hh(vec2(col, 3.));',
        '   float st = hh(vec2(floor(hp.x/5.), 1.)) * smoothstep(0.5, 0.2, abs(fract(hp.x/5.)-0.5));',
        '   Lr += vec3(1., 0.6, 0.32) * st * 0.55 * smoothstep(0., 8., hp.y) * smoothstep(H, H*0.5, hp.y) * uNight;',
        '   Lr += vec3(1., 0.42, 0.36) * smoothstep(3., 0., abs(hp.y - H)) * 0.6 * uNight; }',
        ' if (R.z < -0.02) { float tt = (vW.z - 63.)/(-R.z); vec2 hp = vec2(vW.x + R.x*tt, vW.y + R.y*tt);',
        '   float lamp = smoothstep(0.7, 0.0, abs(fract(hp.x/18.)-0.5)*18.) * smoothstep(1.5, 4.8, hp.y) * smoothstep(6.5, 5.0, hp.y);',
        '   Lr += vec3(1., 0.72, 0.4) * lamp * 1.6 * uNight; }',
        ' c += Lr * (0.35 + fr);',
        ' c = mix(c, vec3(0.95, 0.86, 0.74) * (0.35 + 0.65*(1.-uNight*0.7)), clamp(wk, 0., 1.) * 0.75);',
        ' float foam = smoothstep(1.6, 2.6, sw*uSwell*1.5 + a*0.35 + hh(floor(vW.xz*2.))*0.5) * uSwell * e1; c = mix(c, vec3(0.9, 0.82, 0.7) * (0.3 + 0.7*(1.-uNight*0.75)), clamp(foam, 0., 0.8));',
        // étape 4 : corps d'eau turquoise chaud (jade, jamais bleu) visible de près / à la verticale, écume de quai, paillettes
        ' float vert = clamp(V.y, 0., 1.), eb = exp(-dd*0.0008); vec3 body = mix(vec3(0.03, 0.21, 0.40), vec3(0.10, 0.52, 0.72), vert) * (0.3 + 0.7*(1.-uNight*0.85));',
        ' c = mix(c, body + vec3(0.035, 0.07, 0.075)*(clamp(a*0.3,-0.6,0.8) + rd.z*2.6)*(1.-uNight*0.8) + vec3(0.02, 0.05, 0.06)*(1.-uNight*0.8), clamp(0.8 + vert, 0., 1.)*(1.-fr*0.4)*0.95*eb);',
        ' float qd = vW.z - 63., wv = 0.5 + 0.5*sin(uT*0.9 + vW.x*0.08), q2 = qd - wv*1.2;',
        ' float lace = smoothstep(0.55, 0.85, sin(vW.x*2.1 + sin(vW.z*3.3 + uT*0.7)*1.6 + uT*0.4) * sin(vW.z*2.7 + sin(vW.x*1.7 - uT*0.5)*1.8) * 0.5 + 0.5 + (hh(floor(vW.xz*5.))-0.5)*0.25);',
        ' float qf = smoothstep(-1., 0., qd) * (smoothstep(1.1, 0.1, qd) + smoothstep(7., 0.5, q2) * lace * 0.95 + smoothstep(2.6, 1.6, abs(q2 - 1.8)) * 0.35 * lace);',
        ' c = mix(c, vec3(1.0, 0.95, 0.86) * (0.3 + 0.7*(1.-uNight*0.75)), clamp(qf, 0., 0.95) * exp(-dd*0.004));',
        ' c += vec3(1., 0.86, 0.6) * step(0.985, hh(floor(vW.xz*6.) + floor(uT*5.))) * smoothstep(0.5, 0.1, length(fract(vW.xz*6.)-0.5)) * pow(s, 6.) * uSunK * e2 * 1.5 * smoothstep(3., 12., dd);',
        // banc de sable : eau peu profonde émeraude-jade, transparente, caustiques qui ondulent sur le fond
        ' float shl = (1. - smoothstep(uBanc.z*0.72, uBanc.z*1.05, length(vW.xz - uBanc.xy))) * uBanc.w; float al = 1.;',
        ' if (shl > 0.001) { vec2 cp = vW.xz*1.3; float cau = pow(max(0., sin(cp.x*2.+uT*1.2+sin(cp.y*1.7+uT*0.8)*1.5)*sin(cp.y*2.3-uT*1.0+sin(cp.x*1.9-uT*0.6)*1.4)), 3.);',
        '   vec3 jade = vec3(0.46, 0.8, 0.52) * (0.4 + 0.6*(1.-uNight*0.8));',
        '   c = mix(c, jade, shl*0.72*(1.-fr*0.6)); c += vec3(1., 0.9, 0.6)*cau*shl*0.6*(1.-uNight*0.7)*e1; al = 1. - shl*0.66*(1.-fr); }',
        ' float d = length(cameraPosition - vW); float f = 1.-exp(-uDen*uDen*d*d);',
        // transparence : on voit le fond tant qu'on regarde de près / à la verticale ; opaque au loin et en reflet rasant
        ' al = min(al, mix(0.9, 1., clamp(fr*1.6 + d*0.012, 0., 1.)) + wk*0.4 + qf*0.5 + uNight*0.08);',
        // plage : la nappe s’amincit jusqu’à disparaître au bord du sable (pas de bord net)
        ' float plg = smoothstep(-150.6,-149.8,vW.x)*smoothstep(-95.4,-96.2,vW.x)*step(70., vW.z); if (plg > 0.) al *= mix(1., smoothstep(0.1, 5.5, vW.z - 74.6 + rd.z*2. + sin(vW.x*0.31+uT*0.5)*0.35), plg);',
        // au large, la nappe du port se fond dans la mer de la région : jamais de bord de dalle
        ' al *= smoothstep(0., 260., min(700. - abs(vW.x), 763. - vW.z));',
        ' gl_FragColor = vec4(mix(c, uFog, f*0.6), al); }'
      ].join('\n')
    }));
    water.material.transparent = true; W.banc = { x: -118, z: 150, R: 30, r0: 21, y: WATER_Y - 0.55 };
    W.bancH = (x, z) => { const B = W.banc, d = Math.hypot(x - B.x, z - B.z); if (d >= B.R) return null; if (d < B.r0) return B.y - 0.3 * (d / B.r0) * (d / B.r0); const t = (d - B.r0) / (B.R - B.r0), q = t * t * (3 - 2 * t); return (B.y - 0.3) * (1 - q) - 6 * q; };
    water.rotation.x = -Math.PI / 2; water.position.set(0, WATER_Y, QUAY_Z + 350);
    scene.add(water); W.water = water; water.renderOrder = 1;
    water.onBeforeRender = () => { if (scene.fog && !LY.under) water.material.uniforms.uDen.value = scene.fog.density; }; // même brume que le monde, y compris en altitude

    W.update = function (t, dt) {
      sky.material.uniforms.uT.value = t; water.material.uniforms.uT.value = t;
      for (const u of W.updaters) u(t, dt);
      for (const R of W.rooms) if (R.npcs) {
        for (const c of R.npcs) {
          if (c.style === 'wipe') { c.root.position.x = R.x0 + 4 + Math.sin(t * 0.3) * 2.5; c.root.rotation.y = 0; LY.animate(c, dt, 'wipe', 0, t); }
          else LY.animate(c, dt, 'dance', 0, t, c.style);
        }
      }
    };

    // grille spatiale des collisions (cellules de 8 m)
    // grille spatiale des collisions (cellules de 8 m)
    W.grid = new Map();
    const CS = 8;
    W.colliders.forEach((b) => {
      for (let gx = Math.floor(b.x0 / CS); gx <= Math.floor(b.x1 / CS); gx++)
        for (let gz = Math.floor(b.z0 / CS); gz <= Math.floor(b.z1 / CS); gz++) {
          const k = gx * 1000 + gz; if (!W.grid.has(k)) W.grid.set(k, []); W.grid.get(k).push(b);
        }
    });
    W.near = function (x, z, r) {
      const out = new Set();
      for (let gx = Math.floor((x - r) / CS); gx <= Math.floor((x + r) / CS); gx++)
        for (let gz = Math.floor((z - r) / CS); gz <= Math.floor((z + r) / CS); gz++) {
          const a = W.grid.get(gx * 1000 + gz); if (a) for (const b of a) out.add(b);
        }
      return out;
    };
    W.addCollider = function (b) {
      W.colliders.push(b);
      for (let gx = Math.floor(b.x0 / CS); gx <= Math.floor(b.x1 / CS); gx++)
        for (let gz = Math.floor(b.z0 / CS); gz <= Math.floor(b.z1 / CS); gz++) {
          const k = gx * 1000 + gz; if (!W.grid.has(k)) W.grid.set(k, []); W.grid.get(k).push(b);
        }
      return b;
    };
    W.removeCollider = function (b) {
      b.on = false; const i = W.colliders.indexOf(b); if (i >= 0) W.colliders.splice(i, 1);
      for (let gx = Math.floor(b.x0 / CS); gx <= Math.floor(b.x1 / CS); gx++)
        for (let gz = Math.floor(b.z0 / CS); gz <= Math.floor(b.z1 / CS); gz++) {
          const a = W.grid.get(gx * 1000 + gz); if (!a) continue; const j = a.indexOf(b); if (j >= 0) a.splice(j, 1);
        }
    };
    W.roomAt = function (x, z) { return W.rooms.find((R) => x > R.x0 && x < R.x1 && z > R.z0 && z < R.z1) || null; };
    W.zoneName = function (x, z) {
      if (z > 44) return x > 55 ? 'Solène · Docks' : 'Solène · Le Port';
      if (z > -45) return Math.abs(x) < 90 ? 'Solène · Vieux Centre' : 'Solène · Les Quais';
      return 'Solène · Hauts de Solène';
    };
    W.apt = W.rooms.find((r) => r.id === 'apt'); W.bar = W.rooms.find((r) => r.id === 'bar');
    W.XS = XS; W.ZS = ZS; W.RW = RW; W.WALK = WALK;
    void quality;
    W.parkedCars = GL.cars;
    return W;
  };
})();
