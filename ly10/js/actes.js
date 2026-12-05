/* LY10 — Actes III et IV (étape 12) : six missions autour des nouvelles zones, deux fins selon le choix final. */
(function () {
  'use strict';
  const LY = window.LY;

  LY.makeActes = function (ctx) {
    const { scene, W, P, getMis, failles: F, zones: Z, getDrive } = ctx;
    const L = LY.ly10, root = L.group, $ = (id) => document.getElementById(id);
    const mis = () => getMis();
    const isDone = (id) => { const m = mis(); return !!(m && m.done.includes(id)); };
    const pos = () => { const d = getDrive && getDrive(); return d && d.pos ? d.pos : P.pos; };
    const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const say = (w, l) => LY.game && LY.game.say(w, l);
    const sfx = (n) => LY.sfx && LY.sfx(n);
    const A = {};

    /* ---------- Personnages ---------- */
    const orsa = LY.makeCharacter({ female: true, top: 0xc8782a, pants: 0x3a2418, skin: 0x8a5a3a, hair: 0xe8c9a0, shadow: false });
    orsa.root.position.set(Z.spots.orsa.x, 0.01, Z.spots.orsa.z); orsa.root.rotation.y = -Math.PI / 2; root.add(orsa.root);
    const ilyoC = LY.makeCharacter({ top: 0x6a4a1c, pants: 0x2a1a10, skin: 0xd8a878, hair: 0x2a1a0c, shadow: false });
    const ilyo = { x: Z.spots.ilyo.x, z: Z.spots.ilyo.z, moving: false };
    ilyoC.root.position.set(ilyo.x, 0.01, ilyo.z); ilyoC.root.rotation.y = Math.PI / 2; root.add(ilyoC.root);
    const ora = LY.arche.makeHolo(); ora.position.set(Z.spots.ora.x, 0, Z.spots.ora.z); root.add(ora);
    const madoPos = () => { const m = mis(); const n = m && m.npcs && m.npcs.mado; return n ? { x: n.x, z: n.z } : { x: 0, z: 0 }; };
    const NAMES = { orsa: 'Orsa', ilyo: 'Ilyo', ora: 'ORA', kaira: 'Kaïra', mado: 'Mado' };
    const FLAVOR = {
      orsa: ['Le sel garde la chaleur des geysers. Ne marche pas dessus quand ça gronde.', 'Ici, on court pour livrer l’eau. Les lents boivent du sable.'],
      ilyo: ['La forêt chante quand le vent passe dans le verre. Tu entends ?', 'L’Arbre-Écho se souvient de tout ce qu’on lui dit.'],
      ora: ['Je calcule encore. Les Failles ont un battement, comme un cœur.', 'Je ne suis plus tout à fait la même ORA. Le Cœur m’a parlé.'],
      kaira: ['Garde le gantelet chargé. LY10 ne dort jamais vraiment.'],
      mado: ['Ma terrasse a vu passer des drôles de gens, mais un voyageur de LY10…']
    };

    /* ---------- Missions ---------- */
    const heartSpot = () => ({ x: Z.heart.x, z: Z.heart.z + 12 });
    const M = [
      { id: 'sel', giver: 'orsa', act: 'Acte III', type: 'Course', title: 'La Course du Sel', rew: 400,
        intro: [['Orsa', 'Les porteurs d’eau courent entre les geysers. Six anneaux, une minute trente-cinq. À pied ou en voiture, je m’en fiche.']],
        steps: [{ kind: 'rings', text: 'Passe les 6 anneaux des Plaines de Sel Rouge', time: 95, done: 'Dernier anneau ! Reviens voir Orsa.' },
          { kind: 'goto', world: 'ly10', at: () => Z.spots.orsa, r: 3.5, text: 'Reviens voir Orsa', done: 'Orsa : « Pas mal, pour quelqu’un de la Terre. »' }] },
      { id: 'puits', giver: 'orsa', act: 'Acte III', type: 'Exploration', title: 'Les Puits de Sel', rew: 420,
        intro: [['Orsa', 'Trois puits de sel se sont tus cette nuit. Va voir ce qui les bouche, et reviens me dire.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.race[1], r: 5, text: 'Inspecte le premier puits (Plaines de Sel)', done: 'Puits ouvert : du sel cristallisé, rien de plus.' },
          { kind: 'goto', world: 'ly10', at: () => Z.race[3], r: 5, text: 'Inspecte le deuxième puits', done: 'Des traces de griffes… Des Veilleurs sont passés.' },
          { kind: 'goto', world: 'ly10', at: () => Z.race[5], r: 5, text: 'Inspecte le troisième puits', done: 'Le troisième est fendu de lumière rose.' },
          { kind: 'goto', world: 'ly10', at: () => Z.spots.orsa, r: 3.5, text: 'Fais ton rapport à Orsa', done: 'Orsa : « De la lumière rose ? Ça sent la Faille. »' }] },
      { id: 'echos', giver: 'ilyo', act: 'Acte III', type: 'Escorte', title: 'Les Échos de Silice', rew: 500,
        intro: [['Ilyo', 'Je dois parler à l’Arbre-Écho, au fond de la forêt. Les Veilleurs rôdent entre les troncs. Reste près de moi.']],
        steps: [{ kind: 'escort', text: 'Escorte Ilyo jusqu’à l’Arbre-Écho', done: 'Ilyo : « L’Arbre dit que les Failles viennent du cratère. Du Cœur. »' }] },
      { id: 'veille', giver: 'ilyo', act: 'Acte III', type: 'Défense', title: 'La Veille de l’Arbre', rew: 550,
        intro: [['Ilyo', 'Depuis que j’ai parlé à l’Arbre-Écho, les Veilleurs s’en prennent à lui. Aide-moi à le garder cette nuit.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => ({ x: Z.echo.x + 6, z: Z.echo.z + 6 }), r: 6, text: 'Rejoins l’Arbre-Écho', done: 'Les troncs de silice vibrent. Ils arrivent.' },
          { kind: 'waves', at: () => Z.echo, sub: 'Protège l’Arbre-Écho', text: 'Protège l’Arbre-Écho', waves: [[['veilleur', 3]], [['veilleur', 2], ['brute', 1]]], done: 'Ilyo : « L’Arbre te remercie. Il chante plus fort. »' }] },
      { id: 'traque', giver: 'kaira', act: 'Acte III', type: 'Poursuite', title: 'La Traque', rew: 600,
        intro: [['Kaïra', 'Une meute a pris la piste de la forêt. On les chasse avant qu’ils n’atteignent la ville.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.path[2], r: 8, text: 'Suis la piste de la meute (Forêt de Silice)', done: 'Ils sont là, entre les troncs !' },
          { kind: 'kill', at: () => Z.path[3], text: 'Abats la meute', list: () => [['brute', Z.path[3].x, Z.path[3].z], ['veilleur', Z.path[3].x + 6, Z.path[3].z - 4], ['veilleur', Z.path[3].x - 6, Z.path[3].z + 4]], done: 'Kaïra : « Propre. La ville dormira tranquille. »' }] },
      { id: 'geysers', giver: 'orsa', act: 'Acte III', type: 'Combat', title: 'Les Geysers Fous', rew: 620,
        intro: [['Orsa', 'Un geyser crache de la lumière rose, et les Veilleurs s’y abreuvent. Nettoie-moi ça.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.geysers[2], r: 8, text: 'Rejoins le geyser fou', done: 'Le geyser siffle. Des ombres en sortent.' },
          { kind: 'kill', at: () => Z.geysers[2], text: 'Chasse les Veilleurs du geyser', list: () => { const g = Z.geysers[2]; return [['veilleur', g.x + 5, g.z], ['veilleur', g.x - 5, g.z + 3], ['veilleur', g.x, g.z - 6], ['brute', g.x + 3, g.z + 7]]; }, done: 'Orsa : « Le sel redevient blanc. Merci. »' }] },
      { id: 'sondes', giver: 'ora', act: 'Acte III', type: 'Exploration', title: 'Les Sondes d’ORA', rew: 650,
        intro: [['ORA', 'Je dois mesurer le pouls des Failles. Pose mes trois sondes : sel, silice, cratère.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.race[0], r: 5, text: 'Pose la sonde des Plaines de Sel', done: 'Sonde 1 en ligne.' },
          { kind: 'goto', world: 'ly10', at: () => Z.path[1], r: 5, text: 'Pose la sonde de la Forêt de Silice', done: 'Sonde 2 en ligne.' },
          { kind: 'goto', world: 'ly10', at: () => Z.entry, r: 10, text: 'Pose la sonde au bord du Cratère', done: 'ORA : « Les trois battent au même rythme. Celui du Cœur. »' }] },
      { id: 'eclats', giver: 'kaira', act: 'Acte III', type: 'Combat', title: 'Les Éclats du Cratère', rew: 700, lvl: 4,
        intro: [['Kaïra', 'Avant de frapper le Cœur, on dégage l’entrée du cratère. Ils sont nombreux, reste mobile.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.entry, r: 12, text: 'Approche du Cratère de l’Ancre', done: 'Les éclats s’animent !' },
          { kind: 'kill', at: () => Z.entry, text: 'Brise les gardes du cratère', list: () => [['brute', Z.entry.x - 6, Z.entry.z - 4], ['brute', Z.entry.x + 6, Z.entry.z - 4], ['veilleur', Z.entry.x, Z.entry.z - 10], ['veilleur', Z.entry.x - 10, Z.entry.z]], done: 'Kaïra : « La voie est libre. Le Cœur est à nous. »' }] },
      { id: 'coeur', giver: 'kaira', act: 'Acte III', type: 'Combat', title: 'Le Cœur des Failles', rew: 900, lvl: 5, end: 'acte3',
        intro: [['Kaïra', 'Ilyo a raison : tout part du Cratère de l’Ancre, au nord. Trois pylônes protègent le Cœur. On les fait tomber.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.entry, r: 12, text: 'Rejoins le Cratère de l’Ancre (au nord)', done: 'Le Cœur pulse. Les pylônes s’allument.' },
          { kind: 'kill', text: 'Détruis les 3 pylônes du Cœur', list: () => Z.pylons.map((p) => ['pylone', p.x, p.z]), done: 'Les pylônes tombent… Quelque chose se réveille !' },
          { kind: 'kill', text: 'Abats le Gardien du Cœur', list: () => [['gardien', Z.heart.x, Z.heart.z + 6], ['veilleur', Z.heart.x - 10, Z.heart.z + 14], ['veilleur', Z.heart.x + 10, Z.heart.z + 14]], done: 'Le Gardien s’effondre. Sous lui, une plaque gravée…' }] },
      { id: 'message', giver: 'kaira', act: 'Acte IV', type: 'Livraison', title: 'Le Message', rew: 350,
        intro: [['Kaïra', 'Si les Failles mènent à ta Terre, quelqu’un là-bas doit savoir. Tu connais une Mado ? Porte-lui ça.']],
        steps: [{ kind: 'goto', world: 'terre', at: madoPos, r: 3, text: 'Porte le message de Kaïra à Mado, sur Terre', done: 'Mado : « Kaïra… Ce nom, je l’ai rêvé. Dis-lui que je suis prête. »' },
          { kind: 'goto', world: 'ly10', at: () => F.kaira, r: 3, text: 'Rapporte la réponse de Mado à Kaïra', done: 'Kaïra : « Alors on n’est plus seuls. »' }] },
      { id: 'refuges', giver: 'mado', act: 'Acte IV', type: 'Livraison', title: 'Les Refuges', rew: 400,
        intro: [['Mado', 'Si la Faille s’élargit, les gens du quartier devront se cacher. Préviens les trois refuges, vite.']],
        steps: [{ kind: 'goto', world: 'terre', at: () => ({ x: -90, z: -45 }), r: 4, text: 'Préviens le refuge de l’ouest', done: 'Refuge ouest prévenu.' },
          { kind: 'goto', world: 'terre', at: () => ({ x: -135, z: 40 }), r: 4, text: 'Préviens le refuge du sud', done: 'Refuge sud prévenu.' },
          { kind: 'goto', world: 'terre', at: () => ({ x: 90, z: -135 }), r: 4, text: 'Préviens le refuge du nord', done: 'Mado : « Tout le monde sait. Merci, petit. »' }] },
      { id: 'exode', giver: 'mado', act: 'Acte IV', type: 'Infiltration', title: 'Exode', rew: 700,
        intro: [['Mado', 'Des drones surveillent le Port depuis que la Faille s’est ouverte. Pirate leurs trois terminaux sans te faire voir.']],
        steps: [{ kind: 'stealth', world: 'terre', text: 'Pirate les 3 terminaux du Port sans être repéré', done: 'Réseau des drones coupé. Retourne voir Mado.' },
          { kind: 'goto', world: 'terre', at: madoPos, r: 3, text: 'Retourne voir Mado', done: 'Mado : « Les drones dorment. ORA t’attend au Cœur. »' }] },
      { id: 'convoi', giver: 'mado', act: 'Acte IV', type: 'Livraison', title: 'Le Convoi', rew: 650,
        intro: [['Mado', 'Mes vieux outils d’atelier serviront mieux là-bas. Charge-les et porte-les à Kaïra.']],
        steps: [{ kind: 'goto', world: 'terre', at: () => ({ x: L.PORT.x - 8, z: L.PORT.z }), r: 4, text: 'Récupère la caisse d’outils au Port', done: 'Caisse chargée. Direction la Faille.' },
          { kind: 'goto', world: 'ly10', at: () => F.kaira, r: 3, text: 'Livre les outils à Kaïra, sur LY10', done: 'Kaïra : « Des outils de la Terre… On va forger des boucliers. »' }] },
      { id: 'patrouille', giver: 'kaira', act: 'Acte IV', type: 'Combat', title: 'Patrouille à la Faille', rew: 700,
        intro: [['Kaïra', 'Des Veilleurs remontent vers la Faille de la ville. Pas question qu’ils passent sur ta Terre.']],
        steps: [{ kind: 'kill', at: () => F.faille.ly10, text: 'Repousse les Veilleurs de la Faille', list: () => { const f = F.faille.ly10; return [['veilleur', f.x + 8, f.z], ['veilleur', f.x - 8, f.z + 2], ['brute', f.x, f.z + 9]]; }, done: 'Kaïra : « La Faille tient. Pour l’instant. »' }] },
      { id: 'harmonie', giver: 'ilyo', act: 'Acte IV', type: 'Choix', title: 'L’Harmonie', rew: 700,
        intro: [['Ilyo', 'L’Arbre-Écho peut chanter pour calmer le Cœur… ou pour appeler les nôtres au combat. Viens.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => ({ x: Z.echo.x + 6, z: Z.echo.z + 6 }), r: 6, text: 'Rejoins Ilyo à l’Arbre-Écho', done: 'L’Arbre attend ta réponse.' },
          { kind: 'choice', key: 'chant', text: 'Choisis le chant de l’Arbre', q: 'Ilyo : « Quel chant pour l’Arbre ? »',
            options: [{ id: 'paix', label: 'Le chant de paix', sub: 'Apaise les Veilleurs proches du Cœur.', say: ['Ilyo', 'La paix, alors. Écoute… les troncs se taisent.'] },
              { id: 'guerre', label: 'Le chant de guerre', sub: 'Les porteurs d’eau te rejoindront au combat.', say: ['Ilyo', 'Que LY10 se lève ! Orsa et les siens arrivent.'] }] }] },
      { id: 'rempart', giver: 'kaira', act: 'Acte IV', type: 'Défense', title: 'Le Rempart', rew: 800, lvl: 5,
        intro: [['Kaïra', 'Ils sentent que la fin approche. Une vraie vague arrive sur la Faille. On tient la ligne.']],
        steps: [{ kind: 'waves', at: () => F.faille.ly10, sub: 'Tiens la Faille', text: 'Défends la Faille de la ville', waves: [[['veilleur', 3]], [['brute', 2], ['veilleur', 1]], [['veilleur', 4]]], done: 'Kaïra : « La ligne a tenu. Tu es des nôtres. »' }] },
      { id: 'pont', giver: 'ora', act: 'Acte IV', type: 'Défense', title: 'Le Pont de Lumière', rew: 850,
        intro: [['ORA', 'Pour décider du sort des Failles, je dois me relier au Cœur. Couvre-moi pendant la connexion.']],
        steps: [{ kind: 'goto', world: 'ly10', at: heartSpot, r: 6, text: 'Accompagne ORA au Cœur des Failles', done: 'ORA se connecte… Le Cœur réagit.' },
          { kind: 'waves', sub: 'Couvre ORA', text: 'Couvre ORA pendant la connexion', waves: [[['veilleur', 3], ['brute', 1]]], done: 'ORA : « Connexion établie. Je sais ce qu’il faut faire. »' }] },
      { id: 'rives', giver: 'ora', act: 'Acte IV', type: 'Choix', title: 'Les Deux Rives', rew: 1200, lvl: 6, end: 'final',
        intro: [['ORA', 'J’ai compris le Cœur. Je peux refermer les Failles… ou les stabiliser pour toujours. C’est à toi de décider.']],
        steps: [{ kind: 'choice', key: 'rives', text: 'Choisis l’avenir des Failles', q: 'ORA : « Que fait-on des Failles ? »',
          options: [{ id: 'fermer', label: 'Fermer les Failles', sub: 'Chaque monde reprend son chemin. Plus de Veilleurs… plus de passage.', say: ['ORA', 'Fermer, donc. Tiens bon pendant que je verrouille le Cœur.'] },
            { id: 'stabiliser', label: 'Stabiliser les Failles', sub: 'Un pont permanent entre la Terre et LY10. Le meilleur… et le pire.', say: ['ORA', 'Stabiliser. Le Cœur va résister : protège-moi.'] }] },
          { kind: 'goto', world: 'ly10', at: heartSpot, r: 6, text: 'Rejoins le Cœur des Failles', done: 'Le Cœur s’emballe ! Tiens trois vagues.' },
          { kind: 'waves', text: 'Protège ORA au Cœur des Failles', waves: [[['veilleur', 4]], [['veilleur', 3], ['brute', 2]], [['gardien', 1], ['veilleur', 3]]], done: 'Le Cœur se calme.' }] },
      /* ----- Acte V · Le Silence (on a choisi de fermer les Failles) ----- */
      { id: 'sceaux', branch: 'fermer', giver: 'ora', act: 'Acte V', path: 'Le Silence', type: 'Rituel', title: 'Les Trois Sceaux', rew: 900,
        intro: [['ORA', 'Pour fermer le Cœur, il faut d’abord apaiser ses racines. Pose mes trois sceaux et reste près de chacun le temps qu’il s’ancre.']],
        steps: [{ kind: 'hold', world: 'ly10', at: () => Z.race[2], r: 6, time: 6, text: 'Ancre le sceau des Plaines de Sel', done: 'Premier sceau : le sel cesse de briller.' },
          { kind: 'hold', world: 'ly10', at: () => Z.path[3], r: 6, time: 6, text: 'Ancre le sceau de la Forêt de Silice', done: 'Deuxième sceau : les troncs se taisent.' },
          { kind: 'hold', world: 'ly10', at: () => Z.entry, r: 10, time: 8, text: 'Ancre le sceau du Cratère', foes: () => [['veilleur', Z.entry.x + 9, Z.entry.z - 6], ['veilleur', Z.entry.x - 9, Z.entry.z - 6]], done: 'ORA : « Trois sceaux. Le Cœur bat plus lentement. »' }] },
      { id: 'adieux', branch: 'fermer', giver: 'mado', act: 'Acte V', path: 'Le Silence', type: 'Livraison', title: 'Les Adieux de Mado', rew: 700,
        intro: [['Mado', 'Alors c’est vrai, tout va se refermer… Avant ça, porte cette photo à Kaïra. Et rapporte-moi sa réponse.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => F.kaira, r: 3, text: 'Porte la photo de Mado à Kaïra, sur LY10', done: 'Kaïra : « Elle a gardé ma chaise ? Dis-lui… dis-lui merci. »' },
          { kind: 'goto', world: 'terre', at: madoPos, r: 3, text: 'Rapporte la réponse de Kaïra à Mado', done: 'Mado : « Alors je garderai sa chaise. Et la tienne. »' }] },
      { id: 'derniers', branch: 'fermer', giver: 'kaira', act: 'Acte V', path: 'Le Silence', type: 'Défense', title: 'Les Derniers Veilleurs', rew: 950,
        intro: [['Kaïra', 'Les Veilleurs sentent que la porte se ferme. Ils vont tout tenter pour passer chez toi. Pas un seul ne traverse.']],
        steps: [{ kind: 'waves', at: () => F.faille.ly10, sub: 'Ferme la route de la Terre', text: 'Empêche les Veilleurs de traverser la Faille', waves: [[['veilleur', 4]], [['brute', 2], ['veilleur', 2]], [['brute', 1], ['veilleur', 4]]], done: 'Kaïra : « Aucun n’est passé. Ta Terre dormira tranquille. »' }] },
      { id: 'retardataires', branch: 'fermer', giver: 'ilyo', act: 'Acte V', path: 'Le Silence', type: 'Escorte', title: 'Le Dernier Chant', rew: 900,
        intro: [['Ilyo', 'Quand les Failles fermeront, l’Arbre-Écho se taira. Je veux lui dire adieu. Accompagne-moi une dernière fois.']],
        steps: [{ kind: 'escort', text: 'Escorte Ilyo jusqu’à l’Arbre-Écho', done: 'Ilyo : « L’Arbre a chanté ton nom. Il ne l’oubliera pas. »' }] },
      { id: 'silence', branch: 'fermer', giver: 'ora', act: 'Acte V', path: 'Le Silence', type: 'Final', title: 'Le Silence', rew: 1600, lvl: 7, end: 'fermer',
        intro: [['ORA', 'C’est l’heure. Je verrouille le Cœur. Il va se défendre avec tout ce qui lui reste. Tiens jusqu’à ce que le dernier battement s’éteigne.']],
        steps: [{ kind: 'goto', world: 'ly10', at: heartSpot, r: 6, text: 'Rejoins ORA au Cœur des Failles', done: 'Le Cœur hurle. Son dernier Gardien se dresse.' },
          { kind: 'kill', at: () => Z.heart, text: 'Abats le dernier Gardien', list: () => [['gardien', Z.heart.x, Z.heart.z + 6], ['brute', Z.heart.x - 9, Z.heart.z + 12], ['brute', Z.heart.x + 9, Z.heart.z + 12]], done: 'Le Gardien tombe. ORA commence le verrouillage.' },
          { kind: 'hold', world: 'ly10', at: heartSpot, r: 7, time: 10, text: 'Reste près d’ORA pendant le verrouillage', foes: () => [['veilleur', Z.heart.x - 14, Z.heart.z + 18], ['veilleur', Z.heart.x + 14, Z.heart.z + 18], ['veilleur', Z.heart.x, Z.heart.z + 26]], done: 'ORA : « Verrouillé. Écoute… plus rien. »' }] },
      /* ----- Acte V · Le Pont (on a choisi de stabiliser les Failles) ----- */
      { id: 'ancres', branch: 'stabiliser', giver: 'ora', act: 'Acte V', path: 'Le Pont', type: 'Rituel', title: 'Les Ancres de Lumière', rew: 900,
        intro: [['ORA', 'Pour que le pont tienne, le Cœur a besoin de trois ancres. Pose-les et garde-les le temps qu’elles prennent racine.']],
        steps: [{ kind: 'hold', world: 'ly10', at: () => Z.race[4], r: 6, time: 6, text: 'Plante l’ancre des Plaines de Sel', done: 'Première ancre : un fil doré monte vers le ciel.' },
          { kind: 'hold', world: 'ly10', at: () => Z.path[4], r: 6, time: 6, text: 'Plante l’ancre de la Forêt de Silice', done: 'Deuxième ancre : la forêt s’illumine.' },
          { kind: 'hold', world: 'ly10', at: () => Z.entry, r: 10, time: 8, text: 'Plante l’ancre du Cratère', foes: () => [['veilleur', Z.entry.x + 9, Z.entry.z - 6], ['brute', Z.entry.x - 9, Z.entry.z - 6]], done: 'ORA : « Trois ancres. Le pont respire. »' }] },
      { id: 'traversee', branch: 'stabiliser', giver: 'mado', act: 'Acte V', path: 'Le Pont', type: 'Livraison', title: 'La Traversée de Mado', rew: 700,
        intro: [['Mado', 'Un pont, hein ? Alors je veux voir ce ciel orange de mes yeux. Passe me prendre au Port, on traverse ensemble.']],
        steps: [{ kind: 'goto', world: 'terre', at: () => F.faille.terre, r: 4, text: 'Retrouve Mado devant la Faille du Port', done: 'Mado serre ta main. « Allez, petit. On y va. »' },
          { kind: 'goto', world: 'ly10', at: () => F.kaira, r: 3, text: 'Conduis Mado jusqu’à Kaïra, sur LY10', done: 'Kaïra : « Mado… Tu es encore plus têtue que dans mes rêves. »' }] },
      { id: 'relais', branch: 'stabiliser', giver: 'orsa', act: 'Acte V', path: 'Le Pont', type: 'Course', title: 'Le Relais du Pont', rew: 850,
        intro: [['Orsa', 'Le pont doit être accordé au rythme des geysers. Six anneaux, une minute trente. Cours comme si la Terre t’attendait.']],
        steps: [{ kind: 'rings', world: 'ly10', text: 'Accorde les 6 anneaux des Plaines de Sel', time: 90, done: 'Le pont vibre à l’unisson des geysers.' },
          { kind: 'goto', world: 'ly10', at: () => Z.spots.orsa, r: 3.5, text: 'Reviens voir Orsa', done: 'Orsa : « Le sel chante, maintenant. Ça, c’est nouveau. »' }] },
      { id: 'sauvages', branch: 'stabiliser', giver: 'kaira', act: 'Acte V', path: 'Le Pont', type: 'Combat', title: 'Les Veilleurs Sauvages', rew: 950,
        intro: [['Kaïra', 'La plupart des Veilleurs se sont calmés. Pas tous. Une meute sauvage veut briser les ancres de la forêt.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.path[2], r: 8, text: 'Rejoins l’ancre de la forêt', done: 'Les voilà, griffes contre le cristal !' },
          { kind: 'kill', at: () => Z.path[2], text: 'Chasse la meute sauvage', list: () => { const q = Z.path[2]; return [['brute', q.x + 6, q.z - 4], ['brute', q.x - 6, q.z + 4], ['veilleur', q.x, q.z - 9], ['veilleur', q.x + 9, q.z + 5]]; }, done: 'Kaïra : « L’ancre tient. Le pont aussi. »' }] },
      { id: 'aube', branch: 'stabiliser', giver: 'ora', act: 'Acte V', path: 'Le Pont', type: 'Final', title: 'L’Aube des Deux Rives', rew: 1600, lvl: 7, end: 'stabiliser',
        intro: [['ORA', 'Dernière étape : je relie le Cœur aux deux Failles. Il va résister une dernière fois. Reste avec moi jusqu’à l’aube.']],
        steps: [{ kind: 'goto', world: 'ly10', at: heartSpot, r: 6, text: 'Rejoins ORA au Cœur des Failles', done: 'Le Cœur gronde. Il ne veut pas qu’on le dompte.' },
          { kind: 'waves', text: 'Protège ORA pendant la liaison', sub: 'Protège ORA', waves: [[['veilleur', 4]], [['brute', 2], ['veilleur', 2]], [['gardien', 1], ['veilleur', 2]]], done: 'La résistance faiblit. ORA lance la stabilisation.' },
          { kind: 'hold', world: 'ly10', at: heartSpot, r: 7, time: 10, text: 'Reste près d’ORA pendant la stabilisation', done: 'ORA : « Le pont est stable. Pour toujours. »' }] }
    ];
    A.MISSIONS = M;
    const inPath = (m) => { const g = mis(); return !m.branch || !!(g && g.flags.rives === m.branch && isDone('rives')); };
    const nextM = () => M.find((m) => !isDone(m.id) && inPath(m));
    A.inPath = inPath; A.nextId = () => { const m = nextM(); return m ? m.id : null; };
    const ready = () => { const m = mis(); return isDone('alerte') && !cur && !(m && m.active) && !F.M.active && !(LY.secondaires && LY.secondaires.active) && !(LY.activites && LY.activites.active); };

    /* ---------- État & HUD ---------- */
    let cur = null, lines = [], lineT = 0, bannerT = 0;
    const COMBAT = { rings: 1, escort: 1, kill: 1, waves: 1 };
    const fight = (s) => !!(s && (COMBAT[s.kind] || (s.kind === 'hold' && s.foes)));
    const step = () => cur && cur.m.steps[cur.i];
    function queue(ls) { lines = lines.concat(ls); }
    function banner(k, t, win) {
      const b = $('misBanner'); b.querySelector('i').textContent = k; b.querySelector('b').textContent = t;
      b.classList.toggle('fail', !win); b.classList.add('on'); bannerT = 3.4;
    }

    // anneaux de course
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85, fog: false }), ringNext = new THREE.MeshBasicMaterial({ color: 0xff4fd8, fog: false });
    const rings = Z.race.map((p, i) => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.22, 8, 36), ringMat); r.position.set(p.x, 3.6, p.z);
      const n = Z.race[(i + 1) % Z.race.length]; r.rotation.y = Math.atan2(n.x - p.x, n.z - p.z); r.visible = false; root.add(r); return r;
    });
    // balises de cible (LY10 / Terre)
    const beacon = (parent) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc86b, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); b.visible = false; parent.add(b); return b; };
    const bL = beacon(root), bT = beacon(scene);

    // drones et terminaux (Terre, infiltration)
    const TERM = [{ x: 90, z: 40 }, { x: 135, z: 40 }, { x: 135, z: 0 }];
    const DRONES = [{ a: { x: 102, z: 40 }, b: { x: 123, z: 40 }, per: 9 }, { a: { x: 135, z: 10 }, b: { x: 135, z: 30 }, per: 8 }, { a: { x: 112.5, z: 5 }, b: { x: 112.5, z: 35 }, per: 10, ph: 0.5 }];
    const dg = new THREE.Group(); dg.visible = false; scene.add(dg);
    const termM = TERM.map((t) => {
      const b = new LY.Builder(); b.box(t.x - 0.4, 0, t.z - 0.3, t.x + 0.4, 1.3, t.z + 0.3, new THREE.Color(0x4a2418)); const m = b.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }));
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.05), new THREE.MeshBasicMaterial({ color: 0xff4fd8, fog: false })); s.position.set(t.x, 1.05, t.z + 0.32);
      dg.add(m, s); return s;
    });
    const droneM = DRONES.map(() => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 1.2), new THREE.MeshLambertMaterial({ color: 0x3a2418 })); body.position.y = 5;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff5a2a, fog: false })); eye.position.set(0, 4.75, 0.55);
      const cone = new THREE.Mesh(new THREE.CircleGeometry(4, 24), new THREE.MeshBasicMaterial({ color: 0xff7a3c, transparent: true, opacity: 0.25, depthWrite: false, fog: false })); cone.rotation.x = -Math.PI / 2; cone.position.set(0, 0.05, 2.5);
      g.add(body, eye, cone); dg.add(g); return { g, cone };
    });
    function dronePose(d, t) {
      const u = ((t / d.per + (d.ph || 0)) % 1), k = u < 0.5 ? u * 2 : 2 - u * 2, dir = u < 0.5 ? 1 : -1;
      const x = d.a.x + (d.b.x - d.a.x) * k, z = d.a.z + (d.b.z - d.a.z) * k, L2 = Math.hypot(d.b.x - d.a.x, d.b.z - d.a.z);
      const fx = (d.b.x - d.a.x) / L2 * dir, fz = (d.b.z - d.a.z) / L2 * dir;
      return { x, z, fx, fz, cx: x + fx * 2.5, cz: z + fz * 2.5 };
    }
    A.dronePose = (i, t) => dronePose(DRONES[i], t);

    /* ---------- Déroulé ---------- */
    function start(m) {
      if (m.id === 'rives') snapshot();
      cur = { m, i: -1, t: 0 }; queue(m.intro); sfx('ora');
      banner(m.act + (m.path ? ' · ' + m.path : '') + ' · ' + m.type, m.title, true); next();
    }
    function next() {
      const prev = step(); if (prev && prev.done) queue([prev.done.includes(' : « ') ? prev.done.split(' : ') : ['Mission', prev.done]]);
      cur.i++; const s = step(); cur.s = { t: 0 };
      if (!s) { finish(); return; }
      const c = cur.s;
      if (s.kind === 'rings') { c.ring = 0; rings.forEach((r) => (r.visible = true)); }
      else if (s.kind === 'escort') { ilyo.x = Z.path[0].x; ilyo.z = Z.path[0].z; c.seg = 1; c.lost = 0; c.amb = {}; c.left = 0; }
      else if (s.kind === 'kill') { c.left = 0; for (const [k, x, z] of s.list()) spawnE(k, x, z); }
      else if (s.kind === 'waves') { c.wave = 0; c.left = 0; c.delay = 0; spawnWave(s.waves[0], s.at && s.at()); }
      else if (s.kind === 'stealth') { c.hacked = TERM.map(() => false); c.prog = 0; c.meter = 0; c.det = 0; c.cool = 0; }
      else if (s.kind === 'choice') openChoice(s);
      else if (s.kind === 'hold') { c.prog = 0; c.left = 0; c.spawned = false; }
    }
    function spawnE(kind, x, z) {
      const e = F.spawn(kind, x, z); if (!e) return; cur.s.left++;
      const tok = cur; e.onDie = () => { if (cur === tok) cur.s.left--; };
    }
    function spawnWave(w, o) {
      let n = 0; o = o || Z.heart;
      for (const [k, c] of w) for (let j = 0; j < c; j++, n++) { const a = n * 2.4; spawnE(k, o.x + Math.cos(a) * 18, o.z + Math.sin(a) * 18); }
    }
    function finish() {
      const m = cur.m, g = mis();
      if (g) { if (!g.done.includes(m.id)) g.done.push(m.id); g.pay(m.rew); g.save(); } if (LY.prog) LY.prog.gain(m.rew, 'ly10');
      banner('Mission accomplie', m.title + ' · +' + m.rew + ' ₡', true); sfx('win');
      cleanup(); cur = null;
      if (m.end) { A.endT = 1.6; A.endKey = m.end; }
    }
    function cleanup() {
      rings.forEach((r) => (r.visible = false)); F.clear(); closeChoice();
      ilyo.x = Z.spots.ilyo.x; ilyo.z = Z.spots.ilyo.z; ilyo.moving = false;
    }
    function fail(why) {
      if (!cur) return;
      banner('Mission échouée', why, false); sfx('fail'); cleanup(); cur = null;
    }
    A.fail = fail;
    F.onRespawn = () => { const s = step(); if (fight(s)) fail('Tu es tombé·e au combat.'); };

    /* ---------- Choix ---------- */
    const chEl = $('choice');
    let choiceOpen = false;
    function openChoice(s) {
      $('choiceT').textContent = s.q; const box = $('choiceO'); box.innerHTML = '';
      s.options.forEach((o, i) => {
        const b = document.createElement('button'); b.className = 'uibtn';
        b.innerHTML = '<em>' + (i + 1) + '</em><b>' + o.label + '</b><span>' + o.sub + '</span>';
        b.addEventListener('click', () => pick(i)); b.addEventListener('touchstart', (e) => { e.preventDefault(); pick(i); }, { passive: false });
        box.appendChild(b);
      });
      chEl.classList.add('on'); document.body.classList.add('choosing'); choiceOpen = true;
      if (document.exitPointerLock) document.exitPointerLock();
    }
    function closeChoice() { if (!choiceOpen) return; choiceOpen = false; chEl.classList.remove('on'); document.body.classList.remove('choosing'); }
    function pick(i) {
      const s = step(); if (!s || s.kind !== 'choice' || !choiceOpen) return;
      const o = s.options[i], g = mis(); if (g) { g.flags[s.key] = o.id; g.save(); }
      closeChoice(); queue([o.say]); sfx('ora'); next();
    }
    A.pick = pick;
    addEventListener('keydown', (e) => { if (cur && choiceOpen) { if (e.code === 'Digit1' || e.code === 'Numpad1') pick(0); if (e.code === 'Digit2' || e.code === 'Numpad2') pick(1); } });

    /* ---------- Cartes de fin ---------- */
    const ENDS = {
      acte3: { k: 'Fin de l’Acte III · Le Cœur des Failles', h: 'Les Failles mènent chez nous', p: 'Sous le Gardien, une plaque : « Arche-2 · Départ Terre, 2037 ». Une arche partie onze ans après toi… et arrivée avant. Les Failles ne relient pas deux planètes : elles relient deux époques. Là-bas, la Terre vit encore en 2026.', n: 'À suivre · Acte IV' },
      acte4_fermer: { k: 'Fin de l’Acte IV · Les Deux Rives', h: 'Refermer la porte', p: 'ORA a compris comment éteindre le Cœur. Il faudra des sceaux, des adieux, et un dernier combat. Après, chaque monde reprendra son propre temps — et tu devras choisir où vivre le tien.', n: 'À suivre · Acte V — Le Silence' },
      acte4_stabiliser: { k: 'Fin de l’Acte IV · Les Deux Rives', h: 'Construire le pont', p: 'Le Cœur accepte d’être dompté, mais pas sans lutte. Il faudra des ancres, un relais au rythme des geysers, et quelqu’un pour tenir jusqu’à l’aube. Deux époques vont devenir voisines.', n: 'À suivre · Acte V — Le Pont' },
      fermer: { k: 'Fin · Acte V — Le Silence', h: 'Deux mondes, chacun son ciel', p: 'ORA verrouille le Cœur. Les Failles se referment une à une ; la dernière laisse passer le rire de Mado, puis le silence. Les Veilleurs s’endorment dans le sel. LY10 respire enfin, et toi, tu restes. Quelque part en 2026, une terrasse garde ta chaise.', n: 'Fin du silence · merci d’avoir joué', replay: true },
      stabiliser: { k: 'Fin · Acte V — Le Pont', h: 'L’aube des deux rives', p: 'Le Cœur se stabilise dans un grondement doré. Une Faille calme brille désormais au Port de Solène comme à Néo-Ardent. Mado sert des cafés sous le ciel orange ; Kaïra apprend à nager dans la mer de Solène. Deux époques, un seul horizon… pour le meilleur, et le pire.', n: 'Fin du pont · merci d’avoir joué', replay: true }
    };
    function showEnd(key) {
      if (key === 'final') { const g = mis(); key = 'acte4_' + ((g && g.flags.rives) === 'stabiliser' ? 'stabiliser' : 'fermer'); }
      const E = ENDS[key]; let el = $('actEnd');
      if (!el) { el = document.createElement('div'); el.id = 'actEnd'; el.className = 'overlay'; document.body.appendChild(el); }
      el.innerHTML = '<div class="card"><p class="kicker">' + E.k + '</p><h2>' + E.h + '</h2><p class="tag">' + E.p + '</p><p class="kicker">' + E.n + '</p><button class="btn uibtn">Continuer</button>' +
        (E.replay && A.hasSnap() ? '<button class="btn uibtn ghost" id="endReplay">Rejouer l’autre fin · sauvegarde avant le choix</button>' : '') + '</div>';
      el.dataset.end = key; el.classList.add('on'); if (document.exitPointerLock) document.exitPointerLock();
      el.querySelector('button').onclick = () => el.classList.remove('on');
      const rp = el.querySelector('#endReplay'); if (rp) rp.onclick = () => { el.classList.remove('on'); A.loadBeforeChoice(); };
    }
    A.closeCard = () => { const el = $('actEnd'); if (el) el.classList.remove('on'); };

    /* ---------- Sauvegarde avant le choix des Deux Rives ---------- */
    const SNAP = 'ly10.avantchoix.v1', ACT5 = M.filter((m) => m.branch).map((m) => m.id);
    function snapshot() {
      const g = mis(); if (!g) return;
      const o = { credits: g.credits, done: g.done.filter((id) => id !== 'rives' && !ACT5.includes(id)), flags: Object.assign({}, g.flags), prog: LY.prog ? JSON.parse(JSON.stringify(LY.prog.state())) : null };
      delete o.flags.rives;
      try { localStorage.setItem(SNAP, JSON.stringify(o)); } catch (e) { /* stockage indisponible */ }
    }
    function readSnap() {
      try { const o = JSON.parse(localStorage.getItem(SNAP)); if (o && Array.isArray(o.done)) return o; } catch (e) { /* stockage indisponible */ }
      const g = mis(); if (!g || !isDone('rives')) return null; // ancienne partie : on reconstruit l'état d'avant le choix
      const o = { credits: g.credits, done: g.done.filter((id) => id !== 'rives' && !ACT5.includes(id)), flags: Object.assign({}, g.flags), prog: null }; delete o.flags.rives; return o;
    }
    A.hasSnap = () => !!readSnap();
    A.loadBeforeChoice = function () {
      const o = readSnap(), g = mis(); if (!o || !g) return false;
      if (cur) { cleanup(); cur = null; } lines = []; A.endT = 0; A.closeCard();
      g.restore(o); if (o.prog && LY.prog && LY.prog.restore) LY.prog.restore(o.prog); if (LY.secondaires) LY.secondaires.restore(); if (LY.activites) LY.activites.restore();
      LY.game.fade(() => {
        if (!L.active) L.enter();
        const p = Z.spots.ora; P.pos.set(p.x + 2.5, 0.16, p.z + 3); P.vy = 0; if (P.vel) P.vel.set(0, 0);
      }, 'Sauvegarde chargée · juste avant « Les Deux Rives ». ORA attend ta décision.');
      return true;
    };

    /* ---------- Donneurs de missions ---------- */
    const gate = (m) => !!(m.lvl && LY.prog && LY.prog.level() < m.lvl);
    A.label = function (gid) {
      const n = NAMES[gid], m = nextM();
      if (cur && cur.m.giver === gid) return n + ' — ' + cur.m.title + ' (en cours)';
      if (m && m.giver === gid && ready()) return n + ' — ' + m.title + (gate(m) ? ' (niveau ' + m.lvl + ' requis)' : ' (' + m.type.toLowerCase() + ')');
      return 'Parler à ' + n;
    };
    A.relevant = (gid) => { const m = nextM(); return !!(cur && cur.m.giver === gid) || !!(m && m.giver === gid && isDone('alerte')); };
    A.talk = function (gid) {
      const n = NAMES[gid], m = nextM();
      if (cur) { const s = step(); say(n, cur.m.giver === gid ? (s ? s.text + '.' : '…') : LY.pick(FLAVOR[gid])); return; }
      if (m && m.giver === gid && ready() && gate(m)) { say(n, 'Pas encore. Reviens quand tu seras niveau ' + m.lvl + ' — fais tes preuves (Carnet, dans la pause).'); return; }
      if (m && m.giver === gid && ready()) { start(m); return; }
      if (m && m.giver === gid && !isDone('alerte')) { say(n, 'Va d’abord voir Kaïra : elle a besoin d’aide contre les Veilleurs.'); return; }
      say(n, LY.pick(FLAVOR[gid]));
    };
    const ly10Giver = (gid, at, r) => W.interactions.push({ get x() { return at().x; }, get z() { return at().z; }, y: 0, r, when: () => L.active, get label() { return A.label(gid); }, act: () => A.talk(gid) });
    ly10Giver('orsa', () => Z.spots.orsa, 3);
    ly10Giver('ilyo', () => ilyo, 3);
    ly10Giver('ora', () => Z.spots.ora, 3.2);
    W.interactions.push({ get x() { return A.relevant('mado') ? madoPos().x : 1e6; }, get z() { return madoPos().z; }, y: 0, r: 2.6, when: () => !L.active && !P.ship && !P.room, get label() { return A.label('mado'); }, act: () => A.talk('mado') });

    /* ---------- Mise à jour ---------- */
    A.update = function (dt, T) {
      if (lines.length && (lineT -= dt) <= 0) { const [w, l] = lines.shift(); say(w, l); lineT = 4.8; }
      if (bannerT > 0 && (bannerT -= dt) <= 0) $('misBanner').classList.remove('on');
      if (A.endT > 0 && (A.endT -= dt) <= 0) showEnd(A.endKey);
      // personnages
      LY.animate(orsa, dt, 'idle', 0, T, 0);
      LY.arche.animHolo(ora, T, lines.length > 0 && cur && cur.m.giver === 'ora');
      ilyoC.root.position.set(ilyo.x, 0.01, ilyo.z);
      LY.animate(ilyoC, dt, ilyo.moving ? 'move' : 'idle', ilyo.moving ? 2.6 : 0, T + 3, 0);

      const s = step(), world = L.active ? 'ly10' : 'terre';
      bL.visible = bT.visible = false; dg.visible = !!(s && s.kind === 'stealth' && !L.active);
      if (!cur) return;
      cur.t += dt; const c = cur.s; c.t += dt;
      if (fight(s) && !L.active) { fail('Tu as quitté LY10.'); return; }
      let info = '', time = '', bar = 0, target = null;

      if (s.kind === 'goto') {
        const at = s.at(); target = s.world === world ? at : (L.active ? F.faille.ly10 : F.faille.terre);
        if (s.world === world && dist(pos(), at) < s.r) { next(); return; }
        info = s.world === world ? Math.round(dist(pos(), at)) + ' m' : 'Passe la Faille';
      } else if (s.kind === 'rings') {
        const left = s.time - c.t; time = Math.floor(left / 60) + ':' + String(Math.max(0, Math.floor(left % 60))).padStart(2, '0');
        if (left <= 0) { fail('Trop lent : le sel a tout englouti.'); return; }
        const r = Z.race[c.ring]; target = r;
        rings.forEach((m, i) => { m.visible = i >= c.ring; m.material = i === c.ring ? ringNext : ringMat; m.rotation.z = T * 0.6; });
        if (dist(pos(), r) < 4) { c.ring++; sfx('ring'); if (c.ring >= Z.race.length) { rings.forEach((m) => (m.visible = false)); next(); return; } }
        info = 'Anneau ' + Math.min(c.ring + 1, 6) + ' / 6'; bar = c.ring / Z.race.length;
      } else if (s.kind === 'escort') {
        const p = Z.path, d = dist(P.pos, ilyo);
        if (c.left <= 0 && c.seg < p.length) {
          if ((c.seg === 2 || c.seg === 4) && !c.amb[c.seg] && dist(ilyo, p[c.seg]) < 0.6) {
            c.amb[c.seg] = 1; const q = p[c.seg]; for (let j = 0; j < 3; j++) spawnE('veilleur', q.x + (j - 1) * 4, q.z - 12 + Math.abs(j - 1) * 3);
            say('Ilyo', 'Des Veilleurs ! Je ne bouge plus, occupe-toi d’eux !');
          }
          ilyo.moving = c.left <= 0 && d < 12;
          if (ilyo.moving) {
            const q = p[c.seg], dx = q.x - ilyo.x, dz = q.z - ilyo.z, l = Math.hypot(dx, dz), st = Math.min(l, 2.6 * dt);
            if (l > 0.001) { ilyo.x += dx / l * st; ilyo.z += dz / l * st; ilyoC.root.rotation.y = Math.atan2(dx, dz); }
            if (l - st < 0.05) { if ((c.seg === 2 || c.seg === 4) && !c.amb[c.seg]) { /* embuscade au prochain tick */ } else c.seg++; }
          }
        } else ilyo.moving = false;
        if (c.seg >= p.length) { ilyo.moving = false; next(); return; }
        c.lost = d > 30 ? c.lost + dt : 0;
        if (c.lost > 8) { fail('Ilyo s’est perdu dans la forêt.'); return; }
        target = ilyo; info = c.left > 0 ? 'Veilleurs : ' + c.left : (d > 12 ? 'Rapproche-toi d’Ilyo' : 'Ilyo avance…'); bar = (c.seg - 1) / (p.length - 1);
      } else if (s.kind === 'kill') {
        if (c.left <= 0) { next(); return; }
        target = s.at ? s.at() : Z.heart; info = 'Restants : ' + c.left;
      } else if (s.kind === 'waves') {
        target = s.at ? s.at() : Z.heart; const nw = s.waves.length;
        if (c.left <= 0) {
          if (c.wave >= s.waves.length - 1) { next(); return; }
          c.delay += dt; if (c.delay > 2) { c.delay = 0; c.wave++; spawnWave(s.waves[c.wave], s.at && s.at()); banner('Vague ' + (c.wave + 1) + ' / ' + nw, s.sub || 'Protège ORA', true); }
        }
        info = 'Vague ' + (c.wave + 1) + ' / ' + nw + ' · ' + c.left + ' ennemis'; bar = c.wave / s.waves.length;
      } else if (s.kind === 'stealth') {
        if (!L.active) {
          const pp = pos(); let seen = false;
          DRONES.forEach((d, i) => {
            const q = dronePose(d, c.t); droneM[i].g.position.set(q.x, Math.sin(T * 2 + i) * 0.2, q.z); droneM[i].g.rotation.y = Math.atan2(q.fx, q.fz);
            if (Math.hypot(pp.x - q.cx, pp.z - q.cz) < 4 && P.pos.y < 3) seen = true;
            droneM[i].cone.material.color.setHex(seen ? 0xff3a1a : 0xff7a3c);
          });
          if (c.cool > 0) c.cool -= dt;
          else if (seen) { c.meter += dt / 0.5; if (c.meter >= 1) { c.meter = 0; c.cool = 2; c.det++; sfx('fail'); if (c.det >= 3) { fail('Les drones ont donné l’alerte.'); return; } say('Mado', 'Ils t’ont repéré ! Encore ' + (3 - c.det) + ' erreur' + (c.det === 2 ? '' : 's') + ' et c’est fini.'); } }
          else c.meter = Math.max(0, c.meter - dt);
          let k = -1; TERM.forEach((t, i) => { if (!c.hacked[i] && Math.hypot(P.pos.x - t.x, P.pos.z - t.z) < 2.2) k = i; });
          if (k >= 0 && !getDrive()) { c.prog += dt; if (c.prog >= 2.5) { c.hacked[k] = true; c.prog = 0; termM[k].material.color.setHex(0xffc86b); sfx('ring'); } } else c.prog = 0;
          if (c.hacked.every(Boolean)) { next(); return; }
          const nt = TERM.find((t, i) => !c.hacked[i]); target = nt;
        } else target = F.faille.ly10;
        const n = c.hacked.filter(Boolean).length;
        info = 'Terminaux ' + n + ' / 3 · Repéré ' + c.det + ' / 3'; bar = c.prog > 0 ? c.prog / 2.5 : c.meter;
      } else if (s.kind === 'choice') { target = Z.spots.ora; info = 'Touche 1 ou 2'; }
      else if (s.kind === 'hold') {
        const at = s.at();
        if (!L.active) { target = F.faille.terre; info = 'Passe la Faille'; }
        else {
          target = at;
          if (s.foes && !c.spawned) { c.spawned = true; for (const [k, x, z] of s.foes()) spawnE(k, x, z); }
          const inside = dist(pos(), at) < s.r;
          c.prog = inside ? c.prog + dt : Math.max(0, c.prog - dt * 0.5);
          if (c.prog >= s.time) { next(); return; }
          info = inside ? 'Canalisation ' + Math.floor(c.prog / s.time * 100) + ' %' + (c.left > 0 ? ' · ' + c.left + ' ennemi' + (c.left > 1 ? 's' : '') : '') : 'Reviens dans le cercle · ' + Math.round(dist(pos(), at)) + ' m';
          bar = c.prog / s.time;
        }
      }
      cur.target = target;

      // balise
      if (target) { const b = L.active ? bL : bT; b.visible = true; b.position.set(target.x, 20, target.z); b.material.opacity = 0.22 + Math.sin(T * 4) * 0.08; }
      // HUD
      $('mis').classList.add('on');
      $('misType').textContent = cur.m.act + (cur.m.path ? ' · ' + cur.m.path : '') + ' · ' + cur.m.type + ' · ' + cur.m.rew + ' ₡'; $('misTitle').textContent = cur.m.title;
      $('misObj').textContent = s.text; $('misInfo').textContent = info;
      const tm = $('misTime'); tm.textContent = time; tm.classList.toggle('low', s.kind === 'rings' && s.time - c.t < 15);
      $('misBar').style.width = Math.round(Math.min(1, bar) * 100) + '%';
    };

    A.marks = function () {
      if (P.ship) return [];
      const out = [], world = L.active ? 'ly10' : 'terre';
      if (cur) {
        if (cur.target) out.push({ x: cur.target.x, z: cur.target.z, col: '#ffc86b', lbl: '!', edge: true });
        const s = step(); if (s && s.kind === 'rings' && Z.race[cur.s.ring + 1]) out.push({ x: Z.race[cur.s.ring + 1].x, z: Z.race[cur.s.ring + 1].z, col: '#c8782a', lbl: '' });
        return out;
      }
      const m = nextM();
      if (m && isDone('alerte')) {
        const at = { orsa: Z.spots.orsa, ilyo, ora: Z.spots.ora, kaira: F.kaira, mado: madoPos() }[m.giver];
        if ((m.giver === 'mado') === (world === 'terre')) out.push({ x: at.x, z: at.z, col: '#ff4fd8', lbl: '★', edge: true });
      }
      return out;
    };
    A.busy = () => { const s = step(); return fight(s) && s.kind !== 'rings'; };
    A.gloveText = () => { const s = step(); return s && (s.kind === 'kill' || s.kind === 'waves' || (s.kind === 'hold' && cur.s.left > 0) || (s.kind === 'escort' && cur.s.left > 0)) ? 'Mission · ' + cur.s.left + ' ennemi' + (cur.s.left > 1 ? 's' : '') : ''; };
    Object.defineProperty(A, 'active', { get: () => cur });
    A.ilyo = ilyo;

    /* ---------- Débogage déterministe ---------- */
    A.start = (id) => { const m = M.find((x) => x.id === id); if (m && !cur) start(m); return !!cur; };
    A.step = function (sec, o) {
      o = o || {}; let T = performance.now() / 1000;
      for (let t = 0; t < sec; t += 0.05) {
        T += 0.05;
        if (o.follow && cur && step() && step().kind === 'escort') { P.pos.x = ilyo.x + 1.5; P.pos.z = ilyo.z + 1.5; }
        A.update(0.05, T);
        if (L.active) F.update(0.05, T, { fire: false, cycle: false, slot: -1, drive: false, blocked: false });
        Z.update(0.05, T);
      }
    };
    A.state = () => cur ? { id: cur.m.id, i: cur.i, kind: step() && step().kind, s: Object.assign({}, cur.s) } : null;
    LY.actes = A;
    return A;
  };
})();
