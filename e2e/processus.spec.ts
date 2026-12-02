import { expect, test } from "./fixtures";
import { tauriCalls } from "./tauri-mock";

test.describe("Fenêtre des processus", () => {
  test.use({
    tauri: {
      processes_list: [
        { pid: 10, name: "explorer.exe", cpu: 1.2, memory: 120 * 1024 ** 2 },
        { pid: 42, name: "notepad.exe", cpu: 0.1, memory: 8 * 1024 ** 2 },
        { pid: 77, name: "Code.exe", cpu: 6.5, memory: 900 * 1024 ** 2 },
      ],
    },
  });

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("region", { name: "Processeur et mémoire" })
      .getByRole("button", { name: "Voir les processus" })
      .click();
  });

  test("liste les processus, triés par mémoire", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: "Processus" });
    const names = dialog.locator("tbody td.name");

    await expect(names).toHaveText(["Code.exe", "explorer.exe", "notepad.exe"]);
  });

  test("filtre par nom", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: "Processus" });

    await dialog.getByRole("textbox", { name: "Filtrer par nom" }).fill("NOTE");

    await expect(dialog.locator("tbody td.name")).toHaveText(["notepad.exe"]);
  });

  test("arrête un processus après confirmation", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: "Processus" });

    await dialog.getByRole("button", { name: "Arrêter notepad.exe" }).click();
    expect(await tauriCalls(page, "processes_kill")).toEqual([]);
    await dialog.getByRole("button", { name: "Oui, arrêter" }).click();

    await expect(dialog.getByRole("status")).toHaveText("« notepad.exe » a été arrêté.");
    expect((await tauriCalls(page, "processes_kill")).map((c) => c.args)).toEqual([
      { pid: 42, name: "notepad.exe" },
    ]);
  });

  test("se ferme avec Échap", async ({ page }) => {
    await page.keyboard.press("Escape");

    await expect(page.getByRole("dialog", { name: "Processus" })).toHaveCount(0);
  });
});
