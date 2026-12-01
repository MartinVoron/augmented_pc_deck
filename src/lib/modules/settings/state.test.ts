import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import { loadSettings, settings, updateSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

beforeEach(async () => {
  backend = useFakeBackend();
  await loadSettings();
});

describe("updateSettings", () => {
  it("n'envoie que les sections modifiées", async () => {
    await updateSettings((config) => (config.window.alwaysOnTop = true));

    expect(backend.callsTo("settings_update")).toEqual([
      { section: "window", value: { ...backend.config.window, alwaysOnTop: true } },
    ]);
  });

  it("garde une modification faite ailleurs dans une autre section", async () => {
    // L'encoche s'ancre seule pendant que l'interface garde son ancienne copie.
    const window = { ...backend.config.window, dock: "top" as const };
    await backend.invoke("settings_update", { section: "window", value: window });

    await updateSettings((config) => (config.general.notificationsEnabled = false));

    expect(backend.config.window.dock).toBe("top");
    expect(settings.config?.window.dock).toBe("top");
    expect(settings.config?.general.notificationsEnabled).toBe(false);
  });
});
