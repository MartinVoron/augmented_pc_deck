import { expect, test } from "./fixtures";
import { tauriCalls } from "./tauri-mock";
import { fail } from "../src/lib/testing/fakeBackend";

test.describe("Tableau de bord", () => {
  test("affiche l'accueil avec ses tuiles et la version", async ({ page, pageErrors }) => {
    await page.goto("/");

    await expect(page.getByRole("tab", { name: "Accueil" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    for (const title of ["Horloge", "Météo", "Claude", "Gmail", "Musique", "GitHub"]) {
      await expect(page.getByRole("region", { name: title })).toBeVisible();
    }
    await expect(page.getByText("Augmented PC Deck 0.1.0")).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("montre les données renvoyées par le moteur", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("region", { name: "Météo" })).toContainText("9°");
    await expect(page.getByRole("button", { name: /7 non lus/ })).toBeVisible();
    await expect(page.getByRole("region", { name: "Musique" })).toContainText("Midnight City");
    await expect(page.getByRole("button", { name: "PR à relire : 1" })).toBeVisible();
    await expect(page.getByRole("meter", { name: "Processeur" })).toBeVisible();
  });

  test("envoie les commandes de lecture de musique", async ({ page }) => {
    await page.goto("/");
    const music = page.getByRole("region", { name: "Musique" });

    await music.getByRole("button", { name: "Morceau suivant" }).click();
    await music.getByRole("button", { name: "Mettre en pause" }).click();

    await expect
      .poll(async () => (await tauriCalls(page, "music_control")).map((c) => c.args?.action))
      .toEqual(["next", "playPause"]);
  });

  test("lance un raccourci d'application", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "VS Code" }).click();

    await expect
      .poll(async () => (await tauriCalls(page, "launcher_launch")).map((c) => c.args))
      .toEqual([{ target: "C:\\Code.exe", args: "" }]);
  });

  test("passe d'une page à l'autre", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("tab", { name: "Travail" }).click();

    await expect(page.getByRole("tab", { name: "Travail" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("region", { name: "Horloge" })).toHaveCount(0);
  });
});

test.describe("Moteur en panne", () => {
  test.use({ tauri: { app_version: fail("other", "panne") } });

  test("signale un moteur Tauri injoignable", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText("Le moteur Tauri n'est pas joignable : panne")).toBeVisible();
  });
});
