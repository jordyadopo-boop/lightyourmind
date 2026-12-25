/* LY10 — personnages glTF riggés (Quaternius, CC0) : chargement, vêtements par shader, coiffures, mixage d'animations.
   Si le chargement échoue, les personnages procéduraux de character.js restent en place. */
(function () {
  'use strict';
  const LY = window.LY;
  const M = LY.Models = { ready: false, failed: false, pending: [] };
  const DIR = 'models/';
  const procMake = LY.makeCharacter, procAnim = LY.animate;
  // vitesse naturelle de chaque clip (m/s), mesurée sur le pied d'appui → le pied ne glisse pas au sol
  const NAT = { walk: 1.0, jog: 4.2, sprint: 6.0 };
  const CLIPS = { idle: 'Idle_Loop', walk: 'Walk_Loop', jog: 'Jog_Fwd_Loop', sprint: 'Sprint_Loop', drive: 'Driving_Loop',
    dance: 'Dance_Loop', air: 'Jump_Loop', talk: 'Idle_Talking_Loop', sit: 'Sitting_Idle_Loop' };
  const HAIR_M = ['Hair_SimpleParted', 'Hair_Buzzed', 'Hair_SimpleParted', 'Hair_Buzzed'];
  const HAIR_F = ['Hair_Long', 'Hair_Buns', 'Hair_BuzzedFemale', 'Hair_Long'];

  /* ---------- Vêtements : masques en espace de liaison (avant skinning), stables en mouvement ---------- */
  const CLOTH_VS_HEAD = `varying vec3 vBind; attribute vec3 smoothNormal; uniform float uSleeve, uLeg, uNeck, uWaist;
    float clMaskV(vec3 p){ float ax = abs(p.x);
      float legs = step(p.y, uWaist) * step(uLeg, p.y) * step(0.06, p.y);
      float torso = step(uWaist - 0.02, p.y) * step(p.y, uNeck - 0.04) * step(ax, 0.21);
      float sl = step(0.17, ax) * step(ax, uSleeve - 0.02) * step(1.16, p.y);
      return max(max(legs, torso), sl); }
    `;
  const CLOTH_FS_HEAD = `varying vec3 vBind;
    uniform vec3 uTop, uPants, uShoes, uJacket; uniform float uSleeve, uLeg, uNeck, uWaist, uPrint, uJk, uGap0, uGap1, uBelt, uBtn;
    float clH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float clN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(clH(i), clH(i + vec3(1,0,0)), f.x), mix(clH(i + vec3(0,1,0)), clH(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(clH(i + vec3(0,0,1)), clH(i + vec3(1,0,1)), f.x), mix(clH(i + vec3(0,1,1)), clH(i + vec3(1,1,1)), f.x), f.y), f.z); }
    `;
  // cl.x = vêtement (0/1), cl.y = rugosité
  const CLOTH_FS_BODY = `
    vec3 bp = vBind; float ax = abs(bp.x);
    float shoe = step(bp.y, 0.095 + 0.03 * step(0.0, bp.z));
    float legs = step(bp.y, uWaist) * step(uLeg, bp.y) * (1.0 - shoe);
    float torso = step(uWaist - 0.02, bp.y) * step(bp.y, uNeck - 0.05 * smoothstep(0.03, 0.0, ax) * step(0.0, bp.z)) * step(ax, 0.2);
    float sleeve = step(0.19, ax) * step(ax, uSleeve) * step(1.18, bp.y);
    float top = max(torso, sleeve) * (1.0 - legs) * (1.0 - shoe) * (1.0 - step(uGap0, bp.y) * step(bp.y, uGap1));
    float weave = clN(bp * 260.0) * 0.08 + clN(bp * vec3(9.0, 34.0, 9.0)) * 0.12;
    float fold = clN(vec3(bp.x * 14.0, bp.y * 5.0, bp.z * 14.0)) * 0.12;
    vec3 tc = uTop * (0.9 + weave - fold);
    tc = mix(tc, tc * 1.35 + 0.04, uPrint * step(0.6, clN(bp * 22.0)) * torso);
    float jfront = step(0.0, bp.z) * step(ax, 0.07) * torso;
    tc = mix(tc, uJacket * (0.85 + weave * 1.4 - fold), uJk * (1.0 - jfront));
    vec3 pc = uPants * (0.88 + weave * 1.3 - fold * 1.4);
    float seam = smoothstep(0.004, 0.0, abs(ax - 0.1)) * legs * 0.25;
    pc *= 1.0 - seam;
    // ourlets (bas de manche, de jambe, encolure) : fine bande plus sombre, couture surpiquée
    float hemS = smoothstep(0.018, 0.0, abs(ax - uSleeve + 0.008)) * sleeve;
    float hemL = smoothstep(0.016, 0.0, abs(bp.y - uLeg - 0.008)) * legs * step(0.02, uLeg + 0.03);
    float hemN = smoothstep(0.014, 0.0, abs(bp.y - uNeck + 0.06)) * torso * step(0.0, bp.z) * step(ax, 0.06);
    tc *= 1.0 - 0.22 * max(hemS, hemN) * (1.0 - uJk); pc *= 1.0 - 0.25 * hemL;
    // patte de boutonnage (chemise) : boutons nacrés tous les 7 cm
    float pl = uBtn * step(0.0, bp.z) * smoothstep(0.012, 0.004, ax) * torso * (1.0 - uJk);
    float bt = pl * smoothstep(0.007, 0.003, length(vec2(ax, mod(bp.y, 0.07) - 0.035)));
    tc = mix(tc, tc * 0.82, pl * 0.6); tc = mix(tc, vec3(0.93, 0.86, 0.74), bt);
    // ceinture de cuir + boucle laiton
    float belt = uBelt * step(uWaist - 0.045, bp.y) * step(bp.y, uWaist + 0.005) * step(ax, 0.2) * (1.0 - shoe);
    float buckle = belt * step(0.0, bp.z) * step(ax, 0.024);
    pc = mix(pc, mix(vec3(0.23, 0.14, 0.09), vec3(0.78, 0.58, 0.3), buckle), belt);
    tc = mix(tc, mix(vec3(0.23, 0.14, 0.09), vec3(0.78, 0.58, 0.3), buckle), belt * (1.0 - uJk));
    // chaussures : semelle claire, bout renforcé, lacets
    float toe = step(0.07, bp.z) * step(bp.y, 0.06);
    float lace = step(0.02, bp.z) * step(bp.z, 0.09) * step(0.05, bp.y) * step(ax, 0.1) * step(abs(mod(bp.z, 0.018) - 0.009), 0.0025);
    vec3 sc = uShoes * (0.85 + weave - 0.12 * toe) * (1.0 - 0.3 * lace) + vec3(0.25) * step(bp.y, 0.022);
    float cloth = max(max(top, legs), shoe);
    diffuseColor.rgb = mix(diffuseColor.rgb, top * tc + legs * pc + shoe * sc, cloth);
    `;
  /* normales lissées (relief musculaire effacé sous les vêtements) */
  function smoothNormals(geo, iters) {
    const P = geo.attributes.position, N = geo.attributes.normal, n = P.count;
    const key = new Map(), grp = new Int32Array(n); let ng = 0;
    for (let i = 0; i < n; i++) {
      const k = Math.round(P.getX(i) * 2000) + ',' + Math.round(P.getY(i) * 2000) + ',' + Math.round(P.getZ(i) * 2000);
      let g = key.get(k); if (g === undefined) { g = ng++; key.set(k, g); } grp[i] = g;
    }
    const nb = Array.from({ length: ng }, () => new Set());
    const idx = geo.index ? geo.index.array : null, tc = idx ? idx.length : n;
    for (let t = 0; t < tc; t += 3) {
      const a = grp[idx ? idx[t] : t], b = grp[idx ? idx[t + 1] : t + 1], c = grp[idx ? idx[t + 2] : t + 2];
      nb[a].add(b); nb[a].add(c); nb[b].add(a); nb[b].add(c); nb[c].add(a); nb[c].add(b);
    }
    let cur = new Float32Array(ng * 3);
    for (let i = 0; i < n; i++) { const g = grp[i] * 3; cur[g] += N.getX(i); cur[g + 1] += N.getY(i); cur[g + 2] += N.getZ(i); }
    const adj = nb.map((s) => Array.from(s));
    for (let it = 0; it < iters; it++) {
      const nx = new Float32Array(ng * 3);
      for (let g = 0; g < ng; g++) {
        let x = cur[g * 3], y = cur[g * 3 + 1], z = cur[g * 3 + 2];
        for (const h of adj[g]) { x += cur[h * 3]; y += cur[h * 3 + 1]; z += cur[h * 3 + 2]; }
        const l = Math.hypot(x, y, z) || 1; nx[g * 3] = x / l; nx[g * 3 + 1] = y / l; nx[g * 3 + 2] = z / l;
      }
      cur = nx;
    }
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const g = grp[i] * 3; out[i * 3] = cur[g]; out[i * 3 + 1] = cur[g + 1]; out[i * 3 + 2] = cur[g + 2]; }
    geo.setAttribute('smoothNormal', new THREE.BufferAttribute(out, 3));
  }

  function clothMaterial(src, o) {
    const m = src.clone();
    m.userData.u = {
      uTop: { value: new THREE.Color(o.top) }, uPants: { value: new THREE.Color(o.pants) }, uShoes: { value: new THREE.Color(o.shoes) },
      uSleeve: { value: o.sleeve }, uLeg: { value: o.leg }, uNeck: { value: o.female ? 1.47 : 1.53 }, uWaist: { value: o.female ? 0.98 : 1.0 },
      uPrint: { value: o.print }, uJacket: { value: new THREE.Color(0x5a3a26) }, uJk: { value: 0 }, uGap0: { value: 9 }, uGap1: { value: 9 },
      uBelt: { value: 1 }, uBtn: { value: 0 }
    };
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, this.userData.u);
      sh.vertexShader = CLOTH_VS_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(vec3(normal), smoothNormal, 0.85 * clMaskV(position)));\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif');
      sh.fragmentShader = CLOTH_FS_HEAD + sh.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + CLOTH_FS_BODY)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, geometryNormal, cloth * 0.9));')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.82 - 0.35 * shoe, cloth);');
    };
    return m;
  }

  /* ---------- Chargement ---------- */
  function loadAll() {
    if (!THREE.GLTFLoader || !THREE.SkeletonUtils) return Promise.reject(new Error('GLTFLoader indisponible'));
    const L = new THREE.GLTFLoader(), tl = new THREE.TextureLoader();
    const glb = (f) => new Promise((res, rej) => L.load(DIR + f, res, undefined, rej));
    const tex = (f) => new Promise((res) => tl.load(DIR + f, (t) => { t.flipY = false; t.encoding = THREE.sRGBEncoding; res(t); }, undefined, () => res(null)));
    return Promise.all([glb('male.glb'), glb('female.glb'), glb('hair.glb'), glb('anims.glb'), tex('skin_male_light.jpg'), tex('skin_female_light.jpg')]);
  }
  function prepTemplate(g, lightSkin) {
    const s = g.scene; s.updateMatrixWorld(true);
    let body = null;
    s.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.frustumCulled = false; // la sphère de liaison en T-pose coupe à tort en mouvement
      if (!body || o.geometry.attributes.position.count > body.geometry.attributes.position.count) body = o;
    });
    const t = { scene: s, bodyName: body.name, bodyMat: body.material, lightSkin };
    body.material.envMapIntensity = 0.3;
    smoothNormals(body.geometry, 10);
    return t;
  }

  M.promise = loadAll().then(([male, female, hair, anims, lm, lf]) => {
    M.male = prepTemplate(male, lm); M.female = prepTemplate(female, lf);
    hair.scene.updateMatrixWorld(true);
    M.hair = {};
    hair.scene.children.forEach((n) => {
      let mesh = null; n.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
      if (!mesh) return;
      mesh.updateMatrixWorld(true);
      M.hair[n.name] = { geo: mesh.geometry, mat: mesh.material, world: mesh.matrixWorld.clone() };
    });
    M.clips = {};
    anims.animations.forEach((c) => { M.clips[c.name] = c; });
    M.ready = true;
    const p = M.pending; M.pending = [];
    p.forEach(upgrade);
  }).catch((e) => {
    M.failed = true; M.pending.forEach((c) => { c.hips.visible = true; }); M.pending = []; // repli : silhouette humaine détaillée
    console.warn('LY10 : modèles glTF indisponibles, personnages procéduraux conservés.', e && e.message);
  });

  /* ---------- Construction d'un personnage glTF ---------- */
  const skinCache = {};
  function lum(hex) { const c = new THREE.Color(hex); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11; }
  function build(c) {
    const o = c.opts, T = o.female ? M.female : M.male;
    const g = THREE.SkeletonUtils.clone(T.scene);
    const rnd = c.seed;
    let body = null, brows = null;
    g.traverse((m) => {
      if (!m.isSkinnedMesh) return;
      m.frustumCulled = false;
      if (m.name === T.bodyName) body = m; else if (/brow|^face$/i.test(m.name)) brows = m;
      m.castShadow = o.shadow !== false || LY.gfx.lod >= 2;
    });
    // peau : texture foncée d'origine, ou claire teintée
    const L = lum(o.skin);
    const src = T.bodyMat;
    let base = src;
    if (L > 0.42 && T.lightSkin) {
      const k = (o.female ? 'f' : 'm');
      if (!skinCache[k]) { skinCache[k] = src.clone(); skinCache[k].map = T.lightSkin; }
      base = skinCache[k];
    }
    const cl = {
      top: o.top, pants: o.pants, shoes: o.shoes != null ? o.shoes : [0x2a1e18, 0xe8dccb, 0x5a3a26, 0x1a1412][Math.floor(rnd * 4000) % 4], female: o.female,
      sleeve: o.sleeve != null ? o.sleeve : (rnd < 0.45 ? 0.34 : 0.71),
      leg: o.leg != null ? o.leg : (o.female && rnd > 0.7 ? 0.52 : 0.0),
      print: rnd > 0.8 ? 1 : 0
    };
    const mat = clothMaterial(base, cl);
    const tint = new THREE.Color(o.skin), ref = new THREE.Color(L > 0.42 ? 0xd9a07a : 0x8a5a3a);
    mat.color.setRGB(Math.min(1.25, tint.r / ref.r), Math.min(1.25, tint.g / ref.g), Math.min(1.25, tint.b / ref.b));
    body.material = mat;
    if (brows) { brows.material = brows.material.clone(); brows.material.color.set(o.hair); }
    // coiffure, accrochée à l'os Head (mesh positionné en pose de liaison)
    const head = g.getObjectByName('Head');
    const styles = o.female ? HAIR_F : HAIR_M;
    const names = [o.hairStyle || styles[Math.floor(rnd * 997) % styles.length]];
    if (!o.female && (o.beard || (o.beard == null && rnd > 0.6))) names.push('Hair_Beard');
    const hairMat = (M.hair[names[0]] || {}).mat;
    names.forEach((n) => {
      const H = M.hair[n]; if (!H || !head) return;
      const sk = body.skeleton, bi = sk.bones.findIndex((b) => b.name === 'Head');
      const hm = H.mat.clone(); hm.color.set(o.hair).multiplyScalar(2.2); hm.side = THREE.DoubleSide;
      if (hairMat && n === 'Hair_Beard') hm.map = H.mat.map;
      const mesh = new THREE.Mesh(H.geo, hm);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.multiplyMatrices(sk.boneInverses[bi], H.world);
      mesh.castShadow = body.castShadow;
      head.add(mesh);
    });
    // animations
    const mixer = new THREE.AnimationMixer(g);
    const acts = {}, w = {};
    for (const k in CLIPS) {
      const clip = M.clips[CLIPS[k]]; if (!clip) continue;
      const a = mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); acts[k] = a; w[k] = 0;
      a.time = rnd * clip.duration;
    }
    w.idle = 1; if (acts.idle) acts.idle.setEffectiveWeight(1);
    // plante des pieds : chaque clip enfonce les semelles de 2 à 10 cm sous l'origine → creux mesuré une fois par modèle et par clip
    if (!T.lifts) T.lifts = soleLifts(g, body, mixer, acts);
    g.position.y = T.lifts.idle || 0;
    return { g, body, mixer, acts, w, mat, t: 0, lifts: T.lifts };
  }

  function soleLifts(g, body, mixer, acts) {
    const P = body.geometry.attributes.position, v = new THREE.Vector3(), out = {}, keep = {};
    for (const k in acts) { keep[k] = [acts[k].time, acts[k].getEffectiveWeight()]; acts[k].setEffectiveWeight(0); }
    let low = null; // indices des sommets du bas du corps (repérés sur la première pose)
    const sole = () => {
      mixer.update(0); g.updateMatrixWorld(true); body.skeleton.update(); let mn = Infinity; const L = [];
      const n = low ? low.length : P.count;
      for (let j = 0; j < n; j++) { const i = low ? low[j] : j; v.fromBufferAttribute(P, i); body.boneTransform(i, v); v.applyMatrix4(body.matrixWorld); if (v.y < mn) mn = v.y; if (!low && v.y < 0.35) L.push(i); }
      if (!low) low = L; return mn;
    };
    const foot = body.skeleton.bones.find((b) => /^foot_l$/i.test(b.name)), fp = new THREE.Vector3();
    out.ph = {}; // phase de pose du pied gauche (pied le plus en avant) → synchro des pas entre marche / course / sprint
    for (const k in acts) {
      if (k === 'sit' || k === 'drive' || k === 'air') continue;
      const a = acts[k], d = a.getClip().duration; let mn = Infinity; a.setEffectiveWeight(1);
      for (let s = 0; s < 12; s++) { a.time = d * s / 12; mn = Math.min(mn, sole()); }
      if (foot && NAT[k]) {
        let bz = -Infinity, bs = 0;
        for (let s = 0; s < 24; s++) { a.time = d * s / 24; mixer.update(0); g.updateMatrixWorld(true); g.worldToLocal(foot.getWorldPosition(fp)); if (fp.z > bz) { bz = fp.z; bs = s / 24; } }
        out.ph[k] = bs;
      }
      a.setEffectiveWeight(0); out[k] = isFinite(mn) ? -mn : 0;
    }
    for (const k in acts) { acts[k].time = keep[k][0]; acts[k].setEffectiveWeight(keep[k][1]); }
    mixer.update(0); return out;
  }


  /* ---------- Rendu commun : même maillage, peau, cheveux et tissus que la foule (LY.Glb) ----------
     Le squelette du modèle glTF continue de jouer ses clips (marche, assis, volant, danse…) mais reste invisible :
     à chaque pose on recale le squelette de 22 os des humains sur ses articulations (voir LY.Glb.vivant). */
  const QN = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'];
  ['l', 'r'].forEach((s) => ['clavicle', 'upperarm', 'lowerarm', 'hand', 'middle_01', 'thigh', 'calf', 'foot', 'ball', 'ball_leaf'].forEach((b) => QN.push(b + '_' + s)));
  const vT = new THREE.Vector3(), mI = new THREE.Matrix4(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), sT = new THREE.Vector3();
  const CQ = new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1), CQt = CQ.clone().transpose(); // repère glTF (avant +z) → humains (x avant, z droite)
  function hashLook(o) { let h = 2166136261; for (const v of [o.top, o.pants, o.skin, o.hair, o.female ? 7 : 3]) { h ^= (v || 0) >>> 0; h = Math.imul(h, 16777619) >>> 0; } return h / 4294967296; }
  const AN = { Head: 'head', neck_01: 'neck', lowerarm_l: 'lowerarm_L' }, mH = new THREE.Matrix4(),
    RY = new THREE.Matrix4().makeRotationY(-Math.PI / 2), RYi = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  function vivant(c, G) {
    if (!LY.Glb || !LY.Glb.vivant) return;
    const o = c.opts;
    const H = LY.Glb.vivant({ female: !!o.female, skin: o.skin, hair: o.hair, top: o.top, pants: o.pants, seed: o.ped ? c.seed : hashLook(o), shadow: G.body.castShadow, lunettes: o.lunettes, variant: o.variant });
    if (!H) return;
    const bones = {}; G.body.skeleton.bones.forEach((b) => { if (QN.indexOf(b.name) >= 0) bones[b.name] = b; });
    if (QN.some((n) => !bones[n])) { H.dispose(); return; }
    // rotation de l'os Head en pose de liaison, exprimée dans le repère du personnage
    c.root.updateMatrixWorld(true);
    const bi = G.body.skeleton.bones.indexOf(bones.Head);
    mI.copy(c.root.matrixWorld).invert().multiply(G.body.matrixWorld).multiply(new THREE.Matrix4().copy(G.body.skeleton.boneInverses[bi]).invert());
    const headBind = new THREE.Quaternion(); mI.decompose(vT, headBind, sT); headBind.invert();
    G.g.traverse((m) => { if (m.isMesh) m.visible = false; });
    c.root.add(H.mesh);
    const ancres = {};
    G.viv = { H, bones, headBind, P: { headD: new THREE.Matrix4() }, n: 0, ancres,
      /* accessoires (chapeau, lunettes, chaîne, montre) : groupe qui suit l'os équivalent du nouveau maillage ; decal = écart de repos avec l'os riggé */
      ancre(q, qRepos) {
        const nom = AN[q]; if (!nom) return null;
        if (!ancres[nom]) { const g = new THREE.Group(); g.matrixAutoUpdate = false; c.root.add(g); ancres[nom] = g; }
        const r = H.repos(nom), decal = new THREE.Vector3(-r.z, r.y, r.x).sub(vT.fromArray(qRepos));
        return { g: ancres[nom], decal };
      } };
    c.setTop = (hex) => { c.opts.top = hex; H.couleurs(hex, c.opts.pants); };
  }
  function retarget(c, G, pur) {
    const V = G.viv, P = V.P;
    if (!V.capte && LY.Demarche) V.capte = (Gm, Hp, h, v) => LY.Demarche.pose(c, Gm, Hp, h, v);
    P.sol = !pur && (c.st === 'idle' || c.st === 'move' || c.st === 'dance');
    P.capte = pur ? null : V.capte;  // pose écrite à la main : squelette d'origine seul
    // niveau de détail : au-delà de 45 m la pose est recalculée une image sur trois
    const cam = LY.camera; if (cam) { c.root.getWorldPosition(vT); if (vT.distanceToSquared(cam.position) > 2025 && (V.n++ % 3)) return; }
    G.g.updateMatrixWorld(true);
    mI.copy(c.root.matrixWorld).invert();
    for (const n of QN) {
      const p = P[n] || (P[n] = new THREE.Vector3());
      vT.setFromMatrixPosition(V.bones[n].matrixWorld).applyMatrix4(mI);
      p.set(vT.z, vT.y, -vT.x);
    }
    const hm = mH.multiplyMatrices(mI, V.bones.Head.matrixWorld); hm.decompose(vT, qA, sT);
    qA.multiply(V.headBind); P.headD.makeRotationFromQuaternion(qA).premultiply(CQ).multiply(CQt);
    V.H.poser(P);
    for (const nom in V.ancres) { const g = V.ancres[nom]; V.H.ancre(nom, g.matrix); g.matrix.premultiply(RY).multiply(RYi); g.matrixWorldNeedsUpdate = true; }
  }

  /** Recalcule le corps vivant après une pose écrite à la main sur les os (postures, nage). */
  LY.retarget = (c) => { const G = c.gltf; if (G && G.viv) { G.viv.n = 0; retarget(c, G, true); } };

  function upgrade(c) {
    if (c.gltf || !M.ready) return;
    try {
      const G = build(c);
      c.root.children.forEach((ch) => { if (ch === c.hips) ch.visible = false; });
      c.root.add(G.g);
      c.gltf = G;
      c.setTop = (hex) => { c.opts.top = hex; G.mat.userData.u.uTop.value.set(hex); };
      vivant(c, G);
      if (G.viv) retarget(c, G);
      else if (LY.Glb && LY.Glb.promise && !LY.Glb.ready) LY.Glb.promise.then(() => { if (!G.viv && c.gltf === G) { vivant(c, G); if (G.viv) retarget(c, G); } });  // foule GLB pas encore prête (têtes en cours) : greffe dès qu'elle l'est, jamais le maillage riggé brut
      if (c.opts.pose) LY.animate(c, 1, c.opts.pose, 0, 0, 0); // pose d'emblée (ex. pilote assis) même si sa boucle d'animation est en pause
    } catch (e) {
      c.hips.visible = true;
      console.warn('LY10 : personnage glTF non construit', e && e.message);
    }
  }

  LY.makeCharacter = function (o) {
    const c = procMake(o);
    c.seed = Math.random();
    (LY.walkers = LY.walkers || []).push(c); // registre de tous les personnages (test orientation visage/marche)
    const want = !c.opts.ped || LY.gfx.gltfPeds;
    if (want && !M.failed) { if (M.ready) upgrade(c); else { c.hips.visible = false; M.pending.push(c); } } // jamais d'ébauche visible avant le modèle 3D
    return c;
  };

  /* ---------- Mixage : poids cibles selon l'état et la vitesse ---------- */
  const tgt = {};
  function targets(state, speed, style) {
    for (const k in CLIPS) tgt[k] = 0;
    if (state === 'move') {
      const s = speed;
      if (s < 0.15) tgt.idle = 1;
      else if (s < 2.4) { const k = Math.min(1, s / 0.6); tgt.idle = 1 - k; tgt.walk = k; }
      else if (s < 3.4) { const k = (s - 2.4); tgt.walk = 1 - k; tgt.jog = k; }
      else if (s < 5.2) tgt.jog = 1;
      else if (s < 6.0) { const k = (s - 5.2) / 0.8; tgt.jog = 1 - k; tgt.sprint = k; }
      else tgt.sprint = 1;
    } else if (state === 'air') tgt.air = 1;
    else if (state === 'dance') { if (style === 1 || style === 3) { tgt.dance = 0.7; tgt.talk = 0.3; } else tgt.dance = 1; }
    else if (state === 'wipe') tgt.talk = 1;
    else if (state === 'drive') tgt.drive = 1;
    else if (state === 'sit') tgt.sit = 1;
    else tgt.idle = 1;
    return tgt;
  }
  LY.animate = function (c, dt, state, speed, t, style) {
    c.st = state; c.stT = t;
    const G = c.gltf;
    if (!G) return procAnim(c, dt, state, speed, t, style);
    // qualité basse : les passants s'animent une image sur deux (temps cumulé, déterministe ; jamais la 1re image, pose de repos)
    if (c.opts.ped && LY.gfx.lod === 0) { G.acc = (G.acc || 0) + dt; G.fr = (G.fr || 0) + 1; if ((G.fr & 1) === 0) return; dt = G.acc; G.acc = 0; }
    const tg = targets(state, speed || 0, style);
    const k = 1 - Math.exp(-dt * (state === 'air' ? 12 : 8));
    for (const n in G.acts) {
      G.w[n] += (tg[n] - G.w[n]) * k;
      if (G.w[n] < 0.002 && tg[n] === 0) G.w[n] = 0;
      G.acts[n].setEffectiveWeight(G.w[n]);
    }
    if (G.viv && LY.Demarche && LY.Demarche.avance(c, dt, state, speed || 0)) {
      const ph = G.lifts.ph || {}; // phase commune : les clips d'origine suivent la démarche captée
      for (const n in NAT) if (G.acts[n]) { G.acts[n].setEffectiveTimeScale(0); G.acts[n].time = (((c.dem.u + (ph[n] || 0)) % 1) + 1) % 1 * G.acts[n].getClip().duration; }
    } else if (state === 'move') {
      let dom = null;
      for (const n in NAT) if (G.acts[n]) { G.acts[n].setEffectiveTimeScale(THREE.MathUtils.clamp(speed / NAT[n], 0.5, 1.8)); if (!dom || G.w[n] > G.w[dom]) dom = n; }
      // pas synchronisés : les clips secondaires suivent la phase du clip dominant (pas de pieds croisés pendant le fondu)
      const ph = G.lifts.ph || {}, D = G.acts[dom];
      if (D && G.w[dom] > 0) {
        const u = D.time / D.getClip().duration - (ph[dom] || 0);
        for (const n in NAT) if (n !== dom && G.acts[n] && G.w[n] > 0) { const d = G.acts[n].getClip().duration; G.acts[n].time = (((u + (ph[n] || 0)) % 1) + 1) % 1 * d; }
      }
    }
    if (G.acts.dance) G.acts.dance.setEffectiveTimeScale(state === 'dance' ? 1.03 + (style || 0) * 0.04 : 1);
    G.mixer.update(dt);
    // assis / au volant : le siège porte le corps, pas les pieds
    let ly = 0;
    if (state !== 'sit' && state !== 'drive') { let sw = 0; for (const n in G.lifts) { if (n === 'ph') continue; ly += G.w[n] * G.lifts[n]; sw += G.w[n]; } ly = sw > 0.01 ? ly / sw : G.lifts.idle || 0; }
    G.g.position.y += (ly - G.g.position.y) * Math.min(1, k * 1.5);
    if (G.viv) retarget(c, G);
  };
  M.upgrade = upgrade;
  // personnages créés avant la fin du chargement des humains : bascule dès qu'ils sont prêts
  setTimeout(() => { if (LY.Glb && LY.Glb.promise) LY.Glb.promise.then(() => (LY.walkers || []).forEach((c) => { const G = c.gltf; if (G && !G.viv) { vivant(c, G); if (G.viv) retarget(c, G); } })); }, 0); // glb.js est chargé après ce fichier
})();
