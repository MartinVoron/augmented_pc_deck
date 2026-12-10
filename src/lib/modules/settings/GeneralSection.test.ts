import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeBackend } from "../../testing/fakeBackend";
import { fail } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import { sendNotification } from "../../notifications";
import GeneralSection from "./GeneralSection.svelte";
import { loadSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("../../notifications", () => ({ sendNotification: vi.fn() }));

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

describe("GeneralSection : réglages généraux", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, { window: { alwaysOnTop: false, fullscreen: false } });
    await loadSettings();
  });

  it("change la langue, le style de l'encoche repliée et le mode focus", async () => {
    render(GeneralSection);
    await fireEvent.change(screen.getByRole("combobox", { name: /Encoche repliée/ }), {
      target: { value: "black" },
    });
    await vi.waitFor(() => expect(backend.config.window.notchStyle).toBe("black"));

    await fireEvent.click(screen.getByRole("switch", { name: /Mode focus/ }));
    await vi.waitFor(() => expect(backend.config.general.focusMode).toBe(true));
  });

  it("coupe puis rétablit les notifications", async () => {
    render(GeneralSection);
    await fireEvent.click(screen.getByRole("switch", { name: "Afficher les notifications" }));
    await vi.waitFor(() => expect(backend.config.general.notificationsEnabled).toBe(false));
  });

  it("envoie une notification d'essai et dit si elle est partie", async () => {
    vi.mocked(sendNotification).mockResolvedValueOnce(false);
    render(GeneralSection);
    await fireEvent.click(screen.getByRole("button", { name: "Envoyer une notification d'essai" }));
    expect((await screen.findByRole("status")).textContent).toBe("Les notifications sont coupées.");

    vi.mocked(sendNotification).mockResolvedValueOnce(true);
    await fireEvent.click(screen.getByRole("button", { name: "Envoyer une notification d'essai" }));
    await vi.waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe("Notification envoyée."),
    );
  });

  it("affiche l'erreur d'une notification d'essai qui échoue", async () => {
    vi.mocked(sendNotification).mockRejectedValueOnce(new Error("Pas de centre de notifications"));
    render(GeneralSection);
    await fireEvent.click(screen.getByRole("button", { name: "Envoyer une notification d'essai" }));
    expect((await screen.findByRole("status")).textContent).toContain("Pas de centre");
  });

  it("règle les colonnes et lignes de l'encoche personnalisée", async () => {
    backend = useFakeBackend(
      {},
      {
        window: {
          alwaysOnTop: false,
          fullscreen: false,
          dock: "top",
          notchSize: "custom",
          notchGrid: { columns: 6, rows: 2 },
        } as never,
      },
    );
    await loadSettings();
    render(GeneralSection);
    const columns = screen.getByRole("spinbutton", { name: "Colonnes" });
    await fireEvent.change(columns, { target: { value: "9" } });
    await vi.waitFor(() => expect(backend.config.window.notchGrid?.columns).toBe(9));
  });

  it("signale une erreur de lancement au démarrage", async () => {
    backend = useFakeBackend(
      { window_autostart_set: () => fail("internal", "Registre verrouillé") },
      {
        window: { alwaysOnTop: false, fullscreen: false },
      },
    );
    await loadSettings();
    render(GeneralSection);
    await fireEvent.click(
      screen.getByRole("switch", { name: "Lancer à l'ouverture de la session" }),
    );
    expect((await screen.findByRole("alert")).textContent).toContain("Registre verrouillé");
  });
});
