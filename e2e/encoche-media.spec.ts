// Média de l'encoche : image ou vidéo qui remplit toute la forme (oreilles et coins compris).

import type { Config } from "../src/lib/modules/settings";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

function withNotchMedia(name: string): Config {
  const config: Config = defaultConfig();
  config.window.dock = "top";
  config.appearance = { custom: { notchMedia: name } } as unknown as Config["appearance"];
  return config;
}

for (const [kind, name] of [
  ["image", "fond-1.png"],
  ["vidéo", "fond-4.webm"],
] as const) {
  test.describe(`Encoche : ${kind} de l'encoche`, () => {
    test.use({
      tauri: {
        settings_get: withNotchMedia(name),
        dock_status: { edge: "top", expanded: false, refused: false },
        appearance_background_import: "fond-4.webm",
      },
    });

    test("couvre toute la forme de l'encoche, oreilles comprises", async ({ page }) => {
      await page.goto("/");
      const body = page.locator(".dock .body").first();
      await expect(body).toBeVisible();
      const layer = body.locator(".notch-fill .media");
      await expect(layer).toHaveCount(1);
      await expect(body.locator(".notch-fill")).toBeVisible();

      // Le média a la taille du contour entier, pas seulement celle de l'encoche repliée.
      await expect
        .poll(async () => {
          const [outer, inner] = await Promise.all([body.boundingBox(), layer.boundingBox()]);
          if (!outer || !inner) return false;
          return (
            Math.abs(outer.x - inner.x) < 1 &&
            Math.abs(outer.y - inner.y) < 1 &&
            Math.abs(outer.width - inner.width) < 1 &&
            Math.abs(outer.height - inner.height) < 1
          );
        })
        .toBe(true);
      await expect(body.locator(".notch-media")).toHaveCount(0);
    });
  });
}
