import { defaultConfig } from "../src/lib/testing/fakeBackend";
import type { TileConfig } from "../src/lib/grid/defaultLayout";
import { expect, test } from "./fixtures";
import { tauriCalls } from "./tauri-mock";

test.describe("Tuile des scripts", () => {
  test.use({
    tauri: {
      settings_get: (() => {
        const config = defaultConfig();
        config.layout.pages[0].tiles.push({
          id: "scripts-1",
          kind: "scripts",
          title: "Scripts",
          size: "8x4",
          scripts: [{ id: "script-1", name: "Sauvegarde", command: "sauvegarde.bat" }],
        } as TileConfig);
        return config;
      })(),
    },
  });

  test("lance le script au clic, et rien avant", async ({ page }) => {
    await page.goto("/");
    expect(await tauriCalls(page, "scripts_run")).toHaveLength(0);
    await page.getByRole("button", { name: "Sauvegarde" }).click();
    await expect
      .poll(async () => (await tauriCalls(page, "scripts_run")).map((c) => c.args))
      .toEqual([{ program: "sauvegarde.bat", args: "" }]);
  });

  test("ajoute puis supprime un script depuis le mode édition", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Modifier la disposition" }).click();
    await page
      .getByRole("region", { name: "Scripts" })
      .getByRole("button", { name: "Réglages de Scripts" })
      .click();
    await page
      .getByRole("dialog", { name: "Réglages de Scripts" })
      .getByRole("button", { name: "Scripts…" })
      .click();

    const dialog = page.getByRole("dialog", { name: /Scripts de/ });
    await dialog.getByRole("button", { name: "Ajouter un script" }).click();
    await dialog.getByRole("textbox", { name: "Nom", exact: true }).fill("Build");
    await dialog.getByRole("textbox", { name: "Commande" }).fill("npm");
    await dialog.getByRole("textbox", { name: "Arguments" }).fill("run build");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();
    await expect(dialog.getByRole("listitem")).toHaveCount(2);

    await dialog.getByRole("button", { name: "Supprimer Build" }).click();
    await expect(dialog.getByRole("listitem")).toHaveCount(1);
  });
});
