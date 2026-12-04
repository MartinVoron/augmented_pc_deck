// Tous les boutons d'une tuile restent accessibles, quelle que soit sa taille (#238) :
// chacun est visible et entièrement dans la tuile, sans défilement. Les éléments d'une
// liste coupée (« + N autres », action fitItems) ne comptent pas.

import type { Locator, Page } from "@playwright/test";
import type { TileConfig } from "../src/lib/grid/defaultLayout";
import type { TileSize } from "../src/lib/grid/types";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Chaque type de tuile, avec les boutons qu'il doit montrer à toutes les tailles. */
const TILES: { kind: string; title: string; buttons: string[]; extra?: object }[] = [
  {
    kind: "launcher",
    title: "Raccourcis",
    buttons: [],
    extra: {
      shortcuts: range(6).map((i) => ({ id: `s${i}`, name: `App ${i}`, target: `C:\\${i}.exe` })),
    },
  },
  { kind: "processes", title: "Processeur et mémoire", buttons: ["Voir les processus"] },
  {
    kind: "timers",
    title: "Minuteurs",
    buttons: ["Minuteurs", "Chrono", "Pomodoro"],
    extra: {
      timers: range(3).map((i) => ({ id: `m${i}`, name: `Minuteur ${i}`, durationSecs: 60 })),
    },
  },
  {
    kind: "todos",
    title: "Tâches à faire",
    buttons: ["Nouvelle tâche", "Ajouter la tâche", "Supprimer les tâches terminées"],
    extra: {
      todos: [
        ...range(3).map((i) => ({ id: `t${i}`, text: `Tâche ${i}`, done: false })),
        { id: "fini", text: "Tâche finie", done: true },
      ],
    },
  },
  {
    kind: "music",
    title: "Musique",
    buttons: ["Morceau précédent", "Mettre en pause", "Morceau suivant"],
  },
  { kind: "github", title: "GitHub", buttons: ["Ouvrir sur GitHub", "Actualiser"] },
  { kind: "gmail", title: "Gmail", buttons: ["Actualiser"] },
  { kind: "claude", title: "Claude", buttons: ["Effacer les notifications"] },
  { kind: "clock", title: "Horloge", buttons: [] },
  { kind: "weather", title: "Météo", buttons: ["Actualiser la météo"] },
];

/** Tailles proposées et personnalisées, dont les plus basses et les plus étroites. */
const SIZES: TileSize[] = ["4x4", "8x4", "12x4", "4x8", "8x8"];

/** Une page par type de tuile, chacune avec une seule tuile de la taille `size`. */
function onePagePerTile(size: TileSize) {
  const config = defaultConfig();
  config.layout.pages = TILES.map(({ kind, title, extra }, i) => ({
    id: kind,
    name: title,
    home: i === 0,
    tiles: [{ id: `${kind}-1`, kind, title, size, ...extra } as TileConfig],
  }));
  return config;
}

/**
 * Boutons et champs de la tuile qu'on ne peut pas atteindre : cachés (hors liste
 * coupée et onglet inactif) ou coupés par le bord de la tuile ou d'un de ses blocs.
 */
async function unreachableControls(tile: Locator): Promise<string[]> {
  return tile.evaluate((root) => {
    const found: string[] = [];
    const controls = root.querySelectorAll<HTMLElement>(
      "button, input, select, textarea, a[href], [role=button], [role=tab]",
    );
    for (const control of controls) {
      const name =
        control.getAttribute("aria-label") || control.textContent?.trim() || control.tagName;
      if (!control.checkVisibility()) {
        // Élément d'une liste (coupée par fitItems, ou bouton montré au survol) ou
        // d'un onglet inactif : normal.
        if (!control.closest("li, [hidden]")) found.push(`${name} caché`);
        continue;
      }
      const box = control.getBoundingClientRect();
      for (let parent = control.parentElement; parent; parent = parent.parentElement) {
        if (parent === root || getComputedStyle(parent).overflow !== "visible") {
          const frame = parent.getBoundingClientRect();
          const cut =
            box.left < frame.left - 0.5 ||
            box.right > frame.right + 0.5 ||
            box.top < frame.top - 0.5 ||
            box.bottom > frame.bottom + 0.5;
          if (cut) {
            found.push(`${name} coupé`);
            break;
          }
        }
        if (parent === root) break;
      }
    }
    return found;
  });
}

async function openPage(page: Page, title: string): Promise<Locator> {
  await page.getByRole("navigation", { name: "Pages" }).getByText(title, { exact: true }).click();
  const tile = page.getByRole("region", { name: title });
  await expect(tile).toBeVisible();
  return tile;
}

for (const size of SIZES) {
  test.describe(`Tuiles ${size}`, () => {
    test.use({ tauri: { settings_get: onePagePerTile(size) } });

    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto("/");
    });

    for (const { title, buttons } of TILES) {
      test(`${title} : tous les boutons sont accessibles`, async ({ page }) => {
        const tile = await openPage(page, title);
        for (const name of buttons) {
          await expect(
            tile
              .getByRole("button", { name, exact: true })
              .or(tile.getByRole("textbox", { name, exact: true }))
              .or(tile.getByRole("tab", { name, exact: true })),
          ).toBeVisible();
        }
        await expect.poll(() => unreachableControls(tile)).toEqual([]);
      });
    }

    test("Tâches à faire : les boutons d'une tâche, au survol", async ({ page }) => {
      test.skip(
        !size.endsWith("x8"),
        "Sur une seule ligne, la liste n'a la place pour aucune tâche.",
      );
      const tile = await openPage(page, "Tâches à faire");
      // Attendre la fin de l'arrivée en cascade : la ligne bouge tant qu'elle joue.
      await tile.evaluate((el) =>
        Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
      );
      await tile.getByText("Tâche 0", { exact: true }).hover();
      await expect(tile.getByRole("button", { name: "Supprimer Tâche 0" })).toBeVisible();
      expect(await unreachableControls(tile.locator("li").first())).toEqual([]);
      expect(await unreachableControls(tile)).toEqual([]);
    });

    test("Minuteurs : chrono et Pomodoro dans tous leurs états", async ({ page }) => {
      const tile = await openPage(page, "Minuteurs");
      const reachable = () => unreachableControls(tile);

      await tile.getByRole("tab", { name: "Chrono" }).click();
      await tile.getByRole("button", { name: "Démarrer" }).click();
      await expect(tile.getByRole("button", { name: "Tour" })).toBeVisible();
      await expect.poll(reachable).toEqual([]);
      await tile.getByRole("button", { name: "Tour" }).click();
      await tile.getByRole("button", { name: "Pause" }).click();
      await expect(tile.getByRole("button", { name: "Remettre à zéro" })).toBeVisible();
      await expect.poll(reachable).toEqual([]);

      await tile.getByRole("tab", { name: "Pomodoro" }).click();
      for (const name of ["Démarrer", "Recommencer la phase", "Passer à la phase suivante"]) {
        await expect(tile.getByRole("button", { name })).toBeVisible();
      }
      await expect.poll(reachable).toEqual([]);
      // Les durées se règlent dans une fenêtre, hors de la tuile.
      await tile.getByRole("button", { name: "Régler les durées" }).click();
      const dialog = page.getByRole("dialog", { name: "Durées du Pomodoro" });
      await dialog.getByRole("spinbutton", { name: "Travail (min)" }).fill("30");
      await dialog.getByRole("button", { name: "Enregistrer" }).click();
      await expect(dialog).toBeHidden();
      await expect(tile.getByRole("timer", { name: "Temps restant du Pomodoro" })).toHaveText(
        "30:00",
      );
    });
  });
}

// Les touches de la musique sont petites et en rectangle arrondi, pas rondes (#243).
test("Musique : touches basses en rectangle arrondi", async ({ page }) => {
  await page.goto("/");
  const controls = page.locator(".music .controls button");
  await expect(controls).toHaveCount(3);
  for (const button of await controls.all()) {
    const shape = await button.evaluate((b) => {
      const { width, height } = b.getBoundingClientRect();
      return { width, height, radius: parseFloat(getComputedStyle(b).borderTopLeftRadius) };
    });
    expect(shape.height).toBeLessThanOrEqual(28);
    expect(shape.width).toBeGreaterThan(shape.height);
    expect(shape.radius).toBeLessThan(shape.height / 2);
  }
});
