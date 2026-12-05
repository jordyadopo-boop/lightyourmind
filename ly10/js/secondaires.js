/* LY10 — Missions secondaires (étape 12 quinquies) : 30 missions écrites, en arcs de 3 à 5 par personnage récurrent,
   sur la Terre, l'Arche et LY10. Chaque arc terminé offre une récompense unique (véhicule, tenue ou arme). */
(function () {
  'use strict';
  const LY = window.LY;

  // véhicules uniques (variantes des modèles existants)
  Object.assign(LY.VEHICLES, {
    comete: Object.assign({}, LY.VEHICLES.sportive, { model: 'sportive', name: 'Comète · Rico', color: 0xff7a3c, accel: 19, maxSpeed: 62, grip: 12 }),
    braise: Object.assign({}, LY.VEHICLES.moto, { name: 'Braise · Exode', color: 0x8a2a1a, accent: 0xffd27a, accel: 17, maxSpeed: 54 }),
    eclat: Object.assign({}, LY.VEHICLES.volante, { model: 'volante', name: 'Éclat · Lumen', color: 0xc8782a, accent: 0xffd27a,
      flight: Object.assign({}, LY.VEHICLES.volante.flight, { accel: 21, maxSpeed: 74, turn: 1.75 }) })
  });

  LY.makeSecondaires = function (ctx) {
    const { scene, W, P, getMis, failles: F, zones: Z, getDrive, VS, enter } = ctx;
    const L = LY.ly10, AR = LY.arche, $ = (id) => document.getElementById(id);
    const mis = () => getMis();
    const done = (id) => { const m = mis(); return !!(m && m.done.includes(id)); };
    const pos = () => { const d = getDrive && getDrive(); return d && d.pos ? d.pos : P.pos; };
    const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const say = (w, l) => LY.game && LY.game.say(w, l);
    const toast = (t, s) => LY.game && LY.game.toast && LY.game.toast(t, s || 4);
    const sfx = (n) => LY.sfx && LY.sfx(n);
    const world = () => (L.active ? 'ly10' : P.ship ? 'arche' : 'terre');
    const S = {};

    /* ---------- Repères ---------- */
    const OZ = AR.spots.arrive.z + 5, NAV = { x: 11, z: OZ + 56 }, PORT = { x: 112, z: 50 };
    const npc = (id) => () => { const m = mis(); const n = m && m.npcs && m.npcs[id]; return n ? { x: n.x, z: n.z } : { x: 0, z: 0 }; };
    const AS = (k) => () => AR.spots[k];
    const pt = (x, z) => () => ({ x, z });
    const at = {
      mado: npc('mado'), rico: npc('rico'), ines: npc('ines'), vasco: npc('vasco'), sana: npc('sana'), teo: npc('teo'),
      kaira: () => F.kaira, orsa: () => Z.spots.orsa, ilyo: () => (LY.actes && LY.actes.ilyo) || Z.spots.ilyo
    };
    const ring = (q, n, r, kinds) => () => { const o = q(); return kinds.slice(0, n).map((k, j) => { const a = j * 2.1; return [k, o.x + Math.cos(a) * r, o.z + Math.sin(a) * r]; }); };
    const back = (w, who, name, line, time) => ({ kind: 'goto', world: w, at: at[who], r: 3.2, time, text: 'Reviens voir ' + name, done: line });

    /* ---------- Arcs ---------- */
    const LINES = [
      { id: 'mado', name: 'Mado', world: 'terre', req: null, prize: { kind: 'outfit', id: 'h_beret', name: 'Béret de la Terrasse' },
        intro: 'La terrasse de Mado' },
      { id: 'rico', name: 'Rico', world: 'terre', req: null, prize: { kind: 'car', id: 'comete', name: 'Comète · Rico (voiture)' }, intro: 'Le garage de Rico' },
      { id: 'ines', name: 'Inès', world: 'terre', req: 'proto', prize: { kind: 'car', id: 'braise', name: 'Braise · Exode (moto)' }, intro: 'Les routes d’Exode' },
      { id: 'vasco', name: 'Vasco', world: 'arche', req: 'depart', prize: { kind: 'car', id: 'eclat', name: 'Éclat · Lumen (voiture volante, sur le quai)' }, intro: 'Le pont de Vasco' },
      { id: 'sana', name: 'Sana', world: 'arche', req: 'depart', prize: { kind: 'outfit', id: 't_sana', name: 'Blouse de Sana' }, intro: 'L’infirmerie de Sana' },
      { id: 'teo', name: 'Teo', world: 'arche', req: 'depart', prize: { kind: 'bonus', id: 'regen', name: 'Cellule de Teo (énergie +30 %)' }, intro: 'Les machines de Teo' },
      { id: 'kaira', name: 'Kaïra', world: 'ly10', req: 'alerte', prize: { kind: 'bonus', id: 'dmg', name: 'Lame de sel (dégâts +15 %)' }, intro: 'Les chasses de Kaïra' },
      { id: 'orsa', name: 'Orsa', world: 'ly10', req: 'sel', prize: { kind: 'weapon', id: 'rafale', name: 'Rafale du désert (arme 5)' }, intro: 'Les porteurs d’Orsa' },
      { id: 'ilyo', name: 'Ilyo', world: 'ly10', req: 'echos', prize: { kind: 'outfit', id: 'w_echo', name: 'Montre d’Écho' }, intro: 'Les chants d’Ilyo' }
    ];
    const M = [
      /* ----- Mado · Terre ----- */
      { id: 's_mado1', line: 'mado', type: 'Livraison', title: 'Le Café Noir', rew: 180,
        intro: [['Mado', 'Le kiosquier de l’Est ne jure que par mon café. Il refroidit vite : une minute dix, pas plus.']],
        steps: [{ kind: 'goto', world: 'terre', at: pt(90, -45), r: 4, time: 70, text: 'Livre le café noir au kiosque de l’Est', done: 'Encore chaud. Le kiosquier sourit enfin.' },
          back('terre', 'mado', 'Mado', 'Mado : « Il a souri ? Alors il était bon. »')] },
      { id: 's_mado2', line: 'mado', type: 'Recherche', title: 'La Chaise Vide', rew: 220,
        intro: [['Mado', 'La vieille chaise de Kaïra a fini chez le brocanteur. Va la chercher, et fais-la retapisser.']],
        steps: [{ kind: 'goto', world: 'terre', at: pt(-90, -62), r: 4, text: 'Récupère la chaise chez le brocanteur', done: 'La chaise grince, mais elle tient.' },
          { kind: 'goto', world: 'terre', at: pt(-45, 40), r: 4, text: 'Fais-la retapisser chez l’artisan du parc', done: 'Velours bordeaux, comme avant.' },
          back('terre', 'mado', 'Mado', 'Mado : « Sa place. Personne ne s’y assoit. »')] },
      { id: 's_mado3', line: 'mado', type: 'Course', title: 'La Soirée de la Terrasse', rew: 300,
        intro: [['Mado', 'Ce soir, musique sur la terrasse ! Les musiciens attendent au Port. Ramène-les avant l’ouverture.']],
        steps: [{ kind: 'goto', world: 'terre', at: pt(98, 30), r: 5, time: 90, text: 'Va chercher les musiciens au Port', done: 'Trois musiciens et une contrebasse. Ça va être serré.' },
          back('terre', 'mado', 'Mado', 'Mado : « Pile à l’heure. Tiens, ce béret te va mieux qu’à moi. »', 90)] },
      /* ----- Rico · Terre ----- */
      { id: 's_rico1', line: 'rico', type: 'Course', title: 'Rodage', rew: 200,
        intro: [['Rico', 'J’ai refait un moteur. Fais-lui deux tours de ville, vite, que je l’entende chanter.']],
        steps: [{ kind: 'goto', world: 'terre', at: pt(0, 0), r: 5, time: 45, text: 'Passe par le centre-ville', done: 'Le moteur ronronne.' },
          { kind: 'goto', world: 'terre', at: pt(70, 20), r: 5, time: 45, text: 'File vers l’avenue Est', done: 'Pas un raté.' },
          back('terre', 'rico', 'Rico', 'Rico : « Tu l’entends ? Ça, c’est de la mécanique. »')] },
      { id: 's_rico2', line: 'rico', type: 'Livraison', title: 'Pièces Détachées', rew: 220,
        intro: [['Rico', 'Il me manque un carburateur et des pneus. La casse à l’ouest, le marchand de pneus à l’est.']],
        steps: [{ kind: 'goto', world: 'terre', at: pt(-40, -22), r: 4, text: 'Récupère un carburateur à la casse', done: 'Un peu rouillé. Rico fera avec.' },
          { kind: 'goto', world: 'terre', at: pt(62, -22), r: 4, text: 'Prends les pneus chez le marchand', done: 'Quatre pneus neufs, ça sent le caoutchouc.' },
          back('terre', 'rico', 'Rico', 'Rico : « Parfait. Maintenant, on peut vraiment bosser. »')] },
      { id: 's_rico3', line: 'rico', type: 'Course', title: 'Le Banc d’Essai', rew: 280,
        intro: [['Rico', 'Quatre points de passage, quarante secondes chacun. Si tu tiens, je te confie mon projet secret.']],
        steps: [{ kind: 'goto', world: 'terre', at: pt(98, -22), r: 5, time: 40, text: 'Point 1 · quartier Est', done: 'Point 1 !' },
          { kind: 'goto', world: 'terre', at: pt(40, 38), r: 5, time: 40, text: 'Point 2 · bord de mer', done: 'Point 2 !' },
          { kind: 'goto', world: 'terre', at: pt(-60, 22), r: 5, time: 40, text: 'Point 3 · quartier Ouest', done: 'Point 3 !' },
          { kind: 'goto', world: 'terre', at: pt(20, -2), r: 5, time: 40, text: 'Point 4 · centre', done: 'Dernier point !' },
          back('terre', 'rico', 'Rico', 'Rico : « Tu as les mains qu’il faut. Bientôt, la Comète. »')] },
      { id: 's_rico4', line: 'rico', type: 'Livraison', title: 'La Comète', rew: 350,
        intro: [['Rico', 'La Comète est presque prête. Il manque la peinture spéciale, au Port. Elle sèche vite : file !']],
        steps: [{ kind: 'goto', world: 'terre', at: pt(116, 40), r: 5, text: 'Va chercher la peinture spéciale au Port', done: 'Le pot est tiède. Le chrono démarre.' },
          back('terre', 'rico', 'Rico', 'Rico : « Orange braise. Elle est à toi, la Comète. Prends soin d’elle. »', 75)] },
      /* ----- Inès · Terre ----- */
      { id: 's_ines1', line: 'ines', type: 'Exploration', title: 'Le Phare Muet', rew: 260,
        intro: [['Inès', 'Le vieux phare s’est éteint. Nos pilotes s’en servent pour rentrer. Rallume-le pour moi.']],
        steps: [{ kind: 'goto', world: 'terre', at: pt(23, 100), r: 6, text: 'Rejoins le phare, au nord', done: 'La lanterne est poussiéreuse.' },
          { kind: 'hold', world: 'terre', at: pt(23, 100), r: 6, time: 5, text: 'Reste près de la lanterne pendant l’allumage', done: 'Le faisceau balaie la mer.' },
          back('terre', 'ines', 'Inès', 'Inès : « Je le vois d’ici. Merci. »')] },
      { id: 's_ines2', line: 'ines', type: 'Livraison', title: 'Les Caisses d’Exode', rew: 280,
        intro: [['Inès', 'Une caisse de pièces attend au dépôt sud-ouest. Elle doit être au hangar avant la relève.']],
        steps: [{ kind: 'goto', world: 'terre', at: pt(-90, -90), r: 5, time: 80, text: 'Prends la caisse au dépôt sud-ouest', done: 'Caisse chargée.' },
          { kind: 'goto', world: 'terre', at: pt(92, 40), r: 5, time: 80, text: 'Livre-la au hangar d’Exode', done: 'Livrée avant la relève.' },
          back('terre', 'ines', 'Inès', 'Inès : « Tu conduis comme une pilote. »')] },
      { id: 's_ines3', line: 'ines', type: 'Course', title: 'L’Exode Roule', rew: 340,
        intro: [['Inès', 'Une dernière épreuve : trois points, puis retour ici. Réussis, et la Braise est à toi.']],
        steps: [{ kind: 'goto', world: 'terre', at: pt(28, 25), r: 5, time: 50, text: 'Point 1 · front de mer', done: 'Point 1 !' },
          { kind: 'goto', world: 'terre', at: pt(-45, 40), r: 5, time: 50, text: 'Point 2 · parc', done: 'Point 2 !' },
          { kind: 'goto', world: 'terre', at: pt(98, -22), r: 5, time: 60, text: 'Point 3 · quartier Est', done: 'Point 3 !' },
          back('terre', 'ines', 'Inès', 'Inès : « La Braise t’attend sur le quai. Elle est à toi. »', 50)] },
      /* ----- Vasco · Arche ----- */
      { id: 's_vasco1', line: 'vasco', type: 'Exploration', title: 'Ronde de Nuit', rew: 260,
        intro: [['Vasco', 'Les capteurs clignotent sans raison. Fais une ronde : pont, machines, soute.']],
        steps: [{ kind: 'goto', world: 'arche', at: AS('bridge'), r: 3, text: 'Contrôle le pont', done: 'Pont : rien à signaler.' },
          { kind: 'goto', world: 'arche', at: AS('machines'), r: 3, text: 'Contrôle la salle des machines', done: 'Machines : un chat de bord. Mystère résolu ?' },
          { kind: 'goto', world: 'arche', at: AS('soute'), r: 3, text: 'Contrôle la soute', done: 'Soute : les caisses sont en place.' },
          back('arche', 'vasco', 'Vasco', 'Vasco : « Un chat ? Personne n’a embarqué de chat… »')] },
      { id: 's_vasco2', line: 'vasco', type: 'Livraison', title: 'Le Message de la Terre', rew: 300,
        intro: [['Vasco', 'J’ai connu une Mado, il y a très longtemps. Porte-lui ce message. Et rapporte sa réponse.']],
        steps: [{ kind: 'goto', world: 'terre', at: at.mado, r: 3, text: 'Porte le message de Vasco à Mado, sur Terre', done: 'Mado : « Vasco ? Ce vieux fou est toujours vivant ? »' },
          back('arche', 'vasco', 'Vasco', 'Vasco : « Elle a ri ? Alors tout va bien. »')] },
      { id: 's_vasco3', line: 'vasco', type: 'Course', title: 'Pilote d’Essai', rew: 360,
        intro: [['Vasco', 'Je cherche un pilote pour l’Éclat. Montre-moi tes réflexes : cœur, carré, pont. Vite.']],
        steps: [{ kind: 'goto', world: 'arche', at: AS('core'), r: 3, time: 40, text: 'Touche la console du cœur', done: 'Cœur !' },
          { kind: 'goto', world: 'arche', at: AS('carre'), r: 3, time: 30, text: 'Touche la console du carré', done: 'Carré !' },
          { kind: 'goto', world: 'arche', at: AS('bridge'), r: 3, time: 35, text: 'Touche la console du pont', done: 'Pont !' },
          back('arche', 'vasco', 'Vasco', 'Vasco : « L’Éclat t’attend sur le quai, sur Terre. Fais-la voler. »')] },
      /* ----- Sana · Arche ----- */
      { id: 's_sana1', line: 'sana', type: 'Cueillette', title: 'Herbier', rew: 260,
        intro: [['Sana', 'Il me faut de la menthe du jardin… et de la sauge de la Terre, introuvable ici.']],
        steps: [{ kind: 'goto', world: 'arche', at: AS('jardin'), r: 3, text: 'Cueille la menthe du jardin', done: 'Menthe cueillie.' },
          { kind: 'goto', world: 'terre', at: pt(-45, 40), r: 4, text: 'Cueille de la sauge au parc, sur Terre', done: 'La sauge sent le soleil.' },
          back('arche', 'sana', 'Sana', 'Sana : « Parfait. Une tisane pour tout l’équipage. »')] },
      { id: 's_sana2', line: 'sana', type: 'Prélèvement', title: 'Sel Rouge', rew: 320,
        intro: [['Sana', 'Le sel de LY10 soigne les brûlures, paraît-il. Rapporte-m’en un échantillon.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.race[2], r: 5, text: 'Prélève du sel rouge sur LY10', done: 'Le sel est tiède dans la fiole.' },
          back('arche', 'sana', 'Sana', 'Sana : « Fascinant. Il cicatrise en quelques minutes. »')] },
      { id: 's_sana3', line: 'sana', type: 'Urgence', title: 'Fièvre à Bord', rew: 360,
        intro: [['Sana', 'Un mécano a de la fièvre ! Prends la trousse au carré, puis cours aux machines.']],
        steps: [{ kind: 'goto', world: 'arche', at: AS('carre'), r: 3, time: 30, text: 'Prends la trousse au carré', done: 'Trousse en main.' },
          { kind: 'goto', world: 'arche', at: AS('machines'), r: 3, time: 35, text: 'Soigne le mécano aux machines', done: 'La fièvre tombe.' },
          back('arche', 'sana', 'Sana', 'Sana : « Tu as sauvé quelqu’un. Garde cette blouse : tu fais partie de l’équipe. »', 35)] },
      /* ----- Teo · Arche ----- */
      { id: 's_teo1', line: 'teo', type: 'Réparation', title: 'Câbles Grillés', rew: 260,
        intro: [['Teo', 'Ça sent le plastique brûlé. Vérifie les câbles des machines et de la soute.']],
        steps: [{ kind: 'goto', world: 'arche', at: AS('machines'), r: 3, text: 'Vérifie les câbles des machines', done: 'Un câble noirci. Remplacé.' },
          { kind: 'goto', world: 'arche', at: AS('soute'), r: 3, text: 'Vérifie les câbles de la soute', done: 'Rongés… le chat de bord ?' },
          back('arche', 'teo', 'Teo', 'Teo : « Un chat ? Il va falloir lui trouver un nom. »')] },
      { id: 's_teo2', line: 'teo', type: 'Livraison', title: 'L’Injecteur de Rico', rew: 300,
        intro: [['Teo', 'Rico, sur Terre, a un injecteur qui ferait mon bonheur. Va le chercher.']],
        steps: [{ kind: 'goto', world: 'terre', at: at.rico, r: 3, text: 'Récupère l’injecteur chez Rico, sur Terre', done: 'Rico : « Pour un vaisseau ? Prends, prends ! »' },
          back('arche', 'teo', 'Teo', 'Teo : « Il est magnifique. Rico est un artiste. »')] },
      { id: 's_teo3', line: 'teo', type: 'Défense', title: 'Surtension', rew: 380,
        intro: [['Teo', 'Le réacteur s’emballe ! Tiens les relais du cœur et des machines pendant que je purge.']],
        steps: [{ kind: 'hold', world: 'arche', at: AS('core'), r: 4, time: 8, text: 'Stabilise le relais du cœur', done: 'Le cœur se calme.' },
          { kind: 'hold', world: 'arche', at: AS('machines'), r: 4, time: 6, text: 'Stabilise le relais des machines', done: 'Les machines ronronnent.' },
          back('arche', 'teo', 'Teo', 'Teo : « Tiens, ma cellule d’énergie. Ton gantelet ne s’essoufflera plus. »')] },
      /* ----- Kaïra · LY10 ----- */
      { id: 's_kaira1', line: 'kaira', type: 'Combat', title: 'Patrouille du Sel', rew: 320,
        intro: [['Kaïra', 'Deux Veilleurs rôdent près du premier puits. On patrouille.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.race[0], r: 7, text: 'Rejoins le premier puits', done: 'Les voilà !' },
          { kind: 'kill', at: () => Z.race[0], text: 'Abats les Veilleurs', list: ring(() => Z.race[0], 2, 9, ['veilleur', 'veilleur']), done: 'Kaïra : « Propre. »' },
          back('ly10', 'kaira', 'Kaïra', 'Kaïra : « Tu progresses. »')] },
      { id: 's_kaira2', line: 'kaira', type: 'Combat', title: 'Nid de Brutes', rew: 380,
        intro: [['Kaïra', 'Une Brute a fait son nid à l’orée de la forêt. Déloge-la.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.path[1], r: 7, text: 'Rejoins l’orée de la forêt', done: 'Ça gronde entre les troncs.' },
          { kind: 'kill', at: () => Z.path[1], text: 'Détruis le nid', list: ring(() => Z.path[1], 3, 9, ['brute', 'veilleur', 'veilleur']), done: 'Le nid est vide.' },
          back('ly10', 'kaira', 'Kaïra', 'Kaïra : « Une Brute, à toi seul·e ? Respect. »')] },
      { id: 's_kaira3', line: 'kaira', type: 'Défense', title: 'Le Rempart', rew: 420,
        intro: [['Kaïra', 'Ils veulent passer la Faille. Tiens la position devant elle.']],
        steps: [{ kind: 'hold', world: 'ly10', at: () => F.faille.ly10, r: 8, time: 10, text: 'Tiens la position devant la Faille', foes: ring(() => F.faille.ly10, 3, 14, ['veilleur', 'veilleur', 'veilleur']), done: 'La Faille est restée fermée.' },
          back('ly10', 'kaira', 'Kaïra', 'Kaïra : « Aucun n’est passé. »')] },
      { id: 's_kaira4', line: 'kaira', type: 'Combat', title: 'La Lame de Sel', rew: 520,
        intro: [['Kaïra', 'Dernière chasse : la meute du geyser. Après ça, je te forge une lame de sel.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.geysers[0], r: 8, text: 'Rejoins le geyser de la meute', done: 'La meute te sent.' },
          { kind: 'kill', at: () => Z.geysers[0], text: 'Abats la meute du geyser', list: ring(() => Z.geysers[0], 4, 10, ['brute', 'brute', 'veilleur', 'veilleur']), done: 'La meute est dispersée.' },
          back('ly10', 'kaira', 'Kaïra', 'Kaïra : « Tiens. La Lame de sel. Elle mord plus fort que ton gantelet. »')] },
      /* ----- Orsa · LY10 ----- */
      { id: 's_orsa1', line: 'orsa', type: 'Course', title: 'Porteurs d’Eau', rew: 320,
        intro: [['Orsa', 'Deux outres à livrer aux puits, puis retour. Les lents boivent du sable.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.race[2], r: 5, time: 45, text: 'Livre la première outre', done: 'Première outre livrée.' },
          { kind: 'goto', world: 'ly10', at: () => Z.race[4], r: 5, time: 45, text: 'Livre la deuxième outre', done: 'Deuxième outre livrée.' },
          back('ly10', 'orsa', 'Orsa', 'Orsa : « Pas mal. Tu as encore de l’eau dans les jambes. »', 50)] },
      { id: 's_orsa2', line: 'orsa', type: 'Défense', title: 'Geyser Capricieux', rew: 380,
        intro: [['Orsa', 'Un geyser s’emballe. Reste près de lui le temps que je le bouche.']],
        steps: [{ kind: 'hold', world: 'ly10', at: () => Z.geysers[1], r: 7, time: 8, text: 'Garde le geyser capricieux', foes: ring(() => Z.geysers[1], 2, 13, ['veilleur', 'veilleur']), done: 'Le geyser se tait.' },
          back('ly10', 'orsa', 'Orsa', 'Orsa : « Bien. Le sel te respecte. »')] },
      { id: 's_orsa3', line: 'orsa', type: 'Combat', title: 'Tempête Rouge', rew: 460,
        intro: [['Orsa', 'La tempête amène des Veilleurs au dernier puits. Chasse-les, et je t’offre l’arme des porteurs.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.race[5], r: 7, text: 'Rejoins le dernier puits', done: 'Des silhouettes dans la tempête.' },
          { kind: 'kill', at: () => Z.race[5], text: 'Chasse les Veilleurs de la tempête', list: ring(() => Z.race[5], 4, 10, ['brute', 'veilleur', 'veilleur', 'veilleur']), done: 'La tempête retombe.' },
          back('ly10', 'orsa', 'Orsa', 'Orsa : « La Rafale du désert. Cinq éclats d’un coup. Fais-en bon usage. »')] },
      /* ----- Ilyo · LY10 ----- */
      { id: 's_ilyo1', line: 'ilyo', type: 'Exploration', title: 'Chants de Verre', rew: 320,
        intro: [['Ilyo', 'Trois troncs chantent faux. Va les écouter, et dis-moi.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.path[1], r: 5, text: 'Écoute le premier tronc', done: 'Une note grave.' },
          { kind: 'goto', world: 'ly10', at: () => Z.path[3], r: 5, text: 'Écoute le deuxième tronc', done: 'Une note brisée.' },
          { kind: 'goto', world: 'ly10', at: () => Z.path[5], r: 5, text: 'Écoute le troisième tronc', done: 'Une note qui pleure.' },
          back('ly10', 'ilyo', 'Ilyo', 'Ilyo : « Ils ont peur. Quelque chose les ronge. »')] },
      { id: 's_ilyo2', line: 'ilyo', type: 'Défense', title: 'Racines Blessées', rew: 380,
        intro: [['Ilyo', 'Les Veilleurs grattent les racines de l’Arbre-Écho. Protège-les le temps que je chante.']],
        steps: [{ kind: 'hold', world: 'ly10', at: () => ({ x: Z.echo.x + 6, z: Z.echo.z + 6 }), r: 7, time: 8, text: 'Protège les racines de l’Arbre-Écho', foes: ring(() => Z.echo, 3, 14, ['veilleur', 'veilleur', 'veilleur']), done: 'Les racines se referment.' },
          back('ly10', 'ilyo', 'Ilyo', 'Ilyo : « L’Arbre respire. »')] },
      { id: 's_ilyo3', line: 'ilyo', type: 'Livraison', title: 'Lettre pour la Terre', rew: 400,
        intro: [['Ilyo', 'J’ai écrit une lettre pour quelqu’un de ta Terre. Une dame qui tient une terrasse, paraît-il.']],
        steps: [{ kind: 'goto', world: 'terre', at: at.mado, r: 3, text: 'Porte la lettre d’Ilyo à Mado, sur Terre', done: 'Mado : « Un garçon des arbres qui m’écrit ? Dis-lui que je lui garde une table. »' },
          back('ly10', 'ilyo', 'Ilyo', 'Ilyo : « Une table, rien qu’à moi ? »')] },
      { id: 's_ilyo4', line: 'ilyo', type: 'Combat', title: 'Le Silence des Troncs', rew: 480,
        intro: [['Ilyo', 'Ce qui ronge la forêt est là, au fond. Chasse-le, et l’Arbre te fera un cadeau.']],
        steps: [{ kind: 'goto', world: 'ly10', at: () => Z.path[4], r: 7, text: 'Descends au fond de la forêt', done: 'Ça craque entre les troncs.' },
          { kind: 'kill', at: () => Z.path[4], text: 'Chasse les rongeurs de silice', list: ring(() => Z.path[4], 4, 10, ['brute', 'brute', 'veilleur', 'veilleur']), done: 'La forêt se remet à chanter.' },
          back('ly10', 'ilyo', 'Ilyo', 'Ilyo : « L’Arbre a fait battre cette montre. Elle sonne quand il chante. »')] }
    ];
    S.MISSIONS = M; S.LINES = LINES;
    const LB = {}; for (const l of LINES) LB[l.id] = l;
    const ofLine = (lid) => M.filter((m) => m.line === lid);
    const lineDone = (lid) => ofLine(lid).every((m) => done(m.id));
    const nextOf = (lid) => { const l = LB[lid]; if (l.req && !done(l.req)) return null; return ofLine(lid).find((m) => !done(m.id)) || null; };

    /* ---------- État & HUD ---------- */
    let cur = null, lines = [], lineT = 0, bannerT = 0;
    const fight = (s) => !!(s && (s.kind === 'kill' || (s.kind === 'hold' && s.foes)));
    const step = () => cur && cur.m.steps[cur.i];
    const otherBusy = () => { const m = mis(); return !!((m && m.active) || (LY.actes && LY.actes.active) || F.M.active || (LY.activites && LY.activites.active)); };
    function queue(ls) { lines = lines.concat(ls); }
    function banner(k, t, win) {
      const b = $('misBanner'); if (!b) return; b.querySelector('i').textContent = k; b.querySelector('b').textContent = t;
      b.classList.toggle('fail', !win); b.classList.add('on'); bannerT = 3.4;
    }
    const beacon = (parent) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); b.visible = false; parent.add(b); return b; };
    const bL = beacon(L.group), bT = beacon(scene);

    /* ---------- Déroulé ---------- */
    const tag = (m) => { const all = ofLine(m.line); return 'Secondaire · ' + LB[m.line].name + ' ' + (all.indexOf(m) + 1) + '/' + all.length; };
    function start(m) {
      cur = { m, i: -1, t: 0 }; queue(m.intro); sfx('ui');
      banner(tag(m) + ' · ' + m.type, m.title, true); next();
    }
    function next() {
      const prev = step(); if (prev && prev.done) queue([prev.done.includes(' : « ') ? prev.done.split(' : ') : ['Mission', prev.done]]);
      cur.i++; const s = step(); cur.s = { t: 0, left: 0, prog: 0, spawned: false };
      if (!s) { finish(); return; }
      if (s.kind === 'kill') for (const [k, x, z] of s.list()) spawnE(k, x, z);
    }
    function spawnE(kind, x, z) {
      const e = F.spawn(kind, x, z); if (!e) return; cur.s.left++;
      const tok = cur; e.onDie = () => { if (cur === tok) cur.s.left--; };
    }
    function finish() {
      const m = cur.m, g = mis(), w = LB[m.line].world;
      if (g) { if (!g.done.includes(m.id)) g.done.push(m.id); g.pay(m.rew); g.save(); } if (LY.prog) LY.prog.gain(m.rew, w);
      banner('Mission accomplie', m.title + ' · +' + m.rew + ' ₡', true); sfx('win');
      cleanup(); cur = null;
      if (lineDone(m.line)) grant(LB[m.line], true);
    }
    function cleanup() { if (fight(step()) || (cur && cur.s && cur.s.left > 0)) F.clear(); }
    function fail(why) {
      if (!cur) return;
      banner('Mission échouée', why, false); sfx('fail'); cleanup(); cur = null;
      toast('Retourne voir le personnage pour réessayer.', 4);
    }
    S.fail = fail;
    const prevRespawn = F.onRespawn;
    F.onRespawn = () => { if (prevRespawn) prevRespawn(); if (fight(step())) fail('Tu es tombé·e au combat.'); };

    /* ---------- Récompenses uniques ---------- */
    const CARS = { comete: () => ({ x: W.garage.x1 + 4, z: W.garage.z1 + 4.5, yaw: Math.PI / 2 }), braise: () => ({ x: 106, z: 47, yaw: -Math.PI / 2 }), eclat: () => ({ x: 91, z: 52, yaw: -Math.PI / 2 }) };
    const cars = {};
    function spawnCar(id) {
      if (cars[id] || !VS) return; const p = CARS[id](); const v = VS.add(id, p.x, 0.16, p.z, p.yaw); cars[id] = v;
      W.interactions.push({ get x() { return v.pos.x; }, get z() { return v.pos.z; }, get y() { return v.pos.y; }, r: v.spec.kind === 'bike' ? 2 : 3,
        label: 'Monter — ' + v.spec.name, act: () => enter && enter(v) });
      if (LY.prog && LY.prog.apply) LY.prog.apply();
    }
    function grant(l, fresh) {
      const p = l.prize;
      if (p.kind === 'car') spawnCar(p.id);
      else if (p.kind === 'outfit' && LY.outfit) { if (!LY.outfit.state.owned[p.id]) { LY.outfit.state.owned[p.id] = { stolen: false }; LY.outfit.flag('sec_' + p.id, true); } }
      else if (p.kind === 'weapon' && LY.prog && LY.prog.grant) LY.prog.grant(p.id);
      else if (p.kind === 'bonus' && LY.prog && LY.prog.apply) LY.prog.apply();
      if (fresh) { toast('Récompense unique : ' + p.name, 6); sfx('ring'); }
    }
    S.restore = () => { for (const l of LINES) if (lineDone(l.id)) grant(l, false); };
    S.bonus = (k) => k === 'dmg' ? (lineDone('kaira') ? 1.15 : 1) : k === 'regen' ? (lineDone('teo') ? 1.3 : 1) : 1;
    S.cars = () => Object.values(cars);
    S.prize = (lid) => LB[lid].prize;
    S.lineDone = lineDone;
    S.progress = (lid) => ({ n: ofLine(lid).filter((m) => done(m.id)).length, of: ofLine(lid).length, open: !LB[lid].req || done(LB[lid].req) });

    /* ---------- Donneurs ---------- */
    const relevant = (lid) => !!(cur && cur.m.line === lid) || !!nextOf(lid);
    S.label = function (lid) {
      const l = LB[lid], m = nextOf(lid);
      if (cur && cur.m.line === lid) return l.name + ' — ' + cur.m.title + ' (en cours)';
      return m ? '◆ ' + l.name + ' — ' + m.title + ' (secondaire)' : l.name;
    };
    S.talk = function (lid) {
      const l = LB[lid], m = nextOf(lid);
      if (cur) { const s = step(); say(l.name, cur.m.line === lid ? (s ? s.text + '.' : '…') : 'Tu as déjà fort à faire. Reviens après.'); return; }
      if (!m) return;
      if (otherBusy()) { say(l.name, 'Termine d’abord ta mission en cours, on verra après.'); return; }
      start(m);
    };
    const W_OF = { terre: () => !L.active && !P.ship && !P.room, arche: () => !!P.ship && !L.active, ly10: () => L.active };
    const OFF = { terre: [1.6, 0.8], arche: [1.4, 0.9], ly10: [1.6, -0.8] };
    for (const l of LINES) {
      const o = OFF[l.world], wh = W_OF[l.world], base = at[l.id];
      const it = { get x() { return relevant(l.id) ? base().x + o[0] : 1e6; }, get z() { return base().z + o[1]; }, y: l.world === 'arche' ? 0.01 : 0, r: 2.2,
        when: wh, get label() { return S.label(l.id); }, act: () => S.talk(l.id) };
      if (l.world === 'arche') it.inside = true;
      W.interactions.push(it);
    }

    /* ---------- Itinéraire entre mondes ---------- */
    function route(want, w) {
      if (w === 'arche') return { t: NAV, i: 'Prends la navette vers la Terre' };
      if (w === 'ly10') return { t: F.faille.ly10, i: 'Repasse la Faille' };
      return want === 'arche' ? { t: PORT, i: 'Embarque au Port pour l’Arche' } : { t: F.faille.terre, i: 'Passe la Faille du Port' };
    }

    /* ---------- Mise à jour ---------- */
    S.update = function (dt, T) {
      if (lines.length && (lineT -= dt) <= 0) { const [w, l] = lines.shift(); say(w, l); lineT = 4.8; }
      if (bannerT > 0 && (bannerT -= dt) <= 0 && !(LY.actes && LY.actes.active)) { const b = $('misBanner'); if (b) b.classList.remove('on'); }
      bL.visible = bT.visible = false;
      if (!cur) return;
      const s = step(), w = world(); cur.t += dt; const c = cur.s; c.t += dt;
      if (fight(s) && w !== 'ly10') { fail('Tu as quitté LY10.'); return; }
      let info = '', time = '', bar = 0, target = null;
      if (s.time && s.kind === 'goto') { // chrono (pour « hold », time = durée à tenir)
        const left = s.time - c.t; time = Math.floor(Math.max(0, left) / 60) + ':' + String(Math.max(0, Math.floor(left % 60))).padStart(2, '0');
        if (left <= 0) { fail('Trop tard !'); return; }
        bar = 1 - left / s.time;
      }
      if (s.kind === 'goto') {
        const a = s.at();
        if (s.world === w) { target = a; if (dist(pos(), a) < s.r) { next(); return; } info = Math.round(dist(pos(), a)) + ' m'; }
        else { const r = route(s.world, w); target = r.t; info = r.i; }
      } else if (s.kind === 'kill') {
        if (c.left <= 0) { next(); return; }
        target = s.at(); info = 'Restants : ' + c.left; bar = 0;
      } else if (s.kind === 'hold') {
        const a = s.at();
        if (s.world !== w) { const r = route(s.world, w); target = r.t; info = r.i; }
        else {
          target = a;
          if (s.foes && !c.spawned) { c.spawned = true; for (const [k, x, z] of s.foes()) spawnE(k, x, z); }
          const inside = dist(pos(), a) < s.r;
          c.prog = inside ? c.prog + dt : Math.max(0, c.prog - dt * 0.5);
          if (c.prog >= s.time) { next(); return; }
          info = inside ? 'Progression ' + Math.floor(c.prog / s.time * 100) + ' %' + (c.left > 0 ? ' · ' + c.left + ' ennemi' + (c.left > 1 ? 's' : '') : '') : 'Reviens dans le cercle · ' + Math.round(dist(pos(), a)) + ' m';
          bar = c.prog / s.time;
        }
      }
      cur.target = target; cur.world = w;
      if (target) {
        const b = w === 'ly10' ? bL : bT; b.visible = true;
        if (w === 'arche') { b.scale.y = 0.08; b.position.set(target.x, 1.6, target.z); } else { b.scale.y = 1; b.position.set(target.x, 20, target.z); }
        b.material.opacity = 0.22 + Math.sin(T * 4) * 0.08;
      }
      $('mis').classList.add('on');
      $('misType').textContent = tag(cur.m) + ' · ' + cur.m.type + ' · ' + cur.m.rew + ' ₡'; $('misTitle').textContent = cur.m.title;
      $('misObj').textContent = s.text; $('misInfo').textContent = info;
      const tm = $('misTime'); tm.textContent = time; tm.classList.toggle('low', !!time && s.time - c.t < 10);
      $('misBar').style.width = Math.round(Math.min(1, bar) * 100) + '%';
    };

    S.marks = function () {
      const out = [], w = world();
      if (cur) { if (cur.target && cur.world === w) out.push({ x: cur.target.x, z: cur.target.z, col: '#ffb347', lbl: '!', edge: true }); return out; }
      if (otherBusy()) return out;
      for (const l of LINES) if (l.world === w && nextOf(l.id)) { const p = at[l.id](); out.push({ x: p.x, z: p.z, col: '#ffb347', lbl: '◆' }); }
      return out;
    };
    S.busy = () => fight(step());
    S.gloveText = () => { const s = step(); return s && fight(s) && cur.s.left > 0 ? 'Secondaire · ' + cur.s.left + ' ennemi' + (cur.s.left > 1 ? 's' : '') : ''; };
    Object.defineProperty(S, 'active', { get: () => cur });

    /* ---------- Débogage déterministe ---------- */
    S.start = (id) => { const m = M.find((x) => x.id === id); if (m && !cur) start(m); return !!cur; };
    S.step = function (sec) {
      let T = performance.now() / 1000;
      for (let t = 0; t < sec; t += 0.05) {
        T += 0.05; S.update(0.05, T);
        if (L.active) F.update(0.05, T, { fire: false, cycle: false, slot: -1, drive: false, blocked: false });
      }
    };
    S.state = () => cur ? { id: cur.m.id, i: cur.i, kind: step() && step().kind, s: Object.assign({}, cur.s) } : null;
    S.restore();
    LY.secondaires = S;
    return S;
  };
})();
