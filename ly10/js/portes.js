/* LY10 — portes d'immeubles et fenêtres des habitants.
   Autour du joueur, chaque porte de Solène reçoit un vrai encadrement et deux vantaux (modèles Sculta porte_cadre et porte_vantail). Ils s'ouvrent vers la rue
   quand un habitant entre ou sort, sur un vestibule dessiné en profondeur par le nuanceur (un seul carré par porte). Les maisons où le joueur
   peut entrer gardent leur propre porte : elle s'ouvre toute seule. Le soir, une personne qui rentre chez elle allume une fenêtre de sa façade. */
(function () {
  const LY = (window.LY = window.LY || {}), T3 = THREE;
  const L2 = 0.72, H0 = 0.16, AV = 0.105, DEV = 0.125;   // demi-largeur, sol, avancée du vestibule et des vantaux
  const TON = [0x7a3a22, 0x5a3a26, 0x6a2a3a, 0x3a2a22, 0x2f4a3a, 0x7a2a1a, 0x4a3424, 0x31465a];
  LY.makePortes = function (o) {
    const { scene, W, V, H } = o, P = V.P, tel = LY.gfx.touch, MAX = tel ? 8 : 20, RAY = tel ? 32 : 55, FEN = tel ? 8 : 16;
    const api = { pret: false, ouvertes: 0, fenetres: 0 }; let cadre = null, vantail = null, hall = null, lum = null, charge = false;
    const D = P.map((p, i) => ({ i, x: p[1], z: p[2], nx: p[3], nz: p[4], rot: Math.atan2(p[3], p[4]), a: 0, but: 0, tient: 0, vraie: null, exclu: ['cobalt', 'rosa', 'gare', 'gare2'].includes(p[7]), ton: TON[(i * 7 + (i >> 2)) % TON.length] }));
    for (const d of D) for (const w of W.doors || []) { const u = w.pivot.getWorldPosition(new T3.Vector3()); if (Math.hypot(u.x - d.x, u.z - d.z) < 1.6 && u.y < 1.5) { d.vraie = w; d.exclu = true; } }
    const large = new T3.Vector3(1.04, 1, 1); const actives = D.filter((d) => !d.exclu || d.vraie); let pres = [], choix = 0;

    /* vestibule : couloir de 3,2 m vu à travers l'ouverture (tracé de rayon dans une boîte) */
    const matHall = () => new T3.ShaderMaterial({ uniforms: { uNuit: LY.uNuit || { value: 0 } }, toneMapped: true, side: T3.DoubleSide,
      vertexShader: 'varying vec3 vP; varying vec3 vC; varying float vS;\nvoid main(){ vP = position; mat4 m = modelMatrix * instanceMatrix; vec3 d = cameraPosition - m[3].xyz; vC = vec3(dot(d, m[0].xyz), dot(d, m[1].xyz), dot(d, m[2].xyz)); vS = fract(sin(dot(m[3].xz, vec2(12.9, 78.2))) * 43758.5); gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.0); }',
      fragmentShader: `uniform float uNuit; varying vec3 vP; varying vec3 vC; varying float vS;
        void main(){ vec3 d = normalize(vP - vC); vec3 b0 = vec3(-1.05, 0.0, -3.2), b1 = vec3(1.05, 2.75, 0.0), t = (mix(b0, b1, step(0.0, d)) - vP) / d; float k = min(t.x, min(t.y, t.z)); vec3 h = vP + d * k, c, n;
          vec3 mur = mix(vec3(0.62, 0.42, 0.27), vec3(0.55, 0.5, 0.4), step(0.5, vS));
          if (k == t.y) { n = vec3(0.0, -sign(d.y), 0.0); if (d.y < 0.0) { vec2 q = floor(h.xz / 0.35); c = mix(vec3(0.46, 0.33, 0.23), vec3(0.2, 0.11, 0.08), mod(q.x + q.y, 2.0)); float ta = step(abs(h.x), 0.42) * step(-2.9, h.z) * step(h.z, -0.5); c = mix(c, vec3(0.34, 0.07, 0.05), ta); } else c = vec3(0.66, 0.6, 0.5); }
          else { n = k == t.x ? vec3(-sign(d.x), 0.0, 0.0) : vec3(0.0, 0.0, 1.0); c = h.y < 1.05 ? mur * 0.5 : mur; c *= 1.0 - 0.45 * smoothstep(0.04, 0.0, abs(h.y - 1.05)); 
            if (k == t.z) { float p = step(abs(h.x - 0.38), 0.4) * step(h.y, 2.05); c = mix(c, vec3(0.2, 0.1, 0.06), p); c = mix(c, vec3(0.75, 0.55, 0.25), step(length(h.xy - vec2(0.08, 1.0)), 0.035)); float bl = step(abs(h.x + 0.55), 0.26) * step(abs(h.y - 1.5), 0.32); float gr = step(0.06, fract(h.x * 9.0)) * step(0.1, fract(h.y * 6.0)); c = mix(c, vec3(0.5, 0.36, 0.16) * (0.35 + 0.65 * gr), bl); }
            else { float cd = step(abs(h.z + 1.6), 0.36) * step(abs(h.y - 1.65), 0.28), ci = step(abs(h.z + 1.6), 0.31) * step(abs(h.y - 1.65), 0.23); c = mix(c, vec3(0.3, 0.17, 0.08), cd); c = mix(c, mix(vec3(0.75, 0.4, 0.2), vec3(0.2, 0.35, 0.45), smoothstep(1.45, 1.85, h.y)), ci); } }
          vec3 l = vec3(0.0, 2.45, -1.5) - h; float r2 = dot(l, l), dl = max(dot(normalize(l), n), 0.12); vec3 e = vec3(1.0, 0.82, 0.58) * (1.7 * dl / (0.55 + r2)); e += vec3(0.85, 0.92, 1.0) * (1.0 - uNuit) * 0.75 * smoothstep(-2.6, 0.0, h.z) + 0.1;
          c *= e; c = mix(c, vec3(1.0, 0.86, 0.62) * 1.3, smoothstep(0.13, 0.11, length(vP + d * dot(vec3(0.0, 2.45, -1.5) - vP, d) - vec3(0.0, 2.45, -1.5))));
          gl_FragColor = vec4(c * c * 1.15 + c * 0.25, 1.0);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }` });
    function charger() {
      if (charge) return; charge = true; const G = LY.Glb; if (!G || !G.promise) return; const suf = tel ? '_l' : LY.gfx.lod < 2 ? '_m' : '';
      G.promise.then(() => Promise.all(['porte_cadre', 'porte_vantail'].map((n) => G.loadOne('p:' + n, G.propsDir + n + suf + '.glb')))).then(() => {
        cadre = G.dynamic('p:porte_cadre', MAX, { shadow: false }); vantail = G.dynamic('p:porte_vantail', MAX * 2, { shadow: !tel });
        const g = new T3.PlaneGeometry(2 * L2, 2.42); g.translate(0, 1.21, 0); hall = new T3.InstancedMesh(g, matHall(), MAX + 8); hall.count = 0; hall.frustumCulled = false;
        scene.add(cadre.group, vantail.group, hall); api.pret = true;
      }).catch((e) => console.warn('portes', e));
    }

    /* fenêtres allumées : une pièce éclairée de la carte de nuit des façades */
    const F = []; let salles = null;
    function preparerFen() {
      salles = []; const m = W.facadeMat, t = m && m.emissiveMap, im = t && t.image; if (!im || !im.getContext) return; const c = im.getContext('2d'), s = im.width / 8;
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const d = c.getImageData((i + 0.4) * s, (j + 0.32) * s, 1, 1).data; if (d[0] > 90) salles.push([i, j]); }
      if (!salles.length) return;
      const g = new T3.PlaneGeometry(1.38, 1.68); lum = new T3.InstancedMesh(g, new T3.ShaderMaterial({ uniforms: { map: { value: t } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        vertexShader: 'attribute vec3 salle; varying vec2 vU; varying float vA; void main(){ vU = (salle.xy + vec2(0.27, 0.24) + uv * vec2(0.46, 0.56)) / 8.0; vA = salle.z; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform sampler2D map; varying vec2 vU; varying float vA; void main(){ vec3 c = texture2D(map, vU).rgb; gl_FragColor = vec4(c * 1.25, vA);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n }' }), FEN);
      g.setAttribute('salle', new T3.InstancedBufferAttribute(new Float32Array(FEN * 3), 3)); lum.count = 0; lum.frustumCulled = false; scene.add(lum);
    }
    function rentre(id, d, T) {   // cette personne vient de passer sa propre porte
      if ((LY.uNuit ? LY.uNuit.value : 0) < 0.35 || F.some((f) => f.id === id)) return; const b = V.B[P[d.i][6]]; if (!b) return; const f = H.foyer[id], k = Math.min(b[4] - 1, Math.max(1, H.etage[id])); if (b[4] < 2) return;
      const u = d.nz ? d.x : d.z, a = d.nz ? b[0] : b[1], z = d.nz ? b[2] : b[3], base = P[d.i][8] ? a + 1.5 : u, l = []; for (let c = base - 3 * Math.floor((base - a - 1.4) / 3); c < z - 1.4; c += 3) if (Math.abs(c - u) < 11) l.push(c); if (!l.length) return;
      const c = l[(f * 7 + 3) % l.length], s = (f * 5 + 1) % (salles ? salles.length || 1 : 1); if (F.length >= FEN) F.shift();
      F.push({ id, t0: T + 5 + 3 * k, t1: T + 70 + (f * 13) % 60, x: d.nz ? c : d.x, z: d.nz ? d.z : c, y: 3 * k + 1.56, nx: d.nx, nz: d.nz, rot: d.rot, s, a: 0 });
    }
    api.fen = F; api.portes = D;
    const m4 = new T3.Matrix4(), q4 = new T3.Quaternion(), v3 = new T3.Vector3(), un = new T3.Vector3(1, 1, 1), up = new T3.Vector3(0, 1, 0), vus = new Map();
    api.update = (dt, T, L) => {
      charger(); const c = LY.camera.position;
      if ((choix -= dt) <= 0) { choix = 0.4; for (const d of actives) d.d = (d.x - c.x) ** 2 + (d.z - c.z) ** 2; pres = actives.filter((d) => d.d < RAY * RAY).sort((a, b) => a.d - b.d); let n = 0; pres = pres.filter((d) => d.vraie || n++ < MAX); }
      if (!pres.length) { if (cadre && cadre.group.visible) cadre.group.visible = vantail.group.visible = hall.visible = false; }
      for (const d of pres) d.but = 0;
      for (const e of L) { if (e.g !== 2 && e.g !== 0) continue;
        for (const d of pres) { const x = e.x - d.x, z = e.z - d.z; if (x * x + z * z > 3.2) continue; const la = Math.abs(x * d.nz - z * d.nx), face = -(Math.sin(e.yaw) * d.nx + Math.cos(e.yaw) * d.nz);
          if (e.g === 2 && la < 1.1 || e.s != null && la < 0.75 && face > 0.8) { d.but = 1; if (e.g === 2 && face > 0.5 && H.chez[e.id] === d.i && T - (vus.get(e.id) || -99) > 20) { vus.set(e.id, T); rentre(e.id, d, T); } } } }
      if (vus.size > 300) vus.clear();
      let n = 0, nh = 0; const J = o.P.pos;
      for (const d of pres) {
        if (d.but) d.tient = 0.9; else d.tient -= dt; const ouvre = d.tient > 0;
        if (d.vraie) { const w = d.vraie, la = Math.hypot(J.x - d.x, J.z - d.z) < 1.8; if (ouvre && !w.open) { w.open = true; w.col.on = false; d.auto = true; } else if (d.auto && !ouvre && !la) { if (w.open) { w.open = false; w.col.on = true; } d.auto = false; }
          if (d.auto && api.pret && w.angle < -0.02 && Math.hypot(J.x - d.x, J.z - d.z) > 2.2) { q4.setFromAxisAngle(up, d.rot); hall.setMatrixAt(nh++, m4.compose(v3.set(d.x + d.nx * 0.07, H0, d.z + d.nz * 0.07), q4, large)); }   // la vraie pièce n'est montrée que quand le joueur s'approche
          continue; }
        d.a += ((ouvre ? 1.42 : 0) - d.a) * (1 - Math.exp(-dt * (ouvre ? 9 : 4.5))); if (d.a < 0.004) d.a = 0; if (!api.pret) continue;
        const cx = Math.cos(d.rot), sx = -Math.sin(d.rot); cadre.set(n, d.x + d.nx * 0.02, H0, d.z + d.nz * 0.02, d.rot, 1, 0xffffff);
        vantail.set(2 * n, d.x + d.nx * DEV - cx * 0.715, H0 + 0.03, d.z + d.nz * DEV - sx * 0.715, d.rot - d.a, 1, d.ton); vantail.set(2 * n + 1, d.x + d.nx * DEV + cx * 0.715, H0 + 0.03, d.z + d.nz * DEV + sx * 0.715, d.rot + Math.PI + d.a, 1, d.ton); n++;
        q4.setFromAxisAngle(up, d.rot); if (d.a > 0) hall.setMatrixAt(nh++, m4.compose(v3.set(d.x + d.nx * AV, H0, d.z + d.nz * AV), q4, un));
      }
      api.ouvertes = nh;
      if (api.pret && pres.length) { cadre.group.visible = vantail.group.visible = true; cadre.count(n); cadre.flush(); vantail.count(2 * n); vantail.flush(); hall.visible = nh > 0; hall.count = nh; hall.instanceMatrix.needsUpdate = true; }
      if (F.length) { if (!salles) preparerFen(); if (lum) { const at = lum.geometry.attributes.salle; let k = 0; for (let j = F.length - 1; j >= 0; j--) if (T > F[j].t1 + 3 || T < F[j].t0 - 30) F.splice(j, 1);
        for (const f of F) { if (T < f.t0) continue; f.a = Math.min(1, (T - f.t0) * 4) * Math.min(1, Math.max(0, f.t1 - T)); const s = salles[f.s]; q4.setFromAxisAngle(up, f.rot); lum.setMatrixAt(k, m4.compose(v3.set(f.x + f.nx * 0.02, f.y, f.z + f.nz * 0.02), q4, un)); at.setXYZ(k, s[0], 7 - s[1], f.a); k++; }
        lum.count = k; lum.visible = k > 0; api.fenetres = k; lum.instanceMatrix.needsUpdate = at.needsUpdate = true; } } else if (lum) { lum.visible = false; api.fenetres = 0; }
    };
    return api;
  };
})();
