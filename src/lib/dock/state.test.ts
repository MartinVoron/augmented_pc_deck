import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSettings, settings } from "../modules/settings/state.svelte";
import type { FakeBackend } from "../testing/fakeBackend";
import { useFakeBackend } from "../testing/vitest";
import { dock, watchDock } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

/** Rappel donné à `listen` : il reçoit les événements du Rust. */
let handler: ((event: { payload: unknown }) => void) | undefined;
vi.mock("@tauri-apps/api/event", () => ({
  listen: (_name: string, callback: (event: { payload: unknown }) => void) => {
    handler = callback;
    return Promise.resolve(() => {});
  },
}));

let backend: FakeBackend;

describe("watchDock", () => {
  beforeEach(async () => {
    handler = undefined;
    dock.edge = "none";
    dock.expanded = false;
    backend = useFakeBackend();
    await loadSettings();
  });

  it("suit l'ouverture et la fermeture de l'encoche", async () => {
    const stop = watchDock();
    await vi.waitFor(() => expect(handler).toBeDefined());

    handler?.({ payload: { edge: "top", expanded: true } });
    expect(dock).toEqual({ edge: "top", expanded: true, refused: false, gliding: false });
    handler?.({ payload: { edge: "top", expanded: false } });
    expect(dock.expanded).toBe(false);
    stop();
  });

  it("signale que le bureau a refusé de placer l'encoche", async () => {
    const stop = watchDock();
    await vi.waitFor(() => expect(handler).toBeDefined());

    handler?.({ payload: { edge: "none", expanded: false, refused: true } });
    expect(dock.refused).toBe(true);
    stop();
  });

  it("suit le bord choisi par le Rust sans relire la configuration", async () => {
    const stop = watchDock();
    await vi.waitFor(() => expect(handler).toBeDefined());
    const reads = backend.callsTo("settings_get").length;

    // La fenêtre a été lâchée contre le bord haut : le Rust l'a enregistré.
    handler?.({ payload: { edge: "top", expanded: false } });

    expect(settings.config?.window.dock).toBe("top");
    expect(settings.config?.window.lastDock).toBe("top");
    expect(backend.callsTo("settings_get")).toHaveLength(reads);

    // Revenue en fenêtre normale : le dernier bord reste le haut.
    handler?.({ payload: { edge: "none", expanded: false } });
    expect(settings.config?.window.lastDock).toBe("top");
    stop();
  });

  it("ignore un état illisible", async () => {
    const stop = watchDock();
    await vi.waitFor(() => expect(handler).toBeDefined());

    handler?.({ payload: "n'importe quoi" });
    expect(dock.edge).toBe("none");
    stop();
  });
});
