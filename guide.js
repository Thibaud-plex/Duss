/* guide.js — Guide du hors-piste aux 3 Vallées : itinéraires, zones sécurisées, secteurs cités par les skieurs, fiches pratiques.
   Sources : les3vallees.com (fiches officielles), forums Camptocamp, Snow-fr et Skipass (messages de 2003 à 2005, à vérifier),
   refuges.info (refuges, sur la carte). Textes résumés et réécrits pour l'appli. */
(function () {
  'use strict';
  const G = {};

  // ------------------------------------------------------------------ Itinéraires (fiches officielles Les 3 Vallées)
  // spot : remontée dont on cherche le nom dans les données de la carte, pour montrer le départ (top = gare du haut)
  const ITI = [
    { n: 'Freeride Lab', v: 'Courchevel', zone: 'sec', lvl: 'facile', dep: 2700, dz: '300 à 1 000 m', ori: 'Nord',
      acc: 'Sommet de la Saulire (télécabine Saulire Express ou Pas du Lac), puis 20 à 30 minutes de montée à pied ou en peaux.',
      ter: 'Terrain ouvert et régulier, deux descentes possibles, vue sur le glacier de Gébroulaz. Zone sécurisée par les pisteurs : le meilleur endroit pour débuter.',
      spot: { kw: ['saulire'], end: 'top', label: 'Sommet de la Saulire' } },
    { n: 'Les Avals', v: 'Courchevel', zone: 'non', lvl: 'inter', dep: null, dz: '700 m', ori: 'Nord-est',
      acc: 'Secteur de Chanrossa / Roc Merlet. Le sommet des Pyramides est conseillé comme départ pour mieux s’orienter.',
      ter: 'Vallon sauvage loin de la foule, vue sur la Portetta et la Dent du Villard. Retour par un long chemin presque plat (environ 3 km) : garder de la vitesse.',
      spot: { kw: ['chanrossa'], end: 'top', label: 'Sommet de Chanrossa' } },
    { n: 'Couloirs de la Saulire', v: 'Courchevel', zone: 'non', lvl: 'expert', dep: 2700, dz: 'plus de 600 m', ori: 'Nord',
      acc: 'Depuis le sommet du téléphérique de la Saulire ; la descente revient à son pied.',
      ter: 'Enchaînement de couloirs de plus en plus techniques, 35 à 40°. Vite tracés après une chute de neige. Uniquement pour très bons skieurs, accompagnés d’un professionnel.',
      spot: { kw: ['saulire'], end: 'top', label: 'Sommet de la Saulire' } },
    { n: 'Le Raffort', v: 'Méribel', zone: 'non', lvl: 'expert', dep: 2300, dz: '1 000 m', ori: 'Est',
      acc: 'Descente vers le hameau du Raffort ; retour par la télécabine de l’Olympe (Brides-les-Bains).',
      ter: 'Haut ouvert, puis arbustes, fin en forêt. Ludique mais technique : demande une vraie maîtrise et une bonne forme physique.',
      spot: { kw: ['olympe'], end: 'line', label: 'Télécabine de l’Olympe (retour)' } },
    { n: 'La Grande Rosière', v: 'Méribel-Mottaret', zone: 'non', lvl: 'facile', dep: 2500, dz: '900 à 1 000 m', ori: 'Ouest',
      acc: 'Du haut de la télécabine du Pas du Lac 2 jusqu’au bas du Pas du Lac 1.',
      ter: 'Grandes pentes douces parsemées de végétation, en bordure de la réserve naturelle de Tuéda. Souvent encore de la neige vierge ; agréable tard en saison. Bon premier hors-piste non sécurisé.',
      spot: { kw: ['pas du lac'], end: 'top', label: 'Haut du Pas du Lac' } },
    { n: 'Retour Village (Brides-les-Bains)', v: 'Méribel', zone: 'non', lvl: 'expert', dep: null, dz: '1 200 m', ori: 'Nord',
      acc: 'Descente vers Brides-les-Bains : se renseigner sur place.',
      ter: 'Forêts et clairières, neige souvent technique, en conditions seulement une ou deux fois par saison. Demande un excellent sens de l’orientation.' },
    { n: 'Lac Noir', v: 'Les Menuires', zone: 'non', lvl: 'inter', dep: 2800, dz: '800 m', ori: 'Nord-est',
      acc: 'Départ vers 2 800 m dans le secteur de la Masse : se renseigner auprès des pisteurs.',
      ter: 'Terrain de jeu freeride, passages ludiques, panorama sur les Alpes. Conseil officiel : repérer les lignes au premier passage, skier au second.' },
    { n: 'Les Yvoses', v: 'Les Menuires', zone: 'non', lvl: 'inter', dep: null, dz: '1 000 m', ori: 'Nord puis est',
      acc: 'Se renseigner auprès des pisteurs des Menuires.',
      ter: 'Descente continue et ouverte dans un vallon sauvage, vue sur Val Thorens. Bien repérer la sortie avant de s’engager.' },
    { n: 'Les Grandes Combes', v: 'Saint-Martin-de-Belleville', zone: 'non', lvl: 'facile', dep: 2300, dz: '900 m', ori: 'Ouest',
      acc: 'Secteur de Saint-Martin : se renseigner sur place.',
      ter: 'Terrain facile et ouvert, passe près des Montagnettes (petits chalets d’alpage), large vue sur la vallée des Belleville.' },
    { n: 'Lac du Lou', v: 'Val Thorens', zone: 'non', lvl: 'var', dep: 3200, dz: '1 200 à 1 400 m', ori: 'Nord',
      acc: 'Sommet de la Cime Caron. Fin au télésiège du Plan de l’Eau.',
      ter: 'Itinéraire mythique, plusieurs variantes de facile à expert : choisir celle de son niveau. Grand vallon sans remontée ; refuge du Lac du Lou (repas, nuit) en chemin.',
      spot: { kw: ['caron'], end: 'top', label: 'Sommet de la Cime Caron' } },
    { n: 'Pierre Lory', v: 'Orelle', zone: 'non', lvl: 'inter', dep: 3240, dz: '850 m', ori: 'Nord puis ouest',
      acc: 'Secteur haut d’Orelle : se renseigner auprès des pisteurs.',
      ter: 'Descente sur un ancien glacier, neige froide souvent excellente, vue sur les glaciers. Demande une bonne technique de hors-piste.' }
  ];
  // Zones sécurisées (contrôlées par les pisteurs) pour progresser
  const SAFE = [
    { n: 'Freeride Lab', v: 'Courchevel', t: 'Deux descentes non damées mais sécurisées, depuis la Saulire après 20 min de montée.', spot: { kw: ['saulire'], end: 'top', label: 'Sommet de la Saulire' } },
    { n: 'Vertical Experience – Grand Couloir', v: 'Courchevel', t: 'Couloir raide sécurisé : 33° de moyenne, un passage vers 39°. Accès par la Saulire.', spot: { kw: ['saulire'], end: 'top', label: 'Sommet de la Saulire' } },
    { n: 'Vertical Experience – Ibex', v: 'Méribel-Mottaret', t: 'Couloir sécurisé à départ étroit, environ 600 m de long pour 300 m de dénivelé. Télésiège du Bouquetin.', spot: { kw: ['bouquetin'], end: 'top', label: 'Haut du télésiège du Bouquetin' } },
    { n: 'Vertical Experience – Saulire', v: 'Méribel', t: 'Couloir sécurisé d’environ 530 m (208 m de dénivelé), 30° de moyenne avec des passages à 37°. Accès par le Saulire Express.', spot: { kw: ['saulire'], end: 'top', label: 'Sommet de la Saulire' } },
    { n: 'Back to the Wild', v: 'Méribel-Mottaret', t: 'Deux descentes nord non damées et sécurisées : Bartavelle (noire, bosses) et Julie (rouge). Télésièges des Combes et du Roc de Tougne.', spot: { kw: ['roc de tougne', 'tougne'], end: 'top', label: 'Haut du Roc de Tougne' } }
  ];
  // Secteurs cités par des skieurs sur les forums (messages anciens : à vérifier sur place)
  const FORUM = [
    ['Combe des Avals', 'Courchevel', 'Accès par le télésiège du Roc Merlet ; finit par environ 3 km de plat.', 'Snow-fr, déc. 2004'],
    ['Col du Fruit', 'Méribel / Courchevel', 'Descentes possibles côté Méribel et côté Courchevel, près du Parc national.', 'Camptocamp, févr. 2003'],
    ['Glacier du Borgne', 'Méribel', 'Depuis le col du Borgne ; une montée à pied ou en peaux est souvent nécessaire.', 'Camptocamp 2003, Snow-fr 2004'],
    ['Mont Vallon', 'Méribel-Mottaret', 'Petite descente sous les pylônes de la télécabine, et le domaine du Mont Vallon.', 'Skipass, 2005'],
    ['Descentes vers Saint-Martin', 'Belleville', 'Depuis les Allamands (facile), Tougnète ou le Mont de la Challe.', 'Skipass, mai 2005'],
    ['Couloir du Gros Tougne', 'Belleville', 'Ligne raide et engagée.', 'Skipass, mai 2005'],
    ['Vallon des Encombres', 'Les Menuires', 'Depuis le haut de la Masse ; prévoir une voiture en bas ou une longue marche de retour.', 'Camptocamp 2003, Skipass 2005'],
    ['Pointe de la Gratte', 'Les Menuires', 'Accès par le téléski du Lac Noir ; sortie à repérer (vers le Bettex ?).', 'Snow-fr, déc. 2004'],
    ['Dou des Lanches', 'Courchevel / La Tania', 'Depuis le télésiège de la Loze jusqu’à La Tania.', 'Skipass, mai 2005'],
    ['Col du Rénod', 'Val Thorens / Orelle', 'Sous la pointe du Bouchet, descente vers Orelle d’environ 2 500 m.', 'Snow-fr, déc. 2004'],
    ['Combe sans nom, versants de la Cime Caron', 'Val Thorens', 'Hors-piste des deux côtés de la Cime Caron, dont une descente vers Orelle.', 'Camptocamp 2003, Snow-fr 2004'],
    ['Glaciers de Gébroulaz, Péclet, Chavière', 'Val Thorens / Méribel', 'Longues descentes glaciaires (Gébroulaz : environ 15 km vers Méribel ou Pralognan). Crevasses : uniquement avec un guide équipé.', 'Skipass, mai 2005']
  ];
  const SRC = [
    ['Les 3 Vallées – les plus beaux itinéraires hors-piste', 'https://www.les3vallees.com/fr/experiences/les-plus-beaux-itineraires-hors-piste'],
    ['Les 3 Vallées – zones sécurisées « Vertical Experience »', 'https://www.les3vallees.com/en/experiences/vertical-attitude-challenge-slopes-3-vallees'],
    ['Camptocamp – « Bon plan hors-piste à Méribel » (2003)', 'https://forum.camptocamp.org/t/bon-plan-hors-piste-a-meribel/6906'],
    ['Snow-fr – « Alpes : hors-pistes Trois Vallées » (2004)', 'https://www.snow-fr.com/t/alpes-hors-pistes-trois-vallees/4066'],
    ['Skipass – forum Savoie, hors-piste 3 Vallées (2005)', 'https://www.skipass.com/forums/enmontagne/stations_ski_france/savoie/sujet-51042.html'],
    ['Refuges.info – refuges et cabanes (sur la carte)', 'https://www.refuges.info/']
  ];

  // ------------------------------------------------------------------ Fiches pratiques
  const LV = { facile: ['Facile', '#1f6feb'], inter: ['Intermédiaire', '#e3261b'], expert: ['Expert', '#111'], var: ['Facile à expert', 'linear-gradient(90deg,#1f6feb 50%,#111 50%)'] };
  const RISK = [
    [1, 'Faible', '#ccff66', 'Manteau neigeux bien stabilisé. Un déclenchement reste possible, surtout par une forte surcharge (groupe) sur de rares pentes très raides.'],
    [2, 'Limité', '#ffff00', 'Stable sur la plupart des pentes, mais un déclenchement est possible par forte surcharge sur les pentes raides citées par le bulletin. Beaucoup d’accidents arrivent à ce niveau : on baisse la garde.'],
    [3, 'Marqué', '#ff9900', 'Un seul skieur peut déclencher une avalanche sur de nombreuses pentes raides citées. Niveau des accidents les plus fréquents : itinéraires prudents, pentes modérées, un par un.'],
    [4, 'Fort', '#ff0000', 'Déclenchement probable par un seul skieur sur la plupart des pentes raides, nombreuses avalanches spontanées. Hors-piste fortement déconseillé.'],
    [5, 'Très fort', '#990000', 'Nombreuses grandes avalanches spontanées, y compris en terrain peu raide. Pas de hors-piste.']
  ];
  const PROBS = [
    ['Neige fraîche', 'Pendant et juste après une chute (surtout au-delà de 20 à 30 cm). Danger partout dans les pentes raides. Attendre que ça se stabilise, en général quelques jours.'],
    ['Plaques à vent', 'Le vent dépose la neige en plaques sur les pentes sous le vent, derrière les crêtes et dans les combes. Neige qui sonne creux, aspect lisse ou mat, fissures qui partent des skis : demi-tour.'],
    ['Sous-couches fragiles', 'Une couche faible enfouie (givre, neige sans cohésion) peut céder des semaines plus tard. Signes : « whoum » (le manteau s’affaisse en faisant du bruit), avalanches à distance. Dangereux et difficile à repérer : prudence toute la saison quand le bulletin le cite.'],
    ['Neige mouillée', 'Redoux, pluie ou fort soleil de printemps : coulées et avalanches l’après-midi. Partir tôt, rentrer tôt, éviter les pentes au soleil quand on s’enfonce jusqu’aux chevilles.'],
    ['Avalanches de glissement', 'Tout le manteau glisse sur l’herbe ou la roche lisse. Des fissures en « bouche » annoncent le danger, sans heure précise : ne pas stationner dessous.']
  ];
  const LEX = [
    ['BERA', 'Bulletin d’estimation du risque d’avalanche, publié chaque jour par Météo-France pour chaque massif (ici : Vanoise).'],
    ['DVA', 'Détecteur de victimes d’avalanche (ARVA). Émet en permanence, passe en réception pour chercher.'],
    ['Plaque', 'Couche de neige soudée qui part d’un bloc en se cassant net. La plus dangereuse pour les skieurs.'],
    ['Corniche', 'Surplomb de neige au bord d’une crête, sous le vent. Peut casser sous le poids d’un skieur : rester loin du bord.'],
    ['Pente sous le vent', 'Versant opposé à celui d’où vient le vent : c’est là que la neige soufflée s’accumule.'],
    ['Îlot de sécurité', 'Endroit protégé (bosse, rocher, haut de crête) où l’on s’arrête et se regroupe, hors de la trajectoire d’une avalanche.'],
    ['Piège topographique', 'Relief qui aggrave une avalanche même petite : couloir, cuvette, ruisseau, barre rocheuse, lac gelé.'],
    ['Zone sécurisée', 'Secteur hors-piste contrôlé par les pisteurs (déclenchements préventifs, ouverture/fermeture). Hors de ces zones, rien n’est sécurisé.'],
    ['Purge / déclenchement préventif', 'Avalanche provoquée volontairement par les pisteurs (explosifs) : les secteurs concernés sont fermés, ne jamais y entrer.'],
    ['Jour blanc', 'Lumière plate, on ne voit plus le relief. Rester sur les pistes balisées.'],
    ['Peaux (de phoque)', 'Bandes collées sous les skis pour monter. Nécessaires pour certains départs.'],
    ['Whoum', 'Bruit sourd d’un manteau neigeux qui s’affaisse : signal d’alarme absolu, s’éloigner des pentes raides.'],
    ['Sondage', 'Recherche d’une victime ensevelie avec la sonde, en spirale autour du signal le plus fort.']
  ];

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const lvl = k => `<span class="lvl"><i style="background:${LV[k][1]}"></i>${LV[k][0]}</span>`;

  function itiCard(o, i, list) {
    return `<div class="card iti">
      <h3>${esc(o.n)}</h3>
      <div class="row-tags">${lvl(o.lvl)}<span class="tag ${o.zone === 'sec' ? 'sec' : 'nonsec'}">${o.zone === 'sec' ? 'Zone sécurisée' : 'Non sécurisé'}</span><span class="tag plain">${esc(o.v)}</span></div>
      <div class="facts"><div><b>${o.dep ? o.dep.toLocaleString('fr-FR') + ' m' : '—'}</b><span>départ</span></div><div><b>${esc(o.dz)}</b><span>dénivelé</span></div><div><b>${esc(o.ori)}</b><span>orientation</span></div></div>
      <p class="small"><b>Accès.</b> ${esc(o.acc)}</p><p class="small"><b>Terrain.</b> ${esc(o.ter)}</p>
      ${o.spot ? `<button class="btn secondary block" data-spot="${list}:${i}">Voir le départ sur la carte</button>` : ''}
    </div>`;
  }

  const SECTIONS = [
    ['debuter', 'Débuter'], ['itineraires', 'Itinéraires'], ['forums', 'Secteurs des forums'], ['bulletin', 'Lire le bulletin'],
    ['terrain', 'Sur le terrain'], ['materiel', 'Matériel'], ['avalanche', 'Avalanche : que faire'], ['froid', 'Froid, soleil'],
    ['regles', 'Règles, secours, assurance'], ['faune', 'Faune'], ['lexique', 'Lexique'], ['liens', 'Liens et sources']
  ];

  G.html = function () {
    const sec = (id, title, body, open) => `<details class="card gsec" id="g-${id}"${open ? ' open' : ''}><summary><h3>${esc(title)}</h3></summary><div class="gbody">${body}</div></details>`;
    return `<div class="gnav">${SECTIONS.map(([k, t]) => `<button class="fchip" data-g="${k}">${esc(t)}</button>`).join('')}</div>
    ${sec('debuter', 'Débuter en sécurité aux 3 Vallées', `
      <p>Le hors-piste n’est ni balisé, ni sécurisé, ni surveillé. Pour apprendre le terrain sans tout risquer, trois étapes :</p>
      <ol class="steps"><li><b>Les zones sécurisées</b> : du vrai hors-piste, contrôlé par les pisteurs.</li><li><b>Une sortie avec un guide ou un moniteur ESF</b> : il montre les accès, les sorties et les pièges du secteur. Pour découvrir les 3 Vallées, c’est le meilleur investissement.</li><li><b>Les itinéraires faciles</b> (Grande Rosière, Grandes Combes, variante facile du Lac du Lou), jamais seul, après lecture du bulletin.</li></ol>
      <p class="small">Certaines stations ont un <b>parc d’entraînement DVA</b> en accès libre : demande à l’office de tourisme. S’y entraîner en début de saison, c’est gagner de précieuses minutes le jour J.</p>
      ${SAFE.map((o, i) => `<div class="card mini-card"><b>${esc(o.n)}</b> <span class="tag sec">Sécurisé</span> <span class="tag plain">${esc(o.v)}</span><p class="small">${esc(o.t)}</p>${o.spot ? `<button class="btn secondary block" data-spot="safe:${i}">Voir sur la carte</button>` : ''}</div>`).join('')}`, true)}
    ${sec('itineraires', 'Les itinéraires classiques', `
      <p class="small">D’après les fiches officielles des 3 Vallées. Les niveaux sont ceux de l’office, pour un skieur habitué au hors-piste. Le bouton « Voir le départ » cherche la remontée sur la carte : c’est un repère, pas un tracé.</p>
      ${ITI.map((o, i) => itiCard(o, i, 'iti')).join('')}`, true)}
    ${sec('forums', 'Secteurs cités par les skieurs (forums)', `
      <p class="note">Ces infos viennent de discussions de 2003 à 2005 sur Camptocamp, Snow-fr et Skipass. Les remontées et les accès ont pu changer : <b>à vérifier sur place</b> auprès des pisteurs ou d’un guide.</p>
      ${FORUM.map(([n, v, t, s]) => `<div class="fitem"><b>${esc(n)}</b> <span class="muted small">· ${esc(v)}</span><p class="small">${esc(t)}</p><p class="muted small">Source : ${esc(s)}</p></div>`).join('')}
      <p class="small">Conseils qui reviennent dans ces discussions : partir avec un guide ou un moniteur de la vallée, le matin pour trouver la neige non tracée, et toujours avec DVA, pelle et sonde. Plusieurs skieurs signalent que la neige de Pâques est souvent moins bonne.</p>`)}
    ${sec('bulletin', 'Lire le bulletin avalanche', `
      <p>Le bulletin du massif de la <b>Vanoise</b> sort chaque jour vers 16 h pour le lendemain (Météo-France). Trois choses à retenir avant de partir :</p>
      <ol class="steps"><li><b>Le niveau de risque</b> (1 à 5), parfois différent selon l’altitude.</li><li><b>La rose des pentes</b> : les orientations et altitudes les plus dangereuses (à reporter dans Duss : menu › Avalanches).</li><li><b>Le type de problème</b> : il dit quoi surveiller sur le terrain.</li></ol>
      <div class="risk-list">${RISK.map(([n, t, c, d]) => `<div class="risk-row"><span class="rk" style="background:${c};color:${n >= 4 ? '#fff' : '#14202e'}">${n}</span><div><b>${t}</b><p class="small">${d}</p></div></div>`).join('')}</div>
      <h4>Les 5 problèmes types</h4>${PROBS.map(([t, d]) => `<p class="small"><b>${t}.</b> ${d}</p>`).join('')}
      <p class="small">Les stations affichent aussi des <b>drapeaux</b> au départ des remontées : jaune pour un risque faible à limité, damier jaune et noir pour marqué à fort, noir pour très fort.</p>`)}
    ${sec('terrain', 'Sur le terrain : les bons réflexes', `
      <h4>Signes d’alerte : on fait demi-tour</h4>
      <ul class="small"><li>Avalanches récentes sur des pentes semblables.</li><li>« Whoum » ou fissures qui partent des skis.</li><li>Plus de 30 cm de neige fraîche, ou du vent fort ces dernières 48 h (voir le danger du jour dans Duss).</li><li>Redoux brutal ou pluie sur la neige.</li></ul>
      <h4>Choisir sa pente</h4>
      <ul class="small"><li>La plupart des avalanches partent entre <b>30 et 45°</b> : la carte des pentes de Duss les colore.</li><li>Éviter les <b>pièges</b> : couloirs, cuvettes, bas de pente encaissés, barres rocheuses en dessous, lacs gelés.</li><li>Une forêt claire ne protège pas ; une forêt dense aide un peu, sans plus.</li><li>Rester loin des <b>corniches</b>, en crête comme en dessous.</li></ul>
      <h4>En groupe</h4>
      <ul class="small"><li>Jamais seul, et toujours à vue les uns des autres.</li><li>Dans une pente raide : <b>un par un</b>, d’îlot de sécurité en îlot de sécurité.</li><li>Se regrouper hors de la trajectoire, jamais au pied de la pente ni au milieu.</li><li>Parler avant de partir : qui passe en premier, où on s’arrête, qui a le téléphone.</li><li>Garder une marge : la sortie du vallon et le retour aux pistes doivent être connus avant de s’engager.</li></ul>`)}
    ${sec('materiel', 'Matériel et test DVA', `
      <h4>Dans le sac, à chaque sortie</h4>
      <ul class="small"><li><b>DVA</b> porté sur soi (pas dans le sac), allumé en émission dès le départ, piles à plus de 50 %.</li><li><b>Pelle</b> métallique et <b>sonde</b> (240 cm ou plus).</li><li>Sac airbag si possible : il aide, il ne remplace rien.</li><li>Casque, masque et lunettes de soleil.</li><li>Téléphone chargé et batterie externe, gardés au chaud dans une poche intérieure (le froid vide les batteries).</li><li>Couverture de survie, petite trousse de secours, frontale.</li><li>Couche chaude de rechange, gants de rechange, eau et de quoi manger.</li><li>Forfait (et son assurance), carte d’identité.</li></ul>
      <h4>Test DVA au départ (2 minutes)</h4>
      <ol class="steps"><li>Une personne passe en <b>réception</b>.</li><li>Les autres passent devant elle un par un, à un mètre : chaque DVA doit être détecté.</li><li>Elle repasse en <b>émission</b> et un autre vérifie son appareil.</li><li>On part : tous en émission, sans exception.</li></ol>`)}
    ${sec('avalanche', 'Avalanche : que faire', `
      <p class="note red">Les 15 premières minutes comptent le plus : c’est le groupe qui sauve, pas l’hélicoptère.</p>
      <ol class="steps">
        <li><b>Observer</b> : suivre la victime des yeux, retenir le point où on l’a vue disparaître.</li>
        <li><b>Se protéger</b> : vérifier qu’une autre avalanche ne menace pas. Une personne coordonne.</li>
        <li><b>Alerter le 112</b> dès que possible, sans retarder la recherche (si on est plusieurs, l’un appelle pendant que les autres cherchent).</li>
        <li><b>Tous les DVA en réception</b> (sauf la victime), téléphones et radios écartés du DVA.</li>
        <li><b>Recherche du signal</b> : descendre depuis le point de disparition en balayant la zone, jusqu’au premier signal.</li>
        <li><b>Recherche rapprochée</b> : suivre la direction et la distance affichées, de plus en plus lentement.</li>
        <li><b>Recherche fine</b> : DVA au ras de la neige, chercher en croix la distance la plus courte.</li>
        <li><b>Sonder</b> en spirale autour de ce point, perpendiculaire à la pente, tous les 25 cm environ. Laisser la sonde plantée au contact.</li>
        <li><b>Pelleter</b> : commencer en aval, un peu plus loin que la profondeur, en se relayant. Dégager d’abord la tête et les voies respiratoires.</li>
        <li><b>Protéger du froid</b> (couverture de survie, vêtements secs), surveiller la respiration, attendre les secours.</li></ol>
      <p class="small">Si tu es pris : essaie de sortir sur le côté, débarrasse-toi des bâtons, nage pour rester en surface, et quand ça ralentit, protège ton visage avec un bras pour garder une poche d’air.</p>`)}
    ${sec('froid', 'Froid, soleil, santé', `
      <h4>Hypothermie</h4><p class="small">Frissons, gestes maladroits, propos confus, envie de dormir. Mettre à l’abri du vent, vêtements secs, couverture de survie, boisson chaude et sucrée si la personne est consciente (pas d’alcool). Si elle ne frissonne plus ou devient confuse : 112.</p>
      <h4>Gelures</h4><p class="small">Peau blanche ou grise, dure, insensible (nez, joues, doigts, orteils). Ne pas frotter ni masser avec de la neige. Réchauffer doucement (contact de la peau, eau tiède) seulement si on ne risque plus de regeler. Consulter.</p>
      <h4>Soleil et altitude</h4><p class="small">La neige renvoie presque tout le rayonnement : lunettes de catégorie 3 ou 4, crème haute protection, même par temps voilé. Boire régulièrement : on se déshydrate vite en altitude, sans avoir soif.</p>
      <h4>Batterie du téléphone</h4><p class="small">Le froid peut vider un téléphone en quelques minutes : le garder contre soi, activer l’économie de batterie de Duss, avoir une batterie externe.</p>`)}
    ${sec('regles', 'Règles, secours et assurance', `
      <ul class="small"><li>Le hors-piste est libre en France, mais à tes risques : rien n’est balisé ni contrôlé hors des zones sécurisées.</li><li><b>Respecter les fermetures</b> (panneaux, cordes, filets) : un secteur fermé l’est souvent pour des déclenchements préventifs à l’explosif.</li><li>Ne jamais skier au-dessus d’autres personnes, ni au-dessus d’une piste.</li></ul>
      <h4>Qui paie les secours ?</h4>
      <p class="small">Sur le <b>domaine skiable</b>, y compris le hors-piste accessible par les remontées, la commune peut facturer le secours. Exemple : à Courchevel, pour l’hiver 2025-2026, environ 1 090 € pour un secours hors-piste, plus 25 € de frais de gestion, et l’hélicoptère à 85 € la minute. Hors du domaine skiable, les secours publics en montagne restent gratuits.</p>
      <p class="small">L’assurance <b>Carré Neige</b>, vendue avec le forfait, couvre le hors-piste accessible depuis les remontées. Certaines cartes bancaires et assurances (club, licence, contrat sport) couvrent aussi les secours : vérifie les conditions avant la saison.</p>`)}
    ${sec('faune', 'Faune et flore', `
      <p class="small"><b>Tétras-lyre.</b> L’hiver, il reste enfoui dans un trou de neige en lisière de forêt. Chaque dérangement lui coûte une énergie qu’il ne peut pas reconstituer. En forêt claire, suivre les traces existantes, surtout tôt le matin et en fin de journée.</p>
      <p class="small"><b>Chamois et bouquetins.</b> Ne pas les approcher : une fuite dans la neige profonde peut les épuiser.</p>
      <p class="small"><b>Zones protégées.</b> Le Parc national de la Vanoise borde le domaine, et la réserve naturelle de Tuéda se trouve au pied du Mont Vallon (Méribel-Mottaret). Respecter les panneaux et les zones de quiétude.</p>
      <p class="small"><b>Jeunes arbres.</b> Sous la neige, les carres coupent les pousses : éviter les plantations et les forêts très jeunes.</p>`)}
    ${sec('lexique', 'Lexique', `<dl class="lex">${LEX.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`)}
    ${sec('liens', 'Liens utiles et sources', `
      <ul class="small links">
        <li><a href="https://meteofrance.com/meteo-montagne" target="_blank" rel="noopener">Météo-France montagne : bulletin avalanche</a></li>
        <li><a href="https://www.anena.org" target="_blank" rel="noopener">ANENA : comprendre et prévenir les avalanches</a></li>
        <li><a href="https://www.les3vallees.com/fr/" target="_blank" rel="noopener">Les 3 Vallées : site officiel</a></li>
        <li><a href="https://www.camptocamp.org" target="_blank" rel="noopener">Camptocamp : sorties récentes et topos</a></li>
        <li><a href="https://www.refuges.info" target="_blank" rel="noopener">Refuges.info : refuges et cabanes</a></li></ul>
      <h4>Sources de ce guide</h4>
      <ul class="small links">${SRC.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul>
      <p class="muted small">Textes résumés et réécrits pour Duss. Rien ne remplace l’avis d’un professionnel sur place.</p>`)}`;
  };

  // Cherche la remontée sur la carte et montre son départ
  async function goSpot(A, spot) {
    const lifts = A.state.data && A.state.data.lifts ? A.state.data.lifts.features : [];
    const hits = lifts.filter(f => spot.kw.some(k => norm(f.properties.name).includes(k)));
    if (!hits.length) { A.toast('Remontée introuvable dans les données de la carte. Demande l’accès aux pisteurs.', 5000); return; }
    A.openTab('carte');
    const map = A.state.map;
    if (spot.end === 'line') {
      const pts = hits.flatMap(f => f.geometry.coordinates);
      const b = pts.reduce((bb, p) => bb.extend(p), new maplibregl.LngLatBounds(pts[0], pts[0]));
      map.fitBounds(b, { padding: 80, duration: 900 });
      A.toast(spot.label, 3500);
      return;
    }
    const ends = hits.flatMap(f => { const c = f.geometry.coordinates; return [c[0], c[c.length - 1]]; });
    const z = await A.elevations(ends);
    let best = 0;
    z.forEach((v, i) => { if (Number.isFinite(v) && (!Number.isFinite(z[best]) || (spot.end === 'top' ? v > z[best] : v < z[best]))) best = i; });
    const pt = ends[best];
    map.flyTo({ center: pt, zoom: Math.max(map.getZoom(), 14), duration: 1000 });
    A.toast(spot.label + ' (repère, pas un tracé)', 3500);
    setTimeout(() => A.showPoint(pt), 1050);
  }

  G.render = function (body, A) {
    body.innerHTML = G.html();
    body.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
      const d = body.querySelector('#g-' + b.dataset.g); if (!d) return;
      d.open = true; body.scrollTop = Math.max(0, d.offsetTop - body.offsetTop - 8);
    });
    body.querySelectorAll('[data-spot]').forEach(b => b.onclick = () => {
      const [list, i] = b.dataset.spot.split(':');
      const o = (list === 'safe' ? SAFE : ITI)[+i];
      goSpot(A, o.spot);
    });
  };
  G._data = { ITI, SAFE, FORUM };
  window.G3V = G;
})();
