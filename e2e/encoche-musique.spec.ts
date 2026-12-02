// Bouton lecture/pause au bout de l'encoche quand une musique joue (issue #226).
import { expect, test } from "./fixtures";
import type { NowPlaying } from "../src/lib/modules/music";
import { savedConfig, tauriCalls } from "./tauri-mock";

const track: NowPlaying = {
  title: "Clair de lune",
  artist: "Debussy",
  album: "",
  source: "Spotify",
  status: "playing",
  positionMs: 0,
  durationMs: 300000,
  updatedAt: 0,
  thumbnail: null,
  canPlayPause: true,
  canNext: true,
  canPrevious: true,
};

for (const edge of ["top", "left"] as const) {
  test.describe(`Encoche repliée ${edge === "top" ? "en haut" : "à gauche"}`, () => {
    test.use({
      tauri: {
        dock_status: { edge, expanded: false },
        music_now_playing: track,
        music_control: undefined,
      },
    });

    test("le bouton pause remplace l'égaliseur, au bout de l'encoche", async ({ page }) => {
      await page.goto("/");
      const notch = page.getByRole("button", { name: "Ouvrir l'application" });
      const pause = page.getByRole("button", { name: "Mettre en pause" });
      await expect(pause).toBeVisible();
      await expect(page.locator(".bars")).toHaveCount(0);

      // Le bouton est dans l'encoche, près de son bout (à droite, ou en bas), en retrait
      // de `--notch-inset` : le coin du fond y est peu profond.
      const n = (await notch.boundingBox())!;
      const p = (await pause.boundingBox())!;
      expect(p.x).toBeGreaterThanOrEqual(n.x);
      expect(p.y).toBeGreaterThanOrEqual(n.y);
      expect(p.x + p.width).toBeLessThanOrEqual(n.x + n.width);
      expect(p.y + p.height).toBeLessThanOrEqual(n.y + n.height);
      if (edge === "top") {
        expect(n.x + n.width - (p.x + p.width)).toBeLessThan(30);
        // Il ne cache pas le titre.
        const label = (await notch.locator(".label").boundingBox())!;
        expect(label.x + label.width).toBeLessThanOrEqual(p.x);
      } else {
        expect(n.y + n.height - (p.y + p.height)).toBeLessThan(30);
      }

      // Un clic met en pause sans ouvrir l'application.
      await pause.click();
      await expect
        .poll(async () => (await tauriCalls(page, "music_control")).map((c) => c.args))
        .toEqual([{ action: "playPause" }]);
      await expect(page.getByRole("button", { name: "Lecture" })).toBeVisible();
      expect((await savedConfig(page))?.window.dock ?? edge).toBe(edge);
    });
  });
}
