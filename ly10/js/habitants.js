/* LY10 — les 10 000 habitants de Solène.
   Partie pure : ni THREE, ni DOM, ni Math.random. La même personne, le même jour, à la même heure et par le même temps
   est toujours au même endroit : ou(personne, jour, heure, meteo). Rien n'est joué d'avance : la journée d'une personne
   se calcule quand on la demande (liste de rendez-vous), le chemin une seule fois par trajet.
   Temps : minutes absolues T = (jour-1)*1440 + minutes ; la journée d'une personne va de 4 h 30 à 4 h 30.
   Plan de ville : LY.HabVille (js/habitants-solene.js, fabriqué par tools/ville-habitants.js). */
(function (racine) {
  'use strict';
  const NB = 10000, RES = 7500, VISITE = 9200; // 0-7499 résidents, 7500-9199 séjours (hôtel, location), 9200-9999 à la journée
  const LENT = 1.15, VIF = 1.4, FEU = 24, ATT = 22.4, DEB = 270;
  const mel = (a, b, c = 0) => { let h = Math.imul(a ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((b + 0x7F4A7C15) | 0, 0xC2B2AE35) ^ Math.imul((c + 0x1656) | 0, 0x27D4EB2F); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15; return (h >>> 0) / 4294967296; };
  const pris = (l, h) => l[Math.min(l.length - 1, (h * l.length) | 0)];
  const premier = (n) => { for (n = Math.max(3, n | 1); ; n += 2) { let ok = true; for (let d = 3; d * d <= n; d += 2) if (n % d === 0) { ok = false; break; } if (ok) return n; } };

  /* ---------- feux : la même horloge que rue_dense.js, en minutes de jeu ---------- */
  const hFeu = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const feu = (X, Z, axe, T) => { const t = (((T + hFeu(X * 0.1, Z * 0.1) * FEU) % FEU) + FEU) % FEU; return axe === 0 ? t : (t + 12) % FEU; }; // 0-9 vert, 9-11,5 orange, puis rouge

  /* ---------- noms, métiers ---------- */
  const PF = 'Inès,Maëlle,Salomé,Anouk,Clémence,Noémie,Yasmine,Léonie,Aïcha,Solveig,Capucine,Mina,Joséphine,Lison,Rokia,Élodie,Thaïs,Fanta,Margaux,Ophélie,Naïma,Céleste,Irina,Bérénice,Awa,Justine,Linh,Soraya,Apolline,Roxane,Coralie,Fatou,Agathe,Leïla,Estelle,Myriam,Gaëlle,Zélie,Hana,Paloma,Adèle,Nour,Victoire,Séverine,Odile,Martine,Jeanne,Colette'.split(',');
  const PH = 'Bastien,Idriss,Corentin,Malo,Yanis,Thibault,Amadou,Ulysse,Rémi,Kenji,Gaspard,Soan,Karim,Léandre,Octave,Moussa,Tristan,Élias,Joris,Mehdi,Valentin,Sékou,Achille,Loïc,Farid,Anselme,Ruben,Ilyès,Damien,Côme,Boubacar,Fabrice,Nils,Marius,Bilal,Cyprien,Hugo,Armand,Samir,Édouard,Théo,Wassim,Régis,Gérard,Lucien,Marcel,Alain,René'.split(',');
  const NOMS = 'Aubrelle,Vasseline,Tardenois,Koumaré,Brissac,Lormeau,Fontvive,Delorge,Sabatine,Marchemin,Belkacem,Oréval,Castagnet,Diarrassou,Violaine,Peyrache,Tissandre,Rouvière,Ambrosin,Kervella,Montlouis,Sauveterre,Haddouche,Lanterne,Bellerive,Cazenove,Traorel,Dumaine,Escoffet,Garrigue,Nguyenne,Hautbois,Jacquemont,Lespinas,Maréchaux,Navarrin,Ozanne,Pradelle,Quesnoy,Ravinel,Saint-Avre,Thévenot,Ursule,Valmoreau,Wattelin,Yvernault,Zaïdane,Bonnefoy,Chastaing,Desgranges,Falguière,Grandmaison,Hérault,Issoudun,Joubertin,Lafargue,Mirambeau,Noirmont,Orsenne,Pastourel,Rochebrune,Sénéchal,Torrentel,Villedieu'.split(',');
  const RUES = 'rue des Orangers,rue du Phare-Vieux,rue des Tuiles,rue de la Saline,rue des Verriers,rue Mirabelle,rue du Four-Doré,rue des Lampistes,rue de la Halle,rue des Cordiers,rue du Belvédère,rue des Figuiers,rue de l’Horloge,rue du Couchant,rue des Trois-Fontaines,rue de la Criée,rue des Ateliers,rue du Marégraphe,rue des Lauriers,rue de la Gare,rue des Pêcheurs,rue du Quai-Neuf,rue des Jasmins,rue de la Marée'.split(',');
  // g : genre de porte où l'on travaille ; d : heures d'embauche possibles ; n : durée ; off : 'we' ou deux jours qui tournent ; p : poids
  const M = {
    bureau: { nom: 'employé de bureau', g: 'bureau', d: [7.4, 9.9], n: [7, 8.6], off: 'we', p: 24 },
    ingenieur: { nom: 'ingénieur', g: 'bureau', d: [8, 10.2], n: [7.5, 9.5], off: 'we', p: 8 },
    comptable: { nom: 'comptable', g: 'bureau', d: [7.6, 9], n: [7, 8.2], off: 'we', p: 5 },
    teletravail: { nom: 'graphiste à domicile', g: null, p: 5 },
    commerce: { nom: 'vendeur', g: 'boutique', d: [8.4, 11], n: [6.5, 8], p: 13 },
    boulanger: { nom: 'boulanger', g: 'boutique', d: [6.2, 7], n: [6.5, 8], p: 2 },
    serveur: { nom: 'serveur', g: 'cafe', d: [10, 17], n: [6, 7.5], p: 10 },
    cuisinier: { nom: 'cuisinier', g: 'cafe', d: [9.5, 16.5], n: [6.5, 7.5], p: 5 },
    barman: { nom: 'barman', g: 'soir', d: [16.5, 18.5], n: [7, 8], p: 3 },
    dj: { nom: 'DJ', g: 'nuit', d: [20, 21], n: [5, 6], p: 0.4 },
    veilleur: { nom: 'veilleur de nuit', g: 'bureau', d: [18.5, 19.5], n: [7, 8], p: 1.5 },
    proprete: { nom: 'agent de propreté', g: 'bureau', d: [20.7, 21.05], n: [7.1, 7.25], p: 2.4, ronde: 'rue' },
    balayeur: { nom: 'balayeur', g: 'bureau', d: [4.65, 5.3], n: [6, 7], p: 1, ronde: 'rue' },
    policier: { nom: 'policier', g: 'bureau', d: [6.5, 18], n: [7, 8], p: 1.6, ronde: 'police' },
    livreur: { nom: 'livreur', g: 'boutique', d: [8, 15], n: [6, 7.5], p: 3, ronde: 'livre' },
    facteur: { nom: 'facteur', g: 'bureau', d: [7, 8.2], n: [6, 7], p: 1, ronde: 'livre' },
    jardinier: { nom: 'jardinier', g: 'logement', d: [6.8, 8], n: [6, 7], p: 1.2, ronde: 'parc' },
    pecheur: { nom: 'pêcheur', g: 'peche', d: [5.6, 7.5], n: [4.5, 6], p: 0 },
    sauveteur: { nom: 'maître-nageur', g: 'poste', d: [10, 10.4], n: [7.4, 7.8], p: 0 },
    hotel: { nom: 'employé d’hôtel', g: 'hotel', d: [6.6, 15], n: [7, 8], p: 2.5 },
    gare: { nom: 'agent de gare', g: 'gare', d: [6, 14], n: [7, 8], p: 1.5 },
    enseignant: { nom: 'enseignant', g: 'logement', d: [7.4, 8.4], n: [6, 8], off: 'we', p: 4 },
    medecin: { nom: 'médecin', g: 'logement', d: [7.5, 9.5], n: [7, 9], p: 2.5 },
    infirmier: { nom: 'infirmier', g: 'logement', d: [6.4, 13.5], n: [7, 8], p: 3 },
    coiffeur: { nom: 'coiffeur', g: 'boutique', d: [8.8, 10], n: [7, 8.5], p: 2 },
    artisan: { nom: 'artisan', g: 'logement', d: [7, 8.5], n: [7, 8.5], off: 'we', p: 6 },
    etudiant: { nom: 'étudiant', g: 'bureau', d: [8, 13], n: [3, 6], off: 'we', p: 9 },
    retraite: { nom: 'retraité', g: null, p: 0 }, chomeur: { nom: 'en recherche d’emploi', g: null, p: 8 }, conge: { nom: 'en congé', g: null, p: 7 },
    vacancier: { nom: 'en vacances', g: null, p: 0 }, affaires: { nom: 'en voyage d’affaires', g: 'bureau', d: [8.5, 10], n: [6, 8], p: 0 }, equipage: { nom: 'membre d’équipage en escale', g: null, p: 0 },
    pendulaire: { nom: 'travaille à Solène, habite ailleurs', g: 'bureau', d: [9.5, 11], n: [5.5, 6.5], off: 'we', p: 0 }, visiteur: { nom: 'visiteur d’un jour', g: null, p: 0 },
  };
  const MC = Object.keys(M), MI = {}; MC.forEach((k, i) => MI[k] = i);
  const FEM = { balayeur: 'balayeuse', 'employé de bureau': 'employée de bureau', 'ingénieur': 'ingénieure', vendeur: 'vendeuse', boulanger: 'boulangère', serveur: 'serveuse', cuisinier: 'cuisinière', barman: 'barmaid', 'veilleur de nuit': 'veilleuse de nuit', policier: 'policière', livreur: 'livreuse', facteur: 'factrice', jardinier: 'jardinière', 'pêcheur': 'pêcheuse', 'maître-nageur': 'maître-nageuse', 'employé d’hôtel': 'employée d’hôtel', 'agent de gare': 'agente de gare', enseignant: 'enseignante', infirmier: 'infirmière', coiffeur: 'coiffeuse', artisan: 'artisane', 'étudiant': 'étudiante', 'retraité': 'retraitée', 'visiteur d’un jour': 'visiteuse d’un jour' };
  const GOUTS = ['la plage', 'la danse', 'le café en terrasse', 'le parc', 'la pêche', 'le shopping', 'les promenades au bord de l’eau', 'les longues nuits', 'la lecture sur un banc', 'le marché'];
  // les 30 premiers, suivis de près : [prénom, nom, sexe, âge, métier, foyer, étage, près de x, z]
  const TRENTE = [
    ['Marius', 'Tardenois', 0, 34, 'barman', 0, 3, -20, -5], ['Inès', 'Koumaré', 1, 27, 'serveur', 1, 2, -60, 32], ['Karim', 'Lormeau', 0, 41, 'commerce', 2, 4, 20, -60], ['Séverine', 'Oréval', 1, 38, 'policier', 3, 1, 70, -40], ['Joris', 'Peyrache', 0, 45, 'policier', 4, 5, -100, -60],
    ['Mehdi', 'Castagnet', 0, 29, 'livreur', 5, 2, 25, 10], ['Odile', 'Kervella', 1, 58, 'pecheur', 6, 1, -65, 20], ['Loïc', 'Sauveterre', 0, 31, 'sauveteur', 7, 2, -110, 12], ['Clémence', 'Violaine', 1, 33, 'medecin', 8, 3, -20, -90], ['Tristan', 'Violaine', 0, 35, 'bureau', 8, 3, -20, -90],
    ['Yasmine', 'Belkacem', 1, 26, 'etudiant', 10, 4, 20, -20], ['Hugo', 'Ravinel', 0, 27, 'commerce', 11, 2, 25, -30], ['Awa', 'Traorel', 1, 28, 'coiffeur', 12, 1, -25, -15], ['Nils', 'Hautbois', 0, 29, 'bureau', 13, 6, 65, -20], ['Jeanne', 'Rouvière', 1, 54, 'enseignant', 14, 2, -110, -20],
    ['Fabrice', 'Rouvière', 0, 56, 'artisan', 14, 2, -110, -20], ['Lison', 'Rouvière', 1, 25, 'etudiant', 14, 2, -110, -20], ['Lucien', 'Escoffet', 0, 70, 'retraite', 17, 1, 25, 30], ['Coralie', 'Ambrosin', 1, 39, 'chomeur', 18, 5, -70, -65], ['Linh', 'Nguyenne', 1, 25, 'etudiant', 19, 7, 70, -100],
    ['Moussa', 'Diarrassou', 0, 36, 'infirmier', 20, 2, 110, 20], ['Régis', 'Lespinas', 0, 49, 'facteur', 21, 1, 20, -100], ['Estelle', 'Pradelle', 1, 44, 'boulanger', 22, 1, -25, -10], ['Soraya', 'Zaïdane', 1, 32, 'dj', 23, 4, -60, 15], ['Anselme', 'Garrigue', 0, 52, 'jardinier', 24, 2, -100, -25],
    ['Bérénice', 'Fontvive', 1, 43, 'enseignant', 25, 3, 115, -100], ['Rokia', 'Sabatine', 1, 37, 'coiffeur', 26, 2, 70, 0], ['Damien', 'Ozanne', 0, 40, 'cuisinier', 27, 3, -100, 15], ['Gérard', 'Villedieu', 0, 57, 'gare', 28, 2, 110, -20], ['Naïma', 'Bellerive', 1, 46, 'conge', 29, 4, -30, 30],
  ];
  // postures d'un moment immobile (colonne « genre » des morceaux, à partir de 20)
  const GUICHET = { x: 8.6, sortie: [11.42, 12.46], entree: [13.5, 14.54] }; // ligne de portillons du métro (js/portillons.js), en mètres depuis le coin de la station
  const ACT = { attend: 20, parle: 21, banc: 22, rail: 23, danse: 24, peche: 25, serviette: 26, creme: 27, bronze: 28, nage: 29, seche: 30, herbe: 31, vigie: 32, valide: 33 };
  const FAM = { rail: 'rail', banc: 'banc', rond: 'parle', mur: 'parle', peche: 'peche', plage: 'bronze', danse: 'danse', herbe: 'herbe', poste: 'vigie' };

  function creer(V) {
    /* ---------- lieux : les portes d'abord, puis les places dehors ---------- */
    const NP = V.P.length, SP = V.S.slice(), NN0 = V.N.length, N = V.N.slice(), AR = V.E.map((e) => e.slice());
    let bestS = -1, bd = 1e9; N.forEach((n, i) => { const d = Math.hypot(n[0] + 131, n[1] - 71.1); if (d < bd && AR.some((e) => e[2] === 4 && (e[0] === i || e[1] === i))) { bd = d; bestS = i; } });
    for (const x of [-131.9, -116.4]) SP.push(['poste', bestS, x, 73.9, 0]); // postes des maîtres-nageurs, face à la mer
    const NL = NP + SP.length, LN = new Int32Array(NL), LX = new Float32Array(NL), LZ = new Float32Array(NL), LG = new Array(NL), LA = new Float32Array(NL);
    V.P.forEach((p, i) => { LN[i] = p[0]; LX[i] = p[1]; LZ[i] = p[2]; LG[i] = p[5]; });
    SP.forEach((s, i) => { i += NP; LN[i] = s[1]; LX[i] = s[2]; LZ[i] = s[3]; LG[i] = s[0]; LA[i] = s[4]; });
    const porte = (nom) => V.P.findIndex((p) => p[7] === nom), HOTEL = porte('hotel'), GARES = [porte('gare'), porte('gare2')].filter((x) => x >= 0);
    const parGenre = {}; for (let l = 0; l < NL; l++) (parGenre[LG[l]] = parGenre[LG[l]] || []).push(l);
    parGenre.hotel = [HOTEL]; parGenre.soir = (parGenre.cafe || []).concat(parGenre.nuit || []);
    const SOIR = [porte('cobalt'), porte('rosa'), porte('lumen'), porte('toit')].filter((x) => x >= 0);
    const point = (l, r = 0, n = 1) => { if (LG[l] === 'mur' && n > 1) { const c = r % 2 ? -0.4 : 0.4, y = LA[l]; return [LX[l] + Math.cos(y) * c, LZ[l] - Math.sin(y) * c, y - Math.sign(c) * Math.PI / 2]; } if (LG[l] !== 'rond' && !(LG[l] === 'herbe' && n > 1)) return [LX[l], LZ[l], LA[l]]; const a = 0.8 + r * 6.2832 / Math.max(2, n), R = SP[l - NP][5] || 0.62; return [LX[l] + Math.sin(a) * R, LZ[l] + Math.cos(a) * R, a + Math.PI]; }; // en rond, visages vers le centre

    /* ---------- graphe : métro ajouté comme des arêtes entre bouches ---------- */
    const LIG = V.L || [[5, 4, 1, 0], [0, 1, 2, 6, 3], [5, 1, 6]], NM = V.M.length, arrets = [];
    for (let s = 0; s < NM; s++) { const d = new Array(NM).fill(99); d[s] = 0; const q = [s]; while (q.length) { const u = q.shift(); for (const l of LIG) { const k = l.indexOf(u); if (k < 0) continue; for (let j = 0; j < l.length; j++) if (d[l[j]] > d[u] + Math.abs(j - k)) { d[l[j]] = d[u] + Math.abs(j - k); q.push(l[j]); } } } arrets.push(d); }
    const HALL = 32, PMET = (n) => HALL + 38 + 36 * n + 44; // pire durée d'un trajet en métro, de bouche à bouche
    for (let a = 0; a < NM; a++) for (let b = a + 1; b < NM; b++) if (arrets[a][b] < 99) AR.push([V.M[a][0], V.M[b][0], 9, a, b, arrets[a][b]]);
    const NN = N.length, NE = AR.length, deb = new Int32Array(NN + 1), vA = new Int32Array(NE * 2), long = new Float32Array(NE), pireA = new Float32Array(NE);
    AR.forEach((e, k) => { deb[e[0] + 1]++; deb[e[1] + 1]++; long[k] = Math.hypot(N[e[0]][0] - N[e[1]][0], N[e[0]][1] - N[e[1]][1]); pireA[k] = e[2] === 9 ? PMET(e[5]) : (long[k] + 0.35) / LENT + (e[2] === 1 ? ATT / 3 : 0); });
    for (let i = 0; i < NN; i++) deb[i + 1] += deb[i]; { const c = deb.slice(); AR.forEach((e, k) => { vA[c[e[0]]++] = k; vA[c[e[1]]++] = k; }); }
    /* quatre façons d'aller au même endroit, une par immeuble : à chacun ses rues préférées, sinon toute la ville passe par les mêmes trottoirs */
    const VOIES = 4, voieDe = (h) => h & 3, arbres = new Array(NN * VOIES), gout = Array.from({ length: VOIES }, (_, y) => AR.map((e, k) => { if (!y) return 1; if (e[2] === 9) return [1, 1.15, 1.6, 0.9][y]; const x = Math.round((N[e[0]][0] + N[e[1]][0]) / 45), z = Math.round((N[e[0]][1] + N[e[1]][1]) / 45); return 0.8 + 0.75 * mel(x * 97 + z + 4000, 171, y); }));
    const arbre = (D, y = 0) => { // un arbre des plus courts chemins par destination, partagé par tout le monde
      const cle = D * VOIES + y, G = gout[y]; if (arbres[cle]) return arbres[cle];
      const c = new Float64Array(NN).fill(1e9), w = new Float32Array(NN).fill(1e9), nx = new Int16Array(NN).fill(-1), tas = [[0, D]]; c[D] = 0; w[D] = 0;
      while (tas.length) { const h = tas[0], f = tas.pop(); if (tas.length) { let i = 0; for (;;) { let j = 2 * i + 1; if (j >= tas.length) break; if (j + 1 < tas.length && tas[j + 1][0] < tas[j][0]) j++; if (tas[j][0] >= f[0]) break; tas[i] = tas[j]; i = j; } tas[i] = f; }
        const u = h[1]; if (h[0] > c[u]) continue;
        if (u !== D && LPorte[u]) continue; // une porte n'est jamais un raccourci
        for (let q = deb[u]; q < deb[u + 1]; q++) { const k = vA[q], e = AR[k], v = e[0] === u ? e[1] : e[0], d = c[u] + G[k] * (e[2] === 9 ? 65 + 30 * e[5] : long[k] + (e[2] === 1 ? 4 : 0)); if (d < c[v] - 1e-9) { c[v] = d; w[v] = w[u] + pireA[k]; nx[v] = k; let i = tas.length; tas.push(null); while (i > 0) { const p = (i - 1) >> 1; if (tas[p][0] <= d) break; tas[i] = tas[p]; i = p; } tas[i] = [d, v]; } } }
      return arbres[cle] = { nx, w, c }; };
    const LPorte = new Uint8Array(NN); V.P.forEach((p) => { LPorte[p[0]] = 1; });
    const bout = new Float32Array(NL); for (let l = 0; l < NL; l++) bout[l] = l < NP ? 0.75 : Math.hypot(LX[l] - N[LN[l]][0], LZ[l] - N[LN[l]][1]) + 1.3;
    const pire = (A, B, h) => A === B ? 0 : arbre(LN[B], voieDe(h)).w[LN[A]] + (bout[A] + bout[B]) / LENT + 2.5; // durée au pire (feux, rame ratée)
    const loin = (A, B) => arbre(LN[B]).c[LN[A]];
    const secteur = (l) => LX[l] < -45 ? 0 : LX[l] < 45 ? 1 : 2;

    /* ---------- la population, en tableaux compacts ---------- */
    const chez = new Int16Array(NB), etage = new Uint8Array(NB), metier = new Uint8Array(NB), lieuT = new Int16Array(NB).fill(-1), emb = new Float32Array(NB), duree = new Float32Array(NB), off = new Uint8Array(NB), age = new Uint8Array(NB), sexe = new Uint8Array(NB), foyer = new Int16Array(NB), amis = new Int16Array(NB).fill(-1);
    const fDeb = [], fNb = [];
    const logis = parGenre.logement.filter((p) => p !== HOTEL && !['malik', 'rose', 'lumen', 'atelier'].includes(V.P[p][7])), cum = []; let tot = 0;
    { const parBat = {}; logis.forEach((p) => { const b = V.P[p][6]; (parBat[b] = parBat[b] || []).push(p); });
      logis.forEach((p) => { const b = V.B[V.P[p][6]]; tot += b ? (b[2] - b[0]) * (b[3] - b[1]) * b[4] / parBat[V.P[p][6]].length : 150; cum.push(tot); }); }
    const tireLogis = (h) => { h *= tot; let a = 0, b = cum.length - 1; while (a < b) { const m = (a + b) >> 1; if (cum[m] > h) b = m; else a = m + 1; } return logis[a]; };
    const etages = (l) => { const b = V.B[V.P[l][6]]; return b ? Math.max(1, b[4]) : 2; };
    const poids = MC.map((k) => M[k].p), somme = poids.reduce((a, b) => a + b, 0);
    const tireMetier = (h, ag) => { if (ag >= 62) return MI.retraite; h *= somme; for (let i = 0; i < poids.length; i++) { h -= poids[i]; if (h < 0) return MC[i] === 'etudiant' && ag > 34 ? MI.bureau : i; } return MI.bureau; };
    const pecheurs = (parGenre.peche || []).filter((l, i) => i % 3 === 0); let nPech = 0, nPoste = 0;
    const embauche = (i) => { // le lieu de travail est à portée de marche du domicile, sauf une personne sur dix qui prend le métro
      const m = M[MC[metier[i]]]; if (!m.g) return;
      if (m.ronde === 'rue') lieuT[i] = chez[i]; const j = m.d; emb[i] = Math.round((j[0] + mel(i, 11) * (j[1] - j[0])) * 60) + Math.round(mel(i, 12) * 9); duree[i] = Math.round((m.n[0] + mel(i, 13) * (m.n[1] - m.n[0])) * 60); off[i] = m.off === 'we' ? 7 : (mel(i, 14) * 7) | 0;
      if (m.g === 'peche') { lieuT[i] = pecheurs[nPech++ % pecheurs.length]; return; } if (m.g === 'poste') { lieuT[i] = parGenre.poste[nPoste++ % 2]; return; }
      if (m.ronde === 'rue') return; const c = parGenre[m.g], loinOk = mel(i, 15) < 0.5; let b = -1, bs = 1e9; for (let q = 0; q < Math.min(9, c.length * 2); q++) { const l = c[(mel(i, 16, q) * c.length) | 0], d = loin(chez[i], l), s = l === chez[i] ? 900 : loinOk ? Math.abs(d - 230) : d < 20 ? 60 : d; if (s < bs) { bs = s; b = l; } } lieuT[i] = b; };
    const ajoute = (i, f, p, e, a, s) => { foyer[i] = f; chez[i] = p; etage[i] = e; age[i] = a; sexe[i] = s; };
    { const vus = new Map(); TRENTE.forEach((q, i) => { if (!vus.has(q[5])) { let b = 0, d = 1e9; for (const l of logis) { const e = Math.hypot(LX[l] - q[7], LZ[l] - q[8]); if (e < d) { d = e; b = l; } } vus.set(q[5], [fDeb.length, b]); fDeb.push(i); fNb.push(0); } const [f, p] = vus.get(q[5]); fNb[f]++; ajoute(i, f, p, Math.min(q[6], etages(p)), q[3], q[2]); metier[i] = MI[q[4]]; }); }
    for (let i = 30; i < RES;) { const h = mel(i, 1), n = Math.min(RES - i, h < 0.36 ? 1 : h < 0.72 ? 2 : h < 0.88 ? 3 : 4), p = tireLogis(mel(i, 2)), f = fDeb.length, a0 = 25 + ((mel(i, 3) ** 1.25) * 46 | 0), e = 1 + (mel(i, 4) * etages(p) | 0); fDeb.push(i); fNb.push(n);
      for (let k = 0; k < n; k++, i++) { const a = k < 2 ? a0 + (mel(i, 5) * 7 - 3 | 0) : a0 > 48 ? 25 + (mel(i, 5) * 8 | 0) : a0 + (mel(i, 5) * 8 - 4 | 0); ajoute(i, f, p, e, Math.max(25, Math.min(70, a)), k === 1 ? (mel(i - 1, 6) < 0.9 ? 1 - sexe[i - 1] : sexe[i - 1]) : mel(i, 6) < 0.52 ? 1 : 0); metier[i] = tireMetier(mel(i, 7), age[i]); } }
    for (let i = RES; i < NB;) { const v = i >= VISITE, h = mel(i, 1), n = Math.min((v ? NB : VISITE) - i, v ? (h < 0.6 ? 1 : h < 0.9 ? 2 : 3) : h < 0.25 ? 1 : h < 0.75 ? 2 : h < 0.9 ? 3 : 4), f = fDeb.length, p = v ? GARES[(mel(i, 2) * GARES.length) | 0] : mel(i, 2) < 0.5 ? HOTEL : tireLogis(mel(i, 8)), e = v ? 0 : 1 + (mel(i, 4) * etages(p) | 0); fDeb.push(i); fNb.push(n);
      for (let k = 0; k < n; k++, i++) { ajoute(i, f, p, e, 25 + (mel(i, 5) * 45 | 0), mel(i, 6) < 0.5 ? 1 : 0); metier[i] = v ? (n === 1 && h < 0.42 ? MI.pendulaire : MI.visiteur) : n === 1 ? (h < 0.09 ? MI.affaires : h < 0.14 ? MI.equipage : MI.vacancier) : MI.vacancier; } }
    for (let i = 0; i < NB; i++) embauche(i);
    // groupes d'amis de quatre, dans le même quartier (les quatre premiers sont voulus)
    const gMem = [[10, 11, 12, 13]]; { const q = [[], [], []]; for (let i = 0; i < RES; i++) if ((i < 10 || i > 13) && age[i] < 62) q[secteur(chez[i])].push(i); for (const l of q) { l.sort((a, b) => mel(a, 21) - mel(b, 21)); for (let k = 0; k + 3 < l.length; k += 4) gMem.push(l.slice(k, k + 4)); } gMem.forEach((m, g) => m.forEach((i) => { amis[i] = g; })); }
    const NF = fDeb.length, NG = gMem.length;

    /* ---------- séjours des touristes : 1 à 10 nuits, puis quelqu'un d'autre prend la chambre ---------- */
    const sejour = (f, D) => { const o = (mel(f, 31) * 11) | 0, b = Math.floor((D + o) / 11), q = D + o - b * 11; let s = 0, k = 0; for (;;) { const n = Math.min(11 - s, 1 + (mel(f, 32, b * 12 + k) ** 1.6 * 10 | 0)); if (q < s + n) return { no: b * 12 + k, premier: q === s, jour: q - s, nuits: n }; s += n; k++; } };
    const identite = (i, D, m) => { if (i < RES) return 0; if (i >= VISITE) return D * 13 + 7; const s = sejour(foyer[i], D); if (!s.premier || m === undefined || m >= 780) return s.no + 1; return sejour(foyer[i], D - 1).no + 1; }; // le matin du changement, l'ancien client est encore là
    const repos = (i, D) => { const m = metier[i]; if (!M[MC[m]].g) return true; const j = ((D - 1) % 7 + 7) % 7; if (off[i] === 7) return j >= 5; return j === off[i] || j === (off[i] + (mel(i, 17) < 0.5 ? 1 : 3)) % 7; };

    /* ---------- rendez-vous : {a, b, l, act, r, n, tour} — a : arrivé au plus tard, b : départ ---------- */
    const debJ = (D) => (D - 1) * 1440 + DEB + 3, finJ = (D) => D * 1440 + DEB - 6;
    const via = (A, B, h) => pire(A, h, h) + pire(h, B, h) + 10;
    const besoin = (A, B, h) => A >= NP && B >= NP ? via(A, B, h) : pire(A, B, h);
    const tient = (L, h, it, D) => { let i = 0; while (i < L.length && L[i].a <= it.a) i++; const p = L[i - 1], q = L[i]; if (it.b < it.a) return -1;
      if (p ? p.b + besoin(p.l, it.l, h) > it.a : debJ(D) + pire(h, it.l, h) > it.a) return -1;
      if (q ? it.b + besoin(it.l, q.l, h) > q.a : it.b + pire(it.l, h, h) > finJ(D)) return -1; return i; };
    const met = (L, h, it, D) => { const i = tient(L, h, it, D); if (i < 0) return false; L.splice(i, 0, it); return true; };
    const M0 = (D) => (D - 1) * 1440;
    const travail = (i, D) => { // travail et contraintes fixes du jour
      const L = [], h = chez[i], z = M0(D);
      if (i >= VISITE) { const j = ((D - 1) % 7 + 7) % 7; if (metier[i] === MI.visiteur ? mel(i, 41, D) > (j >= 5 ? 0.95 : 0.55) : repos(i, D)) return [{ a: debJ(D) + 1, b: finJ(D) - 1, l: h, act: 'absent' }]; if (metier[i] === MI.visiteur) { const a = z + 60 * (7 + mel(foyer[i], 42, D) * 4), b = z + 60 * (17 + mel(foyer[i], 43, D) * 3.5); return [{ a: debJ(D) + 1, b: a, l: h, act: 'absent' }, { a: b, b: finJ(D) - 1, l: h, act: 'absent' }]; } }
      else if (i >= RES) { const f = foyer[i], s = sejour(f, D); if (s.premier) { const p = pire(h, GARES[0], h), a = Math.max(debJ(D) + 60 + p + 10, z + 60 * (9.6 + mel(f, 44, D) * 2.4)), b = Math.max(a + 60, z + 60 * (13.5 + mel(f, 45, D) * 5)); L.push({ a, b, l: GARES[f % GARES.length], act: 'gare', r: i - fDeb[f], n: fNb[f], f: 1, valise: 1 }); } }
      if (!repos(i, D) && lieuT[i] >= 0) { const m = M[MC[metier[i]]], a = z + emb[i], it = { a, b: a + duree[i], l: lieuT[i], act: 'travail' }; if (m.ronde) it.tour = m.ronde; met(L, h, it, D); } return L; };
    const tables = new Map();
    const table = (D) => { // qui a droit à quelle place dehors ce jour-là : une permutation par quartier, donc jamais deux familles au même endroit
      let t = tables.get(D); if (t) return t; if (tables.size > 3) tables.delete(tables.keys().next().value);
      const libres = [[], [], []], tous = [[], [], []], bain = []; for (let f = 0; f < NF; f++) { let ok = true; const i0 = fDeb[f]; for (let k = 0; k < fNb[f]; k++) if (!repos(i0 + k, D)) ok = false; if (i0 >= RES && i0 < VISITE && sejour(f, D).premier) ok = false; const s = i0 >= VISITE ? 2 : secteur(chez[i0]); tous[s].push(f); if (ok) { libres[s].push(f); if (s < 2 || i0 >= RES && i0 < VISITE) bain.push(f); } }
      const rang = (l) => { const o = new Int32Array(NF).fill(-1); l.forEach((f, k) => { o[f] = k; }); return o; };
      t = { D, bain, rB: rang(bain), libres, tous, rL: libres.map(rang), rT: tous.map(rang) }; tables.set(D, t); return t; };
    const CR = { // créneaux par famille de places : 30 minutes de battement entre deux occupants
      plage: [[9.5, 11.7], [12, 14.2], [14.5, 16.7], [17, 19.2]],
      rond: [[8.5, 10.4], [10.65, 12.55], [12.8, 14.7], [14.95, 16.85], [17.5, 19.4], [19.65, 21.55], [21.8, 23.7], [23.95, 25.6]],
      rail: [[8, 9.6], [9.85, 11.45], [11.7, 13.3], [13.55, 15.15], [15.4, 17], [17.5, 19.1], [19.35, 20.95], [21.2, 22.8]],
      danse: [[20.4, 22.4], [22.95, 25], [25.55, 27.4]], peche: [[7.5, 9.8], [10.3, 12.5], [14, 16.2], [16.7, 19]] };
    CR.banc = CR.rail; CR.herbe = CR.rond; CR.mur = CR.rond;
    const cel = { duo: new Map() }; for (const f of ['plage', 'rond', 'mur', 'rail', 'banc', 'herbe', 'peche', 'danse']) { cel[f] = [[], [], []]; let l = (parGenre[f] || []); if (f === 'peche') l = l.filter((x) => !pecheurs.includes(x)); if (f === 'plage') { const c = l.slice().sort((a, b) => LZ[a] - LZ[b] || LX[a] - LX[b]); l = c.filter((x, i) => i % 2 === 0 && c[i + 1] && LX[c[i + 1]] - LX[x] < 2); l.forEach((x) => cel.duo.set(x, c[c.indexOf(x) + 1])); cel.plageD = [l.filter((x, k) => k % 3 < 2)]; cel.plage[0] = []; l.forEach((x, k) => { if (k % 3 === 2) cel.plage[0].push(x, cel.duo.get(x)); }); continue; } if (f === 'banc') { const c = l.slice().sort((a, b) => LX[a] - LX[b]); cel.bancD = [[], [], []]; for (let k = 0; k < c.length; k++) { const x = c[k], y = c[k + 1]; if (y !== undefined && LX[y] - LX[x] < 0.7) { cel.bancD[secteur(x)].push(x); cel.duo.set(x, y); k++; } else cel.banc[secteur(x)].push(x); } continue; } if (f === 'danse') { for (let k = 0; k + 3 < l.length; k += 4) cel[f][0].push(l[k]); continue; } l.forEach((x) => cel[f][secteur(x)].push(x)); }
    const tirage = (rg, nU, cells, creneaux, D, sel) => { const C = cells.length * creneaux.length; if (rg < 0 || !C) return null; const P = premier(Math.max(nU, C)), m = 1 + ((mel(D, 51, sel) * (P - 2)) | 0), a = (mel(D, 52, sel) * P) | 0, r = (rg * m + a) % P; if (r >= C) return null; const k = r % creneaux.length; const l = cells[(r / creneaux.length) | 0], d = LG[l] === 'danse' ? 0 : (LG[l] === 'plage' ? 0.5 : 0.95) * mel(l, 53); return { l, c: [creneaux[k][0] + d, creneaux[k][1] + d - (LG[l] === 'danse' ? 0 : 0.17)], cle: r }; };
    const aQui = (r, nU, C, D, sel) => { // à quel rang cette place revenait-elle ? (la permutation, à l'envers)
      const P = premier(Math.max(nU, C)), m = 1 + ((mel(D, 51, sel) * (P - 2)) | 0), a = (mel(D, 52, sel) * P) | 0; let x = 0, y = 1, u = P, v = m; while (v) { const q = (u / v) | 0; [u, v] = [v, u - q * v]; [x, y] = [y, x - q * y]; } const g = (((r - a + P) % P) * (((x % P) + P) % P)) % P; return g < nU ? g : -1; };
    const SEL = { plage: 1, rond: 2, rail: 3, banc: 4, herbe: 5, peche: 6, danse: 7, bancD: 8, mur: 9 }; FAM.bancD = 'banc'; CR.bancD = CR.rail; const TOURS = 7;

    /* sorties entre amis : tous s'y retrouvent, chacun part de chez soi */
    const memoG = new Map(), memoF = new Map(); const borne = (m, n) => { if (m.size > n) m.clear(); };
    const plusPres = (i, g, k) => { let l = -1, d = 1e9; for (let u = 0; u < 4; u++) { const q = pris(parGenre.cafe, mel(g, 64, k + u * 977)), w = pire(chez[i], q, chez[i]); if (w < d) { d = w; l = q; } } return l; }; // des amis se retrouvent dans leur quartier
    const sortieG = (g, D) => { const cle = D * 8192 + g; let e = memoG.get(cle); if (e !== undefined) return e; borne(memoG, 6000); e = null;
      const j = ((D - 1) % 7 + 7) % 7, h = mel(g, 61, D), fete = j === 4 || j === 5, m = gMem[g], z = M0(D), cand = [];
      if (mel(g, 60, D) < (fete ? 0.95 : 0.6)) { const q = tirage(g, NG, cel.danse[0], CR.danse, D, 70); if (q) cand.push({ a: z + q.c[0] * 60, b: z + q.c[1] * 60 - 8 * mel(g, 62, D), l: q.l, act: 'danse' }); }
      if (h < (fete ? 0.85 : 0.42)) for (let k = 0; k < 5; k++) { const soir = mel(g, 63, D * 8 + k) < 0.7, l = soir ? pris(SOIR, mel(g, 64, D * 8 + k)) : plusPres(m[0], g, D * 8 + k); const a = z + 60 * ((soir ? 20 : 18) + mel(g, 65, D * 8 + k) * (fete ? 3.6 : 2.6)); cand.push({ a, b: a + 60 * (soir ? 1.6 + mel(g, 66, D) * (fete ? 3.2 : 1.6) : 1 + mel(g, 66, D)), l, act: soir ? 'fete' : 'verre' }); }
      let bn = 1; for (const c of cand) { const ok = m.filter((i) => tient(travail(i, D), chez[i], c, D) >= 0); if (ok.length > bn) { bn = ok.length; e = Object.assign({ qui: ok }, c); if (bn === m.length) break; } }
      memoG.set(cle, e); return e; };
    /* sorties en foyer : plage, conversation, banc, restaurant ; ceux que leur travail retient n'y sont pas */
    const sortiesF = (f, D, tour = TOURS) => { const cle = (D * 8192 + f) * 8 + tour; let e = memoF.get(cle); if (e) return e; borne(memoF, 60000); e = tour ? sortiesF(f, D, tour - 1).slice() : [];
      const i0 = fDeb[f], n = fNb[f], h = chez[i0], z = M0(D), t = table(D), sec = i0 >= VISITE ? 2 : secteur(h), Ls = []; for (let k = 0; k < n; k++) Ls.push(avecAmis(i0 + k, D)); for (const ev of e) ev.qui.forEach((i) => met(Ls[i - i0], h, Object.assign({}, ev), D));
      const essaie = (it, min, max) => { const ok = []; for (let k = 0; k < n && ok.length < max; k++) if (tient(Ls[k], h, it, D) >= 0) ok.push(k); if (ok.length < min) return false; const ev = Object.assign({ qui: ok.map((k) => i0 + k), n: ok.length, f: 1 }, it); e.push(ev); ok.forEach((k) => met(Ls[k], h, Object.assign({}, it), D)); return true; };
      const place = (fam, cells, cren, rg, liste, sel, min, max) => { const q = tirage(rg, liste.length, cells, cren, D, sel + tour * 1000); if (!q) return; const cr = sel * 4096 + q.cle, C = cells.length * cren.length; const a = z + q.c[0] * 60 + 5 * mel(f, 71, D), b = z + q.c[1] * 60 - 7 * mel(f, 72, D); if (tient(Ls[0], h, { a, b, l: q.l }, D) < 0 && n === 1) return;
        for (let k = 0; k < tour; k++) { const g = aQui(q.cle, liste.length, C, D, sel + k * 1000); if (g >= 0 && sortiesF(liste[g], D, k).some((ev) => ev.cr === cr)) return; } essaie({ a, b, l: q.l, act: FAM[fam], cr }, min, max); };
      if (t.rB[f] >= 0) place('plage', n > 1 ? cel.plageD[0] : cel.plage[0], CR.plage, t.rB[f], t.bain, n > 1 ? 11 : 10, 1, 2);
      // les places de jour vont à ceux qui sont libres, celles du soir à tous : deux tirages qui ne se marchent pas dessus
      for (const fam of n > 1 ? ['rond', 'herbe', 'bancD', 'mur'] : ['rail', 'banc', 'peche']) for (const [cc, rg, liste, s] of [[CR[fam].filter((x) => x[0] < 17.5), t.rL[sec][f], t.libres[sec], 0], [CR[fam].filter((x) => x[0] >= 17.5), t.rT[sec][f], t.tous[sec], 1]]) place(fam, cel[fam][sec], cc, rg, liste, SEL[fam] * 10 + sec + s * 100, fam === 'rond' || fam === 'mur' ? 2 : 1, fam === 'rond' ? 4 : 2);
      if (!tour && n > 1 && mel(f, 73, D) < (i0 >= RES ? 0.6 : 0.22)) { let l = -1, d = 1e9; for (let k = 0; k < 3; k++) { const q = pris(parGenre.cafe, mel(f, 74, D * 4 + k)), w = pire(h, q, h); if (w < d) { d = w; l = q; } } const a = z + 60 * (18.6 + mel(f, 75, D) * 2.2); essaie({ a, b: a + 60 + 50 * mel(f, 76, D), l, act: 'repas' }, 2, 4); }
      memoF.set(cle, e); return e; };
    const avecAmis = (i, D) => { const L = travail(i, D), g = amis[i]; if (g >= 0) { const e = sortieG(g, D); if (e) { const r = e.qui.indexOf(i); if (r >= 0) met(L, chez[i], { a: e.a, b: e.b, l: e.act === 'danse' ? e.l + r : e.l, act: e.act, r, n: e.qui.length }, D); } } return L; };

    /* courses, déjeuner, promenades : ce que chacun fait seul dans les trous de sa journée */
    const tireProche = (liste, i, s, h, max) => { let l = -1, d = 1e9; for (let k = 0; k < 4; k++) { const q = pris(liste, mel(i, s, k)), w = pire(h, q, h); if (q !== h && w < d) { d = w; l = q; } } return d < max ? l : -1; };
    const noeuds = []; { const vu = new Uint8Array(NN); AR.forEach((e) => { if (e[2] === 0 || e[2] === 5 || e[2] === 6) for (const v of [e[0], e[1]]) if (!vu[v] && N[v][2] >= 0.85) { vu[v] = 1; noeuds.push(v); } }); }
    const parcN = []; AR.forEach((e) => { if (e[2] === 5) parcN.push(e[0], e[1]); });
    const etapesTour = (i, D, it) => { // une balade ou une ronde : des points de passage dont l'aller-retour tient dans le temps prévu
      const o = [], base = it.l; let u = LN[base], t = it.a + 2.5 * 2 + 2 * bout[base] / LENT; const s = D * 131 + Math.round(it.a - M0(D)); const max = it.tour === 'flane' ? 2 + (mel(i, 81, s) * 4 | 0) : 40;
      const fl = it.tour === 'flane', xb = N[u][0], zb = N[u][1]; for (let k = 0; k < (fl ? 60 : max * 3) && o.length < max; k++) { let v, d = 0; if (it.tour === 'livre') { const p = (mel(i, 82, s + k) * NP) | 0; v = LN[p]; if (p === base || LG[p] === 'ascenseur' || LG[p] === 'gare') continue; d = 1.5 + 3 * mel(i, 83, s + k); } else if (it.tour === 'parc') { v = parcN[(mel(i, 82, s + k) * parcN.length) | 0]; } else { v = noeuds[(mel(i, 82, s + k) * noeuds.length) | 0]; d = it.tour === 'flane' ? (mel(i, 83, s + k) < 0.9 ? 6 + 11 * mel(i, 84, s + k) : 0) : it.tour === 'rue' ? 5 + 8 * mel(i, 84, s + k) : 0; }
        if (v === u) continue; if (fl) { const dx = Math.hypot(N[v][0] - xb, N[v][1] - zb); if (dx < 8 || dx > Math.max(0.3 * (it.b - it.a), 26)) continue; } const w = arbre(v, voieDe(chez[i])).w[u]; if (w > (it.tour === 'flane' ? 130 : it.tour === 'rue' ? 90 : 110)) continue; const r = arbre(LN[base], voieDe(chez[i])).w[v]; if (t + w + d + 2 + r + 1 > it.b) { if (it.tour === 'flane') continue; if (k > 60) break; continue; } o.push([v, d]); t += w + d + 2; u = v; } return o; };
    const memoJ = new Map();
    const journee = (i, D, pluie) => { const cle = (D * 2 + (pluie ? 1 : 0)) * 16384 + i; let J = memoJ.get(cle); if (J) return J; borne(memoJ, 4000);
      const h = chez[i], z = M0(D), L = avecAmis(i, D), f = foyer[i]; for (const e of sortiesF(f, D)) { const r = e.qui.indexOf(i); if (r >= 0) met(L, h, { a: e.a, b: e.b, l: r === 1 && cel.duo.has(e.l) ? cel.duo.get(e.l) : e.l, act: e.act, r, n: e.n, f: 1 }, D); }
      const W = L.findIndex((x) => x.act === 'travail'), tr = W >= 0 ? L[W] : null, mD = D * 64;
      if (tr && !tr.tour && tr.l < NP && tr.a < z + 660 && tr.b > z + 900 && mel(i, 91, D) < 0.88) { // déjeuner dehors, près du travail
        const a0 = z + 60 * (11.8 + mel(i, 92, D) * 1.1), dj = 72 + 22 * mel(i, 90, D); if (mel(i, 93, D) < 0.45) { const l = tireProche(parGenre.cafe.concat(parGenre.boutique), i, 940 + D, tr.l, 75); if (l >= 0) { const w = pire(tr.l, l, h), a = a0 + w, b = a + 25 + 25 * mel(i, 94, D); L.splice(W, 1, { a: tr.a, b: a - w, l: tr.l, act: 'travail' }, { a, b, l, act: 'repas' }, { a: b + w, b: Math.max(tr.b, b + w), l: tr.l, act: 'travail' }); } }
        else L.splice(W, 1, { a: tr.a, b: a0, l: tr.l, act: 'travail' }, { a: a0, b: a0 + dj, l: tr.l, act: 'balade', tour: 'flane' }, { a: a0 + dj, b: tr.b, l: tr.l, act: 'travail' }); }
      const libre = !tr, visite = i >= VISITE, nb = visite ? 5 : i >= RES ? 6 : libre ? 5 : 2;
      for (let k = 0; k < nb; k++) { const q = mel(i, 95, mD + k), g = mel(i, 96, mD + k), a = z + 60 * (libre ? 7.6 + ((k + q) / nb) * 13.6 : tr.b < z + 1020 ? (tr.b - z) / 60 + 0.8 + q * 4 : k ? 17.4 + q * 4 : 6.6 + q * 3);
        if (g < 0.5 && !visite) { const n = 75 + 85 * mel(i, 97, mD + k); met(L, h, { a, b: a + n, l: h, act: 'balade', tour: 'flane' }, D); }
        else { const s = (a - z) / 60, c = g > 0.93 && s > 10 && s < 21 ? logis : s < 9 ? parGenre.cafe : s > 18.6 ? parGenre.cafe : mel(i, 98, mD + k) < 0.65 ? parGenre.boutique : parGenre.cafe, l = tireProche(c, i, 990 + mD + k, h, visite ? 260 : 125); if (l < 0) continue; met(L, h, { a, b: a + 14 + 34 * mel(i, 99, mD + k), l, act: c === logis ? 'visite' : c === parGenre.boutique ? 'courses' : 'cafe' }, D); } }
      if ((libre || visite) && age[i] < 45 && mel(i, 101, D) < (((D - 1) % 7 + 7) % 7 === 4 || ((D - 1) % 7 + 7) % 7 === 5 ? 0.16 : 0.05)) { const a = z + 60 * (23.4 + 3.4 * mel(i, 102, D)); met(L, h, { a, b: Math.min(finJ(D) - 6, a + 70 + 60 * mel(i, 103, D)), l: h, act: 'balade', tour: 'flane' }, D); }
      const O = pluie ? L.filter((x) => x.l < NP && x.act !== 'balade' && x.tour !== 'parc') : L;
      J = [{ a: -1e9, b: debJ(D), l: h, act: 'chez' }]; // on rentre chez soi entre deux rendez-vous quand le temps le permet
      for (const x of O) { const p = J[J.length - 1]; if (p.l !== h && x.l !== h) { const w1 = pire(p.l, h, h), w2 = pire(h, x.l, h); if (p.l >= NP && x.l >= NP || p.l !== x.l && x.a - p.b >= w1 + w2 + (visite ? 1e9 : 60)) J.push({ a: p.b + w1, b: p.b + w1, l: h, act: 'chez', tot: 1 }); else if (p.l >= NP) x.tot = 1; } else if (x.l === h) x.tot = 1; J.push(x); }
      J.push({ a: 1e9, b: 1e9, l: h, act: 'chez', tot: 1 }); memoJ.set(cle, J); return J; };

    /* ---------- un trajet : morceaux [t0,x0,z0, t1,x1,z1, genre, info] ----------
       genre : 0 trottoir, 1 passage, 2 seuil, 3 bouche de métro, 4 sable, 5 place, 6 quai, 7 on s'assied sur le banc, 8 station (info : numéro), 9 dans la rame ; >= 20 immobile (info : lacet) */
    const COL = 8; let buf = new Float64Array(8000), nb = 0;
    const seg = (t0, x0, z0, t1, x1, z1, g, k) => { if (nb + COL > buf.length) { const b = new Float64Array(buf.length * 2); b.set(buf); buf = b; } buf[nb] = t0; buf[nb + 1] = x0; buf[nb + 2] = z0; buf[nb + 3] = t1; buf[nb + 4] = x1; buf[nb + 5] = z1; buf[nb + 6] = g; buf[nb + 7] = k; nb += COL; };
    const CH = [], pS = [], file = []; // chemin : nœuds, arêtes
    const chemin = (a, b, y = 0) => { const t = arbre(b, y).nx; let u = a, g = 0; while (u !== b && g++ < 900) { const k = t[u]; if (k < 0) throw new Error('sans chemin ' + a + '>' + b); const e = AR[k]; u = e[0] === u ? e[1] : e[0]; pS.push(k); CH.push(u); } };
    const HX = 800, HZ = -900, GUI = GUICHET;
    const metro = (id, a, b, n, t, v, retard) => { // descendre, attendre que les gens sortent, monter, voyager, ressortir ; la rame suit le cycle de 36 de metro.js
      const q = mel(id, 101), c = q < 0.5 ? 14 : 34, xs = HX + 3.6 + 0.8 * mel(id, 102), xp = HX + c + (mel(id, 103) < 0.5 ? -1 : 1) * (1.1 + 2.4 * mel(id, 104)), zp = HZ + 9.35 + 1.2 * mel(id, 105), zc = HZ + 12.25 + 0.6 * mel(id, 106); let x = xs, z = HZ + 15.2;
      const va = (X, Z, g = 8, s = a) => { const d = Math.hypot(X - x, Z - z); if (d < 0.02) return; seg(t, x, z, t + d / v, X, Z, g, s); t += d / v; x = X; z = Z; };
      const ze = HZ + GUI.entree[mel(id, 113) < 0.5 ? 0 : 1], lec = HX + GUI.x - 0.78, tv = 1.1 + 0.6 * mel(id, 114); va(lec - 0.9, ze); va(lec, ze); seg(t, x, z, t + tv, x, z, ACT.valide, Math.PI / 2 + a * 100); t += tv; va(HX + GUI.x + 1, ze); va(HX + GUI.x + 1.9, zc); // on valide, le portillon s'ouvre
      va(xp, zc); va(xp, zp); let ph = t % 36, mb = 11 + 9 * mel(id, 107); if (ph < 0) ph += 36; let bT = t + ((mb - ph) % 36 + 36) % 36; seg(t, x, z, bT, x, z, 20, Math.PI + a * 100); t = bT;
      const xq = HX + c + (mel(id, 108) - 0.5) * 1.1; va(xq, HZ + 9.2); va(xq, HZ + 6.6); const ar = t - (t % 36) + 36 * n + 8.7 + 4 * mel(id, 109); seg(t, xq, HZ + 6.2, ar, xq, HZ + 6.2, 9, b); t = ar; x = xq; z = HZ + 6.6;
      va(xq, HZ + 9.4, 8, b); const xo = HX + c + (mel(id, 110) - 0.5) * 2, zo = HZ + 12.3 + 0.5 * mel(id, 111); va(xo, zo, 8, b); if (retard) { seg(t, x, z, t + retard, x, z, 20, Math.PI + b * 100); t += retard; }
      const v2 = mel(id, 115) < 0.5 ? 0 : 1, zg = HZ + GUI.sortie[v2], xr = HX + 2.7 + 0.7 * mel(id, 112); va(HX + GUI.x + 1.9, zo, 8, b); va(HX + GUI.x + 1, zg, 8, b); va(HX + GUI.x - 1.1, zg, 8, b); if (!v2) va(HX + 6.75, HZ + 12.2, 8, b); va(xr, zo + 0.3, 8, b); va(xr, HZ + 15.2, 8, b); return t; };
    const G6 = (l) => LG[l] === 'plage' || LG[l] === 'poste' ? 4 : LG[l] === 'banc' ? 7 : 6; // 7 : on s'assied ou on se lève du banc
    let dernierMetro = false;
    const trace = (id, A, B, t, o) => { // o : {v, off, ret, r, n (rang au départ), r2, n2 (à l'arrivée), tour, retard}
      const v = o.v, off = o.off, base = o.ret || 0; nb = 0; CH.length = pS.length = 0; dernierMetro = false; CH.push(o.dep ? o.dep[0] : LN[A]); const arr = new Map();
      if (o.tour) for (const [n, d] of o.tour) { const u = CH[CH.length - 1]; chemin(u, n, o.y); if (d) arr.set(CH.length - 1, d); }
      chemin(CH[CH.length - 1], LN[B], o.y); const m = CH.length; let x, z; const p0 = point(A, o.r, o.n), p1 = point(B, o.r2, o.n2); t += base;
      const ur = mel(id, 121) < 0.03, prof = mel(id, 122, 1) * (v > 1.3 ? 5.5 : 4.5);
      const dirs = (k) => { const a = N[CH[k]], b = N[CH[k + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
      const pos = (k, off) => { const n = N[CH[k]]; let ax = 0, az = 0, c = 0; if (k > 0 && AR[pS[k - 1]][2] !== 9) { const d = dirs(k - 1); ax -= d[1]; az += d[0]; c++; } let q = 1; if (k < m - 1 && AR[pS[k]][2] !== 9) { const d = dirs(k); if (c) q = 1 - ax * d[1] + az * d[0]; ax -= d[1]; az += d[0]; c++; } const w = Math.max(n[2], 0) * off / (c === 2 ? Math.max(1, q) : 1); return [n[0] + ax * w, n[1] + az * w]; };
      let p = pos(0, off); if (o.dep) { const q = o.dep, d = Math.hypot(p[0] - q[1], p[1] - q[2]); if (d > 0.01) { seg(t, q[1], q[2], t + d / v, p[0], p[1], q[3] || 0, 0); t += d / v; } } else if (A < NP) { const q = V.P[A]; seg(t, q[1] - q[3] * 0.7, q[2] - q[4] * 0.7, t + 0.7 / v, p[0], p[1], 2, A); t += 0.7 / v; } else { const d = Math.hypot(p[0] - p0[0], p[1] - p0[1]); seg(t, p0[0], p0[1], t + d / v, p[0], p[1], G6(A), A); t += d / v; } x = p[0]; z = p[1];
      for (let k = 0; k < m - 1; k++) { const e = AR[pS[k]], a = CH[k], g = e[2], w = v; p = pos(k + 1, off);
        if (g === 9) { dernierMetro = true; const s = V.M.findIndex((q) => q[0] === a), s2 = s === e[3] ? e[4] : e[3], ma = V.M[s], mb = V.M[s2]; seg(t, x, z, t + 1.6, ma[1], ma[2], 3, s); t += 1.6; t = metro(id, s, s2, e[5], t, v, o.retard || 0); seg(t, mb[1], mb[2], t + 1.6, p[0], p[1], 3, s2); t += 1.6; x = p[0]; z = p[1]; continue; }
        let c = v; if (g === 1) { c = o.fuit ? v : v * 1.25; if (!o.fuit && (k === 0 || AR[pS[k - 1]][2] !== 1)) { // au bord : on attend le petit bonhomme vert, en file
          const f = feu(e[3], e[4], e[5], t); if (f > (ur ? 9 : 2.5)) { let q = nb, av = 0; while (q - COL >= 0 && av < prof && buf[q - COL + 6] === 0) { q -= COL; av += Math.hypot(buf[q + 4] - buf[q + 1], buf[q + 5] - buf[q + 2]); } // la file remonte le trottoir, au-delà du dernier coin
            const d = dirs(k), la = Math.atan2(d[0], d[1]), trop = Math.max(0, av - prof); if (q < nb && av > 0.2) { while (q < nb && buf[q + 3] - buf[q] < 1e-9) q += COL; const reste = file; reste.length = 0; for (let j = q; j < nb; j++) reste.push(buf[j]);
              const L = Math.hypot(reste[4] - reste[1], reste[5] - reste[2]), r = L > 1e-6 ? Math.min(1, trop / L) : 0, cx = reste[1] + (reste[4] - reste[1]) * r, cz = reste[2] + (reste[5] - reste[2]) * r, tc = reste[0] + (reste[3] - reste[0]) * r, go = t + FEU - f + 0.15 + (av - trop) * 0.22, dec = go - tc;
              nb = q; if (r > 0) seg(reste[0], reste[1], reste[2], tc, cx, cz, 0, 0); seg(tc, cx, cz, go, cx, cz, 20, reste[4] !== cx || reste[5] !== cz ? Math.atan2(reste[4] - cx, reste[5] - cz) : la); seg(go, cx, cz, reste[3] + dec, reste[4], reste[5], 0, 0); for (let j = COL; j < reste.length; j += COL) seg(reste[j] + dec, reste[j + 1], reste[j + 2], reste[j + 3] + dec, reste[j + 4], reste[j + 5], reste[j + 6], reste[j + 7]); t += dec; }
            else { const go = t + FEU - f + 0.15; seg(t, x, z, go, x, z, 20, la); t = go; } } } }
        let d = Math.hypot(p[0] - x, p[1] - z); if (o.deux) for (const f of [0.22, 0.66]) { const a1 = pos(k, f), b1 = pos(k + 1, f); d = Math.max(d, Math.hypot(b1[0] - a1[0], b1[1] - a1[1])); } d /= c; seg(t, x, z, t + d, p[0], p[1], g, 0); t += d; x = p[0]; z = p[1];
        const s = arr.get(k + 1); if (s) { const q = V.P.findIndex((u) => u[0] === CH[k + 1]); if (q >= 0) { const P = V.P[q]; seg(t, x, z, t + 0.6, P[1] - P[3] * 0.7, P[2] - P[4] * 0.7, 2, q); seg(t + 0.6, P[1] - P[3] * 0.7, P[2] - P[4] * 0.7, t + 0.6 + s, P[1] - P[3] * 0.7, P[2] - P[4] * 0.7, 19, q); t += 0.6 + s; seg(t, P[1] - P[3] * 0.7, P[2] - P[4] * 0.7, t + 0.6, x, z, 2, q); t += 0.6; }
          else { const u = pos(k + 1, 0.74), d = Math.hypot(u[0] - x, u[1] - z) || 0.01, w = d / v; seg(t, x, z, t + w, u[0], u[1], g, 0); const la = Math.atan2(u[0] - x, u[1] - z); seg(t + w, u[0], u[1], t + w + s, u[0], u[1], 20, la); seg(t + w + s, u[0], u[1], t + w + w + s, x, z, g, 0); t += w + w + s; } } }
      if (B < NP) { const q = V.P[B]; seg(t, x, z, t + 0.7 / v, q[1] - q[3] * 0.7, q[2] - q[4] * 0.7, 2, B); t += 0.7 / v; } else { const d = Math.hypot(x - p1[0], z - p1[1]); seg(t, x, z, t + d / v, p1[0], p1[1], G6(B), B); t += d / v; }
      return t; };
    const ecart = (i, vif) => vif ? 0.26 * mel(i, 132) : 0.4 + 0.26 * mel(i, 132);   // chacun sa place sur le trottoir : pas de file indienne
    const allure = (i) => mel(i, 131) < 0.55 ? 0 : 1;
    const trajet = (i, P, Q) => { // de P (parti à partir de P.b) à Q (attendu à Q.a) ; ensemble si le foyer sort ensemble
      const g = (P.f && P.n > 1 && Q.act === 'chez') || (Q.f && Q.n > 1 && P.act === 'chez') ? (P.f && P.n > 1 ? P : Q) : null, r = g ? g.r : 0, al = allure(i);
      const o = g ? { v: LENT, off: r & 1 ? 0.22 : 0.66, ret: (r >> 1) * 0.9 + (r & 1) * 0.3, deux: 1 } : { v: al ? VIF : LENT, off: ecart(i, al), ret: 0 }; o.y = voieDe(chez[i]); o.r = P.r || 0; o.n = P.n || 1; o.r2 = Q.r || 0; o.n2 = Q.n || 1; const id = g ? foyer[i] + 20000 : i; let t;
      if (Q.tot || Q.a > 5e8) t = P.b; else { t = Q.a - pire(P.l, Q.l, chez[i]); let f = trace(id, P.l, Q.l, t, o) - o.ret; if (dernierMetro) { for (let k = 6; k < 150; k += 6) { const e = trace(id, P.l, Q.l, t + k, o) - o.ret; if (e > Q.a) { t += k - 6; f = trace(id, P.l, Q.l, t, o) - o.ret; break; } } o.retard = Math.max(0, Math.floor((Q.a - f) / FEU) * FEU); } else t += Math.max(0, Math.floor((Q.a - f) / FEU) * FEU); }
      const fin = trace(id, P.l, Q.l, t, o); return { t0: t + o.ret, t1: fin, s: buf.slice(0, nb), grp: g ? o.off : null }; };
    /** La pluie : on quitte le trottoir ou le lieu où l'on est pour rentrer chez soi, à pied, par les mêmes rues.
        av : morceaux à finir d'abord ; t : départ ; dep : [nœud, x, z, genre] ; grp : décalage de côté si le foyer marche ensemble. */
    const retour = (i, av, t, dep, grp, vers) => { const g = grp != null, al = allure(i), sans = i % 5 >= 3, h = vers ? vers.l : chez[i]; const fin = trace(g ? foyer[i] + 20000 : i, h, h, t, { dep, v: vers ? vers.v : g ? VIF : sans ? 2.3 : al ? VIF : LENT, off: g ? grp : ecart(i, al), ret: 0, y: voieDe(chez[i]), deux: g ? 1 : 0, fuit: !!vers }); // vers {l, v} : fuir vers la porte l, sans attendre les feux
      const s = new Float64Array(av.length + nb); s.set(av); s.set(buf.subarray(0, nb), av.length); return { t0: av[0], t1: 1e12, fin, s, it: { l: h, act: 'chez' }, de: { l: NP, act: 'chez' }, l: -1, abri: 1, grp: g ? grp : null }; };
    const cote = (it) => it.f && it.n > 1 ? ((it.r || 0) & 1 ? 0.22 : 0.66) : null;
    const sejourPlage = (i, it, a, b) => { // serviette, crème, bronzette, bain, séchage, bronzette, on range
      const [x, z, la] = point(it.l), n = LN[it.l]; nb = 0; let t = a; const st = (d, g) => { seg(t, x, z, t + d, x, z, g, la); t += d; }; st(2, ACT.serviette); st(3.5, ACT.creme); const reste = b - t - 6; if (mel(i, 141, a | 0) < 0.72 && reste > 45) {
        const t1 = t + reste * (0.2 + 0.25 * mel(i, 142, a | 0)); st(t1 - t, ACT.bronze); let q = -1, d = 1e9; const c = arbre(n).c;  N.forEach((m, k) => { if (m[1] > 80 && c[k] < d && AR.some((e) => e[2] === 4 && (e[0] === k || e[1] === k))) { d = c[k]; q = k; } });
        if (q >= 0 && 2 * (c[q] + 2) / 1.1 + 2 * 24 + 14 < b - t1) { const ids = []; CH.length = pS.length = 0; CH.push(n); chemin(n, q); ids.push(...CH); const xs = Math.max(-148, Math.min(-98, N[q][0] + (mel(i, 143) - 0.5) * 15)), zs = 85.5 + 9 * mel(i, 144); let X = x, Z = z; const va = (u, w, v) => { const l = Math.hypot(u - X, w - Z); seg(t, X, Z, t + l / v, u, w, 4, 1); t += l / v; X = u; Z = w; }; const of = 0.35, l0 = ids.map((k) => [N[k][0] + of, N[k][1] + of * 0.6]); l0.forEach((p) => va(p[0], p[1], 1.1)); va(xs, zs, 0.55); const nage = Math.max(6, Math.min(26, b - t - (t - t1) - 12)); seg(t, X, Z, t + nage, X, Z, ACT.nage, mel(i, 145) * 6.28); t += nage; const re = l0.slice().reverse(); va(re[0][0] - 2 * of, re[0][1], 0.55); re.slice(1).forEach((p) => va(p[0] - 2 * of, p[1] - 2 * of * 0.6, 1.1)); va(x, z, 1.1); if (t + 5 < b) st(3, ACT.seche); } }
      if (b - t > 2.5) st(b - t - 2, ACT.bronze); if (b > t) st(b - t, ACT.serviette); return buf.slice(0, nb); };

    /* ---------- où est cette personne ? ---------- */
    const FIN = 1e8;
    const etape = (i, T, pluie) => { // le moment en cours : {t0, t1, s: morceaux ou null (à l'intérieur), it, l}
      const D = Math.floor((T - DEB) / 1440) + 1, J = journee(i, D, pluie); let k = 0; while (T >= J[k].b) k++;
      let P = J[k - 1], Q = J[k]; const zF = D * 1440 + DEB;
      if (P && P.l !== Q.l) { const t = trajet(i, P, Q); if (T < t.t0) { Q = P; k--; return reste(i, J, k, P.b, t.t0); } if (T < t.t1) return { t0: t.t0, t1: t.t1, s: t.s, it: Q, de: P, l: -1, grp: t.grp }; return reste(i, J, k, t.t1, Math.min(zF, Q.b)); }
      return reste(i, J, k, P ? P.b : (D - 1) * 1440 + DEB, Math.min(zF, Q.b)); };
    const reste = (i, J, k, a, b) => { const it = J[k]; if (it.l >= NP) { if (it.act === 'bronze') return { t0: a, t1: b, s: sejourPlage(i, it, a, b), it, l: it.l }; const p = point(it.l, it.r, it.n); return { t0: a, t1: b, s: new Float64Array([a, p[0], p[1], b, p[0], p[1], ACT[it.act] || (it.act === 'travail' ? ACT[FAM[LG[it.l]]] : 20), p[2]]), it, l: it.l }; }
      if (it.tour && b > it.a && b === it.b) { const D = Math.floor((it.a - DEB) / 1440) + 1, al = allure(i); let e = etapesTour(i, D, it); if (e.length) { const fait = (plus) => trace(i, it.l, it.l, it.a, { y: voieDe(chez[i]), v: al ? VIF : LENT, off: ecart(i, al), ret: 0, tour: plus ? e.map((q) => [q[0], q[1] + plus]) : e }); let f = fait(0); if (it.tour === 'rue' && f < it.b - 30) { const e0 = e, g = it.b - f; for (const w of [1.1, 0.8, 0.5]) { e = etapesTour(i, D, { a: it.a, b: it.b + g * w, l: it.l, tour: 'rue' }); f = fait(0); if (f <= it.b) break; } if (f > it.b) { e = e0; f = fait(0); } }   // la tournée s'allonge plutôt que de s'arrêter une heure au même coin
        // une équipe de nettoyage occupe tout son service : la marge des feux est rendue en temps passé sur place
        if ((it.tour === 'rue' || it.tour === 'flane') && f < it.b - 6) { const m = Math.min(it.tour === 'rue' ? 26 : 14, (it.b - f) / e.length); let ok = false; for (const w of [0.95, 0.8, 0.5]) { f = fait(m * w); if (f <= it.b) { ok = true; break; } } if (!ok) f = fait(0); }
        if (f <= it.b + 1) return { t0: a, t1: b, s: buf.slice(0, nb), it, l: it.l, tour: 1 }; } }
      return { t0: a, t1: b, s: null, it, l: it.l }; };
    const chercheS = (s, T) => { let a = 0, b = s.length / COL - 1; while (a < b) { const m = (a + b + 1) >> 1; if (s[m * COL] <= T) a = m; else b = m - 1; } return a * COL; };
    const ouT = (i, T, pluie, e) => { e = e || etape(i, T, pluie); const it = e.it, s = e.s, o = { dehors: false, x: 0, z: 0, lacet: 0, genre: -1, act: it.act, lieu: it.l, bouge: false, etape: e };
      if (!s || T < s[0] || T >= s[s.length - 5]) { const l = s && T < s[0] && e.de ? e.de.l : it.l; if (l < NP) { const p = V.P[l]; o.x = p[1] - p[3] * 0.7; o.z = p[2] - p[4] * 0.7; return o; } const p = point(l, it.r, it.n); o.x = p[0]; o.z = p[1]; o.lacet = p[2]; o.dehors = true; o.genre = 20; return o; }
      const q = chercheS(s, T), u = Math.min(1, Math.max(0, (T - s[q]) / Math.max(1e-6, s[q + 3] - s[q]))); o.x = s[q + 1] + (s[q + 4] - s[q + 1]) * u; o.z = s[q + 2] + (s[q + 5] - s[q + 2]) * u; o.genre = s[q + 6]; o.info = s[q + 7]; o.q = q; o.dehors = o.genre !== 19 && o.genre !== 9; o.sousSol = o.x > 500; o.bouge = o.genre < 9 && s[q + 3] > s[q]; o.lacet = o.genre >= 20 ? s[q + 7] : Math.atan2(s[q + 4] - s[q + 1], s[q + 5] - s[q + 2]); return o; };
    const mouille = (m) => m === true || m === 'pluie' || m === 'orage' || (m && typeof m === 'object' && (m.rain || (m.cur && m.cur.rain) || 0) > 0.25) || (typeof m === 'number' && m > 0.25);
    const ou = (personne, jour, heure, meteo) => ouT(personne, (jour - 1) * 1440 + heure * 60, mouille(meteo));

    /* ---------- fiche ---------- */
    const rue = (l) => { const p = V.P[l]; return 1 + ((mel(l, 151) * 40) | 0) + ' ' + RUES[Math.abs(Math.round((p[3] ? p[1] : p[2]) / 45) * 5 + (p[3] ? 3 : 0) + 40) % RUES.length]; };
    const LIEUX = { cobalt: 'Cobalt', rosa: 'Rosa Nox', lumen: 'Club Lumen', piscine: 'la piscine de l’hôtel', toit: 'le rooftop', gare: 'la gare de Solène', gare2: 'la gare de Solène', hotel: 'l’hôtel de Solène' };
    const nomLieu = (l) => { if (LG[l] === 'mur') return 'au bord du trottoir'; if (l < NP) { const p = V.P[l]; return LIEUX[p[7]] || ({ bureau: 'bureaux', boutique: 'boutique', cafe: 'café', logement: 'immeuble' }[p[5]] || p[5]) + ', ' + rue(l); } return { rail: 'la rambarde du front de mer', banc: 'un banc', rond: LX[l] > 45 && LZ[l] < 40 ? 'la place' : LZ[l] < 40 ? 'le parc Mirabelle' : 'le front de mer', peche: 'la jetée', plage: 'la plage', danse: 'la piste de la place', herbe: 'la pelouse du parc', poste: 'le poste de secours' }[LG[l]]; };
    const F0 = [4, 5, 6, 7, 10, 11], H0 = [0, 1, 2, 3, 8, 9];
    const corps = (i, D, m) => { const n = identite(i, D, m), s = i < RES ? sexe[i] : mel(i, 6, n) < 0.5 ? 1 : 0; return pris(s ? F0 : H0, mel(i, 161, n)); };
    const qui = (i, D = 1, m) => { const n = identite(i, D, m), t = i < 30 ? TRENTE[i] : null, s = i < RES ? sexe[i] : mel(i, 6, n) < 0.5 ? 1 : 0, f = foyer[i], nf = mel(f, 163, n) * NOMS.length | 0; const me = M[MC[metier[i]]];
      const fam = []; for (let k = 0; k < fNb[f]; k++) if (fDeb[f] + k !== i) fam.push(fDeb[f] + k);
      return { id: i, prenom: t ? t[0] : pris(s ? PF : PH, mel(i, 162, n)), nom: t ? t[1] : fNb[f] > 1 && mel(f, 164) < 0.7 ? NOMS[nf] : pris(NOMS, mel(i, 165, n)), femme: !!s, age: i < RES ? age[i] : 25 + (mel(i, 5, n) * 45 | 0), metier: s && FEM[me.nom] || me.nom, code: MC[metier[i]], adresse: i >= VISITE ? 'habite une autre ville' : rue(chez[i]) + ', ' + (etage[i] === 1 ? '1er' : etage[i] + 'e') + ' étage', porte: chez[i], etage: etage[i], travail: lieuT[i], lieuTravail: lieuT[i] >= 0 ? nomLieu(lieuT[i]) : null, foyer: fam, amis: amis[i] >= 0 ? gMem[amis[i]].filter((x) => x !== i) : [], gouts: [pris(GOUTS, mel(i, 166, n)), pris(GOUTS, mel(i, 167, n))].filter((x, k, l) => l.indexOf(x) === k), budget: 1 + (mel(i, 168) * 3 | 0), corps: corps(i, D, m), vient: i >= VISITE ? 'à la journée' : i >= RES ? pris(['par le train', 'par avion puis le train', 'en car puis à pied', 'par le bateau puis le train'], mel(f, 169, n)) : null, nuits: i >= RES && i < VISITE ? sejour(f, D).nuits : 0 }; };
    return { NB, RES, VISITE, NP, COL, ACT, V, N, AR, SP, LN, LX, LZ, LG, LA, chez, etage, foyer, metier, lieuT, amis, gMem, fDeb, fNb, ou, ouT, etape, retour, cote, journee, qui, corps, nomLieu, rue, pire, point, feu, repos, sejour, identite, table, arbre, mouille, mel, porte, vide() { memoJ.clear(); memoF.clear(); memoG.clear(); } };
  }
  const API = { creer, mel, NB, ACT, GUICHET, feu, M, VMAX: VIF * 1.25 };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else { const LY = racine.LY = racine.LY || {}; LY.Habitants = API; }
})(typeof window !== 'undefined' ? window : globalThis);
