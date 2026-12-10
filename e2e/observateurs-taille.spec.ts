import { expect, test } from "./fixtures";

// Changer la taille du panneau réduit l'aperçu de l'encoche : sa zone change de taille
// pendant la notification de son observateur. Le navigateur signale alors « ResizeObserver
// loop » (#378, #412). Ce test échoue si l'avertissement revient.

test("changer la taille du panneau ne déclenche pas « ResizeObserver loop »", async ({ page }) => {
  const warnings: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("ResizeObserver loop")) warnings.push(message.text());
  });
  page.on("pageerror", (error) => {
    if (error.message.includes("ResizeObserver loop")) warnings.push(error.message);
  });

  await page.goto("/");
  for (const [width, height] of [
    [1400, 900],
    [900, 560],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
  }
  await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
  await page
    .getByRole("group", { name: "Bord de l'aperçu" })
    .getByRole("button", { name: "En haut" })
    .click();
  await page.getByRole("combobox", { name: "Taille du panneau ouvert" }).selectOption("large");
  await expect(page.getByTestId("notch-preview")).toHaveAttribute("data-edge", "top");
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );

  expect(warnings).toEqual([]);
});
