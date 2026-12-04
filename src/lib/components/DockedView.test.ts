import { fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NOTCH_ACTIVE_LENGTH, NOTCH_DEPTH } from "../dock";
import { foldedSize, notchPath, windowForPanel } from "../dock/island";
import { panelLayout } from "../dock/panel";
import { dock } from "../dock/state.svelte";
import type { TileConfig } from "../grid/defaultLayout";
import type { Config } from "../modules/settings";
import { loadSettings } from "../modules/settings/state.svelte";
import type { FakeBackend, Overrides } from "../testing/fakeBackend";
import { useFakeBackend } from "../testing/vitest";
import { stopwatchFor } from "../modules/timers/stopwatch.svelte";
import DockedView from "./DockedView.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

/** Tuiles de la page de l'encoche, seule affichée au survol. */
const tiles: TileConfig[] = [
  { id: "clock-1", kind: "clock", title: "Horloge", size: "4x4" },
  { id: "todos-1", kind: "todos", title: "Tâches", size: "8x8" },
];

function makeConfig(notchStyle: "logo" | "black" = "logo"): Partial<Config> {
  return {
    window: { alwaysOnTop: false, fullscreen: false, dock: "top", notchStyle },
    layout: {
      pages: [
        {
          id: "home",
          name: "Accueil",
          home: true,
          tiles: [{ id: "weather-1", kind: "weather", title: "Météo", size: "8x4" }],
        },
        { id: "notch", name: "Page notch", notch: true, tiles },
      ],
    },
  };
}

let backend: FakeBackend;

/** Faux moteur sans musique en cours, avec `overrides` en plus. */
async function start(overrides: Overrides = {}, notchStyle: "logo" | "black" = "logo") {
  backend = useFakeBackend({ music_now_playing: null, ...overrides }, makeConfig(notchStyle));
  await loadSettings();
}

function root(): HTMLElement {
  return document.querySelector(".dock") as HTMLElement;
}

describe("DockedView", () => {
  beforeEach(async () => {
    dock.edge = "top";
    dock.expanded = false;
    await start();
  });

  it("replié, n'affiche que l'encoche avec le logo", () => {
    render(DockedView);

    expect(root().dataset.edge).toBe("top");
    expect(root().dataset.expanded).toBeUndefined();
    expect(document.querySelector(".notch img")).toBeTruthy();
    // Le panneau est là pour l'animation, mais inaccessible tant qu'il est replié.
    expect(document.querySelector(".panel")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByRole("button", { name: /Détacher/ })).toBeNull();
    // L'encoche est elle-même le bouton qui ouvre l'application.
    expect(screen.getByRole("button", { name: "Ouvrir l'application" })).toBeTruthy();
  });

  it("l'encoche noire n'a pas de logo", async () => {
    await start({}, "black");
    render(DockedView);

    expect(document.querySelector(".notch img")).toBeNull();
  });

  it("couchée en haut, debout sur les côtés", async () => {
    render(DockedView);
    const island = () => document.querySelector(".island") as HTMLElement;
    expect(island().dataset.foldedWidth).toBe(String(foldedSize("top").width));
    expect(island().style.height).toBe(`${NOTCH_DEPTH}px`);
    expect((document.querySelector(".body") as HTMLElement).dataset.outline).toBe(
      notchPath("top", foldedSize("top")),
    );

    dock.edge = "right";
    await tick();
    expect(island().dataset.foldedHeight).toBe(String(foldedSize("right").height));
    expect(island().style.width).toBe(`${NOTCH_DEPTH}px`);
  });

  it("donne au Rust la taille du panneau, d'après le format de l'encoche", async () => {
    render(DockedView);
    await tick();

    // Le panneau, plus les oreilles et la marge du rebond.
    const screen = globalThis.screen;
    const expected = windowForPanel(
      "top",
      panelLayout(
        { columns: 16, rows: 4 },
        "top",
        screen?.availWidth || undefined,
        screen?.availHeight || undefined,
      ),
    );
    expect(backend.callsTo("dock_set_panel")).toContainEqual({
      width: expected.width,
      height: expected.height,
    });

    dock.edge = "left";
    await tick();
    const vertical = windowForPanel(
      "left",
      panelLayout(
        { columns: 8, rows: 8 },
        "left",
        screen?.availWidth || undefined,
        screen?.availHeight || undefined,
      ),
    );
    expect(backend.callsTo("dock_set_panel").at(-1)).toEqual({
      width: vertical.width,
      height: vertical.height,
    });
  });

  it("montre le morceau en cours dans l'encoche repliée", async () => {
    await start({
      music_now_playing: {
        title: "Clair de lune",
        artist: "Debussy",
        album: "",
        source: "Spotify",
        status: "playing",
        positionMs: 0,
        durationMs: 300000,
        updatedAt: 0,
        thumbnail: null,
        canPlayPause: true,
        canNext: true,
        canPrevious: true,
      },
    });
    render(DockedView);

    expect(await screen.findByRole("button", { name: "Mettre en pause" })).toBeTruthy();
    expect(document.querySelector(".notch")?.textContent).toContain("Clair de lune");
    // L'encoche s'allonge pour la pochette, le titre et le bouton lecture/pause.
    await vi.waitFor(() =>
      expect(backend.callsTo("dock_set_notch")).toContainEqual({ length: NOTCH_ACTIVE_LENGTH }),
    );
    expect(document.querySelector(".notch img[src='/favicon.png']")).toBeNull();
  });

  it("met en pause et relance le morceau depuis l'encoche, sans ouvrir l'application", async () => {
    await start({
      music_now_playing: {
        title: "Clair de lune",
        artist: "Debussy",
        album: "",
        source: "Spotify",
        status: "playing",
        positionMs: 0,
        durationMs: 300000,
        updatedAt: 0,
        thumbnail: null,
        canPlayPause: true,
        canNext: true,
        canPrevious: true,
      },
      music_control: undefined,
    });
    render(DockedView);

    await fireEvent.click(await screen.findByRole("button", { name: "Mettre en pause" }));
    expect(backend.callsTo("music_control")).toEqual([{ action: "playPause" }]);
    // En pause, le morceau reste dans l'encoche avec le bouton lecture.
    const play = await screen.findByRole("button", { name: "Lecture" });
    await fireEvent.click(play);
    expect(backend.callsTo("music_control")).toHaveLength(2);
    expect(await screen.findByRole("button", { name: "Mettre en pause" })).toBeTruthy();
    expect(backend.config.window.dock).toBe("top");
  });

  it("montre le minuteur qui tourne dans l'encoche repliée", async () => {
    await start({
      timers_list: {
        "t:1": {
          name: "Thé",
          status: "running",
          durationMs: 180000,
          remainingMs: 180000,
          endsAt: Date.now() + 125000,
        },
      },
    });
    render(DockedView);

    const timer = await screen.findByRole("timer", { name: "Thé : temps restant" });
    expect(timer.textContent?.trim()).toMatch(/^2:0[4-6]$/);
  });

  it("montre le nom du minuteur et son décompte, sans icône, dans l'encoche", async () => {
    await start({
      timers_list: {
        "t:1": {
          name: "Thé",
          status: "running",
          durationMs: 180000,
          remainingMs: 180000,
          endsAt: Date.now() + 125000,
        },
      },
    });
    render(DockedView);

    await screen.findByRole("timer", { name: "Thé : temps restant" });
    expect(root().querySelector(".timer-icon")).toBeNull();
    expect(root().querySelector(".label")?.textContent).toBe("Thé");
  });

  it("montre le chronomètre qui tourne dans l'encoche repliée", async () => {
    const stopwatch = stopwatchFor("minuteurs-test");
    stopwatch.start(Date.now() - 7300);
    try {
      render(DockedView);

      const time = await screen.findByRole("timer", { name: "Temps du chronomètre" });
      expect(time.textContent?.trim()).toMatch(/^0:0[7-9],\d$/);
    } finally {
      stopwatch.reset();
    }
  });

  it("ouvert, affiche les tuiles et ouvre l'application d'un clic sur l'encoche", async () => {
    render(DockedView);
    dock.expanded = true;
    await tick();

    expect(root().dataset.expanded).toBe("true");
    // Le ressort étire l'encoche jusqu'au panneau.
    await vi.waitFor(() =>
      expect(
        parseFloat((document.querySelector(".island") as HTMLElement).style.height),
      ).toBeGreaterThan(NOTCH_DEPTH * 2),
    );
    expect(screen.getByRole("region", { name: "Horloge" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Tâches" })).toBeTruthy();

    expect(screen.queryByRole("button", { name: /Détacher/ })).toBeNull();
    const notch = screen.getByRole("button", { name: "Ouvrir l'application" });
    // Pas une touche en relief : aucune animation d'appui.
    expect(notch.classList.contains("key")).toBe(false);
    await fireEvent.click(notch);
    await vi.waitFor(() => expect(backend.config.window.dock).toBe("none"));
  });

  it("n'affiche que la page de l'encoche, sans rail", async () => {
    render(DockedView);
    dock.expanded = true;
    await tick();

    expect(screen.queryByRole("navigation", { name: "Pages" })).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    // La tuile de l'écran d'accueil n'apparaît pas.
    expect(screen.queryByRole("region", { name: "Météo" })).toBeNull();
    expect(screen.getByRole("region", { name: "Horloge" })).toBeTruthy();
  });

  it("invite à garnir une page de l'encoche vide depuis la fenêtre normale", async () => {
    backend.config.layout.pages[1].tiles = [];
    await loadSettings();
    render(DockedView);
    dock.expanded = true;
    await tick();

    expect(screen.getByText(/La page de l'encoche est vide/)).toBeTruthy();
  });

  describe("Échap", () => {
    beforeEach(() => {
      dock.expanded = true;
    });

    it("replie le panneau ouvert", async () => {
      render(DockedView);

      await fireEvent.keyDown(window, { key: "Escape" });

      expect(backend.callsTo("dock_collapse")).toHaveLength(1);
    });

    it("ne fait rien sur l'encoche repliée", async () => {
      dock.expanded = false;
      render(DockedView);

      await fireEvent.keyDown(window, { key: "Escape" });

      expect(backend.callsTo("dock_collapse")).toHaveLength(0);
    });

    it("laisse un dialogue ouvert se fermer d'abord", async () => {
      render(DockedView);
      const dialog = document.createElement("div");
      dialog.setAttribute("role", "dialog");
      document.body.append(dialog);

      await fireEvent.keyDown(window, { key: "Escape" });
      dialog.remove();

      expect(backend.callsTo("dock_collapse")).toHaveLength(0);
    });

    it("laisse un champ en cours de saisie annuler d'abord", async () => {
      render(DockedView);
      const input = document.createElement("input");
      document.body.append(input);

      await fireEvent.keyDown(input, { key: "Escape" });
      input.remove();

      expect(backend.callsTo("dock_collapse")).toHaveLength(0);
    });
  });
});
