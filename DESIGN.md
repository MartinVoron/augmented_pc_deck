# DESIGN.md — Augmented PC Deck

Système visuel du tableau de bord. À lire avant d'écrire ou de modifier de l'interface.
La source de vérité reste `src/lib/theme.css` : si ce fichier et le code divergent,
le code gagne et ce document doit être mis à jour.

## Principes

- **Une grille de tuiles**, façon Stream Deck et widgets de macOS : chaque fonction
  (lanceur, processus, minuteur, tâches, musique, GitHub, Gmail, Claude) vit dans une tuile.
- **Calme et lisible** : fonds neutres, une seule couleur d'accent par famille de tuiles,
  pas de décoration gratuite.
- **Tout passe par les variables CSS** de `theme.css`. Jamais de couleur, de rayon ou
  d'ombre en dur dans un composant.
- **Trois thèmes, mêmes variables** : un thème ne fait que redéfinir des variables
  (`data-theme` sur la racine, voir `src/lib/appearance`).
- **Un seul accent** (cyan) pour les actions et la sélection. Les couleurs de famille
  (vert, orange, rouge, violet) servent aux icônes des tuiles et aux états.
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
| Texte sur l'accent     | `--color-on-accent`     | `#06121a` | `#06121a`    | `#fff`    |
| Réussite (vert)        | `--color-success`       | `#3ddc84` | `#3ddc84`    | `#18794e` |
| Avertissement (orange) | `--color-warning`       | `#ffb340` | `#ffb340`    | `#b45309` |
| Danger (rouge)         | `--color-danger`        | `#ff6961` | `#ff6961`    | `#c8221a` |
| Texte sur le danger    | `--color-on-danger`     | `#1a0606` | `#1a0606`    | `#fff`    |
| Violet                 | `--color-purple`        | `#c084fc` | `#c084fc`    | `#7e3fc4` |
| Messages               | `--color-danger-bg/-text`, `--color-success-bg/-text` | fond teinté + texte contrasté |

Règles :
- Un bouton plein prend `--color-accent` en fond et `--color-on-accent` pour son texte
  (`--color-on-danger` pour un bouton de suppression).
- Rouge réservé aux erreurs et aux actions destructrices, vert aux réussites.
- Contraste du texte d'au moins 4,5:1 dans les **trois** thèmes : vérifier le Clair,
  le plus exigeant.

## Typographie

- Police : `"Segoe UI Variable Text", "Segoe UI", system-ui`, espacement −0,005em.
- Base 16px, interligne 1,5.
- Titre de tuile : `--tile-title-size` (0,85rem), couleur `--tile-title-color` (texte secondaire).
- Pas de texte de contenu sous 12px.

## Formes et espacements

| Élément        | Variables                              | Sombre et Clair     | Verre macOS         |
| -------------- | -------------------------------------- | ------------------- | ------------------- |
| Grille         | `--tile-unit`, `--tile-gap`            | 140px, 12px         | 140px, 14px         |
| Tuile          | `--tile-radius`, `--tile-accent-width` | 18px, liseré 1px    | 22px, liseré 1px    |
| Onglets        | `--tabs-radius`, `--tab-radius`        | pilule, pilule      | pilule, pilule      |
| Rail des pages | `--rail-width`, `--rail-thickness`     | 76px, 44px          | 76px, 44px          |
| Rail (coins)   | `--rail-radius`                        | 22px                | 26px                |
| Boutons        | `--button-radius`, `--button-bg`       | pilule, surface     | pilule, translucide |

## Profondeur

- Sombre : **plat**, ni ombre ni flou (`--tile-shadow: none`).
- Clair : ombre douce en deux couches, sans flou.
- Verre macOS : `--tile-backdrop` (flou + saturation) et `--tile-shadow` (ombre + liseré
  intérieur clair). Le fond `--app-bg` est un dégradé radial violet, rose et sarcelle.
- Opacités calculées avec `--glass-level` : écrire des nombres (`0.38`), pas des pourcentages
  dans `calc()` — WebKitGTK les ignore dans `rgb()`.

## Composants

- **Tuile** : fond `--tile-bg` (survol `--tile-bg-hover`), bordure `--tile-border`, liseré
  `--tile-accent-color` en haut, titre court, contenu dense mais aéré.
- **Rail des pages** (`Rail.svelte`) : collé au bord de l'encoche. Fenêtre normale : à
  gauche, vertical, icône et nom de chaque page, puis « Disposition » et « Paramètres » en bas.
  Encoche : vertical fin à gauche ou à droite, horizontal en haut ou en bas, icônes seules
  (le nom reste dans `title` et pour les lecteurs d'écran), avec le bouton Détacher au bout.
  Page active en pilule contrastée `--tab-active-bg` / `--tab-active-color`. Les actions sur
  la page (renommer, déplacer, supprimer) s'affichent au-dessus des tuiles en mode édition.
- **Boutons de fenêtre** : trois ronds façon macOS, toujours en haut à droite de la barre de
  titre (réduire, agrandir, puis fermer dans le coin). Le rail ne passe jamais dessous.
- **Icônes** : `@lucide/svelte` uniquement, pas d'emoji comme icône. Bouton avec seule icône →
  `aria-label` en français.
- **Messages** : erreur et réussite avec les couleurs `*-bg` / `*-text`, placés près de l'élément concerné.

## À faire / à éviter

- ✅ Ajouter une variable dans `theme.css` (et la redéfinir dans chaque thème si besoin)
  plutôt qu'une valeur en dur.
- ✅ Tester chaque changement d'interface dans les trois thèmes.
- ✅ Garder le focus clavier visible, cibles d'au moins 44×44px pour les boutons.
- ❌ Couleurs en dur, nouvelles polices, ombres dans le thème Sombre.
- ❌ Animations longues : transitions de 150 à 250 ms, et respecter `prefers-reduced-motion`.
