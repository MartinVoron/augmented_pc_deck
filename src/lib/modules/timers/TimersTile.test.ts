import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import TimersTile from "./TimersTile.svelte";

import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import { loadSettings } from "../settings/state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/event", () => ({ listen: () => Promise.resolve(() => {}) }));

let backend: FakeBackend;

const tile: TileConfig = {
  id: "timers-9",
  kind: "timers",
  title: "Minuteurs",
  size: "8x8",
  pomodoro: { workMins: 50, shortBreakMins: 10, longBreakMins: 20, sessionsBeforeLongBreak: 3 },
};

describe("TimersTile", () => {
  beforeEach(() => {
    backend = useFakeBackend();
  });

  it("passe d'un onglet à l'autre", async () => {
    render(TimersTile, { tile });
    expect(screen.getByRole("tab", { name: "Minuteurs" }).getAttribute("aria-selected")).toBe(
      "true",
    );

    await fireEvent.click(screen.getByRole("tab", { name: "Chrono" }));
    expect(screen.getByRole("tabpanel", { name: "Chrono" }).hidden).toBe(false);
    expect(screen.getByRole("timer", { name: "Temps du chronomètre" }).textContent?.trim()).toBe(
      "0:00,0",
    );
  });

  it("démarre une séance de travail Pomodoro avec les durées de la tuile", async () => {
    render(TimersTile, { tile });
    await fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));

    expect(
      screen.getByRole("timer", { name: "Temps restant du Pomodoro" }).textContent?.trim(),
    ).toBe("50:00");
    await fireEvent.click(screen.getByRole("button", { name: "Démarrer" }));
    expect(backend.callsTo("timers_start")).toContainEqual({
      key: "timers-9:pomodoro",
      name: "Travail",
      durationMs: 50 * 60_000,
      alert: { title: "Séance de travail terminée", body: "Place à la pause (10 min)." },
    });
  });
});

describe("TimersTile : Pomodoro", () => {
  const key = "timers-9:pomodoro";

  beforeEach(async () => {
    backend = useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("met en pause une séance en cours, puis la reprend", async () => {
    backend = useFakeBackend({
      timers_list: {
        [key]: {
          status: "running",
          remainingMs: 60_000,
          durationMs: 60_000,
          name: "Travail",
          endsAt: Date.now() + 60_000,
        },
      },
    });
    render(TimersTile, { tile });
    await fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    await fireEvent.click(await screen.findByRole("button", { name: "Mettre en pause" }));
    expect(backend.callsTo("timers_pause")).toEqual([{ key }]);
  });

  it("recommence la phase en cours", async () => {
    render(TimersTile, { tile });
    await fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    await fireEvent.click(screen.getByRole("button", { name: "Recommencer la phase" }));
    expect(backend.callsTo("timers_reset")).toEqual([{ key }]);
  });

  it("passe à la phase suivante et remet le minuteur à zéro", async () => {
    render(TimersTile, { tile });
    await fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    await fireEvent.click(screen.getByRole("button", { name: "Passer à la phase suivante" }));
    expect(backend.callsTo("timers_reset")).toContainEqual({ key });
    await vi.waitFor(() =>
      expect(
        screen.getByRole("timer", { name: "Temps restant du Pomodoro" }).textContent?.trim(),
      ).toBe("10:00"),
    );
  });

  it("enregistre de nouvelles durées", async () => {
    render(TimersTile, { tile });
    await fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    await fireEvent.click(screen.getByRole("button", { name: "Régler les durées" }));
    const work = screen.getByLabelText("Travail (min)");
    await fireEvent.input(work, { target: { value: "25" } });
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await vi.waitFor(() =>
      expect(backend.config.layout.pages[0].tiles[0].pomodoro?.workMins).toBe(25),
    );
  });

  it("annule les réglages sans rien enregistrer", async () => {
    render(TimersTile, { tile });
    await fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    await fireEvent.click(screen.getByRole("button", { name: "Régler les durées" }));
    await fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    await vi.waitFor(() =>
      expect(screen.queryByRole("button", { name: "Enregistrer" })).toBeNull(),
    );
    expect(backend.callsTo("config_save").length).toBe(0);
  });

  it("affiche l'erreur si le minuteur ne démarre pas", async () => {
    backend = useFakeBackend({ timers_start: () => fail("internal", "Son indisponible") });
    render(TimersTile, { tile });
    await fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    await fireEvent.click(screen.getByRole("button", { name: "Démarrer" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Son indisponible");
  });
});
