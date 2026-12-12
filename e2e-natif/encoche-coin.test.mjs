// Encoche de coin : survol réel de la souris, ouverture et repli du panneau.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dossierConfig, ouvrirApp, pointEcran, deplacerSouris } from "./session.mjs";

const FICHIER = "config.json";

async function attendreFichier(chemin, delaiMs = 20000) {
  const fin = Date.now() + delaiMs;
  while (!existsSync(chemin)) {
    if (Date.now() > fin) throw new Error(`configuration absente : ${chemin}`);
    await new Promise((r) => setTimeout(r, 200));
  }
}

async function attendre(navigateur, condition, delaiMs = 6000) {
  const fin = Date.now() + delaiMs;
  while (Date.now() < fin) {
    if (await navigateur.execute(condition)) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

test("l'encoche de coin s'ouvre au survol de la souris réelle", { timeout: 60000 }, async () => {
  const dossier = dossierConfig();
  // 1er lancement : l'application écrit sa configuration par défaut ; on la place dans le coin.
  const premier = await ouvrirApp(dossier);
  const chemin = join(dossier, "fr.martinvoron.augmented-pc-deck", FICHIER);
  await attendreFichier(chemin);
  await premier.fermer();

  const config = JSON.parse(readFileSync(chemin, "utf8"));
  config.window.dock = "top-right";
  writeFileSync(chemin, JSON.stringify(config));

  const { navigateur, fermer } = await ouvrirApp(dossier);
  try {
    await navigateur.waitUntil(
      async () =>
        navigateur.execute(() => document.querySelector(".dock")?.dataset.edge === "top-right"),
      { timeout: 20000 },
    );

    // Souris loin de l'encoche : replié.
    deplacerSouris({ x: 5, y: 600 });
    assert.ok(
      await attendre(
        navigateur,
        () => !document.querySelector(".dock")?.hasAttribute("data-expanded"),
      ),
      "replié au départ",
    );

    // Souris sur l'encoche : le panneau s'ouvre.
    deplacerSouris(await pointEcran(navigateur, ".dock .notch"));
    assert.ok(
      await attendre(navigateur, () =>
        document.querySelector(".dock")?.hasAttribute("data-expanded"),
      ),
      "ouvert au survol",
    );

    // Souris sortie : le panneau se replie.
    deplacerSouris({ x: 5, y: 600 });
    assert.ok(
      await attendre(
        navigateur,
        () => !document.querySelector(".dock")?.hasAttribute("data-expanded"),
      ),
      "replié après le survol",
    );
  } finally {
    await fermer();
  }
});
