/* Site LY10 : FR/EN seulement, détection de l'appareil pour le bouton Télécharger. */
(function () {
  'use strict';
  /* liste.json : { url, date, taille } par appareil (ancienne forme acceptée : un simple nom de fichier). */
  function fileOf(k) { var v = avail[k]; return typeof v === 'string' ? 'telechargements/' + v : (v && v.url) || FILES[k]; }
  function infos(k) {
    var v = avail[k], r = []; if (!v || !v.url) return '';
    if (v.date) r.push(new Date(v.date + 'T12:00:00').toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }));
    if (v.taille) { var mo = v.taille / 1e6; r.push((mo < 10 ? String(Math.max(0.1, Math.round(mo * 10) / 10)).replace('.', lang === 'fr' ? ',' : '.') : Math.round(mo)) + (lang === 'fr' ? ' Mo' : ' MB')); }
    if (k === 'android') r.push(lang === 'fr' ? 'le jeu se télécharge dans l\'application' : 'the game downloads inside the app');
    return r.join(' · ');
  }
  var FILES = { android: 'telechargements/LY10.apk', windows: 'telechargements/LY10-Setup.exe', mac: 'telechargements/LY10.dmg', linux: 'telechargements/LY10.AppImage' };
  var T = {
    fr: { 'nav.trailer': 'Bande-annonce', 'nav.shots': 'Captures', 'nav.dl': 'Télécharger', 'hero.kicker': 'Monde ouvert 3D',
      'hero.lead': "De la Terre d'aujourd'hui à une planète à dix années-lumière. Une ville, deux époques, des Failles dans le temps.",
      'dl.main': 'Télécharger', 'dl.for': 'Télécharger pour ', 'dl.web': 'Jouer dans le navigateur', 'dl.soon': 'bientôt', 'dl.pc': 'Version ordinateur', 'dl.maj': 'Le jeu installé sur ordinateur se met à jour tout seul à chaque nouveauté.', 'dl.ios': "Sur iPhone et iPad, joue dans le navigateur (Partager → Sur l'écran d'accueil).",
      'dl.note': 'Une seule progression : tes sauvegardes et ton compte sont partagés entre le navigateur, le téléphone et l\'ordinateur.',
      'p1.t': 'Une ville vivante', 'p1.d': 'À pied, en moto, en voiture ou en vaisseau : port, rues, fête foraine, jour et nuit, soleil et pluie.',
      'p2.t': 'Deux époques', 'p2.d': "Embarque sur l'Arche Lumen et rejoins Néo-Ardent. Les Failles relient le présent et le futur.",
      'p3.t': 'Partout', 'p3.d': 'Navigateur, Android, Windows, macOS et Linux. Ta progression te suit avec ton compte.',
      'foot.back': 'odysseegames.com', android: 'Android (APK)', windows: 'Windows', mac: 'macOS', linux: 'Linux (AppImage)',
      cap: ['Le port de Solène', 'Nuit de pluie au centre', 'En moto sur les quais', 'Le Zéphyr au-dessus du port', "À bord de l'Arche Lumen", 'Néo-Ardent, la ville qui vole', 'Le Gantelet sur la place Zénith'] },
    en: { 'nav.trailer': 'Trailer', 'nav.shots': 'Screenshots', 'nav.dl': 'Download', 'hero.kicker': '3D open world',
      'hero.lead': "From today's Earth to a planet ten light-years away. One city, two eras, rifts in time.",
      'dl.main': 'Download', 'dl.for': 'Download for ', 'dl.web': 'Play in the browser', 'dl.soon': 'soon', 'dl.pc': 'Computer version', 'dl.maj': 'Once installed on a computer, the game updates itself with every new release.', 'dl.ios': 'On iPhone and iPad, play in the browser (Share → Add to Home Screen).',
      'dl.note': 'One progress: your saves and account are shared between the browser, the phone and the computer.',
      'p1.t': 'A living city', 'p1.d': 'On foot, by motorbike, by car or by starship: harbour, streets, funfair, day and night, sun and rain.',
      'p2.t': 'Two eras', 'p2.d': 'Board the Arche Lumen and reach Néo-Ardent. The Rifts link the present and the future.',
      'p3.t': 'Everywhere', 'p3.d': 'Browser, Android, Windows, macOS and Linux. Your progress follows your account.',
      'foot.back': 'odysseegames.com', android: 'Android (APK)', windows: 'Windows', mac: 'macOS', linux: 'Linux (AppImage)',
      cap: ['The harbour of Solène', 'Rainy night downtown', 'Riding along the docks', 'The Zéphyr above the harbour', 'Aboard the Arche Lumen', 'Néo-Ardent, the flying city', 'The Gauntlet on Zénith square'] }
  };
  var IMG = ['port', 'nuit', 'moto', 'zephyr', 'arche', 'neo-ardent', 'gantelet'];
  var ORDER = ['android', 'windows', 'mac', 'linux'];
  var avail = {};
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function pickLang() {
    var q = (new URLSearchParams(location.search).get('lang') || '').slice(0, 2);
    if (q === 'fr' || q === 'en') return q;
    var s = get('ly10-site:lang'); if (s === 'fr' || s === 'en') return s;
    return (navigator.language || 'fr').slice(0, 2) === 'fr' ? 'fr' : 'en';
  }
  /* Appareil : android, ios, windows, mac, linux (ou '' si inconnu). Exposé pour les tests. */
  function detect(ua, platform, touch) {
    ua = ua || ''; platform = platform || '';
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(platform) && touch > 1)) return 'ios';
    if (/Win/i.test(platform) || /Windows/i.test(ua)) return 'windows';
    if (/Mac/i.test(platform) || /Mac OS X/i.test(ua)) return 'mac';
    if (/Linux|X11|CrOS/i.test(platform + ua)) return 'linux';
    return '';
  }
  var dev = detect(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
  var lang = pickLang();
  function render() {
    var d = T[lang];
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-t]').forEach(function (el) { if (d[el.dataset.t] != null) el.textContent = d[el.dataset.t]; });
    document.querySelectorAll('[data-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); });
    var g = document.getElementById('gal'); g.textContent = '';
    IMG.forEach(function (n, i) {
      var f = document.createElement('figure'), im = document.createElement('img'), c = document.createElement('figcaption');
      im.src = 'captures/' + n + '.jpg'; im.alt = d.cap[i]; im.width = 960; im.height = 540; im.loading = 'lazy'; c.textContent = d.cap[i];
      f.append(im, c); g.appendChild(f);
    });
    var ul = document.getElementById('links'); ul.textContent = '';
    ORDER.forEach(function (k) {
      var li = document.createElement('li'); if (k === dev) li.className = 'me';
      var name = document.createElement('span'), inf = document.createElement('small'); name.textContent = d[k]; inf.textContent = infos(k); name.appendChild(inf); li.appendChild(name);
      if (avail[k]) { var a = document.createElement('a'); a.href = fileOf(k); a.download = ''; a.textContent = d['dl.main']; li.appendChild(a); }
      else { var s = document.createElement('span'); s.className = 'soon'; s.textContent = d['dl.soon']; li.appendChild(s); }
      ul.appendChild(li);
    });
    /* Les paquets ordinateur sont proposés dès le haut de la page, même vu d'un téléphone. */
    var pc = document.getElementById('pcLinks'); pc.textContent = '';
    ['windows', 'mac', 'linux'].forEach(function (k) {
      if (!avail[k]) return; var a = document.createElement('a'), i = document.createElement('small');
      a.className = 'btn ghost pc'; a.href = fileOf(k); a.download = ''; a.textContent = k === 'linux' ? 'Linux' : d[k]; i.textContent = infos(k); a.appendChild(i); pc.appendChild(a);
    });
    document.getElementById('pcBox').hidden = !pc.childNodes.length;
    var main = document.getElementById('dlMain'), hint = document.getElementById('dlHint');
    main.textContent = d['dl.main']; main.href = '#telecharger'; hint.textContent = '';
    if (dev && FILES[dev]) {
      main.textContent = d['dl.for'] + d[dev];
      if (avail[dev]) { main.href = fileOf(dev); main.setAttribute('download', ''); hint.textContent = infos(dev); } else hint.textContent = d[dev] + ' — ' + d['dl.soon'];
    } else if (dev === 'ios') hint.textContent = d['dl.ios'];
  }
  document.querySelectorAll('[data-lang]').forEach(function (b) { b.addEventListener('click', function () { lang = b.dataset.lang; put('ly10-site:lang', lang); render(); }); });
  window.LY10SITE = { detect: detect, device: function () { return dev; } };
  render();
  /* liste.json est écrit par le build : seuls les fichiers réellement présents sont proposés. */
  fetch('telechargements/liste.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    .then(function (j) { avail = j || {}; render(); });
})();
