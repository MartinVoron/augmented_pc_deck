import { describe, expect, it, vi } from "vitest";
import { isWebAddress, openInBrowser } from "./browser";
import { useFakeBackend } from "./testing/vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

describe("openInBrowser", () => {
  it("ouvre une adresse https", async () => {
    const backend = useFakeBackend();
    await openInBrowser("https://github.com/moi/deck/pull/1");
    expect(backend.callsTo("launcher_launch")).toEqual([
      { target: "https://github.com/moi/deck/pull/1", args: "" },
    ]);
  });

  it.each(["file:///C:/Windows/System32/calc.exe", "ms-settings:", "http://exemple.fr", "#", ""])(
    "refuse %j sans rien lancer",
    async (url) => {
      const backend = useFakeBackend();
      await expect(openInBrowser(url)).rejects.toThrow("Adresse refusée");
      expect(backend.callsTo("launcher_launch")).toEqual([]);
    },
  );
});

describe("isWebAddress", () => {
  it("n'accepte que https", () => {
    expect(isWebAddress("https://mail.google.com/")).toBe(true);
    expect(isWebAddress("HTTPS://exemple.fr")).toBe(true);
    expect(isWebAddress("javascript:alert(1)")).toBe(false);
  });
});
