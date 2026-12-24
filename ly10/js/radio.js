/* LY10 — radio 100 % hors ligne : morceaux composés pour le jeu + œuvres du domaine public,
   tout est joué note par note en WebAudio (aucun fichier, aucun flux réseau, aucune radio réelle). */
(function () {
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // générateur pseudo-aléatoire déterministe (même morceau à chaque écoute)
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const nm = (s) => { const m = /^([A-G])(#|b)?(\d)$/.exec(s); return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
  // « C5 - . E5 » : note, tenue (-1), silence (0)
  const seq = (str) => str.trim().split(/\s+/).map((t) => (t === '.' ? 0 : t === '-' ? -1 : nm(t)));
  const holdLen = (a, i) => { let n = 1; while (a[(i + n) % a.length] === -1 && n < 16) n++; return n; };

  /* ---------- Structure d'un morceau composé (56 mesures) ---------- */
  const SONG = [['intro', 4], ['couplet', 8], ['refrain', 8], ['couplet', 8], ['refrain', 8], ['pont', 8], ['refrain', 8], ['fin', 4]];
  const SONG_BARS = 56, ANT = 4, SEG = SONG_BARS + ANT; // 4 mesures d'antenne (jingle + animateur ou pub) avant chaque titre
  function section(bar) { let b = bar; for (const [n, l] of SONG) { if (b < l) return { name: n, bar: b, len: l }; b -= l; } return { name: 'fin', bar: 3, len: 4 }; }
  const SEC_ID = { intro: 0, couplet: 1, refrain: 2, pont: 3, fin: 4 };

  /* ---------- Œuvres du domaine public (interprétations synthétisées) ---------- */
  const PD = {
    bach: { title: 'Prélude en do majeur', by: 'J.-S. Bach (BWV 846, 1722)', key: 0,
      bars: ['C4 E4 G4 C5 E5', 'C4 D4 A4 D5 F5', 'B3 D4 G4 D5 F5', 'C4 E4 G4 C5 E5', 'C4 E4 A4 E5 A5', 'C4 D4 F#4 A4 D5', 'B3 D4 G4 D5 G5', 'B3 C4 E4 G4 C5',
        'A3 C4 E4 G4 C5', 'D3 A3 D4 F#4 C5', 'G3 B3 D4 G4 B4', 'G3 Bb3 E4 G4 C#5', 'F3 A3 D4 A4 D5', 'F3 Ab3 D4 F4 B4', 'E3 G3 C4 G4 C5', 'E3 F3 A3 C4 F4'].map(seq) },
    elise: { title: 'Für Elise', by: 'L. van Beethoven (WoO 59, 1810)',
      mel: seq('E5 D#5 E5 D#5 E5 B4 D5 C5 A4 - - C4 E4 A4 B4 - - E4 G#4 B4 C5 - - E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 - - C4 E4 A4 B4 - - E4 C5 B4 A4 - - -'),
      lh: { 8: 'A2', 9: 'E3', 10: 'A3', 14: 'E2', 15: 'E3', 16: 'G#3', 20: 'A2', 21: 'E3', 22: 'A3', 32: 'A2', 33: 'E3', 34: 'A3', 38: 'E2', 39: 'E3', 40: 'G#3', 44: 'A2', 45: 'E3', 46: 'A3' } },
    canon: { title: 'Canon en ré', by: 'J. Pachelbel (vers 1680)',
      bass: seq('D3 A2 B2 F#2 G2 D2 G2 A2'), chords: [[62, 66, 69], [61, 64, 69], [62, 66, 71], [61, 66, 69], [62, 67, 71], [62, 66, 69], [62, 67, 71], [61, 64, 69]],
      a: seq('F#5 E5 D5 C#5 B4 A4 B4 C#5'), b: seq('D5 C#5 B4 A4 G4 F#4 G4 E4 D4 F#4 A4 G4 F#4 D4 F#4 E4') },
    lune: { title: 'Variations sur « Au clair de la lune »', by: 'chanson traditionnelle française',
      mel: seq('C5 C5 C5 D5 E5 - D5 - C5 E5 D5 D5 C5 - - - C5 C5 C5 D5 E5 - D5 - C5 E5 D5 D5 C5 - - - D5 D5 D5 D5 A4 - A4 - D5 C5 B4 A4 G4 - - - C5 C5 C5 D5 E5 - D5 - C5 E5 D5 D5 C5 - - -'),
      roots: [0, 0, 7, 0, 0, 0, 7, 0, 7, 2, 2, 7, 0, 0, 7, 0] },
    saints: { title: 'When the Saints Go Marching In', by: 'traditionnel (gospel / jazz Nouvelle-Orléans)',
      mel: seq('. C5 E5 F5 G5 - - - . C5 E5 F5 G5 - - - . C5 E5 F5 G5 - E5 - C5 - E5 - D5 - - - . E5 E5 D5 C5 - - C5 E5 - G5 - G5 F5 - - . E5 F5 G5 E5 - C5 - D5 - C5 - - - - -'),
      chords: [[0, 4, 7, 11], [0, 4, 7, 11], [0, 4, 7, 11], [0, 4, 7, 11], [0, 4, 7, 11], [0, 4, 7, 11], [7, 11, 14, 17], [7, 11, 14, 17], [0, 4, 7, 11], [0, 4, 7, 10], [5, 9, 12, 16], [5, 8, 12, 15], [0, 4, 7, 11], [7, 11, 14, 17], [0, 4, 7, 11], [0, 4, 7, 11]] }
  };

  /* ---------- Stations ---------- */
  // world : 'terre', 'ly10' (captée seulement là-bas) ou 'all'
  // d : batterie (16 pas : x = frappe, o = fantôme) ; bass : oct8 | pat | walk | long | off ; comp : jeu d'accompagnement
  const STATIONS = [
    { id: 'ardent', name: 'Ardent FM', tag: 'pop synthé', world: 'terre', bpm: 112, key: 60, swing: 0, bpc: 1,
      prog: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], scale: [0, 2, 4, 7, 9],
      d: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' }, bass: 'oct8', comp: { inst: 'stab', pat: 'x.....x...x.....' }, lead: 'tri', choir: 'a', voiceLead: true,
      host: { f0: 205, name: 'Lina' }, jingle: [0, 4, 7, 12],
      tracks: ['Néons du port', 'Solène m\'attend', 'Coucher de soleil sur les quais', 'Cœur en surchauffe', 'Ambre et velours'],
      lines: ['Ardent FM, le son qui chauffe la baie ! Ici Lina, restez avec nous.', 'Il est l\'heure de la golden hour sur les quais, on monte le volume.', 'Petit message aux chauffeurs de taxi : on vous aime, mais clignotez.', 'Ardent FM — the hottest hits on the bay. Stay tuned!'] },
    { id: 'braise', name: 'Braise Nuit', tag: 'house', world: 'terre', bpm: 124, key: 57, swing: 0, bpc: 2,
      prog: [[0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14], [8, 12, 15, 19]], scale: [0, 3, 5, 7, 10],
      d: { k: 'x...x...x...x...', c: '....x.......x...', o: '..x...x...x...x.', h: '.x.x.x.x.x.x.x.x' }, bass: 'pat', bassPat: '..x...x...x...xo', comp: { inst: 'stab', pat: '..x....x..x.....' }, lead: 'sine', choir: 'o',
      host: { f0: 112, name: 'DJ Tison' }, jingle: [0, 7, 3, 10],
      tracks: ['Quai 4 h du matin', 'La piste brûle', 'Fièvre cuivrée', 'Lumen After'],
      lines: ['Braise Nuit, en direct du Club Braise. DJ Tison aux platines.', 'Les mains en l\'air sur la place, la nuit ne fait que commencer.', 'Braise Nuit — deep house until sunrise.', 'On garde le tempo, on garde la braise.'] },
    { id: 'lent', name: 'Quai Lent', tag: 'lo-fi', world: 'terre', bpm: 80, key: 62, swing: 0.18, bpc: 1,
      prog: [[2, 5, 9, 12], [7, 11, 14, 17], [0, 4, 7, 11], [9, 12, 16, 19]], scale: [0, 2, 4, 7, 9, 11],
      d: { k: 'x.........x.....', s: '....x.......x...', h: 'xoxoxoxoxoxoxoxo' }, bass: 'long', comp: { inst: 'epiano', pat: 'x........x......' }, lead: 'tri', choir: 'u', vinyl: true,
      host: { f0: 165, name: 'Maëlle' }, jingle: [4, 2, 0, -3],
      tracks: ['Pluie sur la vitre', 'Café des marins', 'Thé à la cannelle', 'Lampadaires'],
      lines: ['Quai Lent… on ralentit, on respire. Maëlle avec vous jusqu\'à l\'aube.', 'Un thé, la pluie, et ce morceau. Rien d\'autre.', 'Quai Lent — beats to drive slowly to.', 'Pensée pour ceux qui travaillent cette nuit sur le port.'] },
    { id: 'afro', name: 'Afro Braise', tag: 'afro · coupé-décalé', world: 'terre', bpm: 120, key: 64, swing: 0, bpc: 1,
      prog: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [5, 9, 12]], scale: [0, 2, 4, 7, 9],
      d: { k: 'x...x...x...x...', s: '....x..o....x..o', sh: 'xxx.xxx.xxx.xxx.', t: '..........x.x...' }, bass: 'pat', bassPat: 'x..x..x...x.x...', comp: { inst: 'pluck', pat: 'x.xx.xx.x.xx.xx.', arp: true }, lead: 'square', choir: 'a', voiceLead: true,
      host: { f0: 125, name: 'Kassi' }, jingle: [0, 2, 4, 7],
      tracks: ['Atalaku du port', 'Décalé doré', 'Maman Soleil', 'Grand Bassam la nuit', 'Wôyô'],
      lines: ['Afro Braise ! Kassi au micro, on décale, on décale !', 'Tout le monde sur la piste, même le gardien du parking.', 'Afro Braise — coupé-décalé, afrobeats, et beaucoup d\'amour.', 'Big up au quartier du marché, on vous entend d\'ici !'] },
    { id: 'kompa', name: 'Kompa Soleil', tag: 'zouk · kompa', world: 'terre', bpm: 96, key: 58, swing: 0.06, bpc: 1,
      prog: [[0, 3, 7, 10], [5, 8, 12, 15], [10, 14, 17], [3, 7, 10, 14]], scale: [0, 2, 3, 5, 7, 10],
      d: { k: 'x.....x.x.......', rim: 'x..x..x...x..x..', h: 'x.x.x.x.x.x.x.x.', cb: 'x...x.x.x...x.x.' }, bass: 'pat', bassPat: 'x.....x.x...x...', comp: { inst: 'epiano', pat: '..x...x...x...x.' }, lead: 'sax', choir: 'o', voiceLead: true,
      host: { f0: 190, name: 'Josette' }, jingle: [0, 3, 7, 10],
      tracks: ['Doudou cannelle', 'Gouyad sous la lune', 'Ti bo dans le cou', 'Rhum et mangue'],
      lines: ['Kompa Soleil, la radio qui fait danser collé-serré. Josette avec vous.', 'Un petit zouk pour les amoureux du front de mer.', 'Kompa Soleil — feel the gouyad.', 'Dédicace à Tonton Ferdinand qui fête ses quatre-vingts ans !'] },
    { id: 'rap', name: 'Rime Ardente', tag: 'rap', world: 'terre', bpm: 90, key: 57, swing: 0.12, bpc: 2,
      prog: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 10, 14]], scale: [0, 3, 5, 7, 10],
      d: { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.xxx.' }, bass: 'long', comp: { inst: 'piano', pat: 'x.........x.....' }, lead: 'sine', choir: 'o', rap: true,
      host: { f0: 118, name: 'MC Silex' }, jingle: [0, 3, 0, -2],
      tracks: ['Béton ardent', 'Quartier ambre', 'Seize mesures sur le quai', 'Le Boss de la Baie', 'Lettre à ma ville'],
      lines: ['Rime Ardente, le rap de la baie. MC Silex, micro ouvert.', 'Celle-là, elle tourne en boucle dans tous les scooters du quartier.', 'Rime Ardente — bars, beats and the bay.', 'Open mic jeudi au Lumen, ramenez vos carnets.'] },
    { id: 'rock', name: 'Rouille FM', tag: 'rock', world: 'terre', bpm: 138, key: 52, swing: 0, bpc: 1,
      prog: [[0, 7], [10, 17], [5, 12], [7, 14]], scale: [0, 3, 5, 7, 10],
      d: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', cr: true }, bass: 'oct8', comp: { inst: 'power', pat: 'x.x.x.x.x.x.x.x.' }, lead: 'dist', choir: 'a', voiceLead: true,
      host: { f0: 105, name: 'Gaston' }, jingle: [0, 3, 5, 7],
      tracks: ['Rouille et chrome', 'Autoroute du phare', 'Les Docks en feu', 'Moteur V8 et cœur brisé'],
      lines: ['Rouille FM, ça grince, ça crie, ça déménage. Gaston aux commandes.', 'Montez le son, tant pis pour les voisins.', 'Rouille FM — loud and proud since forever.', 'Si vous roulez trop vite, c\'est pas nous, c\'est la batterie.'] },
    { id: 'jazz', name: 'Velours Jazz', tag: 'jazz', world: 'all', bpm: 110, key: 53, swing: 0.33, bpc: 1,
      prog: [[2, 5, 9, 12], [7, 11, 14, 17], [0, 4, 7, 11], [9, 13, 16, 19]], scale: [0, 2, 3, 5, 7, 9, 10],
      d: { k: 'x.......x.......', r: 'x...x.xox...x.xo', hf: '....x.......x...' }, bass: 'walk', comp: { inst: 'piano', pat: '...x......x..x..' }, lead: 'sax',
      host: { f0: 98, name: 'Édouard' }, jingle: [0, 4, 7, 11],
      tracks: ['Velours minuit', 'Cuivre et fumée', { pd: 'saints' }, 'Valse des docks', 'Bleu nuit sur la baie de Braise'],
      lines: ['Velours Jazz… bonsoir. Édouard, et une contrebasse qui ronronne.', 'Fermez les yeux, imaginez un club enfumé sur le port.', 'Velours Jazz — smooth as amber.', 'Ce saxophone, mes amis, c\'est du miel.'] },
    { id: 'classique', name: 'Ambre Classique', tag: 'classique', world: 'all', bpm: 72, key: 60, swing: 0, bpc: 2,
      prog: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], scale: [0, 2, 4, 5, 7, 9, 11],
      d: {}, bass: 'long', comp: { inst: 'strings', pat: 'x...............' }, lead: 'flute', nodrums: true,
      host: { f0: 140, name: 'Hortense' }, jingle: [0, 7, 4, 12],
      tracks: [{ pd: 'bach' }, 'Ambre au crépuscule', { pd: 'elise' }, { pd: 'canon' }, { pd: 'lune' }],
      lines: ['Ambre Classique. Hortense, pour un moment d\'élégance.', 'Les grands maîtres, joués par l\'orchestre synthétique de LY10.', 'Ambre Classique — timeless music, no rush.', 'Respirez. La circulation peut attendre.'] },
    { id: 'ly10', name: 'Radio LY10', tag: 'synthwave', world: 'ly10', bpm: 100, key: 52, swing: 0, bpc: 2,
      prog: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], scale: [0, 3, 5, 7, 10],
      d: { k: 'x...x...x...x...', s: '....x.......x...', h: '.x.x.x.x.x.x.x.x' }, bass: 'oct16', comp: { inst: 'arp', pat: 'xxxxxxxxxxxxxxxx' }, lead: 'saw', choir: 'a', voiceLead: true,
      host: { f0: 150, name: 'IA Vesper' }, jingle: [0, 7, 12, 15],
      tracks: ['Couloir aérien 7', 'Néo-Ardent', 'Arche Lumen', 'Horizon cuivre'],
      lines: ['Radio LY10, émission depuis l\'orbite basse. Ici Vesper.', 'Trafic aérien fluide sur le couloir 7, bonne descente.', 'Radio LY10 — signal from the future.', 'Rappel : les gants de LY10 ne remplacent pas la ceinture.'] }
  ];
  const KEYSHIFT = [0, 2, -3, 5, -2];
  // fausses pubs humoristiques (marques inventées)
  const ADS = [
    'Pub — Pneus Gommette : ils adhèrent à tout, même à vos regrets.',
    'Pub — Café Sansommeil : dormir, c\'est pour les autres.',
    'Pub — Assurances Casse-Cou : on vous couvre… presque.',
    'Pub — Glaces Brûlante, la seule glace au piment. Attention, ça pique.',
    'Pub — Auto-école Freinage Doux : on a vu pire, on a vu vous.',
    'Ad — Soda Volcan: now with 30 % more lava. Not real lava.',
    'Pub — Mutuelle des Cascadeurs : vos os, notre passion.',
    'Pub — Pizzeria Quatre-Roues, livrée avant même la commande.'
  ];
  const trackName = (t) => (typeof t === 'string' ? t : PD[t.pd].title);

  // crédits affichés dans le jeu (options → Crédits musique)
  const CREDITS = [];
  for (const s of STATIONS) {
    const own = s.tracks.filter((t) => typeof t === 'string');
    if (own.length) CREDITS.push({ title: s.name + ' : « ' + own.join(' », « ') + ' »', by: 'musique originale composée pour LY10', lic: 'œuvre originale du jeu' });
  }
  for (const k of ['bach', 'elise', 'canon', 'saints', 'lune']) CREDITS.push({ title: '« ' + PD[k].title + ' »', by: PD[k].by, lic: 'domaine public — interprétation synthétisée LY10' });
  CREDITS.push({ title: 'Jingles, animateurs, voix et chœurs', by: 'voix synthétisées LY10 (formants WebAudio)', lic: 'œuvre originale du jeu' });
  CREDITS.push({ title: 'Têtes des passants (scans photo)', by: 'Têtes : mint.gg', lic: 'CC0 1.0' });
  CREDITS.push({ title: 'Publicités', by: 'marques entièrement fictives', lic: 'œuvre originale du jeu' });
  CREDITS.push({ title: 'Démarches des passants (marche, attente, course, variantes)', by: '100STYLE — Ian Mason, Sebastian Starke, Taku Komura (Zenodo 8127870), reciblées pour LY10', lic: 'CC BY 4.0' });
  CREDITS.push({ title: 'Corps, visages (yeux, cils, dents, expressions), cheveux et vêtements des passants', by: 'MakeHuman / MPFB 2 (ressources système), générés hors ligne pour LY10', lic: 'CC0 1.0' });
  CREDITS.push({ title: 'Bikini de la piscine (forme adaptée, couleurs du jeu)', by: 'punkduck — communauté MakeHuman', lic: 'CC BY 3.0' });
  CREDITS.push({ title: 'Piscine : peaux, coiffures, lunettes et casquette', by: 'MakeHuman, Margaret Toigo, jartur69, Rehman Polanski, Elvaerwyn, spamrakuen, kwnet_at ; dalle et bois : ambientCG', lic: 'CC0 1.0' });
  CREDITS.push({ title: 'Plans des villes (rues, bâtiments, parcs, eau, voies ferrées)', by: '© contributeurs OpenStreetMap (openstreetmap.org/copyright), convertis hors ligne pour LY10', lic: 'ODbL 1.0' });
  CREDITS.push({ title: 'Aucune radio réelle retransmise', by: 'aucun flux réseau : toute la musique est jouée dans le jeu, hors ligne', lic: '' });

  /* ---------- Moteur ---------- */
  // opts.fixed : id de station (émetteur dans le monde) ; opts.lite : sans voix ni écho
  LY.makeRadio = function (AC, out, opts) {
    opts = opts || {};
    const bus = AC.createGain(), lp = AC.createBiquadFilter(), hp = AC.createBiquadFilter(), vol = AC.createGain();
    lp.type = 'lowpass'; lp.frequency.value = opts.lite ? 9000 : 6500; hp.type = 'highpass'; hp.frequency.value = 70;
    bus.connect(hp); hp.connect(lp); lp.connect(vol); vol.connect(out); vol.gain.value = 0;
    if (!opts.lite) { // petit écho pour l'espace
      const dl = AC.createDelay(1), fb = AC.createGain(), wet = AC.createGain();
      dl.delayTime.value = 0.32; fb.gain.value = 0.28; wet.gain.value = 0.22;
      bus.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(hp);
    }
    // saturation pour la guitare rock
    const dist = AC.createWaveShaper(), dLp = AC.createBiquadFilter(), dIn = AC.createGain();
    const curve = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; curve[i] = Math.tanh(x * 6) * 0.8; }
    dist.curve = curve; dLp.type = 'lowpass'; dLp.frequency.value = 3200; dIn.gain.value = 1;
    dIn.connect(dist); dist.connect(dLp); dLp.connect(bus);

    const nbuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate), nd = nbuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    function osc(type, f, t, dur, v, att, cut, dest) {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (att || 0.005));
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, (att || 0.005) + 0.01));
      let n = o;
      if (cut) { const f2 = AC.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.setValueAtTime(cut, t); f2.Q.value = 2; o.connect(f2); n = f2; }
      n.connect(g); g.connect(dest || bus); o.start(t); o.stop(t + dur + 0.05);
      return o;
    }
    function noise(t, dur, v, type, f, dest) {
      const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
      s.buffer = nbuf; fl.type = type; fl.frequency.value = f;
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl); fl.connect(g); g.connect(dest || bus); s.start(t, (t * 7.31) % 0.5); s.stop(t + dur + 0.02);
    }
    // voix synthétisée : source en dents de scie + 3 formants de voyelle
    const VOW = { a: [800, 1150, 2900], o: [450, 800, 2830], e: [400, 2000, 2550], i: [300, 2300, 3000], u: [325, 700, 2530] };
    function voice(f, t, dur, v, vow, glide) {
      if (opts.lite) return;
      const o = AC.createOscillator(), g = AC.createGain(), F = VOW[vow] || VOW.a;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t);
      if (glide) o.frequency.linearRampToValueAtTime(f * glide, t + dur);
      if (dur > 0.3) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 5.3; lg.gain.value = f * 0.013; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.1); }
      const a = Math.min(0.07, dur * 0.3);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a);
      g.gain.setValueAtTime(v, t + Math.max(a, dur - 0.08)); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      F.forEach((ff, i) => { const bp = AC.createBiquadFilter(), fg = AC.createGain(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = ff / 80; fg.gain.value = [3.2, 1.8, 0.9][i]; o.connect(bp); bp.connect(fg); fg.connect(g); });
      g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
    }
    const kick = (t, v) => { const o = osc('sine', 150, t, 0.32, v); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); };
    const snare = (t, v) => { noise(t, 0.18, v, 'bandpass', 1900); osc('triangle', 210, t, 0.09, v * 0.5); };
    const clap = (t, v) => { for (let i = 0; i < 3; i++) noise(t + i * 0.011, 0.12, v * 0.7, 'bandpass', 1400); };
    const hat = (t, v, open) => noise(t, open ? 0.22 : 0.045, v, 'highpass', 7500);
    const piano = (m, t, dur, v) => { osc('triangle', mtof(m), t, dur, v, 0.004, 3200); osc('sine', mtof(m + 12), t, dur * 0.5, v * 0.25, 0.003); };
    const strings = (m, t, dur, v) => { osc('sawtooth', mtof(m), t, dur, v, dur * 0.3, 1600); osc('sawtooth', mtof(m) * 1.005, t, dur, v, dur * 0.3, 1400); };
    function flute(m, t, dur, v) {
      const o = osc('sine', mtof(m), t, dur, v, 0.05);
      if (dur > 0.25) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 5; lg.gain.value = mtof(m) * 0.008; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
      noise(t, 0.06, v * 0.15, 'bandpass', mtof(m) * 2);
    }
    const bell = (m, t, dur, v) => { osc('sine', mtof(m), t, dur, v, 0.002); osc('sine', mtof(m) * 2.76, t, dur * 0.4, v * 0.3, 0.002); };
    function leadNote(s, m, t, dur, v) {
      switch (s.lead) {
        case 'tri': osc('triangle', mtof(m), t, dur, v, 0.01); osc('sine', mtof(m + 12), t, dur * 0.7, v * 0.25, 0.01); break;
        case 'square': osc('square', mtof(m), t, dur, v * 0.5, 0.005, 2400); break;
        case 'sax': { const o = osc('sawtooth', mtof(m), t, dur, v * 0.8, 0.03, 1500); if (dur > 0.25) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 5.5; lg.gain.value = mtof(m) * 0.01; l.connect(lg); lg.connect(o.frequency); l.start(t + 0.1); l.stop(t + dur + 0.05); } break; }
        case 'dist': osc('sawtooth', mtof(m), t, dur, v * 0.7, 0.005, 0, dIn); break;
        case 'flute': flute(m, t, dur, v); break;
        case 'saw': osc('sawtooth', mtof(m), t, dur, v * 0.6, 0.01, 2200); osc('sawtooth', mtof(m) * 1.007, t, dur, v * 0.6, 0.01, 2200); break;
        default: osc('sine', mtof(m), t, dur, v, 0.008); osc('sine', mtof(m + 12), t, dur * 0.6, v * 0.3, 0.008);
      }
    }

    const R = { on: !!opts.fixed, idx: 0, world: 'terre', level: 0, onChange: null, track: '', part: '', say: '', kind: '', ti: 0 };
    let nextT = 0, step = 0, cur = null, lastKey = '';
    R.list = () => (opts.fixed ? STATIONS.filter((s) => s.id === opts.fixed) : STATIONS.filter((s) => s.world === R.world || s.world === 'all'));
    R.station = () => (R.on ? R.list()[R.idx % R.list().length] : null);
    function retune() {
      cur = R.station(); lastKey = '';
      if (!cur) return;
      const sd = 60 / cur.bpm / 4;
      step = Math.floor(AC.currentTime / sd); // l'antenne « tourne » même quand on n'écoute pas
      nextT = AC.currentTime + 0.12;
      if (!opts.fixed) noise(AC.currentTime, 0.35, 0.18, 'bandpass', 2600, vol); // grésillement de changement de station
    }
    // R / bouton : coupée → station 1 → station 2 → … → coupée
    R.cycle = function () {
      const n = R.list().length;
      if (!R.on) { R.on = true; R.idx = 0; } else if (R.idx + 1 < n) R.idx++; else R.on = false;
      retune(); trackCheck(true);
      return R.station();
    };
    // choix direct (roue des stations) : i = -1 pour couper
    R.select = function (i) {
      if (i < 0) { if (R.on) { R.on = false; retune(); trackCheck(true); } return null; }
      R.on = true; R.idx = i % R.list().length; retune(); trackCheck(true);
      return R.station();
    };
    R.setWorld = function (w) { if (R.world === w) return; R.world = w; R.idx = 0; if (R.on) { retune(); trackCheck(true); } };
    R.setOn = function (v) { if (v === R.on) return; R.on = v; retune(); trackCheck(true); };

    // position dans le programme de la station (déterministe, calculée depuis l'horloge audio)
    function where(s, st) {
      const bar = Math.floor(st / 16), seg = Math.floor(bar / SEG), inSeg = bar % SEG, ti = seg % s.tracks.length;
      if (inSeg < ANT) return { kind: 'antenne', seg, ti, abar: inSeg, b16: st % 16, bar, ad: seg % 3 === 2 };
      const sb = inSeg - ANT, sec = section(sb);
      return { kind: 'titre', seg, ti, sb, sec, b16: st % 16, bar };
    }
    R.where = (sec) => (cur ? where(cur, Math.floor((AC.currentTime + (sec || 0)) / (60 / cur.bpm / 4))) : null);
    function trackCheck(force) {
      if (!cur) { R.track = R.part = R.say = R.kind = ''; if (force && R.onChange) R.onChange(null, ''); return; }
      const p = where(cur, step);
      R.ti = p.ti; R.kind = p.kind;
      R.track = trackName(cur.tracks[p.ti]);
      R.part = p.kind === 'titre' ? p.sec.name : 'antenne';
      R.say = p.kind === 'antenne' ? (p.ad ? ADS[Math.floor(hash(p.seg, 11) * ADS.length)] : cur.host.name + ' — ' + cur.lines[p.seg % cur.lines.length]) : '';
      const key = p.kind + p.seg;
      if (force || key !== lastKey) { lastKey = key; if (R.onChange) R.onChange(cur, R.track, R); }
    }

    function motif(seed, pos, dens) { // mélodie déterministe sur 2 mesures (croches)
      if (pos % 2 || hash(seed, pos) > dens) return null;
      let len = 2; while (len < 6 && pos + len < 32 && hash(seed, pos + len) > dens) len += 2;
      return { i: Math.floor(hash(seed + 5, pos) * 8), len };
    }
    const deg = (s, i) => s.scale[i % s.scale.length] + 12 * Math.floor(i / s.scale.length);

    function playAntenne(s, p, t, sd) {
      const key = s.key, bed = s.prog[0];
      if (p.abar === 0) { // jingle : clochettes + chœur qui chante le nom de la station
        if (p.b16 % 2 === 0 && p.b16 < 8) bell(key + 12 + s.jingle[p.b16 / 2], t, sd * 6, 0.12);
        if (p.b16 === 8) bed.forEach((n, i) => voice(mtof(key + n), t, sd * 8, 0.05, ['o', 'a', 'o'][i % 3]));
        if (p.b16 === 8) kick(t, 0.3);
        return;
      }
      // tapis musical continu sous la voix (enchaînement sans coupure)
      if (p.b16 === 0 && p.abar === 1) for (const n of bed) osc('sine', mtof(key + n), t, sd * 48, 0.03, sd * 4);
      if (p.b16 % 4 === 0) osc('sine', mtof(key - 24), t, sd * 3, 0.07);
      if (p.ad && p.b16 % 4 === 2) osc('triangle', mtof(key + 12 + bed[(p.b16 / 2 + p.abar) % bed.length]), t, sd * 1.5, 0.05, 0.003); // ritournelle de pub
      if (p.abar === 3 && p.b16 >= 12) return; // respiration avant le titre
      // babil de l'animateur (ou voix de pub, plus aiguë et rapide)
      const wi = p.abar * 16 + p.b16, seed = p.seg * 17 + s.bpm;
      if (hash(seed, Math.floor(wi / 4)) < 0.16) return; // fin de phrase
      const f0 = s.host.f0 * (p.ad ? 1.18 : 1) * (1 + 0.12 * Math.sin(wi * 0.45) - 0.04 * (wi % 4) / 4);
      const vw = 'aoeiu'[Math.floor(hash(seed + 3, wi) * 5)];
      const d = Math.min(sd * 0.9, 0.16);
      noise(t, 0.025, 0.04, 'highpass', 4000); // consonne
      voice(f0, t + 0.02, d, 0.07, vw, 0.92 + hash(seed, wi) * 0.12);
      if (sd > 0.17) voice(f0 * 1.04, t + sd * 0.5, d * 0.8, 0.06, 'aoeiu'[Math.floor(hash(seed + 4, wi) * 5)], 0.95);
    }

    function playSong(s, p, t, sd) {
      const ti = p.ti, sec = p.sec, sid = SEC_ID[sec.name], b16 = p.b16, sb = p.sb;
      const key = s.key + KEYSHIFT[(ti + s.bpm) % 5];
      const prog = sec.name === 'pont' ? [s.prog[2], s.prog[3], s.prog[1], s.prog[3]] : s.prog;
      const ch = prog[(Math.floor(sb / s.bpc) + ti) % prog.length];
      const root = key + ch[0] - 24, tt = t + (b16 % 2 ? s.swing * sd : 0);
      const E = [0.55, 0.8, 1, 0.65, 0.5][sid];
      const lastBar = sec.name === 'fin' && sec.bar === sec.len - 1;
      if (lastBar) { if (b16 === 0) { for (const n of ch) strings(key + n, t, sd * 20, 0.03); osc('sine', mtof(root), t, sd * 16, 0.18); kick(t, 0.35); } return; }
      // batterie
      const D = s.d, at = (pat, i) => (pat ? pat[i] : '.');
      const drums = !s.nodrums && !(sec.name === 'intro' && sec.bar < 2) && !(sec.name === 'fin' && sec.bar >= 2);
      const fill = sec.bar === sec.len - 1 && sec.name !== 'fin' && b16 >= 12;
      if (drums) {
        const sparse = sec.name === 'pont' && sec.bar < 4;
        const k = at(D.k, b16); if (k !== '.' && !sparse) kick(tt, k === 'x' ? 0.5 : 0.25);
        const sn = at(D.s, b16); if (sn !== '.' && !fill) snare(tt, sn === 'x' ? 0.25 * E + 0.05 : 0.07);
        if (at(D.c, b16) === 'x') clap(tt, 0.2);
        const h = at(D.h, b16); if (h !== '.') hat(tt, h === 'x' ? 0.06 * E : 0.025);
        if (at(D.o, b16) === 'x') hat(tt, 0.07, true);
        if (at(D.sh, b16) === 'x') noise(tt, 0.05, 0.04 * E, 'bandpass', 6000);
        if (at(D.rim, b16) === 'x') noise(tt, 0.03, 0.09, 'bandpass', 2500);
        if (at(D.cb, b16) === 'x') { osc('square', 800, tt, 0.07, 0.025, 0.001, 2500); osc('square', 540, tt, 0.07, 0.02, 0.001, 2500); }
        const r = at(D.r, b16); if (r !== '.') { noise(tt, 0.35, r === 'x' ? 0.05 : 0.025, 'highpass', 5200); osc('sine', 3150, tt, 0.25, 0.006); }
        if (at(D.hf, b16) === 'x') hat(tt, 0.03);
        if (at(D.t, b16) === 'x' && sid >= 2) { const o = osc('sine', 180, tt, 0.18, 0.18); o.frequency.exponentialRampToValueAtTime(90, tt + 0.15); }
        if (D.cr && b16 === 0 && sec.bar === 0) noise(t, 1.4, 0.07, 'highpass', 4000);
        if (fill) snare(t, 0.12 + (b16 - 12) * 0.05);
        if (b16 === 0 && sec.bar === 0 && sid === 2) noise(t, 1.1, 0.05, 'highpass', 4500); // crash à l'entrée du refrain
      }
      if (s.vinyl && b16 === 0) noise(t, sd * 16, 0.012, 'highpass', 3000); // craquement de vinyle
      // basse
      const bv = 0.13 * (sec.name === 'intro' ? 0.6 : 1);
      switch (s.bass) {
        case 'oct8': if (b16 % 2 === 0) osc('sawtooth', mtof(root + (b16 % 4 ? 12 : 0)), t, sd * 1.6, bv * 0.85, 0.004, 700); break;
        case 'oct16': osc('sawtooth', mtof(root + (b16 % 2 ? 12 : 0)), t, sd * 0.9, bv * 0.7, 0.003, 600); break;
        case 'pat': { const c = s.bassPat[b16]; if (c !== '.') osc('sawtooth', mtof(root + (c === 'o' ? 12 : 0) + (b16 >= 10 && s.bassPat === 'x..x..x...x.x...' ? 7 : 0)), t, sd * 1.5, c === 'o' ? bv * 0.6 : bv, 0.004, 550 + 300 * E); break; }
        case 'long': if (b16 === 0 && (sb % s.bpc === 0 || s.bpc === 1)) osc('sine', mtof(root), t, sd * 15 * Math.min(2, s.bpc), 0.2, 0.02); if (s.id === 'rap' && b16 === 10) osc('sine', mtof(root), t, sd * 5, 0.16, 0.01); break;
        case 'walk': if (b16 % 4 === 0) { const w = [0, ch[1] - ch[0], ch[2] - ch[0], (ch[3] || 12) - ch[0] - 1][b16 / 4]; osc('triangle', mtof(root + w), tt, sd * 3.6, 0.2, 0.006, 900); } break;
      }
      // accompagnement
      const cp = s.comp, cc = cp.pat[b16] === 'x' && !(sec.name === 'intro' && sec.bar < 1 && s.nodrums !== true);
      if (cc) switch (cp.inst) {
        case 'stab': for (const n of ch) osc('square', mtof(key + n), tt, sd * (s.id === 'braise' ? 1.2 : 3), 0.025, 0.006, 2200); break;
        case 'pluck': { const n = cp.arp ? ch[b16 % ch.length] + (b16 % 3 ? 12 : 0) : ch[0]; osc('triangle', mtof(key + 12 + n), tt, sd * 1.4, 0.06, 0.002, 3200); osc('square', mtof(key + n), tt, sd * 0.6, 0.012, 0.002, 2600); break; }
        case 'epiano': ch.forEach((n, i) => { osc('sine', mtof(key + n), tt + i * 0.015, sd * 7, 0.04, 0.01); osc('triangle', mtof(key + n + 12), tt + i * 0.015, sd * 2, 0.008, 0.005); }); break;
        case 'piano': ch.forEach((n) => piano(key + n, tt, sd * 5, 0.035)); break;
        case 'power': for (const n of ch) osc('sawtooth', mtof(key + n - 12), t, sd * 1.8, sid === 2 || sid === 3 ? 0.07 : 0.045, 0.003, 0, dIn); break;
        case 'arp': { const arp = ch.concat(ch.map((n) => n + 12)); osc('square', mtof(key + 12 + arp[b16 % arp.length]), t, sd * 0.8, 0.03, 0.002, 2600); break; }
        case 'strings': if (sb % s.bpc === 0) for (const n of ch) strings(key + n, t, sd * 16 * s.bpc, 0.025); break;
      }
      if (cp.inst === 'stab' && b16 === 0 && sb % 2 === 0 && s.id === 'ly10') for (const n of ch) strings(key + n, t, sd * 30, 0.018);
      if (s.nodrums && b16 % 4 === 0 && sid !== 0) piano(key + 12 + ch[(b16 / 4) % ch.length], t, sd * 6, 0.04); // arpège de piano
      // chœur sur les refrains
      if (s.choir && sid === 2 && b16 === 0 && sb % s.bpc === 0) ch.slice(0, 3).forEach((n, i) => voice(mtof(key + n + (i ? 0 : 12)), t, sd * 16 * s.bpc - 0.05, 0.035, s.choir));
      // mélodie : motif répété (le même à chaque refrain)
      const pos = (sec.bar % 2) * 16 + b16, seed = ti * 31 + sid * 7 + s.bpm;
      if (sid === 1 && s.rap) { // couplet rappé : syllabes en doubles croches
        if (hash(seed, pos) < 0.78 && !(pos % 16 === 15)) voice(mtof(key - 3 + (hash(seed + 1, pos) < 0.3 ? 3 : 0)), tt, sd * 0.85, 0.075, 'aoeiu'[Math.floor(hash(seed + 2, pos) * 5)], 0.94);
        return;
      }
      if (sid === 0 || sid === 4) return;
      const m = motif(seed, pos, sid === 2 ? 0.62 : sid === 3 ? 0.4 : 0.45);
      if (!m) return;
      const note = key + 12 + deg(s, m.i), dur = sd * m.len * 0.95;
      if (sid === 1 && s.voiceLead) voice(mtof(note), tt, dur, 0.06, 'aoe'[pos % 3]); // couplet chanté « la-la »
      else leadNote(s, note, tt, dur, sid === 2 ? 0.1 : 0.08);
      if (sid === 2 && s.voiceLead) voice(mtof(note), tt, dur, 0.04, 'a');
    }

    function playPiece(s, p, t, sd) {
      const pd = PD[s.tracks[p.ti].pd], sec = p.sec, sid = SEC_ID[sec.name], b16 = p.b16, sb = p.sb, st = sb * 16 + b16;
      const lastBar = sec.name === 'fin' && sec.bar === sec.len - 1;
      const tt = t + (b16 % 2 ? s.swing * sd : 0);
      if (pd === PD.bach) {
        if (lastBar) { if (b16 === 0) for (const n of seq('C3 C4 E4 G4 C5')) piano(n, t + (n % 7) * 0.01, sd * 16, 0.06); return; }
        const notes = pd.bars[sb % 16], i = [0, 1, 2, 3, 4, 2, 3, 4][b16 % 8];
        piano(notes[i], t, i === 0 ? sd * 16 : i === 1 ? sd * 15 : sd * 3, 0.06);
        if (sid >= 2 && b16 === 0) for (const n of notes.slice(1)) strings(n, t, sd * 16, 0.016);
        if (sid === 3 && b16 % 8 === 0) flute(notes[4] + 12, t, sd * 7.5, 0.05);
      } else if (pd === PD.elise) {
        if (lastBar) { if (b16 === 0) { piano(57, t, sd * 16, 0.07); piano(45, t, sd * 16, 0.06); } return; }
        const i = st % pd.mel.length, n = pd.mel[i], oct = sid === 3 ? -12 : 0;
        if (n > 0) piano(n + oct, t, sd * holdLen(pd.mel, i) * 1.4, 0.065);
        if (pd.lh[i]) piano(nm(pd.lh[i]), t, sd * 2.5, 0.045);
        if (sid >= 2 && i % 12 === 8) strings(n > 0 ? n - 12 : 57, t, sd * 10, 0.012);
      } else if (pd === PD.canon) {
        const ci = Math.floor(st / 4) % 8, ch = pd.chords[ci];
        if (lastBar) { if (b16 === 0) { strings(50, t, sd * 16, 0.05); for (const n of [62, 66, 69]) strings(n, t, sd * 16, 0.025); } return; }
        if (b16 % 4 === 0) osc('triangle', mtof(pd.bass[ci]), t, sd * 4, 0.18, 0.01, 900);
        if (sid >= 1 && b16 % 4 === 0) for (const n of ch) strings(n, t, sd * 4.2, 0.012);
        if (sid === 1 && b16 % 8 === 0) strings(pd.a[Math.floor(st / 8) % 8], t, sd * 8, 0.04);
        if (sid === 2 && b16 % 4 === 0) { strings(pd.b[Math.floor(st / 4) % 16], t, sd * 4, 0.035); if (sec.bar >= 4) flute(pd.a[Math.floor(st / 8) % 8] + 12, t, sd * 7.5, 0.03); }
        if (sid === 3 && b16 % 2 === 0) piano(ch[(b16 / 2) % 3] + 12, t, sd * 2, 0.04);
      } else if (pd === PD.lune) {
        const qi = Math.floor(st / 4) % pd.mel.length, n = pd.mel[qi], r = 48 + pd.roots[Math.floor(st / 16) % 16];
        if (lastBar) { if (b16 === 0) { bell(72, t, sd * 16, 0.08); piano(48, t, sd * 16, 0.06); } return; }
        if (b16 % 4 === 0 && n > 0) {
          const d = sd * 4 * holdLen(pd.mel, qi);
          if (sid <= 1) bell(n, t, d, 0.08); else if (sid === 2) flute(n, t, d * 0.95, 0.07); else piano(n + 12, t, d, 0.05);
        }
        if (b16 === 0) osc('triangle', mtof(r), t, sd * 14, 0.1, 0.02, 800);
        if (sid >= 2 && b16 % 4 === 2) for (const k of [0, 4, 7]) osc('sine', mtof(r + 12 + k + (pd.roots[Math.floor(st / 16) % 16] === 2 ? (k === 4 ? 0 : 0) : 0)), t, sd * 1.5, 0.018);
        if (sid === 3 && b16 % 2 === 1) osc('triangle', mtof(r + 24 + [0, 4, 7, 12][(b16 >> 1) % 4]), t, sd, 0.03, 0.002, 2500);
      } else if (pd === PD.saints) { // jazz Nouvelle-Orléans
        const hb = Math.max(0, sb - 4) % 16, ch = pd.chords[hb], key = s.key + 7, root = key + ch[0] - 24;
        if (lastBar) { if (b16 === 0) { for (const n of ch) piano(key + n, t, sd * 16, 0.05); osc('triangle', mtof(root), t, sd * 12, 0.2, 0.01, 900); } return; }
        if (b16 % 4 === 0) osc('triangle', mtof(root + [0, ch[1] - ch[0], ch[2] - ch[0], 5][b16 / 4]), tt, sd * 3.6, 0.2, 0.006, 900);
        if (b16 % 4 === 0 || b16 % 4 === 3) noise(tt, 0.3, b16 % 4 ? 0.025 : 0.05, 'highpass', 5200);
        if (b16 === 4 || b16 === 12) hat(t, 0.035);
        if (b16 === 6 || b16 === 14) ch.forEach((n) => piano(key + n, tt, sd * 2, 0.03));
        if (sid === 0) return;
        if (sid === 3) { const m = motif(91, (sec.bar % 2) * 16 + b16, 0.55); if (m) leadNote({ lead: 'sax' }, key + 12 + [0, 2, 4, 7, 9, 12, 14, 16][m.i], tt, sd * m.len, 0.08); return; }
        const qi = hb * 4 + Math.floor(b16 / 4), n = pd.mel[qi];
        if (b16 % 4 === 0 && n > 0) { const d = sd * 4 * holdLen(pd.mel, qi) * 0.95; leadNote({ lead: 'sax' }, n - 60 + key + 12 - 7 + 7, tt, d, 0.085); if (sid === 2) voice(mtof(n - 60 + key), tt, d, 0.03, 'o'); }
      }
    }

    function play(s, st, t) {
      const p = where(s, st), sd = 60 / s.bpm / 4;
      if (p.kind === 'antenne') playAntenne(s, p, t, sd);
      else if (typeof s.tracks[p.ti] === 'string') playSong(s, p, t, sd);
      else playPiece(s, p, t, sd);
    }

    // appelé à chaque image ; want = volume souhaité (0 = muet, ex. à pied dans le bar)
    R.update = function (want) {
      R.level += (want * (R.on ? 1 : 0) - R.level) * 0.08;
      vol.gain.setTargetAtTime(R.level, AC.currentTime, 0.05);
      if (!cur && opts.fixed && R.on) retune();
      if (!cur || R.level < 0.002) return;
      const sd = 60 / cur.bpm / 4;
      if (nextT < AC.currentTime) { nextT = AC.currentTime + 0.05; step = Math.floor(AC.currentTime / sd); } // onglet en arrière-plan / retour d'écoute
      while (nextT < AC.currentTime + 0.18) { play(cur, step, nextT); step++; nextT += sd; }
      trackCheck(false);
    };
    R.output = vol;
    R.stations = STATIONS;
    R.credits = CREDITS;
    R.trackName = trackName;
    R.SONG = SONG;
    return R;
  };
  LY.radioData = { STATIONS, CREDITS, SONG, ADS, PD };
})();
