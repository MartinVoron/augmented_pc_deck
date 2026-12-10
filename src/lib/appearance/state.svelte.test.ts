import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import {
  blurPreview,
  loadBackdrop,
  loadMedia,
  media,
  backdrop,
  system,
  watchSystemScheme,
} from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  convertFileSrc: (path: string) => `asset://${path}`,
}));

const calls = () => vi.mocked(invoke).mock.calls.map(([cmd, args]) => [cmd, args]);

beforeEach(() => {
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(async (cmd: string) => {
    if (cmd === "appearance_background_read") return "data:image/png;base64,AA==";
    if (cmd === "appearance_background_path") return "/fonds/clip.mp4";
    return undefined;
  });
  backdrop.url = undefined;
  backdrop.video = undefined;
  blurPreview.value = null;
});

describe("fond d'écran", () => {
  it("charge une image en data URL", async () => {
    await loadBackdrop("fond.png");
    expect(backdrop.url).toBe("data:image/png;base64,AA==");
    expect(backdrop.video).toBeUndefined();
  });

  it("charge une vidéo par son adresse asset", async () => {
    await loadBackdrop("clip.mp4");
    expect(backdrop.video).toBe("asset:///fonds/clip.mp4");
    expect(calls()).toContainEqual(["appearance_background_path", { name: "clip.mp4" }]);
  });

  it("vide le fond sans nom, sans rien lire", async () => {
    await loadBackdrop("fond.png");
    await loadBackdrop(undefined);
    expect(backdrop.url).toBeUndefined();
    expect(calls().length).toBe(1);
  });

  it("ne relit pas le même fichier deux fois", async () => {
    await loadBackdrop("autre.png");
    await loadBackdrop("autre.png");
    expect(calls().filter(([cmd]) => cmd === "appearance_background_read").length).toBe(1);
  });

  it("journalise une lecture ratée sans bloquer", async () => {
    vi.mocked(invoke).mockRejectedValueOnce(new Error("introuvable"));
    await expect(loadBackdrop("absent.png")).resolves.toBeUndefined();
    expect(backdrop.url).toBeUndefined();
  });
});

describe("médias de l'encoche", () => {
  it("lit une image une seule fois, et une vidéo par son adresse", async () => {
    await loadMedia("encoche.png");
    await loadMedia("encoche.png");
    expect(media["encoche.png"]).toEqual({ url: "data:image/png;base64,AA==" });

    await loadMedia("clip.webm");
    expect(media["clip.webm"]).toEqual({ video: "asset:///fonds/clip.mp4" });
  });

  it("ignore un nom vide", async () => {
    await loadMedia("");
    expect(calls()).toEqual([]);
  });

  it("garde l'état sans média si la lecture échoue", async () => {
    vi.mocked(invoke).mockRejectedValueOnce(new Error("illisible"));
    await loadMedia("casse.png");
    expect(media["casse.png"]).toBeUndefined();
  });
});

describe("thème clair ou sombre de Windows", () => {
  it("suit le réglage du système tant que l'écoute dure", () => {
    const listeners: ((e: { matches: boolean }) => void)[] = [];
    const query = {
      matches: false,
      addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => listeners.push(fn),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal("matchMedia", () => query);

    const stop = watchSystemScheme();
    expect(system.dark).toBe(false);
    listeners[0]({ matches: true });
    expect(system.dark).toBe(true);
    stop();
    expect(query.removeEventListener).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("ne fait rien sans matchMedia", () => {
    vi.stubGlobal("matchMedia", undefined);
    const stop = watchSystemScheme();
    expect(() => stop()).not.toThrow();
    vi.unstubAllGlobals();
  });
});
