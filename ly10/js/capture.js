/* LY10 — touche capture (16 octies) : appui court = capture PNG, appui maintenu 5 s = enregistrement vidéo.
   Seul le canevas WebGL est capturé : ni HUD ni commandes tactiles. */
(function () {
  'use strict';
  const LY = window.LY;
  const HOLD = 5; // secondes d'appui pour lancer l'enregistrement
  const T = {
    fr: { shot: 'Capture enregistrée', rec: 'Enregistrement… appuie pour arrêter', saved: 'Vidéo enregistrée', shared: 'Partagé', none: 'Capture indisponible ici', hold: 'Maintiens 5 s pour filmer', label: 'Capture' },
    en: { shot: 'Screenshot saved', rec: 'Recording… press to stop', saved: 'Video saved', shared: 'Shared', none: 'Capture unavailable here', hold: 'Hold 5 s to record', label: 'Capture' }
  };
  const lang = () => (LY.compte && LY.compte.lang === 'en') ? 'en' : 'fr';
  const tr = (k) => T[lang()][k];
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = () => { const d = new Date(); return 'LY10-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()); };

  const btn = document.createElement('button');
  btn.id = 'bCap'; btn.type = 'button'; btn.className = 'capBtn';
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l-1.5 2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-2.5L15 4H9zm3 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>' +
    '<svg class="ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18"/></svg><i class="dot"></i><em class="tm"></em>';
  document.body.appendChild(btn);
  const tmEl = btn.querySelector('.tm'), ringEl = btn.querySelector('.ring circle');
  const CIRC = 2 * Math.PI * 18; ringEl.style.strokeDasharray = CIRC;
  const setRing = (p) => { ringEl.style.strokeDashoffset = CIRC * (1 - p); };
  const refreshLabel = () => { btn.setAttribute('aria-label', tr('label') + ' (F9)'); btn.title = tr('hold'); };
  refreshLabel();

  const S = { rec: null, holdT: 0, holding: false, last: null, shots: 0, vids: 0 };

  function deliver(blob, name, type) {
    S.last = { name, type, size: blob.size };
    const file = (typeof File === 'function') ? new File([blob], name, { type }) : null;
    const mobile = document.body.classList.contains('touch');
    if (mobile && file && navigator.canShare && navigator.canShare({ files: [file] }) && !navigator.webdriver) {
      navigator.share({ files: [file], title: name }).then(() => msg(tr('shared'), 2)).catch(() => download(blob, name));
      return;
    }
    download(blob, name);
  }
  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const msg = (t, d) => { if (LY.game && LY.game.toast) LY.game.toast(t, d || 2.4); };
  const canvas = () => LY.debug && LY.debug.renderer && LY.debug.renderer.domElement;

  // Le tampon WebGL n'est lisible qu'au moment du rendu : on demande, main.js appelle afterRender().
  let wantShot = false;
  function shot() { wantShot = true; }
  function afterRender() {
    if (!wantShot) return; wantShot = false;
    const cv = canvas(); if (!cv) { msg(tr('none')); return; }
    cv.toBlob((b) => {
      if (!b || b.size < 200) { msg(tr('none')); return; }
      S.shots++; deliver(b, stamp() + '.png', 'image/png'); msg(tr('shot'));
      const f = $('flash'); if (f) { f.style.transition = 'none'; f.style.opacity = '.55'; requestAnimationFrame(() => { f.style.transition = 'opacity .35s'; f.style.opacity = '0'; }); }
    }, 'image/png');
  }

  function pickMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    for (const m of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4;codecs=avc1', 'video/mp4']) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (_) { /* ignore */ } }
    return '';
  }
  function startRec() {
    const cv = canvas(); const mime = pickMime();
    if (!cv || !cv.captureStream || !mime) { msg(tr('none')); return false; }
    let stream; try { stream = cv.captureStream(30); } catch (_) { msg(tr('none')); return false; }
    const chunks = []; let mr;
    try { mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6e6 }); } catch (_) { msg(tr('none')); return false; }
    mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const type = mime.split(';')[0], ext = type === 'video/mp4' ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type }); S.vids++;
      deliver(blob, stamp() + '.' + ext, type); msg(tr('saved'));
    };
    mr.start(500);
    S.rec = { mr, t0: performance.now(), mime };
    document.body.classList.add('recording'); btn.classList.add('rec'); msg(tr('rec'), 3);
    return true;
  }
  function stopRec() {
    if (!S.rec) return;
    const r = S.rec; S.rec = null;
    try { if (r.mr.state !== 'inactive') r.mr.stop(); } catch (_) { /* ignore */ }
    document.body.classList.remove('recording'); btn.classList.remove('rec'); tmEl.textContent = '';
  }

  // Appui : court → capture au relâchement ; maintenu 5 s → enregistrement (l'anneau se remplit).
  let raf = 0, t0 = 0, fired = false;
  function tick() {
    if (!S.holding) return;
    const p = Math.min(1, (performance.now() - t0) / (HOLD * 1000)); setRing(p);
    if (p >= 1 && !fired) { fired = true; S.holding = false; setRing(0); btn.classList.remove('hold'); startRec(); return; }
    raf = requestAnimationFrame(tick);
  }
  function down(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    if (S.holding) return;
    if (S.rec) { stopRec(); fired = true; return; }
    S.holding = true; fired = false; t0 = performance.now(); btn.classList.add('hold'); setRing(0); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
  }
  function up(e) {
    if (e) e.preventDefault();
    if (!S.holding) { fired = false; return; }
    S.holding = false; btn.classList.remove('hold'); setRing(0);
    if (!fired) shot();
    fired = false;
  }
  btn.addEventListener('touchstart', down, { passive: false });
  btn.addEventListener('touchend', up, { passive: false });
  btn.addEventListener('touchcancel', () => { S.holding = false; btn.classList.remove('hold'); setRing(0); });
  btn.addEventListener('mousedown', (e) => { if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return; down(e); });
  addEventListener('mouseup', (e) => { if (S.holding) up(e); });
  btn.addEventListener('contextmenu', (e) => e.preventDefault());

  // Raccourci PC : F9 (appui court = capture, maintenu 5 s = vidéo ; si enregistrement en cours, arrête).
  addEventListener('keydown', (e) => { if (e.code === 'F9' && !e.repeat) { e.preventDefault(); down(); } });
  addEventListener('keyup', (e) => { if (e.code === 'F9') { e.preventDefault(); up(); } });

  // Chrono d'enregistrement (≈ 4 Hz).
  setInterval(() => {
    if (!S.rec) return; const s = Math.floor((performance.now() - S.rec.t0) / 1000);
    tmEl.textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60);
  }, 250);

  LY.capture = {
    afterRender, shot, startRec, stopRec,
    get recording() { return !!S.rec; }, get state() { return S; }, HOLD, button: btn,
    // test : appui simulé d'une durée donnée (ms réels)
    _press(ms) { down(); return new Promise((r) => setTimeout(() => { up(); r(); }, ms)); }
  };
  addEventListener('beforeunload', stopRec);
})();
