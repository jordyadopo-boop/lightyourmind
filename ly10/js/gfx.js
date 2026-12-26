/* LY10 — réglages graphiques : Bas / Moyen / Haut / Ultra, détection auto, sauvegarde localStorage 'ly10.gfx'. */
(function () {
  'use strict';
  const LY = window.LY = window.LY || {};
  const KEY = 'ly10.gfx';
  const LEVELS = ['bas', 'moyen', 'haut', 'ultra', 'cine'];
  const NAMES = { bas: 'Bas', moyen: 'Moyen', haut: 'Haut', ultra: 'Ultra', cine: 'Cinéma' };
  const dpr = window.devicePixelRatio || 1;
  // téléphone moyen : écran dense (dpr 2,5–3) rendu à 1,25 puis agrandi ×2 = fond flou et feuillages en escaliers ; 1,6 reste dans le budget
  const prTel = (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) ? 1.6 : 1.25;
  // pr : résolution de rendu · sm : carte d'ombre (0 = pas d'ombres) · msaa · bloom : niveaux de flou
  // peds/cars/crowd/rain : densité · far/fog : distance d'affichage · lod : détail des modèles
  const PRESETS = {
    bas:   { pr: Math.min(dpr, 1) * 0.9, sm: 0,    msaa: false, bloom: 1, peds: 10, cars: 6,  crowd: 8,  rain: 350,  far: 420,  fog: 0.0080, pedDist: 45,  lod: 0, gltfPeds: true, env: 0,   grain: false, ao: 0, shr: 1, drawDist: 110, treeLod: 15, vivDist: 30, carLod: [5, 14], hLod: [3, 9] },
    moyen: { pr: Math.min(dpr, prTel),       sm: 1024, msaa: false, bloom: 2, peds: 18, cars: 10, crowd: 12, rain: 700,  far: 650,  fog: 0.0064, pedDist: 65,  lod: 1, gltfPeds: true,  env: 64,  grain: true, ao: 0.55, shr: 1.5, drawDist: 160, treeLod: 25, vivDist: 45, carLod: [7, 20], hLod: [3, 10] },
    haut:  { pr: Math.min(dpr, 1.5),      sm: 2048, msaa: true,  bloom: 2, peds: 30, cars: 16, crowd: 18, rain: 1100, far: 950,  fog: 0.0052, pedDist: 90,  lod: 2, gltfPeds: true,  env: 128, grain: true, ao: 0.8, shr: 2.5, drawDist: 380, treeLod: 50, vivDist: 110, carLod: [16, 45], hLod: [7, 22] },
    ultra: { pr: Math.min(dpr, 2),        sm: 4096, msaa: true,  bloom: 3, peds: 44, cars: 24, crowd: 26, rain: 1700, far: 1500, fog: 0.0048, pedDist: 130, lod: 3, gltfPeds: true,  env: 256, grain: true, ao: 1, shr: 4, drawDist: Infinity, treeLod: 90, carLod: [24, 70], hLod: [9, 30] },
    // Cinéma : résolution native (PC) ou 2× max (mobile), ajustée en continu pour viser 60 i/s ; détails au maximum
    cine:  { pr: Math.min(dpr, (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) ? 2 : 3), sm: 4096, msaa: true, bloom: 3, peds: 44, cars: 24, crowd: 26, rain: 1700, far: 2400, fog: 0.0036, pedDist: 140, lod: 3, gltfPeds: true, env: 256, grain: true, ao: 1, shr: 4, drawDist: Infinity, treeLod: 160, carLod: [30, 90], hLod: [12, 40] }
  };

  function detect() {
    const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    let r = '';
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
      r = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)).toLowerCase() : '';
      const lose = gl && gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    } catch (e) { /* pas de WebGL : le jeu affichera son erreur */ }
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
    if (/swiftshader|llvmpipe|softpipe|software|basic render/.test(r)) return 'bas';
    if (touch) {
      if (cores <= 4 || mem <= 3 || /mali-4|mali-t|adreno \(tm\) [1-5]\d\d|powervr/.test(r)) return 'bas';
      if (/adreno \(tm\) 7[3-9]\d|adreno \(tm\) 8|apple gpu|immortalis|mali-g7[1-9]|mali-g[89]/.test(r) && mem >= 6) return 'haut';
      return 'moyen';
    }
    if (/intel|uhd|iris|hd graphics|radeon\(tm\) graphics|vega [3-8]\b/.test(r)) return cores >= 8 ? 'haut' : 'moyen';
    if (/nvidia|geforce|rtx|gtx|radeon|rx \d|apple m|apple gpu/.test(r)) return 'ultra';
    return cores >= 8 ? 'haut' : 'moyen';
  }

  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function write(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* stockage indisponible */ } }

  const dem = /[?&]gfx=(bas|moyen)\b/.exec(location.search); if (dem) write(dem[1]); // demandé par l'application Android après un manque de mémoire
  let level = read(), auto = false;
  if (!LEVELS.includes(level)) { level = detect(); auto = true; write(level); }

  const listeners = [];
  const G = LY.gfx = Object.assign({ level, auto, LEVELS, NAMES, detect }, PRESETS[level]);
  G.set = function (lv) {
    if (lv === 'auto') lv = detect();
    if (!LEVELS.includes(lv) || lv === G.level) return;
    write(lv); G.auto = false; G.level = lv; Object.assign(G, PRESETS[lv]);
    listeners.forEach(f => f(G));
  };
  G.onChange = (f) => listeners.push(f);
  // Budget triangles (téléphone/tablette) : pas de plafond fixe. Il monte tant que l'appareil tient son rythme d'images, il redescend dès qu'il peine
  // (un téléphone qui chauffe ralentit : l'allègement suit tout seul). Un facteur k ∈ [0,15 ; 1] réduit la distance d'affichage si l'image dépasse le budget.
  G.touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const BUD = { bas: [180000, 260000, 300000], moyen: [200000, 290000, 300000], haut: [300000, 500000, 1100000], ultra: [400000, 800000, 1800000], cine: [400000, 800000, 2200000] };
  G.triBudget = G.touch ? BUD[G.level][1] : Infinity; G.budgetK = 1;
  G.onChange(() => { if (G.touch) G.triBudget = BUD[G.level][1]; });
  G.budget = function (tris) {
    if (!(tris > 0) || G.triBudget === Infinity) return;
    if (tris > G.triBudget * 0.88) G.budgetK = Math.max(0.15, G.budgetK * (tris > G.triBudget * 0.97 ? 0.85 : 0.97));
    else if (tris < G.triBudget * 0.75) G.budgetK = Math.min(1, G.budgetK * 1.02);
  };
  // Images par seconde : verrou choisi par le joueur ('ly10.fps'), sans toucher à la netteté. Auto : ≤ 45 sur téléphone (moins de chauffe), libre sur PC.
  const FKEY = 'ly10.fps', FPS = ['auto', '30', '60', '90', '120', 'libre'];
  try { G.fps = localStorage.getItem(FKEY); } catch (e) { /* stockage indisponible */ }
  if (!FPS.includes(G.fps)) G.fps = 'auto';
  G.setFps = function (v) { if (!FPS.includes(v)) return; G.fps = v; try { localStorage.setItem(FKEY, v); } catch (e) { /* stockage indisponible */ } };
  G.fpsCible = (repos) => { const c = G.fps === 'auto' ? (G.touch ? 45 : Infinity) : G.fps === 'libre' ? Infinity : +G.fps; return repos ? Math.min(c, 30) : c; };
  // Écran : durée d'un rafraîchissement (10e centile des 40 derniers appels), puis une image tous les N rafraîchissements : cadence toujours régulière.
  const pasE = new Float32Array(40).fill(16.7); let iE = 0, tE = 0, tI = 0, ecran = 16.7;
  G.image = function (now, repos) {
    if (tE) { pasE[iE++ % 40] = Math.max(4, Math.min(60, now - tE)); if (iE % 20 === 0) ecran = Array.from(pasE).sort((a, b) => a - b)[4]; } tE = now;
    const c = G.fpsCible(repos), N = c === Infinity ? 1 : Math.max(1, Math.ceil(1000 / ecran / c - 0.15));
    G.periode = N * ecran;
    if (N > 1 && now - tI < (N - 0.5) * ecran) return false;
    tI = now; return true;
  };
  let emaB = 0, nB = 0, calme = 0, attente = 4;
  G.rythme = function (ms) {   // durée réelle entre deux images rendues, en jeu seulement
    if (!G.touch || G.soft || !(ms > 0) || ms > 400) return;
    const P = Math.max(G.periode || 16.7, 1000 / 60), b = BUD[G.level]; emaB = emaB ? emaB + (ms - emaB) * 0.05 : ms; calme += ms / 1000; if (++nB % 30) return;
    if (emaB > P * 1.2) { G.triBudget = Math.max(b[0], G.triBudget * 0.88); calme = 0; attente = Math.min(40, attente * 1.5); }
    else if (emaB < P * 1.06 && calme > attente && G.budgetK < 1) { G.triBudget = Math.min(b[2], G.triBudget * 1.08); calme = 0; attente = Math.max(4, attente * 0.92); }
  };
  G.distP = (base, inf) => Math.max(22, (base === Infinity || base == null ? inf : base) * Math.sqrt(G.budgetK)) * (base === Infinity && G.budgetK === 1 ? Infinity : 1);  // personnages : réduits moins fort
  G.dist = (base, inf) => (base === Infinity || base == null ? (G.budgetK < 1 ? inf * G.budgetK : Infinity) : base * G.budgetK);
  // Cinéma : résolution dynamique (objectif 60 i/s). Reçoit la durée d'image en ms ; renvoie true si G.pr a changé.
  let ema = 16.7, nF = 0, hold = 3, pen = 3;
  G.adapt = function (ms) {
    if (G.level !== 'cine' || !(ms > 0) || ms > 500) return false;
    ema += (ms - ema) * 0.08; nF++; hold -= ms / 1000;
    const max = PRESETS.cine.pr, min = Math.max(0.6, max * 0.45);
    if (nF % 20 === 0 && ema > 19.5 && G.pr > min + 0.01) { G.pr = Math.max(min, G.pr * 0.9); hold = pen; pen = Math.min(30, pen * 1.6); return true; }
    if (hold <= 0 && ema < 17.4 && G.pr < max - 0.01) { G.pr = Math.min(max, G.pr * 1.08); hold = pen; pen = Math.max(3, pen * 0.9); return true; }
    return false;
  };

  // Sélecteur : un bouton par niveau dans chaque .gfxPick du DOM
  function ui() {
    document.querySelectorAll('.gfxPick').forEach(box => {
      box.innerHTML = '<span class="gfxLbl">Graphismes</span>' + LEVELS.map(l => `<button data-l="${l}">${NAMES[l]}</button>`).join('') +
        '<button data-l="auto" class="auto" title="Détection automatique">Auto</button>' +
        '<button data-m="1" class="mes" title="Afficher triangles, budget et images par seconde">Mesures</button>' +
        '<span class="gfxLbl fps">Images par seconde</span><span class="gfxLbl ips">Images/s</span>' + FPS.map(f => `<button data-f="${f}">${f === 'auto' ? 'Auto' : f === 'libre' ? 'Libre' : f}</button>`).join('');
      box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.f) G.setFps(b.dataset.f); else if (b.dataset.m) G.mesures(!G.mesuresOn); else G.set(b.dataset.l); mark(); });
    });
    mark();
  }
  function mark() {
    document.querySelectorAll('.gfxPick button').forEach(b => b.classList.toggle('on', b.dataset.f ? b.dataset.f === G.fps : b.dataset.m ? G.mesuresOn : b.dataset.l === G.level));
  }
  // Mesures : triangles de l'image / budget du moment, appels de dessin, images par seconde, niveau — option sauvegardée
  const MKEY = 'ly10.mesures'; let perf = null, perfT = 0;
  try { G.mesuresOn = localStorage.getItem(MKEY) === '1'; } catch (e) { G.mesuresOn = false; }
  G.mesures = function (on) {
    G.mesuresOn = !!on; try { localStorage.setItem(MKEY, on ? '1' : '0'); } catch (e) {}
    if (!perf) { perf = document.createElement('div'); perf.id = 'perf'; document.body.appendChild(perf); }
    perf.style.display = on ? '' : 'none'; clearInterval(perfT);
    if (on) { G.mesureTexte(); perfT = setInterval(G.mesureTexte, 500); }
  };
  G.mesureTexte = function () {
    if (!perf) return '';
    const t = LY.frameTris || 0, b = G.triBudget, fps = LY.debug ? LY.debug.fps : 0;
    const tri = (t / 1000).toFixed(0) + ' k' + (b === Infinity ? '' : ' / ' + (b / 1000).toFixed(0) + ' k') + ' triangles';
    perf.textContent = tri + ' · ' + (LY.frameCalls || 0) + ' appels · ' + fps + ' i/s · ' + (NAMES[G.level] || G.level) + (G.budgetK < 1 ? ' · portée ' + Math.round(G.budgetK * 100) + ' %' : '');
    perf.classList.toggle('over', b !== Infinity && t > b);
    return perf.textContent;
  };
  function initMes() { if (G.mesuresOn) G.mesures(true); }
  G.refreshUI = mark;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { ui(); initMes(); }); else { ui(); initMes(); }
})();
