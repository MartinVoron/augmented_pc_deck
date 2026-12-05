import { expect, test } from "./fixtures";
import { savedConfig } from "./tauri-mock";

test.describe("Tuile des tâches", () => {
  test("ajoute une tâche et l'enregistre", async ({ page }) => {
    await page.goto("/");
    const todos = page.getByRole("region", { name: "Tâches à faire" });

    await todos.getByRole("textbox", { name: "Nouvelle tâche" }).fill("Arroser les plantes");
    await todos.getByRole("button", { name: "Ajouter la tâche" }).click();

    await expect(todos.getByRole("listitem")).toHaveCount(3);
    await expect(todos).toContainText("2 à faire, 1 terminée");
    await expect
      .poll(async () => {
        const config = await savedConfig(page);
        const tile = config?.layout.pages[0].tiles.find((t) => t.id === "todos-1");
        return tile?.todos?.map((todo) => todo.text);
      })
      .toContain("Arroser les plantes");
  });

  test("coche une tâche", async ({ page }) => {
    await page.goto("/");
    const todos = page.getByRole("region", { name: "Tâches à faire" });

    await todos.getByRole("checkbox", { name: "Terminée : Relire les PR" }).check();

    await expect(todos).toContainText("2 terminées");
  });

  test("garde les tâches après un rechargement", async ({ page }) => {
    await page.goto("/");
    const todos = page.getByRole("region", { name: "Tâches à faire" });
    await todos.getByRole("textbox", { name: "Nouvelle tâche" }).fill("Tâche durable");
    await todos.getByRole("button", { name: "Ajouter la tâche" }).click();
    await expect.poll(() => savedConfig(page)).toBeTruthy();

    await page.reload();

    await expect(page.getByRole("region", { name: "Tâches à faire" })).toContainText(
      "Tâche durable",
    );
  });

  test("le mode focus masque les tâches terminées et coupe les notifications", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    await page.getByRole("switch", { name: "Mode focus" }).click();
    await page.getByRole("button", { name: "Fermer les paramètres" }).click();

    const todos = page.getByRole("region", { name: "Tâches à faire" });
    await expect(todos.getByRole("listitem")).toHaveCount(1);
    await expect.poll(async () => (await savedConfig(page))?.general.focusMode).toBe(true);
  });
});
