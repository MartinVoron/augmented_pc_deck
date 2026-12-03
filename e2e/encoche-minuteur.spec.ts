// Encoche repliée : minuteur en marche réduit à son décompte, centré (#278).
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

  test("n'affiche que le décompte, au milieu de l'encoche", async ({ page }) => {
    await page.goto("/");
    const notch = page.getByRole("button", { name: "Ouvrir l'application" });
    const time = notch.getByRole("timer", { name: "Thé : temps restant" });
    await expect(time).toBeVisible();
    await expect(notch.locator(".timer-icon, .label")).toHaveCount(0);

    const n = (await notch.boundingBox())!;
    const t = (await time.boundingBox())!;
    expect(Math.abs(t.x + t.width / 2 - (n.x + n.width / 2))).toBeLessThan(4);
    await notch.screenshot({ path: "/home/user/scratch/notch-minuteur.png" });
  });
});
