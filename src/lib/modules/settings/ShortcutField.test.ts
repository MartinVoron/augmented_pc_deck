import { fireEvent, render, screen } from "@testing-library/svelte";
import { describe, expect, it, vi } from "vitest";
import type { FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import type { Registration } from "../../shortcut";
import ShortcutField from "./ShortcutField.svelte";
import { loadSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

async function setup(
  state: Registration = "active",
  toggleShortcut?: string,
): Promise<FakeBackend> {
  const backend = useFakeBackend(
    { shortcut_status: { state, command: "/opt/deck/augmented-pc-deck --toggle-notch" } },
    {
      window: {
        alwaysOnTop: false,
        fullscreen: false,
        ...(toggleShortcut === undefined ? {} : { toggleShortcut }),
      },
    },
  );
  await loadSettings();
  return backend;
}

const field = () => screen.getByRole("button", { name: /Raccourci pour ouvrir l'encoche/ });

describe("ShortcutField", () => {
  it("montre Ctrl + Alt + Espace par défaut", async () => {
    await setup();
    render(ShortcutField);

    expect(field().textContent).toMatch(/Ctrl\s*\+\s*Alt\s*\+\s*Espace/);
    expect(screen.queryByRole("button", { name: /Remettre/ })).toBeNull();
  });

  it("retient les touches pressées après un clic", async () => {
    const backend = await setup();
    render(ShortcutField);

    await fireEvent.click(field());
    expect(field().textContent).toContain("Appuyez sur les touches");
    // Une touche de modification seule ne suffit pas.
    await fireEvent.keyDown(field(), { code: "ControlLeft", key: "Control", ctrlKey: true });
    expect(backend.callsTo("settings_update")).toEqual([]);
    await fireEvent.keyDown(field(), { code: "KeyK", key: "k", ctrlKey: true, shiftKey: true });

    await vi.waitFor(() =>
      expect(backend.callsTo("settings_update")).toContainEqual({
        section: "window",
        value: { alwaysOnTop: false, fullscreen: false, toggleShortcut: "Ctrl+Shift+K" },
      }),
    );
    // L'état est relu après l'enregistrement (déjà pris, illisible…).
    await vi.waitFor(() => expect(backend.callsTo("shortcut_status").length).toBe(2));
  });

  it("Échap annule sans rien changer", async () => {
    const backend = await setup();
    render(ShortcutField);

    await fireEvent.click(field());
    await fireEvent.keyDown(field(), { code: "Escape", key: "Escape" });

    expect(field().textContent).toMatch(/Espace/);
    expect(backend.callsTo("settings_update")).toEqual([]);
  });

  it("peut couper le raccourci puis remettre celui par défaut", async () => {
    const backend = await setup("disabled", "");
    render(ShortcutField);

    expect(field().textContent).toContain("Aucun");
    await fireEvent.click(screen.getByRole("button", { name: "Remettre Ctrl + Alt + Espace" }));

    await vi.waitFor(() => expect(backend.config.window.toggleShortcut).toBe("Ctrl+Alt+Space"));
  });

  it("prévient quand le raccourci est déjà pris", async () => {
    await setup("taken");
    render(ShortcutField);

    expect((await screen.findByRole("alert")).textContent).toContain("déjà pris");
  });

  it("sous Wayland, donne la commande à lier dans le bureau", async () => {
    await setup("unavailable");
    render(ShortcutField);

    expect(await screen.findByText("/opt/deck/augmented-pc-deck --toggle-notch")).toBeTruthy();
    expect((field() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Wayland/)).toBeTruthy();
  });
});
