# L'encoche décide dans une machine pure, un adaptateur Tauri exécute

`src-tauri/src/dock/` mêle des décisions (est-ce un glisser ? faut-il ouvrir le panneau ?
le bureau a-t-il refusé de placer la fenêtre ?) et des appels à la fenêtre native, que ni
`cargo test` ni Playwright n'atteignent. Les correctifs propres à Wayland, ceux qui changent
le plus, n'étaient donc pas testés.

Chaque décision passe désormais par une **machine de l'encoche** : une structure sans accès
à Tauri, qui reçoit des évènements avec l'heure (`handle(event, now)`) et rend un ordre.
Les faits du système (session Wayland, réglages, position de la souris, écran) arrivent
dans les évènements ; le temps aussi, pour tester les délais sans attendre. L'**adaptateur**
(les fonctions Tauri de `dock/mod.rs`) lit ces faits, appelle la machine, puis exécute
l'ordre (lire la fenêtre, ancrer, enregistrer le bord). Les tests de la machine décrivent
le comportement sans fenêtre.

Le passage se fait par étapes, une décision à la fois (#131) : d'abord la fin du glisser
(`dock/drag.rs`), puis le survol, le placement et l'application du réglage.

## Options écartées

- **Simuler Tauri** (fausse fenêtre derrière un trait) : les tests auraient vérifié des
  appels de fenêtre plutôt que des décisions, et cassé à chaque changement d'appel.
- **Tester seulement à la main sous Windows et Wayland** : c'était la situation de départ,
  et les régressions revenaient.
- **Une seule grande machine dès le départ** : trop de code fragile changé d'un coup.
