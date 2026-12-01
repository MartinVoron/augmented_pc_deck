import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import GeneralSection from "./GeneralSection.svelte";
import { loadSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

describe("GeneralSection : encoche", () => {
  beforeEach(async () => {
    // Fenêtre jamais ancrée : les réglages de l'encoche gardent leur valeur par défaut.
    backend = useFakeBackend({}, { window: { alwaysOnTop: false, fullscreen: false } });
    await loadSettings();
  });

  it("propose une fenêtre normale par défaut", () => {
    render(GeneralSection);

    const edge = screen.getByRole("combobox", { name: "Ancrer au bord de l'écran" });
    expect((edge as HTMLSelectElement).value).toBe("none");
    const style = screen.getByRole("combobox", { name: "Encoche repliée" });
    expect((style as HTMLSelectElement).value).toBe("logo");
  });

  it("ancre la fenêtre au bord choisi", async () => {
    render(GeneralSection);

    await fireEvent.change(screen.getByRole("combobox", { name: "Ancrer au bord de l'écran" }), {
      target: { value: "left" },
    });

    expect(backend.callsTo("settings_update")).toContainEqual({
      section: "window",
      value: { alwaysOnTop: false, fullscreen: false, dock: "left" },
    });
  });

  it("ancre en glissant par défaut, et peut le couper", async () => {
    render(GeneralSection);

    const toggle = screen.getByRole("switch", {
      name: "Ancrer en lâchant la fenêtre contre un bord",
    });
    expect((toggle as HTMLInputElement).checked).toBe(true);
    await fireEvent.click(toggle);

    expect(backend.callsTo("settings_update")).toContainEqual({
      section: "window",
      value: { alwaysOnTop: false, fullscreen: false, dockOnDrag: false },
    });
  });

  it("enregistre l'apparence de l'encoche", async () => {
    render(GeneralSection);

    await fireEvent.change(screen.getByRole("combobox", { name: "Encoche repliée" }), {
      target: { value: "black" },
    });

    expect(backend.callsTo("settings_update")).toContainEqual({
      section: "window",
      value: { alwaysOnTop: false, fullscreen: false, notchStyle: "black" },
    });
  });
});
