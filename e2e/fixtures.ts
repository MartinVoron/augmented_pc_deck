// `test` de Playwright, avec le faux moteur Tauri installé dans chaque page.
// Pour changer des réponses dans un fichier ou un groupe : `test.use({ tauri: { … } })`.

import { test as base } from "@playwright/test";
import { installTauriMock, type MockResponses } from "./tauri-mock";

export const test = base.extend<{ tauri: MockResponses; pageErrors: Error[] }>({
  tauri: [{}, { option: true }],
  pageErrors: async ({ page }, use) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await use(errors);
  },
  page: async ({ page, tauri }, use) => {
    await installTauriMock(page, tauri);
    await use(page);
  },
});

export { expect } from "@playwright/test";
