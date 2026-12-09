// Encoche repliée : une alerte d'une autre application remplace le morceau, puis disparaît (#404).
import { emitTauriEvent } from "./tauri-mock";
import { expect, test } from "./fixtures";

const alert = {
  id: 7,
  app: "Messagerie",
  title: "Nouveau message",
  body: "Salut, tu es là ?",
  receivedAt: 0,
};

for (const theme of ["light", "dark"] as const) {
  test.describe(`Encoche avec une alerte (${theme})`, () => {
    test.use({
      tauri: {
        dock_status: { edge: "top", expanded: false },
        music_now_playing: null,
        timers_list: {},
        alerts_recent: [],
      },
      deviceScaleFactor: 2,
    });

    test("affiche l'application et le titre de l'alerte", async ({ page }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      await emitTauriEvent(page, "alert-received", alert);
      const notch = page.getByRole("button", { name: "Ouvrir l'application" });
      await expect(notch.locator(".alert-app")).toHaveText("Messagerie");
      await expect(notch.locator(".label")).toHaveText("Nouveau message");
      await notch.screenshot({ path: `test-results/encoche-alerte-${theme}.png` });
    });
  });
}
