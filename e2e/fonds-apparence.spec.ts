import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

async function openAppearance(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
  await page.getByRole("button", { name: "Apparence" }).click();
}

test.describe("Apparence : couleur d'écriture", () => {
  test("règle l'écriture de l'application et des boutons, puis la remet", async ({ page }) => {
    await openAppearance(page);
    const html = page.locator("html");

    await page.getByLabel("Couleur d'écriture : Application").fill("#00ff00");
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.app?.text)
      .toBe("#00ff00");
    await expect
      .poll(() => html.evaluate((el) => el.style.getPropertyValue("--color-text")))
      .toBe("#00ff00");
    await expect
      .poll(() => html.evaluate((el) => el.style.getPropertyValue("--color-text-muted")))
      .toBe("rgb(0 255 0 / 0.7)");

    await page.getByRole("button", { name: "Boutons" }).click();
    await page.getByLabel("Couleur d'écriture des boutons : Application").fill("#ffff00");
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.buttons?.app?.text)
      .toBe("#ffff00");
    await expect
      .poll(() => html.evaluate((el) => el.style.getPropertyValue("--key-fg")))
      .toBe("#ffff00");

    await page
      .getByRole("navigation", { name: "Sous-pages d'apparence" })
      .getByRole("button", { name: "Thème" })
      .click();
    // Réinitialiser la sous-page Thème efface l'écriture de l'application, pas celle des boutons.
    await page.getByRole("button", { name: "Réinitialiser" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.app?.text)
      .toBeUndefined();
    await expect
      .poll(() => html.evaluate((el) => el.style.getPropertyValue("--color-text")))
      .toBe("");
  });

  test("règle l'écriture de la page de l'encoche sans toucher à l'application", async ({
    page,
  }) => {
    await openAppearance(page);
    await page.getByLabel("Couleur d'écriture : Page de l'encoche").fill("#ff00ff");

    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.notchPage?.text)
      .toBe("#ff00ff");
    await expect
      .poll(() => page.locator("html").evaluate((el) => el.style.getPropertyValue("--color-text")))
      .toBe("");
  });
});

test.describe("Apparence : fond image ou vidéo", () => {
  test("une image de fond devient transparente avec son curseur", async ({ page }) => {
    await openAppearance(page);
    await page.evaluate(() => {
      (window as unknown as { __dialogPath: string }).__dialogPath = "/tmp/fond.png";
    });
    await page.getByRole("button", { name: "Choisir une image ou une vidéo…" }).click();
    await expect
      .poll(async () => (await savedConfig(page))?.appearance?.custom?.background)
      .toBe("fond-1.png");

    const opacity = page.getByLabel("Transparence du fond");
    await opacity.focus();
    // Chaque flèche enregistre la valeur : on attend chaque enregistrement avant la suivante.
    for (const value of [95, 90, 85, 80]) {
      await page.keyboard.press("ArrowLeft");
      // Attendre la valeur affichée avant la flèche suivante : sous charge, une flèche
      // pressée trop tôt peut ne pas être enregistrée.
      await expect(opacity).toHaveValue(String(value));
      await expect
        .poll(async () => (await savedConfig(page))?.appearance?.custom?.backgroundOpacity)
        .toBe(value);
    }
    await expect
      .poll(() => page.locator("html").evaluate((el) => el.style.getPropertyValue("--app-bg")))
      .toContain("linear-gradient(rgb(10 11 14 / 0.2)");
  });

  test.describe("vidéo", () => {
    test.use({ tauri: { appearance_background_import: "fond-2.webm" } });

    test("une vidéo de fond est muette, en boucle, sous le contenu", async ({ page }) => {
      await page.route("**/fond-test.webm", (route) =>
        route.fulfill({ path: "e2e/media/fond.webm", contentType: "video/webm" }),
      );
      await openAppearance(page);
      await page.evaluate(() => {
        (window as unknown as { __dialogPath: string }).__dialogPath = "/tmp/fond.webm";
      });
      await page.getByRole("button", { name: "Choisir une image ou une vidéo…" }).click();
      await expect
        .poll(async () => (await savedConfig(page))?.appearance?.custom?.background)
        .toBe("fond-2.webm");

      // Le faux moteur répond un chemin que le navigateur ne lit pas (protocole asset:) :
      // la vidéo est ensuite pointée vers un fichier de test pour vérifier son rendu.
      const video = page.locator("video.backdrop");
      await expect(video).toHaveCount(1);
      await video.evaluate((el: HTMLVideoElement) => el.setAttribute("src", "/fond-test.webm"));
      await expect(video).toHaveAttribute("loop", "");
      await expect(video).toHaveJSProperty("muted", true);
      await expect(video).toHaveCSS("position", "fixed");
    });

  });

  test.describe("vidéo avec animations réduites", () => {
    test.use({
      tauri: {
        appearance_background_import: "fond-2.webm",
        appearance_background_path: "/fond-test.webm",
      },
    });

    test("la vidéo choisie se lit même si Windows réduit les animations", async ({ page }) => {
      await page.route("**/fond-test.webm", (route) =>
        route.fulfill({ path: "e2e/media/fond.webm", contentType: "video/webm" }),
      );
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openAppearance(page);
      await page.evaluate(() => {
        (window as unknown as { __dialogPath: string }).__dialogPath = "/tmp/fond.webm";
      });
      await page.getByRole("button", { name: "Choisir une image ou une vidéo…" }).click();
      const video = page.locator("video.backdrop");
      await expect(video).toHaveCount(1);

      await expect
        .poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime))
        .toBeGreaterThan(0.2);
      await expect(video).toHaveJSProperty("paused", false);
    });
  });
});
