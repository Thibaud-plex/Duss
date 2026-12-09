# Duss : installation

Application web pour le hors-piste aux 3 Vallées : carte en relief en 2D et 3D, pentes dangereuses, pistes et remontées, itinéraires hors-piste, météo sur 5 heures, alertes, forfaits et partage de position.

## 1. La mettre en ligne (GitHub Pages, environ 5 minutes)

1. Sur github.com, crée un nouveau dépôt, par exemple `3v-securite`, en **public**.
2. Ouvre le dépôt, clique sur **Add file › Upload files** et glisse **tout le contenu** du dossier dézippé. Il faut glisser les fichiers et les dossiers `vendor` et `icons`, pas le dossier parent.
3. Clique sur **Commit changes**.
4. Va dans **Settings › Pages**. Dans « Branch », choisis `main` et `/ (root)`, puis clique sur **Save**.
5. Après une minute environ, l'adresse s'affiche, de la forme `https://<ton-compte>.github.io/3v-securite/`.

L'adresse doit commencer par **https** : le GPS et le mode hors-ligne ne fonctionnent pas sans.

### Les pistes et remontées (à faire une fois)

Les pistes, remontées, sommets et itinéraires sont maintenant enregistrés dans des fichiers du dossier `data/`. L'appli n'a plus à les demander à OpenStreetMap à chaque lancement : ils s'affichent presque tout de suite.

Ces fichiers sont créés par GitHub lui-même :

1. Envoie aussi le dossier `.github` et le dossier `tools`. Sur ordinateur, active l'affichage des fichiers cachés pour voir `.github`.
2. Dans le dépôt, va dans **Settings › Actions › General**. En bas, dans « Workflow permissions », choisis **Read and write permissions**, puis clique sur **Save**.
3. Va dans l'onglet **Actions**, choisis **Mise à jour des pistes**, puis clique sur **Run workflow**.
4. Après 1 à 3 minutes, un dossier `data` apparaît dans le dépôt. La mise à jour se refait ensuite toute seule le 1er de chaque mois.

Tant que le dossier `data` n'existe pas, l'appli utilise l'ancienne méthode, plus lente : elle interroge OpenStreetMap directement.

**Si l'action échoue** (croix rouge, message « Aucun serveur OpenStreetMap n'a répondu ») : les serveurs publics d'OpenStreetMap refusent parfois les demandes venant de GitHub. Relance-la plus tard, ou bien :
1. ouvre cette adresse (le site overpass turbo, avec la demande déjà écrite), clique sur **Exécuter**, attends que la carte se remplisse, puis **Exporter › données brutes de OSM › télécharger** :
   https://overpass-turbo.eu/?Q=%5Bout%3Ajson%5D%5Btimeout%3A90%5D%3B(way%5B%22piste%3Atype%22%3D%22downhill%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3Bway%5B%22aerialway%22%5D%5B%22aerialway%22!~%22zip_line%7Cpylon%7Cstation%7Cgoods%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3Bway%5B%22piste%3Atype%22%3D%22skitour%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3Bnode%5B%22natural%22%3D%22peak%22%5D%5B%22name%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3B)%3Bout%20tags%20geom%3B(nwr%5B%22natural%22%3D%22water%22%5D%5B%22name%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3Bnwr%5B%22tourism%22~%22%5E(alpine_hut%7Cwilderness_hut%7Cguest_house%7Chostel%7Cchalet%7Cviewpoint%7Cattraction)%24%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3Bnwr%5B%22amenity%22%3D%22shelter%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3Bnode%5B%22mountain_pass%22%3D%22yes%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3Bnode%5B%22natural%22%3D%22saddle%22%5D%5B%22name%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3Bnwr%5B%22natural%22%3D%22glacier%22%5D%5B%22name%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3Bnode%5B%22waterway%22%3D%22waterfall%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3Bnwr%5B%22historic%22%5D%5B%22name%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3Bnwr%5B%22amenity%22%3D%22place_of_worship%22%5D%5B%22name%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3Bnode%5B%22natural%22%3D%22cave_entrance%22%5D%5B%22name%22%5D(45.19%2C6.43%2C45.47%2C6.72)%3B)%3Bout%20tags%20center%3B
2. renomme le fichier téléchargé en `overpass.json` ;
3. envoie-le dans le dossier `tools` du dépôt (Add file › Upload files, en étant dans le dossier `tools`) ;
4. relance l'action : elle utilisera ce fichier au lieu d'interroger les serveurs.

**Refuges et cabanes (refuges.info)** : l'action les récupère toute seule. Si le journal de l'action affiche « refuges.info indisponible » :
1. ouvre cette adresse dans ton navigateur (un fichier s'affiche ou se télécharge) :
   https://www.refuges.info/api/bbox?bbox=6.43,45.19,6.72,45.47&type_points=cabane,refuge,gite&nb_points=all&detail=complet&format=geojson&format_texte=texte
2. enregistre-le sous le nom `refuges.json` (clic droit › Enregistrer sous) ;
3. envoie-le dans le dossier `tools` du dépôt, puis relance l'action.

Si tu préfères le faire sur ton PC, installe Node.js, puis lance `node tools/build-data.mjs` dans le dossier de l'appli. Envoie ensuite le dossier `data` créé.

## 2. L'installer sur l'iPhone de ton frère

1. Ouvre l'adresse dans **Safari**. Chrome sur iPhone ne permet pas l'installation.
2. Appuie sur le bouton **Partager** (le carré avec une flèche), puis sur **Sur l'écran d'accueil**.
3. L’icône « Duss » apparaît : elle s'ouvre en plein écran, comme une vraie appli.
4. Au premier lancement, accepte la **localisation** pour avoir la position GPS.
5. En wifi : bouton **Calques › Enregistrer la carte pour le hors-ligne**. La carte reste alors disponible sans réseau.

## 3. D'où viennent les données

| Fonction | Source |
|---|---|
| Fond « Relief » (couleurs d'altitude, ombrage, courbes de niveau), 3D, calcul des pentes | AWS Terrain Tiles, avec le module maplibre-contour pour les courbes |
| Fond « Topo » | OpenTopoMap |
| Plan IGN, photo aérienne, carte des pentes, traces hivernales | IGN (Géoplateforme) |
| Noms des sommets | OpenStreetMap |
| Pistes et remontées | OpenStreetMap, figées chaque mois dans `data/` |
| Itinéraires hors-piste et sorties récentes | Camptocamp (collaboratif) |
| Refuges, cabanes, gîtes (places, équipement, accès) | refuges.info, licence CC BY-SA, « © Les contributeurs de Refuges.info » |
| Guide du hors-piste (itinéraires, zones sécurisées) | fiches officielles Les 3 Vallées, résumées |
| Secteurs cités par les skieurs | forums Camptocamp, Snow-fr et Skipass (messages de 2003 à 2005, à vérifier sur place) |
| Météo (onglet par défaut) | widget gratuit de Snow-Forecast.com (le lien vers leur site doit rester visible) |
| Météo (onglet Météo-France), tuile météo et alertes de sécurité | Open-Meteo, modèle AROME de Météo-France |
| Risque avalanche | saisi à la main, ou automatique avec une clé gratuite Météo-France (Alertes › Réglage avancé) |
| Prix des forfaits | relevés le 19/11/2026 sur les sites des stations, à mettre à jour dans `app.js` (bloc `PRICES`) |

Si la carte des pentes de l'IGN ne répond pas, l'appli calcule elle-même les pentes à partir du relief.

## 4. Utilisation sur les pistes

- **Bandeau du haut** : le logo (ouvre le menu), le risque avalanche du jour (à saisir le matin) et la météo. La météo détaillée s'ouvre uniquement en touchant la prévision, en haut à droite.
- **Menu (logo)** : volet translucide à gauche avec Alertes, Avalanches, Forfaits et, tout en bas, SOS en rouge.
- **Toucher n'importe où sur la carte** affiche l'altitude, la pente et l'orientation à cet endroit.
- **Toucher une piste, une remontée ou un point orange** affiche sa fiche détaillée.
- **Barre du bas** : fond de carte (Relief, Topo = plan IGN + relief et courbes, Photo), **Filtres**, carte des pentes.
- **Coin bas droit de la carte** : 3D ou à plat, ta position, plein écran (le même bouton devient une croix pour en sortir).
- **Filtres** : choisir les secteurs, les couleurs de pistes, les types de remontées, les tracés hors-piste, la difficulté maximale des itinéraires (curseur), les points de repère (lacs, refuges, gîtes, abris, cols, points de vue, lieux notables), le nombre de sommets affichés (curseur) et l'opacité de la carte des pentes (curseur). Trois raccourcis : « Tout », « Épuré » et « Hors-piste ». Le bouton Filtres devient foncé quand une partie de la carte est masquée.
- **SOS** (en bas du menu) : appel au 112 et envoi de ta position.

### Les fonctions de sécurité

- **Carte du danger du jour** (menu › Avalanches) : coche les orientations noircies dans la « rose des pentes » du bulletin, et l'altitude indiquée. La carte colore en rouge les pentes de plus de 30° qui correspondent. Les pentes sous le vent des 2 derniers jours apparaissent en hachures orange (plaques à vent probables). Pour l'afficher ou la masquer : bouton Fond de carte › Danger du jour. Elle s'affiche aussi aux niveaux 2 et 3 du curseur. La saisie reste valable environ 24 h.
- **Pente en direct** : quand « Moi » est activé, un bandeau en bas à gauche donne la pente, l'orientation et l'altitude là où tu es. Il devient orange au-dessus de 30°, rouge au-dessus de 35°, et signale si tu es dans une zone du danger du jour. Il indique aussi le temps de jour restant, avec un rappel 1 h 30 avant le coucher du soleil.
- **Boussole** (petite boussole en haut à droite de la carte, qui tourne avec la carte) : une aiguille vers la remontée la plus proche (sa gare du bas) ou vers la station la plus proche, avec la distance et le dénivelé. C'est une direction à vol d'oiseau, pas un chemin à suivre.
- **Économie de batterie** : carte en 2D, moins de détails, écran assombri, GPS moins fréquent. Un point vert sur le logo indique qu'elle est activée.
- **Guide du hors-piste** (menu) : zones sécurisées pour débuter, 11 itinéraires classiques avec un bouton « Voir le départ sur la carte », secteurs cités sur les forums, lecture du bulletin, bons réflexes, matériel et test DVA, conduite à tenir en cas d'avalanche, froid, règles et coût des secours, faune, lexique et liens.
- **Refuges et cabanes** : touche un point sur la carte pour voir l'altitude, les places, l'équipement, l'accès et les remarques de refuges.info. Filtre « Cabanes » dans Filtres › Points de repère.
- **Carnet de sorties** : enregistre la trace GPS d'une journée (distance, dénivelé, altitude max, risque du jour), avec une note. On peut revoir la trace sur la carte et l'exporter en GPX. Sur iPhone, l'enregistrement s'interrompt quand l'écran est verrouillé.

## 5. Pour modifier

- Les prix sont dans `app.js`, en haut du fichier (bloc `PRICES`).
- Les textes sur la faune et la flore sont dans `lib.js`, dans la fonction `nature`.
- Après chaque modification, augmente le numéro de `3v-shell-v3` (en `3v-shell-v4`, etc.) dans `sw.js`, pour que les iPhone récupèrent la nouvelle version.
