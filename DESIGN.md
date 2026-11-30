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
- **Deux thèmes, mêmes variables** : un thème ne fait que redéfinir des variables
  (`data-theme` et `data-scheme` sur la racine, voir `src/lib/appearance`).
- Interface **en français**, textes courts.

## Thèmes

| Thème                | Attributs                                  | Caractère                                                        |
| -------------------- | ------------------------------------------ | ---------------------------------------------------------------- |
| Classique (sombre)   | aucun (`:root`)                            | Fonds gris-bleu opaques, bordures fines, pas d'ombre ni de flou  |
| Verre sombre         | `data-theme="glass"` `data-scheme="dark"`  | Tuiles translucides floutées sur un dégradé coloré               |
| Verre clair          | `data-theme="glass"` `data-scheme="light"` | Tuiles blanches laiteuses sur un dégradé pastel                  |

Le mode « Comme Windows » choisit le schéma clair ou sombre. Le flou du thème Verre
dépend de `--glass-level` (0 à 1, réglé dans Paramètres → Apparence).

## Couleurs (variables)

| Rôle                  | Variable                                   | Classique | Verre sombre | Verre clair |
| --------------------- | ------------------------------------------ | --------- | ------------ | ----------- |
| Fond                  | `--color-bg`                               | `#121418` | noir 22 %    | gris 12 %   |
| Surface               | `--color-surface`                          | `#1c1f25` | `#1f1b30`    | `#fbfbfd`   |
| Surface survolée      | `--color-surface-hover`                    | `#242830` | blanc 12 %   | noir 6 %    |
| Bordure               | `--color-border`                           | `#2e333c` | blanc 14 %   | noir 10 %   |
| Texte                 | `--color-text`                             | `#e6e8eb` | `#fff`       | `#1d1d1f`   |
| Texte secondaire      | `--color-text-muted`                       | `#9aa0a6` | blanc 65 %   | `#6e6e73`   |
| Accent (bleu)         | `--color-accent`                           | `#4f8cff` | `#0a84ff`    | `#007aff`   |
| Réussite (vert)       | `--color-success`                          | `#34c759` | `#30d158`    | `#248a3d`   |
| Avertissement (orange)| `--color-warning`                          | `#ff9f0a` | `#ffd60a`    | `#c93400`   |
| Danger (rouge)        | `--color-danger`                           | `#ff5c5c` | `#ff453a`    | `#d70015`   |
| Violet                | `--color-purple`                           | `#bf5af2` | `#bf5af2`    | `#8944ab`   |
| Messages              | `--color-danger-bg/-text`, `--color-success-bg/-text` | fond teinté + texte contrasté |

Règles :
- Une **couleur d'accent par famille de tuiles**, posée via `--tile-color` (bandeau du haut,
  barres de progression). Ne pas mélanger plusieurs accents dans une même tuile.
- Rouge réservé aux erreurs et aux actions destructrices, vert aux réussites.
- Contraste du texte d'au moins 4,5:1 dans les **trois** palettes : vérifier le Verre clair,
  le plus exigeant.

## Typographie

- Police : `"Segoe UI", system-ui` (Classique), `"Segoe UI Variable Text"` (Verre, espacement −0,01em).
- Base 16px, interligne 1,5.
- Titre de tuile : `--tile-title-size` (0,9rem ; Verre : 0,75rem en majuscules, espacement 0,05em,
  couleur `--tile-title-color`).
- Pas de texte de contenu sous 12px.

## Formes et espacements

| Élément        | Variables                                   | Classique         | Verre             |
| -------------- | ------------------------------------------- | ----------------- | ----------------- |
| Grille         | `--tile-unit`, `--tile-gap`                 | 140px, 12px       | 140px, 14px       |
| Tuile          | `--tile-radius`, `--tile-accent-width`      | 14px, bandeau 3px | 22px, bandeau 1px |
| Onglets        | `--tabs-radius`, `--tab-radius`             | 0, pilule         | 12px, 9px         |
| Boutons du bas | `--button-radius`, `--button-bg`            | 0,5rem, transparent | pilule, translucide |

## Profondeur

- Classique : **plat**, ni ombre ni flou (`--tile-shadow: none`).
- Verre : `--tile-backdrop` (flou + saturation) et `--tile-shadow` (ombre douce + liseré
  intérieur clair). Le fond `--app-bg` est un dégradé radial multicolore.
- Opacités calculées avec `--glass-level` : écrire des nombres (`0.38`), pas des pourcentages
  dans `calc()` — WebKitGTK les ignore dans `rgb()`.

## Composants

- **Tuile** : fond `--tile-bg` (survol `--tile-bg-hover`), bordure `--tile-border`, bandeau
  d'accent en haut, titre court, contenu dense mais aéré.
- **Onglets de pages** : pilule active `--tab-active-bg` / `--tab-active-shadow`.
- **Icônes** : `@lucide/svelte` uniquement, pas d'emoji comme icône. Bouton avec seule icône →
  `aria-label` en français.
- **Messages** : erreur et réussite avec les couleurs `*-bg` / `*-text`, placés près de l'élément concerné.

## À faire / à éviter

- ✅ Ajouter une variable dans `theme.css` (et la redéfinir dans chaque thème si besoin)
  plutôt qu'une valeur en dur.
- ✅ Tester chaque changement d'interface dans les trois palettes.
- ✅ Garder le focus clavier visible, cibles d'au moins 44×44px pour les boutons.
- ❌ Couleurs en dur, nouvelles polices, ombres dans le thème Classique.
- ❌ Animations longues : transitions de 150 à 250 ms, et respecter `prefers-reduced-motion`.
