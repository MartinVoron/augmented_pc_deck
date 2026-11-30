import { invoke } from "@tauri-apps/api/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Config } from ".";
import { loadSettings, settings, updateSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
const mockedInvoke = vi.mocked(invoke);

let current: Config;

beforeEach(async () => {
  current = {
    version: 3,
    general: { language: "fr", notificationsEnabled: true },
    window: { alwaysOnTop: false, fullscreen: false, dock: "none" },
    layout: { pages: [{ id: "p", name: "P", tiles: [] }] },
  };
  mockedInvoke.mockReset();
  mockedInvoke.mockImplementation((command, args) => {
    if (command === "settings_update") {
      const { section, value } = args as { section: keyof Config; value: never };
      current = { ...current, [section]: value };
    }
    return Promise.resolve(structuredClone(current));
  });
  await loadSettings();
});

describe("updateSettings", () => {
  it("n'envoie que les sections modifiées", async () => {
    await updateSettings((config) => (config.window.alwaysOnTop = true));

    const updates = mockedInvoke.mock.calls.filter(([command]) => command === "settings_update");
    expect(updates).toEqual([
      ["settings_update", { section: "window", value: { ...current.window, alwaysOnTop: true } }],
    ]);
  });

  it("garde une modification faite ailleurs dans une autre section", async () => {
    // L'encoche s'ancre seule pendant que l'interface garde son ancienne copie.
    current = { ...current, window: { ...current.window, dock: "top" } };

    await updateSettings((config) => (config.general.notificationsEnabled = false));

    expect(current.window.dock).toBe("top");
    expect(settings.config?.window.dock).toBe("top");
    expect(settings.config?.general.notificationsEnabled).toBe(false);
  });
});
