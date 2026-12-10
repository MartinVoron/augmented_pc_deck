import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../grid/defaultLayout";
import { loadSettings } from "../modules/settings/state.svelte";
import type { FakeBackend } from "../testing/fakeBackend";
import { onePage, useFakeBackend } from "../testing/vitest";
import { windowGrid } from "../grid/windowGrid.svelte";
import Dashboard from "./Dashboard.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const defaultTiles: TileConfig[] = [
  { id: "timers-1", kind: "timers", title: "Minuteurs", size: "4x4" },
  { id: "music-1", kind: "music", title: "Musique", size: "8x8" },
];

let backend: FakeBackend;

/** Titres des tuiles, dans l'ordre de la grille. */
function tileTitles(): string[] {
  return screen.getAllByRole("region").map((tile) => tile.getAttribute("aria-label") ?? "");
}

/** Dernière disposition envoyée au Rust. */
function savedTiles(): TileConfig[] {
  return backend.config.layout.pages[0].tiles as TileConfig[];
}

describe("Dashboard", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, onePage(defaultTiles));
    await loadSettings();
  });

  it("affiche la disposition enregistrée, sans outils hors du mode édition", () => {
    render(Dashboard);

    expect(tileTitles()).toEqual(["Minuteurs", "Musique"]);
    expect(screen.queryByRole("button", { name: /Supprimer/ })).toBeNull();
  });

  it("ajoute une tuile et l'enregistre", async () => {
    render(Dashboard, { editing: true });

    await fireEvent.change(screen.getByRole("combobox", { name: "Module de la nouvelle tuile" }), {
      target: { value: "gmail" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));

    expect(savedTiles().map((t) => t.id)).toEqual(["timers-1", "music-1", "gmail-1"]);
    expect(await screen.findByRole("region", { name: "Gmail" })).toBeTruthy();
  });

  it("supprime une tuile", async () => {
    render(Dashboard, { editing: true });

    await fireEvent.click(screen.getByRole("button", { name: "Supprimer Minuteurs" }));

    expect(savedTiles().map((t) => t.id)).toEqual(["music-1"]);
  });

  it("déplace une tuile avec les flèches", async () => {
    render(Dashboard, { editing: true });

    await fireEvent.click(screen.getByRole("button", { name: "Déplacer Minuteurs après" }));

    expect(savedTiles().map((t) => t.id)).toEqual(["music-1", "timers-1"]);
    await vi.waitFor(() => expect(tileTitles()).toEqual(["Musique", "Minuteurs"]));
  });

  it("déplace une tuile par glisser-déposer", async () => {
    render(Dashboard, { editing: true });
    const [timers, music] = screen.getAllByRole("region");

    await fireEvent.dragStart(music);
    await fireEvent.dragOver(timers);
    await fireEvent.drop(timers);

    expect(savedTiles().map((t) => t.id)).toEqual(["music-1", "timers-1"]);
  });

  it("redimensionne une tuile", async () => {
    render(Dashboard, { editing: true });
    const timers = screen.getByRole("region", { name: "Minuteurs" });
    await fireEvent.click(within(timers).getByRole("button", { name: "Réglages de Minuteurs" }));
    const settings = screen.getByRole("dialog", { name: "Réglages de Minuteurs" });

    await fireEvent.change(
      within(settings).getByRole("combobox", { name: "Taille de Minuteurs" }),
      {
        target: { value: "2x1" },
      },
    );

    expect(savedTiles()[0].size).toBe("8x4");
    await vi.waitFor(() => expect(timers.dataset.size).toBe("2x1"));
  });

  it("donne une taille personnalisée, en cases entières", async () => {
    render(Dashboard, { editing: true });
    const timers = screen.getByRole("region", { name: "Minuteurs" });
    await fireEvent.click(within(timers).getByRole("button", { name: "Réglages de Minuteurs" }));
    const settings = screen.getByRole("dialog", { name: "Réglages de Minuteurs" });

    await fireEvent.change(
      within(settings).getByRole("combobox", { name: "Taille de Minuteurs" }),
      {
        target: { value: "custom" },
      },
    );
    await fireEvent.change(
      await within(settings).findByRole("spinbutton", { name: "Largeur de Minuteurs en cases" }),
      { target: { value: "12" } },
    );
    expect(savedTiles()[0].size).toBe("12x4");

    await fireEvent.change(
      within(settings).getByRole("spinbutton", { name: "Hauteur de Minuteurs en cases" }),
      { target: { value: "8" } },
    );
    expect(savedTiles()[0].size).toBe("12x8");
    await vi.waitFor(() => {
      expect(timers.dataset.size).toBe("2x2");
      expect(timers.style.gridColumn).toBe("span 12");
      expect(timers.style.gridRow).toBe("span 8");
    });
  });

  it("affiche les options propres à chaque module en mode édition", async () => {
    backend = useFakeBackend(
      {},
      onePage([
        { id: "clock-1", kind: "clock", title: "Horloge", size: "4x4" },
        { id: "weather-1", kind: "weather", title: "Météo", size: "4x4" },
        { id: "launcher-1", kind: "launcher", title: "Raccourcis", size: "4x4" },
      ]),
    );
    await loadSettings();
    render(Dashboard, { editing: true });

    const clock = screen.getByRole("region", { name: "Horloge" });
    await fireEvent.click(within(clock).getByRole("button", { name: "Réglages de Horloge" }));
    await fireEvent.click(
      within(screen.getByRole("dialog", { name: "Réglages de Horloge" })).getByRole("checkbox", {
        name: "Afficher les secondes",
      }),
    );
    expect(savedTiles().find((t) => t.id === "clock-1")?.showSeconds).toBe(true);

    const weather = screen.getByRole("region", { name: "Météo" });
    await fireEvent.click(within(weather).getByRole("button", { name: "Réglages de Météo" }));
    const weatherSettings = screen.getByRole("dialog", { name: "Réglages de Météo" });
    expect(within(weatherSettings).getByRole("button", { name: "Ville…" })).toBeTruthy();
    const launcher = screen.getByRole("region", { name: "Raccourcis" });
    await fireEvent.click(within(launcher).getByRole("button", { name: "Réglages de Raccourcis" }));
    const launcherSettings = screen.getByRole("dialog", { name: "Réglages de Raccourcis" });
    expect(within(launcherSettings).getByRole("button", { name: "Raccourcis…" })).toBeTruthy();
  });

  it("indique qu'une page pleine refuse une tuile de plus", async () => {
    windowGrid.columns = 8;
    windowGrid.rows = 8;
    try {
      backend = useFakeBackend(
        {},
        onePage([{ id: "music-1", kind: "music", title: "Musique", size: "8x8" }]),
      );
      await loadSettings();
      render(Dashboard, { editing: true });
      expect(screen.getByRole("status").textContent).toContain("Page pleine");
      expect(screen.queryByRole("button", { name: "Ajouter" })).toBeNull();
    } finally {
      windowGrid.columns = 0;
      windowGrid.rows = 0;
    }
  });

  it("refuse une taille qui ferait déborder la page", async () => {
    windowGrid.columns = 8;
    windowGrid.rows = 8;
    try {
      render(Dashboard, { editing: true });
      await fireEvent.click(screen.getByRole("button", { name: "Réglages de Minuteurs" }));
      await fireEvent.change(screen.getByRole("combobox", { name: "Taille de Minuteurs" }), {
        target: { value: "custom" },
      });
      await fireEvent.change(
        screen.getByRole("spinbutton", { name: "Largeur de Minuteurs en cases" }),
        {
          target: { value: "8" },
        },
      );
      expect(await screen.findByText(/Trop grande/)).toBeTruthy();
      expect(backend.callsTo("config_save").length).toBe(0);
    } finally {
      windowGrid.columns = 0;
      windowGrid.rows = 0;
    }
  });

  it("ne déplace pas la première tuile vers l'avant", async () => {
    render(Dashboard, { editing: true });
    expect(
      (screen.getByRole("button", { name: "Déplacer Minuteurs avant" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Déplacer Musique après" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it("affiche le message d'une page vide, personnalisé ou non", async () => {
    backend = useFakeBackend({}, onePage([]));
    await loadSettings();
    const { unmount } = render(Dashboard, { emptyHint: "Rien ici." });
    expect(screen.getByText("Rien ici.")).toBeTruthy();
    unmount();
    render(Dashboard);
    expect(screen.getByText(/Modifier la disposition/)).toBeTruthy();
  });
});
