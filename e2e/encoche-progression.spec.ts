import { expect, test } from "./fixtures";

// Avancement du morceau sur le contour de l'encoche (#236).
// Faux moteur : « Midnight City » en lecture, 1:35 sur 4:03 (≈ 39 %).

/** Le trait : son tracé, sa part visible et sa longueur. */
async function readProgress(page: import("@playwright/test").Page) {
  const svg = page.locator(".island svg.progress");
  await expect(svg).toBeVisible();
  return svg.evaluate((el) => {
    const path = el.querySelector("path")!;
    const box = el.getBoundingClientRect();
    const body = el.parentElement!.querySelector(".body")!.getBoundingClientRect();
    return {
      d: path.getAttribute("d") ?? "",
      outline: (el.parentElement!.querySelector(".body") as HTMLElement).dataset.outline ?? "",
      progress: Number((el as SVGElement).dataset.progress),
      offset: Number(path.getAttribute("stroke-dashoffset")),
      length: path.getTotalLength(),
      box: { width: box.width, height: box.height },
      body: { width: body.width, height: body.height },
    };
  });
}

for (const edge of ["top", "left"] as const) {
  test.describe(`progression sur l'encoche, bord ${edge}`, () => {
    test.use({ tauri: { dock_status: { edge, expanded: false } } });

    test("le trait suit le contour et couvre la part écoulée", async ({ page }) => {
      await page.goto("/");
      const first = await readProgress(page);

      // Même tracé que le fond noir, sans le retour le long du bord de l'écran.
      expect(first.outline.endsWith(" Z")).toBe(true);
      expect(first.d).toBe(first.outline.replace(/ Z$/, ""));
      expect(first.box).toEqual(first.body);
      expect(first.length).toBeGreaterThan(0);

      // 95 s sur 243 s, plus le temps écoulé depuis le chargement.
      expect(first.progress).toBeGreaterThan(0.38);
      expect(first.progress).toBeLessThan(0.45);
      expect(first.offset).toBeCloseTo(1 - first.progress, 2);

      // En lecture, le trait avance.
      await expect
        .poll(async () => (await readProgress(page)).progress)
        .toBeGreaterThan(first.progress);
    });
  });
}

test.describe("encoche ouverte", () => {
  test.use({ tauri: { dock_status: { edge: "top", expanded: true } } });

  test("le trait suit l'encoche ouverte", async ({ page }) => {
    await page.goto("/");
    const open = await readProgress(page);
    expect(open.d).toBe(open.outline.replace(/ Z$/, ""));
  });
});

test.describe("sans durée connue", () => {
  test.use({
    tauri: {
      dock_status: { edge: "top", expanded: false },
      music_now_playing: {
        title: "Radio",
        artist: "Direct",
        album: "",
        source: "Navigateur",
        status: "playing",
        positionMs: 12_000,
        durationMs: null,
        updatedAt: Date.now(),
        thumbnail: null,
        canPlayPause: true,
        canNext: false,
        canPrevious: false,
      },
    },
  });

  test("aucun trait", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".notch .activity[data-kind='music']")).toBeVisible();
    await expect(page.locator(".island svg.progress")).toHaveCount(0);
  });
});

test.describe("sans musique", () => {
  test.use({ tauri: { dock_status: { edge: "top", expanded: false }, music_now_playing: null } });

  test("aucun trait", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".island .body")).toBeVisible();
    await expect(page.locator(".island svg.progress")).toHaveCount(0);
  });
});
