import { invoke } from "@tauri-apps/api/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PAGES } from "../../grid/defaultLayout";
import { getSettings, saveSettings, type Config } from ".";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
const mockedInvoke = vi.mocked(invoke);

const config: Config = {
  version: 1,
  general: { language: "fr", notificationsEnabled: false },
  window: { alwaysOnTop: false, fullscreen: false },
  layout: {
    pages: [
      {
        id: "page-1",
        name: "Principal",
        tiles: [{ id: "timers-1", kind: "timers", title: "Minuteurs", size: "1x1" }],
      },
    ],
  },
};

describe("settings", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
  });

  it("lit la configuration", async () => {
    mockedInvoke.mockResolvedValue(config);

    await expect(getSettings()).resolves.toEqual(config);
    expect(mockedInvoke).toHaveBeenCalledWith("settings_get", undefined);
  });

  it("enregistre la configuration", async () => {
    mockedInvoke.mockResolvedValue(config);

    await saveSettings(config);

    expect(mockedInvoke).toHaveBeenCalledWith("settings_save", { config });
  });

  it("donne la disposition par défaut à une config neuve, sans section layout", async () => {
    const fresh: Partial<Config> = { ...config };
    delete fresh.layout;
    mockedInvoke.mockResolvedValue(fresh);

    const read = await getSettings();

    expect(read.layout.pages).toEqual(DEFAULT_PAGES);
  });

  it("remplace une section abîmée par son défaut", async () => {
    mockedInvoke.mockResolvedValue({
      ...config,
      layout: { pages: "pas une liste" },
      github: "abîmé",
      gmail: 42,
      appearance: null,
    });

    const read = await getSettings();

    expect(read.layout.pages).toEqual(DEFAULT_PAGES);
    expect(read.github).toBeUndefined();
    expect(read.gmail).toBeUndefined();
    expect(read.appearance).toBeUndefined();
  });

  it("garde une section inconnue telle quelle", async () => {
    mockedInvoke.mockResolvedValue({ ...config, calendrier: { refreshMinutes: 10 } });

    const read = await getSettings();

    expect((read as unknown as Record<string, unknown>).calendrier).toEqual({ refreshMinutes: 10 });
  });

  it("applique aussi les défauts à la config renvoyée après un enregistrement", async () => {
    const fresh: Partial<Config> = { ...config };
    delete fresh.layout;
    mockedInvoke.mockResolvedValue(fresh);

    const saved = await saveSettings(config);

    expect(saved.layout.pages).toEqual(DEFAULT_PAGES);
  });
});
