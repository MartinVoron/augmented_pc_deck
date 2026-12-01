import { describe, expect, it, vi } from "vitest";
import { call } from "../tauri";
import { fail } from "./fakeBackend";
import { useFakeBackend } from "./vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

describe("useFakeBackend", () => {
  it("fait répondre `call` par le faux moteur", async () => {
    const backend = useFakeBackend({ app_version: "9.9.9" });

    await expect(call("app_version")).resolves.toBe("9.9.9");
    expect(backend.callsTo("app_version")).toHaveLength(1);
  });

  it("transforme un échec en AppError", async () => {
    useFakeBackend({ app_version: fail("not_found", "absent") });

    await expect(call("app_version")).rejects.toMatchObject({
      code: "not_found",
      message: "absent",
    });
  });

  it("remplace des sections de la configuration de départ", async () => {
    const backend = useFakeBackend(
      {},
      { general: { language: "en", notificationsEnabled: false } },
    );

    expect(backend.config.general.language).toBe("en");
    expect(backend.config.window.alwaysOnTop).toBe(false);
  });

  it("repart d'un moteur neuf à chaque appel", async () => {
    useFakeBackend({ app_version: "1" });
    const backend = useFakeBackend();

    await call("app_version");
    expect(backend.calls).toHaveLength(1);
  });
});
