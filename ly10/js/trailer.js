/* LY10 — bande-annonce de 30 s, jouée depuis le menu principal.
   Montée à partir des vraies scènes du jeu (port de Solène, rues, nuit de pluie,
   Arche Lumen, Néo-Ardent) avec caméra scriptée, musique des radios du jeu
   et titres FR / EN. Le joueur, la progression et la météo sont restaurés à la fin. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const ease = (x) => x * x * (3 - 2 * x), clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  LY.makeTrailer = function (ctx) {
    const { camera, life, arche, ly10, audio, setTime, getMinutes, onEnd } = ctx;
    const END = 30;
    const O10 = { x: ly10.OX, z: ly10.OZ }, S0 = arche.SHIP0;
    // plans : [début, fin, heure, pluie, monde, caméra (de → vers), regard (de → vers), fov]
    const SHOTS = [
      { t0: 0, t1: 5.5, h: 20.2, rain: 0, world: 'ville', from: [70, 16, 150], to: [34, 10, 112], la: [6, 5, 46], lb: [2, 6, 40], fov: 55 },
      { t0: 5.5, t1: 10.5, h: 20.3, rain: 0, world: 'ville', from: [3.2, 1.7, 34], to: [3.2, 1.8, 12], la: [0.4, 2.2, -10], lb: [0.4, 2.4, -34], fov: 58 },
      { t0: 10.5, t1: 15.5, h: 22.6, rain: 0.9, world: 'ville', from: [-24, 3.5, 30], to: [-12, 15, 52], la: [0, 3, -6], lb: [2, 2, -14], fov: 56 },
      { t0: 15.5, t1: 20.5, h: 22.6, rain: 0, world: 'arche', orbit: [-2.4, -1.25, 64, 46, 15, 7], fov: 50 },
      { t0: 20.5, t1: 26, h: 22.6, rain: 0, world: 'ly10', from: [O10.x + 1, 40, O10.z + 215], to: [O10.x + 1, 31, O10.z + 78], la: [O10.x, 26, O10.z], lb: [O10.x, 34, O10.z - 40], fov: 56 },
      { t0: 26, t1: END, h: 20.2, rain: 0, world: 'ville', from: [96, 34, 160], to: [80, 26, 140], la: [10, 6, 55], lb: [8, 8, 52], fov: 52 }
    ];
    // titres bilingues : [instant, surtitre, texte FR, texte EN]
    const CAPS = [
      [0.6, 'Solène · 2026', 'Une ville de port au soleil couchant.', 'A harbour city at sunset.'],
      [5.9, 'À pied, en moto, en voiture', 'Vis la ville à ton rythme.', 'Live the city at your own pace.'],
      [10.9, 'La nuit tombe', 'La pluie, les néons, les secrets.', 'Rain, neon lights and secrets.'],
      [15.9, 'Arche Lumen', 'Un vaisseau. Un aller sans retour.', 'One ship. A one-way journey.'],
      [20.9, 'Néo-Ardent · dix ans plus tard', 'Une ville qui vole.', 'A city that flies.'],
      [26.2, 'Bande-annonce · Trailer', 'LY10', 'Joue maintenant · Play now']
    ];
    const T = { on: false, t: 0, shot: -1, cap: -1, done: 0, last: 0 };
    let saved = null, fading = false;

    function setWorld(w) {
      if (w !== 'arche' && arche.prev) arche.preview(false);
      if (w !== 'ly10' && ly10.prev) ly10.preview(false);
      if (w === 'arche') arche.preview(true);
      if (w === 'ly10') ly10.preview(true);
    }
    function music(world) {
      const r = audio(); if (!r) return;
      r.setWorld(world === 'ly10' ? 'ly10' : 'terre');
      if (!r.on) { r.idx = 0; r.setOn(true); }
    }

    T.start = function () {
      if (T.on) return;
      const r = audio();
      saved = { min: getMinutes(), rain: life.rain, radio: r ? { on: r.on, idx: r.idx, world: r.world, cb: r.onChange } : null, fov: camera.fov };
      if (r) { r.onChange = null; r.idx = 0; }
      T.on = true; T.t = 0; T.shot = -1; T.cap = -1; T.last = performance.now(); fading = false;
      $('menu').classList.remove('on'); $('help').classList.remove('on');
      document.body.classList.add('cine', 'trailer'); $('cine').classList.add('on');
      $('cineTxt').classList.remove('on'); $('cineTitle').classList.remove('on');
      music('ville');
    };
    function stop() {
      T.on = false; fading = false; setWorld('ville');
      setTime(saved.min / 60); life.setRain(saved.rain); if (life.autoWeather) life.autoWeather();
      const r = audio();
      if (r && saved.radio) { r.setWorld(saved.radio.world); r.idx = saved.radio.idx; r.setOn(saved.radio.on); r.onChange = saved.radio.cb; }
      camera.fov = saved.fov; camera.updateProjectionMatrix();
      $('cine').classList.remove('on'); $('cineTxt').classList.remove('on'); $('cineTitle').classList.remove('on');
      document.body.classList.remove('cine', 'trailer');
      $('menu').classList.add('on');
      T.done++; T.shot = -1;
      if (onEnd) onEnd();
    }
    T.skip = function () { if (T.on) T.t = Math.max(T.t, END - 0.7); };
    T.state = () => ({ on: T.on, t: T.t, shot: T.shot, h: SHOTS[Math.max(0, T.shot)] ? SHOTS[Math.max(0, T.shot)].h : 0, world: SHOTS[Math.max(0, T.shot)] ? SHOTS[Math.max(0, T.shot)].world : "", cap: T.cap, done: T.done, end: END });

    function shotCam(s, k) {
      if (s.orbit) {
        const [a0, a1, r0, r1, h0, h1] = s.orbit, a = a0 + (a1 - a0) * k, R = r0 + (r1 - r0) * k, h = h0 + (h1 - h0) * k;
        camera.position.set(S0.x + Math.sin(a) * R, S0.y + h, S0.z + Math.cos(a) * R * 0.6 - 4);
        camera.lookAt(S0.x, S0.y, S0.z - 6);
        return;
      }
      const L = (i, a, b) => a[i] + (b[i] - a[i]) * k;
      camera.position.set(L(0, s.from, s.to), L(1, s.from, s.to), L(2, s.from, s.to));
      camera.lookAt(L(0, s.la, s.lb), L(1, s.la, s.lb), L(2, s.la, s.lb));
    }
    // avance la bande-annonce de dt secondes (déterministe : utilisé tel quel par les tests)
    T.step = function (dt) {
      if (!T.on) return;
      T.t += dt; const t = T.t;
      let si = 0; for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i].t0) si = i;
      const s = SHOTS[si];
      if (si !== T.shot) {
        T.shot = si; setWorld(s.world); setTime(s.h); life.setRain(s.rain); music(s.world);
        if (Math.abs(camera.fov - s.fov) > 0.05) { camera.fov = s.fov; camera.updateProjectionMatrix(); }
      }
      let ci = -1; for (let i = 0; i < CAPS.length; i++) if (t >= CAPS[i][0]) ci = i;
      // chaque titre s'efface 0,6 s avant la coupe
      const cut = ci >= 0 && ci < CAPS.length - 1 && t > SHOTS[Math.min(ci + 1, SHOTS.length - 1)].t0 - 0.6;
      if (ci !== T.cap) {
        T.cap = ci; const c = CAPS[ci], big = ci === CAPS.length - 1;
        if (big) $('cineTitle').innerHTML = '<i>' + c[1] + '</i><b>' + c[2] + '</b><em>' + c[3] + '</em>';
        else if (c) $('cineTxt').innerHTML = '<i>' + c[1] + '</i><p>' + c[2] + '</p><p class="en">' + c[3] + '</p>';
        $('cineTitle').classList.toggle('on', big);
      }
      $('cineTxt').classList.toggle('on', ci >= 0 && ci < CAPS.length - 1 && !cut);
      shotCam(s, ease(clamp((t - s.t0) / (s.t1 - s.t0), 0, 1)));
      if (t >= END - 0.7 && !fading) { fading = true; LY.game.fade(stop); }
    };
    // appelée à chaque image depuis la boucle du menu ; renvoie true si elle pilote la caméra
    T.camera = function () {
      if (!T.on) return false;
      const now = performance.now(), dt = Math.min(0.25, (now - T.last) / 1000); T.last = now;
      if (!T.manual) T.step(dt);
      const r = audio(); if (r) r.update(0.6);
      return true;
    };
    $('cineSkip').addEventListener('click', () => T.skip());
    $('cineSkip').addEventListener('touchstart', () => T.skip(), { passive: true });
    addEventListener('keydown', (e) => { if (T.on && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape')) { e.preventDefault(); T.skip(); } });
    return T;
  };
})();
