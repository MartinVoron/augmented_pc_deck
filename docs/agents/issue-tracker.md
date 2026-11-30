# Suivi des issues : GitHub

Les issues et les spécifications de ce dépôt sont des issues GitHub
(`MartinVoron/augmented_pc_deck`). Les skills passent par la CLI `gh`.

## Règles du projet (voir `CLAUDE.md` et `CONTRIBUTING.md`)

- Titres, corps et commentaires d'issues **en français**.
- Pas de travail sans issue : la branche porte son numéro (`<type>/<numéro>-<description>`).
- Créer des issues uniquement dans ce dépôt, jamais dans `mattpocock/skills`.

## Commandes

- **Créer** : `gh issue create --title "..." --body "..."` (heredoc pour un corps sur plusieurs lignes).
- **Lire** : `gh issue view <numéro> --json number,title,body,labels,comments`.
- **Lister** : `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'`, avec `--label` et `--state` si besoin.
- **Sous-issue** : `gh issue create --parent <parent> ...`, ou `gh issue edit <parent> --add-sub-issue <enfant>` (`gh` 2.94+). Sans sous-issues : `Fait partie de #<parent>` en haut du corps de l'enfant.
- **Blocage** : dépendances natives de GitHub, `gh issue create --blocked-by <n>,<n> ...` ou `gh issue edit <enfant> --add-blocked-by <bloquante>` (`gh` 2.94+). À défaut : ligne `Bloquée par : #<n>, #<n>` en haut du corps. Une issue est débloquée quand toutes ses bloquantes sont fermées.
- **Compter les blocages ouverts** : `gh api repos/MartinVoron/augmented_pc_deck/issues/<n> --jq .issue_dependencies_summary.blocked_by` (0 = on peut commencer).
- **Commenter** : `gh issue comment <numéro> --body "..."`.
- **Labels** : `gh issue edit <numéro> --add-label "..."` / `--remove-label "..."` (noms dans `docs/agents/triage-labels.md`).
- **Fermer** : commenter l'explication avec `gh issue comment`, puis `gh issue close <numéro>`.

## Pull requests comme demandes

**PR traitées comme des demandes : non.** _(Passer à `oui` si les PR externes doivent passer par `/triage`.)_

## Quand un skill dit « publier dans le suivi des issues »

Créer une issue GitHub.

## Quand un skill dit « récupérer le ticket »

Le lire comme dans **Lire** ci-dessus.

## Wayfinder

Utilisé par `/wayfinder`. La **carte** est une issue unique, ses **enfants** sont les tickets.

- **Carte** : issue avec le label `wayfinder:map` (Notes / Décisions prises / Zones floues).
- **Ticket enfant** : sous-issue de la carte, label `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`), assignée à la personne qui la prend.
- **Prochain ticket** : `gh api --paginate repos/MartinVoron/augmented_pc_deck/issues/<carte>/sub_issues --jq '.[] | select(.state == "open" and (.assignees | length) == 0 and .issue_dependencies_summary.blocked_by == 0) | "#\(.number) \(.title)"'` ; le premier gagne.
- **Prendre** : `gh issue edit <n> --add-assignee @me`.
- **Résoudre** : commenter la réponse, fermer, puis ajouter un résumé avec lien dans « Décisions prises » de la carte.
