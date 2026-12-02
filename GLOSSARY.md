# Glossaire

Le vocabulaire du projet. Quand un texte (issue, PR, code, commentaire) nomme un de ces
concepts, il utilise ce mot-là.

## Tableau de bord

**Tuile** : une case de la grille du tableau de bord, qui affiche un module (horloge,
musique, GitHub…). Elle a un titre modifiable, une taille en cases de la grille
(1×1, 2×1, 2×2 ou personnalisée, par exemple 3×2) et, selon son
type, ses propres réglages enregistrés dans la config (raccourcis, ville, tâches…).
_À éviter_ : widget, carte.

**Type de tuile** : le module qu'une tuile affiche (`clock`, `weather`, `launcher`…).
Plusieurs tuiles peuvent avoir le même type. Dans le code : `TileKind`.

**Registre des tuiles** : la liste de tous les types de tuiles que l'application sait
afficher (`src/lib/grid/registry.ts`). Chaque module y déclare, dans son fichier `tile.ts`,
son titre par défaut, sa couleur, son icône, le composant de la tuile et, s'il en a, ses
options du mode édition et sa section des paramètres. Une tuile d'un type absent du
registre est ignorée au chargement de la config.

**Page** : un onglet de tuiles. L'**écran d'accueil** est la page affichée à l'ouverture ;
il ne peut pas être supprimé. Une nouvelle page part d'un **modèle de page**
(`PAGE_TEMPLATES`), une liste de tuiles déjà placées.

**Mode édition** : l'état du tableau de bord où l'on ajoute, déplace, redimensionne et
supprime les tuiles, et où chaque tuile montre les options propres à son module.

## Configuration

**Configuration** : le fichier `config.json` qui garde tous les réglages et le contenu des
tuiles. Il est découpé en **sections** de premier niveau (`general`, `window`, `layout`,
`github`…) ; chaque changement remplace une section entière.

## Encoche

**Encoche** : la fenêtre ancrée à un bord de l'écran. Repliée, elle ne montre qu'une petite
forme contre le bord ; au survol, elle s'ouvre en **panneau** avec les tuiles de la
**page de l'encoche**. Un clic sur l'encoche ouvre l'application en fenêtre normale.
_À éviter_ : notch (sauf dans le code), dock.

**Page de l'encoche** : la page de tuiles réservée au panneau de l'encoche (nom provisoire
« Page notch », drapeau `notch`). C'est la seule affichée au survol, sans rail. Elle se
garnit depuis la fenêtre normale, où elle a son onglet, et ne peut pas être supprimée.

**Machine de l'encoche** : le code qui décide du comportement de l'encoche sans toucher à
la fenêtre. Elle reçoit des évènements (fenêtre déplacée, tic, lâcher…) et rend des ordres,
que l'**adaptateur** Tauri exécute. Voir `docs/adr/0002-machine-pure-de-l-encoche.md`.

## Services connectés

**Flux** : une source de données qu'une tuile interroge à intervalle régulier (GitHub,
Gmail, météo). Il rafraîchit les données, se met en pause quand la fenêtre est masquée et
expose un état : chargement, ok, déconnecté (aucun compte connecté, code d'erreur
`not_connected`) ou erreur. Après une erreur, il garde les dernières données reçues.
Dans le code : `createFeed` (`src/lib/feed.svelte.ts`).
