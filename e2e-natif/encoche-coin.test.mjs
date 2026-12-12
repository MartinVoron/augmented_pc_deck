// Encoche de coin : survol réel de la souris, ouverture et repli du panneau.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { dossierConfig, ouvrirApp, pointEcran, deplacerSouris } from "./session.mjs";

const SOURIS_LOIN = { x: 5, y: 600 };

async function attendreFichier(chemin, delaiMs = 20000) {
  const fin = Date.now() + delaiMs;
  while (!existsSync(chemin)) {
    if (Date.now() > fin) throw new Error(`configuration absente : ${chemin}`);
    await wait(200);
  }
}

test("l'encoche de coin s'ouvre au survol de la souris réelle", { timeout: 90000 }, async () => {
  const dossier = dossierConfig();
  const chemin = join(dossier, "fr.martinvoron.augmented-pc-deck", "config.json");

  // 1er lancement : l'application écrit sa configuration par défaut ; on la place dans le coin.
  const premier = await ouvrirApp(dossier);
  await attendreFichier(chemin);
  await premier.fermer();
  const config = JSON.parse(readFileSync(chemin, "utf8"));
  config.window.dock = "top-right";
  writeFileSync(chemin, JSON.stringify(config));

  const { navigateur, fermer } = await ouvrirApp(dossier);
  try {
    const ancree = await navigateur.attendre(
      () => document.querySelector(".dock")?.dataset.edge === "top-right",
      20000,
    );
    assert.ok(ancree, "encoche ancrée dans le coin haut-droit");

    deplacerSouris(SOURIS_LOIN);
    assert.ok(
      await navigateur.attendre(
        () => !document.querySelector(".dock")?.hasAttribute("data-expanded"),
      ),
      "repliée au départ",
    );

    deplacerSouris(await pointEcran(navigateur, ".dock .notch"));
    assert.ok(
      await navigateur.attendre(() =>
        document.querySelector(".dock")?.hasAttribute("data-expanded"),
      ),
      "ouverte au survol",
    );

    deplacerSouris(SOURIS_LOIN);
    assert.ok(
      await navigateur.attendre(
        () => !document.querySelector(".dock")?.hasAttribute("data-expanded"),
      ),
      "repliée après le survol",
    );
  } finally {
    await fermer();
  }
});
