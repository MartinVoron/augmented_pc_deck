import { describe, expect, it } from "vitest";
import { COMMANDS, type CommandName } from "../commands";
import { createFakeBackend, fail } from "./fakeBackend";

describe("createFakeBackend", () => {
  it("répond à chaque commande de la table sans surcharge", async () => {
    const backend = createFakeBackend();
    for (const name of Object.keys(COMMANDS) as CommandName[]) {
      await expect(backend.invoke(name, {})).resolves.not.toBeUndefined();
    }
  });

  it("garde la configuration modifiée section par section", async () => {
    const backend = createFakeBackend();
    const before = (await backend.invoke("settings_get")) as { window: object };

    await backend.invoke("settings_update", {
      section: "window",
      value: { ...before.window, alwaysOnTop: true },
    });

    expect(backend.config.window.alwaysOnTop).toBe(true);
    await expect(backend.invoke("settings_get")).resolves.toMatchObject({
      window: { alwaysOnTop: true },
    });
  });

  it("accepte une réponse fixe, une fonction ou un échec", async () => {
    const backend = createFakeBackend({
      app_version: "9.9.9",
      weather_search: ({ name }) => [{ name, latitude: 0, longitude: 0, detail: "" }],
      github_activity: fail("not_connected", "aucun compte GitHub connecté"),
    });

    await expect(backend.invoke("app_version")).resolves.toBe("9.9.9");
    await expect(backend.invoke("weather_search", { name: "Bayeux" })).resolves.toEqual([
      { name: "Bayeux", latitude: 0, longitude: 0, detail: "" },
    ]);
    await expect(backend.invoke("github_activity")).rejects.toEqual({
      code: "not_connected",
      message: "aucun compte GitHub connecté",
    });
  });

  it("change une réponse en cours de test", async () => {
    const backend = createFakeBackend();
    backend.set("app_version", "2.0.0");

    await expect(backend.invoke("app_version")).resolves.toBe("2.0.0");
  });

  it("note les appels reçus", async () => {
    const backend = createFakeBackend();
    await backend.invoke("music_control", { action: "next" });

    expect(backend.callsTo("music_control")).toEqual([{ action: "next" }]);
  });

  it("ne renvoie rien pour une commande hors de la table (greffons de Tauri)", async () => {
    const backend = createFakeBackend();

    await expect(backend.invoke("plugin:log|log", { message: "x" })).resolves.toBeNull();
  });
});
