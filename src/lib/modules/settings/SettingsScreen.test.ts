import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import SettingsScreen from "./SettingsScreen.svelte";
import { loadSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

describe("SettingsScreen", () => {
  beforeEach(async () => {
    backend = useFakeBackend(
      {
        claude_status: {
          server: { state: "listening" },
          port: 47821,
          scriptPath: "C:\\deck\\claude-hook.ps1",
          scriptInstalled: false,
          settingsSnippet: "{}",
          settingsFile: "~/.claude/settings.json",
        },
      },
      { window: { alwaysOnTop: false, fullscreen: false } },
    );
    await loadSettings();
  });

  it("affiche la section Général et une section par module qui a des réglages", () => {
    render(SettingsScreen, { onclose: () => {} });

    expect(screen.getByRole("heading", { name: "Général" })).toBeTruthy();
    const nav = screen.getByRole("navigation", { name: "Sections des paramètres" });
    const labels = Array.from(nav.querySelectorAll("button"), (b) => b.textContent?.trim());
    expect(labels).toEqual([
      "Général",
      "Profils",
      "Apparence",
      "GitHub",
      "Gmail",
      "Tickets assignés",
      "Agenda",
      "Claude",
    ]);
  });

  it("enregistre tout de suite un changement des notifications", async () => {
    render(SettingsScreen, { onclose: () => {} });

    const toggle = screen.getByRole("switch", { name: "Afficher les notifications" });
    expect((toggle as HTMLInputElement).checked).toBe(true);
    await fireEvent.click(toggle);

    expect(backend.callsTo("settings_update")).toContainEqual({
      section: "general",
      value: { language: "fr", notificationsEnabled: false, focusMode: false },
    });
  });

  it("règle la fenêtre et le démarrage avec Windows", async () => {
    render(SettingsScreen, { onclose: () => {} });

    await fireEvent.click(screen.getByRole("switch", { name: "Toujours au premier plan" }));
    expect(backend.callsTo("settings_update")).toContainEqual({
      section: "window",
      value: { alwaysOnTop: true, fullscreen: false },
    });

    const autostart = screen.getByRole("switch", { name: "Lancer à l'ouverture de la session" });
    await vi.waitFor(() => expect((autostart as HTMLInputElement).disabled).toBe(false));
    await fireEvent.click(autostart);
    expect(backend.callsTo("window_autostart_set")).toEqual([{ enabled: true }]);
  });

  it("affiche la mise en place du hook de Claude", async () => {
    render(SettingsScreen, { onclose: () => {} });

    await fireEvent.click(screen.getByRole("button", { name: "Claude" }));

    expect(await screen.findByText(/127.0.0.1:47821/)).toBeTruthy();
  });

  it("se ferme avec le bouton Fermer", async () => {
    const onclose = vi.fn();
    render(SettingsScreen, { onclose });

    await fireEvent.click(screen.getByRole("button", { name: "Fermer les paramètres" }));

    expect(onclose).toHaveBeenCalled();
  });
});
