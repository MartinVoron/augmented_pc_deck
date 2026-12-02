import { expect, test } from "./fixtures";
import { emitTauriEvent, savedConfig, tauriCalls } from "./tauri-mock";

const KEY = "timers-1:t1";

/** Le Rust annonce l'état des minuteurs après chaque changement. */
function announce(page: Parameters<typeof emitTauriEvent>[0], status: string) {
  return emitTauriEvent(page, "timers-changed", {
    [KEY]: {
      name: "Thé",
      status,
      durationMs: 240_000,
      remainingMs: 180_000,
      endsAt: status === "running" ? Date.now() + 180_000 : null,
    },
  });
}

test.describe("Tuile des minuteurs", () => {
  test("démarre, met en pause et remet à zéro un compte à rebours", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Minuteurs" });

    await tile.getByRole("button", { name: "Démarrer Thé" }).click();
    await expect
      .poll(async () => (await tauriCalls(page, "timers_start")).map((c) => c.args))
      .toEqual([{ key: KEY, name: "Thé", durationMs: 240_000, alert: null }]);

    await announce(page, "running");
    await tile.getByRole("button", { name: "Mettre en pause Thé" }).click();
    await expect.poll(async () => (await tauriCalls(page, "timers_pause")).length).toBe(1);

    await announce(page, "paused");
    await expect(tile.getByRole("timer", { name: "Temps restant de Thé" })).toHaveText("3:00");
    await tile.getByRole("button", { name: "Remettre à zéro Thé" }).click();
    await expect
      .poll(async () => (await tauriCalls(page, "timers_reset")).map((c) => c.args))
      .toEqual([{ key: KEY }]);
  });

  test("crée un nouveau minuteur et l'enregistre", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("region", { name: "Minuteurs" });

    await tile.getByRole("button", { name: "Nouveau minuteur" }).click();
    const dialog = page.getByRole("dialog", { name: "Nouveau minuteur" });
    await dialog.getByRole("textbox", { name: "Nom" }).fill("Lessive");
    await dialog.getByRole("button", { name: "5 min", exact: true }).click();
    await dialog.getByRole("button", { name: "Créer" }).click();

    await expect(dialog).toHaveCount(0);
    await expect
      .poll(async () => {
        const config = await savedConfig(page);
        const timers = config?.layout.pages[0].tiles.find((t) => t.id === "timers-1")?.timers;
        return timers?.map((t) => [t.name, t.durationSecs]);
      })
      .toEqual([
        ["Thé", 240],
        ["Lessive", 300],
      ]);
  });
});
