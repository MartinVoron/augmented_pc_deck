// Tuile du bloc-notes : le texte tapé est enregistré dans la configuration.

import { expect, test } from "./fixtures";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { savedConfig } from "./tauri-mock";

const notesConfig = () => {
  const config = defaultConfig();
  config.layout.pages = [
    {
      id: "notes",
      name: "Notes",
      home: true,
      tiles: [{ id: "notes-1", kind: "notes", title: "Bloc-notes", size: "4x4" }],
    },
  ];
  return config;
};

test.describe("Tuile du bloc-notes", () => {
  test.use({ tauri: { settings_get: notesConfig() } });

  test("enregistre le texte tapé dans la configuration", async ({ page }) => {
    await page.goto("/");
    const notes = page.getByRole("region", { name: "Bloc-notes" });
    await notes.getByRole("textbox", { name: "Texte du bloc-notes" }).fill("Idée : minuteur vocal");

    await expect
      .poll(async () => {
        const config = await savedConfig(page);
        return config?.layout.pages[0].tiles[0].note;
      })
      .toBe("Idée : minuteur vocal");
  });
});
