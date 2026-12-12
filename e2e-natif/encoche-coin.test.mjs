// Encoche de coin, fenêtre réelle : survol, logo, clic et glisser, avec la souris du système.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import {
  appuyerSouris,
  deplacerSouris,
  dossierConfig,
  ouvrirApp,
  pointEcran,
  sauvegarderConfig,
} from "./session.mjs";

// Windows : la configuration réelle de l'utilisateur est sauvegardée puis remise en place.
let restaurer = () => {};
before(() => {
  restaurer = sauvegarderConfig();
});
after(() => restaurer());

const SOURIS_LOIN = { x: 5, y: 600 };
const ECRAN = { largeur: 1280, hauteur: 1024 };

// Ouvre l'application avec l'encoche ancrée dans le coin haut-droit.
// Premier lancement : l'application écrit sa configuration par défaut ; on change le bord.
async function ouvrirEncocheCoin() {
  const dossier = dossierConfig();
  const chemin = join(dossier, "fr.martinvoron.augmented-pc-deck", "config.json");
  const premier = await ouvrirApp(dossier);
  await attendreFichier(chemin);
  await premier.fermer();
  const config = JSON.parse(readFileSync(chemin, "utf8"));
  config.window.dock = "top-right";
  writeFileSync(chemin, JSON.stringify(config));

  const app = await ouvrirApp(dossier);
  const ancree = await app.navigateur.attendre(
    () => document.querySelector(".dock")?.dataset.edge === "top-right",
    60000,
  );
  assert.ok(ancree, "encoche ancrée dans le coin haut-droit");
  return { ...app, chemin, lireDock: () => JSON.parse(readFileSync(chemin, "utf8")).window.dock };
}

async function attendreFichier(chemin, delaiMs = 60000) {
  const fin = Date.now() + delaiMs;
  while (!existsSync(chemin)) {
    if (Date.now() > fin) throw new Error(`configuration absente : ${chemin}`);
    await wait(200);
  }
}

// Survol réel : l'encoche s'ouvre sous la souris et se déplace ; on vise alors sa nouvelle place.
async function survoler(app) {
  deplacerSouris(await pointEcran(app.navigateur, ".dock .notch"));
  assert.ok(
    await app.navigateur.attendre(() =>
      document.querySelector(".dock")?.hasAttribute("data-expanded"),
    ),
    "ouverte au survol",
  );
  // La fenêtre s'agrandit et l'encoche se déplace pendant l'ouverture : on laisse finir.
  await wait(1000);
  return pointEcran(app.navigateur, ".dock .notch");
}

async function attendreDock(app, valeur, delaiMs = 6000) {
  const fin = Date.now() + delaiMs;
  while (Date.now() < fin) {
    if (app.lireDock() === valeur) return true;
    await wait(150);
  }
  return false;
}

test(
  "l'encoche de coin s'ouvre au survol et se replie quand la souris sort",
  { timeout: 240000 },
  async () => {
    const app = await ouvrirEncocheCoin();
    try {
      const { navigateur } = app;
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
      await app.fermer();
    }
  },
);

test("le logo de l'encoche est visible", { timeout: 240000 }, async () => {
  const app = await ouvrirEncocheCoin();
  try {
    const visible = await app.navigateur.execute(() => {
      const logo = document.querySelector(".dock .notch img");
      if (!logo) return false;
      const r = logo.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && logo.complete && logo.naturalWidth > 0;
    });
    assert.ok(visible, "logo visible dans l'encoche repliée");
  } finally {
    await app.fermer();
  }
});

test(
  "un clic sur l'encoche ouvre l'application (la fenêtre se détache du bord)",
  { timeout: 240000 },
  async () => {
    const app = await ouvrirEncocheCoin();
    try {
      deplacerSouris(await survoler(app));
      appuyerSouris("click");
      assert.ok(await attendreDock(app, "none"), "bord remis à « aucun » après le clic");
    } finally {
      await app.fermer();
    }
  },
);

test("glisser l'encoche vers le bord gauche l'y ancre", { timeout: 240000 }, async () => {
  const app = await ouvrirEncocheCoin();
  try {
    const depart = await survoler(app);
    deplacerSouris(depart);
    appuyerSouris("mousedown");
    for (let i = 1; i <= 8; i++) {
      deplacerSouris({
        x: Math.round(depart.x + ((6 - depart.x) * i) / 8),
        y: Math.round(depart.y + ((ECRAN.hauteur / 2 - depart.y) * i) / 8),
      });
      await wait(40);
    }
    deplacerSouris({ x: 6, y: ECRAN.hauteur / 2 });
    await wait(200);
    appuyerSouris("mouseup");
    assert.ok(await attendreDock(app, "left"), "bord « gauche » après le glisser");
  } finally {
    await app.fermer();
  }
});
