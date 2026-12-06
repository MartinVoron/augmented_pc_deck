# Inventaire des tests

Liste ce qui doit être vérifié avant une version, et le test qui le couvre. Lancer tout : `npm run test:tout`
(Vitest, cargo test, puis Playwright ; Playwright est lancé après les tests unitaires).

Légende : ✅ couvert · ◐ partiel · ✗ manquant · N/A natif, hors navigateur (à vérifier dans l'application).

## Fonctionnalités

| Élément | Test(s) | Statut |
|---|---|---|
| Tuile Raccourcis (lancer appli, fichier, dossier, site) | `raccourcis.spec.ts`, `ShortcutsDialog.test.ts`, `launcher/shortcuts.test.ts` | ✅ |
| Tuile Processus (usage, liste, arrêt) | `processus.spec.ts`, `ProcessesTile.test.ts`, `ProcessesDialog.test.ts` | ✅ |
| Tuile Minuteurs (compte à rebours, chronomètre, Pomodoro) | `minuteurs.spec.ts`, `TimersTile.test.ts`, `pomodoro.test.ts` | ◐ chronomètre seulement en unitaire |
| Tuile Tâches | `taches.spec.ts`, `TodosTile.test.ts` | ✅ |
| Tuile Musique (morceau, commandes, pochette) | `tableau-de-bord.spec.ts`, `encoche-musique.spec.ts`, `MusicTile.test.ts` | ✅ |
| Tuile Graphiques | `graphiques.spec.ts`, `GraphsTile.test.ts` | ✅ |
| Tuile Réseau | `reseau.spec.ts`, `NetworkTile.test.ts` | ✅ |
| Tuile Horloge | `tableau-de-bord.spec.ts`, `ClockTile.test.ts` | ✅ |
| Tuile Météo (+ choix de la ville) | `meteo.spec.ts`, `WeatherTile.test.ts`, `CityDialog.test.ts` | ✅ |
| Tuile GitHub (PR, issues, notifications, comptes) | `comptes.spec.ts`, `tableau-de-bord.spec.ts`, `GithubTile.test.ts`, `GithubSection.test.ts` | ✅ |
| Tuile Gmail (non lus, comptes) | `comptes.spec.ts`, `GmailTile.test.ts`, `GmailSection.test.ts` | ✅ |
| Tuile Claude (notifications Claude Code) | `tableau-de-bord.spec.ts`, `ClaudeTile.test.ts`, `ClaudeSection.test.ts` | ✅ |
| Tuile Agenda | `agenda.spec.ts`, `CalendarTile.test.ts` | ✅ |
| Tuile Presse-papiers | `presse-papiers.spec.ts` | ✅ |
| Tuile Bloc-notes | `bloc-notes.spec.ts` | ✅ |
| Tuile Suivi et Habitudes | `suivi.spec.ts`, `habitudes.spec.ts`, `HabitsTile.test.ts` | ✅ |
| Tuile Flux RSS | `rss.spec.ts`, `rss/index.test.ts` | ◐ un seul test e2e |
| Tuile Scripts | `scripts.spec.ts`, `scripts.test.ts` | ✅ |
| Tuile Fenêtres (ranger la fenêtre) | `fenetres.spec.ts` | ✅ |
| Erreur d'une tuile (message + Réessayer) | `tableau-de-bord.spec.ts`, `TileBoundary.test.ts` | ✅ |
| Pages, rail, flèches du clavier | `pages.spec.ts`, `rail.spec.ts`, `rail-icones.spec.ts` | ✅ |
| Mode édition (ajouter, déplacer, redimensionner, supprimer) | `disposition.spec.ts`, `dialogues.spec.ts` | ✅ |
| Page pleine refuse l'ajout ; rien ne défile ni ne chevauche | `chevauchements.spec.ts`, `defilement.spec.ts`, `formats.spec.ts` | ✅ |
| Formats de taille Petit / Moyen / Grand / Personnalisé | `formats.spec.ts`, `disposition-tailles.spec.ts`, `taille-personnalisee.spec.ts` | ✅ |
| Profils (changer, créer, supprimer) | `profils.spec.ts`, `profiles.test.ts` | ✅ |
| Mode présentation | `mode-presentation.spec.ts`, `presentation.test.ts` | ✅ |
| Paramètres (général, comptes, apparence) | `parametres.spec.ts`, `SettingsScreen.test.ts` | ✅ |
| Encoche : ancrage, bord, glisser, coin | `ancrer.spec.ts`, `encoche-glisser.spec.ts`, `encoche-coin.spec.ts` | ✅ |
| Encoche : Échap, progression, minuteur, musique, forme | `encoche-echap.spec.ts`, `encoche-progression.spec.ts`, `encoche-minuteur.spec.ts`, `encoche-musique.spec.ts`, `encoche-forme.spec.ts` | ✅ |
| Encoche : aperçu, fonds | `apercu-encoche.spec.ts`, `fonds-encoche.spec.ts` | ✅ |
| Raccourci global (Ctrl+Alt+Espace) | `raccourci-global.spec.ts`, `shortcut.test.ts` | ✅ |
| Démarrage avec la session, ancrage au démarrage | `ancrage-demarrage.spec.ts` | ✅ |
| Fenêtre : barre de titre, boutons, taille retenue | `fenetres.spec.ts`, `TitleBar.test.ts` | ◐ boutons natifs non testés en navigateur |
| Zone de notification (Afficher, Masquer, Détacher, Quitter) | — | N/A |
| Plein écran, Toujours au premier plan | `parametres.spec.ts` (réglage seulement) | N/A pour le rendu natif |
| Apparence : préréglages (enregistrer, exporter, importer) | `presets-apparence.spec.ts`, `presets.test.ts` | ✅ |
| Apparence : fond image ou vidéo | `fonds-apparence.spec.ts`, `fonds-encoche.spec.ts` | ✅ |
| Apparence : boutons, tuiles, lisibilité du texte | `boutons-apparence.spec.ts`, `tuiles-apparence.spec.ts`, `lisibilite-texte.spec.ts`, `presets-apparence.spec.ts` | ✅ |
| Boutons de tuile accessibles à toute taille | `boutons-tuiles.spec.ts` (3 tests conditionnels, ignorés selon la taille) | ✅ |
| Journal des erreurs | — | ✗ |
| Notifications système (Gmail, Claude) | `notifications.test.ts` | ◐ pas de test e2e |

## Design (trois thèmes : Verre macOS, Sombre, Clair)

| Élément | Test(s) | Statut |
|---|---|---|
| Accueil complet dans chaque thème, sans chevauchement | `themes.spec.ts` (captures jointes au rapport) | ✅ |
| Aperçu des réglages d'apparence dans chaque thème | `themes.spec.ts` (captures jointes) | ✅ |
| Choix du thème et « Comme Windows » | `parametres.spec.ts` | ✅ |
| Pas de chevauchement, défilement fin, tuiles | `chevauchements.spec.ts`, `defilement.spec.ts`, `tuiles.spec.ts` | ✅ |
| Touches en relief, mouvement, rapidité des clics | `composants.spec.ts`, `mouvement.spec.ts` | ✅ |
| Pages et réglages dans chaque thème (pages autres que l'accueil) | — | ✗ |
| Comparaison d'images (régression visuelle) | — | ✗ volontairement absent : rendu différent entre Windows et Linux |

## Tests unitaires Rust

212 tests dans 37 fichiers. Sans tests : `todos.rs`, `settings/presets.rs`, `http.rs`, `logging.rs`, `layer.rs`,
`music/platform.rs` (code propre à chaque système).

## Limites

- La fenêtre native (encoche, ancrage, barre de Windows) n'existe pas dans le navigateur : vérifier dans l'application.
- Playwright utilise le faux moteur Tauri (`src/lib/testing/fakeBackend.ts`).
