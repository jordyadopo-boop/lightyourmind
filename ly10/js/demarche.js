/* LY10 — démarches captées pour tous les corps vivants (joueur compris).
   Les clips de marche, d'attente et de course des passants sont rejoués sur le squelette du personnage : phase commune, foulée allongée
   avec la vitesse (les pieds ne glissent pas), buste qui engage l'accélération, corps qui penche dans les virages, tête qui regarde où l'on tourne.
   Repère du maillage : x avant, y haut, z droite. */
(function () {
  'use strict';
  const LY = window.LY = window.LY || {}, T = THREE, D = LY.Demarche = { actif: true };
  const NB = 22, clamp = T.MathUtils.clamp, pas = (x, a, b) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const cache = {}, PNJ = ['neutre', 'flaneur', 'poches', 'neutre', 'presse', 'flaneur'];
  const m = new T.Matrix4(), qa = new T.Quaternion(), qb = new T.Quaternion(), va = new T.Vector3(), Z = new T.Vector3(0, 0, 1), Y = new T.Vector3(0, 1, 0), X = new T.Vector3(1, 0, 0);
  const Q = Array.from({ length: NB }, () => new T.Quaternion()), HP = Array.from({ length: NB }, () => new T.Vector3());
  let ix = null, PAR = null, AXE = null;
  const angle = (a, b) => Math.atan2(b.x - a.x, a.y - b.y);   // direction d'un membre dans le plan de marche, 0 = vers le bas
  function os(meta) {
    if (ix) return; ix = {}; meta.os.forEach((n, i) => { ix[n] = i; }); PAR = meta.parent;
    // rôle de chaque os : [groupe, côté] — 0 bassin, 1 buste, 2 tête, 3 jambe, 4 bras, 5 cou
    AXE = meta.os.map((n) => { const s = /_R$/.test(n) ? 1 : 0; return n === 'root' ? [0, 0] : n === 'head' ? [2, 0] : n === 'neck' ? [5, 0] : /leg|foot|toes/.test(n) ? [3, s, /foot|toes/.test(n) ? 0.6 : 1] : /arm|hand/.test(n) ? [4, s, 1] : [1, 0]; });
  }
  /** écart du pied le plus bas par rapport au repos, positions P déjà calculées */
  function sol(P, h) { let y = 9; for (const n of ['foot_L', 'foot_R', 'toes_L', 'toes_R']) { const i = ix[n]; y = Math.min(y, P[i].y - h[i].y); } return y; }
  function clip(v, nom, h) {
    const k = v + nom; if (cache[k]) return cache[k];
    const A = LY.Glb.anim, M = A.meta, f = A.tex.image.data, W = M.width, c = M.variants[v].clips[nom], n = c.n; os(M);
    const C = { n, stride: c.stride, dur: n / c.fps, q: new Float32Array(n * NB * 4), p: new Float32Array(n * 3), j: [new Float32Array(n), new Float32Array(n)], b: [new Float32Array(n), new Float32Array(n)], s: new Float32Array(n), mj: [0, 0], mb: [0, 0], ph: 0 };
    let best = -9;
    for (let i = 0; i < n; i++) {
      for (let b = 0; b < NB; b++) {
        const o = ((c.row + i) * W + b * 3) * 4;
        m.set(f[o], f[o + 1], f[o + 2], 0, f[o + 4], f[o + 5], f[o + 6], 0, f[o + 8], f[o + 9], f[o + 10], 0, 0, 0, 0, 1);
        const q = qa.setFromRotationMatrix(m).normalize(); if (i) { qb.fromArray(C.q, ((i - 1) * NB + b) * 4); if (qb.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); }
        if (!isFinite(q.x + q.w)) q.set(0, 0, 0, 1);
        q.toArray(C.q, (i * NB + b) * 4); Q[b].copy(q);
        if (b === 0) HP[0].copy(h[0]).applyMatrix4(m).add(va.set(f[o + 3], f[o + 7], f[o + 11]));
        else HP[b].copy(h[b]).sub(h[PAR[b]]).applyQuaternion(Q[PAR[b]]).add(HP[PAR[b]]);
      }
      HP[0].toArray(C.p, i * 3); C.s[i] = sol(HP, h);
      ['L', 'R'].forEach((s, e) => { C.mj[e] += (C.j[e][i] = angle(HP[ix['upperleg_' + s]], HP[ix['foot_' + s]])) / n; C.mb[e] += (C.b[e][i] = angle(HP[ix['upperarm_' + s]], HP[ix['hand_' + s]])) / n; });
      const av = HP[ix.foot_L].x - HP[ix.foot_R].x; if (av > best) { best = av; C.ph = i / n; }
    }
    // certaines captures sont décalées vers l'avant (jusqu'à 0,9 m) : on recentre la trajectoire du bassin sur le repos, le balancement reste
    for (const a of [0, 2]) { let s = 0; for (let i = 0; i < n; i++) s += C.p[i * 3 + a]; s = s / n - (a ? h[0].z : h[0].x); for (let i = 0; i < n; i++) C.p[i * 3 + a] -= s; }
    return cache[k] = C;
  }
  D.clip = clip;
  function etat(c) {
    return c.dem || (c.dem = { u: c.seed != null && c.opts.ped ? (c.seed * 7.13) % 1 : 0, ui: c.seed != null ? (c.seed * 3.7) % 1 : 0, w: 0, loc: 0, run: 0, rig: 0, v: 0, a: 1, acc: 0, yaw: null, lac: 0, style: c.opts.ped ? PNJ[Math.floor(((c.seed || 0) * 97.3 % 1 + 1) % 1 * PNJ.length)] : 'neutre' });
  }
  /** Avance la phase et les poids ; renvoie true si les clips du squelette d'origine doivent suivre la phase commune. */
  D.avance = function (c, dt, state, speed) {
    const G = c.gltf, S = etat(c), V = G.viv; if (!V || !LY.Glb.anim || !D.actif || dt <= 0) { S.w = 0; return false; }
    const loco = state === 'move' || state === 'idle', v = state === 'move' ? speed / (c.root.scale.y || 1) : 0, k = 1 - Math.exp(-dt * 8), h = V.H.os;
    S.w += ((loco ? 1 : 0) - S.w) * (1 - Math.exp(-dt * (loco ? 9 : 14))); if (!loco && S.w < 0.01) S.w = 0;
    const tl = pas(v, 0.12, 0.55); if (S.loc < 0.03 && tl > 0) S.u = 0.2;
    S.loc += (tl - S.loc) * k; S.run += (pas(v, 2.0, 2.6) - S.run) * k; S.rig += (pas(v, 4.2, 6.2) * 0.6 - S.rig) * k;
    const a = clamp((v - S.v) / Math.max(dt, 0.008), -12, 12); S.v = v; S.acc += (a - S.acc) * (1 - Math.exp(-dt * 6));
    const y = c.root.rotation.y; if (S.yaw != null) { const d = Math.atan2(Math.sin(y - S.yaw), Math.cos(y - S.yaw)); S.lac += (clamp(d / dt, -5, 5) - S.lac) * (1 - Math.exp(-dt * 6)); } S.yaw = y;
    const M = clip(V.H.variant, S.style, h), R = clip(V.H.variant, 'course', h);
    const vm = M.stride / M.dur, vr = R.stride / R.dur;
    S.am = clamp(Math.pow(Math.max(v, 0.2) / vm, 0.5), 0.8, 1.4); S.ar = clamp(Math.pow(Math.max(v, 0.2) / vr, 0.62), 0.9, 1.75);
    let L = M.stride * S.am * (1 - S.run) + R.stride * S.ar * S.run;
    const sp = G.acts.sprint; if (sp && S.rig > 0.001) L += (6 * sp.getClip().duration - L) * S.rig;
    if (v > 0.05) S.u = (S.u + dt * v / L) % 1;
    S.ui = (S.ui + dt / 5.6) % 1; S.cadence = v / L;
    return state === 'move' && v > 0.15;
  };
  /** Pose finale, appelée par le corps vivant une fois la pose du squelette d'origine connue (Gm : rotations, Hp : articulations). */
  function lire(C, u, poids, tot) { // ajoute le clip pondéré dans Q / HP[0] / A
    let x = ((u % 1) + 1) % 1 * C.n, i = Math.floor(x) % C.n, j = (i + 1) % C.n, e = x - Math.floor(x), k = poids / (tot + poids);
    for (let b = 0; b < NB; b++) {
      qa.fromArray(C.q, (i * NB + b) * 4); qb.fromArray(C.q, (j * NB + b) * 4); if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w);
      qa.set(qa.x + (qb.x - qa.x) * e, qa.y + (qb.y - qa.y) * e, qa.z + (qb.z - qa.z) * e, qa.w + (qb.w - qa.w) * e).normalize();
      if (tot === 0) Q[b].copy(qa); else Q[b].slerp(qa, k);
    }
    const f = (t, o, w) => t[i * w + o] + (t[j * w + o] - t[i * w + o]) * e;
    va.set(f(C.p, 0, 3), f(C.p, 1, 3), f(C.p, 2, 3)); if (tot === 0) HP[0].copy(va); else HP[0].lerp(va, k);
    const r = { j: [f(C.j[0], 0, 1) - C.mj[0], f(C.j[1], 0, 1) - C.mj[1]], b: [f(C.b[0], 0, 1) - C.mb[0], f(C.b[1], 0, 1) - C.mb[1]], s: f(C.s, 0, 1) };
    return r;
  }
  D.pose = function (c, Gm, Hp, h, v) {
    const S = c.dem; if (!S || S.w < 0.01) return;
    const pw = S.loc * (1 - S.run), pr = S.loc * S.run, pi = 1 - S.loc, th = [0, 0], tb = [0, 0]; let tot = 0, bas = 0, ecart = 0;
    const plus = (C, u, p, a, br) => { if (p < 0.004) return; const r = lire(C, u, p, tot); tot += p; for (let e = 0; e < 2; e++) { th[e] += p * (a - 1) * r.j[e]; tb[e] += p * br * r.b[e]; } bas += p * r.s; ecart += p * (r.j[0] - r.j[1]); };
    plus(clip(v, 'attente', h), S.ui, pi, 1, 0);
    const M = clip(v, S.style, h), R = clip(v, 'course', h);
    plus(M, S.u + M.ph, pw, S.am || 1, S.style === 'poches' ? 0 : ((S.am || 1) - 1) * 0.9); plus(R, S.u + R.ph, pr, S.ar || 1, ((S.ar || 1) - 1) * 0.5);
    bas /= tot;
    // marche : les épaules tournent à l'inverse du bassin et le buste passe d'une jambe à l'autre (dos moins raide)
    const pj = clamp(ecart, -0.9, 0.9), ROT = [-0.07, 0.13, 0.03, 0, 0, 0.07];
    const av = clamp(S.acc * 0.028, -0.12, 0.16) * S.loc + pr * clamp((S.v - 2.5) * 0.02, 0, 0.09), tete = clamp(S.lac * 0.14, -0.4, 0.4), rl = clamp(-S.lac * S.v * 0.045, -0.2, 0.2);
    for (let b = 0; b < NB; b++) { const [g, s, f] = AXE[b]; let z = 0;
      if (g === 3) z = th[s] * f; else if (g === 4) z = tb[s] - av; else if (g === 1) z = -av; else if (g === 5) z = -av * 0.7; else if (g === 2) z = -av * 0.2; else z = -av * 0.4;
      if (z) Q[b].premultiply(qa.setFromAxisAngle(Z, z)); if (ROT[g] && pw > 0.01) Q[b].premultiply(qa.setFromAxisAngle(Y, ROT[g] * pj * pw)); if (g < 2 && pw > 0.01) Q[b].premultiply(qa.setFromAxisAngle(X, (g ? 0.028 : -0.03) * pj * pw)); if (g === 2 || g === 5) Q[b].premultiply(qa.setFromAxisAngle(Y, g === 2 ? tete : tete * 0.5)); }
    // mélange avec la pose d'origine (sprint, sauts, conduite…), puis articulations recalculées : longueurs des membres conservées
    const kr = 1 - S.rig * (S.loc);
    for (let b = 0; b < NB; b++) { const g = AXE[b][0], w = S.w * (g === 3 || g === 0 ? kr : g === 4 ? 1 - (1 - kr) * 0.6 : 1); if (w < 0.999) { qb.setFromRotationMatrix(Gm[b]); Q[b].copy(qb.slerp(Q[b], w)); } }
    const y0 = Hp[0].y, wr = S.w * kr; HP[0].lerpVectors(Hp[0], HP[0], S.w);
    for (let b = 1; b < NB; b++) HP[b].copy(h[b]).sub(h[PAR[b]]).applyQuaternion(Q[PAR[b]]).add(HP[PAR[b]]);
    let basRig = 9; for (const n of ['foot_L', 'foot_R', 'toes_L', 'toes_R']) { const i = ix[n]; basRig = Math.min(basRig, Hp[i].y - h[i].y); }
    const dy = (bas + Math.max(0, (S.ar || 1) - 1) * pr * 0.06) * wr + basRig * (1 - wr) - sol(HP, h); void y0;
    qa.setFromAxisAngle(X, rl * S.w);
    for (let b = 0; b < NB; b++) { HP[b].y += dy; Hp[b].copy(HP[b]).applyQuaternion(qa); Gm[b].makeRotationFromQuaternion(qb.copy(qa).multiply(Q[b])); }
  };
})();
