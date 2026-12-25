/* Hors champ : beaucoup d'objets en série (transats, palmiers, étals, voitures…) étaient dessinés même dans le dos du joueur.
   Chacun reçoit ici une boule qui entoure tous ses exemplaires ; three.js l'écarte quand la boule sort du champ de la caméra (ou de celle des ombres).
   Rien ne change à l'écran. LY.horsChamp(scene, dt) : à appeler à chaque image, ne fouille la scène que toutes les 4 secondes. */
(function () {
  const LY = window.LY = window.LY || {}, T3 = THREE, s0 = new T3.Sphere(), m = new T3.Matrix4(), b = new T3.Sphere(), av = T3.Frustum.prototype.intersectsObject;
  const MARGE = 1.2;   // le vent et les petites animations débordent un peu de la forme de départ
  const NOMS = /^(piscine|rooftop|rueNuit|glb-ville|glb:|carrosserie|lyRocks|rues)/;
  function boule(o) {
    const I = o.instanceMatrix, k = o.boule; if (k.v === I.version && k.n === o.count) return k; k.v = I.version; k.n = o.count;
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); k.radius = -1;
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); b.copy(g.boundingSphere).applyMatrix4(m); if (k.radius < 0) { k.center.copy(b.center); k.radius = b.radius; continue; }
      const d = k.center.distanceTo(b.center); if (d + b.radius <= k.radius) continue; if (d + k.radius <= b.radius) { k.center.copy(b.center); k.radius = b.radius; continue; }
      const r = (d + k.radius + b.radius) / 2; k.center.lerp(b.center, (r - k.radius) / d); k.radius = r; }
    k.radius = Math.max(0, k.radius) + MARGE; return k;
  }
  T3.Frustum.prototype.intersectsObject = function (o) { return o.boule ? this.intersectsSphere(s0.copy(boule(o)).applyMatrix4(o.matrixWorld)) : av.call(this, o); };
  const nomme = (o) => { for (let u = o; u; u = u.parent) if (u.name && NOMS.test(u.name)) return u.name !== 'glb:humains'; return false; };
  let att = 2;
  LY.horsChamp = function (scene, dt) {
    if ((att -= dt) > 0) return; att = 4;
    scene.traverse((o) => { if (!o.isInstancedMesh || o.frustumCulled || o.boule || o.instanceMatrix.usage === T3.DynamicDrawUsage || o.geometry.isInstancedBufferGeometry || o.count > 400 || o.material.isShaderMaterial || !nomme(o)) return;
      o.boule = new T3.Sphere(); o.boule.v = -1; o.frustumCulled = true; });
  };
})();
