// Encoche repliée : minuteur en marche avec son nom et son décompte, sans icône (#278).
import type { TimerRuns } from "../src/lib/modules/timers";
import { expect, test } from "./fixtures";

const runs: TimerRuns = {
  "t:1": {
    name: "Thé",
    status: "running",
    durationMs: 300000,
    remainingMs: 300000,
    endsAt: Date.now() + 15000,
  },
};

test.describe("Encoche repliée avec un minuteur", () => {
  test.use({
    tauri: {
      dock_status: { edge: "top", expanded: false },
      music_now_playing: null,
      timers_list: runs,
    },
  });

  test("montre le nom et le décompte, sans icône", async ({ page }) => {
    await page.goto("/");
    const notch = page.getByRole("button", { name: "Ouvrir l'application" });
    const time = notch.getByRole("timer", { name: "Thé : temps restant" });
    await expect(time).toBeVisible();
    await expect(notch.locator(".timer-icon")).toHaveCount(0);
    await expect(notch.locator(".label")).toHaveText("Thé");

    // Le nom et le décompte sont centrés dans l'encoche, côte à côte.
    const n = (await notch.boundingBox())!;
    const label = (await notch.locator(".label").boundingBox())!;
    const t = (await time.boundingBox())!;
    const groupCenter = (label.x + t.x + t.width) / 2;
    expect(Math.abs(groupCenter - (n.x + n.width / 2))).toBeLessThan(6);
    expect(label.x).toBeLessThan(t.x);
    await notch.screenshot({ path: "/home/user/scratch/notch-minuteur.png" });
  });
});
