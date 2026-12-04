import { invoke } from "@tauri-apps/api/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PAGES, defaultNotchPage } from "../../grid/defaultLayout";
import { getSettings, updateSection, type Config } from ".";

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
        tiles: [{ id: "timers-1", kind: "timers", title: "Minuteurs", size: "4x4" }],
      },
      { id: "notch", name: "Ma page notch", notch: true, tiles: [] },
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

  it("enregistre une section de la configuration", async () => {
    mockedInvoke.mockResolvedValue(config);

    await updateSection("window", config.window);

    expect(mockedInvoke).toHaveBeenCalledWith("settings_update", {
      section: "window",
      value: config.window,
    });
  });

  it("donne la disposition par défaut à une config neuve, sans section layout", async () => {
    const fresh: Partial<Config> = { ...config };
    delete fresh.layout;
    mockedInvoke.mockResolvedValue(fresh);

    const read = await getSettings();

    expect(read.layout.pages).toEqual(DEFAULT_PAGES);
  });

  it("ajoute la page de l'encoche à une config d'avant, sans toucher aux autres pages", async () => {
    const old = { ...config, layout: { pages: [config.layout.pages[0]] } };
    mockedInvoke.mockResolvedValue(old);

    const read = await getSettings();

    expect(read.layout.pages).toEqual([config.layout.pages[0], defaultNotchPage()]);
  });

  it("garde la page de l'encoche déjà là", async () => {
    mockedInvoke.mockResolvedValue(config);

    const read = await getSettings();

    expect(read.layout.pages.filter((page) => page.notch)).toEqual([config.layout.pages[1]]);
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

    const saved = await updateSection("general", config.general);

    expect(saved.layout.pages).toEqual(DEFAULT_PAGES);
  });
});
