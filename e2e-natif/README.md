# Tests natifs (fenêtre Tauri réelle)

Ces tests lancent l'application compilée avec `tauri-driver` (WebDriver), puis
déplacent la vraie souris du système. Ils vérifient ce que Playwright ne voit pas :
le survol géré par le Rust, le clic et le glisser de l'encoche.

## Lancer

```sh
npm run test:natif   # Linux, sous Xvfb (xvfb-run, xdotool, tauri-driver requis)
```

Windows : pas lancé en CI (voir #446). Le script `e2e-natif/encoche-coin.test.mjs` prévoit
`NATIVE_DRIVER` (chemin de `msedgedriver.exe`). La configuration AppData est sauvegardée puis
restaurée autour des tests, et `nettoyer()` ferme les instances de l'application déjà ouvertes :
ne lancer les tests Windows que lorsque l'application est fermée.

Avant, compiler l'application : `npx tauri build --debug --no-bundle`.

## Ce qui est testé

- `encoche-coin.test.mjs` : encoche ancrée dans le coin haut-droit. Survol (ouverture
  puis repli), logo visible, clic (le bord passe à « aucun »), glisser vers le bord gauche.

## Limites

- **Survol natif hors webview** : WebDriver ne déplace pas la vraie souris ; seul `xdotool` le fait, donc le survol n'est testé qu'avec une souris du système.
- **Windows** : non lancé en CI (#446) ; la souris passe par `souris.ps1`, non vérifiée.
- **Wayland** : pas de souris simulable par xdotool ; seule la session X11 est testée.
- Le client WebDriver est minimal (`session.mjs`) : aucune dépendance npm en plus.
