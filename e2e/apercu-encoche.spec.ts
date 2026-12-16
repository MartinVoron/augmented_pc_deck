// Aperçu de l'encoche dans la fenêtre normale (#228) : la page de l'encoche et la
// section « Encoche » des paramètres montrent le rendu de l'encoche, sans le Rust.

import { expect, test } from "./fixtures";
import { savedConfig, tauriCalls } from "./tauri-mock";
import type { Page } from "@playwright/test";

/** Aucune commande de la fenêtre ancrée ne doit partir de l'aperçu. */
async function dockCalls(page: Page): Promise<string[]> {
  const calls = await tauriCalls(page);
  return calls
    .map((call) => call.cmd)
    .filter((cmd) => cmd.startsWith("dock_") && cmd !== "dock_status");
}

test("la page de l'encoche montre son rendu, ouvert ou replié, sur le bord choisi", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();

  const preview = page.getByTestId("notch-preview");
  // Bord habituel : le dernier bord d'ancrage (à gauche dans la configuration de départ).
  await expect(preview).toHaveAttribute("data-edge", "left");
  await expect(preview.locator(".dock")).toHaveAttribute("data-edge", "left");
  await expect(preview.locator(".dock")).toHaveAttribute("data-expanded", "true");
  // Les tuiles de la page sont dans l'encoche ouverte.
  await expect(preview.getByRole("region", { name: "Horloge" })).toBeVisible();
  await expect(preview.getByRole("region", { name: "Musique" })).toBeVisible();

  await page.getByRole("button", { name: "En haut" }).click();
  await expect(preview.locator(".dock")).toHaveAttribute("data-edge", "top");
  await expect(page.getByRole("button", { name: "En haut" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByRole("button", { name: "Repliée" }).click();
  await expect(preview.locator(".dock")).not.toHaveAttribute("data-expanded");
  await expect(preview.locator(".panel")).toHaveAttribute("aria-hidden", "true");
  // L'encoche de l'aperçu ne se clique pas : elle n'ouvre rien.
  await expect(preview.getByRole("button", { name: "Ouvrir l'application" })).toHaveCount(0);

  expect(await dockCalls(page)).toEqual([]);
  expect(await savedConfig(page)).toBeUndefined();
});

test("en mode édition, la page de l'encoche reprend sa grille", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Page notch" }).click();
  await page.getByRole("button", { name: "Modifier la disposition" }).click();

  await expect(page.getByTestId("notch-preview")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Supprimer Horloge" })).toBeVisible();
});

test("l'aperçu des paramètres suit la taille du panneau", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
  const preview = page.getByTestId("notch-preview");
  await page
    .getByRole("group", { name: "Bord de l'aperçu" })
    .getByRole("button", { name: "En haut" })
    .click();
  await expect(preview).toHaveAttribute("data-edge", "top");

  const panelWidth = () =>
    preview
      .locator(".dock")
      .evaluate((el) => getComputedStyle(el).getPropertyValue("--panel-width"));
  const small = await panelWidth();
  const smallWidth = await preview.evaluate((el) => el.style.width);

  await page.getByRole("combobox", { name: "Taille du panneau ouvert" }).selectOption("large");
  await expect.poll(async () => (await savedConfig(page))?.window.notchSize).toBe("large");
  await expect.poll(panelWidth).not.toBe(small);
  expect(Number.parseFloat(await preview.evaluate((el) => el.style.width))).toBeGreaterThan(
    Number.parseFloat(smallWidth),
  );

  // Le morceau en cours s'affiche dans l'encoche, comme sur la vraie.
  await expect(preview.locator(".notch")).toContainText("Midnight City");

  expect(await dockCalls(page)).toEqual([]);
});

test("le trait de progression suit le bord choisi dans l'aperçu", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
  const island = page.getByTestId("notch-preview").locator(".island");
  await expect(island.locator("svg.progress")).toBeVisible();

  // Le trait couvre le fond noir, sur chaque bord, sans décalage.
  for (const name of ["En haut", "À gauche"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(island.locator("svg.progress")).toHaveAttribute(
      "data-edge",
      name === "En haut" ? "top" : "left",
    );
    const boxes = await island.evaluate((el) => {
      const box = (e: Element) => {
        const b = e.getBoundingClientRect();
        return {
          x: Math.round(b.x),
          y: Math.round(b.y),
          w: Math.round(b.width),
          h: Math.round(b.height),
        };
      };
      return { svg: box(el.querySelector("svg.progress")!), body: box(el.querySelector(".body")!) };
    });
    expect(boxes.svg).toEqual(boxes.body);
  }
});

test("la page de l'encoche affiche seulement ses tuiles, comme une page normale", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Page notch" }).click();

  await expect(page.getByRole("region", { name: "Horloge" })).toBeVisible();
  // Pas d'aperçu de l'encoche autour des tuiles.
  await expect(page.getByTestId("notch-preview")).toHaveCount(0);
});
