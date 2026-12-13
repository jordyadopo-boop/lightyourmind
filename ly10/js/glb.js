/* LY10 — chargeur GLB (modèles légers de la ville) : instancing des répétitions, repli sur la géométrie simple si le chargement échoue.
   Groupes de maillage par suffixe de nom : « _tint » (teinte par instance), « _glow » (émissif, sans éclairage), sinon éclairé normal.
   Fichiers dans models/city/ (précachés : jeu hors ligne). Générés par tools/make_glb.py (Blender). */
(function () {
  'use strict';
  const LY = window.LY = window.LY || {};
  const NAMES = ['voiture_a', 'voiture_b', 'pieton', 'lampadaire', 'banc', 'arbre', 'palmier', 'poubelle', 'panneau', 'feux'];
  const G = LY.Glb = { ready: false, failed: false, models: {}, loaded: 0, wanted: NAMES.length, dir: 'models/city/', stats: { instances: 0, draws: 0 } };
  const mats = {};
  function mat(kind, shiny) {
    const k = kind + (shiny ? 's' : '');
    if (mats[k]) return mats[k];
    return mats[k] = kind === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true })
      : new THREE.MeshPhongMaterial({ vertexColors: true, shininess: shiny ? 38 : 0, specular: shiny ? 0x5a4a3a : 0 });
  }
  function part(mesh) {
    mesh.updateWorldMatrix(true, false);
    const geo = mesh.geometry.clone(); geo.applyMatrix4(mesh.matrixWorld);
    if (!geo.attributes.color) { // sécurité : sans couleurs de sommet, tout blanc
      const n = geo.attributes.position.count; geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    } else if (geo.attributes.color.itemSize === 4) { // r128 : couleur RGB
      const a = geo.attributes.color, n = a.count, o = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { o[i * 3] = a.getX(i); o[i * 3 + 1] = a.getY(i); o[i * 3 + 2] = a.getZ(i); }
      geo.setAttribute('color', new THREE.BufferAttribute(o, 3));
    }
    const nm = mesh.name || '';
    return { geo, kind: /glow/.test(nm) ? 'glow' : /tint/.test(nm) ? 'tint' : 'base' };
  }
  function loadOne(name) {
    return new Promise((res, rej) => new THREE.GLTFLoader().load(G.dir + name + '.glb', (gl) => {
      const parts = []; gl.scene.updateMatrixWorld(true);
      gl.scene.traverse((o) => { if (o.isMesh) parts.push(part(o)); });
      if (!parts.length) return rej(new Error(name + ' : aucun maillage'));
      G.models[name] = { parts }; G.loaded++; res();
    }, undefined, rej));
  }
  G.promise = (!THREE.GLTFLoader ? Promise.reject(new Error('GLTFLoader indisponible')) : Promise.all(NAMES.map(loadOne))).then(() => { G.ready = true; })
    .catch((e) => { G.failed = true; console.warn('LY10 : modèles GLB indisponibles, formes simples conservées.', e && e.message); });
  // tests : forcer l'échec (LY.Glb.dir = 'absent/' avant chargement n'est pas possible : le chargement démarre au script) — voir G.simulateFail
  G.simulateFail = function () { G.ready = false; G.failed = true; G.models = {}; };

  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), cc = new THREE.Color();

  /* Occlusion ambiante de contact : taches sombres douces au sol sous chaque objet (une seule instance de dessin). Force réglée par LY.gfx.ao (0 = coupée). */
  let aoTex = null;
  function aoTexture() {
    if (aoTex) return aoTex;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(20,10,4,0.85)'); g.addColorStop(0.55, 'rgba(20,10,4,0.38)'); g.addColorStop(1, 'rgba(20,10,4,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return aoTex = new THREE.CanvasTexture(c);
  }
  /* list : [{x, z, y, rx, rz, rot}] (rayons de la tache en mètres) */
  G.contactAO = function (list) {
    const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mt = new THREE.MeshBasicMaterial({ map: aoTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true });
    const im = new THREE.InstancedMesh(geo, mt, Math.max(1, list.length)); im.count = list.length; im.frustumCulled = false; im.renderOrder = 2;
    list.forEach((o, i) => { qq.setFromAxisAngle(up, o.rot || 0); m4.compose(vv.set(o.x, (o.y || 0.16) + 0.02, o.z), qq, ss.set(o.rx, 1, o.rz)); im.setMatrixAt(i, m4); });
    im.instanceMatrix.needsUpdate = true;
    const apply = () => { const a = (LY.gfx && LY.gfx.ao) || 0; im.visible = a > 0; mt.opacity = Math.min(1, a); };
    apply(); if (LY.gfx && LY.gfx.onChange) LY.gfx.onChange(apply);
    return im;
  };

  /* Place un modèle en N instances. list : [{x, y, z, rot, s, col}] → Group d'InstancedMesh (1 par groupe de matériaux). */
  G.place = function (name, list, o) {
    o = o || {};
    const M = G.models[name], grp = new THREE.Group(); grp.name = 'glb:' + name;
    if (!M || !list.length) return grp;
    for (const p of M.parts) {
      const im = new THREE.InstancedMesh(p.geo, mat(p.kind, o.shiny && p.kind === 'tint'), list.length);
      list.forEach((it, i) => {
        qq.setFromAxisAngle(up, it.rot || 0); const k = it.s || 1;
        m4.compose(vv.set(it.x, it.y || 0, it.z), qq, ss.set(k, k, k)); im.setMatrixAt(i, m4);
        if (p.kind === 'tint') im.setColorAt(i, cc.set(it.col === undefined ? 0xffffff : it.col));
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = p.kind !== 'glow' && o.shadow !== false; im.receiveShadow = p.kind !== 'glow'; im.frustumCulled = false;
      grp.add(im); G.stats.draws++;
    }
    G.stats.instances += list.length;
    return grp;
  };
  /* Instances dynamiques (mises à jour par image) : renvoie { group, set(i, x, y, z, rot, scale, col), count(n), flush() } */
  G.dynamic = function (name, max, o) {
    o = o || {}; const M = G.models[name], grp = new THREE.Group(), ims = [];
    if (!M) return null;
    for (const p of M.parts) {
      const im = new THREE.InstancedMesh(p.geo, mat(p.kind, false), max); im.count = 0; im.frustumCulled = false; im.userData.kind = p.kind;
      im.castShadow = p.kind !== 'glow' && o.shadow !== false; im.receiveShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (p.kind === 'tint') { im.setColorAt(0, cc.set(0xffffff)); im.instanceColor.setUsage(THREE.DynamicDrawUsage); }
      grp.add(im); ims.push(im);
    }
    return {
      group: grp,
      set(i, x, y, z, rot, sc, col, lean) {
        qq.setFromAxisAngle(up, rot); if (lean) { const l = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), lean); qq.multiply(l); }
        m4.compose(vv.set(x, y, z), qq, ss.set(sc, sc, sc));
        for (const im of ims) { im.setMatrixAt(i, m4); if (im.userData.kind === 'tint') im.setColorAt(i, cc.set(col)); }
      },
      count(n) { for (const im of ims) im.count = n; },
      flush() { for (const im of ims) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } }
    };
  };
})();
