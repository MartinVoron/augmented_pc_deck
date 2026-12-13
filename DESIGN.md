# DESIGN.md — Augmented PC Deck

Système visuel du tableau de bord. À lire avant d'écrire ou de modifier de l'interface.
La source de vérité reste `src/lib/theme.css` : si ce fichier et le code divergent,
le code gagne et ce document doit être mis à jour.

## Principes

- **Une grille de tuiles**, façon Stream Deck et widgets de macOS : chaque fonction
  (lanceur, processus, minuteur, tâches, musique, GitHub, Gmail, Claude) vit dans une tuile.
- **Calme et lisible** : fonds neutres, un seul accent, pas de décoration gratuite.
- **Tout passe par les variables CSS** de `theme.css`. Jamais de couleur, de rayon ou
  d'ombre en dur dans un composant.
- **Trois thèmes, mêmes variables** : un thème ne fait que redéfinir des variables
  (`data-theme` sur la racine, voir `src/lib/appearance`).
- **Un seul accent** (cyan) pour les actions, la sélection et tout l'intérieur des tuiles
  (`--tile-color` vaut `--color-accent`). La couleur de famille (`--tile-family` : vert,
  orange, rouge, violet) ne colore que l'icône et le liseré de la tuile ; orange et rouge
  restent aussi pour les alertes (jauge pleine, phase du Pomodoro).
- Interface **en français**, textes courts.

## Thèmes

| Thème        | Attribut               | Caractère                                                                 |
| ------------ | ---------------------- | ------------------------------------------------------------------------- |
| Sombre       | `data-theme="dark"`    | Anthracite opaque, sans flou, lueur violette très discrète dans le fond    |
| Verre macOS  | `data-theme="glass"`   | Fond « Verre ambiant » coloré, tuiles en verre fumé floutées, toujours sombre |
| Clair        | `data-theme="light"`   | Fond pâle légèrement teinté, tuiles blanches opaques, ombre douce          |

Le choix « Comme Windows » affiche Sombre ou Clair selon Windows. `data-scheme` (`dark` ou
`light`) suit le thème affiché. Le flou du Verre macOS dépend de `--glass-level` (0 à 1, réglé
dans Paramètres → Apparence). Une ancienne configuration passe au thème le plus proche :
Classique → Sombre, Verre clair → Clair, Verre sombre → Verre macOS.
La fenêtre ancrée en encoche reste en Sombre.

## Couleurs (variables)

| Rôle                   | Variable                | Sombre    | Verre macOS  | Clair     |
| ---------------------- | ----------------------- | --------- | ------------ | --------- |
| Fond                   | `--color-bg`            | `#0a0b0e` | `#0b0a14`    | `#eef0f4` |
| Surface                | `--color-surface`       | `#14161b` | `#1a1726`    | `#fff`    |
| Surface survolée       | `--color-surface-hover` | `#1c1f26` | blanc 10 %   | `#f4f5f8` |
| Bordure                | `--color-border`        | `#262a33` | blanc 12 %   | noir 10 % |
| Texte                  | `--color-text`          | `#eceef2` | `#fff`       | `#101218` |
| Texte secondaire       | `--color-text-muted`    | `#9ba1ac` | blanc 68 %   | `#5a616d` |
| Accent (cyan)          | `--color-accent`        | `#7ce0ff` | `#7ce0ff`    | `#0a7ea4` |
| Réussite (vert)        | `--color-success`       | `#3ddc84` | `#3ddc84`    | `#18794e` |
| Avertissement (orange) | `--color-warning`       | `#ffb340` | `#ffb340`    | `#b45309` |
| Danger (rouge)         | `--color-danger`        | `#ff6961` | `#ff6961`    | `#c8221a` |
| Violet                 | `--color-purple`        | `#c084fc` | `#c084fc`    | `#7e3fc4` |
| Messages               | `--color-danger-bg/-text`, `--color-success-bg/-text` | fond teinté + texte contrasté |

Règles :
- Pas de bouton plein : un bouton est une touche en relief (`.key`), le bouton principal
  porte un voyant d'accent (`.key.primary`), un bouton destructeur un texte rouge (`.key.danger`).
- Rouge réservé aux erreurs et aux actions destructrices, vert aux réussites.
- Contraste du texte d'au moins 4,5:1 dans les **trois** thèmes : vérifier le Clair,
  le plus exigeant.

## Typographie

- Police : `"Segoe UI Variable Text", "Segoe UI", system-ui`, espacement −0,005em.
- Base 16px, interligne 1,5.
- Chiffres géants (horloge, minuteurs, météo, compteurs) : classe `.digits`, police
  `--font-digits` (Barlow Condensed 600, paquet `@fontsource/barlow-condensed`, importée dans
  `main.ts` : aucun téléchargement au lancement).
- Titre de tuile : ni titre ni logo en temps normal, le contenu suffit. L'en-tête n'apparaît
  qu'en mode édition : `--tile-title-size` (0,85rem), couleur `--tile-title-color` (texte secondaire).
- Pas de texte de contenu sous 12px.

## Formes et espacements

| Élément        | Variables                              | Sombre et Clair     | Verre macOS         |
| -------------- | -------------------------------------- | ------------------- | ------------------- |
| Grille         | `--tile-unit`, `--cell-unit`, `--tile-gap` | 140px, 26px (case), 12px | 140px, 24,5px (case), 14px |
| Tuile          | `--tile-radius`, `--tile-accent-width` | 18px, liseré 1px    | 22px, liseré 1px    |
| Onglets        | `--tabs-radius`, `--tab-radius`        | pilule, pilule      | pilule, pilule      |
| Rail des pages | `--rail-width`, `--rail-thickness`     | 76px, 44px          | 76px, 44px          |
| Rail (coins)   | `--rail-radius`                        | 22px                | 26px                |
| Boutons        | `--button-radius`, `--button-bg`       | pilule, surface     | pilule, translucide |

## Profondeur

- Sombre : tuiles **plates**, ni ombre ni flou (`--tile-shadow: none`) ; seules les touches
  et les rainures ont du relief.
- Clair : ombre douce en deux couches, sans flou.
- Verre macOS : `--tile-backdrop` (flou + saturation) et `--tile-shadow` (ombre + liseré
  intérieur clair). Le fond `--app-bg` est un dégradé radial violet, rose et sarcelle.
- Opacités calculées avec `--glass-level` : écrire des nombres (`0.38`), pas des pourcentages
  dans `calc()` — WebKitGTK les ignore dans `rgb()`.

## Touches en relief (`src/lib/keys.css`)

Composants partagés par toute l'interface, réglés par les variables `--key-*`, `--groove-*`
et `--glow-strength` de `theme.css`. Ne pas recopier ces styles dans un composant : ajouter
la classe, et ne garder dans le composant que la mise en page (marges, taille dans la tuile).

| Classe              | Rendu                                                                    |
| ------------------- | ------------------------------------------------------------------------ |
| `.key`              | touche bombée qui s'enfonce de `--key-press` (2px) au clic               |
| `.key.primary`      | voyant d'accent devant le texte                                          |
| `.key.danger`       | texte rouge                                                              |
| `.key.small`        | touche basse dans une tuile (zone de clic gardée à 44px)                 |
| `.key.icon`         | touche carrée avec une seule icône (`aria-label` obligatoire)            |
| `.key.round`        | touche ronde de 44px, icône d'accent (lecture, démarrer)                 |
| `[aria-pressed="true"]` sur `.key` | reste enfoncée, texte d'accent (compteurs GitHub, durées) |
| `.groove > .glow`   | jauge : rainure creusée, remplissage lumineux (`--glow-color` pour une alerte) |
| case à cocher       | creusée, coche d'accent lumineuse (style global, sans classe)            |
| `Toggle.svelte`     | interrupteur : rainure creusée, bouton bombé, s'allume en accent         |
| `.led`              | voyant lumineux de la couleur du texte, avant une pastille d'état        |
| `.digits`           | chiffres géants : Barlow Condensed 600 (embarquée, licence OFL), chiffres de largeur fixe |

## Fenêtres de dialogue (`src/lib/components/Dialog.svelte`)

Toute fenêtre de dialogue passe par `Dialog` : titre, bouton « Fermer », Échap, voile
`--dialog-scrim` (plus léger en Clair), fond `--dialog-bg`. Le focus va au champ `autofocus`
(sinon à la fenêtre), reste dans la fenêtre avec Tab, puis revient au bouton qui l'a ouverte.
`placement="right"` en fait un panneau qui glisse du bord droit (processus) ; `headerExtra`
ajoute un élément dans l'en-tête (recherche). Le composant ne garde que la mise en page de
son contenu.

Les petits boutons discrets à l'intérieur des listes (actions d'une tâche, actualiser,
fermer un dialogue) restent plats : la touche est pour les actions principales.

## Mouvement « Ressort » (`src/lib/motion.ts`, `src/lib/motion.css`, `src/lib/transitions.ts`)

Les éléments partent vite et se posent avec un léger dépassement, comme un ressort amorti.
Durées et courbes sont communes (`motion.test.ts` vérifie que `theme.css` suit `motion.ts`) :

| Variable                     | Valeur          | Usage                                              |
| ---------------------------- | --------------- | -------------------------------------------------- |
| `--spring`                   | `linear(…)`     | arrivée, rebond d'une touche, pastille du rail (≈5 % de dépassement) |
| `--spring-calm`              | `linear(…)`     | fermeture, jauges (sans dépassement)               |
| `--duration-press`           | 80ms            | touche qui s'enfonce                               |
| `--duration-fade`            | 120ms           | fondu, et seule animation en mouvement réduit      |
| `--duration-move`            | 240ms           | mouvement principal                                |
| `--duration-close`           | 160ms           | fermeture, plus courte que l'ouverture             |
| `--stagger`                  | 20ms            | écart entre deux tuiles de la cascade (8 au plus)  |
| `--motion`                   | 1 (0 en réduit) | multiplie les déplacements (survol d'une tuile)    |

- **Clic** : la touche s'enfonce en 80 ms, puis remonte avec le ressort au relâchement.
- **Tuile** : monte de 3px au survol ; à chaque changement de page, les tuiles arrivent en
  cascade (`.enter-cascade` et `--i`, rang passé par `order`).
- **Rail** : la pastille de la page active glisse d'une page à l'autre.
- **Fenêtres** : `popFrom` les fait naître du bouton qui les ouvre et y retourner, plus vite ;
  `slideFrom` fait glisser le panneau des processus depuis le bord droit ; `fade` pour le fond.
- **Encoche** : elle s'étire avec un ressort (`svelte/motion`), puis le rail glisse depuis le bord.

Règles : n'animer que `transform` et `opacity` (une jauge se remplit par `scaleX`, pas par
sa largeur) ; aucune animation ne bloque un clic (les transitions CSS et Svelte
s'interrompent) ; avec `prefers-reduced-motion`, seulement des fondus courts (`enter-fade`,
`--motion: 0`). Exceptions connues : l'encoche anime encore sa taille, calculée avec le Rust ; la vidéo de fond
choisie par l'utilisateur reste animée (elle se met en pause seulement quand la fenêtre est masquée).

## Composants

- **Tuile** : fond `--tile-bg` (survol `--tile-bg-hover`), bordure `--tile-border`, liseré
  `--tile-accent-color` en haut, titre court, contenu dense mais aéré.
- **Rail des pages** (`Rail.svelte`) : collé au bord de l'encoche. Fenêtre normale : à
  gauche, vertical et fin, une icône colorée par page (couleur réglable dans Apparence > Pages, sans nom), puis « Disposition » et « Paramètres » en bas.
  Encoche : vertical fin à gauche ou à droite, horizontal en haut ou en bas, icônes seules
  (le nom reste dans `title` et pour les lecteurs d'écran), avec le bouton Détacher au bout.
  Page active en pilule contrastée `--tab-active-bg` / `--tab-active-color`. Les actions sur
  la page (renommer, déplacer, supprimer) s'affichent au-dessus des tuiles en mode édition.
- **Boutons de fenêtre** : deux petits ronds façon macOS avec une ombre légère
  (`--window-dot-shadow`), toujours en haut à droite de la barre de titre : jaune pour
  revenir en encoche (dernier bord), puis rouge pour fermer dans le coin. Pas de rond vert.
  Le rail ne passe jamais dessous.
- **Icônes** : `@lucide/svelte` uniquement, pas d'emoji comme icône. Bouton avec seule icône →
  `aria-label` en français.
- **Défilement** : une tuile ne défile jamais. Ses listes passent par l'action `fitItems`
  (`src/lib/actions/fitItems.ts`) : seuls les éléments entiers qui tiennent s'affichent, suivis
  de « + N autres » (`HiddenCount.svelte`). La page, le panneau de l'encoche, les paramètres et
  les dialogues gardent une barre fine aux couleurs du thème (`--scrollbar-thumb`, `app.css`).
- **Formats de taille** (`src/lib/grid/sizes.ts`) : Petit, Moyen, Grand ou Personnalisé, en
  cases de la grille (une case = un quart de l'ancienne ; une tuile 1×1 fait 4 × 4 cases, sa
  taille minimale). Fenêtre : 16 × 12, 24 × 16, 32 × 20 (moins si l'écran est trop petit),
  Personnalisé laisse la redimensionner. Panneau de l'encoche en haut ou en bas : 16 × 4, 16 × 8,
  24 × 8 ou au choix ; sur les côtés, deux colonnes (8 cases) et autant de cases. Les dispositions
  enregistrées sont migrées à la version 4 de la configuration (`config.rs`). Une page pleine refuse une
  nouvelle tuile (« Page pleine » en mode Disposition) ; la page de l'encoche doit tenir dans les
  deux sens.
- **Boutons d'une tuile** : tous restent accessibles, quelle que soit la taille de la tuile
  (proposée ou personnalisée). Le contenu (`.content` de `Tile.svelte`) est le conteneur
  `tile` : un module s'adapte à la place réelle avec `@container tile (max-height: …)` ou
  `(max-width: …)`. Dans l'ordre : réduire le texte secondaire, réduire les boutons, les
  déplacer (dans un coin, à côté du titre), passer en icônes seules (nom dans `title` et
  `aria-label`), et pour un formulaire, l'ouvrir dans une fenêtre de dialogue.
  `e2e/boutons-tuiles.spec.ts` vérifie chaque tuile en 4×4, 8×4, 12×4, 4×8 et 8×8 cases.
- **Messages** : erreur et réussite avec les couleurs `*-bg` / `*-text`, placés près de l'élément concerné.

## À faire / à éviter

- ✅ Ajouter une variable dans `theme.css` (et la redéfinir dans chaque thème si besoin)
  plutôt qu'une valeur en dur.
- ✅ Tester chaque changement d'interface dans les trois thèmes.
- ✅ Garder le focus clavier visible, cibles d'au moins 44×44px pour les boutons.
- ❌ Couleurs en dur, autre police que celles de `theme.css`, ombre sur les tuiles du
  thème Sombre (seules les touches et les rainures y ont du relief).
- ❌ Durées ou courbes en dur, animation de la largeur, de la hauteur ou du flou : utiliser
  les variables du mouvement et `transform` / `opacity`.
