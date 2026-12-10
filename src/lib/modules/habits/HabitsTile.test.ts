import { fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dayKey } from ".";
import type { TileConfig } from "../../grid/defaultLayout";
import type { FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import { loadSettings } from "../settings/state.svelte";
import HabitsTile from "./HabitsTile.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const today = dayKey();
const tile: TileConfig = {
  id: "habits-1",
  kind: "habits",
  title: "Habitudes",
  size: "4x4",
  habits: [
    { id: "habitude-1", name: "Méditer", days: [] },
    { id: "habitude-2", name: "Marcher", days: [today] },
  ],
};

let backend: FakeBackend;

function savedTile() {
  return backend.config.layout.pages[0].tiles[0];
}

describe("HabitsTile", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("passe au jour suivant sans recharger la tuile", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date(2026, 11, 5, 23, 59, 30));
    render(HabitsTile, {
      tile: { ...tile, habits: [{ id: "h1", name: "Lire", days: ["2026-12-05"] }] },
    });
    expect(screen.getByText("Aujourd'hui : 1 sur 1")).toBeTruthy();

    vi.setSystemTime(new Date(2026, 11, 6, 0, 0, 30));
    vi.advanceTimersByTime(60_000);
    await tick();

    expect(screen.getByText("Aujourd'hui : 0 sur 1")).toBeTruthy();
    vi.useRealTimers();
  });

  it("affiche le compte du jour et la série", () => {
    render(HabitsTile, { tile });
    expect(screen.getByText("Aujourd'hui : 1 sur 2")).toBeTruthy();
    expect(screen.getByTitle("Série en cours : 1 jour")).toBeTruthy();
  });

  it("coche une habitude pour aujourd'hui", async () => {
    render(HabitsTile, { tile });
    await fireEvent.click(screen.getByRole("checkbox", { name: "Faite aujourd'hui : Méditer" }));
    expect(savedTile()?.habits?.[0].days).toEqual([today]);
  });

  it("ajoute une habitude", async () => {
    render(HabitsTile, { tile });
    const field = screen.getByRole("textbox", { name: "Nouvelle habitude" });
    await fireEvent.input(field, { target: { value: "Lire" } });
    await fireEvent.submit(field);
    expect(savedTile()?.habits?.at(-1)).toEqual({ id: "habitude-3", name: "Lire", days: [] });
  });

  it("renomme une habitude au crayon", async () => {
    render(HabitsTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: "Modifier Méditer" }));
    const input = screen.getByRole("textbox", { name: "Nom de l'habitude" });
    await fireEvent.input(input, { target: { value: "Méditer 10 min" } });
    await fireEvent.keyDown(input, { key: "Enter" });
    expect(savedTile()?.habits?.[0].name).toBe("Méditer 10 min");
  });

  it("supprime une habitude", async () => {
    render(HabitsTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: "Supprimer Méditer" }));
    expect(savedTile()?.habits?.map((h) => h.id)).toEqual(["habitude-2"]);
  });
});

describe("HabitsTile : cas limites", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("indique l'absence d'habitude", () => {
    render(HabitsTile, { tile: { ...tile, habits: [] } });
    expect(screen.getByText("Aucune habitude pour l'instant.")).toBeTruthy();
  });

  it("n'ajoute pas une habitude au nom vide", async () => {
    render(HabitsTile, { tile });
    const field = screen.getByRole("textbox", { name: "Nouvelle habitude" });
    await fireEvent.input(field, { target: { value: "   " } });
    await fireEvent.submit(field.closest("form") as HTMLFormElement);
    expect(backend.callsTo("config_save").length).toBe(0);
  });

  it("annule le renommage avec Échap", async () => {
    render(HabitsTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: "Modifier Méditer" }));
    const edit = await screen.findByRole("textbox", { name: "Nom de l'habitude" });
    await fireEvent.keyDown(edit, { key: "Escape" });
    expect(screen.queryByRole("textbox", { name: "Nom de l'habitude" })).toBeNull();
  });
});
