/* LY10 — postures réalistes : bassin ancré sur le siège, mains et pieds posés sur leurs appuis (IK CCD 2 os).
   Les cibles sont exprimées par rapport au bassin, dans le repère du personnage (x côté, y haut, z avant). */
(function () {
  'use strict';
  const LY = (window.LY = window.LY || {});
  const V3 = THREE.Vector3, Q = THREE.Quaternion;
  const PI = Math.PI;

  // base : clip glTF de départ ; legs/arms : angles procéduraux ; H/F : mains / pieds (null = pose de base gardée)
  const K = {
    assis:      { base: 'sit',   pro: [-1.45, 1.45, -0.55, -0.6], H: [[-0.2, 0.06, 0.3], [0.2, 0.06, 0.3]], F: [[-0.13, -0.44, 0.42], [0.13, -0.44, 0.42]], floor: true },
    accoude:    { base: 'idle',  stand: true, lean: 0.8, pro: [0, 0, -0.9, -0.9], H: [[-0.24, 0.14, 0.4], [0.24, 0.14, 0.4]], F: null },
    accroupi:   { base: 'sit',   pro: [-2.0, 2.3, -0.7, -0.4], H: [[-0.18, 0.12, 0.4], [0.18, 0.12, 0.4]], F: [[-0.17, -0.38, 0.2], [0.17, -0.38, 0.2]], floor: true },
    conducteur: { base: 'drive', pro: [-1.35, 1.2, -0.9, -0.5], H: [[-0.18, 0.32, 0.44], [0.18, 0.32, 0.44]], F: [[-0.13, -0.32, 0.66], [0.13, -0.32, 0.66]] },
    passager:   { base: 'sit',   pro: [-1.4, 1.3, -0.5, -0.7], H: [[-0.15, 0.06, 0.28], [0.15, 0.06, 0.28]], F: [[-0.14, -0.36, 0.58], [0.14, -0.36, 0.58]] },
    bus:        { base: 'idle',  stand: true, pro: [0, 0, -2.6, -0.3], H: [[-0.26, 0.28, 0.18], [0.2, 0.92, 0.06]], F: null },
    moto:       { base: 'drive', pro: [-1.2, 1.5, -1.0, -0.4], H: [[-0.3, 0.3, 0.5], [0.3, 0.3, 0.5]], F: [[-0.22, -0.33, 0.06], [0.22, -0.33, 0.06]] },
    velo:       { base: 'drive', pro: [-1.1, 1.2, -1.1, -0.3], H: [[-0.22, 0.38, 0.48], [0.22, 0.38, 0.48]], F: [[-0.15, -0.58, 0.14], [0.15, -0.6, -0.04]] },
    bateau:     { base: 'sit',   pro: [-1.5, 1.6, -0.8, -0.6], H: [[-0.36, 0.1, 0.36], [0.36, 0.1, 0.36]], F: [[-0.15, -0.26, 0.5], [0.15, -0.26, 0.5]] },
    capot:      { base: 'sit',   pro: [-1.4, 1.2, 0.5, -0.2], H: [[-0.24, 0.02, -0.12], [0.24, 0.02, -0.12]], F: [[-0.14, -0.6, 0.32], [0.14, -0.6, 0.32]] },
    cheval:     { base: 'drive', pro: [-1.1, 1.3, -0.7, -0.7], H: [[-0.12, 0.3, 0.4], [0.12, 0.3, 0.4]], F: [[-0.36, -0.55, 0.06], [0.36, -0.55, 0.06]], spread: 0.55 },
    grazelle:   { base: 'drive', pro: [-1.1, 1.3, -0.7, -0.7], H: [[-0.13, 0.3, 0.42], [0.13, 0.3, 0.42]], F: [[-0.4, -0.52, 0.08], [0.4, -0.52, 0.08]], spread: 0.6 },
    transat:    { base: 'idle',  tilt: 1.0, pro: [-0.5, 0.1, 0, 0], H: [[-0.31, 0.03, 0.02], [0.31, 0.03, 0.02]], F: [[-0.1, 0.02, 0.88], [0.1, 0.02, 0.88]] },
    sable:      { base: 'sit',   tilt: 0.38, pro: [-1.2, 0.9, 0.5, -0.1], H: [[-0.3, -0.07, -0.44], [0.3, -0.07, -0.44]], F: [[-0.15, -0.05, 0.62], [0.15, -0.05, 0.7]], floor: true },
    surf:       { base: 'sit',   pro: [-0.9, 1.2, -0.8, -0.4], H: [[-0.6, 0.45, 0.2], [0.6, 0.45, 0.2]], F: [[-0.4, -0.6, 0], [0.4, -0.6, 0]] },
    allonge:    { base: 'idle',  lie: true, pro: [0, 0, 0, 0], H: [[-0.3, 0.02, 0.1], [0.3, 0.02, 0.1]], F: null },
    etreinte:   { base: 'idle',  stand: true, pro: [0, 0, -1.2, -1.4], H: [[-0.2, 0.42, 0.3], [0.2, 0.42, 0.3]], F: null },
    cote:       { base: 'idle',  lie: true, pro: [-0.4, 0.6, -1.0, -0.8], H: [[-0.18, 0.4, 0.26], [0.18, 0.46, 0.22]], F: null }
  };
  const KINDS = Object.keys(K);

  const vJ = new V3(), vT = new V3(), vA = new V3(), vB = new V3(), tgt = new V3(), hp = new V3();
  const dq = new Q(), wq = new Q(), pq = new Q(), qy = new Q(), qx = new Q(), qs = new Q();
  const AX = new V3(1, 0, 0), AY = new V3(0, 1, 0);

  // chaînes [haut, bas] + extrémité, glTF ou procédural (repères ajoutés sous coude / genou)
  function rig(c) {
    if (c._rig && c._rig.g === !!c.gltf) return c._rig;
    let r;
    if (c.gltf) {
      const B = {}; c.gltf.g.traverse((o) => { if (o.isBone) B[o.name] = o; });
      const f = (re) => { for (const n in B) if (re.test(n)) return B[n]; return null; };
      r = { g: true, hip: f(/^pelvis$/i) || f(/hips|pelvis/i),
        arms: [[B.upperarm_l, B.lowerarm_l, B.hand_l], [B.upperarm_r, B.lowerarm_r, B.hand_r]],
        legs: [[B.thigh_l, B.calf_l, B.foot_l], [B.thigh_r, B.calf_r, B.foot_r]], head: B.head || f(/head/i) };
      // glTF : bras gauche du squelette = côté +x du personnage (il regarde +z) — on range [x-, x+]
      const lx = r.arms[0][2] ? (c.root.updateMatrixWorld(true), c.root.worldToLocal(r.arms[0][2].getWorldPosition(new V3())).x) : -1;
      if (lx > 0) { r.arms.reverse(); r.legs.reverse(); }
      if (!r.hip || r.arms.some((a) => !a[0] || !a[1] || !a[2]) || r.legs.some((a) => !a[0] || !a[1] || !a[2])) r = null;
    }
    if (!r) {
      const tip = (p, y) => { let o = p.children.find((ch) => ch.userData.tip); if (!o) { o = new THREE.Object3D(); o.userData.tip = 1; o.position.set(0, y, 0); p.add(o); } return o; };
      r = { g: false, hip: c.hips,
        arms: [[c.armL.s, c.armL.e, tip(c.armL.e, -0.31)], [c.armR.s, c.armR.e, tip(c.armR.e, -0.31)]],
        legs: [[c.legL.t, c.legL.k, tip(c.legL.k, -0.44)], [c.legR.t, c.legR.k, tip(c.legR.k, -0.44)]] };
    }
    c._rig = r; return r;
  }

  function ccd(chain, target, iters) {
    const tip = chain[2];
    for (let it = 0; it < iters; it++) {
      for (let j = 1; j >= 0; j--) {
        const J = chain[j];
        J.getWorldPosition(vJ); tip.getWorldPosition(vT);
        vA.subVectors(vT, vJ); vB.subVectors(target, vJ);
        if (vA.lengthSq() < 1e-8 || vB.lengthSq() < 1e-8) continue;
        dq.setFromUnitVectors(vA.normalize(), vB.normalize());
        J.getWorldQuaternion(wq); wq.premultiply(dq);
        J.parent.getWorldQuaternion(pq); pq.invert();
        J.quaternion.copy(pq.multiply(wq));
        J.updateMatrixWorld(true);
      }
      if (tip.getWorldPosition(vT).distanceTo(target) < 0.008) break;
    }
  }

  // pose de base procédurale (le glTF part du clip choisi)
  function proBase(c, k) {
    const [th, kn, sh, el] = k.pro;
    c.hips.position.y = 0.95; c.torso.rotation.set(0, 0, 0); c.head.rotation.set(0, 0, 0);
    for (const L of [c.legL, c.legR]) { L.t.rotation.set(th, 0, 0); L.k.rotation.set(kn, 0, 0); }
    if (k.spread) { c.legL.t.rotation.z = -k.spread; c.legR.t.rotation.z = k.spread; }
    for (const A of [c.armL, c.armR]) { A.s.rotation.set(sh, 0, 0); A.e.rotation.set(el, 0, 0); }
  }

  /* a : { x, y, z (bassin, monde), yaw, spin (allongé sur le côté), floor (sol des pieds), H, F (cibles monde optionnelles),
          keepHip (ne pas déplacer la racine : héros en selle) } */
  function apply(c, kind, a) {
    const k = K[kind]; if (!k) return null;
    a = a || {};
    const r = rig(c);
    if (!r.g && !a.keepHip) proBase(c, k);
    const root = c.root;
    if (!a.keepHip) {
      // orientation : lacet, puis allongé (tête vers -z du lacet) et rotation sur le côté
      qy.setFromAxisAngle(AY, a.yaw || 0);
      qx.setFromAxisAngle(AX, (k.lie ? -PI / 2 : k.tilt ? -k.tilt : 0) + (a.pente || 0)); // pente : sol incliné, tête vers le haut
      qs.setFromAxisAngle(AY, k.lie ? (a.spin || 0) : 0);
      root.quaternion.copy(qy).multiply(qx).multiply(qs);
      root.updateMatrixWorld(true);
      if (k.stand && a.floor !== undefined) root.position.set(a.x, a.floor, a.z);
      else {
        r.hip.getWorldPosition(hp);
        root.position.x += a.x - hp.x; root.position.y += a.y - hp.y; root.position.z += a.z - hp.z;
      }
      root.updateMatrixWorld(true);
    } else root.updateMatrixWorld(true);
    r.hip.getWorldPosition(hp);
    const yaw = a.keepHip ? new THREE.Euler().setFromQuaternion(root.getWorldQuaternion(wq), 'YXZ').y : (a.yaw || 0);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const W = (o) => tgt.set(hp.x + o[0] * cy + o[2] * sy, hp.y + o[1], hp.z - o[0] * sy + o[2] * cy);
    const res = { H: [], F: [] };
    const iters = a.iters || 10;
    // buste penché (accoudé en avant, capot en arrière) : juste assez pour que les mains atteignent leurs appuis, borné par k.lean
    const HT = [0, 1].map((i) => (a.H && a.H[i]) ? a.H[i].clone() : (k.H ? W(k.H[i]).clone() : null));
    if (k.lean && HT[0] && HT[1]) {
      let sp = r.arms[1][0]; while (sp.parent && sp.parent !== r.hip) sp = sp.parent;
      if (sp.parent === r.hip) {
        const arm = r.arms[1], len = arm[0].getWorldPosition(vA).distanceTo(arm[1].getWorldPosition(vB)) + vB.distanceTo(arm[2].getWorldPosition(vT));
        const ax = AX.clone().applyQuaternion(root.getWorldQuaternion(wq)), st = 0.07 * Math.sign(k.lean);
        for (let i = 0, l = 0; i < 12 && l < Math.abs(k.lean); i++, l += 0.07) {
          if (Math.max(r.arms[0][0].getWorldPosition(vA).distanceTo(HT[0]), arm[0].getWorldPosition(vB).distanceTo(HT[1])) < len * 0.95) break;
          dq.setFromAxisAngle(ax, st); sp.getWorldQuaternion(wq); wq.premultiply(dq);
          sp.parent.getWorldQuaternion(pq); pq.invert(); sp.quaternion.copy(pq.multiply(wq)); sp.updateMatrixWorld(true);
        }
      }
    }
    for (let i = 0; i < 2; i++) {
      if (a.H && a.H[i]) tgt.copy(a.H[i]); else if (k.H) W(k.H[i]); else continue;
      ccd(r.arms[i], tgt, iters); res.H.push(tgt.clone());
    }
    for (let i = 0; i < 2; i++) {
      if (a.F && a.F[i]) tgt.copy(a.F[i]);
      else if (k.F) { W(k.F[i]); if (k.floor && a.floor !== undefined) tgt.y = a.floor + 0.09; }
      else continue;
      ccd(r.legs[i], tgt, iters); res.F.push(tgt.clone());
    }
    c.posture = { kind, H: res.H, F: res.F };
    if (LY.retarget) LY.retarget(c);
    return res;
  }

  // positions monde des mains et des pieds (pour les tests)
  function ends(c) {
    const r = rig(c); c.root.updateMatrixWorld(true);
    const p = (o) => o.getWorldPosition(new V3());
    return { H: r.arms.map((a) => p(a[2])), F: r.legs.map((l) => p(l[2])), hip: p(r.hip) };
  }

  // écart max entre extrémités et appuis de la dernière posture
  function error(c) {
    if (!c.posture) return 9;
    const e = ends(c); let m = 0;
    c.posture.H.forEach((t, i) => { m = Math.max(m, e.H[i].distanceTo(t)); });
    c.posture.F.forEach((t, i) => { m = Math.max(m, e.F[i].distanceTo(t)); });
    return m;
  }

  // personnage figé dans une posture : clip de base stabilisé puis IK une fois (refait si le modèle glTF arrive)
  function freeze(c, kind, a) {
    const k = K[kind];
    for (let i = 0; i < 6; i++) LY.animate(c, 0.5, k.base, 0, 0, 0);
    c._frz = { kind, a, g: !!c.gltf };
    return apply(c, kind, a);
  }
  function refresh(c) { if (c._frz && c._frz.g !== !!c.gltf) freeze(c, c._frz.kind, c._frz.a); }

  /* Pilote en selle : la racine (enfant de v.m.seat) est recalée pour poser le bassin sur la selle,
     puis mains sur les poignées et pieds sur les repose-pieds (cibles prises dans le repère incliné de la moto). */
  function ride(c, v, iters) {
    const f = LY.bikeFit && LY.bikeFit(v.spec), tilt = v.m && v.m.tilt;
    if (!f || !tilt) return apply(c, 'moto', { keepHip: true, iters });
    const r = rig(c), root = c.root;
    root.position.set(0, 0, 0); tilt.updateMatrixWorld(true);
    r.hip.getWorldPosition(hp); tilt.worldToLocal(hp);
    root.position.x -= hp.x; root.position.y += f.seat[0] + 0.1 - hp.y; root.position.z += f.seat[1] + 0.13 - hp.z;
    root.updateMatrixWorld(true);
    const P = (x, y, z) => tilt.localToWorld(new V3(x, y, z));
    const [bx, by, bz] = f.bar, [px, py, pz] = f.peg;
    // buste penché vers le guidon : assez pour que les bras l'atteignent (borné), tête relevée d'autant
    let sp = r.arms[1][0]; while (sp.parent && sp.parent !== r.hip) sp = sp.parent;
    if (sp.parent === r.hip) {
      const arm = r.arms[1], len = arm[0].getWorldPosition(vA).distanceTo(arm[1].getWorldPosition(vB)) + vB.distanceTo(arm[2].getWorldPosition(vT));
      const grip = P(bx, by, bz), ax = new V3(1, 0, 0).applyQuaternion(tilt.getWorldQuaternion(wq));
      let lean = 0;
      for (let i = 0; i < 11 && lean < 1.2; i++) {
        if (arm[0].getWorldPosition(vA).distanceTo(grip) < len * 0.94) break;
        dq.setFromAxisAngle(ax, 0.12); sp.getWorldQuaternion(wq); wq.premultiply(dq);
        sp.parent.getWorldQuaternion(pq); pq.invert(); sp.quaternion.copy(pq.multiply(wq)); sp.updateMatrixWorld(true);
        lean += 0.12;
      }
      const hd = r.g ? r.head : c.head;
      if (hd && lean) { dq.setFromAxisAngle(ax, -lean * 0.8); hd.getWorldQuaternion(wq); wq.premultiply(dq);
        hd.parent.getWorldQuaternion(pq); pq.invert(); hd.quaternion.copy(pq.multiply(wq)); hd.updateMatrixWorld(true); }
    }
    return apply(c, 'moto', { keepHip: true, iters, H: [P(-bx, by, bz), P(bx, by, bz)], F: [P(-px, py, pz), P(px, py, pz)] });
  }

  LY.Postures = { K, KINDS, apply, ride, ends, error, freeze, refresh, base: (kind) => K[kind] && K[kind].base };
})();
