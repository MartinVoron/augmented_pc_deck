# Le Rust garde opaques les parties de la config qu'il ne lit pas

Le Rust ne type dans `config.json` que ce qu'il lit lui-même (`version`, `general`, `window`).
Les autres sections (`layout`, `github`, `gmail`, `appearance` et toute section future) sont
gardées telles quelles, en JSON, sans être comprises : un réglage de tuile ne demande plus de
toucher au Rust, et un champ inconnu survit à l'enregistrement. L'interface applique les
défauts de ces sections et remplace toute valeur illisible par son défaut. Les migrations de
version restent toutes dans le Rust, sur le JSON brut, avant toute lecture.

Chaque écrivain (l'interface, l'encoche, les notifications) modifie une section de premier
niveau à la fois, appliquée par le Rust sous verrou sur la config à jour, au lieu de renvoyer
la config entière : personne n'écrase plus le travail d'un autre.

## Options écartées

- **Le Rust source du schéma, types TypeScript générés** (ts-rs, specta) : une dépendance de
  build en plus, et chaque option de tuile aurait encore demandé de toucher au Rust, contre la
  règle « une tuile = un dossier » du registre des types de tuiles.
- **Des modifications champ par champ** (JSON Patch) : plus fin que nécessaire ; une section
  à la fois suffit à supprimer les conflits entre écrivains.
