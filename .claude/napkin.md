# Napkin Runbook

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".

## Execution & Validation (Highest Priority)
1. **[2026-11-30] Prettier ignore les `.md`**
   Do instead: mettre en forme la documentation à la main ; `npm run lint:front` ne la vérifie pas.
2. **[2026-11-30] WebKitGTK ignore un `calc()` en pourcentage dans `rgb()`**
   Do instead: écrire les opacités calculées comme des nombres (`0.38`), voir `src/lib/theme.css`.
3. **[2026-12-01] Un test vitest qui appelle le Rust passe par le faux moteur partagé**
   Do instead: `vi.mock("@tauri-apps/api/core", …)` puis `useFakeBackend(overrides, config)` (`src/lib/testing/vitest.ts`) ; lire `backend.config` et `backend.callsTo(…)` ; envelopper dans `vi.waitFor` une vérification du DOM qui suit un enregistrement. Pas de `switch (command)` à la main.
4. **[2026-12-01] Sous Playwright, l'encoche ouverte reste à sa taille repliée**
   Do instead: le ressort de `DockedView` n'avance pas ; mesurer `.panel` et ses enfants (ils ont leur taille même cachés), et pour une capture forcer `.island { width: var(--panel-width); height: var(--panel-height) }`. Le contour (`notchPath`, fond noir, trait de progression) suit le ressort et reste replié : pas de capture fidèle de l'encoche ouverte.
   Repliée avec une activité (musique, minuteur), l'encoche part de 160 px et s'allonge : attendre ~1,5 s avant une capture, sinon son contenu paraît coupé.
5. **[2026-12-01] En mode édition, le contenu des tuiles n'est pas monté**
   Do instead: dans un test Playwright, vérifier l'effet d'un réglage de tuile (ville, raccourcis) après `page.reload()` : le faux moteur garde la configuration et la page revient hors édition.
6. **[2026-12-01] Les transitions Svelte demandent `element.animate`, absent de jsdom**
   Do instead: `src/test-setup.ts` fournit une animation factice qui finit tout de suite ; une fenêtre avec `transition:…|global` disparaît donc au tick suivant dans vitest.
7. **[2026-12-02] La configuration lue a toujours la page de l'encoche (`notch: true`) en dernier**
   Do instead: `withDefaults` l'ajoute si elle manque ; dans un test qui compare les pages enregistrées, attendre « Page notch » à la fin, et compter `regularPages` plutôt que `pages.length`.

7. **[2026-12-02] Une liste de tuile ne défile pas : `use:fitItems` cache ce qui dépasse**
   Do instead: donner à la liste une hauteur bornée (`flex: 1; min-height: 0; overflow: hidden`) dans un parent en `height: 100%`, puis `use:fitItems={(n) => (hidden = n)}` et `<HiddenCount count={hidden} />` ; `e2e/defilement.spec.ts` vérifie toutes les tuiles remplies.

8. **[2026-12-02] Playwright n'émule pas `screen.availWidth` (option `screen` sans effet)**
   Do instead: le redéfinir par `page.addInitScript` (voir `fakeScreen` dans `e2e/formats.spec.ts`) ; la taille de la fenêtre se vérifie par les appels `plugin:window|set_size` du faux moteur.

## Shell & Command Reliability
1. **[2026-11-30] Les tests Rust demandent les bibliothèques GTK et WebKit**
   Do instead: dans un conteneur neuf, lancer `apt-get install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libdbus-1-dev libssl-dev` (liste de `ci.yml`) avant `cargo test`, et `npm ci` avant vitest.
2. **[2026-11-30] La CLI `gh` est installée et connectée (compte MartinVoron)**
   Do instead: créer issues et PR avec `gh`, en français ; voir `docs/agents/issue-tracker.md`.

## Domain Behavior Guardrails
1. **[2026-12-01] Pas de valeur visuelle en dur**
   Do instead: utiliser les variables de `theme.css` et vérifier les thèmes Sombre, Verre macOS et Clair.
2. **[2026-12-01] Un bouton est une touche partagée (`src/lib/keys.css`)**
   Do instead: ajouter `class="key"` (+ `small`, `icon`, `round`, `primary`, `danger`) ; une règle `button {}` d'un composant s'écrit `button:not(.key)` sinon elle écrase la touche. Ne pas nommer une autre classe `key`.

3. **[2026-12-02] `window.lastDock` est tenu par le Rust (`ConfigStore::update`)**
   Do instead: ne pas l'écrire depuis l'interface ; ancrer en changeant `window.dock`, le dernier bord suit tout seul (le faux moteur fait pareil).
4. **[2026-12-02] Pas de raccourci global sous Wayland**
   Do instead: le greffon `global-shortcut` n'est ajouté que si `shortcut::supported()` ; sous Wayland, le bureau lance `augmented-pc-deck --toggle-notch`, reçu par `single_instance_plugin`.

5. **[2026-12-02] `RELEASES.md` garde la liste de fichiers des versions déjà écrites**
   Do instead: pour corriger les fichiers d'une ancienne version (ex. 0.1.0 sans Linux), modifier sa cellule `<details>` une fois ; `node scripts/version/version.mjs releases` la conserve ensuite.

## User Directives
1. **[2026-11-30] Tout en français, simple et lisible**
   Do instead: écrire en français issues, commits, PR, docs ; seuls les identifiants du code restent en anglais.
