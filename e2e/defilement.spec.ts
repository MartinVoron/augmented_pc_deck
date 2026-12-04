// Barres de défilement (#193) : une tuile ne défile jamais, quel que soit son contenu ;
// la page garde une barre fine aux couleurs du thème.

import type { Page } from "@playwright/test";
import type { TileConfig } from "../src/lib/grid/defaultLayout";
import type { TileSize } from "../src/lib/grid/types";
import type { Config } from "../src/lib/modules/settings";
import { defaultConfig, type Overrides } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

const MANY = 25;
const now = Date.now();
const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Une page avec chaque tuile à liste, toutes de la taille `size`, bien remplies. */
function crowdedConfig(size: TileSize): Config {
  const config = defaultConfig();
  const tile = (kind: string, title: string, extra: Partial<TileConfig> = {}) =>
    ({ id: `${kind}-1`, kind, title, size, ...extra }) as TileConfig;
  config.layout.pages = [
    {
      id: "accueil",
      name: "Accueil",
      home: true,
      tiles: [
        tile("gmail", "Gmail"),
        tile("github", "GitHub"),
        tile("claude", "Claude"),
        tile("weather", "Météo"),
        tile("processes", "Processeur et mémoire"),
        tile("todos", "Tâches à faire", {
          todos: range(MANY).map((i) => ({ id: `t${i}`, text: `Tâche ${i + 1}`, done: false })),
        }),
        tile("timers", "Minuteurs", {
          timers: range(MANY).map((i) => ({
            id: `m${i}`,
            name: `Minuteur ${i + 1}`,
            durationSecs: 60,
          })),
        }),
        tile("launcher", "Raccourcis", {
          shortcuts: range(MANY).map((i) => ({
            id: `s${i}`,
            name: `App ${i + 1}`,
            target: `C:\\${i}.exe`,
          })),
        }),
      ],
    },
  ];
  return config;
}

function crowdedReplies(size: TileSize): Overrides {
  const item = (i: number) => ({
    title: `Demande ${i + 1}`,
    repo: "moi/deck",
    number: i + 1,
    url: "#",
    updatedAt: new Date(now - 3600e3).toISOString(),
    kind: "pullRequest" as const,
    reason: null,
  });
  const section = { items: range(MANY).map(item), total: MANY, error: null };
  return {
    settings_get: crowdedConfig(size),
    gmail_unread: {
      email: "moi@example.com",
      unread: MANY,
      messages: range(MANY).map((i) => ({
        id: `g${i}`,
        from: `Expéditeur ${i + 1}`,
        subject: `Sujet ${i + 1}`,
        snippet: "Début du message",
        receivedAt: now - i * 60e3,
        url: "#",
      })),
    },
    github_activity: {
      reviewRequests: section,
      myPullRequests: section,
      assignedIssues: section,
      notifications: section,
    },
    claude_events: range(MANY).map((i) => ({
      id: i + 1,
      kind: "done" as const,
      project: `projet-${i + 1}`,
      message: "Claude a terminé",
      receivedAt: now - i * 60e3,
      sessionId: `s${i}`,
    })),
    weather_forecast: {
      current: { temperature: 9, feelsLike: 7, code: 61, isDay: true, wind: 14 },
      days: range(7).map((i) => ({ date: `2026-12-0${i + 1}`, code: 3, min: 2, max: 9 })),
    },
    processes_usage: {
      cpu: 20,
      memoryUsed: 8 * 1024 ** 3,
      memoryTotal: 32 * 1024 ** 3,
      disks: range(8).map((i) => ({
        name: `${String.fromCharCode(67 + i)}:`,
        used: 100 * 1024 ** 3,
        total: 500 * 1024 ** 3,
      })),
    },
  };
}

/** Éléments d'une tuile qui défilent ou débordent de leur boîte. */
async function scrollingInTiles(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    for (const tile of document.querySelectorAll<HTMLElement>(".tile")) {
      const name = tile.getAttribute("aria-label") ?? "?";
      for (const element of [tile, ...tile.querySelectorAll<HTMLElement>("*")]) {
        const { overflowY } = getComputedStyle(element);
        if (overflowY === "auto" || overflowY === "scroll") {
          found.push(`${name} : ${element.tagName.toLowerCase()}.${element.className} défile`);
        } else if (element.scrollHeight > element.clientHeight + 1 && overflowY === "hidden") {
          // Un conteneur qui coupe son contenu : seuls les éléments cachés doivent dépasser.
          const cut = [...element.children].some((child) => {
            const box = child.getBoundingClientRect();
            const limit = element.getBoundingClientRect().bottom + 1;
            return box.height > 0 && box.top < limit && box.bottom > limit;
          });
          if (cut) found.push(`${name} : ${element.tagName.toLowerCase()} coupe un élément`);
        }
      }
    }
    return found;
  });
}

for (const size of ["4x4", "8x4", "8x8"] as const) {
  test.describe(`Tuiles ${size} bien remplies`, () => {
    test.use({ tauri: crowdedReplies(size) });

    test("aucune tuile ne défile ni ne coupe un élément", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto("/");
      await expect(page.getByRole("region", { name: "Gmail" })).toBeVisible();
      // Les listes ont reçu leurs données et se sont ajustées.
      await expect(
        page.getByRole("region", { name: "Raccourcis" }).getByText("App 1", { exact: true }),
      ).toBeVisible();
      await page.waitForTimeout(300);

      expect(await scrollingInTiles(page)).toEqual([]);
    });
  });
}

test.describe("Listes coupées", () => {
  test.use({ tauri: crowdedReplies("8x8") });

  test("une liste trop longue indique combien d'éléments sont cachés", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    const gmail = page.getByRole("region", { name: "Gmail" });
    await expect(gmail.getByText("Expéditeur 1", { exact: true })).toBeVisible();
    await expect(gmail.getByText(`Expéditeur ${MANY}`, { exact: true })).toBeHidden();

    const more = gmail.getByText(/^\+ \d+ autres$/);
    await expect(more).toBeVisible();
    const hidden = Number((await more.textContent())!.match(/\d+/)![0]);
    await expect(gmail.locator("li:visible")).toHaveCount(MANY - hidden);

    const todos = page.getByRole("region", { name: "Tâches à faire" });
    await expect(todos.getByText(/^\+ \d+ autres$/)).toBeVisible();
    // Le champ d'ajout reste visible sous la liste coupée.
    await expect(todos.getByRole("textbox", { name: "Nouvelle tâche" })).toBeInViewport();
  });
});

test("la page garde une barre de défilement fine, aux couleurs du thème", async ({ page }) => {
  await page.goto("/");
  const content = page.locator(".content").first();
  await expect(content).toHaveCSS("scrollbar-width", "thin");
  const color = await content.evaluate((el) => getComputedStyle(el).scrollbarColor);
  expect(color).not.toBe("auto");
});
