import { expect, test } from "./fixtures";
import { tauriCalls, savedConfig } from "./tauri-mock";

const PRESET_FILE = JSON.stringify({
  format: "augmented-pc-deck/apparence",
  version: 1,
  name: "Importé",
  appearance: { theme: "light", blur: 100, custom: { app: { color: "#00ff00", opacity: 100 } } },
});

/** Message de la section Préréglages (les autres sections ont aussi un statut). */
function statusOf(page: import("@playwright/test").Page) {
  return page.getByRole("region", { name: "Préréglages" }).getByRole("status");
}

/** Ouvre la sous-page Apparence des paramètres. */
async function openAppearance(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
  await page.getByRole("button", { name: "Apparence" }).click();
}

test.describe("Préréglages d'apparence", () => {
  test("enregistre les réglages, les réapplique puis les renomme et supprime", async ({ page }) => {
    await openAppearance(page);
    await page.getByLabel("Couleur : Application").fill("#112233");
    await page
      .getByRole("radiogroup", { name: "Thème" })
      .getByText("Clair", { exact: true })
      .click();

    const name = page.getByRole("textbox", { name: "Nom du préréglage" });

    await name.fill("Nuit");
    await page.getByRole("button", { name: "Enregistrer les réglages actuels" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearancePresets?.[0]?.name)
      .toBe("Nuit");

    await page.getByRole("button", { name: "Réinitialiser" }).click();
    await expect.poll(async () => (await savedConfig(page))?.appearance?.custom).toBeUndefined();

    await page.getByRole("button", { name: "Appliquer Nuit" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.app?.color)
      .toBe("#112233");
    await expect.poll(async () => (await savedConfig(page))?.appearance?.theme).toBe("light");

    await page.getByRole("button", { name: "Renommer Nuit" }).click();
    await page.getByRole("textbox", { name: "Nouveau nom de Nuit" }).fill("Soir");
    await page.getByRole("button", { name: "Valider" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearancePresets?.[0]?.name)
      .toBe("Soir");

    await page.getByRole("button", { name: "Supprimer Soir" }).click();
    await expect.poll(async () => (await savedConfig(page))?.appearancePresets).toEqual([]);
    await expect(page.getByText("Aucun préréglage enregistré.")).toBeVisible();
  });

  test("refuse un nom déjà pris", async ({ page }) => {
    await openAppearance(page);
    const name = page.getByRole("textbox", { name: "Nom du préréglage" });
    await name.fill("Nuit");
    await page.getByRole("button", { name: "Enregistrer les réglages actuels" }).click();
    await expect.poll(async () => (await savedConfig(page))?.appearancePresets?.length).toBe(1);

    await name.fill("nuit");
    await page.getByRole("button", { name: "Enregistrer les réglages actuels" }).click();
    await expect(statusOf(page)).toHaveText("Un préréglage porte déjà ce nom.");
    await expect(statusOf(page)).toHaveClass(/failed/);
  });

  test("exporte un préréglage vers le fichier choisi", async ({ page }) => {
    await openAppearance(page);
    await page.getByLabel("Couleur : Application").fill("#445566");
    await page.getByRole("textbox", { name: "Nom du préréglage" }).fill("Jour");
    await page.getByRole("button", { name: "Enregistrer les réglages actuels" }).click();
    await expect.poll(async () => (await savedConfig(page))?.appearancePresets?.length).toBe(1);

    await page.evaluate(
      () => ((window as unknown as { __dialogPath: string }).__dialogPath = "/tmp/jour.json"),
    );
    await page.getByRole("button", { name: "Exporter Jour" }).click();
    await expect(statusOf(page)).toHaveText("Préréglage « Jour » exporté.");

    const [write] = await tauriCalls(page, "appearance_preset_write");
    const args = write.args as { path: string; content: string };
    expect(args.path).toBe("/tmp/jour.json");
    expect(JSON.parse(args.content)).toMatchObject({
      format: "augmented-pc-deck/apparence",
      name: "Jour",
      appearance: { custom: { app: { color: "#445566" } } },
    });
  });

  test("refuse un fichier qui n'est pas un préréglage", async ({ page }) => {
    await page.route("**/*", (route) => route.fallback());
    await openAppearance(page);
    await page.evaluate(() => {
      (window as unknown as { __dialogPath: string }).__dialogPath = "/tmp/autre.json";
    });
    await page.getByRole("button", { name: "Importer…" }).click();
    await expect(statusOf(page)).toHaveText("Ce fichier n'est pas un préréglage d'apparence.");
  });
});

test.describe("Import de préréglage", () => {
  test.use({ tauri: { appearance_preset_read: PRESET_FILE } });

  test("importe un préréglage sous un nom libre", async ({ page }) => {
    await openAppearance(page);
    await page.evaluate(() => {
      const w = window as unknown as { __dialogPath: string };
      w.__dialogPath = "/tmp/importe.json";
    });
    await page.getByRole("button", { name: "Importer…" }).click();
    await expect(statusOf(page)).toHaveText("Préréglage « Importé » importé.");
    await expect
      .poll(async () => (await savedConfig(page))?.appearancePresets?.[0]?.appearance.theme)
      .toBe("light");
  });
});

test.describe("Préréglage avec image de fond", () => {
  test("copie l'image pour le préréglage et libère l'image précédente à l'application", async ({
    page,
  }) => {
    await openAppearance(page);
    await page.evaluate(() => {
      (window as unknown as { __dialogPath: string }).__dialogPath = "/tmp/fond.png";
    });
    await page.getByRole("button", { name: "Choisir une image ou une vidéo…" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.background)
      .toBe("fond-1.png");

    await page.getByRole("textbox", { name: "Nom du préréglage" }).fill("Fond");
    await page.getByRole("button", { name: "Enregistrer les réglages actuels" }).click();
    await expect
      .poll(
        async () =>
          (await savedConfig(page))?.appearancePresets?.[0]?.appearance.custom?.background,
      )
      .toBe("fond-2.png");

    await page.getByRole("button", { name: "Appliquer Fond" }).click();
    await expect
      .poll(async () =>
        (await tauriCalls(page, "appearance_background_remove")).map(
          (call) => (call.args as { name: string }).name,
        ),
      )
      .toContain("fond-1.png");
    await expect(statusOf(page)).toHaveText("Préréglage « Fond » appliqué.");
  });
});
