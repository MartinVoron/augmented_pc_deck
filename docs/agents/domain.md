# Documentation du domaine

Comment les skills d'ingénierie lisent la documentation du domaine de ce dépôt.
Organisation : **un seul contexte** (`GLOSSARY.md` et `docs/adr/` à la racine).

## Avant d'explorer, lire

- **`GLOSSARY.md`** à la racine : le vocabulaire du projet (tuile, page, dock, module…).
- **`docs/adr/`** : les décisions d'architecture qui touchent la zone concernée.

Si ces fichiers n'existent pas, **continuer sans le signaler** et sans proposer de les créer.
Le skill `/domain-modeling` (appelé par `/grill-with-docs` et `/improve-codebase-architecture`)
les crée au fur et à mesure, quand un terme ou une décision est tranché.

## Structure

```
/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-<decision>.md
│   └── 0002-<decision>.md
└── src/
```

`GLOSSARY.md` et les ADR sont rédigés **en français**, comme le reste de la documentation.

## Utiliser le vocabulaire du glossaire

Quand un texte nomme un concept du domaine (titre d'issue, proposition de refonte, hypothèse,
nom de test), employer le terme défini dans `GLOSSARY.md`, sans synonyme.

Si le concept n'y est pas encore, c'est soit un mot que le projet n'utilise pas (à revoir),
soit un vrai manque (à noter pour `/domain-modeling`).

## Signaler les contradictions avec un ADR

Si une proposition contredit un ADR existant, le dire clairement au lieu de passer outre :

> _Contredit l'ADR-0003 (…), mais mérite d'être rediscuté parce que…_
