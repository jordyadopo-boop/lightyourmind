/* LY10 — musique de film dynamique (missions, poursuites, cinématiques), synthèse WebAudio.
   S.target est fixé par le jeu (0 = silence, 1 = action maximale) ; les couches entrent avec l'intensité. */
(function () {
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // ré mineur : Dm – Bb – Gm – A
  const PROG = [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]];
  const OST = [0, 7, 12, 7, 3, 7, 12, 15];
  LY.makeScore = function (AC, out) {
    const vol = AC.createGain(), lp = AC.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 5000; vol.gain.value = 0;
    lp.connect(vol); vol.connect(out);
    const nbuf = AC.createBuffer(1, AC.sampleRate >> 1, AC.sampleRate), nd = nbuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    function osc(type, f, t, dur, v, att, cut) {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (att || 0.005));
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, (att || 0.005) + 0.01));
      let n = o;
      if (cut) { const f2 = AC.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = cut; o.connect(f2); n = f2; }
      n.connect(g); g.connect(lp); o.start(t); o.stop(t + dur + 0.05);
      return o;
    }
    function boom(t, v) {
      const o = osc('sine', 110, t, 0.5, v); o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
      const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
      s.buffer = nbuf; f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      s.connect(f); f.connect(g); g.connect(lp); s.start(t); s.stop(t + 0.3);
    }
    const S = { level: 0, target: 0, layers: [], bpm: 132 };
    let nextT = 0, step = 0;
    function play(st, t, sd) {
      const L = S.level, b16 = st % 16, bar = Math.floor(st / 16), ch = PROG[Math.floor(bar / 2) % 4];
      // nappe de cordes (toujours, dès que la musique est active)
      if (b16 === 0 && bar % 2 === 0) for (const n of ch) { osc('sawtooth', mtof(n), t, sd * 32, 0.022, sd * 6, 1300); osc('sawtooth', mtof(n) * 1.006, t, sd * 32, 0.02, sd * 6, 1100); }
      if (b16 === 0) osc('sine', mtof(ch[0] - 12), t, sd * 15, 0.12, 0.05);
      // ostinato en doubles croches (tension)
      if (L > 0.3) osc('sawtooth', mtof(ch[0] + OST[st % 8]), t, sd * 0.8, 0.03 + 0.03 * L, 0.003, 1400 + 2000 * L);
      // percussions de film
      if (L > 0.5) { if (b16 === 0 || b16 === 6 || b16 === 10) boom(t, 0.35 * L); if (b16 % 4 === 2) osc('triangle', 220, t, 0.08, 0.05); }
      // cuivres héroïques
      if (L > 0.75 && (b16 === 0 || b16 === 3 || b16 === 8)) for (const n of ch) osc('sawtooth', mtof(n + 12), t, sd * (b16 === 8 ? 7 : 2.6), 0.04, 0.03, 1800);
    }
    S.update = function (dt) {
      S.level += (S.target - S.level) * Math.min(1, dt * (S.target > S.level ? 1.6 : 0.4));
      if (S.level < 0.003 && S.target === 0) S.level = 0;
      vol.gain.setTargetAtTime(S.level > 0 ? 0.35 + 0.4 * S.level : 0, AC.currentTime, 0.2);
      S.layers = ['cordes', S.level > 0.3 && 'ostinato', S.level > 0.5 && 'percussions', S.level > 0.75 && 'cuivres'].filter(Boolean);
      if (S.level <= 0) return;
      const sd = 60 / S.bpm / 4;
      if (nextT < AC.currentTime) { nextT = AC.currentTime + 0.05; step = Math.floor(AC.currentTime / sd); }
      while (nextT < AC.currentTime + 0.15) { play(step, nextT, sd); step++; nextT += sd; }
    };
    return S;
  };
})();
