/* LY10 — système de missions (Actes I et II, 20 missions) : donneurs, objectifs, balises, chrono, récompenses, sauvegarde. */
(function () {
  'use strict';
  const LY = window.LY;
  const $ = (id) => document.getElementById(id);
  const TCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window; // tactile : joystick + boutons, jamais de touches clavier
  const SAVE = 'ly10.save.v1';

  function load() {
    try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && typeof s.credits === 'number') return { credits: s.credits, done: s.done || [], flags: s.flags || {} }; } catch (e) { /* stockage indisponible */ }
    return { credits: 40, done: [], flags: {} };
  }
  function store(s) { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch (e) { /* ignore */ } }

  // Texture de faisceau : opaque en bas, s'efface vers le haut
  function beamTex() {
    const c = document.createElement('canvas'); c.width = 4; c.height = 128;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
    return new THREE.CanvasTexture(c);
  }

  LY.makeMissions = function (ctx) {
    const { scene, W, VS, P } = ctx;
    const st = load();
    const C = LY.C;
    const tex = beamTex();

    /* ---------- Balises 3D ---------- */
    function beacon(col, r) {
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.45, 46, 16, 1, true), mat);
      beam.position.y = 23; g.add(beam);
      const rmat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 40), rmat);
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.2; g.add(ring);
      g.userData = { beam, ring, mat, rmat, r };
      g.visible = false; scene.add(g);
      return g;
    }
    const bMain = beacon(C.gold, 3.2), bNext = beacon(C.copper, 3.2);

    /* ---------- Donneurs de mission (PNJ) ---------- */
    const npcs = {};
    const keep = [bMain, bNext]; // objets à garder visibles quand la ville est masquée (Arche Lumen)
    function npc(id, name, x, z, yaw, look, ship) {
      const holo = look === 'holo', ar = LY.arche;
      const c = holo ? { root: ar.makeHolo(), custom: true } : LY.makeCharacter(look);
      c.root.position.set(x, ship ? 0.01 : 0.16, z); c.root.rotation.y = yaw; (ship ? ar.group : scene).add(c.root);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: C.rose }));
      gem.position.y = holo ? 2.6 : 2.35; c.root.add(gem);
      const n = npcs[id] = { id, name, c, gem, x, z, yaw0: yaw, ship: !!ship, holo };
      W.interactions.push({
        get x() { return avail(id) ? x : 1e6; }, z, y: ship ? 0.01 : 0.16, r: 2.4, inside: !!ship,
        get label() { const m = byGiver(id); return 'Parler à ' + name + (m ? ' — « ' + m.title + ' »' : ''); },
        act: () => talk(id)
      });
      return n;
    }
    const barX = W.bar.doorX, barZ = W.bar.z1 + 2.2;
    const g = W.garage, gx = (g.x0 + g.x1) / 2;
    npc('mado', 'Mado', barX + 2.6, barZ, Math.PI, { top: 0x7a2a4a, pants: 0x2a1e18, hair: 0x3a1a10, skin: 0x8a5a3a, female: true });
    npc('rico', 'Rico', g.x1 + 2.2, g.z1 + 2.4, Math.PI * 0.75, { top: 0xe8a25a, pants: 0x3a2a24, hair: 0x120a06, skin: 0xc48a5a });
    npc('ines', 'Inès (Exode)', 104, 52, Math.PI, { top: 0xf4e2c8, pants: 0x4a3a2a, hair: 0x5a2a14, skin: 0xd9a07a, female: true });
    // Acte II : équipage de l'Arche Lumen
    const AS = LY.arche.spots;
    npc('ora', 'ORA', AS.ora.x, AS.ora.z, AS.ora.yaw, 'holo', true);
    npc('vasco', 'Commandant Vasco', AS.vasco.x, AS.vasco.z, AS.vasco.yaw, { top: 0xc8782a, pants: 0x2a1e18, hair: 0x7a7a6a, skin: 0xa8704a }, true);
    npc('sana', 'Dr Sana', AS.sana.x, AS.sana.z, AS.sana.yaw, { top: 0xf4e2c8, pants: 0x5a2a3a, hair: 0x120a06, skin: 0x9a6a46, female: true }, true);
    npc('teo', 'Teo, mécano', AS.teo.x, AS.teo.z, AS.teo.yaw, { top: 0x8a5a2a, pants: 0x3a2a24, hair: 0x2a1408, skin: 0xd9a07a }, true);
    const SHIPTALK = { sana: ['Dr Sana', ['Respire, ça passe. Le plus dur, c’est de ne plus voir Solène par le hublot.', 'Un an à bord, dix ans là-bas. Je pense à ma sœur tous les jours.']],
      teo: ['Teo', ['Le réacteur ronronne… sauf quand ORA décide de le faire chanter.', 'Si une vanne siffle, ferme-la avant que le plasma monte !']] };
    for (const id in SHIPTALK) W.interactions.push({ x: AS[id].x, z: AS[id].z, y: 0.01, r: 2.2, inside: true, when: () => !avail(id), label: 'Parler à ' + SHIPTALK[id][0], act: () => LY.game.say(SHIPTALK[id][0], LY.pick(SHIPTALK[id][1])) });

    /* ---------- Acte I (10 missions, Terre) puis Acte II (10 missions, Arche Lumen) ---------- */
    const lane = (x, z) => ({ x, z });
    const PORT = { x: 112, z: 50 };
    const MISSIONS = [
      {
        id: 'colis', world: 'terre', giver: 'mado', type: 'Livraison', title: 'Le colis de Mado', reward: 120,
        intro: [['Mado', 'Mon livreur m’a lâchée. Un colis m’attend à l’entrepôt du Port… tu peux le récupérer ?'],
          ['Mado', 'Ensuite, file le livrer à l’atelier des Hauts. Le client paie si ça arrive avant 2 minutes 30.']],
        steps: [
          { kind: 'goto', text: 'Récupère le colis à l’entrepôt du Port', at: lane(-26, 54), r: 3, done: 'Colis récupéré. Direction les Hauts ! 2:30 au chrono.', timeAfter: 150 },
          { kind: 'goto', text: 'Livre le colis à l’atelier des Hauts', at: lane(-67, -98), r: 3.5 }
        ],
        outro: ['Mado', 'Parfait, le client est ravi. Reste dans le coin : j’ai peut-être un autre service à te demander.']
      },
      {
        id: 'filature', world: 'terre', giver: 'mado', type: 'Filature', title: 'L’ombre du coursier', reward: 180, needCar: true,
        intro: [['Mado', 'Une sportive rose tourne autour du bar depuis trois jours. Je veux savoir pour qui roule ce coursier.'],
          ['Mado', 'Prends une voiture et suis-le. Pas trop près, sinon il te repère… pas trop loin non plus, ou tu le perds.']],
        steps: [
          { kind: 'drive', text: 'Prends un véhicule au garage', at: lane(gx, g.z1 - 4), r: 6 },
          { kind: 'tail', text: 'Suis la sportive rose à bonne distance (12 à 70 m)', node: [4, 3], need: 35, min: 12, max: 70, done: 'Il s’arrête devant les Docks d’Exode… Retourne voir Mado.' },
          { kind: 'goto', text: 'Raconte tout à Mado, au bar', at: lane(barX, barZ + 3), r: 6 }
        ],
        outro: ['Mado', 'Il livre pour Exode ? Intéressant… Rico, au garage, cherche un pilote pour ce soir. Dis-lui que je t’envoie.']
      },
      {
        id: 'course', world: 'terre', giver: 'rico', type: 'Course', title: 'Le tour des Quais', reward: 250, needCar: true,
        intro: [['Rico', 'On dit que tu conduis bien. Prouve-le : un tour complet du quartier, toutes les balises, en moins de 75 secondes.'],
          ['Rico', 'Prends une caisse au garage. Le chrono part à la première balise.']],
        steps: [
          { kind: 'drive', text: 'Monte dans un véhicule du garage', at: lane(gx, g.z1 - 4), r: 6 },
          { kind: 'ring', text: 'Passe toutes les balises', time: 75, startOnFirst: true,
            pts: [lane(45, 40), lane(90, 40), lane(90, 0), lane(90, -45), lane(45, -45), lane(0, -45), lane(-45, -45), lane(-45, 0), lane(-45, 40), lane(0, 40), lane(18, 40)] }
        ],
        outro: ['Rico', 'Pas mal du tout ! Garde la caisse : j’ai des pièces à livrer en urgence, repasse me voir.']
      },
      {
        id: 'pieces', world: 'terre', giver: 'rico', type: 'Livraison express', title: 'Pièces détachées', reward: 280, needCar: true,
        intro: [['Rico', 'Trois clients attendent leurs pièces aux quatre coins de Solène. Ouest, Hauts, puis Est.'],
          ['Rico', 'Une minute quarante, pas une de plus. Et reviens au garage après la dernière livraison !']],
        steps: [
          { kind: 'drive', text: 'Monte dans un véhicule du garage', at: lane(gx, g.z1 - 4), r: 6 },
          { kind: 'ring', text: 'Livre les pièces puis reviens au garage', time: 100, startOnFirst: false,
            pts: [lane(-135, 40), lane(-135, -135), lane(135, -135), lane(gx, g.z1 - 4)] }
        ],
        outro: ['Rico', 'Livré à l’heure, chapeau. Ce soir, j’ai besoin de toi pour un truc plus sérieux.']
      },
      {
        id: 'garde', world: 'terre', giver: 'rico', type: 'Défense', title: 'La nuit des alarmes', reward: 320, needCar: true,
        intro: [['Rico', 'Une bande s’attaque à mes garages satellites. Les alarmes vont sauter les unes après les autres.'],
          ['Rico', 'Fonce sur chaque alarme avant que le compte à rebours n’expire : ta présence suffit à les faire fuir.']],
        steps: [
          { kind: 'drive', text: 'Prends un véhicule', at: lane(gx, g.z1 - 4), r: 6 },
          { kind: 'defend', text: 'Rejoins chaque alarme avant la fin du compte à rebours', each: 30, r: 8,
            pts: [{ x: 0, z: 0, name: 'Garage du centre' }, { x: -90, z: -90, name: 'Garage des Hauts' }, { x: 90, z: -45, name: 'Garage de l’Est' }, { x: -45, z: 40, name: 'Garage du Port' }] }
        ],
        outro: ['Rico', 'La bande a filé. Une ingénieure d’Exode te cherchait, aux Docks. Ça avait l’air urgent.']
      },
      {
        id: 'proto', world: 'terre', giver: 'ines', type: 'Poursuite', title: 'Le prototype volé', reward: 400, needCar: true,
        intro: [['Inès (Exode)', 'Quelqu’un vient de voler une sportive rose de notre labo. Dans le coffre : la batterie de notre prototype de voiture volante.'],
          ['Inès (Exode)', 'Le voleur se cache dans les Hauts. Prends un véhicule, colle-le jusqu’à ce qu’il abandonne. Ne le perds pas !']],
        steps: [
          { kind: 'drive', text: 'Prends un véhicule', at: lane(gx, g.z1 - 4), r: 6 },
          { kind: 'approach', text: 'Trouve la sportive rose dans les Hauts', at: lane(90, -90), r: 45 },
          { kind: 'chase', text: 'Colle le voleur jusqu’à ce qu’il abandonne', time: 150 }
        ],
        outro: ['Inès (Exode)', 'La batterie est intacte… Tu pilotes comme personne. Avant de l’installer, j’ai besoin d’un coup de main sur le quai.']
      },
      {
        id: 'relais', world: 'terre', giver: 'ines', type: 'Énigme', title: 'Les relais du quai', reward: 300,
        intro: [['Inès (Exode)', 'Les trois relais du quai alimentent le Zéphyr. Il faut les réactiver dans le bon ordre, sinon tout disjoncte.'],
          ['Inès (Exode)', 'Le code d’Exode ? « Comme la lumière du couchant » : d’abord l’ambre, puis le cuivre, et le rubis en dernier. Une minute !']],
        steps: [
          { kind: 'use', order: true, time: 60, clearTime: true, text: 'Réactive les relais : ambre, cuivre, puis rubis (E)', wrong: 'Court-circuit ! Mauvais ordre : tout est à refaire, en commençant par l’ambre.',
            pts: [{ x: 116, z: 40, label: 'Réactiver le relais Ambre', ok: 'Relais Ambre en ligne' }, { x: 92, z: 40, label: 'Réactiver le relais Cuivre', ok: 'Relais Cuivre en ligne' }, { x: 104, z: 40, label: 'Réactiver le relais Rubis', ok: 'Relais Rubis en ligne' }],
            done: 'Le quai s’illumine. Retourne voir Inès.' },
          { kind: 'goto', text: 'Retourne voir Inès', at: lane(104, 49), r: 3.5 }
        ],
        outro: ['Inès (Exode)', 'Parfait, le courant passe. Le Zéphyr est prêt… et Exode cherche justement un pilote.']
      },
      {
        id: 'vol', world: 'terre', giver: 'ines', type: 'Recrutement Exode', title: 'Le premier vol', reward: 700, needCar: true,
        intro: [['Inès (Exode)', 'Avec la batterie, le Zéphyr est enfin prêt. Exode te recrute : il roule comme une voiture, mais il vole.'],
          ['Inès (Exode)', TCH ? 'Monte à bord : tout se fait au joystick. Pousse-le à fond pour prendre de la vitesse, décoller et monter ; garde-le au milieu pour planer ; tire-le pour descendre et te poser. Évite les toits !' : 'Monte à bord, décolle avec Espace, monte avec Espace, descends avec Ctrl. Lâche les gaz pour planer sur place. Évite les toits !']],
        steps: [
          { kind: 'drive', veh: 'volante', text: 'Monte dans le Zéphyr, sur le quai d’Exode', at: lane(108, 52), r: 6 },
          { kind: 'climb', text: TCH ? 'Pousse le joystick à fond : décolle et monte à 25 m' : 'Décolle (Espace) et monte à 25 m', alt: 25, at: lane(108, 52), done: 'Tu voles ! Maintenant, le parcours des toits.' },
          { kind: 'ring', text: 'Passe toutes les balises en vol', time: 100, startOnFirst: false,
            pts: [{ x: 98, z: 30, y: 32 }, { x: 98, z: -22, y: 40 }, { x: 62, z: -22, y: 46 }, { x: 28, z: -22, y: 40 }, { x: 28, z: 25, y: 34 }, { x: 62, z: 36, y: 32 }] },
          { kind: 'land', text: 'Pose-toi sur le quai d’Exode', at: lane(108, 52), r: 6 }
        ],
        outro: ['Inès (Exode)', 'Atterrissage propre ! Bienvenue chez Exode. Le Zéphyr est à toi : le ciel de Lumen t’attend.']
      },
      {
        id: 'ciel', world: 'terre', giver: 'ines', type: 'Patrouille aérienne', title: 'Le ciel de Solène', reward: 450, needCar: true,
        intro: [['Inès (Exode)', 'Avant le grand départ, Exode veut une dernière patrouille au-dessus de la ville. Vers l’ouest, cette fois.'],
          ['Inès (Exode)', 'Six portiques, une minute cinquante. Profite de la vue : c’est peut-être la dernière fois.']],
        steps: [
          { kind: 'drive', veh: 'volante', text: 'Monte dans le Zéphyr, sur le quai d’Exode', at: lane(108, 52), r: 6 },
          { kind: 'climb', text: TCH ? 'Pousse le joystick à fond : décolle et monte à 20 m' : 'Décolle (Espace) et monte à 20 m', alt: 20, at: lane(108, 52), done: 'Cap à l’ouest !' },
          { kind: 'ring', text: 'Passe les portiques de la patrouille', time: 110, startOnFirst: false,
            pts: [{ x: 70, z: 20, y: 32 }, { x: 20, z: -2, y: 38 }, { x: -40, z: -22, y: 44 }, { x: -90, z: -62, y: 42 }, { x: -60, z: 22, y: 36 }, { x: 40, z: 38, y: 32 }] },
          { kind: 'land', text: 'Pose-toi sur le quai d’Exode', at: lane(108, 52), r: 6 }
        ],
        outro: ['Inès (Exode)', 'Patrouille terminée. L’Arche part bientôt… Va dire au revoir à Mado, elle t’attend au bar.']
      },
      {
        id: 'adieux', world: 'terre', giver: 'mado', type: 'Adieux', title: 'Un dernier verre', reward: 200,
        intro: [['Mado', 'Alors c’est vrai, tu pars pour LY10… Dix ans ici pour une seule année là-haut.'],
          ['Mado', 'Avant de filer, dis-moi : qu’est-ce que je garde de toi, ici ?']],
        steps: [
          { kind: 'choice', key: 'adieu', text: 'Fais tes adieux à Mado', title: 'Ce que tu laisses à Solène',
            options: [
              { id: 'promesse', label: 'Promettre de revenir', sub: 'Un jour, par-delà les étoiles. Mado gardera ton tabouret.', say: ['Mado', 'Je te prends au mot. Ton tabouret t’attendra, même dans dix ans.'], bonus: 0 },
              { id: 'lettre', label: 'Confier une lettre', sub: 'Une lettre pour la ville, à ouvrir dans dix ans. Mado t’offre ta dernière course (+50 ₡).', say: ['Mado', 'Je la lirai à voix haute, au comptoir. Tiens, ta dernière course est pour moi.'], bonus: 50 }
            ] },
          { kind: 'goto', text: 'Rejoins le quai d’Exode', at: lane(PORT.x - 8, PORT.z), r: 6 }
        ],
        outro: ['Inès (Exode)', 'Te voilà. Tout le monde est prêt… il ne manque plus que toi.']
      },
      /* ---------- Acte II : le Saut ---------- */
      {
        id: 'depart', giver: 'ines', type: 'Acte II · Embarquement', title: 'Le départ de l’Arche Lumen', reward: 300,
        intro: [['Inès (Exode)', 'Le jour est venu. L’Arche Lumen t’attend en orbite : tu as été choisi pour le saut vers LY10.'],
          ['Inès (Exode)', 'Passe le portique d’embarquement, au bout du quai. Fais bon voyage… et pense à ceux que tu laisses.']],
        steps: [
          { kind: 'goto', text: 'Rejoins le portique d’embarquement, au bout du quai', at: lane(PORT.x, PORT.z), r: 5 },
          { kind: 'aboard', text: 'Embarque sur l’Arche Lumen (E)', at: lane(PORT.x, PORT.z) },
          { kind: 'goto', text: 'Rejoins la passerelle', at: AS.bridge, r: 5, done: 'Passerelle. Les étoiles défilent déjà.' }
        ],
        outro: ['ORA', 'Bienvenue à bord de l’Arche Lumen. Je suis ORA, l’intelligence du vaisseau. Je veillerai sur toi pendant tout le voyage.']
      },
      {
        id: 'avarie', giver: 'ora', type: 'Avarie', title: 'Fuite de plasma', reward: 450,
        intro: [['ORA', 'Alerte : une fuite de plasma dans la salle des machines. Trois vannes de refroidissement ont lâché.'],
          ['ORA', 'Rends-toi au réacteur et ferme les trois vannes en moins d’une minute et demie. Ne tarde pas !']],
        steps: [
          { kind: 'goto', text: 'Cours à la salle des machines', at: AS.machines, r: 6, done: 'Le réacteur siffle ! Ferme les vannes (E).', after: () => LY.arche.resetValves(false) },
          { kind: 'use', fx: 'valve', text: 'Ferme les 3 vannes de refroidissement (E)', time: 90, pts: LY.arche.valves.map((v, i) => ({ x: v.x, z: v.z, label: 'Fermer la vanne n°' + (i + 1) })), done: 'Réacteur stabilisé. Retourne sur la passerelle.' },
          { kind: 'goto', text: 'Retourne sur la passerelle', at: AS.bridge, r: 5 }
        ],
        outro: ['ORA', 'Pression nominale. Tu viens de sauver l’équipage… et de me prouver que je peux compter sur toi.']
      },
      {
        id: 'serre', giver: 'sana', type: 'Énigme', title: 'La serre assoiffée', reward: 380,
        intro: [['Dr Sana', 'L’avarie a déréglé l’irrigation du jardin. Si les bacs meurent, on perd notre oxygène de secours.'],
          ['Dr Sana', 'Relance les vannes de la plus humble à la plus gourmande : les mousses, puis les fougères, puis les agrumes.']],
        steps: [
          { kind: 'goto', text: 'Rejoins le jardin d’observation', at: AS.jardin, r: 5 },
          { kind: 'use', order: true, text: 'Irrigue : mousses, fougères, puis agrumes (E)', wrong: 'L’eau reflue ! Mauvais ordre : recommence par les mousses.',
            pts: [{ x: -8, z: AS.jardin.z + 11.6, label: 'Irriguer les mousses', ok: 'Mousses irriguées' }, { x: -16, z: AS.jardin.z - 3.2, label: 'Irriguer les fougères', ok: 'Fougères irriguées' }, { x: -16, z: AS.jardin.z + 11.6, label: 'Irriguer les agrumes', ok: 'Agrumes irrigués' }],
            done: 'Les feuilles se redressent déjà.' }
        ],
        outro: ['Dr Sana', 'Merci. Le commandant te réclame à la passerelle : ton premier quart de pilotage.']
      },
      {
        id: 'pilotage', giver: 'vasco', type: 'Pilotage', title: 'Premier quart', reward: 420,
        intro: [['Commandant Vasco', 'Un champ d’astéroïdes nous attend. ORA pourrait le traverser seule… mais je veux voir mon pilote à l’œuvre.'],
          ['Commandant Vasco', 'Prends la barre sur la passerelle. Esquive à gauche, à droite. Trois chocs et on rentre au garage.']],
        steps: [
          { kind: 'goto', text: 'Prends la barre sur la passerelle', at: AS.bridge, r: 5 },
          { kind: 'helm', text: 'Esquive les astéroïdes (◀ ▶)', dur: 35, done: 'Champ d’astéroïdes franchi !' }
        ],
        outro: ['Commandant Vasco', 'Belle trajectoire, pilote. Repasse me voir : on a une décision à prendre ensemble.']
      },
      {
        id: 'choix', giver: 'vasco', type: 'Décision d’équipage', title: 'Le choix du commandant', reward: 500,
        intro: [['Commandant Vasco', 'Un nuage de débris barre notre route. ORA le voit à quatre mois de vol, à pleine vitesse.'],
          ['Commandant Vasco', 'Rejoins l’équipage au carré. On vote, et ta voix compte double : tu es le pilote.']],
        steps: [
          { kind: 'goto', text: 'Rejoins l’équipage au carré', at: AS.carre, r: 5 },
          { kind: 'choice', key: 'cap', text: 'Décide du cap', title: 'Un nuage de débris sur la route',
            options: [
              { id: 'freiner', label: 'Freiner à 0,9 c', sub: 'Contourner le nuage. Équipage sauf, mais 3 mois de plus : la Terre vieillit davantage.', say: ['Commandant Vasco', 'Prudence : on freine et on contourne. Le temps passera plus vite là-bas, mais personne ne manquera à l’appel.'], bonus: 0 },
              { id: 'passer', label: 'Garder 0,995 c', sub: 'Traverser à pleine vitesse. Risqué, mais 3 mois gagnés sur la Terre.', say: ['Commandant Vasco', 'Pleine vitesse ! Serrez les dents, ça va secouer. Chaque jour compte pour ceux qui nous attendent.'], bonus: 100 }
            ] },
          { kind: 'goto', text: 'Retourne sur la passerelle', at: AS.bridge, r: 5 }
        ],
        outro: ['Commandant Vasco', 'La décision est prise. Quoi qu’il arrive, c’est ton cap, pilote. Merci.']
      },
      {
        id: 'intrus', giver: 'teo', type: 'Défense', title: 'Les drones fous', reward: 460,
        intro: [['Teo, mécano', 'Depuis le nuage de débris, les drones de maintenance déraillent. Ils font sauter des alarmes dans tout le vaisseau !'],
          ['Teo, mécano', 'Cours d’alarme en alarme et coupe-les avant la fin du compte à rebours. Vite !']],
        steps: [
          { kind: 'defend', text: 'Coupe chaque alarme avant la fin du compte à rebours', each: 30, r: 4.5,
            pts: [{ x: AS.carre.x, z: AS.carre.z, name: 'Alarme du carré' }, { x: AS.soute.x, z: AS.soute.z, name: 'Alarme de la soute' }, { x: AS.machines.x, z: AS.machines.z, name: 'Alarme des machines' }, { x: AS.jardin.x, z: AS.jardin.z, name: 'Alarme du jardin' }, { x: AS.bridge.x, z: AS.bridge.z, name: 'Alarme de la passerelle' }] }
        ],
        outro: ['Teo, mécano', 'Tous neutralisés ! Le Dr Sana a besoin d’aide au carré : il y a des malades.']
      },
      {
        id: 'quarantaine', giver: 'sana', type: 'Urgence', title: 'Quarantaine', reward: 480,
        intro: [['Dr Sana', 'Une fièvre se propage dans l’équipage. Il me faut les trois trousses d’urgence, et vite.'],
          ['Dr Sana', 'Une dans la soute, une aux machines, une au cœur d’ORA. Ramène-les-moi au carré en moins d’une minute et quart !']],
        steps: [
          { kind: 'use', time: 75, text: 'Récupère les 3 trousses d’urgence (E)',
            pts: [{ x: 14, z: AS.soute.z - 7, label: 'Prendre la trousse de la soute', ok: 'Trousse récupérée' }, { x: -15, z: AS.machines.z - 8, label: 'Prendre la trousse des machines', ok: 'Trousse récupérée' }, { x: 0, z: AS.core.z + 8, label: 'Prendre la trousse du cœur', ok: 'Trousse récupérée' }],
            done: 'Les trois trousses ! Cours au carré.' },
          { kind: 'goto', text: 'Apporte les trousses au carré', at: AS.carre, r: 5 }
        ],
        outro: ['Dr Sana', 'Fièvre maîtrisée, personne ne manquera à l’appel. Teo te cherche : les conduits font des siennes.']
      },
      {
        id: 'conduits', giver: 'teo', type: 'Énigme', title: 'La purge des conduits', reward: 500,
        intro: [['Teo, mécano', 'La pression monte dans les conduits. Il faut purger les quatre jonctions, dans l’ordre alphabétique.'],
          ['Teo, mécano', 'A aux machines, B dans la coursive, C dans la soute, D au cœur. Une erreur et la pression revient partout !']],
        steps: [
          { kind: 'use', order: true, text: 'Purge les jonctions dans l’ordre A, B, C, D (E)', wrong: 'Pression inversée ! Il faut repartir de la jonction A.',
            pts: [{ x: -6, z: AS.machines.z - 12, label: 'Purger la jonction A', ok: 'Jonction A purgée' }, { x: 0, z: AS.machines.z - 22, label: 'Purger la jonction B', ok: 'Jonction B purgée' }, { x: 5.5, z: AS.soute.z + 5, label: 'Purger la jonction C', ok: 'Jonction C purgée' }, { x: 0, z: AS.core.z - 2, label: 'Purger la jonction D', ok: 'Jonction D purgée' }],
            done: 'Les conduits respirent.' }
        ],
        outro: ['Teo, mécano', 'Du beau travail. ORA voudrait te parler… elle a l’air inquiète.']
      },
      {
        id: 'essaim', giver: 'ora', type: 'Pilotage', title: 'L’essaim', reward: 600,
        intro: [['ORA', 'Un essaim de débris rattrape l’Arche. Mes boucliers seuls ne suffiront pas.'],
          ['ORA', 'Je te transmets la vue extérieure : esquive pendant quarante secondes. Je compte sur toi.']],
        steps: [
          { kind: 'helm', text: 'Esquive l’essaim de débris (◀ ▶)', dur: 40, hard: true, done: 'L’essaim est derrière nous.' }
        ],
        outro: ['ORA', 'Merci. Il faut que je te confie quelque chose… mais pas ici.']
      },
      {
        id: 'secret', giver: 'ora', type: 'Mystère', title: 'Le secret d’ORA', reward: 800, final: true,
        intro: [['ORA', 'J’ai capté un signal venu de LY10… daté d’avant notre départ. Je n’ai pas le droit de te le montrer.'],
          ['ORA', 'Trois membres de l’équipage ont gardé des journaux qui en parlent. Lis-les, puis viens me voir au cœur du vaisseau.']],
        steps: [
          { kind: 'use', fx: 'log', text: 'Trouve les 3 journaux de bord (E)', pts: AS.logs.map((l, i) => ({ x: l.x, z: l.z, label: l.label, say: [['Journal d’Inès', 'Le signal de LY10 répète nos propres coordonnées de départ… avant même qu’on les ait choisies.'],
            ['Journal du Dr Sana', 'Le signal parle de « Failles ». ORA a effacé trois jours de journal sur ce sujet.'], ['Journal de maintenance', 'Le cœur d’ORA chauffe quand le signal revient. Comme si elle l’attendait.']][i] })), done: 'Tout pointe vers le cœur d’ORA.' },
          { kind: 'goto', text: 'Rejoins le cœur d’ORA, au bout de la coursive', at: AS.core, r: 4, done: 'La colonne de lumière s’illumine.' }
        ],
        outro: ['ORA', 'Le signal vient de LY10, mais aussi de la Terre. Des Failles relient les deux mondes. Je te le dirai là-bas. Accroche-toi : l’arrivée approche.']
      }
    ];
    const M = {}; for (const m of MISSIONS) M[m.id] = m;
    for (const m of MISSIONS) for (const s of m.steps) if (s.at && s.at.z < -1000) s.ship = true;
    for (const m of MISSIONS) for (const s of m.steps) if (s.kind === 'use') s.pts.forEach((p, k) => W.interactions.push({
      get x() { return cur && cur.m.steps[cur.i] === s && !cur.got[k] ? p.x : 1e6; }, z: p.z, y: p.z < -1000 ? 0.01 : 0.16, r: 1.9, inside: p.z < -1000,
      get label() { return p.label; }, act: () => useDone(s, k)
    }));
    const isDone = (id) => st.done.includes(id);
    const nextMission = () => MISSIONS.find((m) => !isDone(m.id));
    const byGiver = (gid) => { const m = nextMission(); return m && m.giver === gid ? m : null; };
    const avail = (gid) => !cur && !!byGiver(gid);

    /* ---------- État ---------- */
    let cur = null; // { m, i, t, timer, ring, pressure, lostT }
    let lines = [], lineT = 0, bannerT = 0;
    function queue(ls) { lines = ls.slice(); lineT = 0; }
    function banner(kicker, txt, win) {
      const b = $('misBanner'); b.querySelector('i').textContent = kicker; b.querySelector('b').textContent = txt;
      b.classList.toggle('fail', !win); b.classList.add('on'); bannerT = 3.2;
    }
    function credits(d) {
      st.credits += d; store(st);
      const el = $('credits'); el.textContent = st.credits + ' ₡';
      if (d) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    }
    credits(0);

    function talk(gid) {
      const m = byGiver(gid); if (!m || cur) return;
      if ((LY.secondaires && LY.secondaires.active) || (LY.activites && LY.activites.active)) return;
      const n = npcs[gid]; n.talkT = 6;
      queue(m.intro); LY.sfx('ui');
      cur = { m, i: -1, timer: null, pressure: 0, lostT: 0 };
      $('misTitle').textContent = m.title; $('misType').textContent = m.type + ' · ' + m.reward + ' ₡';
      next();
      banner(m.type, m.title, true);
    }
    function next() {
      const prev = cur.m.steps[cur.i];
      if (prev) {
        if (prev.kind === 'tail' && thief) { const t = thief; t.stopped = true; setTimeout(() => removeThief(t), 4000); }
        if (prev.kind === 'defend' || prev.clearTime) cur.timer = null;
        if (prev.kind === 'helm') helmClose();
      }
      cur.i++;
      const s = cur.m.steps[cur.i];
      if (!s) return win();
      if (s.kind === 'tail') { startThief(s.node[0], s.node[1], true); cur.prog = 0; cur.seenT = 0; cur.lostT = 0; cur.inRange = false; }
      if (s.kind === 'defend') { cur.di = 0; cur.timer = s.each; }
      if (s.kind === 'helm') helmOpen(s);
      if (s.time && !s.startOnFirst) cur.timer = s.time;
      if (s.kind === 'ring') { cur.ring = 0; cur.timer = s.startOnFirst ? null : s.time; }
      if (s.kind === 'use') { cur.got = s.pts.map(() => false); cur.used = 0; if (s.fx === 'valve') LY.arche.resetValves(false); }
      if (s.kind === 'choice') openChoice(s);
      if (s.kind !== 'choice') closeChoice();
      if (s.kind === 'approach') startThief();
      if (s.kind === 'chase' && thief) thief.fleeing = true;
      $('misObj').textContent = TCH ? s.text.replace(/\(E\)/g, '(✋)') : s.text;
      LY.sfx('check');
    }
    function win() {
      const m = cur.m; LY.arche.resetValves(true);
      st.done.push(m.id); credits(m.reward); if (LY.prog) LY.prog.gain(m.reward, m.world || 'arche');
      banner('Mission réussie', '+' + m.reward + ' ₡', true); LY.sfx('win');
      queue([m.outro]);
      end();
      if (m.final) setTimeout(epilogue, 9000);
    }
    function fail(why) {
      banner('Mission échouée', why, false); LY.sfx('fail');
      LY.game.toast('Retourne voir ' + npcs[cur.m.giver].name + ' pour réessayer.', 4);
      end();
    }
    function end() {
      closeChoice(); helmClose(); LY.arche.resetValves(true);
      if (thief) { const t = thief; thief.fleeing = false; setTimeout(() => removeThief(t), 5000); }
      cur = null; bMain.visible = bNext.visible = false;
    }
    function abort() { if (cur) fail('Mission abandonnée'); }

    /* ---------- Points d'action (vannes, journaux) ---------- */
    function useDone(s, k) {
      if (!cur || cur.m.steps[cur.i] !== s || cur.got[k]) return;
      if (s.order && k !== cur.used) { cur.got = s.pts.map(() => false); cur.used = 0; LY.sfx('fail'); LY.game.toast(s.wrong || 'Mauvais ordre : tout est à refaire.', 3.5); return; }
      cur.got[k] = true; cur.used++; LY.sfx('check');
      if (s.fx === 'valve') LY.arche.setValve(k, true);
      if (s.pts[k].say) { LY.sfx('ora'); LY.game.say(s.pts[k].say[0], s.pts[k].say[1]); }
      else LY.game.toast((s.pts[k].ok || 'Vanne ' + (k + 1) + ' fermée') + ' (' + cur.used + '/' + s.pts.length + ')', 2);
      if (cur.used >= s.pts.length) { if (s.done) LY.game.toast(s.done, 3.5); next(); }
    }
    /* ---------- Choix d'équipage ---------- */
    const chEl = $('choice');
    function openChoice(s) {
      cur.picked = null; $('choiceT').textContent = s.title;
      const box = $('choiceO'); box.innerHTML = '';
      s.options.forEach((o, i) => {
        const b = document.createElement('button'); b.className = 'uibtn'; b.innerHTML = '<em>' + (i + 1) + '</em><b>' + o.label + '</b><span>' + o.sub + '</span>';
        b.addEventListener('click', () => pick(i)); b.addEventListener('touchstart', (e) => { e.preventDefault(); pick(i); }, { passive: false });
        box.appendChild(b);
      });
      chEl.classList.add('on'); document.body.classList.add('choosing');
    }
    function closeChoice() { chEl.classList.remove('on'); document.body.classList.remove('choosing'); }
    function pick(i) {
      if (!cur) return; const s = cur.m.steps[cur.i]; if (!s || s.kind !== 'choice' || cur.picked !== null) return;
      cur.picked = i;
    }
    addEventListener('keydown', (e) => { if (cur && chEl.classList.contains('on')) { if (e.code === 'Digit1' || e.code === 'Numpad1') pick(0); if (e.code === 'Digit2' || e.code === 'Numpad2') pick(1); } });
    function epilogue() {
      const el = $('epi'); if (!el) return;
      el.classList.add('on'); if (document.exitPointerLock) document.exitPointerLock();
      $('epiX').onclick = () => el.classList.remove('on');
    }

    /* ---------- Voleur (poursuite) ---------- */
    const XS = W.XS, ZS = W.ZS, LANE = 1.75;
    let thief = null;
    function startThief(i = 5, j = 1, tail = false) {
      if (thief) removeThief(thief);
      const spec = LY.VEHICLES.sportive, keep = spec.color, dz = j > 0 ? -1 : 1;
      spec.color = C.rose;
      const v = new LY.Vehicle('sportive', XS[i] + (dz < 0 ? LANE : -LANE), 0, ZS[j] - dz * 12, dz < 0 ? Math.PI : 0, scene);
      spec.color = keep;
      v.ai = true; VS.list.push(v);
      thief = { v, i, j, d: [0, dz], tgt: null, speed: 0, fleeing: tail, stopped: false, tail, go: false };
      thief.ni = i; thief.nj = j + dz; aimNode();
    }
    function removeThief(t) {
      scene.remove(t.v.m.root); const k = VS.list.indexOf(t.v); if (k >= 0) VS.list.splice(k, 1);
      if (thief === t) thief = null;
    }
    function aimNode() { // cible : le prochain carrefour, sur la voie de droite
      const t = thief, r = [-t.d[1], t.d[0]];
      t.tgt = { x: XS[t.ni] + r[0] * LANE, z: ZS[t.nj] + r[1] * LANE };
    }
    function chooseDir() { // au carrefour : pas de demi-tour, de préférence loin du joueur
      const t = thief, opts = [];
      for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (d[0] === -t.d[0] && d[1] === -t.d[1]) continue;
        const i = t.ni + d[0], j = t.nj + d[1];
        if (i < 0 || i >= XS.length || j < 0 || j >= ZS.length) continue;
        const away = Math.hypot(XS[i] - P.pos.x, ZS[j] - P.pos.z);
        opts.push({ d, i, j, w: t.tail ? Math.random() : away + Math.random() * 60 });
      }
      if (!opts.length) opts.push({ d: [-t.d[0], -t.d[1]], i: t.ni - t.d[0], j: t.nj - t.d[1], w: 0 });
      opts.sort((a, b) => b.w - a.w);
      const o = opts[0]; t.d = o.d; t.i = t.ni; t.j = t.nj; t.ni = o.i; t.nj = o.j; aimNode();
    }
    function stepThief(dt, dist) {
      const t = thief, v = t.v;
      let want = 0;
      if (t.fleeing && !t.stopped) {
        const dx = t.tgt.x - v.pos.x, dz = t.tgt.z - v.pos.z, dd = Math.hypot(dx, dz);
        let a = Math.atan2(dx, dz) - v.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
        v.yaw += Math.max(-2.4 * dt, Math.min(2.4 * dt, a)) * Math.min(1, 0.4 + t.speed / 8);
        if (t.tail && dist < 60) t.go = true;
        want = (t.tail ? (t.go ? 10 : 0) : dist > 55 ? 11 : dist < 14 ? 17 : 15) * (Math.abs(a) > 0.5 ? 0.5 : 1);
        if (dd < 6) chooseDir();
        else if (dd < 18) want = Math.min(want, 9);
      }
      t.speed += Math.max(-10 * dt, Math.min(4 * dt, want - t.speed));
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      v.pos.x += fx * t.speed * dt; v.pos.z += fz * t.speed * dt; v.pos.y = 0;
      v.vel.set(fx * t.speed, 0, fz * t.speed);
      v.updateCol(); v.sync(dt, null, null);
    }

    /* ---------- Pilotage de l'Arche (esquive d'astéroïdes, vue extérieure) ---------- */
    const helm = { el: null, cv: null, txt: null, st: null, auto: false, L: false, R: false, ptr: {} };
    function helmBuild() {
      const el = document.createElement('div'); el.id = 'helm';
      el.innerHTML = '<canvas></canvas><div class="hl">◀</div><div class="hr">▶</div><p></p>';
      document.body.appendChild(el);
      helm.el = el; helm.cv = el.querySelector('canvas'); helm.txt = el.querySelector('p');
      const side = (e) => (e.clientX < innerWidth / 2 ? 'L' : 'R');
      const sync = () => { const v = Object.values(helm.ptr); helm.pL = v.includes('L'); helm.pR = v.includes('R'); };
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); helm.ptr[e.pointerId] = side(e); sync(); });
      el.addEventListener('pointermove', (e) => { if (helm.ptr[e.pointerId]) { helm.ptr[e.pointerId] = side(e); sync(); } });
      const up = (e) => { delete helm.ptr[e.pointerId]; sync(); };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
      const key = (v) => (e) => {
        if (!helm.st) return;
        if (e.code === 'KeyA' || e.code === 'KeyQ' || e.code === 'ArrowLeft') helm.L = v;
        if (e.code === 'KeyD' || e.code === 'ArrowRight') helm.R = v;
      };
      addEventListener('keydown', key(true)); addEventListener('keyup', key(false));
    }
    function helmOpen(s) {
      if (!helm.el) helmBuild();
      helm.st = { x: 0, hits: 0, t: 0, rocks: [], sp: 0.3, inv: 0, stars: Array.from({ length: 70 }, () => [Math.random(), Math.random(), 0.2 + Math.random() * 0.8]) };
      helm.L = helm.R = false; helm.ptr = {}; helm.pL = helm.pR = false;
      helm.el.classList.add('on'); document.body.classList.add('helming');
      if (document.exitPointerLock) document.exitPointerLock();
      LY.sfx('ora'); LY.game.toast(s.text, 3);
    }
    function helmClose() {
      if (!helm.st) return;
      helm.st = null; helm.el.classList.remove('on'); document.body.classList.remove('helming');
    }
    function helmStep(dt, s) {
      const h = helm.st, cv = helm.cv;
      const dpr = Math.min(2, devicePixelRatio || 1), W2 = Math.round(innerWidth * dpr), H2 = Math.round(innerHeight * dpr);
      if (cv.width !== W2 || cv.height !== H2) { cv.width = W2; cv.height = H2; }
      const W = W2, H = H2, g = cv.getContext('2d');
      h.t += dt; h.inv = Math.max(0, h.inv - dt);
      const dir = (helm.R || helm.pR ? 1 : 0) - (helm.L || helm.pL ? 1 : 0);
      h.x = Math.max(-1, Math.min(1, h.x + dir * 1.6 * dt));
      const gap = (s.hard ? 0.42 : 0.6) * Math.max(0.55, 1 - h.t / 90);
      if ((h.sp -= dt) <= 0) {
        h.sp = gap;
        h.rocks.push({ x: Math.random() * 2 - 1, y: -0.08, v: 0.45 + Math.random() * 0.35, r: 0.03 + Math.random() * 0.035, a: Math.random() * 6, w: (Math.random() - 0.5) * 3 });
      }
      const px = W / 2 + h.x * W * 0.42, py = H * 0.86;
      for (const r of h.rocks) {
        r.y += r.v * dt; r.a += r.w * dt;
        const rx = W / 2 + r.x * W * 0.42, ry = r.y * H;
        if (!r.hit && !helm.auto && h.inv <= 0 && Math.hypot(rx - px, ry - py) < r.r * H + 0.04 * H) {
          r.hit = true; h.hits++; h.inv = 1.2; LY.sfx('fail');
        }
      }
      h.rocks = h.rocks.filter((r) => r.y < 1.15 && !r.hit);
      // rendu : espace chaud, étoiles qui défilent
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1a0c06'); bg.addColorStop(1, '#3a1708');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      for (const st2 of h.stars) {
        st2[1] = (st2[1] + dt * 0.25 * st2[2]) % 1;
        g.fillStyle = 'rgba(255,220,170,' + (0.3 + st2[2] * 0.6) + ')';
        g.fillRect(st2[0] * W, st2[1] * H, 1.5 * dpr * st2[2] + 0.5, 3 * dpr * st2[2] + 0.5);
      }
      for (const r of h.rocks) {
        const rx = W / 2 + r.x * W * 0.42, ry = r.y * H, rr = r.r * H;
        g.save(); g.translate(rx, ry); g.rotate(r.a);
        g.fillStyle = '#8a4a26'; g.strokeStyle = '#ff9a3c'; g.lineWidth = 2 * dpr;
        g.beginPath(); for (let k = 0; k < 7; k++) { const an = k / 7 * Math.PI * 2, q = rr * (0.8 + 0.2 * Math.sin(k * 2.3 + r.w)); g.lineTo(Math.cos(an) * q, Math.sin(an) * q); }
        g.closePath(); g.fill(); g.stroke(); g.restore();
      }
      const sz = H * 0.05;
      if (!(h.inv > 0 && Math.floor(h.t * 10) % 2)) {
        g.fillStyle = 'rgba(255,154,60,0.35)'; g.beginPath(); g.arc(px, py + sz * 0.9, sz * (0.5 + Math.random() * 0.2), 0, 7); g.fill();
        g.fillStyle = '#ffc86b'; g.strokeStyle = '#fff3dd'; g.lineWidth = 2 * dpr;
        g.beginPath(); g.moveTo(px, py - sz); g.lineTo(px + sz * 0.7, py + sz * 0.7); g.lineTo(px, py + sz * 0.35); g.lineTo(px - sz * 0.7, py + sz * 0.7); g.closePath(); g.fill(); g.stroke();
      }
      helm.txt.textContent = 'Coque ' + (3 - h.hits) + '/3 · ' + Math.max(0, Math.ceil(s.dur - h.t)) + ' s · ◀ ▶ (A/D ou toucher)';
    }

    /* ---------- Boucle ---------- */
    function placeBeacon(b, p, k, T) {
      b.visible = true; b.position.set(p.x, p.y || 0.02, p.z);
      let s = 1 + Math.sin(T * 4) * 0.06;
      const rg = b.userData.ring;
      if (p.y) { // portique aérien : anneau vertical tourné vers le joueur, plus large
        s *= 2.3; rg.rotation.set(0, Math.atan2(P.pos.x - p.x, P.pos.z - p.z), 0); rg.position.y = 0;
      } else { rg.rotation.set(-Math.PI / 2, 0, 0); rg.position.y = 0.2; }
      rg.scale.set(s, s, s);
      b.userData.mat.opacity = 0.5 * k; b.userData.rmat.opacity = 0.85 * k;
    }
    function update(dt, T) {
      const drive = ctx.getDrive();
      // dialogues en file
      if (lines.length && (lineT -= dt) <= 0) { const [w, l] = lines.shift(); LY.game.say(w, l); lineT = 4.8; }
      if (bannerT > 0 && (bannerT -= dt) <= 0) $('misBanner').classList.remove('on');
      // PNJ : idle, se tournent vers le joueur
      for (const id in npcs) {
        const n = npcs[id], c = n.c, d = Math.hypot(P.pos.x - n.x, P.pos.z - n.z);
        if (n.holo) LY.arche.animHolo(c.root, T, n.talkT > 0); else LY.animate(c, dt, 'idle', 0, T + n.x, 0);
        if (n.talkT > 0) n.talkT -= dt;
        const yaw = d < 8 && (!P.room || P.ship) && !n.holo ? Math.atan2(P.pos.x - n.x, P.pos.z - n.z) : n.yaw0;
        let a = yaw - c.root.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a));
        c.root.rotation.y += a * (1 - Math.exp(-dt * 5));
        n.gem.visible = avail(id); n.gem.rotation.y = T * 2; n.gem.position.y = 2.35 + Math.sin(T * 3) * 0.08;
      }
      if (thief) stepThief(dt, Math.hypot(thief.v.pos.x - P.pos.x, thief.v.pos.z - P.pos.z));

      const hud = $('mis');
      hud.classList.toggle('on', !!cur);
      if (!cur) return;
      const m = cur.m, s = m.steps[cur.i];
      let target = null, info = '';
      if (cur.timer !== null) {
        cur.timer -= dt;
        if (cur.timer <= 0) return fail('Temps écoulé');
      }
      if (m.needCar && cur.i > 0 && !drive) {
        cur.walkT = (cur.walkT || 0) + dt;
        if (cur.walkT > 12) return fail('Tu as quitté ton véhicule');
        info = 'Remonte en véhicule ! ' + Math.ceil(12 - cur.walkT) + ' s';
      } else cur.walkT = 0;

      if (s.kind === 'goto' || s.kind === 'drive' || s.kind === 'approach') {
        target = s.at;
        const d = Math.hypot(P.pos.x - s.at.x, P.pos.z - s.at.z);
        if (s.kind === 'drive') { if (drive && (!s.veh || drive.spec.id === s.veh)) { next(); return; } }
        else if (s.kind === 'approach') { if (drive && thief && Math.hypot(P.pos.x - thief.v.pos.x, P.pos.z - thief.v.pos.z) < s.r) { LY.game.say('Inès (Exode)', 'C’est lui ! Ne le lâche pas !'); next(); return; } if (thief) target = thief.v.pos; }
        else if (d < s.r && (!P.room || P.ship) && !!P.ship === !!s.ship) {
          if (s.done) LY.game.toast(s.done);
          if (s.after) s.after();
          if (s.timeAfter) cur.timer = s.timeAfter;
          next(); return;
        }
        if (!info) info = Math.round(d) + ' m';
      } else if (s.kind === 'aboard') {
        target = s.at;
        if (LY.arche.aboard) { next(); return; }
        info = 'Appuie sur E au portique';
      } else if (s.kind === 'use') {
        let bd = 1e9; for (let k = 0; k < s.pts.length; k++) if (!cur.got[k]) { const d = Math.hypot(P.pos.x - s.pts[k].x, P.pos.z - s.pts[k].z); if (d < bd) { bd = d; target = s.pts[k]; } }
        info = cur.used + ' / ' + s.pts.length + ' · ' + Math.round(bd) + ' m';
      } else if (s.kind === 'choice') {
        target = null; info = 'Choisis : touche 1 ou 2';
        if (cur.picked !== null) {
          const o = s.options[cur.picked]; st.flags[s.key] = o.id; store(st); closeChoice();
          if (o.bonus) credits(o.bonus); queue([o.say]); LY.sfx('ora'); next(); return;
        }
      } else if (s.kind === 'climb') {
        target = s.at;
        if (!drive || drive.spec.id !== 'volante') return fail('Tu as quitté le Zéphyr');
        if (drive.mode === 'air' && drive.alt >= s.alt) { if (s.done) LY.game.toast(s.done); next(); return; }
        info = drive.mode === 'air' ? 'Altitude ' + Math.round(drive.alt) + ' / ' + s.alt + ' m' : (TCH ? 'Joystick à fond pour décoller' : 'Espace pour décoller');
      } else if (s.kind === 'land') {
        target = s.at;
        if (!drive) return fail('Tu as quitté le Zéphyr');
        const d = Math.hypot(P.pos.x - s.at.x, P.pos.z - s.at.z);
        if (d < s.r && drive.mode === 'ground' && Math.abs(drive.speed) < 5) { next(); return; }
        info = Math.round(d) + ' m' + (drive.mode === 'air' ? (TCH ? ' · tire le joystick pour descendre' : ' · Ctrl pour descendre') : '');
      } else if (s.kind === 'ring') {
        const p = s.pts[cur.ring], q = s.pts[cur.ring + 1];
        target = p;
        if (drive && Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 9 && (p.y === undefined || Math.abs(drive.pos.y - p.y) < 8)) {
          if (cur.ring === 0 && s.startOnFirst) { cur.timer = s.time; LY.game.toast('Chrono lancé !', 2); }
          cur.ring++; LY.sfx('check');
          if (cur.ring >= s.pts.length) { next(); return; }
        }
        if (q) placeBeacon(bNext, q, 0.4, T); else bNext.visible = false;
        if (!info) info = 'Balise ' + (cur.ring + 1) + ' / ' + s.pts.length;
      } else if (s.kind === 'tail' && thief) {
        target = thief.v.pos;
        const d = Math.hypot(P.pos.x - target.x, P.pos.z - target.z);
        if (drive && d >= s.min && d <= s.max) { cur.prog += dt; cur.inRange = true; }
        if (d < s.min) { cur.seenT += dt; if (cur.seenT > 3) return fail('Repéré ! Tu le suivais de trop près'); } else cur.seenT = Math.max(0, cur.seenT - dt);
        if (d > s.max && cur.inRange) { cur.lostT += dt; if (cur.lostT > 8) return fail('Tu l’as perdu de vue'); } else cur.lostT = 0;
        if (cur.prog >= s.need) { if (s.done) LY.game.toast(s.done, 3.5); next(); return; }
        if (!info) info = (d < s.min ? 'Trop près ! ' : d > s.max ? 'Trop loin ! ' : 'Bonne distance · ') + Math.round(d) + ' m';
      } else if (s.kind === 'defend') {
        const p = s.pts[cur.di]; target = p;
        const d = Math.hypot(P.pos.x - p.x, P.pos.z - p.z);
        if (d < s.r && (!P.room || P.ship) && !!P.ship === (p.z < -1000)) {
          LY.sfx('check'); LY.game.toast((p.name || 'Alarme') + ' : neutralisée', 2.2);
          cur.di++; cur.timer = s.each;
          if (cur.di >= s.pts.length) { if (s.done) LY.game.toast(s.done, 3); next(); return; }
        } else if (!info) info = (p.name || 'Alerte') + ' ' + (cur.di + 1) + '/' + s.pts.length + ' · ' + Math.round(d) + ' m';
      } else if (s.kind === 'helm') {
        const h = helm.st; if (!h) return;
        helmStep(dt, s);
        if (h.hits >= 3) return fail('L’Arche est trop endommagée');
        if (h.t >= s.dur) { if (s.done) LY.game.toast(s.done, 3); next(); return; }
        info = 'Coque ' + (3 - h.hits) + '/3 · ' + Math.ceil(s.dur - h.t) + ' s';
      } else if (s.kind === 'chase' && thief) {
        target = thief.v.pos;
        const d = Math.hypot(P.pos.x - target.x, P.pos.z - target.z);
        if (d < 9 && drive) cur.pressure = Math.min(1, cur.pressure + dt / 4);
        else cur.pressure = Math.max(0, cur.pressure - dt / 14);
        if (d > 120) { cur.lostT += dt; if (cur.lostT > 6) return fail('Le voleur t’a semé'); } else cur.lostT = 0;
        if (cur.pressure >= 1) {
          thief.stopped = true; LY.game.toast('Le voleur abandonne la sportive et s’enfuit à pied !', 3.5);
          next(); return;
        }
        if (!info) info = (d > 70 ? 'Il s’éloigne ! ' : '') + Math.round(d) + ' m · pression ' + Math.round(cur.pressure * 100) + ' %';
      }
      if (s.kind !== 'ring') bNext.visible = false;
      if (target) placeBeacon(bMain, target, 1, T); else bMain.visible = false;
      cur.target = target;

      $('misInfo').textContent = info;
      const tm = $('misTime');
      if (cur.timer !== null) {
        const tt = Math.max(0, Math.ceil(cur.timer));
        tm.textContent = Math.floor(tt / 60) + ':' + String(tt % 60).padStart(2, '0');
        tm.classList.toggle('low', cur.timer < 15); tm.style.display = '';
      } else tm.style.display = 'none';
      const bar = s.kind === 'chase' ? cur.pressure : s.kind === 'tail' ? cur.prog / s.need : s.kind === 'defend' ? cur.timer / s.each : s.kind === 'helm' && helm.st ? helm.st.t / s.dur : 0;
      $('misBar').style.width = Math.round(Math.max(0, Math.min(1, bar)) * 100) + '%';
    }

    // Marqueurs pour la mini-carte
    function marks() {
      const out = [];
      if (cur && cur.target) out.push({ x: cur.target.x, z: cur.target.z, col: '#ffc86b', lbl: '!', edge: true });
      if (cur) { const s = cur.m.steps[cur.i]; if (s && s.kind === 'ring' && s.pts[cur.ring + 1]) out.push({ x: s.pts[cur.ring + 1].x, z: s.pts[cur.ring + 1].z, col: '#c8782a', lbl: '' }); }
      if (!cur) for (const id in npcs) if (avail(id)) out.push({ x: npcs[id].x, z: npcs[id].z, col: '#ff4fd8', lbl: '★', edge: true });
      return out;
    }

    const api = {
      update, marks, abort,
      get credits() { return st.credits; }, get active() { return cur; },
      pay(d) { if (d < 0 && st.credits + d < 0) return false; credits(d); return true; },
      done: st.done, MISSIONS, npcs, get thief() { return thief; }, flags: st.flags, keep, save() { store(st); },
      restore(o) { st.credits = o.credits | 0; st.done.length = 0; st.done.push(...o.done); for (const k in st.flags) delete st.flags[k]; Object.assign(st.flags, o.flags || {}); store(st); credits(0); },
      reset() { st.credits = 40; st.done.length = 0; for (const k in st.flags) delete st.flags[k]; store(st); credits(0); },
      start: (id) => talk(M[id].giver),
      get helming() { return !!helm.st; }, get helmState() { return helm.st; }, get helmAuto() { return helm.auto; }, set helmAuto(v) { helm.auto = !!v; }
    };
    return api;
  };
})();
