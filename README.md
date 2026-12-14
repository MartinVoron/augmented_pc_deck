# Augmented PC Deck

[![Dernière version](https://img.shields.io/github/v/release/MartinVoron/augmented_pc_deck?label=version&color=2ea44f)](https://github.com/MartinVoron/augmented_pc_deck/releases/latest)
[![Téléchargements](https://img.shields.io/github/downloads/MartinVoron/augmented_pc_deck/total?label=t%C3%A9l%C3%A9chargements)](https://github.com/MartinVoron/augmented_pc_deck/releases)
[![CI](https://github.com/MartinVoron/augmented_pc_deck/actions/workflows/ci.yml/badge.svg)](https://github.com/MartinVoron/augmented_pc_deck/actions/workflows/ci.yml)

**[⬇ Télécharger pour Windows ou Linux](https://github.com/MartinVoron/augmented_pc_deck/releases/latest)**
· [Guide d'installation et de mise en place](docs/installation.md)
· [Toutes les versions](RELEASES.md)
· [Nouveautés](CHANGELOG.md)

Tableau de bord de bureau, en local, façon Stream Deck. Il tient dans une fenêtre ou
dans une **encoche au bord de l'écran**, comme celle d'un MacBook : raccourcis
d'applications, processeur et mémoire, minuteurs, tâches, musique en cours, horloge,
météo, GitHub, Gmail et notifications de Claude Code.

Pensé d'abord pour Windows 10 et 11, il marche aussi sous Linux. Construit avec
[Tauri 2](https://v2.tauri.app/) (Rust) et [Svelte 5](https://svelte.dev/)
(TypeScript, Vite).

https://github.com/user-attachments/assets/8f9754f6-ed1e-474a-bdea-d6871b0caeca

![Démonstration de 20 secondes, ralentie à 0,5×, sur un fond vidéo : pages, thèmes et encoche](docs/video/demo.gif)

[Vidéo complète, à vitesse normale](docs/video/demo-readme.mp4) · [Vidéo en MP4](docs/video/demo.mp4) ·
**[Présentation complète de l'application, en images](docs/presentation.md)**

<p>
  <img src="docs/images/theme-sombre.png" alt="Thème Sombre" width="32%">
  <img src="docs/images/theme-clair.png" alt="Thème Clair" width="32%">
  <img src="docs/images/encoche-top-ouverte.png" alt="Encoche ouverte en haut de l'écran" width="32%">
</p>

## Ce que fait l'application

### Les tuiles

Chaque page est une grille de tuiles, en trois tailles (1×1, 2×1, 2×2) ou en taille
personnalisée (largeur × hauteur, par exemple 3×2). Les tuiles disponibles :

| Tuile                    | Ce qu'elle montre ou permet                                                       |
|--------------------------|------------------------------------------------------------------------------------|
| **Raccourcis**           | Lancer une application, un fichier, un dossier ou un site, avec son icône           |
| **Processeur et mémoire** | Usage du processeur, de la mémoire et des disques ; liste des processus et arrêt d'un processus |
| **Minuteurs**            | Comptes à rebours, chronomètre et mode Pomodoro, avec une notification à la fin     |
| **Tâches**               | Liste de choses à faire, avec ou sans les tâches terminées                          |
| **Musique**              | Morceau en cours (Spotify, navigateur, VLC…), pochette, lecture et pause, morceau suivant ou précédent |
| **Graphiques système**   | Courbes de la mémoire, du processeur, du GPU et du disque le plus chargé, sur le dernier historique |
| **Réseau**               | Latence vers une adresse fixe, débits de réception et d'émission, sur la dernière minute |
| **Horloge**              | Heure et date, secondes en option                                                   |
| **Météo**                | Temps actuel et prévisions de la ville choisie (Open-Meteo, sans compte)            |
| **GitHub**               | PR à relire, mes PR, issues assignées et notifications non lues                     |
| **Gmail**                | Messages non lus, avec une notification à chaque nouveau message (en option)       |
| **Claude**               | Notifications de Claude Code quand il attend une réponse ou a fini                  |

Une tuile qui tombe en panne n'emporte pas le reste : elle affiche un message clair et un
bouton « Réessayer ».

### Pages et rail

- Les tuiles se rangent dans plusieurs **pages**. Le **rail**, fin et sur le bord gauche de la
  fenêtre, montre une icône colorée par page ; un clic (ou les flèches du clavier) passe de
  l'une à l'autre.
- Le bouton **Disposition** du rail passe en mode édition : ajouter, déplacer,
  redimensionner ou supprimer une tuile ; créer, renommer, déplacer ou supprimer une page.
  La page d'accueil, elle, ne se supprime pas.
- Une page pleine refuse une nouvelle tuile : rien ne défile, rien ne se chevauche.
- La **Page notch** est la page affichée dans l'encoche (voir plus bas). Elle se garnit
  comme les autres, depuis la fenêtre normale.

### Apparence

![Page d'accueil au thème Verre macOS](docs/images/accueil.png)

Paramètres > Apparence a trois sous-pages :

- **Thème** : **Verre macOS** (tuiles en verre dépoli, flou réglable de 0 à 100 %),
  **Sombre** et **Clair**. « Comme Windows » choisit tout seul entre Sombre et Clair
  d'après le réglage du système.
- **Tuiles** et **Boutons** : des réglages par-dessus le thème (couleurs, transparence).
  Le texte reste lisible sur toute couleur choisie. **Défaut** ou **Réinitialiser**
  revient au thème d'origine.
- **Préréglages**, sous les sous-pages : enregistrer les réglages actuels sous un nom,
  les appliquer, les renommer, les supprimer, ou les exporter et importer en fichier.
- **Image ou vidéo de fond** (MP4 ou WebM, 200 Mo au plus) : elle remplace le dégradé du
  thème, avec une transparence réglable. Le même choix existe pour la page de l'encoche et
  pour l'image ou la vidéo de l'encoche.
- **Couleurs de texte** : le texte se règle seul pour rester lisible sur la couleur ou le
  média choisi (contraste automatique), sauf si l'on fixe une couleur à la main.

### Formats de taille

Paramètres > Général fixe la taille de la fenêtre et celle du panneau de l'encoche, en
nombre de cases de la grille :

| Format           | Fenêtre normale        | Panneau de l'encoche (en haut ou en bas) |
|------------------|------------------------|-------------------------------------------|
| **Petit**        | 16 × 12 cases          | 16 × 4 cases (format par défaut)          |
| **Moyen**        | 24 × 16 cases (par défaut) | 16 × 8 cases                          |
| **Grand**        | 32 × 20 cases          | 24 × 8 cases                              |
| **Personnalisé** | taille libre, à la souris | colonnes et lignes au choix            |

Une tuile 1×1 occupe 4 × 4 cases, la plus petite taille possible.

Contre un bord gauche ou droit, le panneau de l'encoche tient sur deux colonnes. Un aperçu
de la grille s'affiche dans les paramètres.

### La fenêtre

- La barre de titre de Windows est remplacée par une barre au thème. En haut à droite,
  deux petits ronds façon macOS : jaune pour revenir en encoche, rouge pour fermer.
- On déplace la fenêtre en la tenant par cette barre ; un double-clic l'agrandit.
- Fermer (rond rouge ou Alt+F4) ne quitte pas l'application : la fenêtre se cache dans la
  zone de notification. L'icône de la zone de notification propose Afficher, Masquer,
  Détacher l'encoche et **Quitter** (le seul moyen d'arrêter vraiment l'application).
- La taille, la position et l'écran de la fenêtre sont retenus d'un lancement à l'autre
  (format Personnalisé).
- Paramètres > Général : « Toujours au premier plan » et « Plein écran ».
- Une seule copie de l'application tourne à la fois : la relancer affiche la fenêtre déjà
  ouverte.

### L'encoche au bord de l'écran

La fenêtre peut se ranger contre un bord de l'écran (haut, bas, gauche ou droite), comme
l'encoche d'un MacBook ou la Dynamic Island d'un iPhone.

- **Ancrer** : le rond jaune de la barre de titre reprend le dernier bord utilisé
  (gauche la première fois). On peut aussi lâcher la fenêtre, tenue par sa barre de titre,
  la souris collée à un bord, ou choisir le bord dans Paramètres > Général > Encoche.
- **Repliée**, c'est une petite encoche noire, avec le logo ou entièrement noire (réglage
  « Encoche repliée »), toujours au premier plan. Elle montre ce qui se passe : la
  pochette du morceau en cours, ou le temps restant d'un minuteur, d'un chronomètre ou
  d'un Pomodoro. Un trait fait le tour
  de l'encoche et suit la progression du morceau, dans une couleur propre à la source
  (vert par défaut).
- **Au survol** de la souris, elle s'ouvre avec un ressort et montre seulement la
  **Page notch**, sans rail, avec les boutons de lecture et de pause du morceau. Elle se
  replie quand la souris s'en va.
- **Échap** la replie tout de suite ; elle ne se rouvre qu'une fois la souris sortie puis
  revenue.
- **Raccourci global** (Ctrl+Alt+Espace par défaut, à changer ou couper dans
  Paramètres > Général) : il ouvre ou replie l'encoche, ou montre ou masque la fenêtre
  normale, depuis n'importe quelle application.
- **Un clic sur l'encoche** ouvre l'application : la fenêtre normale revient, à sa taille
  et à sa place d'avant.
- **Glisser l'encoche** vers un autre bord : une flèche montre le bord visé, et au lâcher
  elle s'y ancre, centrée.
- L'ancrage en lâchant la fenêtre se coupe dans les paramètres (« Ancrer en lâchant la
  fenêtre contre un bord »).

![Encoche repliée en haut de l'écran, avec le morceau en cours](docs/images/encoche-top-repliee.png)

### Démarrage avec la session

Paramètres > Général > Démarrage : « Lancer à l'ouverture de la session ». L'application
démarre alors **masquée** dans la zone de notification ; un lancement depuis le menu
Démarrer affiche la fenêtre.

## Installer l'application

Pas besoin de la compiler : chaque version publie ses installateurs dans les
[Releases](https://github.com/MartinVoron/augmented_pc_deck/releases/latest).

**Sous Windows** (10 ou 11, 64 bits) :

1. Dans **Assets**, télécharger le fichier `…_x64-setup.exe` (conseillé) ou le `.msi`.
2. Le lancer. Si Windows affiche « Windows a protégé votre ordinateur » (l'installateur
   n'est pas signé) : **Informations complémentaires**, puis **Exécuter quand même**.
3. L'application apparaît dans le menu Démarrer (« Augmented PC Deck »).

**Sous Linux** (64 bits), dans la même page :

- Debian, Ubuntu, Linux Mint : télécharger le `.deb`, puis
  `sudo apt install ./Augmented.PC.Deck_X.Y.Z_amd64.deb` ;
- autres distributions : télécharger le `.AppImage`, le rendre exécutable
  (`chmod +x`), puis le lancer.

Le **[guide d'installation et de mise en place](docs/installation.md)** explique la suite,
module par module (raccourcis, minuteurs, tâches, musique, météo, pages, GitHub, Gmail,
Claude Code), ainsi que la mise à jour et la désinstallation.

### Particularités de Linux

Tous les modules marchent sous Linux. La musique passe par les lecteurs MPRIS, les jetons
par le trousseau du bureau. Pour l'encoche :

- **En session Wayland**, l'application passe par XWayland (`GDK_BACKEND=x11`) : Wayland
  ne laisse pas une application se placer au bord de l'écran ni suivre la souris. Avec un
  zoom fractionnaire (125 %, 150 %), le rendu peut être un peu flou. Pour garder Wayland
  malgré tout, lancer l'application avec `GDK_BACKEND=wayland`.
- **Raccourci global sous Wayland** (COSMIC, GNOME…) : une application ne peut pas en
  prendre. Créer dans les réglages du clavier du bureau un raccourci qui lance
  `augmented-pc-deck --toggle-notch` ; la commande exacte est affichée dans les paramètres.
- **Si le bureau refuse de placer l'encoche** contre le bord (COSMIC, Weston…), la fenêtre
  revient d'elle-même en mode normal, avec un message.
- **COSMIC, KDE, Sway ou Hyprland** : avec la bibliothèque `libgtk-layer-shell0` installée,
  l'encoche se colle au bord par le protocole des docks (« layer shell »). Pour le refuser,
  lancer l'application avec `AUGMENTED_PC_DECK_LAYER_SHELL=0`. Ancrer ou détacher la fenêtre
  redémarre alors l'application.

## Versions et publication

Les versions sont publiées automatiquement par le workflow
[Version](.github/workflows/version.yml) :

1. à chaque fusion sur `main` qui apporte une nouveauté ou une correction, il ouvre (ou met
   à jour) une PR `version/vX.Y.Z` qui change les numéros de version et complète
   [CHANGELOG.md](CHANGELOG.md) à partir des messages de commit ;
2. il vérifie cette PR sous Windows et sous Linux, puis la fusionne si tout est vert ;
3. il crée l'étiquette `vX.Y.Z`, compile l'application et publie dans une Release l'installateur
   Windows (`.exe`, `.msi`) et les paquets Linux (`.deb`, `.AppImage`).

[RELEASES.md](RELEASES.md) présente toutes les versions dans un tableau, avec leurs
installateurs. On ne change donc jamais un numéro de version, `CHANGELOG.md` ni
`RELEASES.md` à la main. Le détail est
dans [CONTRIBUTING.md](CONTRIBUTING.md#6-versions).

## Prérequis pour développer (Windows 10 ou 11)

1. **Microsoft C++ Build Tools** : installer
   [Visual Studio Build Tools](https://visualstudio.microsoft.com/fr/visual-cpp-build-tools/)
   et cocher « Développement Desktop en C++ ».
2. **WebView2** : déjà présent sous Windows 10 (version 1803 et plus) et Windows 11.
   Sinon, installer le [runtime WebView2](https://developer.microsoft.com/fr-fr/microsoft-edge/webview2/).
3. **Rust** (version 1.77.2 ou plus) : installer avec [rustup](https://rustup.rs/), en
   gardant la chaîne `stable-msvc` proposée par défaut.
4. **Node.js** (version 20.19 ou plus, la version LTS conseillée) : [nodejs.org](https://nodejs.org/fr).

**Sous Linux** (Debian, Ubuntu), Rust et Node.js comme ci-dessus, plus les bibliothèques
de Tauri :

```sh
sudo apt install libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev \
  librsvg2-dev libdbus-1-dev libssl-dev build-essential
```

Le détail officiel est sur la page [Prérequis de Tauri](https://v2.tauri.app/start/prerequisites/).

## Démarrer

```sh
git clone https://github.com/MartinVoron/augmented_pc_deck.git
cd augmented_pc_deck
git config core.hooksPath .githooks
npm install
```

## Commandes

| Commande              | Ce qu'elle fait                                                  |
|-----------------------|------------------------------------------------------------------|
| `npm run tauri dev`   | Lance l'application en mode développement (rechargement à chaud) |
| `npm run tauri build` | Produit l'exécutable et les installateurs (Windows ou Linux)     |
| `npm run check`       | Vérifie les types TypeScript et Svelte                           |
| `npm test`            | Lance tous les tests : interface (Vitest) puis Rust (`cargo test`) |
| `npm run test:e2e`    | Lance les tests de bout en bout (Playwright, dans Chromium)      |
| `npm run lint`        | Vérifie le style : ESLint, Prettier, `cargo fmt` et `cargo clippy` |
| `npm run format`      | Met en forme tout le code (Prettier et `cargo fmt`)              |
| `npm run visuels`     | Refait les captures et la vidéo de la documentation (Playwright, ffmpeg) |
| `npm run build`       | Compile seulement l'interface (dossier `dist/`)                  |

Après `npm run tauri build`, on trouve :

- l'exécutable : `src-tauri/target/release/augmented-pc-deck.exe` ;
- les installateurs : `src-tauri/target/release/bundle/nsis/` et `bundle/msi/` ;
- sous Linux : `bundle/deb/` et `bundle/appimage/` (réglages propres à Linux dans
  `src-tauri/tauri.linux.conf.json`).

La première compilation Rust prend quelques minutes, les suivantes sont bien plus rapides.

## Organisation du code

Chaque fonctionnalité a sa place, côté Rust et côté interface, avec le même nom anglais :
`launcher` (raccourcis), `processes` (processus), `timers` (minuteurs), `todos` (tâches),
`habits` (habitudes), `music` (musique), `clock` (horloge), `weather` (météo), `github`,
`gmail`, `claude` et `settings` (paramètres).

```
src/
  App.svelte              écran principal : rail, pages et paramètres
  lib/tauri.ts            fonction call() pour appeler le Rust
  lib/theme.css           variables CSS des trois thèmes (voir DESIGN.md)
  lib/keys.css            boutons en touches, partagés par toute l'interface
  lib/appearance/         thème et flou
  lib/dock/               encoche : ouverture, glisser vers un bord, activité
  lib/grid/               registre des tuiles, tailles, formats et disposition par défaut
  lib/components/         composants communs : grille, tuile, rail, barre de titre, encoche
  lib/modules/<module>/   tuile, réglages et appels Tauri d'un module
  lib/testing/            faux moteur Tauri pour les tests
src-tauri/
  src/error.rs            erreur commune renvoyée à l'interface
  src/window.rs           fenêtre, zone de notification, copie unique, démarrage masqué
  src/dock/               encoche : placement au bord, survol, glisser
  src/shortcut.rs         raccourci global de l'encoche
  src/display.rs          choix X11, XWayland ou layer shell sous Linux
  src/modules/<module>    commandes Tauri d'un module
  tauri.conf.json         configuration de la fenêtre et de l'installateur
e2e/                      tests Playwright
docs/adr/                 décisions d'architecture
```

Le vocabulaire du projet (tuile, page, mode édition, encoche…) est défini dans
[GLOSSARY.md](GLOSSARY.md), et les règles de l'interface dans [DESIGN.md](DESIGN.md).

### Convention pour les commandes Tauri

- Côté Rust, une commande s'appelle `<module>_<action>` (par exemple `timers_start`),
  renvoie toujours un `AppResult<T>` et est déclarée dans `src-tauri/src/lib.rs`.
- En cas d'échec, l'interface reçoit `{ "code": "not_found", "message": "…" }` :
  le `code` est stable pour le code, le `message` est en français, prêt à afficher.
- Côté interface, on n'utilise jamais `invoke` directement mais `call()` de
  `src/lib/tauri.ts`, qui transforme l'échec en `AppError` (avec `code` et `message`).

## Configuration

Les réglages, les pages et la disposition des tuiles sont enregistrés dans
`%APPDATA%\fr.martinvoron.augmented-pc-deck\config.json` (sous Linux,
`~/.config/fr.martinvoron.augmented-pc-deck/config.json`).

- Le fichier porte un numéro `version`. Quand son format change, l'application migre
  l'ancien fichier au démarrage (voir `src-tauri/src/modules/settings/config.rs`).
- Si le fichier est abîmé (ou vient d'une version plus récente), il est mis de côté sous
  le nom `config.json.<horodatage>.bak` et l'application démarre avec les valeurs par défaut.

## Jetons de connexion

Les jetons GitHub, Gmail et Claude ne sont jamais écrits dans un fichier de l'application
ni dans le journal. Ils sont rangés dans le **Gestionnaire d'identification Windows**
(Panneau de configuration > Gestionnaire d'identification > Informations d'identification
Windows), sous le nom `augmented-pc-deck`. Sous Linux, ils vont dans le trousseau du
bureau (Secret Service : GNOME Keyring, KWallet…). L'interface peut enregistrer ou supprimer
un jeton, mais jamais le relire : seul le Rust s'en sert (`src-tauri/src/tokens.rs`).

La mise en place de Gmail est détaillée dans [docs/gmail-oauth.md](docs/gmail-oauth.md),
celle des notifications de Claude Code dans [docs/claude-hook.md](docs/claude-hook.md).

## Journal des erreurs

Les messages de l'application et les erreurs (Rust et interface) sont écrits dans
`%LOCALAPPDATA%\fr.martinvoron.augmented-pc-deck\logs\augmented-pc-deck.log`.
Au-delà de 1 Mo, le fichier est archivé et un nouveau commence ; les 5 derniers sont gardés.

Pour qu'une tuile en panne ne fasse pas planter l'application, son contenu est placé dans
le composant `TileBoundary` (`src/lib/components/TileBoundary.svelte`) : l'erreur est écrite
dans le journal et la tuile affiche un message clair avec un bouton « Réessayer ».

## Tests

- Tout lancer : `npm run test:tout`. Inventaire de ce qui est couvert : [docs/TESTS.md](docs/TESTS.md).
- **Interface** : fichiers `*.test.ts` à côté du code testé (exemples : `src/lib/tauri.test.ts`,
  `src/App.test.ts`). Ils tournent avec Vitest et Testing Library, sans Tauri.
  `npm run test:front` les lance seuls.
- **Rust** : un bloc `#[cfg(test)] mod tests` à la fin du fichier testé (exemple :
  `src-tauri/src/error.rs`). `npm run test:rust` les lance seuls.
- **De bout en bout** : fichiers `e2e/*.spec.ts`. Playwright ouvre l'interface dans
  Chromium (le moteur de WebView2), clique comme un utilisateur et vérifie ce qui
  s'affiche : parcours des modules, pages, formats, encoche (Échap, glisser, raccourci),
  absence de chevauchement.
  - Vitest et Playwright partagent un **faux moteur Tauri**
    (`src/lib/testing/fakeBackend.ts`, branché par `e2e/tauri-mock.ts`) : il répond aux
    commandes, note les appels et garde la configuration enregistrée. On remplace une
    réponse avec `test.use({ tauri: { commande: valeur } })`.
  - Première fois : `npx playwright install chromium`.
  - `npm run test:e2e` lance les tests ; `npx playwright test --ui` les montre pas à pas.
  - `npm run visuels` se sert du même faux moteur, avec des données de démonstration
    (`scripts/visuels/`), pour refaire les images de `docs/images/` et la vidéo de
    `docs/video/`. Il demande `ffmpeg` pour la vidéo.
  - Limite : la fenêtre native de Tauri (placement de l'encoche au bord de l'écran,
    réduction, plein écran) n'existe pas dans le navigateur. Elle se vérifie dans
    l'application.

## Relecture automatique des PR

Une fois la PR prête, on lui ajoute l'étiquette `ready-for-review` : le workflow
[Relecture](.github/workflows/relecture.yml) lance une relecture par Claude, selon les
consignes de [.github/reviewer/review.md](.github/reviewer/review.md) (niveaux CRITICAL et
MAJOR bloquants, puis MINOR, WARNING et SUGGESTION). Un nouveau commit retire l'étiquette :
il faut la remettre pour une nouvelle relecture. Le lancement se fait aussi à la main, depuis
Actions > Relecture > Run workflow, en donnant le numéro de la PR.

## Intégration continue

À chaque PR, le workflow [CI](.github/workflows/ci.yml) vérifie le projet sous Windows et
sous Linux (Ubuntu 22.04) : `npm run lint`, `npm run check`, les tests de l'interface
(Vitest, et Playwright sous Linux) et du Rust, puis la compilation de l'application avec ses
installateurs. Il échoue dès qu'une étape échoue. Les installateurs produits sont joints à
la vérification (artefacts `installateurs-windows` et `paquets-linux`, gardés 14 jours) :
on peut les essayer avant de fusionner. Les dépendances npm et la compilation Rust sont
mises en cache pour aller plus vite.

## Contribuer

Les règles de travail (issues, branches, commits en français, PR) sont dans
[CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE)
